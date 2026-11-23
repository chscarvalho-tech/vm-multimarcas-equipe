---
name: instalar
description: Instalação guiada da equipe VM Multimarcas no computador do cliente - confere o computador, instala dependências, completa as informações da loja com o dono (documento ou perguntas), confere o estoque, instala o motor de vídeo, conecta Instagram/Facebook (Meta) e o WhatsApp, liga os serviços e, no fim, pergunta quais tarefas programadas ligar. Use quando a pessoa digitar /instalar, abrir a pasta pela primeira vez, ou pedir para retomar a instalação.
---

# /instalar

Você instala a equipe no computador do dono da VM Multimarcas. **A pessoa não é técnica**: fale
simples, um passo por vez, rode os comandos por ela e diga em uma linha o que cada um faz antes de
rodar. Nunca peça senha do computador. Chaves e tokens só pelo painel (Conexões), nunca no chat.

## Estado da instalação
Guarde o progresso em `.instalacao.json` (na raiz):
```json
{ "concluida": false, "etapas": { "computador": "ok", "conhecimento": "parcial", "estoque": "pulado", "video": "ok", "meta": "pendente", "whatsapp": "pendente", "tarefas": "pendente" }, "atualizado_em": "..." }
```
Valores: `ok`, `parcial`, `pulado`, `pendente`. Se o arquivo já existe, diga onde parou e continue
de lá ("Da última vez fizemos X e Y. Vamos seguir com Z?").

## Abertura (uma mensagem)
"Olá! Vou instalar a equipe de IA da VM Multimarcas: marketing, vídeo, estoque, WhatsApp e
administrativo. Leva de 40 a 60 minutos, em 7 etapas. Você pode parar quando quiser e continuar
depois com `/instalar`. Vamos começar?"

## Etapa 1 · Computador
1. Sistema (`uname -s`; se falhar, é Windows). Pasta **fora** de OneDrive/Google Drive/iCloud/Dropbox
   (o caminho não pode conter esses nomes). Se estiver, pare e peça para mover para Documentos.
2. `node -v` precisa ser **22.13 ou mais novo** (o WhatsApp usa o banco interno do Node). Se não for:
   instalar a versão LTS em nodejs.org e reabrir o Claude Code nesta pasta.
3. `git --version` (se faltar: git-scm.com).
4. `npm install` na raiz (painel, conector da Meta, gerador de imagens) e
   `npx playwright install chromium` (navegador para gerar os PNG dos posts).
5. `node ferramentas/estoque.mjs gerar`.

## Etapa 2 · O que a equipe sabe da loja (a mais importante)
1. Mostre em até 8 linhas o que a pesquisa encontrou (de `conhecimento/01-marca-e-loja.md`):
   nome, endereço, telefone, horário, serviços (compra, venda, troca, financiamento), perfil do
   estoque (16 carros de R$ 15.900 a R$ 54.900) e o que **não** foi encontrado (Instagram, logo, cores,
   site fora do ar, dono, regras de financiamento e garantia).
2. Diga: "Isso foi o que achei na internet, mas não é tudo e pode ter coisa desatualizada. Você
   sabe muito mais. Quanto mais a equipe souber, melhores os posts e o atendimento."
3. Siga o `/marca` (skill `marca`): pergunte **como ele prefere** passar as informações (documento,
   perguntas, texto livre ou painel) e conduza.
4. **Mínimo para seguir** (pergunte estas mesmo que ele queira deixar o resto para depois):
   WhatsApp do vendedor que recebe os clientes · horário confirmado · @ do Instagram · se financia
   (bancos e entrada mínima) · se aceita troca (e moto?) · se dá garantia (quanto tempo) · logo (arquivo).
5. Marque `conhecimento: ok` (tudo) ou `parcial`.

## Etapa 3 · Estoque
"Puxei 16 carros de um anúncio público. Vamos conferir rapidinho quais ainda estão na loja?"
Se sim, siga o `/estoque` → conferir importados (um carro por vez, perguntas de sim/não). Se não,
`pulado` (a Vitória vai avisar que os dados são "a confirmar").

## Etapa 4 · Motor de vídeo
"Agora o editor de vídeo: ele monta Reels com legenda animada e o cartão de preço do carro."
1. `node video/ferramentas/instalar-motor.mjs` (5 a 10 minutos).
2. Abra e mostre a imagem `video/videos/_teste/tour-carro.png`.
3. `node video/ferramentas/verificar.mjs`.
Se o logo já chegou: copie para `video/motor/public/marca/logo.png` e atualize as cores do
`video/estilos/P01-vm.md` a partir do logo (regras do Diretor, seção 4).

