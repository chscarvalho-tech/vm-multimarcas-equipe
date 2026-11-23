// Registra (ou atualiza) este servidor como webhook da sessão no WA-AKG.
// Uso: npm run registrar-webhook
// O servidor já faz isso sozinho a cada minuto; este script serve para conferir à mão.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WaAkg } from '../lib/waakg.js';
import { enderecoDoTunel, sincronizarWebhook } from '../lib/integracoes.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(raiz, '.env')); } catch { /* usa o ambiente */ }

const wa = new WaAkg({ url: process.env.WAAKG_URL, apiKey: process.env.WAAKG_API_KEY, sessao: process.env.WAAKG_SESSION });
if (!wa.configurado) {
  console.error('Preencha WAAKG_URL, WAAKG_API_KEY e WAAKG_SESSION no .env.');
  process.exit(1);
}

// O WA-AKG só entrega para HTTPS público: WEBHOOK_BASE_URL, senão o túnel ativo, senão PUBLIC_URL.
const base = process.env.WEBHOOK_BASE_URL || (await enderecoDoTunel()) || process.env.PUBLIC_URL;

try {
  const s = await wa.sessaoInfo();
  console.log(`Sessão "${wa.sessao}": ${s.existe ? s.status : 'ainda não criada (conecte pelo painel do atendimento: aba WhatsApp)'}`);
  if (!s.existe) process.exit(1);
} catch (e) {
  console.error(`Não consegui consultar o WA-AKG: ${e.message}`);
  process.exit(1);
}

const r = await sincronizarWebhook(wa, base, process.env.WEBHOOK_SECRET);
console.log(r.ok ? `${r.detalhe}: ${r.url}` : `Falhou: ${r.detalhe}`);
process.exit(r.ok ? 0 : 1);
