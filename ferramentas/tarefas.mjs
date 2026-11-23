#!/usr/bin/env node
// Tarefas programadas da equipe, pelo Agendador de Tarefas do Windows (sem precisar ser administrador).
//
//   node ferramentas/tarefas.mjs catalogo                 → sugestões disponíveis (tarefas/catalogo.json)
//   node ferramentas/tarefas.mjs listar                   → o que está ligado neste computador
//   node ferramentas/tarefas.mjs sistema                  → liga as 2 tarefas de sistema (ligar equipe + publicar fila)
//   node ferramentas/tarefas.mjs criar <id> [--hora 18:00] [--dias SEG,QUA,SEX] [--dia 1]
//   node ferramentas/tarefas.mjs criar-livre <id> "<nome>" "<prompt>" --hora 08:00 --dias SEG
//   node ferramentas/tarefas.mjs remover <id>
//   node ferramentas/tarefas.mjs rodar <id>               → executa agora (é o que o Windows chama)
//
// As tarefas de conteúdo rodam o Claude Code deste computador (`claude -p`) dentro desta pasta, com
// permissão só para ler, escrever arquivos e rodar os scripts da equipe. Nada é publicado ou enviado.
// O resultado fica em admin/relatorios/ ou marketing/ e aparece no /painel.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGO = path.join(RAIZ, 'tarefas', 'catalogo.json');
const ATIVAS = path.join(RAIZ, 'tarefas', 'ativas.json');
const REG = path.join(RAIZ, 'tarefas', 'registros');
const PASTA_WIN = 'VM Multimarcas';
const WIN = process.platform === 'win32';
const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const DIAS_WIN = { DOM: 'SUN', SEG: 'MON', TER: 'TUE', QUA: 'WED', QUI: 'THU', SEX: 'FRI', SAB: 'SAT' };

const ler = (a, padrao) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return padrao; } };
const gravar = (a, o) => fs.writeFileSync(a, JSON.stringify(o, null, 2) + '\n', 'utf8');
const catalogo = () => ler(CATALOGO, { sistema: [], sugestoes: [] });
const ativas = () => ler(ATIVAS, {});

function opcoes(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[i + 1];
  return o;
}

function descreverQuando(q) {
  if (q.tipo === 'inicio') return 'quando o computador liga';
  if (q.tipo === 'minutos') return `a cada ${q.a_cada} minutos`;
  if (q.tipo === 'mensal') return `todo dia ${q.dia_do_mes} às ${q.hora}`;
  return `${q.dias.join(', ')} às ${q.hora}`;
}

