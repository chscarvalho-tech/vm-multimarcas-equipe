---
name: painel
description: Abre o painel visual da equipe VM Multimarcas no navegador (http://localhost:4100) - todos os setores, os agentes de cada um, o que falta confirmar, carros, publicações, tarefas programadas e conexões, com campo para acrescentar informações e perguntar à equipe. Use quando a pessoa digitar /painel ou pedir para ver a equipe, o painel ou o resumo geral.
---

# /painel

1. Rode `node painel/gerar-resumo.mjs --abrir`. Ele liga o servidor do painel (se estiver
   desligado) e abre o navegador em http://localhost:4100.
2. Se não abrir sozinho: "Abra no navegador: **http://localhost:4100**".
3. Responda em no máximo 4 linhas com o resumo que o script imprimiu e o próximo passo mais útil
   (ex.: "Faltam 38 informações da loja: responda no painel em Base da loja ou digite `/marca`").

## O que o painel faz (para explicar se perguntarem)
- **Equipe e setores**: quem faz o quê, como pedir, o que falta confirmar em cada setor.
- **Acrescentar informação**: texto ou documento por setor. Vai para `painel/novidades.json` e o
  Claude incorpora na base na próxima conversa (o hook de início avisa).
- **Base da loja**: ler e editar os arquivos de `conhecimento/` e responder os itens a confirmar.
- **Carros**: mudar preço e status (o WhatsApp sabe na hora).
- **Publicações**: a fila do Instagram/Facebook.
- **Tarefas programadas**: ligar e desligar as sugestões.
- **Conexões**: token da Meta e chave do WA-AKG (nunca no chat).
- **Perguntar à equipe**: o Claude Code responde lendo a base, sem mudar nada.

O painel só roda neste computador (localhost). Se a pessoa quiser ver do celular, explique que
não está publicado na internet de propósito (tem dados da loja).
