// Integrações configuráveis pelo painel: .env (chaves), túnel público e webhook do WA-AKG.
import fs from 'node:fs';
import path from 'node:path';

/** Chaves do .env que o painel pode alterar. */
export const CHAVES_EDITAVEIS = ['PUBLIC_URL'];

/** Atualiza (ou acrescenta) linhas do .env e aplica em process.env. Valores com quebra de linha são recusados. */
export function atualizarEnv(raiz, pares) {
  const arquivo = path.join(raiz, '.env');
  let linhas = [];
  try { linhas = fs.readFileSync(arquivo, 'utf8').replace(/\r/g, '').split('\n'); } catch { /* cria */ }
  if (linhas.at(-1) === '') linhas.pop();
  for (const [k, v0] of Object.entries(pares)) {
    const v = String(v0 ?? '').trim();
    if (/[\r\n]/.test(v)) throw new Error(`${k}: valor inválido`);
    const i = linhas.findIndex((l) => l.startsWith(`${k}=`));
    if (i >= 0) linhas[i] = `${k}=${v}`;
    else linhas.push(`${k}=${v}`);
    process.env[k] = v;
  }
  fs.writeFileSync(arquivo, linhas.join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(arquivo, 0o600); } catch { /* Windows */ }
}

/** "sk-…abcd" → "••••abcd" (nunca devolve a chave inteira ao navegador). */
export function mascarar(v) {
  if (!v) return '';
  return v.length <= 8 ? '••••' : `••••${v.slice(-4)}`;
}

/**
 * Endereço do túnel rápido da Cloudflare (muda a cada reinício do cloudflared).
 * O cloudflared publica em 127.0.0.1:20241/quicktunnel → { hostname }.
 */
export async function enderecoDoTunel() {
  const portas = (process.env.TUNEL_METRICS || '20241,20242,20243').split(',');
  for (const p of portas) {
    try {
      const r = await fetch(`http://127.0.0.1:${p.trim()}/quicktunnel`, { signal: AbortSignal.timeout(2000) });
      if (!r.ok) continue;
      const j = await r.json();
      if (j?.hostname) return `https://${j.hostname}`;
    } catch { /* porta sem cloudflared */ }
  }
  return null;
}

/**
 * Garante um único webhook desta assistente apontando para `${base}/webhook`.
 * O WA-AKG só entrega para HTTPS público (bloqueia localhost e IP privado).
 */
export async function sincronizarWebhook(wa, base, segredo) {
  if (!wa.configurado) return { ok: false, detalhe: 'WhatsApp não configurado' };
  const alvo = `${String(base || '').replace(/\/+$/, '')}/webhook`;
  if (!/^https:\/\//.test(alvo) || /\/\/(localhost|127\.|10\.|192\.168\.)/.test(alvo)) {
    return { ok: false, url: alvo, detalhe: 'o WA-AKG só envia para endereço HTTPS público: ligue o túnel ou configure um domínio' };
  }
  const lista = await wa.listarWebhooks();
  // Nossos: pelo nome, ou qualquer um que aponte para /webhook de um túnel/endereço desta assistente.
  const nossos = lista.filter((w) => w.name === 'Atendimento VM Multimarcas' || w.name === 'SDR WhatsApp (Claude)' || w.url === alvo);
  const [principal, ...sobras] = nossos;
  for (const w of sobras) await wa.removerWebhook(w.id).catch(() => {});
  if (!principal) {
    await wa.registrarWebhook({ url: alvo, secret: segredo });
    return { ok: true, url: alvo, detalhe: 'webhook criado' };
  }
  if (principal.url !== alvo || !principal.isActive || (segredo && principal.secret !== segredo)) {
    await wa.atualizarWebhook(principal.id, { url: alvo, secret: segredo });
    return { ok: true, url: alvo, detalhe: 'webhook atualizado' };
  }
  return { ok: true, url: alvo, detalhe: 'webhook em dia' };
}
