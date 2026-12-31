---
title: "Best AI for programming by task, price and permissions"
description: "Compare seven coding tools by price, models and what they can run without asking. Use three tasks from your repo to see which leaves fewer fixes."
url: https://dusk.bot/guides/best-ai-for-programming
---

# what's the best ai for programming?

for a large refactor, pick claude code on claude pro at $20 a month. [29] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/best-ai-for-programming#how-made)

for inline suggestions and github pull request reviews, pick github copilot pro at $10 a month. [53] [2] if you already pay for chatgpt plus, start with codex before buying another plan. [3]

## which ai coding tool should i pay for?

we chose examples for each job from us monthly plans open to new subscribers as of 29 december 2026. we compared each maker's published prices, limits, licence and features. nobody here ran them side by side.

to keep the list short, we left out kiro and jetbrains junie, which overlap with claude code on planning changes. [32] [51] we left out zed because copilot covers inline suggestions. [52] cline closed account signups. [45]

the last column covers terminal defaults in a trusted git repo unless marked desktop.

| coding tool | monthly plan and limits | platforms and software licence | model examples | what runs without asking |
| --- | --- | --- | --- | --- |
| claude code [1] [4] | pro $20 [29]. the base amount (1x), per 5 hours and per week [29] | terminal, editor, desktop, web [54]. proprietary [46] | claude opus, sonnet, haiku | edits and commands under automatic review [55] |
| codex [3] [5] | chatgpt go $8 [3] for light use. plus $20 [3], 5-hour and weekly limits [5] | go desktop access rolling out. plus adds terminal, editor and web [56]. cli under apache 2.0 [47] | gpt astra, sol, luna on plus | workspace edits and commands. network access needs approval [57] |
| github copilot [2] [6] | pro $10 [53]. 1,500 ai credits a month [2], including 500 flex credits that can change [58] | editor, terminal, github, mobile [59]. proprietary cli [48] | gpt, claude, gemini, grok | reads and read-only commands. edits normally need approval [60] |
| grok build (formerly cursor) [7] [8] | the x subscription's plus plan $8 [61]. the base weekly pool [62] | proprietary desktop editor [49] and terminal. no cloud agents on plus [8] | grok and composer at fixed settings | calls a model judges safe, where automatic review is available [63] |
| google antigravity [9] [10] | google ai pro $19.99 [9]. 5-hour resets with a weekly cap [64] | desktop, terminal, editor, mobile. personal licence under google's terms [36] [50] | gemini and claude on paid pro | where available, automatic edits and sandboxed commands. some outside edits too |
| devin desktop (formerly windsurf) [11] [12] | pro $20 [30]. daily and weekly limits [30] | desktop editor. separate terminal app. proprietary [43] | swe, claude and gpt [65] | desktop code mode edits workspace files. shell commands normally need approval |
| opencode [13] [14] | optional go plan $10 a month [13]. 5-hour, weekly and monthly limits [13] | terminal, desktop, web [66]. mit licence [28] | go includes gpt and kimi. local models via ollama | commands and file edits, even outside the project [67] |

