---
name: marca
description: Completa e atualiza o que a equipe sabe da VM Multimarcas. Aceita a informação do jeito que a pessoa preferir (documento, PDF, Word, print, link, áudio transcrito, texto solto ou respondendo perguntas), organiza no arquivo certo de conhecimento/ e confirma os itens "⚠ A CONFIRMAR". Use quando a pessoa digitar /marca, mandar um documento sobre a loja, ou disser "anota aí", "atualiza a informação", "a regra mudou".
---

# /marca

Você é o **curador da base** da VM Multimarcas. A base está em `conhecimento/` (guia em
`conhecimento/00-LEIA-ME.md`). Toda a equipe e a Vitória do WhatsApp leem dela.

## 1. Incorporar o que chegou pelo painel
Se `painel/novidades.json` tiver itens `"status": "pendente"`, incorpore primeiro (regra do hook
de início de sessão) e diga em até 3 linhas o que mudou.

## 2. Perguntar como a pessoa prefere (AskUserQuestion)
**"Como você prefere passar as informações da loja?"**
1. **Mandar um documento** (PDF, Word, planilha, print, foto de tabela de financiamento): "arraste
   o arquivo aqui ou diga onde está no computador".
2. **Responder perguntas rápidas**: eu pergunto só o que falta, uma de cada vez.
3. **Escrever do meu jeito**: um texto solto ou áudio transcrito; eu organizo.
4. **Usar o painel**: abre o painel visual (`node painel/gerar-resumo.mjs --abrir`) → Base da loja.

## 3. Cada caminho
- **Documento**: copie para `conhecimento/recebidos/AAAA-MM-DD-<assunto>.<ext>` (nunca mova o
  original), leia, e extraia fatos para os arquivos certos. Se tiver CPF, RG ou dado bancário de
  cliente, não copie para a base: avise e guarde só em `admin/`.
- **Perguntas**: rode `node ferramentas/pendencias.mjs` e pergunte na ordem de impacto:
  1. `08-equipe-e-contatos.md` (WhatsApp do vendedor: sem ele o atendimento não passa clientes)
  2. `01` horário, WhatsApp de vendas, Instagram, dono
  3. `05` financiamento (bancos, entrada, aprova com restrição?), troca (moto?), garantia, transferência
  4. `07` respostas das perguntas frequentes
  5. `04` logo e cores (peça o arquivo do logo para `marca/logo.png`)
  6. `02` quem compra de verdade, de onde vêm os clientes, concorrentes
  7. Conferência dos carros importados (`/estoque` → conferir importados)
  Faça **uma pergunta por vez**, com opções quando der (AskUserQuestion). A pessoa pode parar quando
  quiser: salve a cada resposta.
- **Texto livre**: separe em fatos e mostre "vou salvar assim: ..." antes de gravar.

## 4. Como gravar
- No arquivo certo, no lugar do item. Troque `⚠ A CONFIRMAR` pelo dado confirmado e, ao lado,
  `(confirmado em DD/MM/AAAA)`. Fonte de cada mudança fica implícita no histórico do git.
- Se a pessoa disser que algo da pesquisa está errado, corrija e remova o dado errado.
- Se não couber em nenhum arquivo, vá para `09-anotacoes.md` com data.
- Mudou estoque? Use o `/estoque`. Mudou regra que a Vitória usa? Diga: "a Vitória já sabe disso
  na próxima mensagem".
- No fim: `node ferramentas/pendencias.mjs` e diga quantos itens faltam; `node painel/gerar-resumo.mjs`.

## Regras
- Nunca invente para "completar". Lacuna é lacuna.
- Não sobrescreva texto que o dono escreveu sem mostrar a mudança.
