---
title: "AI agent platforms compared by hosting and exports"
description: "Compare 10 tools in five groups, from ChatGPT to LangGraph. See which need a developer, what you pay for and what you can export if you switch."
url: https://dusk.bot/guides/ai-agent-platforms
---

# which ai agent platform should i use?

for a report, try a ready-made agent like chatgpt deep research, or use a no-code builder like make for repeat work across apps. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agent-platforms#how-made)

choose a developer framework to put an agent inside your app, a company suite for staff permissions or self-hosted open source to run it yourself.

## who builds the agent and who runs it?

we chose two examples per kind whose makers publish a price or licence, explain limits and show how to move your work. we compared features as of 29 december 2026. nobody here ran them side by side.

keeping each row to a pair leaves out gemini deep research. [57] it also leaves out google adk and crewai. [58] [59] zapier is moving zapier agents into ai by zapier. [45] the developer row excludes cloud services like amazon bedrock agentcore and google cloud's gemini platform. [46] [47]

| who builds it? | who runs it? | kind to look at | need a developer? | examples |
| --- | --- | --- | --- | --- |
| the maker [1] [3] | the maker | ready-made agent | no | chatgpt deep research, claude research |
| you connect the steps [2] [4] | the maker | hosted no-code builder | no for built-in steps | make, n8n cloud |
| your developers [5] [6] | your team or a hosting service | developer framework | yes | langgraph, openai agents sdk |
| your admin or app team [7] [8] | the vendor in your company account | company suite | for custom code | copilot studio, salesforce agentforce |
| the project authors, then you configure it [9] [10] [21] | you | self-hosted open source | no, but someone maintains the machine and sets permissions | openclaw runs commands without asking by default. hermes agent |

## which ready-made agent should i try first for free?

**try chatgpt deep research on a pair of public supplier pages.** the $0 plan includes limited access to deep research. [41]

choose **+** then **deep research** and paste the links. [1] ask for the price per pack, the minimum order and a source for each. tell it to leave any missing price blank. open the sources before you use the figures.

you can download the report as markdown, word or pdf. [1] deep research can read from supported connected apps but can't write the figures back to them. [1]

**claude research** requires a paid plan. [3] **claude pro** costs $20 a month if you pay monthly or $17 a month if you pay yearly. [42]

claude research can use connected tools without asking each time. turn on only the connectors you need. [3] if the quotes sit in your connected inbox, start research on the web or desktop. research started on a phone searches only the web and gives no warning about the missing inbox. [3]

## how do i run the same job for each new quote?

