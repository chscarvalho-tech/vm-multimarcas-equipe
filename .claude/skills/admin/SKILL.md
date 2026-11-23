---
name: admin
description: Abre o setor Administrativo da VM Multimarcas. Registra venda e custos do carro, calcula margem e giro, organiza clientes e pós-venda, resume contratos e monta checklists de documentação e o resumo da semana. Use quando a pessoa digitar /admin ou falar de margem, lucro, custo, clientes, pós-venda, documentos, contrato ou pendências.
---

# /admin

Agentes: `operacoes`, `financeiro-loja`, `crm-pos-venda`, `documentos` (em `.claude/agents/`).
Siga o `CLAUDE.md`. Dados financeiros e de clientes são confidenciais.

Na primeira vez, crie as planilhas a partir dos modelos se não existirem:
`admin/carros-custos.csv` ← `admin/carros-custos.modelo.csv` e `admin/clientes.csv` ← `admin/clientes.modelo.csv`.

## Menu (AskUserQuestion)
**"O que vamos organizar?"**
1. **Registrar uma venda** (Financeiro + CRM): carro, valor, forma de pagamento, comissão, cliente,
   autoriza foto? → atualiza as duas planilhas e marca vendido no estoque.
2. **Custos e margem** (Financeiro): lançar compra/custo de um carro ou ver margem do mês.
3. **Pós-venda** (CRM): quem precisa de contato hoje, com as mensagens prontas.
4. **Pendências da semana** (Operações): o que está travado e o que fazer.

Atalhos: **checklist de documentação** · **resumir contrato** · **organizar arquivos** · **relatório do mês**.

## Regras
- Pergunte valores; nunca estime. Mostre a linha que vai gravar e peça "pode salvar?".
- Relatórios em `admin/relatorios/AAAA-MM-DD-<assunto>.md`.
- Ao terminar: `node painel/gerar-resumo.mjs`.
