#!/usr/bin/env node
// Conta os itens "⚠ A CONFIRMAR" da base e o estado da instalação.
//   node ferramentas/pendencias.mjs          → lista legível
//   node ferramentas/pendencias.mjs --json   → JSON (usado pelo painel)
//   node ferramentas/pendencias.mjs --hook   → saída do hook de início de sessão do Claude Code
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARCA = '⚠ A CONFIRMAR';

export function pendencias() {
  const dir = path.join(RAIZ, 'conhecimento');
  const arquivos = fs.readdirSync(dir).filter((n) => n.endsWith('.md') && !n.startsWith('00-'));
  const porArquivo = arquivos.map((nome) => {
    const linhas = fs.readFileSync(path.join(dir, nome), 'utf8').split(/\r?\n/);
    const itens = linhas
      .map((l, i) => ({ linha: i + 1, texto: l.trim() }))
      .filter((l) => l.texto.includes(MARCA) && !l.texto.startsWith('>'));
    return { arquivo: nome, total: itens.length, itens };
  });
  let estoque = 0;
  try {
    const e = JSON.parse(fs.readFileSync(path.join(RAIZ, 'estoque', 'carros.json'), 'utf8'));
    estoque = e.carros.filter((c) => c.status !== 'vendido' && c.a_confirmar).length;
  } catch { /* sem estoque */ }
  const instalacao = lerInstalacao();
  return { total: porArquivo.reduce((s, a) => s + a.total, 0), porArquivo, estoque_a_confirmar: estoque, instalacao };
}

export function lerInstalacao() {
  try { return JSON.parse(fs.readFileSync(path.join(RAIZ, '.instalacao.json'), 'utf8')); } catch { return { concluida: false, etapas: {} }; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const p = pendencias();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(p, null, 2));
  } else if (process.argv.includes('--hook')) {
    const partes = [];
    if (!p.instalacao.concluida) {
      partes.push('A instalação da equipe VM Multimarcas ainda NÃO foi concluída. Se a pessoa não pediu outra coisa, sugira digitar /instalar.');
    }
    if (p.total || p.estoque_a_confirmar) {
      const top = p.porArquivo.filter((a) => a.total).map((a) => `${a.arquivo} (${a.total})`).join(', ');
      partes.push(`Base de conhecimento: ${p.total} informações marcadas "⚠ A CONFIRMAR" [${top}]` +
        (p.estoque_a_confirmar ? ` e ${p.estoque_a_confirmar} carros do estoque com dados a confirmar` : '') +
        '. Siga a "Regra nº 1" do CLAUDE.md: depois de atender o primeiro pedido, ofereça completar com /marca, em uma linha.');
    }
    let novas = [];
    try { novas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'painel', 'novidades.json'), 'utf8')).filter((n) => n.status === 'pendente'); } catch { /* nenhuma */ }
    if (novas.length) {
      partes.push(`O dono mandou ${novas.length} novidade(s) pelo painel (painel/novidades.json: informações, respostas a itens "A CONFIRMAR", documentos em conhecimento/recebidos/, carros vendidos). ` +
        'ANTES de qualquer outra coisa, incorpore cada uma no arquivo certo de conhecimento/ (removendo o "⚠ A CONFIRMAR" do item respondido; documentos: leia e extraia o que for regra ou dado da loja), ' +
        'marque "status": "incorporada" com "incorporada_em" no JSON, e diga em até 3 linhas o que foi atualizado. Carro vendido: siga o roteiro de vendido do .claude/agents/gestor-estoque.md.');
    }
    if (partes.length) {
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: partes.join('\n') } }));
    }
  } else {
    console.log(`Itens a confirmar: ${p.total}`);
    for (const a of p.porArquivo.filter((x) => x.total)) {
      console.log(`\n${a.arquivo} (${a.total})`);
      for (const i of a.itens) console.log(`  L${i.linha}: ${i.texto.slice(0, 120)}`);
    }
    if (p.estoque_a_confirmar) console.log(`\nEstoque: ${p.estoque_a_confirmar} carros importados de anúncio, a conferir.`);
    console.log(`\nInstalação: ${p.instalacao.concluida ? 'concluída' : 'pendente'}`);
  }
}
