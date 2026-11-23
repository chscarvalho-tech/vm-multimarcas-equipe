#!/usr/bin/env node
// Instala o motor de vídeo neste computador (rodado pelo /instalar):
//   1. skill do motor em ~/.claude/skills/motion (SKILL.md, references/, projeto/) a partir de video/skill-motion/
//   2. projeto do motor em video/motor/ (se ainda não existir; nunca apaga vídeos de motor/src/videos/)
//   3. ajustes da VM por cima (vertical, modelo Tour do Carro, fonte Archivo Black)
//   4. npm install em video/motor/
//   5. teste: renderiza um quadro do Modelo-Tour-Carro em video/videos/_teste/
// Uso (na raiz do projeto): node video/ferramentas/instalar-motor.mjs [--sem-teste]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VIDEO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEM = path.join(VIDEO, 'skill-motion');
const SKILL = path.join(os.homedir(), '.claude', 'skills', 'motion');
const MOTOR = path.join(VIDEO, 'motor');
const AJUSTES = path.join(VIDEO, 'ferramentas', 'ajustes-do-motor');
const WIN = process.platform === 'win32';
const npm = WIN ? 'npm.cmd' : 'npm';
const npx = WIN ? 'npx.cmd' : 'npx';
const ok = (t) => console.log(`✓ ${t}`);
const falha = (t) => { console.error(`✗ ${t}`); process.exit(1); };
const semNodeModules = (src) => !src.split(path.sep).includes('node_modules');

if (Number(process.versions.node.split('.')[0]) < 18) falha('Node.js 18 ou mais novo é necessário (nodejs.org, versão LTS).');
if (/Google ?Drive|GoogleDrive|Mobile Documents|iCloud|OneDrive|Dropbox/i.test(VIDEO)) {
  falha('A pasta da equipe está dentro de uma pasta sincronizada (OneDrive/Drive/iCloud/Dropbox). Mova para Documentos e abra o Claude Code de novo nela: o motor tem milhares de arquivos e a sincronização trava.');
}

// 1. skill
fs.rmSync(SKILL, { recursive: true, force: true });
fs.mkdirSync(SKILL, { recursive: true });
fs.copyFileSync(path.join(ORIGEM, 'SKILL.md'), path.join(SKILL, 'SKILL.md'));
fs.cpSync(path.join(ORIGEM, 'references'), path.join(SKILL, 'references'), { recursive: true });
fs.cpSync(path.join(ORIGEM, 'projeto'), path.join(SKILL, 'projeto'), { recursive: true, filter: semNodeModules });
ok(`skill do motor em ${SKILL}`);

// 2. projeto
if (!fs.existsSync(path.join(MOTOR, 'package.json'))) {
  fs.cpSync(path.join(ORIGEM, 'projeto'), MOTOR, { recursive: true, filter: semNodeModules });
  ok('projeto do motor em video/motor/');
} else ok('video/motor/ já existia (vídeos preservados)');

// 3. ajustes
for (const destino of [MOTOR, path.join(SKILL, 'projeto')]) {
  fs.cpSync(path.join(AJUSTES, 'src'), path.join(destino, 'src'), { recursive: true });
  fs.cpSync(path.join(AJUSTES, 'public'), path.join(destino, 'public'), { recursive: true });
}
ok('ajustes da VM aplicados (vertical, Tour do Carro, Archivo Black)');

// 4. dependências
console.log('  Instalando as dependências do motor (1 a 3 minutos)...');
let r = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: MOTOR, stdio: 'inherit', shell: WIN });
if (r.status !== 0) {
  console.log('  Tentando de novo...');
  r = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: MOTOR, stdio: 'inherit', shell: WIN });
  if (r.status !== 0) falha('npm install falhou duas vezes. Confira a internet e rode de novo.');
}
ok('dependências instaladas');

// 5. teste
if (!process.argv.includes('--sem-teste')) {
  fs.mkdirSync(path.join(VIDEO, 'videos', '_teste'), { recursive: true });
  console.log('  Teste: renderizando um quadro (na primeira vez o Remotion baixa um navegador, ~90 MB)...');
  const saida = path.join('..', 'videos', '_teste', 'tour-carro.png');
  r = spawnSync(npx, ['remotion', 'still', 'src/index.ts', 'Modelo-Tour-Carro', saida, '--frame=40', '--scale=0.5'], { cwd: MOTOR, stdio: 'inherit', shell: WIN });
  if (r.status !== 0) {
    r = spawnSync(npx, ['remotion', 'still', 'src/index.ts', 'Modelo-Tour-Carro', saida, '--frame=40', '--scale=0.5', '--concurrency=1'], { cwd: MOTOR, stdio: 'inherit', shell: WIN });
  }
  if (r.status !== 0) falha('O teste de render falhou. Mostre a última linha do erro.');
  ok(`teste renderizado: video/videos/_teste/tour-carro.png`);
}
console.log('\nMotor de vídeo pronto. Para o primeiro vídeo: /video');
console.log('Licença do Remotion: grátis para empresa de até 3 pessoas; acima disso, remotion.dev/license.');
