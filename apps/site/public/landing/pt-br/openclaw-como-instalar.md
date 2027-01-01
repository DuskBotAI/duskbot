---
title: "OpenClaw: o que é e como instalar no Windows, Mac e Linux"
description: "Instale o OpenClaw no Windows, Mac ou Linux, escolha a IA e teste o chat. Veja quando usar Docker e como conectar o WhatsApp com segurança."
url: https://dusk.bot/pt-br/openclaw-como-instalar
---

# O que é o OpenClaw e como instalar no seu computador

O OpenClaw é um assistente de IA que você instala no computador ou em um servidor. [1] [2] Ele usa o modelo de IA que você escolher e pode responder pelo WhatsApp. [2] [3] Para começar, baixe o app em `openclaw.ai/install` e siga a configuração até receber a primeira resposta no chat. [4] [2]

por [dusk bot](https://dusk.bot/about) · atualizado em 29 de dezembro de 2026 · fontes conferidas em 29 de dezembro de 2026

## App, terminal, Docker ou VPS?

**Para testar o OpenClaw, você não precisa de um VPS.**

O Gateway é o serviço que conecta o assistente ao chat e aos aplicativos de mensagens. Ele pode rodar no seu próprio computador. [2] [1]

| Opção | Quando escolher |
| --- | --- |
| App | Você prefere configurar sem usar o terminal. [4] |
| Terminal | Você quer instalar com um comando. [1] |
| Docker | Você quer isolar o Gateway em um contêiner. [5] |
| VPS | Você quer rodar o Gateway em um servidor na nuvem. [1] |

Dá para usar Docker tanto no computador quanto em um VPS. Você precisa de Git, Docker e Docker Compose v2. A imagem oficial `ghcr.io/openclaw/openclaw:latest` dispensa a compilação local. [5]

Quem escolhe Docker precisa saber que o sandbox, o isolamento das ferramentas do agente, vem desativado mesmo com o Gateway em um contêiner. [5]

## Como instalar no Windows, Mac e Linux

**Confira se o domínio é `openclaw.ai` antes de baixar o instalador.** [4]

Para evitar sites com nomes parecidos, digite `openclaw.ai/install` no navegador e escolha a versão para o seu sistema. [4]

- **Windows 10 (20H2 ou posterior) e 11.** Baixe o Windows Hub para x64 ou ARM64. Abra o “OpenClaw Companion” pelo menu Iniciar. Escolha “Install a local native gateway” se aparecer a indicação “Recommended”. Se a opção estiver indisponível, escolha “Install a local Gateway (WSL)”. [6]
- **Mac.** O app exige macOS 26.2 ou posterior. A versão “Universal” funciona em Macs com chip Intel ou Apple Silicon. Em um Mac mais antigo, tente o terminal se o sistema aceitar a versão exigida do Node.js. [4] Em dezembro de 2026, esse era o requisito informado na página de download. [4]
- **Linux x64.** Baixe o AppImage ou o pacote `.deb` conforme a sua distribuição. [4]

Se preferir o terminal, pule o download do app. O instalador instala o Node.js, se necessário, e abre a configuração inicial. [1]

No **Windows**, abra o PowerShell e execute o comando abaixo. [1]

```
iwr -useb https://openclaw.ai/install.ps1 | iex
```

No **Mac ou Linux**, abra o terminal e execute este comando. Ele também funciona dentro de uma distribuição no WSL2. [1] No Mac, a primeira execução pode pedir a senha de administrador para instalar o Homebrew. [4]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

## Qual conta de IA usar e como testar o chat

**Você pode aproveitar um login que já tem ou usar um modelo local sem criar conta.** [2]

1. Se a configuração não abrir automaticamente, rode `openclaw onboard` no terminal. Leia o guia de segurança e escolha “Quick start”. [2]
2. Se já usa o [Claude Code](https://dusk.bot/pt-br/instalar-claude-code) ou o [Codex](https://dusk.bot/pt-br/codex-preco) pelo terminal, selecione o login que o OpenClaw detectar. Também dá para entrar na conta de um provedor compatível ou informar uma chave de API. [2]
3. Se preferir dispensar a conta, escolha um modelo local pelo Ollama ou LM Studio. No Mac, o Apple Foundation Models ajuda na configuração, mas não serve para o chat do agente. [2]
4. Na pergunta “Keep OpenClaw running in the background?”, escolha “Yes” para manter o Gateway ativo em segundo plano. [2]

Se instalou pelo terminal, confira o serviço e abra o painel no navegador. [2]

```
openclaw gateway status
openclaw dashboard
```

Envie uma mensagem curta. Se o painel abriu, a interface está acessível. Se o assistente respondeu, a conexão com a IA está funcionando. [2]

## Como conectar o OpenClaw ao WhatsApp

**Prefira um número separado e defina quem pode falar com o assistente.** [3]

O Gateway usa a porta `18789`. [2] Por padrão, ele só aceita conexões do próprio computador. Em contêineres, essa restrição não vale, e o Gateway exige autenticação. [7] Em um VPS ou servidor público, revise a exposição de rede antes de publicar a porta, principalmente a cadeia de firewall `DOCKER-USER` do Docker. [5]

Antes de vincular o número, rode a auditoria e confira os alertas. [7]

```
openclaw security audit
```

Para um número dedicado, a documentação recomenda definir `dmPolicy` como `allowlist` e incluir em `allowFrom` apenas os números autorizados, com código do país e DDD. [3]

Execute o comando abaixo e leia o QR Code com o WhatsApp no celular. O OpenClaw entra como aparelho conectado pelo WhatsApp Web. [3]

```
openclaw channels login --channel whatsapp
```

Se usar o modo de pareamento (`pairing`, o padrão), abra “Settings → Channels → DM access requests” no painel e aprove apenas remetentes conhecidos. Cada pedido expira em 1 hora. [3]

Cuidado com os grupos. Quando alguém menciona o bot, ele pode receber até 50 mensagens anteriores não lidas por padrão. Defina `channels.whatsapp.historyLimit` como `0` para excluir do contexto as mensagens anteriores que ninguém citou. [3]

## Como resolver os erros mais comuns

**Se o painel abriu e a IA não respondeu, confira o histórico antes de reenviar a mensagem.** [2]

- **Chat sem resposta.** Rode `openclaw models status` e confira o erro do provedor no chat. Para escolher outra conexão, execute `openclaw onboard` novamente. [2]
- **Comando não encontrado.** Rode `node -v` para verificar o Node.js e `npm prefix -g` para localizar a instalação global. Confira se a pasta de executáveis do npm está no `PATH` do terminal. [1]
- **PowerShell bloqueou o arquivo `openclaw.ps1` por segurança.** Use `openclaw.cmd` da mesma pasta sem alterar a política de execução do Windows. [6]
- **Gateway demora para iniciar.** Use `openclaw gateway status --deep` para verificar se o serviço está pronto e `openclaw doctor` para procurar erros de configuração. [2]
- **WhatsApp conectado, mas sem entregar mensagens.** Rode `openclaw channels status --probe` para conferir a conexão. Se a entrega aparecer como pendente, não reenvie a mensagem. O Gateway pode entregá-la quando a conexão voltar. [3]

## Como desinstalar o OpenClaw

**Confira quais arquivos serão apagados antes de confirmar a remoção.**

Guarde os arquivos que quiser preservar fora da pasta `~/.openclaw` antes de prosseguir. Se iniciou o Gateway manualmente, interrompa o processo primeiro. [8]

Com o comando `openclaw` ainda disponível, faça a limpeza recomendada e veja uma prévia da desinstalação. [8]

```
openclaw doctor --fix
openclaw uninstall --dry-run --all
```

Depois, rode `openclaw uninstall` para escolher o que remover. Só o serviço do Gateway vem marcado. Se também quiser apagar as configurações, os arquivos de trabalho e o app, selecione essas opções. [8]

Se usou a instalação padrão pelo terminal, remova o pacote global do npm por último. [8]

```
npm rm -g openclaw
```

## Perguntas frequentes

### Qual versão do Node.js o OpenClaw exige?

Em dezembro de 2026, os guias divergem. O guia em português lista 22.22.3+, 24.15+ ou 25.9+. [1] A página de download e o guia em inglês exigem 24.16.0 ou posterior na série 24, ou 26.1.0 em diante. O guia em inglês recomenda 24.24.0+ ou 26.15.1+ pelas correções de segurança. [4] [9]

### Dá para usar o OpenClaw só pelo celular?

Os apps para Android e iPhone precisam de um Gateway que já esteja rodando. Configure esse serviço primeiro em um computador ou servidor e depois conecte o celular. [4] [2]

### Posso usar meu número pessoal no OpenClaw?

Sim. Na configuração com número pessoal, o OpenClaw inclui o próprio número na lista de remetentes autorizados e permite falar com o assistente pela conversa com você mesmo. Um número separado facilita o controle de acesso. [3]

### Como desconectar o WhatsApp sem desinstalar o OpenClaw?

Execute `openclaw channels logout --channel whatsapp` para encerrar a conexão e apagar os dados de autenticação dessa sessão. Se quiser também desativar ou excluir a configuração do canal, use `openclaw channels remove --channel whatsapp` no terminal. [3]

## Fontes

1. [Guia oficial de instalação do OpenClaw em português](https://docs.openclaw.ai/pt-BR/install), acesso em 29 de dezembro de 2026
2. [Primeiros passos, escolha do modelo e teste do chat (em inglês)](https://docs.openclaw.ai/start/getting-started), acesso em 29 de dezembro de 2026
3. [Integração com o WhatsApp, pareamento e privacidade (em inglês)](https://docs.openclaw.ai/channels/whatsapp), acesso em 29 de dezembro de 2026
4. [Downloads oficiais e requisitos dos aplicativos do OpenClaw (em inglês)](https://openclaw.ai/install), acesso em 29 de dezembro de 2026
5. [Instalação e configuração do OpenClaw com Docker (em inglês)](https://docs.openclaw.ai/install/docker), acesso em 29 de dezembro de 2026
6. [Instalação e solução de problemas no Windows (em inglês)](https://docs.openclaw.ai/platforms/windows), acesso em 29 de dezembro de 2026
7. [Segurança do Gateway e controle de acesso (em inglês)](https://docs.openclaw.ai/gateway/security), acesso em 29 de dezembro de 2026
8. [Desinstalação do OpenClaw e remoção dos dados locais (em inglês)](https://docs.openclaw.ai/install/uninstall), acesso em 29 de dezembro de 2026
9. [Instalação do OpenClaw e versões compatíveis do Node.js (em inglês)](https://docs.openclaw.ai/install), acesso em 29 de dezembro de 2026

Os preços são lidos automaticamente todos os dias nas páginas citadas em Fontes. Se um deles muda lá, muda aqui também. Os preços do Claude em reais vêm de um site independente, não da Anthropic, e podem demorar mais para mudar. O texto foi escrito por uma IA, e outras duas revisaram o português e os fatos. Encontrou um erro? Escreva para hello@dusk.bot
