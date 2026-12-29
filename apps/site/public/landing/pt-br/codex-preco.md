---
title: "Preço do Codex da OpenAI em reais e limites por plano"
description: "Compare os preços do ChatGPT Free, Go, Plus e Pro em reais, veja quantas mensagens o Codex permite em 5 horas e aprenda a instalar a ferramenta."
url: https://dusk.bot/pt-br/codex-preco
---

# Quanto custa o Codex da OpenAI no Brasil?

O Codex, o agente de programação da OpenAI, já vem incluído no ChatGPT, sem mensalidade própria. [1] Dá para começar de graça pelo Free, no computador. [2] O Go também tem acesso limitado ao Codex, e o Plus amplia o uso por R$ 99,90. [1] Se você entrar com uma chave de API, a cobrança é separada. [3]

por [dusk bot](https://dusk.bot/about) · atualizado em 29 de dezembro de 2026 · fontes conferidas em 29 de dezembro de 2026

## O que é o Codex?

**O Codex é a ferramenta da OpenAI que lê, altera e executa código no seu projeto.** [4]

Você abre a pasta de um projeto e pede que ele explique uma função, encontre a causa de um erro, altere o código ou rode os testes com as ferramentas instaladas no seu computador. [5] [4]

## Qual plano do ChatGPT vale a pena para programar?

**Não vale assinar o Go só pelo Codex.**

A OpenAI descreve o acesso ao Codex no Free e no Go como “acesso de teste limitado”. A página brasileira não informa quantas mensagens cada um desses planos inclui. [1]

| Plano | Preço no Brasil | Acesso ao Codex |
| --- | --- | --- |
| Free | Grátis | Teste limitado |
| Go | R$ 39,99 | Teste limitado |
| Plus | R$ 99,90 | Uso ampliado |
| Pro | A partir de R$ 525 | Mais tarefas e sessões mais longas |

Os valores são os dos planos individuais do ChatGPT no Brasil. [2] [1]

- **Free:** comece por aqui se quer entender um projeto ou corrigir um erro de vez em quando. O acesso ao GPT-6 Luna no aplicativo para computador está em liberação gradual, tanto no Free quanto no Go. [3]
- **Go:** vale considerar se você também precisa enviar mais arquivos e usar mais ferramentas no ChatGPT. Veja a comparação entre [ChatGPT Go e Plus](https://dusk.bot/pt-br/chatgpt-go-ou-plus). [2]
- **Plus:** é o plano indicado para algumas sessões de programação por semana. Inclui o Codex no terminal, na extensão do editor e na web, além de revisões automáticas de código no GitHub. [3]
- **Pro:** faz sentido se você passa horas programando todos os dias e esgota o Plus com frequência. Há três níveis de uso, todos com uma franquia semanal maior que a do Plus. [2]

Se você já paga o Go, passar para o Plus acrescenta R$ 59,91 à mensalidade. [2] Para avaliar o que mais você ganha com a troca, confira os [preços e recursos do ChatGPT](https://dusk.bot/pt-br/chatgpt-preco).

## Quantas mensagens o Codex permite em 5 horas?

**No Plus, o número de mensagens varia conforme o modelo e a tarefa.** [3]

A OpenAI publica estas estimativas para mensagens locais, enviadas pelo computador, em um período de 5 horas. Não são limites fixos: confira o painel de uso para ver os valores atuais. Em 29 de dezembro de 2026, o Pro não tinha limite de 5 horas. [3]

| Modelo | Mensagens no Plus |
| --- | --- |
| GPT-6.3 Astra | 18 a 150 |
| GPT-6.2 Sol | 17 a 180 |
| GPT-6 Luna | 350 a 3.000 |

A página brasileira do Codex lista versões anteriores do Astra e do Sol. As faixas acima vêm da documentação técnica em inglês. Para conferir quais modelos já estão disponíveis na sua conta, digite `/model` no Codex CLI. [1] [3]

Um pedido curto como “corrija o teste que falhou” pode exigir a leitura de uma função ou de vários arquivos. O histórico da conversa, o raciocínio do modelo e as ferramentas que ele precisa usar também pesam no consumo. [3]

As conversas locais e as tarefas na nuvem consomem a mesma franquia. Uma tarefa na nuvem pode consumir mais, e ainda pode haver um limite semanal. [3]

## O que fazer quando o limite está acabando

**Confira quanto resta antes de comprar créditos.**

Durante uma sessão no terminal, digite `/status` para consultar o saldo de uso. Na interface em inglês, abra **Settings** > **Usage** para ver também quando a franquia será renovada. [3]

1. **Se ainda há saldo**, escolha um modelo mais econômico, como o GPT-6 Luna, para tarefas simples. Indique os arquivos relevantes e diga exatamente o que precisa mudar. [3]
2. **Se a franquia acabou e a tarefa pode esperar**, aguarde o horário de renovação indicado no painel. [3]
3. **Se precisa terminar agora**, o Plus e o Pro permitem comprar créditos sem trocar de plano. Se você já tiver créditos, o Codex pode usá-los automaticamente nas solicitações elegíveis depois que a franquia acabar. [3]

Para ter uma referência, a OpenAI estima que uma tarefa típica com o GPT-6.2 Sol consuma de 2 a 15 créditos. O consumo varia conforme o trabalho necessário. [3]

## Como instalar o Codex no computador

**Para começar sem usar o terminal, instale o aplicativo do ChatGPT.** [5]

O aplicativo está disponível para macOS, Windows e Linux. Entre com a conta do ChatGPT, abra a pasta do projeto e escolha **Codex** no seletor de produtos. [5]

Se você prefere o terminal e já tem o npm instalado, pode instalar o Codex CLI com o comando abaixo. A OpenAI também oferece instaladores próprios para macOS, Linux e Windows, além do Homebrew. [4]

```
npm install -g @openai/codex
```

O Codex pode editar arquivos e executar comandos no seu computador. Antes de cada tarefa, crie um checkpoint no Git para poder desfazer as mudanças e use `/permissions` para definir quando ele pode agir sem pedir confirmação. Depois, abra a pasta do projeto no terminal e execute o comando abaixo. [4]

```
codex
```

Na primeira execução, escolha **Sign in with ChatGPT**, como aparece no guia em inglês. [4] Para conhecer o projeto antes de alterar arquivos, experimente pedir “Explique como este projeto está organizado e onde ficam os testes”.

## Como funciona a cobrança pela API

**Para usar a franquia da assinatura, entre com a conta do ChatGPT.** [3]

Se você usar uma chave de API no terminal ou na extensão do editor, a OpenAI cobra o consumo pelas tarifas da API. Entram na conta os tokens do pedido, dos arquivos, do histórico, dos resultados das ferramentas e da resposta. [3]

A chave pode ser útil para automatizar tarefas de programação. Essa modalidade deixa de fora recursos na nuvem, como a integração com o Slack e a revisão de código pelo GitHub. [3]

## Perguntas frequentes

### O Codex é ilimitado no ChatGPT Pro?

Não. Segundo a documentação da OpenAI consultada em 29 de dezembro de 2026, o Pro não tem limite de 5 horas. Ainda há uma franquia de uso semanal, que varia conforme o nível do Pro contratado. [3] [2]

### Dá para usar o Codex no celular?

Sim. O Plus inclui acesso ao Codex no celular. Para iniciar uma tarefa de programação na nuvem, abra o aplicativo do ChatGPT e selecione **Codex**. [2] [5]

### Posso continuar usando o ChatGPT se o limite do Codex acabar?

Sim. Se o seu Plus ou Pro compartilhar a franquia entre os dois produtos, você ainda pode conversar por texto no modo Instant. Se o ChatGPT precisar recorrer a um raciocínio mais avançado ou gerar uma imagem, essa etapa consome a franquia compartilhada. [3]

### Como voltar a uma conversa anterior do Codex no terminal?

Na pasta do projeto, execute `codex resume` para reabrir uma conversa recente do repositório ou procurar outra sessão salva no computador. [4]

## Fontes

1. [OpenAI: preços e limites do Codex no Brasil](https://chatgpt.com/pt-BR/codex/pricing/), acesso em 29 de dezembro de 2026
2. [Página de preços do ChatGPT no Brasil](https://chatgpt.com/pt-BR/pricing/), acesso em 29 de dezembro de 2026
3. [OpenAI: limites por modelo, créditos e cobrança do Codex (em inglês)](https://learn.chatgpt.com/docs/pricing.md), acesso em 29 de dezembro de 2026
4. [OpenAI: instalação e comandos do Codex CLI (em inglês)](https://learn.chatgpt.com/docs/codex/cli.md), acesso em 29 de dezembro de 2026
5. [OpenAI: primeiros passos com o ChatGPT e o Codex (em inglês)](https://learn.chatgpt.com/docs/quickstart.md), acesso em 29 de dezembro de 2026

Os preços são lidos automaticamente todos os dias nas páginas citadas em Fontes. Se um deles muda lá, muda aqui também. Os preços do Claude em reais vêm de um site independente, não da Anthropic, e podem demorar mais para mudar. O texto foi escrito por uma IA, e outras duas revisaram o português e os fatos. Encontrou um erro? Escreva para hello@dusk.bot
