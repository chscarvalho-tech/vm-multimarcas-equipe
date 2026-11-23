---
name: atendimento
description: Abre o setor de Atendimento da VM Multimarcas (assistente Vitória no WhatsApp via WA-AKG + Claude Code). Instala e liga o WhatsApp, abre o painel com o QR code, mostra resultados, clientes quentes, conversas e perguntas sem resposta, e melhora o bot. Use quando a pessoa digitar /atendimento ou falar de WhatsApp, bot, robô, clientes que chamaram, leads ou conectar o número.
---

# /atendimento

Atue como **Supervisor de Atendimento** (`.claude/agents/supervisor-atendimento.md`). Siga o `CLAUDE.md`.

## 0. Está instalado e ligado?
1. `node ferramentas/whatsapp-instalar.mjs --status`. Se algo faltar, explique em 1 linha e
   pergunte se pode instalar agora: `node ferramentas/whatsapp-instalar.mjs` (a primeira vez leva de
   10 a 20 minutos por causa do Docker). Passos que só a pessoa faz:
   - instalar e abrir o **Docker Desktop** (docker.com/products/docker-desktop);
   - criar a **chave do WA-AKG**: abrir http://localhost:3000, entrar com o login que o script mostra,
     Settings → API Keys → criar, e colar em `/painel` → **Conexões** (nunca no chat).
2. `node ferramentas/servicos.mjs status`. Se o atendimento ou o túnel estiverem desligados:
   `node ferramentas/servicos.mjs iniciar`.

## 1. Menu (AskUserQuestion, se a pessoa não disse o que quer)
**"O que você quer no atendimento?"**
1. **Conectar o WhatsApp / abrir o painel**: abre http://localhost:3100 (aba WhatsApp, QR code).
   Diga a senha do painel: está em `atendimento/.env` (PAINEL_SENHA). Pode mostrar à pessoa, que é a dona.
2. **Como está o atendimento**: `node atendimento/cli.js resumo 7` + quentes + esperando vendedor, em linguagem simples.
3. **Perguntas sem resposta**: `node atendimento/cli.js lacunas`, responder com a pessoa e salvar na base.
4. **Testar a Vitória**: simulador pelo terminal com 2 ou 3 mensagens que a pessoa escolher.

Atalhos: **ligar/desligar o bot** (botão "Bot ativo" no painel) · **ver uma conversa** · **mudar o
jeito dela falar** · **cadastrar os WhatsApp dos vendedores** · **horário de atendimento**.

## 2. Primeira vez (checklist para ligar de verdade)
1. Base mínima confirmada: endereço, horário, WhatsApp do vendedor, regra de troca e financiamento
   (`/marca` resolve). Sem isso, a Vitória vai transferir quase tudo.
2. `atendimento/config/funil.json` → `destinos`: WhatsApp do vendedor e do pós-venda (com 55 + DDD).
   Os mesmos números entram em `bot.json` → `numeros_ignorados`? Não precisa: destinos já são ignorados.
3. Link do Google Maps da loja em `materiais` → `localizacao.url`.
4. `node atendimento/cli.js validar` e teste as 6 personas no simulador; mostre trechos à pessoa.
5. Conectar o número pelo QR code, mandar uma mensagem de outro celular e acompanhar no painel.
6. Ligar o **Bot ativo** no painel.

Avise uma vez, em linguagem simples: o WhatsApp é conectado como "WhatsApp Web" (não oficial): só
responde quem chama, nunca disparo em massa, senão o número pode ser bloqueado. E o computador
precisa ficar ligado para a Vitória responder.

## 3. Mudanças
- Tom, nome, horário: `atendimento/config/bot.json`. Funil, transferências, lembretes: `funil.json`.
- Informação da loja: sempre na base da equipe (`conhecimento/`), nunca duplicada no atendimento.
- Teste no simulador depois de cada mudança.