/** Cria a tarefa no Windows. Início do computador = atalho na pasta Inicializar (não exige administrador). */
function registrarWindows(id, nome, quando) {
  const node = process.execPath;
  const script = path.join(RAIZ, 'ferramentas', 'tarefas.mjs');
  if (!WIN) return { ok: false, detalhe: 'Agendamento automático só no Windows. No Mac/Linux, use o app Claude (Tarefas agendadas) ou o cron.' };
  if (quando.tipo === 'inicio') {
    const startup = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
    const vbs = path.join(startup, `VM Multimarcas - ${id}.vbs`);
    fs.writeFileSync(vbs, `CreateObject("WScript.Shell").Run """${node}"" ""${script}"" rodar ${id}", 0, False\r\n`, 'utf8');
    return { ok: true, detalhe: `atalho em Inicializar (${path.basename(vbs)})` };
  }
  const tn = `${PASTA_WIN}\\${nome}`;
  const tr = `"${node}" "${script}" rodar ${id}`;
  const args = ['/Create', '/F', '/TN', tn, '/TR', tr];
  if (quando.tipo === 'minutos') args.push('/SC', 'MINUTE', '/MO', String(quando.a_cada));
  else if (quando.tipo === 'mensal') args.push('/SC', 'MONTHLY', '/D', String(quando.dia_do_mes), '/ST', quando.hora);
  else if (quando.dias.length === 7) args.push('/SC', 'DAILY', '/ST', quando.hora);
  else args.push('/SC', 'WEEKLY', '/D', quando.dias.map((d) => DIAS_WIN[d]).join(','), '/ST', quando.hora);
  const r = spawnSync('schtasks', args, { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? { ok: true, detalhe: `Agendador do Windows → ${tn}` } : { ok: false, detalhe: (r.stderr || r.stdout).trim() };
}

function removerWindows(id, nome, quando) {
  if (!WIN) return;
  if (quando?.tipo === 'inicio') {
    const startup = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
    fs.rmSync(path.join(startup, `VM Multimarcas - ${id}.vbs`), { force: true });
    return;
  }
  spawnSync('schtasks', ['/Delete', '/F', '/TN', `${PASTA_WIN}\\${nome}`], { windowsHide: true });
}

function acharDef(id) {
  const c = catalogo();
  return c.sistema.find((t) => t.id === id) || c.sugestoes.find((t) => t.id === id) || ativas()[id]?.def || null;
}

function criar(id, o = {}, defLivre = null) {
  const def = defLivre || acharDef(id);
  if (!def) throw new Error(`Tarefa "${id}" não existe no catálogo. Veja: node ferramentas/tarefas.mjs catalogo`);
  const quando = { ...(def.quando || def.padrao) };
  if (o.hora) { if (!/^\d{2}:\d{2}$/.test(o.hora)) throw new Error('Hora no formato HH:MM'); quando.hora = o.hora; }
  if (o.dias) {
    quando.dias = o.dias.toUpperCase().split(',').map((d) => d.trim());
    if (quando.dias.some((d) => !DIAS.includes(d))) throw new Error(`Dias: ${DIAS.join(',')}`);
    if (quando.tipo === 'diario' || quando.tipo === 'semanal') quando.tipo = quando.dias.length === 7 ? 'diario' : 'semanal';
  }
  if (o.dia) quando.dia_do_mes = Number(o.dia);
  const r = registrarWindows(id, def.nome, quando);
  if (!r.ok) throw new Error(`Não consegui agendar: ${r.detalhe}`);
  const a = ativas();
  a[id] = { nome: def.nome, quando, descricao: descreverQuando(quando), criada_em: new Date().toISOString(), onde: r.detalhe, def: defLivre || undefined };
  gravar(ATIVAS, a);
  return `${def.nome}: ${descreverQuando(quando)} (${r.detalhe})`;
}

async function rodar(id) {
  const def = acharDef(id);
  if (!def) throw new Error(`Tarefa "${id}" não encontrada`);
  fs.mkdirSync(REG, { recursive: true });
  const hoje = new Date().toISOString().slice(0, 10);
  const log = path.join(REG, `${id}.log`);
  const marca = (t) => fs.appendFileSync(log, `${new Date().toISOString()} ${t}\n`, 'utf8');
  if (def.comando) {
    const r = spawnSync(process.execPath, def.comando.map((c, i) => (i === 0 ? path.join(RAIZ, c) : c)), { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
    marca(`${r.status === 0 ? 'ok' : 'erro'} ${(r.stdout + r.stderr).trim().split('\n').slice(-3).join(' | ')}`);
    return;
  }
  const { acharClaude } = await import('../atendimento/lib/claude-code.js');
  const c = acharClaude();
  if (!c) { marca('erro: Claude Code não encontrado'); return; }
  const prompt = def.prompt.replaceAll('<AAAA-MM-DD>', hoje) +
    '\n\nVocê está rodando sozinho, numa tarefa programada: não faça perguntas, faça o melhor com o que tem e termine.';
  const args = [...c.pre, '-p', '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash(node *)', 'mcp__meta-publicador__resultados_recentes', 'mcp__meta-publicador__listar_agendados',
    '--output-format', 'text'];
  await new Promise((ok) => {
    const p = spawn(c.cmd, args, { cwd: RAIZ, windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => { marca(`${code === 0 ? 'ok' : `erro ${code}`} ${out.trim().slice(-400).replace(/\s+/g, ' ')}`); ok(); });
    p.stdin.end(prompt, 'utf8');
  });
  try { spawnSync(process.execPath, [path.join(RAIZ, 'painel', 'gerar-resumo.mjs')], { cwd: RAIZ, windowsHide: true }); } catch { /* painel é cortesia */ }
}

const [cmd, id, ...resto] = process.argv.slice(2);
try {
  if (cmd === 'catalogo') {
    const c = catalogo();
    console.log('Sugestões:');
    for (const t of c.sugestoes) console.log(`  ${t.id.padEnd(22)} ${t.nome} (${descreverQuando(t.padrao)})\n  ${''.padEnd(22)} ${t.explicacao}`);
  } else if (cmd === 'listar') {
    const a = ativas();
    if (!Object.keys(a).length) console.log('Nenhuma tarefa ligada.');
    for (const [k, v] of Object.entries(a)) console.log(`  ${k.padEnd(22)} ${v.nome}: ${v.descricao}`);
  } else if (cmd === 'sistema') {
    for (const t of catalogo().sistema) console.log(criar(t.id));
  } else if (cmd === 'criar') {
    console.log(criar(id, opcoes(resto)));
  } else if (cmd === 'criar-livre') {
    const [nome, prompt, ...r] = resto;
    const o = opcoes(r);
    if (!nome || !prompt || !o.hora) throw new Error('Uso: criar-livre <id> "<nome>" "<prompt>" --hora HH:MM [--dias SEG,QUA]');
    const dias = (o.dias || 'SEG,TER,QUA,QUI,SEX').toUpperCase().split(',');
    console.log(criar(id, o, { id, nome, explicacao: 'Tarefa criada pelo cliente', padrao: { tipo: dias.length === 7 ? 'diario' : 'semanal', hora: o.hora, dias }, prompt }));
  } else if (cmd === 'remover') {
    const a = ativas();
    if (!a[id]) throw new Error(`"${id}" não está ligada`);
    removerWindows(id, a[id].nome, a[id].quando);
    delete a[id];
    gravar(ATIVAS, a);
    console.log(`Tarefa ${id} removida.`);
  } else if (cmd === 'rodar') {
    await rodar(id);
  } else {
    console.log('Comandos: catalogo · listar · sistema · criar <id> · criar-livre · remover <id> · rodar <id>');
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