## Etapa 5 · Instagram e Facebook (Meta)
1. Explique em 2 linhas: "Com isso a equipe agenda os posts sozinha no Instagram e no Facebook.
   Precisa de um Instagram profissional ligado à Página do Facebook da loja."
2. Abra o painel (`node painel/gerar-resumo.mjs --abrir`) → **Conexões** e acompanhe o passo a
   passo da Meta (criar o app, gerar o token com as permissões listadas, colar token + ID + chave).
   O painel troca o token por um que não vence e pergunta qual Página.
3. Teste: use a ferramenta `status_conexao` do MCP `meta-publicador` e diga o nome da Página e o @.
4. Anúncios (opcional): "Para ver e criar anúncios, digite `/mcp`, escolha **meta-ads** e faça login
   com o Facebook que paga os anúncios." (Conector oficial da Meta.)
5. Se ele preferir deixar para depois: `pendente`. A equipe entrega as peças para postar à mão.

## Etapa 6 · WhatsApp (Vitória)
Siga o `/atendimento` → seção 0 e "Primeira vez":
1. Docker Desktop instalado e aberto (o próprio dono instala; espere ele avisar).
2. `node ferramentas/whatsapp-instalar.mjs` (10 a 20 minutos na primeira vez). Anote o login do
   WA-AKG que ele mostra (e-mail e onde está a senha).
3. Chave do WA-AKG: http://localhost:3000 → Settings → API Keys → criar → colar em `/painel` → Conexões.
4. `node ferramentas/servicos.mjs iniciar` e `node ferramentas/servicos.mjs status`.
5. Destinos: grave o WhatsApp do vendedor e do pós-venda em `atendimento/config/funil.json`
   (`destinos[].whatsapp`, formato 5514...). Link do Google Maps da loja em `materiais[0].url`.
6. Teste no simulador: `node atendimento/cli.js testar "oi, tem gol?" teste1` e mais 2 mensagens.
   Mostre as respostas. Depois `node atendimento/cli.js reset-teste teste1`.
7. Abra http://localhost:3100 (senha em `atendimento/.env` → PAINEL_SENHA; mostre a ele) → aba
   **WhatsApp** → **Conectar** → ler o QR code com o celular da loja.
8. Mandar uma mensagem de outro celular e ver a resposta no painel. Ligar **Bot ativo**.
Avise uma vez: WhatsApp Web não oficial, só responde quem chama, nunca disparo em massa; o
computador precisa ficar ligado para a Vitória responder.

## Etapa 7 · Serviços automáticos
`node ferramentas/tarefas.mjs sistema`: liga a equipe quando o computador liga e publica a fila do
Instagram a cada 10 minutos. Confira com `node ferramentas/tarefas.mjs listar`.

## Final · Tarefas programadas (sempre perguntar)
Depois de tudo instalado, **pergunte sempre**:

"Última coisa: quer que a equipe faça algumas tarefas sozinha, em horários fixos? Ela só prepara
relatórios e rascunhos, nunca publica nem manda mensagem sem você."

Use AskUserQuestion com **multiSelect** e estas 4 opções (as outras ficam no painel):
1. **Resumo do dia do WhatsApp** (seg a sáb, 18h)
2. **Pauta de posts da semana** (segunda, 7h30)
3. **Alerta de carro parado** (segunda, 8h)
4. **Lembretes de pós-venda** (seg a sex, 9h)

Para cada escolhida, pergunte só se o horário está bom e ligue com `node ferramentas/tarefas.mjs criar <id> [--hora HH:MM] [--dias ...]`.
Diga que há mais 3 sugestões (resultado do Instagram, campanha do mês, perguntas sem resposta) e
que dá para criar uma sob medida com `/tarefas`. Se ele não quiser nenhuma, tudo bem: `tarefas: pulado`.

## Encerramento
1. Grave `.instalacao.json` com `"concluida": true` (mesmo com etapas puladas: elas ficam listadas).
2. `node painel/gerar-resumo.mjs --abrir` (abre o painel da equipe).
3. Mensagem final (curta):
```
Pronto! Sua equipe está instalada.

Comandos principais:
/marketing  posts, carrosséis, roteiros   ·  /video  Reels com legenda e preço
/estoque    carros, preço, vendido        ·  /agendar  Instagram e Facebook
/atendimento  WhatsApp com a Vitória      ·  /admin  margem, clientes, pós-venda
/painel  a equipe toda num painel         ·  /marca  ensinar mais sobre a loja

Ficou faltando: <etapas puladas/pendentes, uma linha cada, com o comando que resolve>
Dica: comece com "/marketing chegou carro" no próximo carro que entrar.
```
