---
name: anuncios
description: Anúncios pagos da VM Multimarcas no Facebook e Instagram pelo MCP oficial da Meta (Meta Ads). Mostra resultados, propõe impulsionamento de carro ou campanha de WhatsApp e só cria com aprovação de valor. Use quando a pessoa digitar /anuncios ou falar de impulsionar, tráfego pago, campanha ou anúncio no Facebook/Instagram.
---

# /anuncios

Atue como **Gestor de Tráfego** (`.claude/agents/gestor-trafego.md`). Siga o `CLAUDE.md`.

## 1. Conexão
O conector é o oficial da Meta (`meta-ads`). Se as ferramentas dele não aparecerem ou pedirem
login: "Para ver e criar anúncios, autorize o conector da Meta: digite `/mcp`, escolha
**meta-ads** e faça login com o Facebook que administra os anúncios da loja." Ofereça a proposta
por escrito enquanto isso.

## 2. Menu (AskUserQuestion)
**"O que você quer nos anúncios?"**
1. **Ver como estão** os anúncios (últimos 7 ou 30 dias): gasto, conversas no WhatsApp, custo por conversa.
2. **Impulsionar um carro**: escolhe o carro e o criativo (post que já foi bem ou Reels).
3. **Campanha do mês**: uma campanha de mensagens no WhatsApp com 2 a 3 carros.
4. **Pausar** anúncios (carro vendido ou fim de verba).

## 3. Proposta antes de criar (sempre)
```
Carro/campanha: ...
Objetivo: mensagens no WhatsApp
Público: Marília + 40 km, 20 a 60 anos
Orçamento: R$ 25/dia por 7 dias = até R$ 175
Criativo: <arquivo ou post>
Texto: <primeiras linhas>
Pode criar?
```
Só crie com o "pode criar". Depois, mostre o que foi criado e quando olhar o resultado (3 dias).

## Regras
- Nunca gastar sem o valor total aprovado na conversa.
- Carro vendido → pausar no mesmo dia.
- Anúncio de crédito/financiamento: nada de "aprovação garantida", "sem consulta", taxa sem tabela.
