#!/usr/bin/env node
// Publica o que venceu na fila de meta/fila/. Rodado pela tarefa do Windows "VM - Publicar fila"
// a cada 10 minutos (criada no /instalar). Também pode ser rodado à mão: node meta/processar-fila.mjs
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, carregarEnv, processarFila } from './meta.mjs';

carregarEnv();
const log = path.join(RAIZ, 'tarefas', 'registros', 'publicacoes.log');
fs.mkdirSync(path.dirname(log), { recursive: true });
try {
  const feitos = await processarFila();
  for (const i of feitos) {
    const linha = `${new Date().toISOString()} ${i.id} ${i.status} ${JSON.stringify(i.resultado)} ${i.erros.join(' | ')}\n`;
    fs.appendFileSync(log, linha, 'utf8');
    console.log(linha.trim());
  }
  if (!feitos.length) console.log('Nada para publicar agora.');
} catch (e) {
  fs.appendFileSync(log, `${new Date().toISOString()} ERRO ${e.message}\n`, 'utf8');
  console.error(e.message);
  process.exit(1);
}
