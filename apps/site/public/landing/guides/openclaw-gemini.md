---
title: "How to use Gemini in OpenClaw with a key, Ultra or Vertex AI"
description: "Set up Gemini in OpenClaw, pick a model for the free tier and see what a day costs. Find out when search can bill an API key even if you have Ultra."
url: https://dusk.bot/guides/openclaw-gemini
---

# how do i use gemini in openclaw?

get a gemini api key in google ai studio. [1] for carbon on a paid project, run `openclaw onboard --auth-choice gemini-api-key`. [20] [20]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-gemini#how-made)

on the free tier, run `openclaw onboard --classic` and choose helium. [6] [4] eligible google ai ultra subscribers can sign in. [2] google uses free-tier prompts to improve its products and may use ultra prompts too. [4] [2] use vertex ai for google cloud billing. [3]

## should i use an api key, google ai ultra or vertex ai?

an api key and ultra both use model names starting with `google/`. the name alone won't tell you which account pays. [2]

google uses free-tier api prompts and replies to improve its products. it excludes paid api content. [4] ultra follows google's unpaid api terms, so google may use those prompts and replies too. [21]

run these commands on the computer that runs your openclaw gateway, using the same operating system account. [5]

| connection | choose it if | setup command |
| --- | --- | --- |
| google ai studio api key [1] [19] | you want to pay by usage or run scheduled jobs without renewing a browser sign-in. the default model needs a paid project | `openclaw onboard --auth-choice gemini-api-key` |
| google ai ultra [2] | you already have an eligible ultra subscription and want chat to use its monthly allowance. the pilot ends on 9 january 2027 | `openclaw models auth login --provider google` |
| vertex ai [3] | you have a google cloud project with billing enabled and want to use its access permissions. this command is for a workstation | `gcloud auth application-default login` |

