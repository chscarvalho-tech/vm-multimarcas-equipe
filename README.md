# Equipe de IA · VM Multimarcas

Equipe de agentes para o Claude Code da **VM Multimarcas** (revenda de seminovos, Marília-SP):
marketing, vídeo, publicação na Meta, estoque, atendimento no WhatsApp e administrativo.
O cliente instala e configura sozinho com `/instalar`; a equipe pede as informações da loja a
cada conversa até a base ficar completa.

## Para o cliente
Leia o [COMECE-AQUI.md](COMECE-AQUI.md).

## Para o Cesar (reunião de instalação)

### Antes da reunião
1. Libere o repositório para o GitHub do cliente:
   `gh api -X PUT repos/<dono>/vm-multimarcas-equipe/collaborators/<usuario-github-do-cliente> -f permission=pull`
   (o convite vai para o e-mail da conta GitHub dele; ele precisa aceitar).
2. Peça para o cliente ter: Claude Code instalado e logado (plano Pro ou Max), Node.js LTS 22.13+,
   Git, Docker Desktop, e acesso de administrador à Página do Facebook e ao Instagram da loja.
3. Peça o logo (PNG) e, se tiver, uma tabela de financiamento/condições.

### Na reunião
```bash
cd Documentos
git clone https://github.com/<dono>/vm-multimarcas-equipe.git "VM Multimarcas"
cd "VM Multimarcas"
claude
```
No Claude Code: `/instalar`. São 7 etapas: computador → informações da loja → estoque → motor de
vídeo → Meta → WhatsApp → serviços automáticos, e no fim a pergunta das **tarefas programadas**
(você explica as opções; estão em `tarefas/catalogo.json`).

**Não clone dentro do OneDrive/Google Drive** (o motor de vídeo tem milhares de arquivos).

## Como funciona

| Peça | Onde | Observação |
|---|---|---|
| Fonte da verdade da equipe | `CLAUDE.md` | Regra nº 1: pedir informação da loja até completar |
| Base da loja | `conhecimento/` | Começou com pesquisa pública; itens `⚠ A CONFIRMAR` não são usados |
| Agentes (16) | `.claude/agents/` | Marketing 5, publicação 2, estoque 1, atendimento 2, admin 4 + vídeo (skills) |
| Comandos (17) | `.claude/skills/` | `/instalar /marca /marketing /video /agendar /anuncios /estoque /atendimento /admin /painel /tarefas /ajuda` + 6 especialistas de vídeo |
| Hook de início | `.claude/settings.json` → `ferramentas/pendencias.mjs --hook` | Conta pendências e novidades do painel a cada sessão |
| Painel da equipe | `painel/` (http://localhost:4100) | Setores, agentes, base, carros, fila, tarefas, conexões, "perguntar à equipe" |
| Publicação Meta | `meta/` (MCP `meta-publicador`) | Graph API oficial. Facebook com agendamento nativo; Instagram pela fila local |
| Anúncios Meta | MCP oficial `https://mcp.facebook.com/ads` | Autorização pelo `/mcp` |
| Motor de vídeo | `video/` | Skill Motion + Remotion, com o modelo `Modelo-Tour-Carro` e o estilo `P01-vm` |
| Atendimento | `atendimento/` (http://localhost:3100) | WA-AKG em Docker + túnel cloudflared; cérebro = `claude -p` (assinatura, sem API) |
| Tarefas programadas | `tarefas/`, `ferramentas/tarefas.mjs` | Agendador do Windows chamando `claude -p` |

### Decisões e limites (para explicar ao cliente)
- **MCP oficial da Meta** só existe para anúncios. Para posts orgânicos não há MCP oficial, por
  isso o `meta-publicador` próprio, sobre a Graph API oficial.
- **Instagram não tem agendamento pela API**: a fila publica na hora com o computador ligado (ou
  assim que ligar). Facebook vai agendado dentro da Meta.
- **WA-AKG só entrega webhook para HTTPS público**: por isso o túnel gratuito da Cloudflare. O
  endereço muda quando o túnel reinicia; o atendimento acompanha sozinho a cada minuto.
- **WhatsApp não oficial (Baileys)**: só responde quem chama; nada de disparo em massa.
- **IA do atendimento**: `claude -p` do computador do cliente (cerca de 10 a 15 s por resposta, até
  3 em paralelo). Consome a assinatura dele. Para trocar por API: `atendimento/config/bot.json` →
  `provedor_ia: "anthropic"` + `ANTHROPIC_API_KEY`.
- **Motor de vídeo**: material do curso (Skill Motion). Remotion grátis para empresa de até 3 pessoas.
- **Windows**: tarefas programadas e serviços automáticos foram feitos para Windows.

### Atualizar o cliente depois
Os dados do cliente (`conhecimento/`, `estoque/`, `admin/`) mudam na máquina dele. Para mandar
melhorias, altere só código/skills e peça para ele rodar `git pull` (ou faça pelo Claude Code
dele). Conflitos em `conhecimento/` ou `estoque/`: manter a versão dele.
