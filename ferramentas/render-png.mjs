#!/usr/bin/env node
// Renderiza cada slide HTML de uma pasta em PNG no tamanho real (usa o Playwright).
//   node ferramentas/render-png.mjs <pasta-com-html> <pasta-de-saida> [--largura 1080 --altura 1350]
// O tamanho padrão vem do próprio HTML: <meta name="tamanho" content="1080x1350">; sem a meta, 1080×1350.
// Na primeira vez, instale o navegador: npx playwright install chromium
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [dirIn, dirOut, ...resto] = process.argv.slice(2);
if (!dirIn || !dirOut) {
  console.error('Uso: node ferramentas/render-png.mjs <pasta-com-html> <pasta-de-saida>');
  process.exit(1);
}
const opt = {};
for (let i = 0; i < resto.length; i += 2) opt[resto[i].replace(/^--/, '')] = Number(resto[i + 1]);

let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  console.error('Playwright não instalado. Rode na raiz: npm install && npx playwright install chromium');
  process.exit(1);
}

const arquivos = fs.readdirSync(dirIn).filter((n) => n.endsWith('.html')).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }));
if (!arquivos.length) { console.error(`Nenhum .html em ${dirIn}`); process.exit(1); }
fs.mkdirSync(dirOut, { recursive: true });

const navegador = await chromium.launch();
try {
  for (const nome of arquivos) {
    const html = fs.readFileSync(path.join(dirIn, nome), 'utf8');
    const m = html.match(/<meta\s+name=["']tamanho["']\s+content=["'](\d+)x(\d+)["']/i);
    const largura = opt.largura || (m ? Number(m[1]) : 1080);
    const altura = opt.altura || (m ? Number(m[2]) : 1350);
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 });
    await pagina.goto(pathToFileURL(path.resolve(dirIn, nome)).href, { waitUntil: 'networkidle' });
    await pagina.evaluate(() => document.fonts.ready);
    const saida = path.join(dirOut, nome.replace(/\.html$/, '.png'));
    await pagina.screenshot({ path: saida, clip: { x: 0, y: 0, width: largura, height: altura } });
    await pagina.close();
    console.log(`✓ ${saida} (${largura}×${altura})`);
  }
} finally {
  await navegador.close();
}
