---
title: "No-code AI agent builders for 20 requests a day"
description: "Compare nine options for website chat, inbox drafts and work across apps. See what 20 requests a day cost and which free plans let you publish."
url: https://dusk.bot/guides/no-code-ai-agent-builder
---

# which no-code ai agent builder fits your job?

start with make for a no-code ai agent that turns requests into google sheets rows, or lindy for inbox drafts. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/no-code-ai-agent-builder#how-made)

choose botpress for website chat or microsoft copilot studio for a helper in teams. [3] [4] at one run per request, n8n starter covers 20 requests a workday. [11] on make free, polling alone can exhaust your credits. [35]

## what can i build for free, and what costs extra?

we chose one example per job using the makers' prices, limits, licence terms and features as of 29 december 2026. nobody here ran them side by side. pickaxe ranks itself first for agencies. [5] we're makers too.

selling access through pickaxe portals falls outside these jobs. [5] we skipped voiceflow because botpress covers website chat here. [32] n8n represents multi-step workflows, so we left out activepieces and stack ai. [36] [37] dify and google workspace studio cover workflows too. [38] [39] openai retired agent builder. [40]

if your form often sits idle, activepieces charges nothing for empty polls and 1 credit per workflow run plus ai usage. [36] [45]

| what you want to build | builder | free allowance | first paid option | what counts and the catch |
| --- | --- | --- | --- | --- |
| a form that fills a spreadsheet [1] [7] [9] [35] | make | 1,000 credits a month [46] | core, $11 a month for 10,000 credits, billed yearly [47] | each ordinary step costs a credit, even an empty poll. make's ai adds token charges |
| an inbox helper that drafts replies [2] | lindy | $50 in credits for 7 days if eligible [2] | team, from $49.99 a month per active user for 5,000 credits [2] | the work determines the credits. everyone draws from the same pool |
| chat on your website [3] [10] | botpress | 100 conversations, no top-ups [10] | plus, $150 a month billed yearly [10] | a chat counts at two messages from the visitor. paid plans add packs automatically [48] |
| a helper inside microsoft teams [4] [20] [21] | microsoft copilot studio | trial, build and test only. [4] select microsoft 365 plans include teams publishing | $0.01 per credit through azure [21] | the included teams plan has no power platform connectors. [4] answers and actions have different rates |
| a workflow with many steps per request [11] [12] [33] | n8n | cloud, 1,000 runs over 14 days [11] [49] | starter, €20 a month billed yearly [11] | one execution covers the workflow. ai uses gateway credits or your own key. community edition needs your own server |
| an agent that chooses which app to use [13] [14] | ai by zapier, the successor to zapier agents | standard preview only [14] | professional, from $19.99 a month billed yearly [50] | the ai step and each tool call use tasks at the chosen model's rate |
| a lead list from emails and forms [17] [30] | gumloop | 14-day pro trial for eligible newcomers. [17] payment method required [17] | pro, $37 a month for 20,000 credits [17] | credits pay for model use, tools and active time. a fee goes on top |
| a sales agent with reusable tools [18] [19] [31] | relevance ai | free plan retired [51] | docs list pro at $19 a month billed yearly. confirm availability with sales [52] | one tool run uses an action, even if it fails. vendor credits cover model and tool costs |
| an internal app for reviewing requests [22] [23] | remy, from mindstudio | 30-day trial [22] | $99 a month [22] or $79 a month billed yearly [23] | hosting included. remy estimates an extra $100 to $500 in tokens to build and launch an app [23] |

