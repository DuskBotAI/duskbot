---
title: "AI customer service agents and what counts as resolved"
description: "Compare Fin, HubSpot, Help Scout, Zendesk, Gorgias, Salesforce, Tidio and ChatGPT Business. Price 1,000 conversations and run a draft-only trial."
url: https://dusk.bot/guides/ai-customer-service-agent
---

# when does an ai customer service agent count a case as solved?

an ai agent for customer service answers questions from your help articles and hands harder cases to a person. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-customer-service-agent#how-made)

with fin and hubspot, you can still pay when that person finishes the job. [2] [1] as of 29 december 2026, fin charges $0.99 per outcome and hubspot lists $0.50 per resolution. [10] [11]

## what does each customer service agent charge for?

we chose examples of outcome, conversation and seat pricing using each maker's published prices, limits, licence terms and features. nobody here ran them side by side. we limited conversation pricing to salesforce's flat rate and tidio's shared quota. [4] [7] that left out freshdesk's freddy ai session packs. [32] prices are in us dollars as of 29 december 2026.

| tool | what you pay | what counts as resolved | when a person takes over |
| --- | --- | --- | --- |
| fin by intercom [2] [10] | $0.99 per outcome plus your help desk [10] | an answer with no further help requested in the 48 hours after fin’s first answer [2] | the customer asks, or a procedure hands it to your team |
| hubspot customer agent [1] [11] | $0.50 per resolution in credits on a paid plan [11] | a source or action, then no qualifying handoff for 72 hours after the customer's last reply [1] | a customer request, a handoff rule or low confidence |
| help scout envoy [33] [34] [35] | $0.75 per resolution with pay-as-you-go billing on a paid plan [33] | scout answers and the customer neither asks for more help nor searches the knowledge base | the customer can reach your team in the same chat. no resolution charge |
| zendesk ai agents [3] [24] [27] [36] | the pricing page lists 5 or 10 included resolutions per agent a month, depending on plan, then $2.00 per pay-as-you-go resolution. [27] its help center says suites bought after 18 may 2026 pay by resolution tier. [36] get the rate in writing | on tiers, a verified resolution passes ai review without further requests for help | a rep finishes the case. zendesk calls this an assisted escalation |
| gorgias ai agent [28] [29] [31] | shopify stores only. [39] $1.00 per automated interaction on monthly plans or $0.90 on annual plans. [40] $1.50 per interaction beyond the allowance [40] | when the ai solves it alone, you also use a help desk ticket | you choose which topics go to staff. if a rep replies within 72 hours of the ai interaction, only the ticket counts [29] |
| salesforce agentforce [4] [5] [30] | $2 per conversation. [4] or help agent at $2 per resolution [4] | conversation billing counts conversations. help agent counts only cases the ai solves alone | an omni-channel flow sends the chat and its history to a support queue |
| tidio lyro [6] [7] | starter, $390 a year for 50 conversations a month [7] | lyro handles it alone. any reply from lyro or your team uses the quota | your team continues the chat or gets a ticket |
| chatgpt business for drafts [8] [9] | $25 per standard seat a month, billed monthly [8] | no resolution charge. paste a redacted question and ask for a draft | leave email disconnected. you review and send every reply |