**use a [no-code builder](https://dusk.bot/guides/no-code-ai-agent-builder) when you know what should start the job.** in make, choose **watch new rows** for a google sheet. [38] have the agent flag quotes with unclear delivery terms. leave the decision to contact the supplier with a buyer.

make charges credits per operation. n8n cloud counts a whole workflow run regardless of how many steps it takes. [11] [4]

**make free** includes 1,000 credits a month for $0. [54] you can keep up to 2 active scenarios. [54] scheduled runs must be at least 15 minutes apart. [60] make's built-in ai provider also charges credits for the text the model processes. [11]

make academy counts 1 credit per empty poll. [60] make's help center says **watch new rows** only uses credits when it finds new rows. [55] if quotes can wait, start with hourly polling. look in **history** to see what an empty run cost. [27] when credits run out, your scenarios stop until you have more. [54]

**n8n cloud** offers a free trial lasting 14 days. after that, you need a paid plan. [61] [49] the self-hosted community edition costs €0 a month. [56] you still pay for the server. [4]

**n8n cloud starter** costs €20 a month on annual billing. [4] it includes 2,500 workflow runs a month, any number of steps. [4] a step that uses gateway credits fails when that balance runs out, even with workflow runs left. [12]

see also: [best free ai agent](https://dusk.bot/guides/best-free-ai-agent)

## when do i need a developer?

**bring in a developer to [build the agent into your app](https://dusk.bot/guides/how-to-build-an-ai-agent).** say a buyer leaves a quote waiting for approval. the app needs to remember where to resume even if the server restarts overnight.

**langgraph** uses the mit licence. [13] its in-memory option loses saved progress on restart. use a database to keep it. [14] for managed agent server hosting, langsmith cloud requires the plus plan or higher. [5]

**openai's agents sdk for python** also uses the mit licence and runs in your application. [15] [6] chat history alone won't resume a pending approval. your developer needs to save the run state too. [16]

both frameworks support multiple model providers. [50] [15] budget for the provider you choose. if you use openai's api, openai bills that usage separately from your chatgpt subscription. [51]

## when should my company use a suite?

**start with a [company suite](https://dusk.bot/guides/enterprise-ai-agent) when your admin needs to control who can publish the agent.** decide whether it answers staff inside your company or customers on your website. [7]

**microsoft copilot studio** charges $0.01 per copilot credit on pay-as-you-go. the number of credits depends on the work. [62] [17] you need an azure subscription for that billing option. [18] publishing to a public website requires a standalone copilot studio plan. [18]

**salesforce agentforce** lists $2 per conversation for customer-facing agents on its conversations plan. [19] you can't combine conversations and flex credits in the same salesforce organization. [19] ask whoever manages your salesforce contract which one you already use.

## which agents can i run on my own server?

**choose [self-hosted open source](https://dusk.bot/guides/self-hosted-ai-agent) if you can look after the machine and its backups.** you can install an existing assistant without writing one. budget for any server you rent. with either assistant, you also pay your model provider if you use a paid api. [52] [53]

**openclaw** uses the mit licence and can answer in your chat apps. [20] [9] by default, it runs commands on its own computer and connected devices without asking you first. anyone who can message the agent shares its access to tools. [21]

keep access to yourself until you've reviewed those permissions. a single gateway can't isolate people who don't trust each other. give each group a separate gateway. [21]

**hermes agent** also uses the mit licence. [22] you can schedule a report in plain language. each scheduled job starts a fresh session, so put the supplier links in the job itself. [23]

## what can i take with me if i switch platforms?

**save the prompt separately, then try moving a sample job.** see whether you can recover the instructions, reconnect the accounts and find an old result.

- **ready-made agents.** export personal chat history from chatgpt's data controls or claude's privacy settings on the web. [24] [25] uploading the chatgpt file to another account won't rebuild the original chat list. [39]
- **no-code builders.** make exports the steps and field mappings in a blueprint. reconnect your accounts after import. [26] download the run history separately as a csv. [27] in n8n, http request nodes imported from curl can contain authentication headers. remove those before sharing the workflow export. [37]
- **developer frameworks.** keep prompts and tool code in your project. [15] the openai sdk's `session.get_items()` reads saved history. [16] arrange to move the database and set up credentials on the new host.
- **company suites.** copilot studio moves agents between environments in a package called a solution. import custom connectors first. [28] transcript downloads need separate permissions. [29] salesforce's `Agent` shorthand retrieves the apex classes and flows behind a published agent's actions. deploying with that shorthand alone leaves them out. [36]
- **self-hosted assistants.** a full openclaw archive includes saved sign-ins but skips some transcript files. [30] a hermes profile export leaves out credential stores and can include private conversations. [31] keep both archives private.

see also: [best claude code mcp servers](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

## questions

### do i need an ai agent for every step?

no. use a rule to flag an empty delivery date. save the agent for a supplier who promises delivery after the next shipment. ask it to explain what the buyer still needs to find out.

### is every self-hosted ai agent platform open source?

no. you can host n8n community edition yourself. [4] n8n says its sustainable use licence restricts how people can use the software, so it doesn't call itself open source. [32]

### where do my research chats go, and can they train models?

openai stores content in the us and elsewhere. [33] on personal chatgpt free, plus and pro workspaces, sharing chats for model training is on by default. [43] openai also lists an opt-out for go. [41] to opt out, open settings > data controls and turn off “improve the model for everyone”. [43]

anthropic transfers personal data to servers in the us or other countries outside the eea and uk. [34] it lists model training as opt-out on claude free, pro, max and ultra. [42] turn off “help improve our ai models” under settings > privacy. [44]

both may still use a chat you send feedback on. [48] [35] anthropic can also use flagged chats to train safety models. [44]

### can i use both research tools where i live?

chatgpt deep research availability depends on your country and plan. [1] openai requires you to be at least 13 or the minimum age your country requires to consent to using the service. [63] if you're under 18, you need a parent or guardian's permission. [64]

for claude, you must be in a supported country. [40] anthropic requires you to be at least 18. [65]

## sources

1. [openai on deep research, connected apps and report downloads](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt), checked 29 december 2026
2. [make on building agents visually without code](https://www.make.com/ai-agents), checked 29 december 2026
3. [anthropic on claude research, automatic tool use and mobile connector restrictions](https://support.claude.com/en/articles/11088861-use-research-on-claude), checked 29 december 2026
4. [n8n cloud plans, included features and self-hosted community edition](https://n8n.io/pricing/), checked 29 december 2026
5. [langchain on hosting agent server in the cloud or on your infrastructure](https://docs.langchain.com/langsmith/deploy-overview), checked 29 december 2026
6. [openai on running the agents sdk inside your application](https://developers.openai.com/api/docs/guides/agents/sdk), checked 29 december 2026
7. [microsoft on copilot studio publishing, permissions and environments](https://learn.microsoft.com/en-us/plugins/copilot-studio-experience), checked 29 december 2026
8. [salesforce on building agents with natural language or scripts](https://www.salesforce.com/agentforce/agent-builder/), checked 29 december 2026
9. [openclaw on running the gateway and connecting chat apps](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 29 december 2026
10. [nous research on running hermes on a laptop or server](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/README.md), checked 29 december 2026
11. [make on credit use for agent runs, tools and model tokens](https://help.make.com/credit-usage-for-ai-agents), checked 29 december 2026
12. [n8n on gateway credits and what happens when they run out](https://docs.n8n.io/build/understand-workflows/use-gateway-credits), checked 29 december 2026
13. [langgraph framework and mit licence](https://github.com/langchain-ai/langgraph), checked 29 december 2026
14. [langchain on saving progress across restarts](https://docs.langchain.com/oss/python/langgraph/persistence), checked 29 december 2026
15. [openai agents sdk for python, model providers, instructions, tools and mit licence](https://github.com/openai/openai-agents-python), checked 29 december 2026
16. [openai on retrieving session history and resuming an approval](https://openai.github.io/openai-agents-python/sessions/), checked 29 december 2026
17. [microsoft on how copilot studio counts pay-as-you-go credits](https://learn.microsoft.com/en-us/power-platform/admin/pay-as-you-go-meters), checked 29 december 2026
18. [microsoft on azure billing and external publishing](https://www.microsoft.com/en-us/copilot/pricing/copilot-studio), checked 29 december 2026
19. [salesforce on agentforce conversations and flex credits](https://www.salesforce.com/agentforce/pricing/), checked 29 december 2026
20. [openclaw mit licence](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 29 december 2026
21. [openclaw on default command approvals, shared tool access and gateway isolation](https://docs.openclaw.ai/gateway/security/trust-model), checked 29 december 2026
22. [nous research's hermes agent mit licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 29 december 2026
23. [hermes agent on scheduled jobs and fresh sessions](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
24. [openai on exporting personal chatgpt conversations](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data), checked 29 december 2026
25. [anthropic on exporting claude chat history](https://support.claude.com/en/articles/9450526-export-your-claude-data), checked 29 december 2026
26. [make on blueprint exports and reconnecting accounts](https://help.make.com/blueprints), checked 29 december 2026
27. [make on exporting scenario history as a csv](https://help.make.com/scenario-history), checked 29 december 2026
28. [microsoft on moving copilot studio agents and custom connectors](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-solutions-import-export), checked 29 december 2026
29. [microsoft on who can download conversation transcripts](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-transcripts-powerapps), checked 29 december 2026
30. [openclaw on credentials and transcript files in backups](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
31. [hermes agent on what a profile export contains](https://hermesagent.com/docs/user-guide/profile-distributions), checked 29 december 2026
32. [n8n on its sustainable use licence and open source status](https://docs.n8n.io/n8n-community-license), checked 29 december 2026
33. [openai on storage and model training for personal accounts](https://help.openai.com/en/articles/7039943-how-openai-handles-data-in-consumer-services), checked 29 december 2026
34. [anthropic's privacy policy for individuals on international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
35. [anthropic on when chats can contribute to model training](https://privacy.claude.com/en/articles/10023555-how-do-you-use-personal-data-in-model-training), checked 29 december 2026
36. [salesforce on retrieving and deploying agent metadata, classes and flows](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-synch.html), checked 29 december 2026
37. [n8n on workflow exports and sensitive authentication headers](https://docs.n8n.io/build/manage-workflows/export-and-import.md), checked 29 december 2026
38. [make on the google sheets trigger for new rows](https://www.make.com/integrations/google-sheets), checked 29 december 2026
39. [openai on what transferring exported conversations cannot restore](https://help.openai.com/en/articles/9106926-transfer-exported-conversations-between-chatgpt-accounts), checked 29 december 2026
40. [anthropic's list of locations where claude is available](https://support.claude.com/en/articles/8461763-where-can-i-access-claude), checked 29 december 2026
41. [openai on model training opt-outs across personal chatgpt plans](https://chatgpt.com/pricing/), checked 29 december 2026
42. [anthropic on model training opt-outs across personal claude plans](https://claude.com/pricing), checked 29 december 2026
43. [openai on default data sharing and how to turn off model training](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt), checked 29 december 2026
44. [anthropic on changing model training settings and safety review exceptions](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
45. [zapier on migrating agents into ai by zapier](https://help.zapier.com/hc/en-us/articles/47402591569805-Migrating-from-Agents-to-AI-by-Zapier), checked 29 december 2026
46. [aws on amazon bedrock agentcore and managed agent hosting](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html), checked 29 december 2026
47. [google cloud on building and hosting agents on the gemini platform](https://docs.cloud.google.com/gemini/platform/agents), checked 29 december 2026
48. [openai on using conversations submitted with feedback for model training](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 29 december 2026
49. [n8n on cloud trial expiry and paid plans](https://docs.n8n.io/deploy/use-n8n-cloud/start-your-free-trial.md), checked 29 december 2026
50. [langchain on model provider keys for langgraph](https://docs.langchain.com/oss/python/langgraph/quickstart), checked 29 december 2026
51. [openai on separate api and chatgpt billing](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform), checked 29 december 2026
52. [openclaw on model provider charges and api usage](https://docs.openclaw.ai/reference/api-usage-costs), checked 29 december 2026
53. [nous research on hermes agent and model provider costs](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
54. [make on what happens when a scenario runs out of credits](https://www.make.com/pricing), checked 29 december 2026
55. [make help center on credit use when watch new rows finds no data](https://help.make.com/how-features-use-credits), checked 29 december 2026
56. [n8n on its free self-hosted community edition](https://docs.n8n.io/deploy/host-n8n/community-edition-features.md), checked 29 december 2026
57. [google on deep research in gemini apps](https://support.google.com/gemini/answer/15719111?hl=en), checked 29 december 2026
58. [google on its agent development kit](https://adk.dev/), checked 29 december 2026
59. [crewai on its framework for building agents and workflows](https://docs.crewai.com/en/introduction), checked 29 december 2026
60. [make free minimum scheduling interval](https://academy-content.make.com/courses/make-foundation-operations-credits/05-using-credits-effectively-in-scenarios/), checked 29 december 2026
61. [n8n cloud trial duration](https://support.n8n.io/article/can-i-get-n-8-n-for-free), checked 29 december 2026
62. [microsoft copilot studio pay-as-you-go pricing](https://www.microsoft.com/licensing/guidance/Microsoft-Copilot-Studio), checked 29 december 2026
63. [openai: minimum age for a personal account](https://openai.com/policies/row-terms-of-use/), checked 29 december 2026
64. [openai: when a parent or guardian must give permission](https://openai.com/policies/terms-of-use/), checked 29 december 2026
65. [anthropic: minimum age in the consumer terms of service](https://www.anthropic.com/legal/consumer-terms), checked 29 december 2026

## read next

- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**how much does zapier cost?** one lead can use several tasks.](https://dusk.bot/ai-plans/zapier)
- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to connect the salesforce dx mcp server to one sandbox** keep production out of your dx tools.](https://dusk.bot/mcp/salesforce-dx)
- [**how to connect zapier mcp and limit what it can do** find the email without sending one.](https://dusk.bot/mcp/zapier)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