see also: [build an ai agent](https://dusk.bot/guides/how-to-build-an-ai-agent), [ai agent platforms](https://dusk.bot/guides/ai-agent-platforms), [zapier](https://dusk.bot/mcp/zapier)

## when can i skip the agent builder?

**skip it if a scheduled reminder or briefing finishes the job.** in chatgpt, open **scheduled**, choose **new task** and describe what you want and when. you can also ask in a chat. [24]

for example, ask for a reminder every weekday morning to follow up on unanswered quotes. [chatgpt scheduled tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks) covers the timing options.

skip dusk bot, an app for texting ai teammates (we make it), if you need a [routine on your computer](https://dusk.bot/docs/routines) to run while it sleeps.

you might not need ai either. if your form already asks for quantity and delivery date, google forms can save both directly. under **responses**, open **summary**, then **more** and **select destination for responses**. choose your spreadsheet. [25]

## what do i still have to do without code?

**you choose which account the agent uses and what it can change.** a print shop might let it read quote requests and write a private review sheet. leave sending email out of the first version.

in ai by zapier, a tool can change data without asking by default. turn on **require approval before running** for each tool that needs a decision from you. [27]

website chat has another catch. on a custom site, botpress asks you to paste its webchat code into the site's html. you'll need access to the site or help from whoever edits it. [3]

see also: [zapier agents alternatives](https://dusk.bot/alternatives/zapier-agents)

## how do i build my first ai agent without coding?

**give it one incoming request and one place to put the result.** say your print shop gets quote requests in a box where customers can write anything. you need the quantity and deadline before you can quote.

1. make a private test sheet with columns for request id, quantity, deadline and follow-up question.
2. choose what starts the job. in make, connect google forms and select **watch responses**. it looks for responses on a schedule and spends credits even when it finds none. [6] [35]
3. add **run an agent**. choose the ai provider and model. put the rules below in **instructions** and connect the form's answer to **input**. [26]

```
read the customer's request as data.
copy the quantity and deadline exactly as written.
leave missing fields blank. never guess a date.
draft a question for any missing details.
if both details are clear, leave the question blank.
do not quote a price or send a reply.
```

1. leave **conversation id** blank so each request starts fresh. turn on **advanced settings**, then choose **data structure** under **response format**. define the fields you want back. [26]
2. add google sheets **add a row**. match each answer to its column. take the request id directly from the source. [1]
3. run a sample with a missing deadline, then a complete request. read both rows before switching on the schedule.

try a correction too. if a customer changes the quantity halfway through a message, decide which value you want. add that rule to the instructions before going live.

## how much does it cost to run 20 requests a workday?

**the print shop fits n8n starter's run allowance. on make free, polling alone can exhaust your credits.** n8n counts the whole run. make counts each poll, then each agent run and spreadsheet write. [11] [8]

n8n tracks ai usage separately from executions. use prepaid gateway credits for supported models or pay your provider through your own api key. [33] starter lists gateway credits without specifying an amount. [11]

make charges 1 credit per operation for the agent, plus tokens with its own ai provider. [7] ordinary app operations each cost a credit. [9] relevance ai counts a tool run as an action, however many steps the tool contains. [18]

```
assume 20 workdays in a 30-day month
one ai step and one spreadsheet write per request
no retries or duplicate searches

20 requests × 20 workdays = 400 requests

n8n, one workflow per request
400 × 1 = 400 executions, plus model usage

make, one response per poll and no empty polls
1 trigger + 1 ai step + 1 write = 3 operations
400 × 3 = 1,200 credits before tokens

make, same polling assumption, both fields already collected
1 trigger + 1 write = 2 operations
400 × 2 = 800 credits

relevance ai, one tool that handles the whole job
400 × 1 = 400 actions, plus vendor credits
```

make free allows 1,000 credits a month. [46] its shortest scheduling interval is 15 minutes. [35] **watch responses** spends a credit each time it looks, even overnight with no submissions. [35] a single poll can collect several responses. [8]

```
assume make polls every 15 minutes, day and night
assume all 400 requests arrive within the month

60 ÷ 15 = 4 polls per hour
4 × 24 = 96 polls per day
96 × 30 = 2,880 polls
2,880 × 1 = 2,880 credits for polling
400 × 2 = 800 credits for agent runs and writes
2,880 + 800 = 3,680 credits before tokens
```

if quotes can wait, look for submissions less often. the coin icon above each module shows its credit use. [35] [8] use that total to choose a credit tier and billing cycle. [34]

n8n starter includes 2,500 workflow runs a month, any number of steps. [11] relevance ai lists 30,000 actions a year on annual pro. [52] confirm that offer before budgeting for it. its public pricing page directs buyers to sales. [19]

## does zapier charge for the trigger?

**zapier agents counts the trigger. a zap doesn't.** zapier is moving agents into ai by zapier, where you pay in tasks. [15] [13]

before migration, agents free includes 400 activities a month. tests count too. [15] after migration, the free zapier plan lets you preview the ai step but won't let you publish it. [14]

on a paid plan, standard uses 1 task and can't call tools. [14] premium, the default for new paid ai steps, uses 5 tasks for the step and again for each successful tool call. [14]

```
assume 400 requests with all the text in the trigger
save one row per request, no searches or retries

zapier agents before migration
1 trigger + 1 action = 2 activities
400 × 2 = 800 activities
800 ÷ 400 included = twice the free allowance

ai by zapier, premium with a tool that saves the row
5 tasks for the step + 5 for the tool = 10 tasks
400 × 10 = 4,000 tasks

ai by zapier, standard with a separate sheets step
1 task for the step + 1 for the write = 2 tasks
400 × 2 = 800 tasks
```

if every request goes to the same sheet, put the write in a separate action. [13] [16] even that version exceeds the starting professional allowance of 750 tasks a month. [50] see [zapier pricing](https://dusk.bot/ai-plans/zapier) before choosing a task allowance.

## how many credits does a draft reply use?

**lindy gives a range. gumloop lets you price the parts of a run.** lindy puts drafting replies among everyday requests costing 2 to 250 credits. [2] that range is too wide to predict your bill from the number of emails alone.

here's the budget per request for a single active lindy user on the starting team plan. other work draws on the same credits. [2]

```
assume the entire monthly allowance goes to drafts
5,000 credits ÷ 400 requests = 12.5 credits per request
```

for gumloop, use the price of the model work from a sample run. google sheets costs 1 credit per successful connector call. [17] standard pro adds 5 credits per active minute and an orchestration fee of 8%. [17]

```
assume a draft saved to a sheet in one call
assume one active minute and 6 model credits
use standard pricing without your own model key

6 model + 5 compute + 1 write = 12 credits
12 × 8% = 0.96 credit
round the fee up to 1 credit
12 + 1 = 13 credits per request
400 × 13 = 5,200 credits
20,000 included − 5,200 used = 14,800 credits left on pro
```

that fits within standard pro's allowance. [17] those are example inputs. in gumloop, open a task's title and select **credits**. replace the model and processing figures with yours. [17]

## what would the same job cost in microsoft teams?

**first ask who already has a microsoft 365 copilot licence.** microsoft includes eligible employee interactions when the agent uses that person's signed-in identity. an unattended workflow can still incur charges. [20]

for a metered staff chat, assume someone pastes the request. the agent returns a draft and saves a row through the google sheets connector. [29] a generative answer uses 2 copilot credits and an agent action uses 5 copilot credits. [20]

```
assume 400 metered requests on pay as you go
one answer and one agent action per request
no extra searches, flows or reasoning charges

2 + 5 = 7 copilot credits per request
400 × 7 = 2,800 copilot credits
monthly usage at the azure rate
2,800 × $0.01 = $28
```

azure bills for the credits you consume. [21] a trial lets you use the test chat. select microsoft 365 subscriptions include copilot studio for teams, which can publish to teams. [4] that plan lacks the direct power platform connector the spreadsheet step uses here. [4] [29]

## what if the requests come through website chat?

**budget for conversations that go beyond the first message.** botpress counts separate anonymous sessions separately. a conversation that crosses a billing month can count in both months. [10]

plus includes 250 conversations a month. [10] botpress automatically adds a pack at 95% of your allowance, at $65 per 100 conversations on plus. [10]

```
assume each request starts a separate web chat
assume each visitor sends at least two messages
all chats finish in the same billing month
assume no extra ai spend or existing packs

20 chats × 20 workdays = 400 conversations
400 − 250 included = 150 extra conversations
150 ÷ 100 = 1.5 packs
round up to 2 packs
2 × $65 = $130 in extra packs
monthly equivalent with annual plus billing
$150 + $130 = $280
```

paid conversation packs stay on the bill until you remove them. unused conversations expire each month. botpress also has a separate automatic top-up for ai spend. [10]

## questions

### can i use a free ai agent builder at work?

yes. n8n says you can use its self-hosted community edition for internal workflows your organisation builds and edits. you still provide the server. if customers can change the workflows themselves, ask n8n about a commercial licence. [12] compare [n8n cloud and self-hosting costs](https://dusk.bot/ai-plans/n8n) before deciding who will maintain it.

### how do i stop an agent from adding the same request twice?

in make, use google sheets **search rows** to match the original request id. [28] add an **array aggregator** with **search rows** as its source. leave **stop processing after an empty aggregation** off or new requests stop here. [41] filter **add a row** to run only when the array length is zero. [42] [43]

overlapping runs could both find no match. turn on **process data in order**. incomplete runs then block later ones until you resolve them. [44] replay the same request id. you should see one row.

### what happened to mindstudio?

as of 29 december 2026, mindstudio directs new visitors to remy and still lists legacy mindstudio plans. [22] remy builds and hosts applications. consider it if staff need their own review screen and sign-in. a spreadsheet is enough if they only need to read drafts. [23]

### do i need my own ai api key?

not for make. make offers its ai provider on every plan. on a paid plan, you can connect your own provider instead. make then charges for the operations and your provider bills you directly for the tokens. [9]

## sources

1. [make ai agents and google sheets, including add a row](https://www.make.com/integrations/ai-agent/google-sheets), checked 29 december 2026
2. [lindy inbox drafts, team billing and example credit ranges](https://www.lindy.ai/pricing), checked 29 december 2026
3. [botpress instructions for putting webchat on a website](https://docs.botpress.com/webchat/get-started/quick-start/), checked 29 december 2026
4. [microsoft on copilot studio trials and publishing to teams](https://learn.microsoft.com/en-us/microsoft-copilot-studio/requirements-licensing-subscriptions), checked 29 december 2026
5. [pickaxe's ranking of no-code builders for agencies](https://pickaxe.co/post/best-no-code-ai-agent-builders), checked 29 december 2026
6. [make on watching new google forms responses](https://www.make.com/integrations/ai-agent/google-forms), checked 29 december 2026
7. [make on agent operations and token charges](https://help.make.com/credit-usage-for-ai-agents), checked 29 december 2026
8. [make on how triggers count and where to see operations](https://help.make.com/operations), checked 29 december 2026
9. [make on ordinary app credits and using your own ai provider](https://help.make.com/credits), checked 29 december 2026
10. [botpress conversation pricing, automatic packs and ai spending](https://botpress.com/pricing), checked 29 december 2026
11. [n8n cloud plans, trial limits and whole workflow executions](https://n8n.io/pricing/), checked 29 december 2026
12. [n8n on community edition and who can edit workflows](https://support.n8n.io/article/can-i-use-your-license-for-my-use-case), checked 29 december 2026
13. [zapier on moving agents into zaps and separating tool actions](https://help.zapier.com/hc/en-us/articles/47402591569805-Migrating-from-Agents-to-AI-by-Zapier), checked 29 december 2026
14. [ai by zapier model rates, tool charges and publishing restrictions](https://help.zapier.com/hc/en-us/articles/46425475442829-AI-by-Zapier-model-tier-pricing), checked 29 december 2026
15. [zapier agents activities before migration](https://help.zapier.com/hc/en-us/articles/26559132765325-How-is-Zapier-Agents-usage-measured), checked 29 december 2026
16. [zapier on tasks for successful actions and triggers](https://help.zapier.com/hc/en-us/articles/8496196837261-How-is-task-usage-measured-in-Zapier), checked 29 december 2026
17. [gumloop credit rates, pro eligibility and the cost breakdown for a task](https://docs.gumloop.com/core-concepts/credits), checked 29 december 2026
18. [relevance ai on tool runs, failed actions and vendor credits](https://relevanceai.com/docs/admin/subscriptions/plans), checked 29 december 2026
19. [relevance ai public enterprise pricing and sales contact](https://relevanceai.com/pricing), checked 29 december 2026
20. [microsoft copilot credit rates and employee licence exceptions](https://learn.microsoft.com/en-us/microsoft-copilot-studio/requirements-messages-management), checked 29 december 2026
21. [microsoft azure pay-as-you-go price per copilot credit](https://learn.microsoft.com/en-us/power-platform/admin/pay-as-you-go-meters), checked 29 december 2026
22. [mindstudio on remy and the legacy plans](https://www.mindstudio.ai/pricing), checked 29 december 2026
23. [remy on application hosting, sign-in and separately billed ai tokens](https://goremy.ai/pricing), checked 29 december 2026
24. [openai on creating scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 29 december 2026
25. [google on saving form responses directly to a spreadsheet](https://support.google.com/docs/answer/2917686?hl=en), checked 29 december 2026
26. [make on agent instructions, inputs, conversation ids and structured responses](https://help.make.com/create-your-first-ai-agent), checked 29 december 2026
27. [zapier on the default for tool approvals and how to change it](https://help.zapier.com/hc/en-us/articles/45863491098893-Add-tools-to-your-AI-by-Zapier-step), checked 29 december 2026
28. [make academy on filtering google sheets search rows by column and returning matching rows](https://academy-content.make.com/courses/make-basics-modules/02-search-modules/), checked 29 december 2026
29. [microsoft google sheets connector and insert row action](https://learn.microsoft.com/en-us/connectors/googlesheet/), checked 29 december 2026
30. [gumloop on collecting leads from forms and email in google sheets](https://www.gumloop.com/connectors/gsheets-mcp), checked 29 december 2026
31. [relevance ai on making reusable tools without coding](https://relevanceai.com/docs/get-started/core-concepts/tools), checked 29 december 2026
32. [voiceflow on its website chat widget](https://www.voiceflow.com/ai-info), checked 29 december 2026
33. [n8n on prepaid gateway credits and using your own ai provider key](https://support.n8n.io/article/can-i-use-my-own-ai-api-key-on-n-8-n-cloud), checked 29 december 2026
34. [make on choosing a credit tier and monthly or annual billing](https://help.make.com/change-your-subscription), checked 29 december 2026
35. [make academy on scheduling limits and the cost of polling empty google forms](https://academy-content.make.com/courses/make-foundation-operations-credits/05-using-credits-effectively-in-scenarios/), checked 29 december 2026
36. [activepieces on building workflows across apps](https://www.activepieces.com/product/workflow-builder), checked 29 december 2026
37. [stack ai on its visual workflows](https://www.stackai.com/), checked 29 december 2026
38. [dify on workflow studio](https://dify.ai/), checked 29 december 2026
39. [google on building multi-step flows in workspace studio](https://support.google.com/a/users/answer/16430397?hl=en), checked 29 december 2026
40. [openai on the retirement of agent builder](https://developers.openai.com/api/docs/guides/agent-builder), checked 29 december 2026
41. [make on array aggregators and continuing when a search finds nothing](https://help.make.com/aggregator), checked 29 december 2026
42. [make on filtering which results reach the next module](https://help.make.com/filtering), checked 29 december 2026
43. [make on counting items in an array with length](https://help.make.com/array-functions), checked 29 december 2026
44. [make on processing runs in order and what happens to incomplete runs](https://help.make.com/scenario-settings), checked 29 december 2026
45. [activepieces on whole workflow runs and separate ai costs](https://www.activepieces.com/pricing), checked 29 december 2026
46. [make free monthly credit allowance](https://help.make.com/cancel-your-subscription), checked 29 december 2026
47. [make core monthly price and credit allowance with annual billing](https://www.make.com/blog/best-ai-agent-platforms), checked 29 december 2026
48. [botpress definition of a conversation](https://botpress.com/blog/pricing-update-may-2026), checked 29 december 2026
49. [n8n cloud trial duration](https://support.n8n.io/article/can-i-get-n-8-n-for-free), checked 29 december 2026
50. [zapier pricing](https://zapier.com/pricing), checked 31 december 2026
51. [relevance ai free plan status](https://relevanceai.com/docs/admin/subscriptions/new-pricing), checked 29 december 2026
52. [relevance ai pro price in the plan guide](https://relevanceai.com/docs/get-started/pricing.md), checked 29 december 2026

## read next

- [**what's the best free ai agent?** what $0 buys and what runs out first.](https://dusk.bot/guides/best-free-ai-agent)
- [**what does ai agent architecture look like?** the model asks. the runtime decides.](https://dusk.bot/guides/ai-agent-architecture)
- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**what is ai agent orchestration?** split the work when you can name the limit.](https://dusk.bot/guides/ai-agent-orchestration)
- [**what are ai agent swarms, and when do they help?** split the work before you pay for a swarm.](https://dusk.bot/guides/ai-agent-swarms)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