see also: [enterprise ai agents](https://dusk.bot/guides/enterprise-ai-agent), [intercom](https://dusk.bot/integrations/intercom)

## can i get charged if i take over the ticket?

**yes. how the ticket reaches you can decide the bill.**

take a parcel marked delivered that never arrived. if the buyer asks for a person, fin's normal escalation costs nothing. if your fin procedure collects the order number and hands the case to your claims team, that handoff counts as an outcome. [2]

hubspot makes a different distinction. a customer asking for a person or triggering a handoff phrase can prevent a resolution. assigning yourself the ticket doesn't. if the agent already shared a help article, you could finish the investigation and still use credits. [1]

zendesk's tiered model excludes assisted escalations. it also excludes answers that fail its review, even when the customer goes quiet. for email and messaging, the review comes 72 hours after the first message. [3]

traditional zendesk plans count resolutions. on tiered plans, **admin center** shows a shared budget in us dollars based on your plan and seat count. [36] [24]

## what would 1,000 support conversations a month cost?

**use the share your ai could finish alone, then count any handoffs the vendor bills separately.**

here's an estimate at the published rates for fin on intercom and hubspot customer agent. [10] [11] salesforce sells its agent by the conversation or, with help agent, by the resolution. [4] [30] change the assumed share and handoff count to match your inbox.

```
assume 1,000 support conversations in a month
assume the ai solves 40% without a person
assume each solution counts once for fin and hubspot
assume 50 other cases end in billable fin procedure handoffs
assume no other billable outcomes or resolutions
assume salesforce counts each of the 1,000 as a conversation
exclude subscriptions, included credits and taxes

cases the ai solves alone
1,000 × 40% = 400

hubspot usage at list price
400 × $0.50 per resolution = $200

fin usage without the procedure handoffs
400 × $0.99 per outcome = $396

fin outcomes including the procedure handoffs
400 + 50 = 450

fin usage including those handoffs
450 × $0.99 per outcome = $445.50

salesforce help agent, by resolution
400 × $2 = $800

salesforce on conversation billing
1,000 × $2 per conversation = $2,000
```

if you already pay for hubspot starter, professional or enterprise, look at your unused credits first. [11] some subscriptions include monthly credits, so the extra amount on your invoice could be lower. [11]

for tidio, count every thread your team or lyro answers. [7] starter covers 50 conversations a month. [7] for this example, you'd need the largest growth quota, which covers up to 1,000 conversations a month. [7]

## which questions should i let it answer first?

**start with questions you can settle by pointing to a line in your help centre.**

- **a shop** can start with delivery areas, collection hours and how to find a tracking link. keep a missing parcel with a person.
- **a software company** can start with how to download an invoice or find a password reset link. keep disputed charges and account recovery with a person.

never let the agent settle a refund dispute, respond to a legal threat or give health advice. send questions about a cancelled account straight to someone who can inspect its history.

give the customer a way to ask for a person at any point. pass the original question and the steps already taken to that person. use [inbox triage](https://dusk.bot/use-cases/customer-support-inbox) if deciding who should reply is the part taking your time.

## how do i try it for two weeks without sending replies?

**keep the send button in your hands for both weeks.** use a separate chat with no mailbox connection, or a help desk's reply suggestions. [9] [13]

**week one.** take a batch of closed tickets. hide your final replies and remove names, addresses and account details. give the assistant the relevant policy and this instruction.

```
draft a reply using only the policy below.
show me the line that supports each promise.
if the policy leaves the question open, tell me who needs to decide.
keep that note separate from the customer reply.
```

**week two.** alternate similar incoming questions between writing from scratch and reviewing a draft. time both, including the time you spend looking up the policy. send every reply yourself.

record these numbers by question type each day.

- total incoming conversations, including those you kept away from the ai
- drafts you could send unchanged, drafts you corrected and drafts you discarded
- wrong promises and missed requests for a person
- minutes spent per reply with and without a draft
- customers who wrote back about the same unresolved issue

only consider automatic replies for a question type that saved time without a wrong promise or missed handoff. keep [a person in the loop](https://dusk.bot/glossary/human-in-the-loop) for everything else. an unchanged draft alone doesn't prove the customer got a solution.

## how do i find out which tickets i paid for?

**match the vendor's resolution list to the cases your team finished or reopened.**

in zendesk, open **admin center**, then **account** and **usage**. if you see **resolutions**, choose your dates and select **actions**, then **export contributing resolutions**. the file includes the ticket id, tier and cost. send disputed classifications to zendesk support. [12]

in intercom, go to **Fin AI Agent > Service > Analyze > Performance**. open the conversations behind the performance funnel. separate procedure handoffs from confirmed and assumed resolutions. [2]

start with the assumed resolutions. look for a customer who opened a fresh thread about the same parcel. find intercom conversations still waiting for a reply before counting that parcel as sorted.

## where do customer messages go, and can they train the ai?

**look at the storage location and the training setting before connecting your inbox.** a vendor can store messages in one region and process them elsewhere. [18]

- **fin** can use anonymised customer data to improve its models unless you opt out. intercom offers us, eu and australian hosting. it says fin still processes australian workspace data in the us. [15] [25]
- **hubspot** hosts accounts in the us, canada, australia or germany. model training starts on unless you enable sensitive data. a super admin can opt out for future use. [18] [19]
- **help scout** hosts data on aws in the us. it can pool de-identified customer data to train its ai. email support to opt out. [37] [38]
- **zendesk** offers regional hosting for eligible ai accounts. older accounts have fewer choices. ask support to exclude your subdomains from research and model training. [16] [17]
- **gorgias** stores data on google cloud, with eu servers for eu merchants. its ai learns from interactions across brands. its external model providers cannot use your data for training. [31]
- **salesforce** stores agentforce audit data, including prompt text, in data 360. [20] its trust layer agreements prohibit model providers from keeping that data after processing or using it for training. [26]
- **tidio** stores data in the european economic area. it lists ai providers in the eu and us. ask support to opt out of training that improves tidio's models. [21] [22]
- **chatgpt business** stores conversations on openai's systems. workspace admins control retention. openai excludes business data from model training by default. [23]

confirm the settings and current terms with your provider before sharing customer records.

## who pays if the chatbot promises the wrong refund?

**air canada had to cover the fare difference after a passenger relied on its chatbot.** [14]

in moffatt v. air canada, the chatbot said the passenger could apply for a bereavement fare after travelling. the airline's linked policy said otherwise. british columbia's civil resolution tribunal found negligent misrepresentation and awarded damages for the difference, plus interest and fees. [14]

keep the actual reply and the policy in force when the customer received it. ask your lawyer how a disputed promise affects your business.

## questions

### do i have to switch help desks to use fin?

no. fin works with existing help desks including zendesk and salesforce. you keep paying for that help desk, and fin has a $49 monthly minimum covering 50 outcomes. [10] intercom says fin is intended for people aged 16 and over. [25]

### can i use hubspot for drafts without paying per resolution?

only if your admin assigns you a service seat in service hub professional or enterprise. starter doesn't include reply recommendations. [41]

add your help articles and enable reply recommendations. [13] in the ticket's reply editor, press `/` and choose **draft reply**. this uses no hubspot credits. [41] the customer agent can stay off live channels. [1]

### can salesforce charge by action instead of conversation?

yes. a standard agentforce action uses 20 flex credits at a published rate of $500 per 100,000 flex credits. [4] you can't combine conversations and flex credits in the same salesforce organization. [4] ask for the action list behind a typical support request before choosing. [phone support](https://dusk.bot/guides/ai-voice-agent-for-business) has its own costs.

### can the same email thread cost me another resolution?

yes, in hubspot. if a customer replies after the resolution window, the thread reopens. another successful resolution can use more credits. [1] fin charges at most once per conversation. if the customer asks for further help in that conversation before the window closes, fin removes the earlier resolution charge. [2]

## sources

1. [hubspot on customer agent replies, qualifying handoffs and reopened email threads](https://knowledge.hubspot.com/customer-agent/understand-the-customer-agent), checked 29 december 2026
2. [intercom on fin resolutions, procedure handoffs and ordinary escalations](https://www.intercom.com/help/en/articles/8205718-fin-ai-agent-outcomes), checked 29 december 2026
3. [zendesk on verified resolutions, contained resolutions and assisted escalations](https://support.zendesk.com/hc/en-us/articles/9570369117338-About-automated-resolution-tiers), checked 29 december 2026
4. [salesforce on flat conversation pricing and action-based billing](https://www.salesforce.com/agentforce/pricing/), checked 29 december 2026
5. [salesforce on routing a chat and its history to a service representative](https://trailhead.salesforce.com/content/learn/modules/agentforce-deployment-quick-look/set-up-the-messaging-connection), checked 29 december 2026
6. [tidio on lyro resolutions and handoff rules](https://help.tidio.com/articles/lyro-explained/), checked 29 december 2026
7. [tidio on shared conversation quotas and what counts as a reply](https://www.tidio.com/pricing/), checked 29 december 2026
8. [openai on chatgpt business seats, pricing and usage](https://help.openai.com/en/articles/8792828-chatgpt-business-overview), checked 29 december 2026
9. [openai on asking chatgpt to draft email and customer support replies](https://developers.openai.com/cookbook/examples/chatgpt/chatgpt_prompt_guide/chatgpt_prompt_guide), checked 29 december 2026
10. [fin pricing with intercom or an existing help desk](https://fin.ai/pricing), checked 29 december 2026
11. [hubspot on customer agent subscription requirements and included credits](https://www.hubspot.com/products/artificial-intelligence/ai-customer-service-agent), checked 29 december 2026
12. [zendesk on exporting contributing resolutions and disputing a tier](https://support.zendesk.com/hc/en-us/articles/10479485915290-Managing-resolution-usage), checked 29 december 2026
13. [hubspot on adding content sources and setting up help desk reply recommendations](https://knowledge.hubspot.com/customer-agent/set-up-the-customer-agent), checked 29 december 2026
14. [british columbia civil resolution tribunal, moffatt v. air canada, 2024 bccrt 149, paragraphs 27 to 44](https://www.thesedonaconference.org/sites/default/files/meeting_paper/Moffet%20v%20AirCanada.pdf), checked 29 december 2026
15. [intercom on regional hosting and opting out of fin model training](https://www.intercom.com/security), checked 29 december 2026
16. [zendesk on regional hosting for ai agent interactions](https://support.zendesk.com/hc/en-us/articles/4408883599130-Regional-Data-Hosting-Policy), checked 29 december 2026
17. [zendesk terms on opting out of research and model training](https://support.zendesk.com/hc/en-us/articles/4408831944730-Supplemental-terms-Zendesk-s-service-specific-terms), checked 29 december 2026
18. [hubspot on account hosting regions and processing outside those regions](https://knowledge.hubspot.com/account-security/hubspot-cloud-infrastructure-and-data-hosting-frequently-asked-questions), checked 29 december 2026
19. [hubspot on training defaults, sensitive data and opting out](https://knowledge.hubspot.com/account-management/hubspot-ai-mode-training), checked 29 december 2026
20. [salesforce on agentforce audit data and prompt storage in data 360](https://trailhead.salesforce.com/content/learn/modules/data-cloud-powered-agentforce/enable-trusted-agents-with-data-cloud), checked 29 december 2026
21. [tidio on where it stores customer data](https://www.tidio.com/faq/), checked 29 december 2026
22. [tidio ai terms on model improvement, opt-outs and provider regions](https://www.tidio.com/terms/), checked 29 december 2026
23. [openai on chatgpt business conversation storage, retention and model training](https://openai.com/enterprise-privacy/), checked 29 december 2026
24. [zendesk on resolution allowances, seat plans and overage charges](https://support.zendesk.com/hc/en-us/articles/10479587390106-Managing-resolution-allowances), checked 29 december 2026
25. [intercom on fin availability and processing for australian workspaces](https://www.intercom.com/help/en/articles/7837535-fin-ai-agent-faqs), checked 29 december 2026
26. [salesforce on trust layer agreements covering model provider retention and training](https://architect.salesforce.com/docs/architect/well-architected/guide/agentic-enterprise-trust.html), checked 29 december 2026
27. [zendesk pricing table for included and pay-as-you-go automated resolutions](https://www.zendesk.com/pricing/), checked 29 december 2026
28. [gorgias pricing for help desk tickets and conversations its ai resolves](https://www.gorgias.com/pricing), checked 29 december 2026
29. [gorgias on ticket charges, automated interactions and human replies](https://docs.gorgias.com/en-US/how-youre-billed-for-using-gorgias-199385), checked 29 december 2026
30. [salesforce on help agent resolution pricing and handoffs to a person](https://www.salesforce.com/blog/small-business/meet-your-digital-teammate-for-service-agent/), checked 29 december 2026
31. [gorgias on data hosting, learning across brands and external model training](https://docs.gorgias.com/en-US/security-and-privacy-faq-for-gorgias-ai-agent-1997987), checked 29 december 2026
32. [freshdesk on freddy ai agent sessions and additional session packs](https://www.freshworks.com/freshdesk/pricing/), checked 29 december 2026
33. [help scout pricing for envoy resolutions](https://www.helpscout.com/pricing/), checked 29 december 2026
34. [help scout on billable ai resolutions and requests for further help](https://docs.helpscout.com/article/1746-envoy-pricing), checked 29 december 2026
35. [help scout on envoy resolution criteria and escalation to a person](https://www.helpscout.com/envoy/), checked 29 december 2026
36. [zendesk on traditional resolution counts and tiered resolution allowances](https://support.zendesk.com/hc/en-us/articles/11504709759898-How-can-I-tell-which-pricing-model-I-have), checked 29 december 2026
37. [help scout on hosting customer data in the us](https://docs.helpscout.com/article/1263-security-at-help-scout), checked 29 december 2026
38. [help scout terms on de-identified training data and opting out](https://www.helpscout.com/company/legal/terms-of-service/), checked 29 december 2026
39. [gorgias ai agent store platform requirement](https://docs.gorgias.com/en-US/connect-shopify-to-gorgias-81814), checked 29 december 2026
40. [gorgias monthly and annual automated interaction rates](https://www.gorgias.com/llm-info), checked 29 december 2026
41. [hubspot plan and assigned seat requirement for all reply recommendations](https://knowledge.hubspot.com/help-desk/use-reply-recommendations-in-help-desk), checked 29 december 2026

## read next

- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how to connect zendesk mcp for read-only ticket lookup** one ticket lookup, no write access.](https://dusk.bot/mcp/zendesk)
- [**what does ai agent architecture look like?** the model asks. the runtime decides.](https://dusk.bot/guides/ai-agent-architecture)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**what is ai agent orchestration?** split the work when you can name the limit.](https://dusk.bot/guides/ai-agent-orchestration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
