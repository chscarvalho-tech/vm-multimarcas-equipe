// Chama o Claude Code instalado neste computador (`claude -p`), usando a assinatura do Claude de
// quem está logado nele. Sem chave de API. Cada resposta do WhatsApp é uma chamada curta, sem
// ferramentas, com a resposta garantida pelo JSON Schema (campo structured_output).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

// Pasta neutra: fora do projeto, para o Claude Code não carregar o CLAUDE.md nem os hooks da equipe.
const PASTA = path.join(os.tmpdir(), 'vm-atendimento-ia');
const MAX_SIMULTANEAS = Number(process.env.CLAUDE_MAX_SIMULTANEAS || 3);
const TEMPO_LIMITE_MS = Number(process.env.CLAUDE_TEMPO_LIMITE_MS || 120000);

let executavel = null;

/** Acha o executável do Claude Code sem depender do shell (o .cmd do npm não roda sem shell). */
export function acharClaude() {
  if (executavel) return executavel;
  if (process.env.CLAUDE_BIN) return (executavel = { cmd: process.env.CLAUDE_BIN, pre: [] });
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  dirs.push(path.join(os.homedir(), '.local', 'bin'), path.join(os.homedir(), '.claude', 'local'));
  const win = process.platform === 'win32';
  for (const d of dirs) {
    const exe = path.join(d, win ? 'claude.exe' : 'claude');
    if (fs.existsSync(exe)) return (executavel = { cmd: exe, pre: [] });
    if (win) {
      const shim = path.join(d, 'claude.cmd');
      if (fs.existsSync(shim)) {
        const alvo = fs.readFileSync(shim, 'utf8').match(/"%dp0%\\([^"]+\.(?:exe|c?js))"/i);
        if (alvo) {
          const abs = path.join(d, alvo[1]);
          if (fs.existsSync(abs)) {
            return (executavel = /\.c?js$/i.test(abs) ? { cmd: process.execPath, pre: [abs] } : { cmd: abs, pre: [] });
          }
        }
      }
    }
  }
  return null;
}

export async function statusClaudeCode() {
  const c = acharClaude();
  if (!c) return { ok: false, detalhe: 'Claude Code não encontrado neste computador. Instale em claude.com/code e faça login.' };
  const r = spawnSync(c.cmd, [...c.pre, '--version'], { encoding: 'utf8', timeout: 15000 });
  if (r.status !== 0) return { ok: false, detalhe: `Claude Code não respondeu (${(r.stderr || r.error?.message || '').slice(0, 120)})` };
  return { ok: true, detalhe: `Claude Code ${r.stdout.trim()} (assinatura de quem está logado)` };
}

let emUso = 0;
const fila = [];
async function vaga() {
  if (emUso < MAX_SIMULTANEAS) { emUso++; return; }
  await new Promise((ok) => fila.push(ok));
  emUso++;
}
function liberar() {
  emUso--;
  fila.shift()?.();
}

/**
 * @returns {Promise<{ saida: object, usage: object, modelo: string }>}
 */
export async function claudeCode({ sistema, prompt, schema, modelo = 'sonnet', esforco = 'low' }) {
  const c = acharClaude();
  if (!c) throw new Error('Claude Code não encontrado neste computador');
  fs.mkdirSync(PASTA, { recursive: true });
  const arqSistema = path.join(PASTA, `sistema-${crypto.createHash('sha1').update(sistema).digest('hex').slice(0, 12)}.txt`);
  if (!fs.existsSync(arqSistema)) {
    for (const n of fs.readdirSync(PASTA)) if (n.startsWith('sistema-')) fs.rmSync(path.join(PASTA, n), { force: true });
    fs.writeFileSync(arqSistema, sistema, 'utf8');
  }
  const args = [
    ...c.pre, '-p',
    '--system-prompt-file', arqSistema,
    '--output-format', 'json',
    '--json-schema', JSON.stringify(schema),
    '--tools', '',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--model', modelo,
  ];
  if (esforco) args.push('--effort', esforco);

  await vaga();
  try {
    const saida = await new Promise((ok, falha) => {
      const p = spawn(c.cmd, args, { cwd: PASTA, windowsHide: true, env: { ...process.env, CLAUDE_CODE_ENTRYPOINT: 'vm-atendimento' } });
      let out = '';
      let err = '';
      const t = setTimeout(() => { p.kill(); falha(new Error('Claude Code demorou demais para responder')); }, TEMPO_LIMITE_MS);
      p.stdout.on('data', (d) => { out += d; });
      p.stderr.on('data', (d) => { err += d; });
      p.on('error', (e) => { clearTimeout(t); falha(e); });
      p.on('close', (code) => {
        clearTimeout(t);
        let j;
        try { j = JSON.parse(out); } catch {
          return falha(new Error(`Claude Code saiu com código ${code}: ${(err || out).slice(0, 300)}`));
        }
        if (j.is_error || !j.structured_output) {
          return falha(new Error(`Claude Code: ${j.result || j.subtype || 'sem resposta estruturada'}${j.api_error_status ? ` (${j.api_error_status})` : ''}`));
        }
        ok(j);
      });
      p.stdin.end(prompt, 'utf8');
    });
    const u = saida.usage || {};
    return {
      saida: saida.structured_output,
      usage: {
        input_tokens: u.input_tokens ?? 0,
        output_tokens: u.output_tokens ?? 0,
        cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
        cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
      },
      modelo: Object.keys(saida.modelUsage || {})[0] || modelo,
    };
  } finally {
    liberar();
  }
}
