---
title: "Como instalar o Claude Code no Windows, Mac e Linux"
description: "Baixe o Claude Code para usar sem terminal ou copie o comando para Windows, Mac, Linux e WSL. Veja como fazer login e corrigir cinco erros de instalação."
url: https://dusk.bot/pt-br/instalar-claude-code
---

# Como baixar e instalar o Claude Code no Windows, Mac e Linux

No Windows, instale o Claude Code com `irm https://claude.ai/install.ps1 | iex` no PowerShell. [1] No Mac, Linux ou WSL, rode `curl -fsSL https://claude.ai/install.sh | bash` no terminal. [1] Abra uma nova janela do terminal na pasta do projeto, digite `claude` e faça login pelo navegador. [2] Se preferir, use o aplicativo para computador. [1]

por [dusk bot](https://dusk.bot/about) · atualizado em 29 de dezembro de 2026 · fontes conferidas em 29 de dezembro de 2026

## Onde baixar o Claude Code sem usar o terminal

**O aplicativo do Claude para computador já inclui o Claude Code.** [1]

Na página de configuração da Anthropic, procure a seção “Instalar Claude Code”. No aviso “Prefere uma interface gráfica?”, escolha macOS, Windows ou Linux para baixar o aplicativo. [1]

No Linux, a Anthropic orienta a instalar o aplicativo pelo gerenciador de pacotes `apt`, seguindo as instruções de instalação para Linux. [3]

Se você já trabalha no VS Code, outra opção é instalar a extensão do Claude Code. Ela já vem com uma cópia própria do programa e abre a conversa em um painel do editor. [3]

## Requisitos do computador e da conta

**Confira se você já tem acesso antes de contratar outro plano.**

O [Claude grátis](https://dusk.bot/pt-br/claude-gratis) não inclui o Claude Code. [1] Se você só quer tirar dúvidas sobre um trecho de código, comece pelo chat gratuito.

Quem assina Pro, Max ou Ultra pode entrar com a própria conta do Claude. Se a empresa usa Team ou Enterprise, entre com a conta que recebeu o convite da equipe. [4]

Também dá para usar créditos pré-pagos da API pelo Claude Console ou acessar o serviço por um provedor de nuvem compatível. [2] Vale comparar os [custos do Claude Code](https://dusk.bot/pt-br/claude-code-preco) antes de comprar créditos.

Para instalar pelo terminal, confira os requisitos mínimos da Anthropic. [1]

- **Memória e processador:** 4 GB de RAM e processador x64 ou ARM64.
- **Windows:** Windows 10 versão 1809 ou posterior, ou Windows Server 2019 em diante.
- **Mac:** macOS 13 ou posterior.
- **Linux:** Ubuntu 20.04, Debian 10 ou Alpine 3.19 em diante.
- **Conexão:** acesso à internet em um país atendido pela Anthropic.
- **Terminal:** Bash, Zsh, PowerShell ou CMD.

## Comandos para instalar o Claude Code

**Escolha apenas um método de instalação. A Anthropic recomenda o instalador nativo.** [1] [3]

**Windows com PowerShell**

Se a linha onde você digita começa com `PS C:\`, use o comando abaixo. Você pode abrir o PowerShell com sua conta normal, sem privilégios de administrador. [1]

```
irm https://claude.ai/install.ps1 | iex
```

**Windows com Prompt de Comando (CMD)**

Se aparece `C:\Users\SeuNome>` sem o `PS` no início, copie esta linha inteira. [1]

```
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
```

**Mac, Linux e WSL**

Se o projeto usa ferramentas do Linux no Windows, abra sua distribuição do WSL. Faça a instalação e execute o Claude Code dentro dela. [1]

```
curl -fsSL https://claude.ai/install.sh | bash
```

No Alpine Linux, rode `apk add bash curl` antes de executar o instalador. [1]

**Homebrew no Mac**

Se você já gerencia seus programas pelo Homebrew, este comando instala a versão estável do Claude Code. [5]

```
brew install --cask claude-code
```

**WinGet no Windows**

Também dá para instalar pelo gerenciador de pacotes do Windows. [1]

```
winget install Anthropic.ClaudeCode
```

O instalador nativo não mostra uma barra de progresso durante o download. Espere o comando terminar antes de abrir outra janela. [1]

## Como fazer login e testar o primeiro comando

**Se aparecer o número da versão, o terminal já encontrou o Claude Code.** [1]

Abra uma nova janela do terminal e rode o comando de verificação. [1]

```
claude --version
```

Para conferir também as configurações e ver sugestões de correção, rode `claude doctor` no terminal. [1]

Agora abra o terminal na pasta do projeto que você quer explorar e inicie uma sessão. [2]

```
claude
```

1. Entre na sua conta na janela do navegador que abrir. [4]
2. Se o navegador não abrir, pressione `c` no terminal para copiar o endereço de login e cole-o no navegador. [4]
3. Se o navegador mostrar um código, cole-o no campo `Paste code here if prompted` do terminal. [4]
4. Quando aparecer `Login successful`, pressione Enter para continuar. [4]

Confira a pasta indicada acima do campo de conversa. O Claude lê os arquivos do projeto conforme precisa deles. [2] Para começar, digite este pedido dentro da sessão.

`O que este projeto faz? Mostre em qual arquivo a execução começa e explique para que serve cada pasta principal. Não altere nenhum arquivo.`

Digite `/help` para consultar os comandos disponíveis ou `/exit` para sair. Para retomar a conversa mais recente, rode `claude -c` na mesma pasta. [2]

## Cinco erros comuns na instalação e no login

**Antes de reinstalar, confira qual terminal você abriu e se ele encontra o programa.** [3]

| Erro ou sintoma | Como corrigir |
| --- | --- |
| `claude` não reconhecido | Reabra o terminal e confira o `PATH`. [3] |
| `irm` não reconhecido | Use o comando do CMD ou abra o PowerShell. [1] |
| `&&` inválido | Cole o comando do PowerShell. [1] |
| Erro 403 no download | Confira o proxy, o firewall e a disponibilidade no país. [3] |
| `That code wasn't accepted` | Refaça o login e cole o novo código. [3] |

O `PATH` é a lista de pastas onde o terminal procura programas. Se a instalação nativa terminou, mas o comando continua sem funcionar, procure o aviso `Setup notes:` na saída do instalador. Ele indica a pasta que falta e mostra como corrigir o problema. [3]

No Windows, confira se o executável está instalado com este comando no PowerShell. [3]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
```

Se aparecer `True`, verifique se `%USERPROFILE%\.local\bin` está no `PATH` do usuário. No Mac e no Linux, a pasta correspondente é `~/.local/bin` na instalação nativa. [3]

Se estiver usando o terminal integrado do VS Code, feche e reabra o editor inteiro para que ele reconheça a mudança. [3]

## Como atualizar ou desinstalar

**A instalação nativa se atualiza sozinha em segundo plano.** [1]

A nova versão entra em uso na próxima sessão. Para antecipar a atualização, rode `claude update` no terminal. [1]

No Homebrew e no WinGet, a atualização é manual por padrão. [1]

- **Homebrew:** use `brew upgrade claude-code` para atualizar ou `brew uninstall --cask claude-code` para desinstalar. Se você instalou o cask `claude-code@latest`, use esse nome nos dois comandos. [1] [3]
- **WinGet:** use `winget upgrade Anthropic.ClaudeCode` para atualizar ou `winget uninstall Anthropic.ClaudeCode` para desinstalar. [1] [3]

Para remover a instalação nativa no Mac, no Linux ou no WSL, apague o atalho `~/.local/bin/claude` e a pasta `~/.local/share/claude`, que guarda as versões instaladas. No Windows, apague o executável `%USERPROFILE%\.local\bin\claude.exe` e a pasta `%USERPROFILE%\.local\share\claude`. Isso não apaga suas configurações em `~/.claude`. Remover essa pasta também apaga as configurações, as ferramentas permitidas, os servidores MCP e o histórico de sessões. [3] [5]

## Perguntas frequentes

### Preciso instalar o Node.js para usar o Claude Code?

Não. O instalador nativo dispensa o Node.js. Só a instalação via npm exige o Node.js 18 ou posterior. [1]

### O Claude Code funciona no Windows sem Git Bash e sem WSL?

Sim. Sem o Git for Windows, o Claude Code usa o PowerShell para executar comandos. Instale o Git for Windows se precisar da ferramenta Bash. O WSL é opcional. [1]

### Por que o Claude Code funciona no VS Code, mas não no terminal?

A extensão usa uma cópia interna do Claude Code e não adiciona o comando `claude` ao PATH. Para chamar o programa pelo terminal, faça também a instalação independente. [3]

### Preciso de uma chave de API se já assino o Claude Pro?

Não. Entre pelo navegador com a conta da assinatura. Se o terminal detectar a variável `ANTHROPIC_API_KEY` e perguntar se deve usar a chave, recuse para continuar com a assinatura. Se você aprovar a chave, ela passa a ter prioridade sobre o login do plano. Para mudar essa escolha depois, use a opção "Use custom API key" em `/config`. No modo não interativo (`claude -p`), a chave sempre é usada quando está definida. [4]

## Fontes

1. [Anthropic: instalação do Claude Code, download do aplicativo e requisitos do sistema](https://code.claude.com/docs/pt/setup), acesso em 29 de dezembro de 2026
2. [Anthropic: guia de início rápido e primeiros comandos do Claude Code (em inglês)](https://code.claude.com/docs/en/quickstart), acesso em 29 de dezembro de 2026
3. [Anthropic: soluções para erros de instalação e login no Claude Code (em inglês)](https://code.claude.com/docs/en/troubleshoot-install), acesso em 29 de dezembro de 2026
4. [Anthropic: login, contas e autenticação do Claude Code (em inglês)](https://code.claude.com/docs/en/authentication), acesso em 29 de dezembro de 2026
5. [Anthropic: configuração avançada e gerenciamento de versões do Claude Code (em inglês)](https://code.claude.com/docs/en/setup), acesso em 29 de dezembro de 2026

Os preços são lidos automaticamente todos os dias nas páginas citadas em Fontes. Se um deles muda lá, muda aqui também. Os preços do Claude em reais vêm de um site independente, não da Anthropic, e podem demorar mais para mudar. O texto foi escrito por uma IA, e outras duas revisaram o português e os fatos. Encontrou um erro? Escreva para hello@dusk.bot
