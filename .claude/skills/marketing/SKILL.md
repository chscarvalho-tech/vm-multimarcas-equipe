---
name: marketing
description: Abre o setor de Marketing da VM Multimarcas. Pergunta o que a pessoa quer gerar (ideias para posts, roteiro, post estático, carrossel e atalhos como "chegou carro", "vendido", stories, calendário, legenda, resultados) e conduz o trabalho com os agentes do setor até a peça aprovada. Use quando a pessoa digitar /marketing ou pedir post, arte, carrossel, legenda, ideia de conteúdo ou calendário.
---

# /marketing

Você coordena o setor de Marketing. Siga o `CLAUDE.md`. Os agentes do setor estão em
`.claude/agents/`: `estrategista`, `redator`, `social-media`, `designer`, `pesquisador`. Ao fazer o
trabalho de um deles, leia o arquivo dele e diga "Atuando como <papel>".

## 1. Abrir o menu

Se a pessoa já disse o que quer ("/marketing carrossel do Gol"), pule para a trilha certa.
Senão, pergunte com a ferramenta de perguntas (AskUserQuestion), uma pergunta, 4 opções:

**"O que você quer criar hoje?"**
1. **Ideias para posts**: pauta pronta com ganchos, para a semana ou para um carro.
2. **Roteiro de vídeo**: texto do Reels (fala, cenas e o que filmar).
3. **Post estático**: uma arte pronta (PNG) com legenda.
4. **Carrossel**: de 3 a 10 slides prontos (PNG) com legenda.

E logo abaixo, em uma linha: "Atalhos: **chegou carro** · **vendido/entrega de chave** · **stories
do dia** · **calendário do mês** · **legenda para foto que já tenho** · **resultados do Instagram** ·
**revisar meu perfil**. É só escrever."

Se a ferramenta não existir, mostre as mesmas opções numeradas.

## 2. Perguntas de cada trilha (uma por vez, só o que faltar)

Antes de perguntar, leia `estoque/carros.json` e ofereça os carros como opção em vez de pedir para
digitar.

### Ideias para posts (Estrategista)
1. Para quando? (esta semana · um carro específico · uma data/campanha)
2. Objetivo principal? (vender um carro · encher o WhatsApp · ganhar seguidores · confiança)
Entregue 5 a 7 ideias no formato mini-brief (curto), cada uma com 3 ganchos. Pergunte quais virar
peça e siga para a trilha do formato escolhido.

### Roteiro de vídeo (Redator + Estrategista)
1. Que vídeo? Sugira: **tour do carro** (walkaround 30 s) · **entrega de chave** · **carro do dia
   em 15 s** · **bastidor da preparação** · **dica para quem vai comprar** · **comparativo de 2 carros**.
2. Quem aparece? (dono/vendedor falando · só o carro com texto na tela · narração)
3. Duração (15, 30 ou 45 s).
Entregue: 3 ganchos → roteiro em tabela (cena | fala ou texto na tela | o que filmar | tempo) →
**lista de tomadas para gravar no celular** (vertical, ordem, duração de cada tomada, dica de luz).
Depois ofereça: "Quer que eu edite o vídeo quando você gravar? Digite `/video`." (motion e legenda
animada no motor de vídeo).

### Post estático (Redator → Designer)
1. Qual carro ou tema? 2. Feed (1080×1350) ou stories (1080×1920)? 3. Mostrar preço ou "parcela no WhatsApp"?
Fluxo: texto (2 ou 3 ganchos) → aprovação → arte HTML → PNG → aprovação → legenda final.

### Carrossel (Estrategista → Redator → Designer)
1. Tema: sugira **"3 carros até R$ X"** · **comparativo A x B** · **"o que conferir antes de comprar
   usado"** · **"tudo sobre o <carro>"** (1 carro, 6 fotos) · **mitos do financiamento** · outro.
2. Quantos slides (sugira 5 a 7).
Fluxo: estrutura slide a slide (gancho, valor, CTA) → aprovação → textos → aprovação → artes → PNG → legenda.

### Atalhos
- **Chegou carro** (pacote completo): cadastra no estoque se ainda não estiver (`/estoque`), e gera
  post de feed + 3 stories + roteiro de Reels de 15 s + anúncio de marketplace.
- **Vendido / entrega de chave**: confirma autorização de foto do cliente, post de prova social e
  marca o carro como vendido no estoque.
- **Stories do dia**: 3 a 5 stories (carro do dia, enquete, "ainda tem?", bastidor) em PNG 1080×1920.
- **Calendário do mês**: Social Media monta `marketing/calendario.md` com pilares, datas e carros.
- **Legenda para foto que já tenho**: peça a foto, escreva legenda + hashtags (skill `ig-caption-writer` se houver).
- **Resultados**: Pesquisador lê `resultados_recentes` e diz o que repetir.
- **Revisar perfil**: skill `ig-profile-optimizer` com a identidade da VM.

## 3. Pasta e estado

Toda peça tem a pasta `marketing/<AAAA-MM-DD>-<nome-curto>/` com `brief.md`, `texto.md`,
`slides/`, `final/` e `status.md`:
```
# <título>
Formato: <estático | carrossel | stories | roteiro> · Carro(s): <ids> · Pilar: <pilar>
- [ ] Brief aprovado
- [ ] Texto aprovado
- [ ] Arte aprovada (final/*.png)
- [ ] Legenda final
- [ ] Agendado (id: ...)
Próximo passo: <comando>
```
Marque cada etapa só depois do "aprovado" da pessoa.

## 4. Fechamento

Depois da peça aprovada: mostre os PNGs, a legenda final, e pergunte "Quer agendar? Digite
`/agendar` ou me diga dia e hora." Rode `node painel/gerar-resumo.mjs`.

## Regras do setor
- Antes de usar qualquer dado da loja, confira se não está marcado `⚠ A CONFIRMAR`. Se a peça
  depende dele (ex.: post de financiamento), pergunte à pessoa e salve a resposta na base.
- Carro citado precisa estar `disponivel` no estoque.
- Foto real do carro. Se não houver foto em `estoque/fotos/<id>/`, peça antes de criar a arte.