see also: [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## is the gemini api free tier enough for openclaw?

**yes for a first chat with helium. carbon needs a paid api project.** google includes helium input and output on the free tier, with lower rate limits than the paid tier. [1] [4] google uses free-tier prompts and replies to improve its products. [4] openclaw added helium in `2026.12.16`. [8]

if you haven't [installed openclaw](https://dusk.bot/guides/openclaw-tutorial) yet, review its [command permissions](https://dusk.bot/guides/is-openclaw-safe) first. by default, the agent can run shell commands on the gateway computer without asking. [22]

create a key in google ai studio at `https://aistudio.google.com/apikey` and keep it out of chat. [1] [2] setup saves api keys in plain text in a local credentials database by default. [5]

use the full wizard to choose the model yourself. [6]

```
openclaw onboard --classic
```

at **Model/Auth**, choose google's api key option. enter the key and select `google/gemini-helium` as the default model. accept the live test to see whether google answers. [6] [8]

if you rerun the shorter api key setup in the table, openclaw selects `google/gemini-4-carbon` again. [1] scheduled jobs that follow the default will use it on their next run. [23]

## how do i sign in with google ai ultra?

**use your ultra account during the pilot, which ends on 9 january 2027.** you need the bundled `google` plugin enabled and an eligible account in a supported region. [21] [2] openclaw added plan sign-in in `2026.12.1`. [9]

run the login command on the gateway computer. if you have several agents, add `--agent <id>` with the id of the agent you're connecting. [21] [7]

```
openclaw models auth login --provider google
```

1. look for **OpenClaw** on google's consent screen. stop if it says **Antigravity**. [2]
2. keep **Use your Google Account to access generative AI capabilities** checked and approve access. [2]
3. look for `Google AI Ultra plan connected (<email>)` in the terminal. [2]

signing in leaves your current model in place. since `2026.12.17` the plan recommends helium. [2] [10] if the gateway is stopped, adding `--set-default` to the login command selects `google/gemini-helium`. a running gateway refuses that flag. [21] [7]

choose **Models → Providers → Google** to see **Monthly allowance** and the reset date. all plan models and other connected eligible apps share that allowance. switching models won't reset it. [2]

## how do i connect vertex ai to openclaw?

**use application default credentials for the account that runs the gateway.** you need a running gateway, a google cloud project with billing on and permission to use vertex ai, such as `roles/aiplatform.user`. [3]

on a workstation, replace `your-project-id` in both blocks with your project id. enable the api and sign in. [3] [24]

```
gcloud services enable aiplatform.googleapis.com --project your-project-id
gcloud auth application-default login
```

regular `gcloud auth login` doesn't create these credentials. leave `GOOGLE_APPLICATION_CREDENTIALS` unset for this method or it takes priority. add these lines to `~/.openclaw/.env` on the gateway computer. [3]

```
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_CLOUD_LOCATION=global
```

in `~/.openclaw/openclaw.json` under `agents.defaults.model`, set `primary` to `"google-vertex/gemini-3.5-flash"`. [24]

a plain restart interrupts active replies. once they finish, restart the gateway service to load the settings. look for `source=gcloud adc` in the status output. [25] [3]

```
openclaw gateway restart
openclaw models list --refresh --all --provider google-vertex
openclaw models status
```

these model commands don't contact vertex ai. run `openclaw tui` and send a message to test a live request. [3] if your first chat returns `Permission denied`, verify the account's permissions and that you enabled the api in the right project. [3]

## how do i know which gemini model answered?

**send a short question, then send `/status` in the same chat.** if a backup model replied, openclaw shows both the model you chose and the one that answered. [26]

as a gateway administrator, choose **Settings → Models** in the dashboard. on the **Defaults** card, choose the primary model. changes save automatically. [11]

- **ultra or a free-tier key.** choose `google/gemini-helium` for chat. [2] [4]
- **paid api key.** choose `google/gemini-4-carbon` for harder reasoning tasks. [1] [4]
- **vertex ai.** choose `google-vertex/gemini-4-carbon` if carbon is available in your project's location. [1] [3]

for a key or ultra, run `openclaw models list --provider google` to see the catalog. the `Auth` column shows credential status. a listed model can still fail a live request. [1] [7]

run `openclaw tui` to chat through your gateway. [12] if an old conversation still uses a model you picked earlier, send `/model default -s` there to follow the [current default](https://dusk.bot/guides/openclaw-change-model) again. [27]

## what does a day on the gemini api cost?

**choose Usage → Today in the dashboard and filter by model to see your day's estimate.** the view starts at 30 calendar days. use the provider breakdown if a chat used several providers. [13]

here's a price comparison using google's standard api rates on 29 december 2026. both lines assume a day with a million uncached input tokens and a million output tokens, including thinking. the calculation leaves out web search. [4]

```
input + output = daily total
carbon       $4 + $20 = 24 usd
helium       $1.50 + $7.50 = 9 usd
```

your input includes conversation history and tool results. [18] a million cached input tokens cost $0.20 on carbon or $0.075 on helium. [4] google changes gemini 4 cache write prices on 12 january 2027. [4]

with both ultra and a key saved, openclaw prefers the plan for eligible chats. automatic fallback to api billing needs both accounts in your account order. [20] run `openclaw models status` to find your profile ids. use those ids in place of the bracketed names. never paste the key into chat. [2]

the `/model` command below switches your session to neon, which needs a paid api project. [2] [4] neon costs $3 per million uncached input tokens and $15 per million output tokens. [20]

for api billing on neon in one session, send `/model google/gemini-4-neon@<key-profile> -s` in chat. [21]

to let openclaw switch to api billing when your allowance runs out or your sign-in expires, list both profiles in this order. [21]

```
openclaw models auth order set --provider google <plan-profile> <key-profile>
```

ultra alone doesn't cover image, video or music generation, text-to-speech or memory embeddings. those need a gemini api key. [2] image generation and memory embeddings can still bill a configured key even when that order lists only ultra. [2]

see also: [openclaw cost](https://dusk.bot/ai-plans/openclaw)

## can gemini search the web while another model handles chat?

**yes. choose gemini for [web search](https://dusk.bot/guides/openclaw-web-search) and keep your chat model.** as a gateway administrator, choose **Settings → Search** or run the setup command in your terminal. [15] [28]

```
openclaw configure --section web
```

choose gemini. if you edit the settings file yourself, set `tools.web.search.provider` to `gemini`. [2] **Test search** runs a real query at normal rates. expect one answer with citations. [14] [15]

search tries the dedicated search key first, then `GEMINI_API_KEY`, then `models.providers.google.apiKey`, then your google account. [14] a configured search key takes priority even when ultra covers your chat. [29]

openclaw added plan searches in `2026.12.12` where google permits them. [16] if google refuses a plan search, use a paid api project. google lists search as unavailable on the free api tier for `gemini-3.6-flash`, openclaw's default search model with a key. [14] [4]

on the paid api tier, gemini 3 and newer models share 5,000 included searches a month, then $14 per 1,000, with a default daily cap of 1,500 per project. [4] one prompt can trigger several billable queries. [4]

## what happens to my prompts and api key?

**google can use ultra requests to improve its products, even though you pay for the subscription.** the pilot follows google's unpaid api terms. the gateway keeps your sign-in on its computer and talks directly to google. [2]

google also uses free-tier api content to improve its products. its paid api tier excludes that use. [4]

if you use an environment variable for your key, the gateway service needs access to it. put `GEMINI_API_KEY` in `~/.openclaw/.env` on the gateway computer. a key exported only in your terminal won't reach the service. [1] [3]

openclaw separately sends update checks, installation counts and update outcomes by default. these reports exclude prompts and credentials. setting `update.checkOnStart: false` stops gateway telemetry and automatic updates. [17]

## questions

### can i sign in to openclaw with gemini cli or antigravity?

google ended consumer gemini cli sign-in with google. antigravity's terms prohibit third-party access. openclaw offers neither login for new setups. [20] [1] an existing gemini cli login can keep working while valid. openclaw can't create or repair it. use an api key to keep using the local gemini cli runtime. [1]

### why did my google ai ultra sign-in stop working after a week?

google can put an end date on your sign-in. choose **Models → Providers** and look for **Sign in again by** beside your account. choose **Sign in again** to renew. google currently sets the new date seven days later. scheduled jobs after expiry can fail or try configured backup models. [2]

### why does google sign-in end on a 127.0.0.1 address that won't load?

that can happen when your browser and gateway run on different computers. copy the full address starting with `http://127.0.0.1:8787` and paste it into the waiting terminal prompt on the gateway computer. sign-in times out after 10 minutes. start the login again if the prompt has expired. [2]

### why does openclaw say my gemini model is not allowed?

a nonempty `agents.defaults.modelPolicy.allow` limits which models you can select. add the exact gemini model name to that list or choose a permitted model. an empty or missing list allows any model, so clearing it removes the restriction for other providers too. [27] [27]

## sources

1. [openclaw gemini api key setup, model defaults and older sign-ins](https://docs.openclaw.ai/providers/google), checked 29 december 2026
2. [openclaw google ai ultra pilot, sign-in, billing and privacy](https://docs.openclaw.ai/providers/google-ai-ultra-plan), checked 29 december 2026
3. [openclaw vertex ai credentials, project settings and troubleshooting](https://docs.openclaw.ai/providers/google-vertex), checked 29 december 2026
4. [google gemini developer api pricing, free tier and search charges](https://ai.google.dev/gemini-api/docs/pricing), checked 29 december 2026
5. [openclaw setup wizard and local api key storage](https://docs.openclaw.ai/start/wizard-cli-reference), checked 29 december 2026
6. [openclaw classic setup and live model tests](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
7. [openclaw model commands and login restrictions with a running gateway](https://docs.openclaw.ai/cli/models), checked 29 december 2026
8. [openclaw 2026.12.16 adds gemini helium](https://docs.openclaw.ai/releases/2026.12.16), checked 29 december 2026
9. [openclaw 2026.12.1 adds google ai ultra sign-in](https://docs.openclaw.ai/releases/2026.12.1), checked 29 december 2026
10. [openclaw 2026.12.17 changes the recommended ultra model](https://docs.openclaw.ai/releases/2026.12.17), checked 29 december 2026
11. [openclaw dashboard model settings and defaults](https://docs.openclaw.ai/concepts/model-providers/control-ui-and-keys), checked 29 december 2026
12. [openclaw terminal chat through a running gateway](https://docs.openclaw.ai/web/tui), checked 29 december 2026
13. [openclaw daily usage estimates and provider filters](https://docs.openclaw.ai/concepts/usage-tracking), checked 29 december 2026
14. [openclaw gemini search credentials and default models](https://docs.openclaw.ai/tools/gemini-search), checked 29 december 2026
15. [openclaw search settings and live search tests](https://docs.openclaw.ai/tools/web), checked 29 december 2026
16. [openclaw 2026.12.12 adds web search through ultra](https://docs.openclaw.ai/releases/2026.12.12), checked 29 december 2026
17. [openclaw gateway telemetry defaults and opt-out](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
18. [openclaw conversation history, tool results and token costs](https://docs.openclaw.ai/reference/token-use), checked 29 december 2026
19. [openclaw authentication for an always-on gateway](https://docs.openclaw.ai/gateway/authentication), checked 29 december 2026
20. [openclaw: gemini api key setup](https://docs.openclaw.ai/providers/google.md), checked 29 december 2026
21. [openclaw: google ai ultra privacy](https://docs.openclaw.ai/providers/google-ai-ultra-plan.md), checked 29 december 2026
22. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
23. [openclaw: who inherits a model change](https://docs.openclaw.ai/gateway/config-agents/models.md), checked 29 december 2026
24. [openclaw: vertex ai workstation credentials](https://docs.openclaw.ai/providers/google-vertex.md), checked 29 december 2026
25. [openclaw: gateway restart and environment variables](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 29 december 2026
26. [openclaw: model failover](https://docs.openclaw.ai/concepts/model-failover.md), checked 29 december 2026
27. [openclaw: return a chat to the default model](https://docs.openclaw.ai/concepts/models.md), checked 28 december 2026
28. [openclaw: web search](https://docs.openclaw.ai/tools/web.md), checked 28 december 2026
29. [openclaw: gemini search billing](https://docs.openclaw.ai/tools/gemini-search.md), checked 29 december 2026

## read next

- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)
- [**how do i set up openclaw on my iphone?** your phone still needs a running gateway.](https://dusk.bot/guides/openclaw-ios)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
