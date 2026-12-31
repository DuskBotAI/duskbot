---
title: "Enterprise AI agents compared by cost and permissions"
description: "Compare seven enterprise AI platforms by price, permissions and audit logs. See a worked help desk bill and a pilot plan with clear reasons to stop."
url: https://dusk.bot/guides/enterprise-ai-agent
---

# which enterprise ai agent should you choose?

for a company-wide pilot, try copilot studio with microsoft 365 or the gemini agent included in eligible google workspace plans. [5] [37]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/enterprise-ai-agent#how-made)

choose workspace agents if you use chatgpt enterprise or cowork if you use claude enterprise. [20] [22] an enterprise ai agent chooses steps and uses company tools under permissions you set. [1] ask vendors to demonstrate a denied request before buying.

## what do enterprise ai agent platforms charge and log?

we chose one option per existing supplier for office work (microsoft 365 and google workspace), tickets (salesforce and servicenow), ai chat (chatgpt and claude) and custom code (aws). we left out ibm watsonx orchestrate, glean and atlassian rovo because they'd add a supplier to that setup.

we used the makers' pages for us list prices, limits, licences and capabilities as of 29 december 2026. nobody here ran them side by side. the last column shows what you can record, including options you may need to turn on.

| platform | what you pay | where it runs | whose access it uses | what you can audit |
| --- | --- | --- | --- | --- |
| microsoft copilot studio with agent 365 [2] [3] [4] [5] [35] [36] | $0.01 per copilot credit on demand. [35] agent 365 adds $15 per user per month, paid yearly. it is an add-on that needs microsoft 365 e5, or e3 with both defender suite and purview suite. [36] [4] | microsoft cloud, through teams or a website | the person signed in or the maker's connection | purview records agent ids, interactions and resource access |
| salesforce agentforce [6] [7] [8] | $500 per 100,000 flex credits. [6] the $5 per user per month user licence requires flex credits. [6] customer-facing alternative at $2 per conversation. [6] | salesforce, alongside your cases | employee agents inherit the signed-in user's permissions | trust layer logs model calls and the controls applied |
| google gemini enterprise [9] [10] [11] [27] [37] [39] | eligible workspace plans already include the gemini agent. [37] [39] separate gemini enterprise seats with pooled usage start from $30 per seat per month. [37] | google cloud, in your chosen app location | workspace search follows the original file and group permissions | cloud logging can record user identity separately from prompts |
| servicenow itsm prime [12] [13] [14] | custom quote. l1 specialist uses 15 assists per eligible incident assignment or invocation. [14] | service operations workspace and incident records | a specialist account with roles and assignment groups | incident work notes, proposed fixes and handoffs |
| aws bedrock agentcore [15] [16] [17] | $0.1276 per vcpu-hour and $0.0169 per gb-hour on demand. [17] | aws runtime, v2 arm microvms for these rates. [17] | your code runs with an iam execution role | cloudwatch traces and logs, cloudtrail for supported api events |
| chatgpt enterprise [19] [20] [21] [38] [41] | seat quote. openai estimates 5 to 25 credits for a typical gpt-5.6 workspace agent run on credit contracts. [38] your agreement sets the dollar rate per credit. [41] | openai's cloud, through chatgpt or slack | each person's connected account or a shared account | compliance api records configurations, changes and runs |
| claude enterprise [22] [23] [24] | annual seat fee plus usage at api rates. [24] minimum 20 seats self-serve or 50 seats through sales. [24] | cowork on staff computers or in anthropic's cloud if enabled | connector permissions follow the connected account | cowork sessions via compliance api. optional tool and approval events |

