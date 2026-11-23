// Cliente mínimo da API REST do WA-AKG (https://github.com/mrifqidaffaaditya/WA-AKG).

export const NOME_WEBHOOK = 'Atendimento VM Multimarcas';
export const EVENTOS_WEBHOOK = ['message.received', 'message.sent'];

export class WaAkg {
  constructor({ url, apiKey, sessao }) {
    this.url = (url || '').replace(/\/+$/, '').replace(/\/api$/, '');
    this.apiKey = apiKey;
    this.sessao = sessao;
  }

  get configurado() {
    return Boolean(this.url && this.apiKey && this.sessao);
  }

  /** Chamada sem lançar erro por status HTTP: devolve { status, json }. */
  async bruto(metodo, caminho, corpo) {
    if (!this.configurado) throw new Error('WA-AKG não configurado (WAAKG_URL, WAAKG_API_KEY, WAAKG_SESSION)');
    const res = await fetch(`${this.url}/api${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', 'X-API-Key': this.apiKey },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(30000),
    });
    const texto = await res.text();
    let json;
    try { json = texto ? JSON.parse(texto) : {}; } catch { json = { raw: texto }; }
    return { status: res.status, ok: res.ok && json?.status !== false, json, texto };
  }

  async req(metodo, caminho, corpo) {
    const r = await this.bruto(metodo, caminho, corpo);
    if (!r.ok) {
      const j = r.json;
      throw Object.assign(new Error(`WA-AKG ${metodo} ${caminho} → ${r.status}: ${j?.message || j?.error || r.texto.slice(0, 200)}`), { status: r.status });
    }
    return r.json;
  }

  get _s() {
    return encodeURIComponent(this.sessao);
  }

  _rota(jid, sufixo) {
    return `/messages/${this._s}/${encodeURIComponent(jid)}/${sufixo}`;
  }

  /** Envia texto e devolve o id da mensagem no WhatsApp (quando o WA-AKG informa). */
  async enviarTexto(jid, texto) {
    const r = await this.req('POST', this._rota(jid, 'send'), { message: { text: texto } });
    return r?.data?.key?.id ?? null;
  }

  async enviarMidia(jid, { tipo, url, legenda, nomeArquivo }) {
    let message;
    if (tipo === 'imagem') message = { image: { url }, caption: legenda || undefined };
    else if (tipo === 'video') message = { video: { url }, caption: legenda || undefined };
    else if (tipo === 'documento') {
      const nome = nomeArquivo || decodeURIComponent(url.split('/').pop().split('?')[0]) || 'arquivo.pdf';
      const mimetype = nome.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
      message = { document: { url }, mimetype, fileName: nome, caption: legenda || undefined };
    } else throw new Error(`tipo de mídia não suportado: ${tipo}`);
    const r = await this.req('POST', this._rota(jid, 'send'), { message });
    return r?.data?.key?.id ?? null;
  }

  async digitando(jid) {
    try {
      await this.req('POST', `/chat/${this._s}/${encodeURIComponent(jid)}/presence`, { presence: 'composing' });
    } catch { /* indicador de digitação é cosmético */ }
  }

  status() {
    return this.req('GET', `/sessions/${this._s}`);
  }

  // ---- sessão (conexão do número) ----

  /** Situação da sessão: { existe, status, conectado, numero, nome, pairingCode }. */
  async sessaoInfo() {
    const r = await this.bruto('GET', `/sessions/${this._s}`);
    if (r.status === 404) return { existe: false, status: 'INEXISTENTE', conectado: false };
    if (!r.ok) throw new Error(`WA-AKG respondeu ${r.status}: ${r.json?.message || r.texto.slice(0, 160)}`);
    const d = r.json?.data ?? {};
    const conectado = String(d.status || '').toUpperCase() === 'CONNECTED';
    const me = d.me || null;
    return {
      existe: true,
      status: d.status || 'DESCONHECIDO',
      conectado,
      numero: me?.id ? String(me.id).split(':')[0].split('@')[0] : null,
      nome: me?.name || me?.verifiedName || null,
      pairingCode: d.pairingCode || null,
      ativa: Boolean(d.hasInstance),
    };
  }

  criarSessao(nome) {
    return this.req('POST', '/sessions', { name: nome, sessionId: this.sessao });
  }

  /** start | stop | restart | logout */
  acao(acao, corpo) {
    return this.req('POST', `/sessions/${this._s}/${acao}`, corpo ?? {});
  }

  /** QR code em data URL, ou null se ainda não gerou / já conectou. */
  async qr() {
    const r = await this.bruto('GET', `/sessions/${this._s}/qr`);
    if (r.ok && r.json?.base64) return { qr: r.json.base64 };
    if (r.json?.connected) return { conectado: true };
    return { qr: null };
  }

  /** Código de 8 letras para conectar digitando no celular (alternativa ao QR). */
  async codigoPareamento(telefone) {
    const r = await this.req('POST', `/sessions/${this._s}/pair`, { phoneNumber: telefone });
    return r?.data?.pairingCode ?? null;
  }

  /** Desliga comandos, auto-resposta e boas-vindas do próprio WA-AKG: só a assistente responde. */
  async silenciarRespostasProprias() {
    const feitos = [];
    try {
      // "enabled" só é gravado na criação; SPECIFIC com lista vazia = auto-resposta para ninguém.
      await this.req('POST', `/sessions/${this._s}/bot-config`, {
        botMode: 'OWNER', autoReplyMode: 'SPECIFIC', autoReplyAllowedJids: [], welcomeMessage: null, autoRead: false,
      });
      feitos.push('auto-resposta e boas-vindas do WA-AKG desligadas');
    } catch (e) { feitos.push(`bot-config: ${e.message}`); }
    try {
      const lista = await this.req('GET', `/autoreplies/${this._s}`);
      const itens = Array.isArray(lista?.data) ? lista.data : [];
      for (const a of itens) await this.req('DELETE', `/autoreplies/${this._s}/${encodeURIComponent(a.id)}`);
      if (itens.length) feitos.push(`${itens.length} resposta(s) automática(s) removida(s)`);
    } catch (e) { feitos.push(`autoreplies: ${e.message}`); }
    return feitos;
  }

  // ---- webhook ----

  async listarWebhooks() {
    const r = await this.req('GET', `/webhooks/${this._s}`);
    return Array.isArray(r?.data) ? r.data : [];
  }

  registrarWebhook({ url, secret, nome = NOME_WEBHOOK }) {
    return this.req('POST', `/webhooks/${this._s}`, { name: nome, url, secret: secret || undefined, events: EVENTOS_WEBHOOK });
  }

  atualizarWebhook(id, { url, secret, nome = NOME_WEBHOOK }) {
    return this.req('PUT', `/webhooks/${this._s}/${encodeURIComponent(id)}`, { name: nome, url, secret: secret || null, events: EVENTOS_WEBHOOK, isActive: true });
  }

  removerWebhook(id) {
    return this.req('DELETE', `/webhooks/${this._s}/${encodeURIComponent(id)}`);
  }
}
