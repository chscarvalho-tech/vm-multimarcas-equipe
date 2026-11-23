# Vídeo da VM Multimarcas

O setor de vídeo é um time de 6 especialistas, adaptado do motor de edição (Skill Motion +
Remotion) para revenda de carros. Cada especialista é uma skill em `.claude/skills/` e faz **um
trabalho só**. A pessoa decide e aprova. Siga também o `CLAUDE.md` da raiz (regras da equipe).

**Todos os caminhos desta área são relativos à pasta `video/`.** Rode os comandos de lá
(`cd video`, e para o motor `cd video/motor`).

## Dois tipos de vídeo

| Tipo | Quando | Base no motor |
|---|---|---|
| **Gravado no celular** (o mais comum na revenda) | tour do carro, entrega de chave, carro do dia, dono falando | `Modelo-Tour-Carro`: o vídeo gravado + legenda animada sincronizada + cartão do carro (modelo, ano, km, preço) + fechamento com a marca |
| **Motion** (só animação) | oferta, campanha do mês, "3 carros até 35 mil", vinheta | `Modelo-Vertical` e os blocos do motor (palavra gigante, mira, faísca, transições) |

## As 6 etapas

| Etapa | Comando | Especialista | Entrega |
|---|---|---|---|
| 1 | `/roteirista` | Roteirista | `roteiro.md` (e a lista de tomadas, se for gravar) |
| 2 | `/diretor` | Diretor visual | `direcao.md` (padrão: estilo `estilos/P01-vm.md`) |
| 3 | `/narrador` | Narrador | `tempos.json` (transcrição da fala do vídeo gravado, ou narração, ou só texto) |
| 4 | `/montador` | Montador | `pedido.md` |
| 5 | `/animador` | Animador | as cenas no `motor/` |
| 6 | `/finalizador` | Finalizador | `final/*.mp4` + capa |

`/video` é o Produtor: abre o vídeo e conduz as etapas na ordem. O motor é instalado pelo
`/instalar` (raiz). Antes de animar, o Animador lê `~/.claude/skills/motion/references/`
(`guia-motion.md`, `catalogo.md`, `tempos.md`).

## Vídeo gravado no celular: o caminho
1. **Roteirista** entrega o roteiro + **lista de tomadas** (vertical, 4K ou 1080p, 30 fps, luz de
   frente, sem contraluz, placa fora de quadro ou borrada depois).
2. A pessoa grava e manda o arquivo. Copie para `motor/public/<nome>/bruto.mp4` (original intocado;
   se vier .MOV/HDR, converta com `npx remotion ffmpeg -i <original> -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -c:v libx264 -crf 18 -c:a aac public/<nome>/bruto.mp4`;
   se ficar escuro ou estourado, ajuste a conversão de cor como no histórico do motor).
3. **Narrador** transcreve a fala do próprio vídeo (`scripts/transcrever.mjs`) para `tempos.json`
   e corrige a grafia (nome de carro, "VM").
4. **Animador** copia `src/videos/modelo-tour-carro/` para `src/videos/<nome>/`, preenche a CONFIG
   (carro do `../estoque/carros.json`, `comVideo: true`, duração, momento do cartão) e registra no `Root.tsx`.
5. **Finalizador** renderiza e confere (placa borrada? preço igual ao do estoque?).

Se a pessoa pedir "só legenda", pule o cartão e o fechamento (`cartao: [0, 0]`, `fechamento.segundos: 0`).

## Regras
1. **Estado nos arquivos.** Cada vídeo: `videos/<nome>/` com `status.md`. `<nome>` começa pela data:
   `2026-11-24-tour-gol-2017`.
2. **Uma etapa por vez, com aprovação.** Mostre imagens (quadros renderizados), não descreva.
3. **Roteiro travado antes do visual.** Texto mudou depois da narração → narração e tempos refeitos.
4. **Carro e preço do estoque.** O cartão usa os dados de `../estoque/carros.json`; confira antes
   de renderizar. Carro vendido não ganha vídeo de venda (só de entrega de chave).
5. **Originais intocados** e **direito de uso**: rosto de cliente só com autorização; música só
   da biblioteca da rede, na hora de postar; fontes só OFL.
6. **Confira antes de entregar**: duração, áudio em sincronia, texto dentro da margem segura
   (250 px em cima, 380 px embaixo), nenhum quadro vazio.
7. Ao aprovar o final: ofereça `/agendar` (Reels) e rode `node ../painel/gerar-resumo.mjs`.

## status.md (modelo)
```
# <título do vídeo>

Tipo: <gravado | motion> · Formato: 9:16 Reels · Duração: <s> · Estilo: P01-vm · Carro: <id>

- [ ] 1. Roteiro (roteiro.md)
- [ ] 2. Direção visual (direcao.md)
- [ ] 3. Fala e tempos (tempos.json)
- [ ] 4. Pedido (pedido.md)
- [ ] 5. Cenas (motor/src/videos/<nome>/)
- [ ] 6. Final (final/)

Próximo passo: <comando>
Anotações: <o que a pessoa pediu e ainda vale>
```
