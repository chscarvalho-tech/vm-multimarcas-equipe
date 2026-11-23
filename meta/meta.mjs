// Publicação orgânica no Instagram e na Página do Facebook pela Graph API oficial da Meta.
// Usado pelo servidor MCP (meta/servidor-mcp.mjs) e pelo processador da fila (meta/processar-fila.mjs).
//
// Como funciona o agendamento:
// - Cada publicação agendada vira um arquivo em meta/fila/<id>.json.
// - Facebook: quando a data é de 15 min a 29 dias no futuro, o post já é enviado à Meta com
//   agendamento nativo (sai na hora mesmo com o computador desligado).
// - Instagram: a API não tem agendamento nativo. O item fica na fila e o processador
//   (tarefa do Windows a cada 10 min, criada no /instalar) publica quando chega a hora.
//   Se o computador estiver desligado na hora, publica assim que ligar e registra o atraso.
//
// Imagens no Instagram: a API exige uma URL pública. Subimos a foto na Página do Facebook como
// "não publicada" e usamos o endereço dela (CDN da própria Meta). Nada fica visível na Página.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIR_FILA = path.join(RAIZ, 'meta', 'fila');

export function carregarEnv() {
  const arq = path.join(RAIZ, '.env');
  if (fs.existsSync(arq)) {
    try { process.loadEnvFile(arq); } catch { /* .env malformado: segue com o ambiente */ }
  }
  return {
    token: process.env.META_TOKEN || '',
    pageId: process.env.META_PAGE_ID || '',
    igId: process.env.META_IG_USER_ID || '',
    versao: process.env.META_API_VERSION || 'v24.0',
  };
}

const TIPOS = ['feed', 'carrossel', 'reels', 'story'];
const REDES = ['instagram', 'facebook'];
const IMG = /\.(jpe?g|png)$/i;
const VID = /\.(mp4|mov)$/i;

class Meta {
  constructor(cfg = carregarEnv()) {
    this.cfg = cfg;
    this.base = `https://graph.facebook.com/${cfg.versao}`;
  }

  get configurado() {
    return Boolean(this.cfg.token && this.cfg.pageId);
  }

