#!/usr/bin/env node
// MCP "meta-publicador": agenda e publica no Instagram e na Página do Facebook da VM Multimarcas.
// Ligado ao Claude Code pelo .mcp.json da raiz. Os segredos ficam no .env (preenchido pelo painel).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { Meta, carregarEnv, validarItem, criarItem, listarFila, lerItem, salvarItem, executarItem, processarFila } from './meta.mjs';

const servidor = new McpServer({ name: 'meta-publicador', version: '1.0.0' });
const texto = (obj) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }] });
const falha = (msg) => ({ content: [{ type: 'text', text: msg }], isError: true });

servidor.registerTool('status_conexao', {
  description: 'Mostra se a Página do Facebook e o Instagram da loja estão conectados, com nome, @ e seguidores.',
  inputSchema: {},
}, async () => {
  carregarEnv();
  return texto(await new Meta().status());
});

servidor.registerTool('agendar_publicacao', {
  description: 'Coloca uma publicação na fila. SÓ CHAME depois que a pessoa aprovou a peça, a legenda, as redes e o horário. ' +
    'Facebook entre 15 min e 29 dias no futuro já vai agendado na Meta; Instagram é publicado pela fila na hora marcada.',
  inputSchema: {
    tipo: z.enum(['feed', 'carrossel', 'reels', 'story']),
    redes: z.array(z.enum(['instagram', 'facebook'])).min(1),
    legenda: z.string().describe('Legenda final aprovada (stories ignoram).'),
    midias: z.array(z.string()).min(1).describe('Caminhos dos arquivos a partir da raiz do projeto, na ordem (PNG/JPG/MP4).'),
    quando: z.string().describe('"agora" ou data e hora local de Marília, ex.: 2026-11-25T18:30'),
    origem: z.string().optional().describe('Pasta do trabalho em marketing/ ou video/videos/, para rastrear.'),
  },
}, async (args) => {
  const quando = args.quando === 'agora' ? 'agora' : comFuso(args.quando);
  const erros = validarItem({ ...args, quando });
  if (erros.length) return falha(`Não agendei:\n- ${erros.join('\n- ')}`);
  let item = criarItem({ ...args, quando });
  const faltaMin = (new Date(item.quando).getTime() - Date.now()) / 60000;
  if (args.quando === 'agora' || (item.redes.includes('facebook') && faltaMin >= 15)) item = await executarItem(item);
  return texto({ ...item, aviso: item.redes.includes('instagram') && item.status === 'agendado'
    ? 'Instagram: publica pela fila no horário. O computador precisa estar ligado (se estiver desligado, sai assim que ligar).' : undefined });
});

servidor.registerTool('listar_agendados', {
  description: 'Lista a fila de publicações. agendado = espera a hora na fila; agendado_meta = já entregue à Meta com data marcada; publicado; erro; cancelado; todos.',
  inputSchema: { status: z.enum(['agendado', 'agendado_meta', 'publicado', 'erro', 'cancelado', 'todos']).default('agendado') },
}, async ({ status }) => texto(listarFila(status).map((i) => ({
  id: i.id, quando: new Date(i.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), tipo: i.tipo, redes: i.redes,
  status: i.status, legenda: i.legenda.slice(0, 70), resultado: i.resultado, erros: i.erros,
}))));

servidor.registerTool('cancelar_agendamento', {
  description: 'Cancela um item da fila que ainda não foi publicado. Se o Facebook já foi agendado na Meta, avisa para apagar pela Página.',
  inputSchema: { id: z.string() },
}, async ({ id }) => {
  try {
    const item = lerItem(id);
    if (item.status === 'publicado') return falha('Esse já foi publicado. Para apagar, use o app do Instagram/Facebook.');
    if (item.status === 'agendado_meta') return falha('Esse já está agendado dentro da Meta. Apague em Meta Business Suite → Planejador.');
    item.status = 'cancelado';
    salvarItem(item);
    return texto({ cancelado: id, aviso: item.resultado.facebook_id ? 'O post do Facebook já estava agendado na Meta: apague em Meta Business Suite → Planejador.' : undefined });
  } catch (e) { return falha(e.message); }
});

servidor.registerTool('publicar_agora', {
  description: 'Publica imediatamente um item da fila. SÓ com pedido explícito da pessoa.',
  inputSchema: { id: z.string() },
}, async ({ id }) => {
  try { return texto(await executarItem(lerItem(id), { forcar: true })); } catch (e) { return falha(e.message); }
});

servidor.registerTool('processar_fila', {
  description: 'Publica o que já venceu na fila (o mesmo que a tarefa automática faz a cada 10 minutos).',
  inputSchema: {},
}, async () => texto(await processarFila()));

servidor.registerTool('resultados_recentes', {
  description: 'Últimas publicações do Instagram com curtidas, comentários, alcance, salvamentos e compartilhamentos.',
  inputSchema: { limite: z.number().int().min(1).max(30).default(10) },
}, async ({ limite }) => {
  try { return texto(await new Meta().resultadosRecentes(limite)); } catch (e) { return falha(e.message); }
});

/** "2026-11-25T18:30" sem fuso → horário de Marília (UTC-3, sem horário de verão). */
function comFuso(s) {
  return /[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s.length === 16 ? `${s}:00` : s}-03:00`;
}

carregarEnv();
await servidor.connect(new StdioServerTransport());
