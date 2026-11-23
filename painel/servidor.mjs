#!/usr/bin/env node
// Painel da equipe VM Multimarcas: http://localhost:4100 (só neste computador).
// Lê e escreve os mesmos arquivos que o Claude Code usa (conhecimento/, estoque/, meta/fila/, tarefas/).
// O que a pessoa acrescenta aqui vira "novidade" em painel/novidades.json; o Claude incorpora na base
// na próxima conversa (o hook de início de sessão avisa).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pendencias, lerInstalacao } from '../ferramentas/pendencias.mjs';
import { lerEstoque, salvarEstoque } from '../ferramentas/estoque.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_C = path.join(RAIZ, 'conhecimento');
const NOVIDADES = path.join(RAIZ, 'painel', 'novidades.json');
try { process.loadEnvFile(path.join(RAIZ, '.env')); } catch { /* sem .env ainda */ }
const PORTA = Number(process.env.PAINEL_PORTA || 4100);

// ---------- utilidades ----------
const lerJson = (a, p) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return p; } };
const gravarJson = (a, o) => fs.writeFileSync(a, JSON.stringify(o, null, 2) + '\n', 'utf8');
const hoje = () => new Date().toISOString().slice(0, 10);
const agoraBR = () => new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const mascarar = (v) => (!v ? '' : v.length <= 8 ? '••••' : `••••${v.slice(-4)}`);

