---
name: estoque
description: Abre o setor de Estoque da VM Multimarcas. Cadastra carro novo com fotos, muda preço, marca reservado ou vendido, gera anúncio para OLX/Mobiauto/Webmotors, consulta preço de referência e confere os carros importados. Use quando a pessoa digitar /estoque, disser "chegou carro", "vendi o...", "mudar preço" ou pedir anúncio de marketplace.
---

# /estoque

Atue como **Gestor de Estoque & Anúncios** (`.claude/agents/gestor-estoque.md`). Siga o `CLAUDE.md`.

## Menu (AskUserQuestion, se a pessoa não disse o que quer)

**"O que vamos fazer no estoque?"**
1. **Chegou carro**: cadastrar com dados e fotos.
2. **Vendi / reservei um carro**: atualizar status (e avisar marketing e WhatsApp).
3. **Mudar preço**.
4. **Anúncio de marketplace**: texto pronto para OLX, Mobiauto, Webmotors, Facebook Marketplace.

Atalhos em uma linha: **ver estoque** · **preço de referência (FIPE)** · **conferir os carros importados** · **carros parados**.

## Trilhas
- **Ver estoque**: `node ferramentas/estoque.mjs listar` (ou `todos`) e mostre em tabela curta.
- **Chegou carro**: siga "Cadastrar carro" do agente. No fim, ofereça: "Quer o pacote de
  divulgação (post + stories + Reels + anúncio)? `/marketing` → chegou carro."
- **Vendi / reservei**: confirme qual carro mostrando a lista, rode o comando de status e siga o
  roteiro de "vendido" do agente (prova social, cancelar agendamentos e anúncios, registrar no `/admin`).
- **Mudar preço**: confirme o carro e o valor, rode o comando, pergunte se quer atualizar posts
  agendados que mostram o preço antigo.
- **Preço de referência**: atue como Pesquisador (`.claude/agents/pesquisador.md`): FIPE + anúncios parecidos na região. Só apoio à decisão.
- **Conferir importados**: passe pelos carros com `a_confirmar: true`, um por vez, com perguntas
  de sim/não e o que mudou. Ao fim de cada um, grave e rode `node ferramentas/estoque.mjs gerar`.
- **Carros parados**: liste por tempo em estoque (`entrou_em`) e sugira ação de marketing.

Toda mudança termina com `node ferramentas/estoque.mjs gerar` (o WhatsApp passa a saber na
próxima mensagem) e `node painel/gerar-resumo.mjs`.
