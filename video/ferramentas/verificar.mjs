#!/usr/bin/env node
// Confere se o motor de vídeo da VM está pronto: Node, skill do motor, projeto motor/ e ajustes.
// Uso (na pasta video/): node ferramentas/verificar.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skill = path.join(os.homedir(), '.claude', 'skills', 'motion');
const itens = [];
const ok = (nome, cond, dica) => itens.push({ nome, cond: !!cond, dica });

const v = Number(process.versions.node.split('.')[0]);
ok(`Node.js ${process.versions.node}`, v >= 18, 'Instale o Node.js LTS em nodejs.org e reabra o Claude.');
ok('Skill do motor (~/.claude/skills/motion/SKILL.md)', fs.existsSync(path.join(skill, 'SKILL.md')), 'Rode /instalar (etapa do vídeo).');
ok('Referências do motor', fs.existsSync(path.join(skill, 'references', 'guia-motion.md')), 'Rode /instalar (etapa do vídeo).');
ok('Projeto motor/ (package.json)', fs.existsSync(path.join(raiz, 'motor', 'package.json')), 'Rode /instalar (etapa do vídeo).');
ok('Dependências do motor (node_modules)', fs.existsSync(path.join(raiz, 'motor', 'node_modules', 'remotion')), 'Rode /instalar (etapa do vídeo).');
const visual = path.join(raiz, 'motor', 'src', 'visual.tsx');
ok('Ajustes do vertical aplicados', fs.existsSync(visual) && fs.readFileSync(visual, 'utf8').includes('useVideoConfig'), 'Rode /instalar (etapa do vídeo).');
ok('Modelo vertical', fs.existsSync(path.join(raiz, 'motor', 'src', 'videos', 'modelo-vertical', 'ModeloVertical.tsx')), 'Rode /instalar (etapa do vídeo).');
const nuvem = /Google ?Drive|GoogleDrive|Mobile Documents|iCloud|OneDrive|Dropbox/i.test(raiz);
ok('Pasta fora de Drive/iCloud/OneDrive/Dropbox', !nuvem, 'Mova a pasta da equipe para Documentos.');

for (const i of itens) console.log(`${i.cond ? '✓' : '✗'} ${i.nome}${i.cond ? '' : `  →  ${i.dica}`}`);
const falhas = itens.filter((i) => !i.cond).length;
console.log(falhas ? `\n${falhas} item(ns) para resolver.` : '\nTudo pronto para fazer vídeo.');
process.exit(falhas ? 1 : 0);
