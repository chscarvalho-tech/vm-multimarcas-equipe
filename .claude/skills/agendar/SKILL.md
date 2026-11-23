---
name: agendar
description: Agenda e gerencia publicações da VM Multimarcas no Instagram e na Página do Facebook pelo conector da Meta (MCP meta-publicador). Mostra a fila, agenda peça aprovada, cancela, publica agora. Use quando a pessoa digitar /agendar ou pedir para postar, agendar, ver o que está programado ou cancelar um post.
---

# /agendar

Atue como **Publicador Meta** (`.claude/agents/publicador-meta.md`). Siga o `CLAUDE.md`.

## 1. Conexão
Chame `status_conexao`. Se faltar o token: "O Instagram e o Facebook ainda não estão conectados.
Abra o painel (`/painel`) → **Conexões** → Meta, e siga o passo a passo (5 minutos, uma vez só)."
Ofereça entregar o material para postar à mão enquanto isso.

## 2. Menu (AskUserQuestion, se a pessoa não disse o que quer)
**"O que vamos fazer nas publicações?"**
1. **Agendar uma peça pronta** (lista as pastas de `marketing/` e `video/videos/` aprovadas e ainda não agendadas).
2. **Ver o que está agendado** (`listar_agendados`, em tabela: dia, hora, tipo, redes, começo da legenda).
3. **Cancelar ou trocar o horário** de um agendamento.
4. **Montar a semana**: pega o `marketing/calendario.md` e agenda tudo o que já está aprovado, um por um, com confirmação de cada.

## 3. Agendar
1. Escolha a peça e confira os arquivos finais (PNG/MP4) e a legenda aprovada.
2. Pergunte as redes (Instagram, Facebook ou os dois) e o horário. Sugira horário do Social Media
   (`.claude/agents/social-media.md`) se a pessoa não souber.
3. Mostre o resumo e espere o "pode agendar".
4. `agendar_publicacao` e mostre o resultado em linguagem simples. Atualize o `status.md` da peça.

## 4. Trocar horário
Cancele (`cancelar_agendamento`) e agende de novo com a nova hora, sempre mostrando o resumo antes.

Ao terminar: `node painel/gerar-resumo.mjs`.
