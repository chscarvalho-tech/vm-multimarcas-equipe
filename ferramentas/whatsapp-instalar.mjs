#!/usr/bin/env node
// Instala o WhatsApp do atendimento neste computador (rodado pelo /instalar e pelo /atendimento):
//   1. confere o Docker Desktop
//   2. baixa o WA-AKG em .wa-akg/ e cria o .env dele (senhas aleatórias, fuso de São Paulo)
//   3. sobe o WA-AKG no Docker (a primeira vez leva de 5 a 15 minutos)
//   4. prepara o atendimento/.env (senha do painel e segredo do webhook)
//   5. baixa o cloudflared (túnel HTTPS gratuito, exigido pelo WA-AKG para o webhook)
//
//   node ferramentas/whatsapp-instalar.mjs            → faz o que faltar
//   node ferramentas/whatsapp-instalar.mjs --status   → só mostra o que já está pronto
//
// Nunca imprime as senhas inteiras: elas ficam em .wa-akg/.env e atendimento/.env.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WA = path.join(RAIZ, '.wa-akg');
const ATD = path.join(RAIZ, 'atendimento');
const BIN = path.join(RAIZ, 'ferramentas', 'bin');
const WIN = process.platform === 'win32';
const CLOUDFLARED = path.join(BIN, WIN ? 'cloudflared.exe' : 'cloudflared');
const so = process.argv.includes('--status');

const rodar = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, ...opts });
const passo = (ok, txt, dica = '') => console.log(`${ok ? '✓' : '✗'} ${txt}${!ok && dica ? `\n    → ${dica}` : ''}`);
const aleatorio = (n = 24) => crypto.randomBytes(n).toString('base64url');

function lerEnv(arq) {
  const m = {};
  if (!fs.existsSync(arq)) return m;
  for (const l of fs.readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const i = l.indexOf('=');
    if (i > 0 && !l.trimStart().startsWith('#')) m[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^"|"$/g, '');
  }
  return m;
}

function gravarEnv(arq, pares) {
  let linhas = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8').replace(/\r/g, '').split('\n') : [];
  if (linhas.at(-1) === '') linhas.pop();
  for (const [k, v] of Object.entries(pares)) {
    const i = linhas.findIndex((l) => l.startsWith(`${k}=`));
    if (i >= 0) linhas[i] = `${k}=${v}`; else linhas.push(`${k}=${v}`);
  }
  fs.writeFileSync(arq, linhas.join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });
}

// 1. Docker
const docker = rodar('docker', ['info', '--format', '{{.ServerVersion}}']);
const dockerOk = docker.status === 0;
passo(dockerOk, `Docker Desktop ${dockerOk ? docker.stdout.trim() : 'não está rodando'}`,
  'Instale o Docker Desktop (docker.com/products/docker-desktop), abra uma vez, aceite os termos e deixe marcado "Start Docker Desktop when you sign in". Depois rode de novo.');

// 2. WA-AKG baixado + .env
const baixado = fs.existsSync(path.join(WA, 'docker-compose.yml'));
if (!baixado && !so) {
  const g = rodar('git', ['clone', '--depth', '1', 'https://github.com/mrifqidaffaaditya/WA-AKG.git', WA], { stdio: 'inherit' });
  if (g.status !== 0) { passo(false, 'Não consegui baixar o WA-AKG', 'Confira a internet e se o Git está instalado (git-scm.com).'); process.exit(1); }
}
const waEnv = path.join(WA, '.env');
if (fs.existsSync(WA) && !fs.existsSync(waEnv) && !so) {
  gravarEnv(waEnv, {
    MYSQL_ROOT_PASSWORD: aleatorio(18), MYSQL_DATABASE: 'wa_akg', AUTH_SECRET: aleatorio(32),
    BASE_URL: 'http://localhost:3000', NEXTAUTH_URL: 'http://localhost:3000', PORT: '3000',
    ADMIN_EMAIL: 'admin@vm.local', ADMIN_PASSWORD: aleatorio(12),
    NEXT_PUBLIC_SWAGGER_PASSWORD: aleatorio(12), NEXT_PUBLIC_SWAGGER_ENABLED: 'false',
    TZ: 'America/Sao_Paulo', LOCALE: 'pt-BR', DEFAULT_LANGUAGE: 'en', BAILEYS_LOG_LEVEL: 'error',
  });
}
passo(fs.existsSync(waEnv), 'WA-AKG baixado e configurado (.wa-akg/)');