function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function corpo(req, limite = 25 * 1024 * 1024) {
  return new Promise((ok, falha) => {
    const partes = []; let tam = 0;
    req.on('data', (c) => { tam += c.length; if (tam > limite) { falha(Object.assign(new Error('arquivo grande demais (máx. 25 MB)'), { status: 413 })); req.destroy(); } else partes.push(c); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });
}
const corpoJson = async (req) => JSON.parse((await corpo(req, 1024 * 1024)).toString() || '{}');

function lerEnv(arq) {
  const m = {};
  if (!fs.existsSync(arq)) return m;
  for (const l of fs.readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const i = l.indexOf('=');
    if (i > 0 && !l.trimStart().startsWith('#')) m[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return m;
}
function gravarEnv(arq, pares) {
  let linhas = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8').replace(/\r/g, '').split('\n') : [];
  if (linhas.at(-1) === '') linhas.pop();
  for (const [k, v0] of Object.entries(pares)) {
    const v = String(v0 ?? '').trim();
    if (/[\r\n]/.test(v)) throw new Error(`${k}: valor inválido`);
    const i = linhas.findIndex((l) => l.startsWith(`${k}=`));
    if (i >= 0) linhas[i] = `${k}=${v}`; else linhas.push(`${k}=${v}`);
    process.env[k] = v;
  }
  fs.writeFileSync(arq, linhas.join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });
}

function frontmatter(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const o = {};
  if (m) for (const l of m[1].split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return o;
}

function lerAgente(nome) {
  const arq = path.join(RAIZ, '.claude', 'agents', `${nome}.md`);
  if (!fs.existsSync(arq)) return { id: nome, nome, descricao: '' };
  const t = fs.readFileSync(arq, 'utf8');
  const fm = frontmatter(t);
  const titulo = (t.match(/^#\s+(.+)$/m) || [])[1] || nome;
  return { id: nome, nome: titulo, descricao: fm.description || '', comando: null };
}

function lerSkill(nome) {
  const arq = path.join(RAIZ, '.claude', 'skills', nome, 'SKILL.md');
  if (!fs.existsSync(arq)) return { id: nome, nome, descricao: '' };
  const t = fs.readFileSync(arq, 'utf8');
  const fm = frontmatter(t);
  const titulo = (t.match(/^#\s+(.+)$/m) || [])[1] || nome;
  return { id: nome, nome: titulo.replace(/\s*\(.*\)\s*$/, ''), descricao: fm.description || '', comando: `/${nome}` };
}

function novidades() { return lerJson(NOVIDADES, []); }
function addNovidade(n) {
  const lista = novidades();
  lista.push({ id: crypto.randomBytes(4).toString('hex'), quando: new Date().toISOString(), status: 'pendente', ...n });
  gravarJson(NOVIDADES, lista);
}

function anotar(setor, texto) {
  const arq = path.join(DIR_C, '09-anotacoes.md');
  fs.appendFileSync(arq, `\n## ${agoraBR()} · pelo painel${setor ? ` · ${setor}` : ''}\n\n${texto.trim()}\n`, 'utf8');
}

function pastasRecentes() {
  const itens = [];
  const varrer = (base, tipo) => {
    const dir = path.join(RAIZ, base);
    if (!fs.existsSync(dir)) return;
    for (const n of fs.readdirSync(dir)) {
      const p = path.join(dir, n);
      if (n.startsWith('.') || n.startsWith('_')) continue;
      const st = fs.statSync(p);
      if (st.isDirectory()) {
        const status = path.join(p, 'status.md');
        const txt = fs.existsSync(status) ? fs.readFileSync(status, 'utf8') : '';
        const feitos = (txt.match(/- \[x\]/gi) || []).length;
        const total = (txt.match(/- \[[ x]\]/gi) || []).length;
        const finais = fs.existsSync(path.join(p, 'final')) ? fs.readdirSync(path.join(p, 'final')).filter((f) => /\.(png|jpe?g|mp4)$/i.test(f)).map((f) => `${base}/${n}/final/${f}`) : [];
        itens.push({ tipo, nome: n, caminho: `${base}/${n}`, titulo: (txt.match(/^#\s+(.+)$/m) || [])[1] || n, feitos, total, proximo: (txt.match(/Próximo passo:\s*(.+)/) || [])[1] || '', finais, mtime: st.mtimeMs });
      } else if (n.endsWith('.md')) {
        itens.push({ tipo, nome: n, caminho: `${base}/${n}`, titulo: n.replace(/\.md$/, ''), mtime: st.mtimeMs });
      }
    }
  };
  varrer('marketing', 'marketing');
  varrer('video/videos', 'video');
  varrer('admin/relatorios', 'relatorio');
  return itens.sort((a, b) => b.mtime - a.mtime);
}

function fila() {
  const dir = path.join(RAIZ, 'meta', 'fila');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => lerJson(path.join(dir, n), null)).filter(Boolean).sort((a, b) => a.quando.localeCompare(b.quando));
}

function caminhoSeguro(rel, bases) {
  const abs = path.resolve(RAIZ, rel);
  if (!bases.some((b) => abs.startsWith(path.resolve(RAIZ, b) + path.sep))) throw Object.assign(new Error('caminho não permitido'), { status: 403 });
  return abs;
}

const ARQ_CONHECIMENTO = /^\d{2}-[a-z0-9-]+\.md$/;

// ---------- rotas ----------
const rotas = [];
const rota = (m, padrao, fn) => {
  const nomes = [];
  const re = new RegExp('^' + padrao.replace(/:(\w+)/g, (_, n) => { nomes.push(n); return '([^/]+)'; }) + '$');
  rotas.push({ m, re, nomes, fn });
};

rota('GET', '/api/visao', async (req, res) => {
  const eq = lerJson(path.join(RAIZ, 'painel', 'equipe.json'), { setores: [] });
  const setores = eq.setores.map((s) => ({
    ...s,
    agentes: (s.agentes || []).map(lerAgente).concat((s.agentes_video || []).map(lerSkill)),
  }));
  let est = { carros: [] };
  try { est = lerEstoque(); } catch { /* sem estoque */ }
  const f = fila();
  json(res, 200, {
    empresa: eq.empresa,
    setores,
    pendencias: pendencias(),
    instalacao: lerInstalacao(),
    novidades: novidades().filter((n) => n.status === 'pendente').length,
    estoque: {
      disponiveis: est.carros.filter((c) => c.status === 'disponivel').length,
      reservados: est.carros.filter((c) => c.status === 'reservado').length,
      vendidos: est.carros.filter((c) => c.status === 'vendido').length,
      a_confirmar: est.carros.filter((c) => c.a_confirmar && c.status !== 'vendido').length,
      atualizado_em: est.atualizado_em,
    },
    fila: { agendados: f.filter((i) => i.status === 'agendado' || i.status === 'agendado_meta').length, erros: f.filter((i) => i.status === 'erro').length },
    tarefas: Object.keys(lerJson(path.join(RAIZ, 'tarefas', 'ativas.json'), {})).length,
    recentes: pastasRecentes().slice(0, 12),
  });
});

rota('GET', '/api/conhecimento', (req, res) => {
  const p = pendencias();
  const lista = fs.readdirSync(DIR_C).filter((n) => n.endsWith('.md')).sort().map((nome) => ({
    nome,
    titulo: (fs.readFileSync(path.join(DIR_C, nome), 'utf8').match(/^#\s+(.+)$/m) || [])[1] || nome,
    pendentes: p.porArquivo.find((a) => a.arquivo === nome)?.total || 0,
    itens: p.porArquivo.find((a) => a.arquivo === nome)?.itens || [],
    gerado: nome === '06-estoque.md',
    conteudo: fs.readFileSync(path.join(DIR_C, nome), 'utf8'),
  }));
  const recebidos = fs.existsSync(path.join(DIR_C, 'recebidos')) ? fs.readdirSync(path.join(DIR_C, 'recebidos')).filter((n) => !n.startsWith('.')) : [];
  json(res, 200, { arquivos: lista, recebidos, novidades: novidades() });
});

rota('PUT', '/api/conhecimento/:nome', async (req, res, p) => {
  const nome = decodeURIComponent(p.nome);
  if (!ARQ_CONHECIMENTO.test(nome) || nome === '06-estoque.md' || nome.startsWith('00-')) return json(res, 400, { erro: 'Esse arquivo não pode ser editado aqui.' });
  const { conteudo } = await corpoJson(req);
  fs.writeFileSync(path.join(DIR_C, nome), String(conteudo ?? ''), 'utf8');
  addNovidade({ tipo: 'edicao', arquivo: nome, texto: `O dono editou ${nome} pelo painel.` });
  json(res, 200, { ok: true });
});

rota('POST', '/api/informacao', async (req, res) => {
  const { setor, texto } = await corpoJson(req);
  if (!String(texto || '').trim()) return json(res, 400, { erro: 'Escreva a informação.' });
  anotar(setor, texto);
  addNovidade({ tipo: 'informacao', setor: setor || null, texto: String(texto).trim() });
  json(res, 200, { ok: true });
});

rota('POST', '/api/pendencia', async (req, res) => {
  const { arquivo, linha, item, resposta } = await corpoJson(req);
  if (!String(resposta || '').trim()) return json(res, 400, { erro: 'Escreva a resposta.' });
  anotar(null, `Resposta para ${arquivo} (linha ${linha}): "${item}"\n→ ${String(resposta).trim()}`);
  addNovidade({ tipo: 'resposta', arquivo, linha, item, texto: String(resposta).trim() });
  json(res, 200, { ok: true });
});

rota('POST', '/api/upload', async (req, res, p, url) => {
  const nome = path.basename(url.searchParams.get('nome') || 'arquivo').replace(/[^\p{L}\p{N} ._-]/gu, '_');
  const setor = url.searchParams.get('setor') || null;
  const destino = path.join(DIR_C, 'recebidos', `${hoje()}-${nome}`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, await corpo(req));
  addNovidade({ tipo: 'documento', setor, arquivo: `conhecimento/recebidos/${path.basename(destino)}`, texto: `Documento enviado pelo painel: ${nome}` });
  json(res, 200, { ok: true, arquivo: path.basename(destino) });
});

rota('GET', '/api/estoque', (req, res) => json(res, 200, lerEstoque()));

rota('POST', '/api/estoque/:id', async (req, res, p) => {
  const { status, preco } = await corpoJson(req);
  const dados = lerEstoque();
  const c = dados.carros.find((x) => x.id === decodeURIComponent(p.id));
  if (!c) return json(res, 404, { erro: 'Carro não encontrado' });
  if (status) {
    if (!['disponivel', 'reservado', 'vendido'].includes(status)) return json(res, 400, { erro: 'Status inválido' });
    c.status = status;
    c.vendido_em = status === 'vendido' ? hoje() : null;
    if (status === 'vendido') addNovidade({ tipo: 'vendido', texto: `${c.marca} ${c.modelo} ${c.ano_modelo} (${c.id}) marcado como VENDIDO pelo painel. Cancelar agendamentos e anúncios dele, oferecer post de entrega de chave e registrar a venda no /admin.` });
  }
  if (preco) {
    const v = Number(String(preco).replace(/\D/g, ''));
    if (!v) return json(res, 400, { erro: 'Preço inválido' });
    c.preco = v;
  }
  salvarEstoque(dados);
  json(res, 200, c);
});

rota('GET', '/api/fila', (req, res) => json(res, 200, fila()));

rota('GET', '/api/tarefas', (req, res) => {
  json(res, 200, { catalogo: lerJson(path.join(RAIZ, 'tarefas', 'catalogo.json'), {}), ativas: lerJson(path.join(RAIZ, 'tarefas', 'ativas.json'), {}) });
});

rota('POST', '/api/tarefas/:id', async (req, res, p) => {
  const { acao, hora, dias } = await corpoJson(req);
  const id = decodeURIComponent(p.id);
  if (!/^[a-z0-9-]+$/.test(id)) return json(res, 400, { erro: 'id inválido' });
  const args = [path.join(RAIZ, 'ferramentas', 'tarefas.mjs'), acao === 'desligar' ? 'remover' : 'criar', id];
  if (acao !== 'desligar' && hora) args.push('--hora', hora);
  if (acao !== 'desligar' && dias) args.push('--dias', dias);
  const r = spawnSync(process.execPath, args, { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return json(res, 400, { erro: (r.stderr || r.stdout).trim() });
  json(res, 200, { ok: true, detalhe: r.stdout.trim() });
});

rota('GET', '/api/arquivo', (req, res, p, url) => {
  const abs = caminhoSeguro(url.searchParams.get('caminho') || '', ['marketing', 'estoque/fotos', 'video/videos', 'marca', 'admin/relatorios']);
  if (!fs.existsSync(abs)) return json(res, 404, { erro: 'não encontrado' });
  const ext = path.extname(abs).toLowerCase();
  const tipos = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4', '.md': 'text/plain; charset=utf-8' };
  res.writeHead(200, { 'Content-Type': tipos[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(abs).pipe(res);
});

// ---------- conexões ----------
rota('GET', '/api/conexoes', (req, res) => {
  const raiz = lerEnv(path.join(RAIZ, '.env'));
  const atd = lerEnv(path.join(RAIZ, 'atendimento', '.env'));
  json(res, 200, {
    meta: { token: mascarar(raiz.META_TOKEN), page_id: raiz.META_PAGE_ID || '', ig_id: raiz.META_IG_USER_ID || '', pagina: raiz.META_PAGE_NOME || '', instagram: raiz.META_IG_USUARIO || '' },
    whatsapp: { instalado: fs.existsSync(path.join(RAIZ, '.wa-akg', '.env')), chave: mascarar(atd.WAAKG_API_KEY), painel_senha: atd.PAINEL_SENHA ? 'definida' : '' },
  });
});

rota('POST', '/api/conexoes/waakg', async (req, res) => {
  const { chave } = await corpoJson(req);
  if (!/^wag_[\w-]{8,}$/.test(String(chave || '').trim())) return json(res, 400, { erro: 'A chave do WA-AKG começa com wag_' });
  const arq = path.join(RAIZ, 'atendimento', '.env');
  if (!fs.existsSync(arq)) return json(res, 400, { erro: 'Instale o WhatsApp primeiro (/atendimento no Claude Code).' });
  gravarEnv(arq, { WAAKG_API_KEY: chave.trim() });
  json(res, 200, { ok: true, aviso: 'Chave salva. Reinicie o atendimento: node ferramentas/servicos.mjs parar atendimento e depois iniciar (ou peça ao Claude).' });
});

const GRAPH = () => `https://graph.facebook.com/${process.env.META_API_VERSION || 'v24.0'}`;
async function graph(caminho, params) {
  const u = new URL(`${GRAPH()}/${caminho}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error?.message || `Meta ${r.status}`);
  return j;
}

rota('POST', '/api/meta/token', async (req, res) => {
  const { token, app_id, app_secret } = await corpoJson(req);
  let t = String(token || '').trim();
  if (!t) return json(res, 400, { erro: 'Cole o token.' });
  try {
    if (app_id && app_secret) {
      const longo = await graph('oauth/access_token', { grant_type: 'fb_exchange_token', client_id: app_id, client_secret: app_secret, fb_exchange_token: t });
      t = longo.access_token;
    }
    const contas = await graph('me/accounts', { access_token: t, fields: 'id,name,access_token,instagram_business_account{id,username}' });
    const paginas = (contas.data || []).map((p) => ({ id: p.id, nome: p.name, instagram: p.instagram_business_account?.username || null }));
    if (!paginas.length) return json(res, 400, { erro: 'Esse login não administra nenhuma Página. Entre com o Facebook que é administrador da Página da loja.' });
    PENDENTE_META = { contas: contas.data, longo: Boolean(app_id && app_secret) };
    json(res, 200, { paginas, longo: PENDENTE_META.longo });
  } catch (e) { json(res, 400, { erro: `A Meta recusou: ${e.message}` }); }
});
let PENDENTE_META = null;

rota('POST', '/api/meta/pagina', async (req, res) => {
  const { page_id } = await corpoJson(req);
  const p = PENDENTE_META?.contas?.find((c) => c.id === page_id);
  if (!p) return json(res, 400, { erro: 'Cole o token de novo e escolha a Página.' });
  gravarEnv(path.join(RAIZ, '.env'), {
    META_TOKEN: p.access_token, META_PAGE_ID: p.id, META_PAGE_NOME: p.name.replace(/[\r\n]/g, ' '),
    META_IG_USER_ID: p.instagram_business_account?.id || '', META_IG_USUARIO: p.instagram_business_account?.username || '',
    META_API_VERSION: process.env.META_API_VERSION || 'v24.0',
  });
  const aviso = !p.instagram_business_account ? 'A Página não tem Instagram profissional vinculado: só o Facebook vai funcionar até vincular.' :
    !PENDENTE_META.longo ? 'Conectado com token de curta duração (vence em ~1 h). Para não vencer, refaça informando o ID e a chave secreta do app.' : null;
  PENDENTE_META = null;
  json(res, 200, { ok: true, pagina: p.name, instagram: p.instagram_business_account?.username || null, aviso });
});

// ---------- perguntar à equipe (Claude Code, só leitura) ----------
rota('POST', '/api/perguntar', async (req, res) => {
  const { pergunta } = await corpoJson(req);
  if (!String(pergunta || '').trim()) return json(res, 400, { erro: 'Escreva a pergunta.' });
  const { acharClaude } = await import('../atendimento/lib/claude-code.js');
  const c = acharClaude();
  if (!c) return json(res, 500, { erro: 'Claude Code não encontrado neste computador.' });
  const prompt = `Pergunta feita pelo painel da equipe (responda em português simples, no máximo 12 linhas, sem markdown pesado). ` +
    `Use só o que está nos arquivos desta pasta (CLAUDE.md, conhecimento/, estoque/, .claude/agents/, painel/equipe.json, marketing/, admin/relatorios/). ` +
    `Se a resposta depender de algo marcado ⚠ A CONFIRMAR, diga que ainda não está confirmado. Não altere nenhum arquivo.\n\nPergunta: ${String(pergunta).trim()}`;
  const args = [...c.pre, '-p', '--tools', 'Read', 'Glob', 'Grep', '--allowedTools', 'Read', 'Glob', 'Grep', '--strict-mcp-config', '--output-format', 'text', '--model', 'sonnet'];
  const r = await new Promise((ok) => {
    const proc = spawn(c.cmd, args, { cwd: RAIZ, windowsHide: true });
    let out = ''; let err = '';
    const t = setTimeout(() => proc.kill(), 180000);
    proc.stdout.on('data', (d) => { out += d; });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('close', (code) => { clearTimeout(t); ok({ code, out: out.trim(), err: err.trim() }); });
    proc.stdin.end(prompt, 'utf8');
  });
  if (r.code !== 0 || !r.out) return json(res, 500, { erro: `A equipe não conseguiu responder agora. ${r.err.slice(0, 200)}` });
  json(res, 200, { resposta: r.out });
});

// ---------- servidor ----------
const HTML = path.join(RAIZ, 'painel', 'index.html');
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    // Proteção contra sites de fora acionando o painel local: só aceita este endereço e, para mudar algo, o cabeçalho próprio.
    const host = String(req.headers.host || '');
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return json(res, 403, { erro: 'acesso só por localhost' });
    if (req.method !== 'GET' && req.headers['x-painel'] !== '1') return json(res, 403, { erro: 'requisição recusada' });
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(HTML));
    }
    for (const r of rotas) {
      if (r.m !== req.method) continue;
      const m = url.pathname.match(r.re);
      if (!m) continue;
      const p = Object.fromEntries(r.nomes.map((n, i) => [n, m[i + 1]]));
      return await r.fn(req, res, p, url);
    }
    json(res, 404, { erro: 'não encontrado' });
  } catch (e) {
    console.error('[painel]', req.method, url.pathname, e.message);
    if (!res.headersSent) json(res, e.status || 500, { erro: e.message });
  }
});

servidor.listen(PORTA, '127.0.0.1', () => console.log(`Painel da equipe: http://localhost:${PORTA}`));
servidor.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`O painel já está ligado em http://localhost:${PORTA}`); process.exit(0); }
  throw e;
});