see also: [vibe coding tools](https://dusk.bot/guides/best-ai-for-vibe-coding), [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## which ai model is best for coding?

**start with opus for work across several packages and sonnet for a small, well-defined change.** [4]

claude code is the tool. it opens files and runs commands. opus and sonnet are models you can choose inside it. [1] [4] github copilot also offers claude models, alongside models from other makers. [2]

on 21 december 2026, anthropic, the maker of opus and sonnet, published its own terminal-bench 4.1 comparison. these scores use each model's highest reported effort setting. [15]

- **claude opus 5.6** scored 73.0%. [15]
- **claude sonnet 5.6** scored 67.9%. [15]
- **gpt-6.3 astra** scored 67.3%. [15]

scores depend on the harness, the software that gives the model instructions and tools and feeds results back to it. [16] a different editor can give the same model different information. those scores can't tell you which editor will leave you less work.

## which ai should i use to refactor a large codebase?

**start with claude code in plan mode and ask for a list of callers before you approve edits.** [1]

that's a judgement call. antigravity and devin desktop also let you review a plan before editing. [10] [12]

say you're changing a function that returns an empty string when a customer has no middle name. you want it to return `null` instead. give it this first job.

```
find every caller that assumes the result is a string.
show the file and the assumption each caller makes.
include exports, background jobs and tests.
propose the smallest change that keeps old exports working.
wait for me before editing.
```

look for the caller that writes a csv file. if the plan covers the form and the database but misses the export, correct it now.

pro has the smallest allowance among claude's individual plans that include claude code. [29] claude chat and claude code draw from the same allowance. [68] if you already pay for chatgpt plus, give codex the same job first. compare [claude code and codex](https://dusk.bot/ai-plans/claude-code-vs-codex) before you add a subscription.

## is github copilot pro worth it for autocomplete and code review?

**yes if you want suggestions in your existing editor and reviews on github. the two jobs use different parts of the plan.** [2] [6]

completions and next edit suggestions leave your pro credits untouched. chat and code review spend them. [6] [17]

pro includes 1,000 base credits and 500 flex credits. [53] [58] github can change the flex amount, currently worth $5. [2]

here's how many reviews the full pro allowance covers at github's estimated average. [2] [17]

```
assume the current flex allowance stays the same.
assume all monthly credits go to balanced reviews.
monthly credit value = $15
average cost = $1.50 in ai credits per review
monthly credit value / average cost ≈ 10 reviews
```

larger pull requests can cost more. a review can also use github actions minutes to gather context. [17]

open a pull request. under **reviewers**, click **request** beside copilot. by default, its comments don't count towards required approvals. [18]

already have chatgpt plus? connect the repository to codex and enable code review. comment `@codex review` on a pull request. [3] [19] that may cover the reason you were considering [copilot alongside codex](https://dusk.bot/vs/codex-vs-copilot).

## which coding assistant should i use on windows?

**codex and antigravity cli both sandbox commands on windows. start with whichever your subscription covers.** [20] [10]

codex uses a native windows sandbox in powershell. inside wsl2 it uses the linux sandbox. [20] in a trusted git folder, the usual setup allows project edits and commands. it asks before going online or writing outside the workspace. [57]

antigravity cli's native sandbox requires windows 11 24h2 or later with the august 2026 update or later. [10] personal accounts can use `auto` mode. business and enterprise accounts can't. [10]

`auto` mode can approve some commands outside the sandbox without asking. for more control, choose `default` mode and enable **sandbox mode** in `/config`. sandboxed commands start offline unless you allow specific domains. [31]

claude code also runs on windows. its bash sandbox has a catch, though. there's no shell sandbox on native windows, only in wsl2. [69] if your build already runs in wsl2, that distinction matters less.

## which ai can i use if my code has to stay on my computer?

**choose opencode with a local ollama model and keep the project off hosted models.** [14] [23]

ollama says it never sees prompts sent to a local model. disable its cloud features to remove cloud models and web search. [23] opencode normally keeps its database on your disk at `~/.local/share/opencode/opencode.db`. [24]

opencode's shell still has your account's file and network access. restrict shell commands and require approval for outside folders. [25] if no source code may leave, block outbound connections for the coding environment too.

if your employer permits cloud processing but forbids training, ask which accounts it approves. opting out of training can still leave copies on a provider's servers. here's how the individual plans handle data as of 29 december 2026.

- **claude code.** claude pro lists training as opt-out. [29] claude code keeps local transcripts and sends prompts to anthropic. [21]
- **codex.** openai and its providers store content in the us and other countries. [33] on personal chatgpt accounts, turn off **improve the model for everyone** in **data controls** to opt out of training on new codex tasks. [34]
- **github copilot.** github stores personal data in the us and other countries. [35] github can use individual subscribers' prompts and code snippets for training. you can opt out in copilot settings. [22]
- **antigravity.** google stores interactions and may process them outside your country. [36] [37] with telemetry on, google can use them to improve its models. to opt out, turn off **enable telemetry** under **settings**, **account**. google still uses data for safety. [38] [36] on personal accounts, some third-party models require telemetry, including fable 5 and 5.1. [36]
- **grok build.** the editor temporarily caches encrypted files on its servers. it processes personal data in the us and elsewhere. [39] [40] turn on **privacy mode** under **general** to keep your code out of training. with it off, grok build may store code and train on it. [41] [39]
- **devin desktop.** cognition may store personal data in the us, uk, eu and elsewhere. [42] its terms allow training on customer data. they offer an opt-out on pro and other paid plans, with none listed for free. [43]

## what's the cheapest way to get coding help this month?

**for autocomplete, start with github copilot free if it supports your current editor.** you get 2,000 completions a month without a credit card. [2]

if you're willing to change editors, devin desktop's free plan costs $0. [30] [11] use it for tab completions and inline edits, and save the agent for occasional jobs. [30] if you want more work from the agent, devin pro lets you buy extra usage at api rates after your allowance runs out. [30]

chatgpt go includes codex for light coding tasks at $8 a month. [3] openai is rolling out access in the desktop app. [3]

grok build matches that price on the x subscription's plus plan at $8 a month. [61] you get grok and composer at fixed settings. moving up to premium brings third-party models, which cost extra from the first request. [8]

if you already have a suitable subscription, use that first. for occasional work, compare the [coding tools with a free plan](https://dusk.bot/guides/best-free-ai-for-coding) before paying.

## how can i compare coding assistants on my own repo in one afternoon?

**give each tool the same three jobs from your repository and count the corrections you make.**

pick a pair of tools. use fresh copies of the same starting commit for each job. keep the permissions, test commands and time budget alike. use the same model and effort setting where both tools offer them.

1. **fix a regression.** find a closed bug and start from the commit before the fix. give each tool the original report. keep the regression test from the finished fix aside for scoring.
2. **refactor a shared function.** pick duplicate logic in separate packages. ask for a shared implementation that preserves the public interface. run the existing tests and inspect the callers.
3. **review a pull request.** choose an old change where a reviewer caught a real bug. give each tool the original diff without the discussion. see whether it finds the bug and explains how to reproduce it.

paste the same instructions into each fresh session. fill in the job and test command once per task.

```
job: [paste the issue, refactor request or review brief]
work only on this job. leave unrelated files alone.
for a review, report findings without editing files.
for a change, run [test command] and show what failed.
list anything you could not verify. do not commit or push.
```

copy this sheet for each tool. record the first result before you give it hints.

```
tool and version | model and effort | starting commit
job        | passed first time | fixes | hints | my minutes | extra cost
regression |                   |       |       |            |
refactor   |                   |       |       |            |
review     |                   |       |       |            |
```

count each distinct mistake you had to correct. include missed callers, broken tests and false review findings. record your own reading and repair time under `my minutes`.

rule out a tool that misses a requirement you can't compromise on. if both pass, keep the cheaper one unless the other saves enough of your time to justify the difference.

## what happened to cursor, windsurf, gemini cli and roo code?

**look for grok build if you used cursor, and devin desktop if you used windsurf.** [7] [11]

- **cursor** became the grok build desktop app. the editor and existing agent sessions carried over. [7] new subscriptions use [grok build pricing](https://dusk.bot/ai-plans/cursor). [8]
- **windsurf** became devin desktop. the editor remains, alongside a view for managing local and cloud work. [11] desktop code mode can edit workspace files immediately. devin cli normally asks before editing. [12] [70]
- **gemini cli.** google moved free individual access and google ai pro and ultra subscriptions to antigravity cli. eligible code assist customers can keep using gemini cli. [71]
- **roo code.** the team shut down the extension and archived its repository. [44] the shutdown also covered roo code cloud and router. the team recommends cline as an open source replacement for the extension. [26] cline still supports local models without an account. [45]

## questions

### do i need to pay for opencode go if i already have chatgpt plus?

no. connect openai in opencode and choose **sign in with chatgpt**. requests then count against your chatgpt plan. [14] go is a separate subscription with its own model selection and allowance. [13] opencode publishes its code under the mit licence. [28] compare [open source coding agents](https://dusk.bot/guides/open-source-ai-coding-agent) if you want to change the tool itself.

### why did i hit my codex limit after only a few messages?

openai counts the work behind each request. a large input or a task with many steps can use more of your allowance. [5] as of 29 december 2026, openai is rolling out shared usage to plus accounts. once it reaches yours, higher reasoning in chatgpt can spend the same allowance as codex. [5]

### does google ai pro include antigravity on my work account?

the personal google ai pro subscription requires a personal gmail account in a supported country. you must be 18 or older. [27] ask your administrator about access through a managed work account. paid personal pro includes claude models, while trial access can differ. [9]

### can a coding assistant change files outside my project?

yes. opencode allows outside edits by default. set its `external_directory` permission to `ask` and restrict shell commands separately. [25] antigravity cli can approve some edits in other repositories automatically. switch to `default` mode for a review before file changes. [10] keep a separate copy of anything git doesn't track.

## sources

1. [anthropic on planning, refactoring and testing in claude code](https://code.claude.com/docs/en/common-workflows), checked 29 december 2026
2. [github copilot plans, model choices and included features](https://github.com/features/copilot/plans), checked 29 december 2026
3. [openai on us dollar prices, codex access and models with chatgpt go and plus](https://learn.chatgpt.com/docs/pricing), checked 29 december 2026
4. [anthropic on choosing opus or sonnet in claude code](https://code.claude.com/docs/en/model-config), checked 29 december 2026
5. [openai on shared usage, task size and plus limits](https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex), checked 29 december 2026
6. [github on individual ai credits, chat and code completions](https://docs.github.com/en/copilot/concepts/billing/usage-based-billing-for-individuals), checked 29 december 2026
7. [spacexsi on cursor becoming grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
8. [grok build on included models, plan differences and prepaid credit](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
9. [google on antigravity us prices, paid models and trial differences](https://antigravity.google/pricing/), checked 29 december 2026
10. [google on antigravity cli defaults, windows requirements and outside file edits](https://antigravity.google/docs/cli/modes/), checked 29 december 2026
11. [cognition on windsurf becoming devin desktop](https://devin.ai/blog/windsurf-is-now-devin-desktop), checked 29 december 2026
12. [cognition on devin desktop code mode and command approvals](https://docs.devin.ai/desktop/devin-local/modes), checked 29 december 2026
13. [opencode go models, allowances and billing](https://opencode.ai/docs/console/go/), checked 29 december 2026
14. [opencode on chatgpt subscriptions and local ollama models](https://opencode.ai/docs/providers/), checked 29 december 2026
15. [anthropic's published terminal-bench results and effort settings](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), checked 29 december 2026
16. [anthropic on how an agent harness affects evaluation scores](https://www.anthropic.com/research/demystifying-evals-for-ai-agents), checked 29 december 2026
17. [github on review effort, average credit costs and actions minutes](https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review), checked 29 december 2026
18. [github on requesting a copilot review and required approvals](https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review), checked 29 december 2026
19. [openai on requesting codex reviews in github](https://learn.chatgpt.com/docs/third-party/github), checked 29 december 2026
20. [openai on native windows and linux sandboxing](https://learn.chatgpt.com/docs/sandboxing), checked 29 december 2026
21. [anthropic on claude code transcripts, network traffic and training](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
22. [github on individual copilot data use and training preferences](https://github.com/features/copilot), checked 29 december 2026
23. [ollama on local inference and disabling cloud features](https://docs.ollama.com/faq), checked 29 december 2026
24. [opencode on its local database location](https://opencode.ai/docs/troubleshooting/), checked 29 december 2026
25. [opencode on shell access and permissions outside the project](https://opencode.ai/docs/permissions/), checked 29 december 2026
26. [roo code's shutdown notice and recommendation to move to cline](https://raw.githubusercontent.com/RooCodeInc/Roo-Code-Docs/main/docs/sunset.md), checked 29 december 2026
27. [google on antigravity age, country and account requirements](https://antigravity.google/docs/faq/), checked 29 december 2026
28. [opencode's mit licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 29 december 2026
29. [anthropic's training defaults for individual claude plans](https://claude.com/pricing), checked 29 december 2026
30. [cognition on devin allowances and additional usage charges](https://devin.ai/pricing), checked 29 december 2026
31. [google on antigravity cli sandbox settings, network access and command approvals](https://antigravity.google/docs/sandbox/), checked 29 december 2026
32. [kiro on planning changes and breaking specifications into implementation tasks](https://kiro.dev/docs/specs/), checked 29 december 2026
33. [openai on where it stores consumer content](https://help.openai.com/en/articles/7039943-how-openai-handles-data-in-consumer-services), checked 29 december 2026
34. [openai on opting out of training for personal codex tasks](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 29 december 2026
35. [github on personal data storage and international transfers](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), checked 29 december 2026
36. [google's antigravity terms on storing interactions, training and required telemetry](https://antigravity.google/terms/), checked 29 december 2026
37. [google on processing personal information across countries](https://policies.google.com/privacy?hl=en-US), checked 29 december 2026
38. [google on antigravity telemetry and model improvement settings](https://antigravity.google/docs/settings/), checked 29 december 2026
39. [cursor's data use policy on encrypted file caching and training with privacy mode off](https://cursor.com/data-use), checked 29 december 2026
40. [cursor's privacy policy on where it processes personal data](https://cursor.com/privacy), checked 29 december 2026
41. [grok build on enabling privacy mode and excluding code from training](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy), checked 29 december 2026
42. [cognition on devin personal data storage and international transfers](https://cognition.com/legal/privacy-policy), checked 29 december 2026
43. [cognition's platform terms on software restrictions, model training and the paid plan opt-out](https://cognition.com/legal/platform-terms-of-service), checked 29 december 2026
44. [roo code's archived repository and extension shutdown notice](https://github.com/RooCodeInc/Roo-Code), checked 29 december 2026
45. [cline on closing account signups, its open source licence and local models](https://cline.bot/), checked 29 december 2026
46. [anthropic's claude code software licence](https://raw.githubusercontent.com/anthropics/claude-code/main/LICENSE.md), checked 29 december 2026
47. [openai on the apache 2.0 licence for codex cli](https://raw.githubusercontent.com/openai/codex/main/README.md), checked 29 december 2026
48. [github's copilot cli licence and restrictions on modification](https://raw.githubusercontent.com/github/copilot-cli/main/LICENSE.md), checked 29 december 2026
49. [cursor's terms on copying and modifying the editor](https://cursor.com/terms-of-service), checked 29 december 2026
50. [google's software licence for downloadable applications](https://policies.google.com/terms?hl=en-US), checked 29 december 2026
51. [jetbrains on how junie plans and implements code changes](https://junie.jetbrains.com/), checked 29 december 2026
52. [zed on edit predictions and code suggestions as you type](https://zed.dev/docs/ai/edit-prediction), checked 29 december 2026
53. [github docs: plans for copilot](https://docs.github.com/en/copilot/get-started/plans), checked 31 december 2026
54. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
55. [claude code docs: permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
56. [codex docs: codex cloud](https://learn.chatgpt.com/docs/cloud), checked 28 december 2026
57. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
58. [github on copilot pro's base credits and variable monthly flex allotment](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing), checked 29 december 2026
59. [github docs: copilot in the cloud](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent), checked 28 december 2026
60. [github docs: allowing tools in copilot cli](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools), checked 28 december 2026
61. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 31 december 2026
62. [grok plans and pricing](https://grok.com/pricing), checked 31 december 2026
63. [grok build docs: permissions](https://docs.grok.com/build/features/permissions), checked 28 december 2026
64. [google on antigravity quotas for paid google ai pro accounts](https://antigravity.google/docs/plans/), checked 29 december 2026
65. [devin docs: desktop models](https://docs.devin.ai/desktop/models), checked 28 december 2026
66. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
67. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026
68. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 31 december 2026
69. [claude code docs: sandboxing](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
70. [devin docs: cli permissions](https://docs.devin.ai/cli/reference/permissions), checked 28 december 2026
71. [gemini cli readme](https://github.com/google-gemini/gemini-cli), checked 31 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**claude.md vs agents.md** one set of rules, no symlink needed.](https://dusk.bot/guides/claude-md-vs-agents-md)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