// 3. Subir no Docker
let rodando = false;
if (dockerOk && fs.existsSync(waEnv)) {
  const ps = rodar('docker', ['compose', 'ps', '--status', 'running', '--services'], { cwd: WA });
  rodando = /\bapp\b/.test(ps.stdout || '');
  if (!rodando && !so) {
    console.log('  Subindo o WA-AKG no Docker. Na primeira vez ele monta a imagem: de 5 a 15 minutos...');
    const up = rodar('docker', ['compose', 'up', '-d', '--build'], { cwd: WA, stdio: 'inherit', timeout: 40 * 60 * 1000 });
    rodando = up.status === 0;
  }
}
passo(rodando, 'WA-AKG rodando no Docker (http://localhost:3000)', dockerOk ? 'Rode de novo; se falhar, mostre a última linha do erro.' : 'Primeiro o Docker.');
if (fs.existsSync(waEnv)) {
  const e = lerEnv(waEnv);
  console.log(`    Login do WA-AKG: ${e.ADMIN_EMAIL} · senha em .wa-akg/.env (ADMIN_PASSWORD, termina em ${e.ADMIN_PASSWORD?.slice(-3)})`);
}

// 4. atendimento/.env
const atdEnv = path.join(ATD, '.env');
if (!fs.existsSync(atdEnv) && !so) {
  fs.copyFileSync(path.join(ATD, '.env.example'), atdEnv);
  gravarEnv(atdEnv, { WEBHOOK_SECRET: crypto.randomBytes(24).toString('hex'), PAINEL_SENHA: aleatorio(9) });
  console.log(`    Senha do painel do atendimento criada (atendimento/.env → PAINEL_SENHA).`);
}
const atd = lerEnv(atdEnv);
passo(Boolean(atd.PAINEL_SENHA), 'Atendimento preparado (atendimento/.env)');
passo(Boolean(atd.WAAKG_API_KEY), 'Chave do WA-AKG no atendimento',
  'Entre em http://localhost:3000 com o login acima → Settings → API Keys → criar. Cole a chave em /painel → Conexões → "Chave do WA-AKG".');

// 5. cloudflared
let cf = fs.existsSync(CLOUDFLARED) || rodar(WIN ? 'where' : 'which', ['cloudflared']).status === 0;
if (!cf && !so) {
  fs.mkdirSync(BIN, { recursive: true });
  const arq = WIN ? 'cloudflared-windows-amd64.exe' : os.platform() === 'darwin' ? null : 'cloudflared-linux-amd64';
  if (arq) {
    console.log('  Baixando o cloudflared (túnel HTTPS gratuito da Cloudflare)...');
    const r = await fetch(`https://github.com/cloudflare/cloudflared/releases/latest/download/${arq}`);
    if (r.ok) {
      fs.writeFileSync(CLOUDFLARED, Buffer.from(await r.arrayBuffer()), { mode: 0o755 });
      cf = true;
    }
  } else {
    console.log('  No Mac: rode "brew install cloudflared".');
  }
}
passo(cf, 'cloudflared (túnel para o WA-AKG entregar as mensagens)');

const tudo = dockerOk && rodando && Boolean(atd.PAINEL_SENHA) && Boolean(atd.WAAKG_API_KEY) && cf;
console.log(tudo ? '\nWhatsApp pronto. Ligue os serviços: node ferramentas/servicos.mjs iniciar' : '\nAinda falta algo acima.');
process.exit(tudo ? 0 : 2);
