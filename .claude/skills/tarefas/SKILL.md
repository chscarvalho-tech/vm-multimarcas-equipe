---
name: tarefas
description: Tarefas programadas da equipe VM Multimarcas (resumo do dia do WhatsApp, pauta da semana, alerta de carro parado, resultados do Instagram, pós-venda, campanha do mês, perguntas sem resposta, ou uma tarefa sob medida). Explica cada uma, liga, muda horário e desliga. Use quando a pessoa digitar /tarefas ou pedir algo "todo dia", "toda semana", "automático", "lembrete".
---

# /tarefas

As tarefas rodam pelo **Agendador de Tarefas do Windows** chamando o Claude Code desta pasta,
no horário marcado, com o computador ligado. Elas só **leem e escrevem arquivos** (relatórios em
`admin/relatorios/`, pautas em `marketing/`): nunca publicam, nunca mandam mensagem, nunca gastam.

## 1. Mostrar o que existe
`node ferramentas/tarefas.mjs listar` (ligadas) e `node ferramentas/tarefas.mjs catalogo` (sugestões).
Explique cada sugestão em **uma linha simples**, com o horário padrão:

| Tarefa | Quando | O que entrega |
|---|---|---|
| Resumo do dia do WhatsApp | seg a sáb, 18h | quem chamou, quem está quente esperando vendedor, perguntas sem resposta |
| Pauta de posts da semana | segunda, 7h30 | 5 posts planejados com os carros do estoque |
| Alerta de carro parado | segunda, 8h | carros há +30 dias e uma ação para cada |
| Resultado dos posts da semana | sexta, 17h | o que funcionou no Instagram e o que repetir |
| Lembretes de pós-venda | seg a sex, 9h | quem comprou há 7/30/90/365 dias com a mensagem pronta |
| Campanha do mês | dia 1º, 8h | tema do mês com 3 posts e 1 Reels |
| Perguntas sem resposta da semana | sábado, 12h | o que a Vitória não soube, para o dono responder |

## 2. Perguntar (AskUserQuestion, multiSelect)
**"Quais tarefas você quer ligar?"** com as 4 mais úteis para começar (Resumo do dia, Pauta da
semana, Carro parado, Pós-venda) e diga que as outras estão no painel. Para cada escolhida,
pergunte só se quer mudar o horário.

Ligar: `node ferramentas/tarefas.mjs criar <id> [--hora HH:MM] [--dias SEG,TER,...]`.
Desligar: `node ferramentas/tarefas.mjs remover <id>`.
Testar agora (mostra o resultado na hora): `node ferramentas/tarefas.mjs rodar <id>`.

## 3. Tarefa sob medida
Se a pessoa descrever outra coisa ("toda sexta me lembra de conferir os documentos pendentes"):
1. Escreva o prompt da tarefa no padrão do catálogo (papel do agente, o que ler, o que salvar e
   onde, "não envie nada").
2. Mostre o prompt e o horário e peça "pode ligar?".
3. `node ferramentas/tarefas.mjs criar-livre <id-curto> "<nome>" "<prompt>" --hora HH:MM --dias SEX`.

## 4. Sistema
As tarefas "Ligar a equipe quando o computador ligar" e "Publicar posts agendados" são ligadas
no `/instalar` (`node ferramentas/tarefas.mjs sistema`). Se a pessoa reclamar que post não saiu ou
que o WhatsApp não respondeu depois de reiniciar o computador, confira com `listar`.

## Avisos (uma linha cada, quando fizer sentido)
- Computador desligado no horário = a tarefa não roda naquele dia (o Windows roda na próxima vez).
- Cada tarefa usa um pouco da assinatura do Claude de quem está logado.
- Só Windows por enquanto. No Mac, use as Tarefas agendadas do app Claude.
