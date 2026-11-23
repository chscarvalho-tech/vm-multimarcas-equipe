# Ajustes do motor (Edição de Vídeo)

Arquivos que o `/instalador` copia por cima do projeto do motor (`motor/src/` e
`~/.claude/skills/motion/projeto/src/`):

- `src/visual.tsx` e `src/blocos/MiraLaser.tsx`: o fundo, o chão em perspectiva, a poeira, o HUD, a câmera
  e a mira passam a ler o tamanho da tela da composição. Em 16:9 o resultado é o mesmo de antes; em 9:16
  e 1:1 eles ocupam a tela inteira.
- `src/videos/modelo-vertical/`: modelo de vídeo vertical (1080x1920) com 3 cenas.
- `src/Root.tsx`: registra o modelo vertical (`Modelo-Vertical`).

Se um dia reinstalar o motor de um zip novo, rode o `/instalador` de novo: ele aplica estes ajustes.
