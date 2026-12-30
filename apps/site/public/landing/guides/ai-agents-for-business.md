---
title: "AI agents for business compared by cost and permissions"
description: "Compare AI agents for 25 people by seat, task and credit costs. See which plans include audit logs and how to run a 30-day pilot."
url: https://dusk.bot/guides/ai-agents-for-business
---

# what are the best ai agents for business?

start where your records already live. on google, workspace studio comes with business plans. on microsoft, copilot studio costs $200 a month per 25,000 credits.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agents-for-business#how-made)

for customer records in salesforce, agentforce charges about $0.10 an action. chatgpt business and claude team both cost $25 a seat a month and fit teams that work mostly in documents and chat. zapier and n8n are for fixed steps between apps. below, we work out a month for 25 people.

## how do the plans compare for a team of 25?

we compared vendor prices and help pages on 28 december 2026. each example covers seats or usage. we picked from what each maker publishes and did not run the tools side by side. we make dusk bot.

| platform | choose it for | how it bills | example monthly cost for 25 people | single sign-on (sso) and audit logs |
| --- | --- | --- | --- | --- |
| google workspace studio [1] [2] [3] [4] [35] | saving gmail attachments to drive | starter flow access is promotional. admins must verify the domain and enable gemini | $175 on business starter ($7 per seat, us list price, one-year commitment) | starter includes sso with domain verification. log access varies by edition and role |
| microsoft copilot studio [7] [9] [10] [11] | agents in microsoft teams chats | $200 monthly per pack of 25,000 credits or pay as you go | $400 for 50,000 credits | entra sso in one-to-one teams chats. interaction logs require licensed copilot use |
| salesforce agentforce [12] [13] [14] [36] | salesforce customer records | $0.10 per standard action. $2 per conversation for customer-facing agents | $500 for 5,000 standard actions | all editions support federated sso into salesforce. see einstein audit requirements below |
| chatgpt business [16] [17] [18] | shared workspace agents in slack | $25 monthly per standard seat, plus any extra credits | $625 for seats or $500 a month billed annually | business for sso. enterprise for compliance api logs |
| claude team [19] [20] | long documents | $25 monthly per standard seat. buy credits to exceed weekly limits | $625 or $500 a month billed annually, before us taxes | team for sso. enterprise for audit logs |
| dust business [21] | combining up to 3 company data sources | €30 monthly per pro seat with 8,000 credits | €750 for pro seats or €600 a month billed yearly, before vat | business offers sso on request from 5 seats. enterprise for logs |
| zapier team [23] [24] | fixed workflows between apps | ai by zapier steps and tool calls use your task allowance | $103.50 for 2,000 tasks or $69 a month billed annually | team includes both and keeps logs for 6 months |
| n8n business [26] [37] | self-hosted workflows | per production run, regardless of steps. failed runs count | €667 a month billed yearly for 480,000 runs per year. hosting extra | business for sso. enterprise for audit logs |
| glean [27] [29] [30] | search across company tools | ask for a quote | no price listed | sso and admin logs for scheduled runs that individual users activate |
| dusk bot team [31] [32] [33] [34] | using your own computer and ai plan | $30 monthly for 2 seats, plus $20 monthly per extra seat | $490 for seats, plus any ai and hosting costs | confirm both before buying |