  async chamar(metodo, caminho, { params = {}, form = null } = {}) {
    if (!this.cfg.token) throw new Error('Meta não conectada: falta o token (abra /painel → Conexões).');
    const url = new URL(caminho.startsWith('http') ? caminho : `${this.base}/${caminho.replace(/^\//, '')}`);
    let body;
    if (form) {
      form.append('access_token', this.cfg.token);
      body = form;
    } else if (metodo === 'GET') {
      for (const [k, v] of Object.entries({ ...params, access_token: this.cfg.token })) url.searchParams.set(k, v);
    } else {
      body = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])), access_token: this.cfg.token });
    }
    const res = await fetch(url, { method: metodo, body, signal: AbortSignal.timeout(120000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
      const e = json.error || {};
      throw new Error(`Meta ${res.status}: ${e.message || 'erro desconhecido'}${e.error_user_msg ? ` (${e.error_user_msg})` : ''}`);
    }
    return json;
  }

  async status() {
    const r = { configurado: this.configurado, pagina: null, instagram: null, avisos: [] };
    if (!this.cfg.token) { r.avisos.push('Sem token. Abra /painel → Conexões.'); return r; }
    try {
      const p = await this.chamar('GET', this.cfg.pageId, { params: { fields: 'name,instagram_business_account{id,username,followers_count}' } });
      r.pagina = p.name;
      const ig = p.instagram_business_account;
      if (ig) r.instagram = { id: ig.id, usuario: ig.username, seguidores: ig.followers_count };
      if (!ig) r.avisos.push('A Página não tem conta do Instagram profissional vinculada.');
      if (ig && this.cfg.igId && ig.id !== this.cfg.igId) r.avisos.push(`META_IG_USER_ID (${this.cfg.igId}) difere do Instagram vinculado (${ig.id}).`);
    } catch (e) { r.avisos.push(e.message); }
    return r;
  }

  async _arquivo(caminho) {
    const abs = path.isAbsolute(caminho) ? caminho : path.join(RAIZ, caminho);
    if (!fs.existsSync(abs)) throw new Error(`Arquivo não encontrado: ${caminho}`);
    const buf = fs.readFileSync(abs);
    const tipo = VID.test(abs) ? 'video/mp4' : abs.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return { abs, buf, blob: new Blob([buf], { type: tipo }), nome: path.basename(abs) };
  }

  /** Sobe a foto na Página como não publicada. Devolve { id, url }. */
  async fotoNaoPublicada(caminho, { temporaria = false } = {}) {
    const a = await this._arquivo(caminho);
    const form = new FormData();
    form.append('source', a.blob, a.nome);
    form.append('published', 'false');
    if (temporaria) form.append('temporary', 'true');
    const r = await this.chamar('POST', `${this.cfg.pageId}/photos`, { form });
    const info = await this.chamar('GET', r.id, { params: { fields: 'images' } });
    const maior = (info.images || []).sort((x, y) => y.width - x.width)[0];
    return { id: r.id, url: maior?.source };
  }

  // ---------- Facebook ----------

  async publicarFacebook(item, { agendarPara = null } = {}) {
    const msg = item.legenda || '';
    const quando = agendarPara ? Math.floor(agendarPara.getTime() / 1000) : null;
    const extras = quando ? { published: 'false', scheduled_publish_time: String(quando) } : {};
    if (item.tipo === 'reels' || item.midias.some((m) => VID.test(m))) {
      const a = await this._arquivo(item.midias[0]);
      const form = new FormData();
      form.append('source', a.blob, a.nome);
      form.append('description', msg);
      for (const [k, v] of Object.entries(extras)) form.append(k, v);
      const r = await this.chamar('POST', `https://graph-video.facebook.com/${this.cfg.versao}/${this.cfg.pageId}/videos`, { form });
      return { facebook_id: r.id };
    }
    if (item.midias.length === 1) {
      const a = await this._arquivo(item.midias[0]);
      const form = new FormData();
      form.append('source', a.blob, a.nome);
      form.append('caption', msg);
      for (const [k, v] of Object.entries(extras)) form.append(k, v);
      const r = await this.chamar('POST', `${this.cfg.pageId}/photos`, { form });
      return { facebook_id: r.post_id || r.id };
    }
    const anexos = [];
    for (const m of item.midias) anexos.push({ media_fbid: (await this.fotoNaoPublicada(m, { temporaria: Boolean(quando) })).id });
    const params = { message: msg, ...extras };
    anexos.forEach((a, i) => { params[`attached_media[${i}]`] = a; });
    const r = await this.chamar('POST', `${this.cfg.pageId}/feed`, { params });
    return { facebook_id: r.id };
  }

  // ---------- Instagram ----------

  async _esperarContainer(id, maxSeg = 300) {
    const fim = Date.now() + maxSeg * 1000;
    while (Date.now() < fim) {
      const s = await this.chamar('GET', id, { params: { fields: 'status_code,status' } });
      if (s.status_code === 'FINISHED') return;
      if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram recusou a mídia: ${s.status || s.status_code}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
    throw new Error('Instagram demorou demais para processar a mídia (tente de novo em alguns minutos).');
  }

  async _containerImagem(caminho, extra = {}) {
    const { url } = await this.fotoNaoPublicada(caminho);
    if (!url) throw new Error('Não consegui gerar o endereço da imagem para o Instagram.');
    const r = await this.chamar('POST', `${this.cfg.igId}/media`, { params: { image_url: url, ...extra } });
    return r.id;
  }

  async _containerVideo(caminho, extra) {
    const a = await this._arquivo(caminho);
    const c = await this.chamar('POST', `${this.cfg.igId}/media`, { params: { upload_type: 'resumable', ...extra } });
    const res = await fetch(`https://rupload.facebook.com/ig-api-upload/${this.cfg.versao}/${c.id}`, {
      method: 'POST',
      headers: { Authorization: `OAuth ${this.cfg.token}`, offset: '0', file_size: String(a.buf.length) },
      body: a.buf,
      signal: AbortSignal.timeout(600000),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.success === false) throw new Error(`Falha ao enviar o vídeo ao Instagram: ${j.debug_info?.message || res.status}`);
    return c.id;
  }

  async publicarInstagram(item) {
    if (!this.cfg.igId) throw new Error('Instagram não conectado: falta META_IG_USER_ID (abra /painel → Conexões).');
    const legenda = item.legenda || '';
    let container;
    if (item.tipo === 'reels') {
      container = await this._containerVideo(item.midias[0], { media_type: 'REELS', caption: legenda, share_to_feed: 'true' });
    } else if (item.tipo === 'story') {
      container = VID.test(item.midias[0])
        ? await this._containerVideo(item.midias[0], { media_type: 'STORIES' })
        : await this._containerImagem(item.midias[0], { media_type: 'STORIES' });
    } else if (item.tipo === 'carrossel') {
      const filhos = [];
      for (const m of item.midias) {
        filhos.push(VID.test(m)
          ? await this._containerVideo(m, { media_type: 'VIDEO', is_carousel_item: 'true' })
          : await this._containerImagem(m, { is_carousel_item: 'true' }));
      }
      for (const f of filhos) await this._esperarContainer(f);
      container = (await this.chamar('POST', `${this.cfg.igId}/media`, { params: { media_type: 'CAROUSEL', children: filhos.join(','), caption: legenda } })).id;
    } else {
      container = await this._containerImagem(item.midias[0], { caption: legenda });
    }
    await this._esperarContainer(container);
    const r = await this.chamar('POST', `${this.cfg.igId}/media_publish`, { params: { creation_id: container } });
    let link = null;
    try { link = (await this.chamar('GET', r.id, { params: { fields: 'permalink' } })).permalink; } catch { /* link é cortesia */ }
    return { instagram_id: r.id, instagram_link: link };
  }

  async resultadosRecentes(limite = 10) {
    if (!this.cfg.igId) throw new Error('Instagram não conectado.');
    const r = await this.chamar('GET', `${this.cfg.igId}/media`, {
      params: { fields: 'id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count', limit: String(limite) },
    });
    const itens = [];
    for (const m of r.data || []) {
      let alcance = null;
      try {
        const ins = await this.chamar('GET', `${m.id}/insights`, { params: { metric: 'reach,saved,shares' } });
        alcance = Object.fromEntries((ins.data || []).map((d) => [d.name, d.values?.[0]?.value ?? d.total_value?.value ?? null]));
      } catch { /* métricas indisponíveis para alguns tipos */ }
      itens.push({
        data: m.timestamp, tipo: m.media_product_type || m.media_type, link: m.permalink,
        legenda: (m.caption || '').slice(0, 80), curtidas: m.like_count, comentarios: m.comments_count, ...alcance,
      });
    }
    return itens;
  }
}

// ---------- Fila ----------

export function validarItem({ tipo, redes, midias, quando }) {
  const erros = [];
  if (!TIPOS.includes(tipo)) erros.push(`tipo deve ser ${TIPOS.join(' | ')}`);
  if (!Array.isArray(redes) || !redes.length || redes.some((r) => !REDES.includes(r))) erros.push('redes: instagram e/ou facebook');
  if (!Array.isArray(midias) || !midias.length) erros.push('informe pelo menos um arquivo em midias');
  for (const m of midias ?? []) {
    const abs = path.isAbsolute(m) ? m : path.join(RAIZ, m);
    if (!fs.existsSync(abs)) erros.push(`arquivo não existe: ${m}`);
    else if (!IMG.test(m) && !VID.test(m)) erros.push(`formato não aceito (use JPG, PNG ou MP4): ${m}`);
  }
  if (tipo === 'carrossel' && (midias?.length < 2 || midias?.length > 10)) erros.push('carrossel precisa de 2 a 10 arquivos');
  if (tipo === 'reels' && !VID.test(midias?.[0] ?? '')) erros.push('reels precisa de um MP4');
  if (['feed', 'story'].includes(tipo) && midias?.length !== 1) erros.push(`${tipo} usa 1 arquivo`);
  if (quando !== 'agora' && Number.isNaN(new Date(quando).getTime())) erros.push('quando: use "agora" ou data e hora, ex.: 2026-11-25T18:30');
  return erros;
}

export function criarItem(dados) {
  fs.mkdirSync(DIR_FILA, { recursive: true });
  const id = `${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(3).toString('hex')}`;
  const quando = dados.quando === 'agora' ? new Date() : new Date(dados.quando);
  const item = {
    id, tipo: dados.tipo, redes: dados.redes, legenda: dados.legenda || '', midias: dados.midias,
    quando: quando.toISOString(), origem: dados.origem || null, status: 'agendado',
    criado_em: new Date().toISOString(), resultado: {}, erros: [],
  };
  salvarItem(item);
  return item;
}

export function salvarItem(item) {
  fs.writeFileSync(path.join(DIR_FILA, `${item.id}.json`), JSON.stringify(item, null, 2) + '\n', 'utf8');
}

export function listarFila(status) {
  if (!fs.existsSync(DIR_FILA)) return [];
  return fs.readdirSync(DIR_FILA).filter((n) => n.endsWith('.json'))
    .map((n) => JSON.parse(fs.readFileSync(path.join(DIR_FILA, n), 'utf8')))
    .filter((i) => !status || status === 'todos' || i.status === status)
    .sort((a, b) => a.quando.localeCompare(b.quando));
}

export function lerItem(id) {
  const arq = path.join(DIR_FILA, `${path.basename(id)}.json`);
  if (!fs.existsSync(arq)) throw new Error(`Agendamento ${id} não encontrado.`);
  return JSON.parse(fs.readFileSync(arq, 'utf8'));
}

/**
 * Executa um item: Facebook com agendamento nativo quando dá; Instagram na hora certa.
 * Idempotente: não repete a rede que já foi feita.
 */
export async function executarItem(item, { forcar = false } = {}) {
  const meta = new Meta();
  const agora = Date.now();
  const hora = new Date(item.quando).getTime();
  const venceu = forcar || hora <= agora + 60_000;
  item.erros = item.erros || [];

  if (item.redes.includes('facebook') && !item.resultado.facebook_id) {
    const faltaMin = (hora - agora) / 60000;
    const nativo = !forcar && faltaMin >= 15 && faltaMin <= 29 * 24 * 60;
    if (venceu || nativo) {
      try {
        Object.assign(item.resultado, await meta.publicarFacebook(item, { agendarPara: nativo ? new Date(hora) : null }));
        item.resultado.facebook_modo = nativo ? 'agendado na Meta' : 'publicado';
      } catch (e) { item.erros.push(`facebook: ${e.message}`); }
    }
  }
  if (item.redes.includes('instagram') && !item.resultado.instagram_id && venceu) {
    try {
      Object.assign(item.resultado, await meta.publicarInstagram(item));
      const atraso = Math.round((Date.now() - hora) / 60000);
      if (atraso > 20) item.resultado.atraso_min = atraso;
    } catch (e) { item.erros.push(`instagram: ${e.message}`); }
  }
  const fbOk = !item.redes.includes('facebook') || item.resultado.facebook_id;
  const igOk = !item.redes.includes('instagram') || item.resultado.instagram_id;
  // Tudo entregue: "agendado_meta" quando a Meta ainda vai soltar o post (só Facebook, data futura).
  if (fbOk && igOk) item.status = hora > Date.now() + 60_000 ? 'agendado_meta' : 'publicado';
  else if (venceu && item.erros.length) item.status = 'erro';
  item.atualizado_em = new Date().toISOString();
  salvarItem(item);
  return item;
}

export async function processarFila() {
  const feitos = [];
  for (const item of listarFila('agendado')) {
    const hora = new Date(item.quando).getTime();
    const faltaMin = (hora - Date.now()) / 60000;
    const fbPendente = item.redes.includes('facebook') && !item.resultado.facebook_id && faltaMin >= 15;
    if (hora <= Date.now() + 60_000 || fbPendente) feitos.push(await executarItem(item));
  }
  return feitos;
}

export { Meta };