see also: [ai agent platforms](https://dusk.bot/guides/ai-agent-platforms)

## which enterprise ai agent should we pilot first?

**for company-wide work, start with your office suite. for help desk work, start with your ticket system.**

in copilot studio, ask for a file that only the agent's maker can open. see whether the agent uses the maker's connection. [2] in google workspace, try the included gemini agent first. [37] if you're evaluating gemini enterprise, search a restricted google group. an employee outside that group shouldn't see its discussions. [9]

for the help desk, give the vendor a laptop repair request and a second ticket belonging to someone else.

in salesforce, ask an employee agent to find both cases. sign in as someone who can see only their own case. repeat the request through the customer portal. an unauthenticated service agent can run under a separate account with different permissions. [7]

in servicenow, ask the l1 specialist to investigate an incident it cannot fix. follow the handoff back to a person. look for the research the specialist already did, so the technician can pick up where it stopped. [14]

see also: [ai customer service agents](https://dusk.bot/guides/ai-customer-service-agent)

## how much would 1,000 help desk tickets cost?

**on agentforce, count what the agent does inside each ticket.** salesforce lists finding a contact by email, retrieving their cases and adding a case comment as separate actions. [6]

assume the following for a month of help desk work.

- staff handle 1,000 tickets, each needing those same steps once.
- each standard action uses 20 flex credits. [6]
- the company pays the published rate of $500 per 100,000 flex credits. [6]
- there are no retries, voice calls or discounts.

```
1,000 tickets × 3 actions each = 3,000 actions
3,000 actions × 20 flex credits each = 60,000 flex credits
60,000 flex credits at $500 per 100,000 flex credits
value of credits used this month
$300
```

that covers the actions alone. ask salesforce which staff need an agentforce user licence and what data 360 would cost. [6] if the agent adds a comment and a technician still resolves the case, count the technician's time too.

for staff who use employee agents, compare that bill with the agentforce service add-on. salesforce lists $150 per user per month for unmetered employee agent use by licensed staff. [6] ask for a quote covering everyone who handles those tickets.

servicenow's l1 specialist consumes assists for work it should attempt. the vendor quotes the licence price privately. [12] [14] ask how many attempted incidents your quote covers, including ones that come back to staff.

## which costs are already in our licences?

**ask the vendor to price an employee request and an unattended run separately.** the same task can have a different bill depending on who starts it.

- **microsoft.** a licensed microsoft 365 copilot user gets qualifying internal use under their own identity. an agent flow started by an autonomous event still consumes credits. [5]
- **agent 365.** microsoft 365 e7 includes it for management and security. the enterprise add-on requires microsoft 365 e5 or microsoft 365 e3 with both defender suite and purview suite. [4] office 365 e3 with ems e3 also needs both suites. microsoft 365 e3 with copilot alone doesn't qualify. [4]
- **google workspace.** eligible business starter, standard and plus plans include the gemini agent. [37] [39] existing customers must opt in as access rolls out. that initially enables it for everyone, then admins can restrict access by group. [39] for existing workspace enterprise standard and plus customers, in-app access is rolling out through gemini beta. [40]
- **gemini enterprise.** separately purchased enterprise seats share a monthly allowance. once the pool runs out, agent tasks pause unless you enable extra usage. unused allowance expires each month. [11]
- **aws.** budget separately for runtime, cloudwatch and the model you call. [17] [18] include the engineering work to maintain your [agent integrations](https://dusk.bot/guides/ai-agent-integration).
- **openai.** ask sales for your seat quote and rate card. [19] for credits beyond the shared pool, use your contract's overage rate. openai says there's no standard dollar conversion. [41] the separate dollar rate card lists gpt-5.6 sol at $5 for input, $0.50 for cached input and $30 for output per million tokens. [42]
- **anthropic.** the enterprise seat buys access. usage costs extra from the first token. [24] compare [claude team and enterprise](https://dusk.bot/ai-plans/claude-team-and-enterprise) before committing to annual seats.

## what should security ask the vendor to show?

**ask for a live demonstration with a restricted account and a copy of the resulting audit record.** use these questions in the review.

1. **whose account opens the ticket?** show the identity at the ticket system. repeat the request on a schedule while the employee is signed out.
2. **what can it change?** allow a private work note. deny a public reply, a change of owner and a ticket closure. have the vendor show where the system enforces each restriction.
3. **what gets logged?** find the caller, agent, ticket id, attempted action, approval and outcome. show who can export the record and how long it stays available.
4. **how do we switch it off?** suspend the agent, revoke its app access and inspect pending jobs. try the request again. name the person on call who can do this.
5. **where does the data go?** get separate locations for stored tickets, model processing, backups and audit logs. include the app that receives the reply.
6. **who can use our data for training?** ask about prompts, attachments, staff corrections and feedback. get the default and the opt-out procedure in writing.

google lets you record the caller without keeping the prompt. turn logging on before the pilot because earlier events won't appear later. [10] for a write that needs a manager's approval, agree on the [human review step](https://dusk.bot/glossary/human-in-the-loop) before granting access.

## where do vendors keep ticket data, and can they train on it?

**ask for the storage and training terms for the exact service you plan to enable.** a ticket can appear in the agent's history, the model request and the audit log.

- **microsoft** keeps copilot studio data in the chosen azure geography with exceptions, including external services. [25] prompt builder inputs and outputs don't train azure openai foundation models. [26]
- **salesforce** says its model providers agree to discard data after processing and exclude it from training. your retention rules still apply to salesforce records and data 360. [8]
- **google** offers regional storage, with restrictions on features and model processing. [27] google says it won't train models on your gemini enterprise data without permission. [28]
- **servicenow** says ai admin center data can cross regions. it collects inputs, outputs and edits to improve its technology, including models. customers can opt out of future collection. [29]
- **aws** keeps agentcore memory data in the primary region, although cross-region inference can move prompts within the geography. [30] amazon says bedrock content doesn't improve its base models. [31] ask separately about any outside model you connect.
- **openai** offers eligible chatgpt enterprise customers regional storage. it excludes business inputs and outputs from training by default. [32]
- **anthropic** says it stores commercial data in the us and may process it elsewhere. [33] training is off by default for commercial inputs and outputs. feedback you submit can enter training. [34]

## how do we run a pilot and know when to stop?

**start with a single queue and let staff approve every change.** laptop repair status is a useful first job. a technician can verify the answer against the repair record.

1. **measure the current queue.** record staff minutes, reopened tickets and cost per resolved ticket. agree on the spending ceiling and review date before connecting the agent.
2. **replay closed cases.** use copies with the final answers hidden. include a missing serial number, an outdated repair note and a ticket the requester cannot read.
3. **run alongside staff.** have the agent draft a reply and cite the repair record. the technician decides what goes out. count corrections, retries and escalations as work.
4. **compare the same kind of tickets.** include licence fees, usage and review time in your [cost per resolved ticket](https://dusk.bot/guides/how-much-does-an-ai-agent-cost). expand only if the cost falls without more reopens or longer waits.

**stop immediately** if the agent reveals a restricted ticket, makes an unapproved change or leaves a write you cannot trace. suspend access and return the queue to staff. resume only after the same case passes again.

use a test environment for servicenow. its l1 specialist preview can change fields, comments and work notes on the record you select. [13]

## questions

### can a shared chatgpt agent in slack use each employee's permissions?

no. openai requires shared app connections for workspace agents in slack. connecting your personal account could let colleagues act through it. use a dedicated service account with narrow permissions, or keep the agent in chatgpt with individual app sign-ins. [20]

### do we need developers to run an enterprise ai agent?

choose a product that already handles the job if your team wants to manage permissions and review work. choose agentcore when developers will own the code, its execution role and its monitoring. [15] [16] ask who will fix the connection when the ticket system changes.

### can we delete local claude cowork history from the admin console?

no. local cowork sessions keep their history on the employee's computer. enterprise admins can retrieve it through the compliance api, but anthropic doesn't provide central deletion for those local sessions. cloud sessions and files live with the employee's claude account. [22]

## sources

1. [ibm on how enterprise agents plan work and use tools](https://www.ibm.com/think/insights/enterprise-ai-agents), checked 29 december 2026
2. [microsoft on user and maker credentials in copilot studio](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configure-no-maker-authentication), checked 29 december 2026
3. [microsoft purview audit fields for copilot interactions](https://learn.microsoft.com/en-us/purview/audit-copilot), checked 29 december 2026
4. [microsoft agent 365 licensing and e7 coverage](https://www.microsoft.com/licensing/faqs/122), checked 29 december 2026
5. [microsoft copilot credit rates and employee licence exceptions](https://learn.microsoft.com/en-us/microsoft-copilot-studio/requirements-messages-management), checked 29 december 2026
6. [salesforce agentforce pricing and case management actions](https://www.salesforce.com/agentforce/pricing/), checked 29 december 2026
7. [salesforce on employee and service agent identities](https://developer.salesforce.com/blogs/2025/05/best-practices-for-building-agentforce-apex-actions), checked 29 december 2026
8. [salesforce architects on trust layer audit events, model training and data retention](https://architect.salesforce.com/docs/architect/well-architected/guide/agentic-enterprise-trust.html), checked 29 december 2026
9. [google on gemini enterprise identity and workspace access controls](https://docs.cloud.google.com/gemini/enterprise/docs/configure-identity-provider), checked 29 december 2026
10. [google on gemini enterprise usage logs and identity logging](https://docs.cloud.google.com/gemini/enterprise/docs/set-up-usage-audit-logs), checked 29 december 2026
11. [google enterprise pooled quotas and overage billing](https://docs.cloud.google.com/gemini-enterprise/client/enterprise/quotas-and-overages), checked 29 december 2026
12. [servicenow itsm packages and custom quotes](https://www.servicenow.com/products/itsm/pricing.html), checked 29 december 2026
13. [servicenow implementation guide for specialist roles, work notes and test records](https://www.servicenow.com/community/itsm-articles/l1-it-service-desk-ai-specialist-implementor-s-playbook/ta-p/3612829), checked 29 december 2026
14. [servicenow l1 specialist licensing, incident routing and assist usage](https://www.servicenow.com/community/itsm-articles/l1-it-service-desk-ai-specialist-faq/ta-p/3612816), checked 29 december 2026
15. [aws iam execution roles for agentcore runtime](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-permissions.html), checked 29 december 2026
16. [aws agentcore traces, cloudwatch logs and cloudtrail coverage](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/observability.html), checked 29 december 2026
17. [aws agentcore runtime and observability pricing](https://aws.amazon.com/bedrock/agentcore/pricing/), checked 29 december 2026
18. [aws bedrock model inference pricing](https://aws.amazon.com/bedrock/pricing/), checked 29 december 2026
19. [openai chatgpt enterprise seat pricing and sales enquiries](https://chatgpt.com/pricing/), checked 29 december 2026
20. [openai workspace agent connections, write approvals and slack requirements](https://help.openai.com/en/articles/20001143-chatgpt-workspace-agents-for-enterprise-and-business), checked 29 december 2026
21. [openai on cloud runs, compliance records and suspending workspace agents](https://openai.com/index/introducing-workspace-agents-in-chatgpt/), checked 29 december 2026
22. [anthropic on cowork deployment, session history and monitoring](https://support.claude.com/en/articles/13455879-use-claude-cowork-on-team-and-enterprise-plans), checked 29 december 2026
23. [anthropic on connected account permissions](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
24. [anthropic on enterprise billing and seat minimums for self-serve and sales-assisted purchases](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 29 december 2026
25. [microsoft copilot studio data locations and exceptions](https://learn.microsoft.com/en-us/microsoft-copilot-studio/data-location), checked 29 december 2026
26. [microsoft prompt builder data and foundation model training](https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-prompts), checked 29 december 2026
27. [google gemini enterprise storage and processing locations](https://docs.cloud.google.com/gemini/enterprise/docs/locations), checked 29 december 2026
28. [google enterprise data governance and model training](https://docs.cloud.google.com/gemini-enterprise/client/enterprise/admin/security-and-data), checked 29 december 2026
29. [servicenow ai admin center data transfers, collection and opt-out](https://www.servicenow.com/docs/r/intelligent-experiences/now-assist-center-landing-page.html), checked 29 december 2026
30. [aws agentcore memory storage and cross-region inference](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/cross-region-inference.html), checked 29 december 2026
31. [aws on bedrock customer content and base model improvement](https://aws.amazon.com/bedrock/faqs/), checked 29 december 2026
32. [openai business data residency and training defaults](https://openai.com/business-data/), checked 29 december 2026
33. [anthropic commercial data storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
34. [anthropic commercial model training defaults and feedback exceptions](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training), checked 29 december 2026
35. [microsoft copilot studio pay-as-you-go pricing](https://www.microsoft.com/licensing/guidance/Microsoft-Copilot-Studio), checked 29 december 2026
36. [microsoft agent 365 standalone licence](https://www.microsoft.com/en-us/microsoft-agent-365), checked 29 december 2026
37. [google on the gemini agent included in workspace and the separate enterprise seat price](https://cloud.google.com/gemini/agent), checked 29 december 2026
38. [openai estimate for a workspace agent run on credit-based pricing](https://help.openai.com/en/articles/11481834-chatgpt-rate-card-for-enterprise-and-edu-credit-based-pricing), checked 29 december 2026
39. [google on eligible workspace business editions, included gemini access and organisation-wide activation](https://knowledge.workspace.google.com/admin/generative-ai/gemini-for-business/about-gemini-for-business), checked 29 december 2026
40. [google on the gemini beta rollout in workspace enterprise apps](https://support.google.com/workspace-studio/answer/18992393?hl=en), checked 29 december 2026
41. [openai on contracted credit rates, overage estimates and dollar conversions](https://help.openai.com/en/articles/20001001-manage-usage-limits-and-overages-in-chatgpt-enterprise-and-edu), checked 29 december 2026
42. [openai workspace agent rates for enterprise dollar agreements](https://help.openai.com/en/articles/20001415-chatgpt-rate-card-for-enterprise-usd-pricing), checked 29 december 2026

## read next

- [**how to connect okta mcp and read group assignments** find apps assigned to everyone.](https://dusk.bot/mcp/okta)
- [**what does ai agent architecture look like?** the model asks. the runtime decides.](https://dusk.bot/guides/ai-agent-architecture)
- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**what is ai agent orchestration?** split the work when you can name the limit.](https://dusk.bot/guides/ai-agent-orchestration)
- [**what are ai agent swarms, and when do they help?** split the work before you pay for a swarm.](https://dusk.bot/guides/ai-agent-swarms)
- [**can ai agents talk to each other?** the beeps were in the instructions.](https://dusk.bot/guides/ai-agents-talking-to-each-other)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