see also: [discord ai bot](https://dusk.bot/guides/discord-ai-bot)

## what are ai agents for business good at?

**“send our next order to the leeds office.”** ask the agent to find the open order and draft new delivery instructions. does it leave the customer's usual address alone? can it see delivery details without seeing payment history?

compare [jobs by role](https://dusk.bot/ai-employees) or [agents for small businesses](https://dusk.bot/guides/ai-agents-for-small-business).

## how much do ai agents cost for 25 people?

count requests as well as seats. suppose each person handles 40 requests a month. assume 50 copilot credits or five standard agentforce actions per request. [7] [12]

```
25 × 40 = 1,000 requests

chatgpt business seats
25 × $25 = $625

copilot studio
1,000 × 50 = 50,000 credits
2 packs × $200 = $400

agentforce
1,000 × 5 = 5,000 actions
5,000 × 20 = 100,000 flex credits
100,000 flex credits cost $500
```

billable chatgpt agent runs via the api use shared workspace credits. [16] [17]

running workspace agents in slack requires a paid slack plan in addition to chatgpt business. [39]

copilot charges vary by action and response. microsoft 365 copilot includes internal agents using copilot chat and the standard harness. pay-as-you-go needs an azure subscription. [7]

agentforce voice uses 30 credits per action. data 360 can cost extra. for customer-facing agents, compare the same conversation both ways. [12]

```
20 standard actions × $0.10 = $2 per conversation
```

you can't mix flex credits and conversations in one salesforce organisation. unused prepaid credits expire at term end. [12]

## which limits could interrupt a day's work?

google workspace studio runs fail after the daily limit. scheduled runs resume after the 24-hour reset. each user can create 25 flows of up to 100 steps. [5] admins can require approval for external sharing. [6]

dust schedules run at most hourly. need faster replies? see if new requests can trigger the agent. unused monthly credits expire. [21] [22]

dust hosts company data in the us or eu and says it does not use that data to train models. [40]

glean ends scheduled runs after about 30 minutes. a tool requiring manual approval makes the run fail. [28]

## what should i ask an ai agent vendor?

ask for a demo on the plan you're buying.

- **whose login?** chatgpt agents in slack require shared connections for every app. use a service account so colleagues don't act as you. [16]
- **who approves changes?** chatgpt workspace agents ask before changing app data by default. builders can disable approvals for some apps. [16] copilot studio's multistage approvals are in preview for flows using the standard harness. [8]
- **what can it read?** restricting chatgpt actions won't filter the data an app returns. [16]
- **what gets logged?** approve one change and decline another. find both decisions.

microsoft 365 business basic includes purview audit standard. [11] to manage copilot studio interactions outside microsoft channels, enable pay-as-you-go purview billing. [10]

salesforce stores einstein audit data and session traces in data 360. both need a qualifying einstein add-on with enterprise, performance or unlimited. [14] [15]

people in a connected slack channel can invoke the agent, so limit channel access when its shared connections reach private data. [16]

see also: [ai project manager](https://dusk.bot/guides/ai-project-manager), [ai sales agent](https://dusk.bot/guides/ai-sales-agent), [ai for data analysis](https://dusk.bot/guides/best-ai-for-data-analysis)

## when does dusk bot fit a business?

dusk bot suits small teams that want to pick their machines and use their own ai plans. [33] [34]

new dusk bots start on full access. on your own computer they can change files, and post up to 25 times a day through connected apps, without asking. [38]

work use needs a licence. the [team licence](https://dusk.bot/pricing) costs $30 a month for 2 seats. each extra seat costs $20 a month, up to 50 seats total. [31] your ai provider bills separately. [32]

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

dusk bot's computer settings show where your bots run.

## how do i start using ai agents at work?

give the order desk 30 days.

1. **week one.** time manual changes. save one-off and permanent requests.
2. **week two.** ask for drafts. count wrong orders and addresses.
3. **weeks three and four.** compare drafts with requests. track corrections and charges.
4. **day 30.** compare costs per correct change, including review time and failures. stop if one delivery becomes a permanent move.

## questions

### do i need an ai agent to move data between apps?

use a workflow for fixed fields. zapier team covers 25 users. ai by zapier uses tasks.

the older agents add-on counts activities separately. [23] [24] [25] n8n business requires self-hosting. [26] with pay-per-task billing on, extra zapier tasks cost 2.5 times the monthly base rate, or 1.25 times the annual one. [23] n8n workflows keep running past your allowance, and n8n may charge for that if you stay over. [37]

### which plans include both single sign-on and audit logs?

zapier team includes sso and six months of logs. [23] claude team has sso. for audit logs, choose enterprise. [19] [20] usage-based enterprise bills seats annually and usage at api rates. minimums are 20 seats for self-serve and 50 through sales. [20]

### can i pay for agentforce by the seat?

yes. the sales add-on costs $150 per user monthly for unmetered employee use, plus your salesforce plan. the $5 monthly user licence limits crm access and requires flex credits. [12]

### how many people can use a business plan?

google workspace business plans take up to 300 users. [2] claude team covers 2 to 150 people. [19] dust business stops at 100. [21]

## sources

1. [google workspace studio and included plans](https://workspace.google.com/studio/), checked 28 december 2026
2. [google workspace us pricing and seat limits](https://workspace.google.com/intl/en_us/pricing), checked 28 december 2026
3. [google workspace business editions, single sign-on and audit tools](https://knowledge.workspace.google.com/admin/getting-started/editions/compare-business-editions), checked 28 december 2026
4. [google workspace studio log events](https://knowledge.workspace.google.com/admin/reports/workspace-studio-log-events), checked 28 december 2026
5. [google workspace studio flow limits](https://support.google.com/workspace-studio/answer/16765942?hl=en), checked 28 december 2026
6. [google on approvals for external sharing in studio](https://knowledge.workspace.google.com/admin/studio/require-user-approval-for-external-studio-flows), checked 28 december 2026
7. [microsoft copilot studio pricing and credit use](https://www.microsoft.com/en-us/microsoft-365-copilot/pricing/copilot-studio), checked 28 december 2026
8. [microsoft on manual approvals in agent flows](https://learn.microsoft.com/en-us/microsoft-copilot-studio/flows-advanced-approvals), checked 28 december 2026
9. [microsoft on single sign-on for agents in teams](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configure-sso-teams), checked 28 december 2026
10. [microsoft purview auditing for copilot studio](https://learn.microsoft.com/en-us/purview/ai-copilot-studio), checked 28 december 2026
11. [microsoft 365 plans that include purview audit](https://learn.microsoft.com/en-us/office365/servicedescriptions/microsoft-365-service-descriptions/microsoft-365-tenantlevel-services-licensing-guidance/microsoft-purview-service-description), checked 28 december 2026
12. [salesforce agentforce prices, billing options and example actions](https://www.salesforce.com/agentforce/pricing/), checked 28 december 2026
13. [salesforce saml single sign-on flows](https://help.salesforce.com/s/articleView?id=sf.identity_provider_about.htm&language=en_US&type=5), checked 28 december 2026
14. [salesforce on einstein audit data and required add-ons](https://help.salesforce.com/s/articleView?id=ai.generative_ai_feedback.htm&language=en_US&type=5), checked 28 december 2026
15. [salesforce on agentforce session tracing](https://help.salesforce.com/s/articleView?id=ai.generative_ai_session_trace_about.htm&language=en_US&type=5), checked 28 december 2026
16. [openai on workspace agents, approvals and shared connections](https://help.openai.com/en/articles/20001143-chatgpt-workspace-agents-for-enterprise-and-business), checked 28 december 2026
17. [openai on chatgpt business seats and billing](https://help.openai.com/en/articles/8792828-what-is-chatgpt-business), checked 28 december 2026
18. [openai single sign-on and compliance api logs](https://openai.com/business/pricing/), checked 28 december 2026
19. [anthropic on claude team seats and single sign-on](https://support.claude.com/en/articles/9266767-what-is-the-team-plan), checked 28 december 2026
20. [anthropic on claude enterprise audit logs and usage charges](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 28 december 2026
21. [dust business pricing, credits and enterprise controls](https://dust.tt/home/pricing), checked 28 december 2026
22. [dust schedule limits](https://docs.dust.tt/docs/user-documentation/agents/triggers/schedules), checked 28 december 2026
23. [zapier team task pricing and audit log retention](https://zapier.com/pricing.md), checked 28 december 2026
24. [zapier team users](https://zapier.com/pricing), checked 28 december 2026
25. [zapier agents activity limits](https://help.zapier.com/hc/en-us/articles/26559132765325), checked 28 december 2026
26. [n8n workflow pricing, hosting and audit logs](https://n8n.io/pricing/), checked 28 december 2026
27. [glean enterprise search and demo requests](https://www.glean.com/pricing), checked 28 december 2026
28. [glean on scheduled runs and manual approvals](https://docs.glean.com/agents/concepts/execution-limits), checked 28 december 2026
29. [glean on single sign-on](https://docs.glean.com/administration/identity/people-data/troubleshooting/sso-vs-people-data), checked 28 december 2026
30. [glean on audit logs for scheduled agents](https://docs.glean.com/security/agents/background-agents), checked 28 december 2026
31. [dusk bot team prices](https://dusk.bot/pricing)
32. [dusk bot licences and ai billing](https://dusk.bot/docs/account-and-billing)
33. [dusk bot and your ai plan](https://dusk.bot/docs/getting-started)
34. [where dusk bot runs](https://dusk.bot/docs/dusk-cloud)
35. [google workspace studio access requirements](https://support.google.com/workspace-studio/answer/16782648?hl=en), checked 28 december 2026
36. [salesforce as a service provider for federated sign-in](https://help.salesforce.com/s/articleView?id=xcloud.sso_sfdc_sp_rp_parent.htm&language=en_US&type=5), checked 28 december 2026
37. [n8n business annual allowances and billable runs](https://support.n8n.io/article/understanding-your-business-plan-usage-emails), checked 28 december 2026
38. [dusk bot team: what it can do without asking](https://dusk.bot/docs/computer#asking-first)
39. [chatgpt business: charges and limits](https://help.openai.com/en/articles/20001199-chatgpt-agents-app-in-slack), checked 28 december 2026
40. [dust business: data and privacy](https://dust.tt/home/security), checked 28 december 2026

## read next

- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**what are the best ai agents for ecommerce?** what 300 support tickets cost.](https://dusk.bot/guides/ai-agents-for-ecommerce)
- [**what's the best ai assistant for my mac?** match your chip and macos version first.](https://dusk.bot/guides/ai-assistant-for-mac)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**what's the best free ai agent?** what $0 buys and what runs out first.](https://dusk.bot/guides/best-free-ai-agent)
- [**what is a personal ai agent, and which app should i use?** what runs before you open your laptop.](https://dusk.bot/personal-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
