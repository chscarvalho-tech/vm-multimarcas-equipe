#!/usr/bin/env node
// Liga, desliga e confere os serviços que rodam em segundo plano neste computador:
//   - painel   → painel da equipe (/painel), porta 4100
//   - atendimento → servidor do WhatsApp e painel do atendimento, porta 3100
//   - tunel    → cloudflared (endereço HTTPS que o WA-AKG usa para entregar as mensagens)
//   - wa-akg   → gateway do WhatsApp no Docker (liga sozinho com o Docker Desktop)
//
//   node ferramentas/servicos.mjs iniciar [painel|atendimento|tunel]   (sem nome: todos)
//   node ferramentas/servicos.mjs parar [nome]
//   node ferramentas/servicos.mjs status
//
// A tarefa do Windows "VM - Ligar equipe" roda "iniciar" quando o computador liga (criada no /instalar).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ESTADO = path.join(RAIZ, 'tarefas', 'registros', 'servicos.json');
const LOGS = path.join(RAIZ, 'tarefas', 'registros');
const WIN = process.platform === 'win32';
const CF_LOCAL = path.join(RAIZ, 'ferramentas', 'bin', WIN ? 'cloudflared.exe' : 'cloudflared');

const SERVICOS = {
  painel: { porta: 4100, cmd: process.execPath, args: [path.join(RAIZ, 'painel', 'servidor.mjs')], cwd: RAIZ, pronto: () => true },
  atendimento: {
    porta: 3100, cmd: process.execPath, args: [path.join(RAIZ, 'atendimento', 'server.js')], cwd: path.join(RAIZ, 'atendimento'),
    pronto: () => fs.existsSync(path.join(RAIZ, 'atendimento', '.env')),
    falta: 'O atendimento ainda não foi instalado (/atendimento).',
  },
  tunel: {
    porta: null, cmd: fs.existsSync(CF_LOCAL) ? CF_LOCAL : 'cloudflared',
    args: ['tunnel', '--no-autoupdate', '--metrics', '127.0.0.1:20241', '--url', 'http://localhost:3100'], cwd: RAIZ,
    pronto: () => fs.existsSync(CF_LOCAL) || spawnSync(WIN ? 'where' : 'which', ['cloudflared']).status === 0,
    falta: 'cloudflared não instalado (rode node ferramentas/whatsapp-instalar.mjs).',
  },
};

const lerEstado = () => { try { return JSON.parse(fs.readFileSync(ESTADO, 'utf8')); } catch { return {}; } };
const gravarEstado = (e) => { fs.mkdirSync(LOGS, { recursive: true }); fs.writeFileSync(ESTADO, JSON.stringify(e, null, 2)); };

function vivo(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}

async function portaResponde(porta) {
  if (!porta) return null;
  try { await fetch(`http://127.0.0.1:${porta}/`, { signal: AbortSignal.timeout(1500) }); return true; } catch { return false; }
}

async function tunelEndereco() {
  try {
    const r = await fetch('http://127.0.0.1:20241/quicktunnel', { signal: AbortSignal.timeout(1500) });
    const j = await r.json();
    return j?.hostname ? `https://${j.hostname}` : null;
  } catch { return null; }
}

async function iniciar(nome) {
  const s = SERVICOS[nome];
  const est = lerEstado();
  if (vivo(est[nome]?.pid) || (await portaResponde(s.porta))) return `${nome}: já estava ligado`;
  if (nome === 'tunel' && (await tunelEndereco())) return 'tunel: já estava ligado';
  if (!s.pronto()) return `${nome}: não ligado. ${s.falta}`;
  const log = fs.openSync(path.join(LOGS, `${nome}.log`), 'a');
  const p = spawn(s.cmd, s.args, { cwd: s.cwd, detached: true, windowsHide: true, stdio: ['ignore', log, log] });
  p.unref();
  est[nome] = { pid: p.pid, desde: new Date().toISOString() };
  gravarEstado(est);
  return `${nome}: ligado`;
}

function parar(nome) {
  const est = lerEstado();
  const pid = est[nome]?.pid;
  if (!vivo(pid)) return `${nome}: já estava desligado`;
  if (WIN) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
  else process.kill(pid);
  delete est[nome];
  gravarEstado(est);
  return `${nome}: desligado`;
}

async function status() {
  const est = lerEstado();
  const linhas = [];
  for (const [nome, s] of Object.entries(SERVICOS)) {
    const ok = vivo(est[nome]?.pid) || (await portaResponde(s.porta)) || (nome === 'tunel' && Boolean(await tunelEndereco()));
    linhas.push(`${ok ? '●' : '○'} ${nome.padEnd(12)} ${ok ? 'ligado' : 'desligado'}${s.porta ? `  (http://localhost:${s.porta})` : ''}`);
  }
  const t = await tunelEndereco();
  if (t) linhas.push(`  endereço do túnel: ${t}`);
  const d = spawnSync('docker', ['ps', '--filter', 'name=wa-akg-app', '--format', '{{.Status}}'], { encoding: 'utf8', windowsHide: true });
  linhas.push(`${d.stdout?.trim() ? '●' : '○'} ${'wa-akg'.padEnd(12)} ${d.stdout?.trim() ? `ligado no Docker (${d.stdout.trim()})` : d.status === 0 ? 'desligado (abra o Docker Desktop)' : 'Docker fora do ar'}`);
  return linhas.join('\n');
}

const [cmd = 'status', alvo] = process.argv.slice(2);
const nomes = alvo ? [alvo] : Object.keys(SERVICOS);
if (alvo && !SERVICOS[alvo]) { console.error(`Serviço desconhecido: ${alvo}. Use: ${Object.keys(SERVICOS).join(', ')}`); process.exit(1); }
if (cmd === 'iniciar') { for (const n of nomes) console.log(await iniciar(n)); await new Promise((r) => setTimeout(r, 2500)); console.log(await status()); }
else if (cmd === 'parar') for (const n of nomes) console.log(parar(n));
else console.log(await status());
