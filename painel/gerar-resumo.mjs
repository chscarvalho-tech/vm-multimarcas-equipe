#!/usr/bin/env node
// Resumo rápido do estado da equipe (o painel lê os arquivos ao vivo; este script grava uma foto em
// painel/resumo.json e imprime em texto para o Claude contar à pessoa o que mudou).
//   node painel/gerar-resumo.mjs           → grava e imprime
//   node painel/gerar-resumo.mjs --abrir   → também abre o painel no navegador (liga o servidor se precisar)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pendencias } from '../ferramentas/pendencias.mjs';
import { lerEstoque } from '../ferramentas/estoque.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lerJson = (a, p) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return p; } };

const p = pendencias();
let est = { carros: [] };
try { est = lerEstoque(); } catch { /* sem estoque */ }
const dirFila = path.join(RAIZ, 'meta', 'fila');
const fila = fs.existsSync(dirFila) ? fs.readdirSync(dirFila).filter((n) => n.endsWith('.json')).map((n) => lerJson(path.join(dirFila, n), {})) : [];
const novidades = lerJson(path.join(RAIZ, 'painel', 'novidades.json'), []).filter((n) => n.status === 'pendente');
const resumo = {
  gerado_em: new Date().toISOString(),
  carros_disponiveis: est.carros.filter((c) => c.status === 'disponivel').length,
  publicacoes_agendadas: fila.filter((i) => ['agendado', 'agendado_meta'].includes(i.status)).length,
  publicacoes_com_erro: fila.filter((i) => i.status === 'erro').length,
  informacoes_a_confirmar: p.total,
  novidades_do_painel: novidades.length,
  tarefas_ligadas: Object.keys(lerJson(path.join(RAIZ, 'tarefas', 'ativas.json'), {})).length,
};
fs.writeFileSync(path.join(RAIZ, 'painel', 'resumo.json'), JSON.stringify(resumo, null, 2) + '\n');
console.log(`Carros disponíveis: ${resumo.carros_disponiveis} · Agendadas: ${resumo.publicacoes_agendadas}${resumo.publicacoes_com_erro ? ` (${resumo.publicacoes_com_erro} com erro)` : ''} · A confirmar: ${resumo.informacoes_a_confirmar} · Novidades do painel: ${resumo.novidades_do_painel} · Tarefas: ${resumo.tarefas_ligadas}`);

if (process.argv.includes('--abrir')) {
  const porta = Number(process.env.PAINEL_PORTA || 4100);
  let ligado = false;
  try { await fetch(`http://127.0.0.1:${porta}/`, { signal: AbortSignal.timeout(1500) }); ligado = true; } catch { /* desligado */ }
  if (!ligado) {
    spawnSync(process.execPath, [path.join(RAIZ, 'ferramentas', 'servicos.mjs'), 'iniciar', 'painel'], { cwd: RAIZ, stdio: 'ignore', windowsHide: true });
    await new Promise((r) => setTimeout(r, 1500));
  }
  const url = `http://localhost:${porta}`;
  const abrir = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(abrir[0], abrir[1], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  console.log(`Painel aberto: ${url}`);
}
