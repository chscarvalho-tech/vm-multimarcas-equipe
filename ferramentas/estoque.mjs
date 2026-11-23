#!/usr/bin/env node
// Estoque da VM Multimarcas: lista, atualiza e gera o texto que o atendimento do WhatsApp lê.
//
//   node ferramentas/estoque.mjs listar [disponivel|reservado|vendido|todos]
//   node ferramentas/estoque.mjs status <id> <disponivel|reservado|vendido>
//   node ferramentas/estoque.mjs preco <id> <valor>
//   node ferramentas/estoque.mjs gerar        (reescreve conhecimento/06-estoque.md)
//
// Carros novos e edições completas são feitos pelo /estoque (Claude edita estoque/carros.json
// e roda "gerar"). Toda mudança aqui já roda "gerar" sozinha.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARQ = path.join(RAIZ, 'estoque', 'carros.json');
const SAIDA = path.join(RAIZ, 'conhecimento', '06-estoque.md');

export function lerEstoque() {
  return JSON.parse(fs.readFileSync(ARQ, 'utf8'));
}

export function salvarEstoque(dados) {
  dados.atualizado_em = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(ARQ, JSON.stringify(dados, null, 2) + '\n', 'utf8');
  gerarConhecimento(dados);
}

const real = (v) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
const km = (v) => (v == null ? '—' : `${v.toLocaleString('pt-BR')} km`);

function linha(c) {
  const partes = [
    `**${c.marca} ${c.modelo}${c.versao ? ` ${c.versao}` : ''}**`,
    `${c.ano_fab}/${c.ano_modelo}`,
    km(c.km),
    real(c.preco),
    c.cambio || 'câmbio a confirmar',
    c.combustivel || 'combustível a confirmar',
    c.cor ? `cor ${c.cor}` : null,
    c.ipva_pago === true ? 'IPVA pago' : null,
  ].filter(Boolean);
  const extra = c.detalhes?.length ? `\n  - Destaques: ${c.detalhes.join('; ')}` : '';
  const conf = c.a_confirmar ? '\n  - ⚠ Dados importados de anúncio: confirmar detalhes com o vendedor antes de afirmar.' : '';
  return `- \`${c.id}\` · ${partes.join(' · ')}${extra}${conf}`;
}

export function gerarConhecimento(dados = lerEstoque()) {
  const disp = dados.carros.filter((c) => c.status === 'disponivel');
  const res = dados.carros.filter((c) => c.status === 'reservado');
  const precos = disp.map((c) => c.preco).filter(Boolean);
  const txt = `# Estoque atual (gerado automaticamente)

> Gerado por \`ferramentas/estoque.mjs\` a partir de \`estoque/carros.json\` em ${dados.atualizado_em}.
> **Não edite à mão:** use \`/estoque\` ou o painel. Carro que não está aqui não está à venda.

${disp.length} carros disponíveis${precos.length ? `, de ${real(Math.min(...precos))} a ${real(Math.max(...precos))}` : ''}.

## Disponíveis
${disp.length ? disp.map(linha).join('\n') : '- (nenhum carro cadastrado)'}

## Reservados (não oferecer; dizer que está reservado e oferecer parecido)
${res.length ? res.map(linha).join('\n') : '- (nenhum)'}

## Regras para falar do estoque
- Cite só carros da lista "Disponíveis". Se perguntarem por um carro que não está aqui, diga que
  esse saiu ou não temos agora e ofereça até 2 parecidos (mesma faixa de preço ou mesmo tipo).
- Preço é o da lista. Desconto, só o que estiver em \`05-regras-comerciais.md\`.
- Câmbio, cor, opcionais e estado: só afirme o que está escrito. Se diz "a confirmar", fale que
  vai confirmar com o vendedor.
- Parcela: nunca calcule parcela exata. Diga que depende da entrada e da aprovação do banco e
  ofereça a simulação com o vendedor.
`;
  fs.writeFileSync(SAIDA, txt, 'utf8');
  return { disponiveis: disp.length, reservados: res.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a, b] = process.argv.slice(2);
  const dados = lerEstoque();
  const achar = (id) => {
    const c = dados.carros.find((x) => x.id === id);
    if (!c) { console.error(`Carro "${id}" não encontrado. Use: node ferramentas/estoque.mjs listar todos`); process.exit(1); }
    return c;
  };
  if (!cmd || cmd === 'listar') {
    const filtro = a || 'disponivel';
    for (const c of dados.carros.filter((x) => filtro === 'todos' || x.status === filtro)) {
      console.log(`${c.id.padEnd(24)} ${c.status.padEnd(11)} ${`${c.marca} ${c.modelo} ${c.ano_modelo}`.padEnd(34)} ${km(c.km).padEnd(12)} ${real(c.preco)}`);
    }
  } else if (cmd === 'status') {
    if (!['disponivel', 'reservado', 'vendido'].includes(b)) { console.error('Status: disponivel | reservado | vendido'); process.exit(1); }
    const c = achar(a);
    c.status = b;
    c.vendido_em = b === 'vendido' ? new Date().toISOString().slice(0, 10) : null;
    salvarEstoque(dados);
    console.log(`${c.id} agora está ${b}. Atendimento atualizado.`);
  } else if (cmd === 'preco') {
    const c = achar(a);
    const v = Number(String(b).replace(/\D/g, ''));
    if (!v) { console.error('Informe o valor em reais, ex.: 32900'); process.exit(1); }
    c.preco = v;
    salvarEstoque(dados);
    console.log(`${c.id} agora custa ${real(v)}. Atendimento atualizado.`);
  } else if (cmd === 'gerar') {
    const r = gerarConhecimento(dados);
    console.log(`conhecimento/06-estoque.md gerado: ${r.disponiveis} disponíveis, ${r.reservados} reservados.`);
  } else {
    console.error('Comandos: listar [status|todos] · status <id> <status> · preco <id> <valor> · gerar');
    process.exit(1);
  }
}
