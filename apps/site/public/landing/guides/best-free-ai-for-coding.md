---
title: "Best free AI for coding by task and usage limit"
description: "Compare free coding tools by model, reset time, card requirements and training policy. See how to activate Copilot Student and avoid extra charges."
url: https://dusk.bot/guides/best-free-ai-for-coding
---

# what's the best free ai for coding?

in vs code, pick github copilot free for built-in suggestions, capped at 2,000 a month. [43] [53]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-free-ai-for-coding#how-made)

for uncapped tab completions, choose devin free or google antigravity free in its standalone ide. [54] [5] copilot needs no card. [2] github limits chat and agent use separately without publishing a request count. [1] [2] for terminal work, choose junie lite with a jetbrains account. [14]

## how much coding can i do on each free plan?

copilot caps code completions by the month. [1] antigravity's weekly quota depends on how much work its agent does. [5]

as of 29 december 2026, we compared the makers' prices, limits and coding features. we used licence terms where they affect training, as in jetbrains air. [15] nobody here ran the tools side by side.

we start with suggestions as you type. copilot comes built into vs code. [43] for a switch to another editor, we chose antigravity and devin for uncapped tab completions. [5] [54]

already using grok build (formerly cursor)? its free plan includes limited use of agent, chat and tab completions with grok and composer. [44] [55] keep it for occasional suggestions. consider switching if you run out of tab completions.

for agent work, we included recurring plans even when the maker gives no request count. kiro comes before junie lite because kiro publishes a monthly credit count. [56] [14] promotions and setups that need your own key or hardware come last.

an unspecified card requirement means the maker's plan page doesn't say. no published count doesn't guarantee uninterrupted use.

| coding tool | what's included and when it resets | model | card needed? | can your code train models? |
| --- | --- | --- | --- | --- |
| github copilot free [1] [2] [4] | 2,000 completions a month, limited chat and agent use [2]. chat and agent credits reset at midnight utc on the 1st of each month [1] | automatic selection | no | yes, opt out in copilot settings |
| google antigravity free [5] [6] [7] | uncapped tab completions in the standalone antigravity ide only. [5] agent quota that resets weekly [57] | gemini helium and gemini hydrogen [5] | unspecified | google uses interactions for improvement. opt out |
| devin free [12] [13] | uncapped tab completions and inline edits, light agent use [54]. daily and weekly resets [12] | swe-2 flash at medium, metered [58] | unspecified | yes, training opt-out on paid plans |
| chatgpt free [8] [9] | codex, in the desktop app only, limited [59]. see reset times in settings > usage | gpt-6 luna at standard speed, subject to rollout [8] | unspecified | yes, opt out in chatgpt |
| kiro free [10] [11] | 50 credits a month [56] | sonnet 4.5, haiku 4.5 and open models [60] | unspecified | yes, opt out in settings |
| junie lite [14] [15] | no published request count [14] or fixed reset time | gpt-6 luna [14] | no | air requires consent for generative model training |
| opencode and kilo [16] [17] [18] [19] [20] | rotating hosted models. kilo's limits vary by provider [19] | opencode has big pickle, for a limited time [17]. kilo has auto free | no for either | depends on the model. both have exceptions |
| zed with your own key [21] [22] [40] | editor included. your provider sets usage and resets | your provider's models | depends on provider | your provider's policy applies |
| ollama on your computer [23] [24] [31] [42] | local inference. no cloud quota to reset | a download such as codegemma | no for local use | no. local prompts stay on your computer |

see also: [ai for programming](https://dusk.bot/guides/best-ai-for-programming), [ai for students](https://dusk.bot/guides/best-ai-for-students), [cursor student discount](https://dusk.bot/guides/cursor-student-discount)

## which free coding assistant should i use to learn python?

**start with copilot in vs code and write your first attempt with suggestions paused.** [3] [25]

to get started, open **accounts** in vs code and sign in to github. eligible accounts without a plan get copilot free. [3] open copilot in the status bar and choose **snooze**. each press adds five minutes to the pause. [25]

say you're writing a function that finds the first repeated word. it catches `red red` but misses `red blue red`. select your function, right-click and choose **explain**. [26]

for a hint that leaves you something to work out, ask this instead.

```
my function misses a repeated word when another word comes between the two.
walk through red blue red using my code.
what does my loop remember after it reads blue?
let me write the fix.
```

then run your code with an empty list and a list where every word differs. decide what each should return before you run it.

## how do i get github copilot with my school email?

**apply for github education, then activate copilot student separately.** [28]

github asks for a personal account, current enrollment and proof you're studying toward a degree or diploma. high school counts. [27] you must be 13 or older. [39] some countries set a higher minimum. [39]

1. open **education benefits** in github settings and choose **start an application**. [27]
2. verify your academic email if github asks. a school id with your current enrollment date can help prove your status. [27]
3. after approval, return to **education benefits**. choose **learn more** under the free developer resources and activate copilot student. [28]

if you see a paid checkout, leave it there. github says the benefit can take several days to appear. contact github support if it still hasn't arrived. [28]

copilot student gives you no monthly cap on code completions. [1] chat still draws on an allowance, and github picks the model automatically. [1]

## what's a good free coding tool for the terminal?

**pick junie lite for routine edits if you want to save your copilot credits for chat.** [14] [1]

copilot free includes copilot cli and agent mode. [2] copilot cli draws on the same ai credits as copilot chat. [1] junie lite uses your jetbrains account and leaves those credits untouched. [14]

in junie cli, sign in with your jetbrains account. run `/model` and choose **junie lite**. an api key won't give you lite access. [14] jetbrains describes normal use as "virtually unlimited", but requests stop when the model reaches capacity. [14]

for antigravity, use a personal google account from a supported country. google requires you to be 18 or older. [6]

run `/usage` in your antigravity session before starting a long job. the [antigravity plan guide](https://dusk.bot/ai-plans/antigravity) explains the reset timers. complex tasks with several steps use more of your allowance than a short question. [5]

## which files can a terminal agent change without asking?

**keep a backup somewhere the agent can't reach.** here's what the default permissions allow.

- **junie cli** can edit ordinary project files. it asks before changing protected files, writing outside the project or running most terminal commands. [45] [46] reverting an edit also rolls back later changes. preview the changes first. [49]
- **opencode** in build mode can edit files outside your project without asking. its shell runs with your account's file, process and network permissions. that includes deleting files your account can delete. [47] undo needs a git repository and won't restore files outside the active directory. [50]
- **kilo cli** can edit, copy and move project files without asking. it asks before accessing outside paths or running shell commands beyond its allowlist. [48] without a saved checkpoint, rewinding the chat leaves file changes in place. [51]

## how do i make my free coding allowance last longer?

**give the assistant the failing example before asking it to search your whole project.** longer conversations and extra files can consume more of your allowance. [1] [12]

instead of asking it to fix your entire import script, paste the failing row and the function that reads it. include the exact error and what you expected. ask for the smallest change that handles that row.

- **copilot.** open the status dashboard in vs code to see how much you've used. [3] save chat for explanations. ordinary completions don't spend ai credits. [1]
- **kiro.** a credit measures work. a simple prompt can use less than one credit. a complex prompt usually costs more than one. [10]
- **devin desktop.** look at the usage meter before starting another task. a daily reset won't help if you've spent the weekly allowance. [12]
- **codex.** open the usage dashboard for your account's reset time. openai's published message estimates for plus don't describe the free plan. [8]

## can i use a coding ai offline with private code?

**run codegemma locally through ollama if the code needs to stay on your computer.** ollama says it doesn't receive local prompts or answers. [24]

ollama's terms require you to be 18 or older. [61] install ollama, choose a local model during setup and download it while you're online. [23]

ollama lists codegemma's last update as two years ago. [31] its 8k context window makes it a better fit for short functions than a whole project. [31]

we chose codegemma because its 5.0 gb download is smaller than `gemma4:e2b` in ollama's quickstart. [31] [23] codegemma's `code` variant specializes in filling gaps using the lines you've written on either side. [31]

for explanations, run the `instruct` variant. the first run needs an internet connection if you haven't downloaded it yet. [52] [23]

```
ollama run codegemma:instruct
```

once the model loads, disconnect from the internet and ask it to explain a short function. for a local-only setup, set `OLLAMA_NO_CLOUD=1` in ollama's environment and restart ollama. that also switches off its web search. [24]

prefer an editor? with ollama running, select the downloaded model in zed's model menu. [32] keep other cloud features off if the project must stay offline.

zed asks ollama for 4,096 tokens by default. [62] a larger window needs more memory. [23] to use codegemma's full window, set `context_window` under `language_models.ollama` to 8192. [62] the [local hardware guide](https://dusk.bot/guides/best-computer-for-local-ai) covers memory requirements.

## which free tools can use my code for training?

**copilot free and personal chatgpt let you opt out of model training.** [4] [9]

kiro free also lets you opt out under **telemetry and content**. [11]

- in github's copilot settings, set **allow github to use my data for ai model training** to **disabled**. [4] in chatgpt, turn off **improve the model for everyone** under **data controls**. this also covers new codex conversations. [9]
- in the kiro editor, open **settings**, **user**, **application**, then **telemetry and content**. turn off **content collection for service improvement**. usage analytics has a separate switch. aws stores free account prompts and responses in northern virginia. [11]
- google can use antigravity interactions to improve its machine learning systems. reviewers can see them. change your preference in settings. [7] cognition reserves devin's training opt-out for paying customers. [13]

opencode hosts its listed models in the us and eu. big pickle may use collected data for improvement. [17] kilo's auto free can send prompts to providers that log them. keep confidential code out. [19] [20]

jetbrains air requires express agreement to train generative language models on your inputs. [15] separate editor analytics depend on your licence. a noncommercial licence can allow detailed code collection by default. [41]

opting out still leaves a hosted service processing your request. github and openai can store personal data in the us and elsewhere. [34] [35] google and cognition also process data across countries. [36] [37] kilo keeps personal information in germany and the us, with some data on global networks. [38]

## how do i avoid a surprise bill?

**start without a card or a paid api key. leave extra spending off.** copilot free and junie lite both offer a cardless start. [2] [14]

**github.** if you previously enabled extra usage, open **billing**, then **budgets and alerts**. edit the ai credits budget and set additional spending to $0. [30] [1] select **stop usage when budget limit is reached** where available. an email alert alone won't stop spending. [30]

**kilo.** choosing **auto free** for chat leaves a separate model doing background work. even naming a session can use credits. in the vs code extension, open **settings**, then **models**, and choose a free model for the small model too. [19]

**zed.** the editor accepts your own key. the provider can bill that key directly. [21] [40] use a local model if you have no budget for those calls. [32]

## questions

### does claude's free plan include claude code?

no. anthropic excludes claude code from its free chat plan. [33] installing the command-line tool doesn't give you model access. see [how to try claude code without paying](https://dusk.bot/guides/use-claude-code-free) for the other routes.

### can students get more free coding credits outside github?

yes. kiro students offers 1,000 credits a month for a year without a card. [29] you must be 18 or older and attend a participating university. [29] open **students** in kiro settings and select your university to verify through sheerid. upgrading to a paid plan ends the student benefit permanently. [29]

### can i use a free ai coding assistant without signing up?

opencode includes hosted models that work without an account. [16] its free chat models require opencode, and individual offers can end. [17] the [open source coding agent guide](https://dusk.bot/guides/open-source-ai-coding-agent) explains what you can keep running when a hosted offer disappears.

### which coding tools can i use if i'm still in high school?

start with github education if you meet its eligibility requirements. [27] [39] chatgpt requires you to be at least 13 or the minimum age your country requires to consent to using the service. [63] anyone under 18 needs a parent or guardian's permission. [64]

antigravity and ollama require you to be 18 or older. [6] [61] kiro students has the same minimum age. [29]

cognition gives conflicting minimum ages for devin. its platform terms say 13 or older, while its privacy policy says 18 or older. [13] [37] ask cognition which applies before signing up. kilo's minimum is 18 or the age of majority where you live, whichever is higher. [65]

## sources

1. [github on completion allowances, chat credits and monthly resets](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing), checked 29 december 2026
2. [github copilot plans and card requirements](https://github.com/features/copilot/plans), checked 29 december 2026
3. [microsoft on signing in to copilot and viewing usage in vs code](https://code.visualstudio.com/docs/setup/copilot), checked 29 december 2026
4. [github on disabling model training for individual copilot accounts](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 29 december 2026
5. [google on antigravity quotas, models and the usage command](https://antigravity.google/docs/plans/), checked 29 december 2026
6. [google on antigravity account, age and country requirements](https://antigravity.google/docs/faq/), checked 29 december 2026
7. [google antigravity terms on interaction data and human review](https://antigravity.google/terms/), checked 29 december 2026
8. [openai on codex access by plan and where to find reset times](https://learn.chatgpt.com/docs/pricing), checked 29 december 2026
9. [openai on training preferences for personal chatgpt and codex accounts](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 29 december 2026
10. [kiro on how prompts consume credits and what happens at the free limit](https://kiro.dev/docs/billing/related-questions/), checked 29 december 2026
11. [aws on kiro training data, storage regions and opt-out settings](https://kiro.dev/docs/privacy-and-security/data-protection/), checked 29 december 2026
12. [devin desktop on daily and weekly allowances and the usage meter](https://docs.devin.ai/desktop/accounts/quota), checked 29 december 2026
13. [cognition platform terms on minimum age, customer data and paid training opt-outs](https://cognition.com/legal/platform-terms-of-service), checked 29 december 2026
14. [jetbrains on selecting junie lite and what happens at capacity](https://junie.jetbrains.com/docs/junie-lite.html), checked 29 december 2026
15. [jetbrains air terms on generative model training and consent](https://www.jetbrains.com/legal/docs/terms/jetbrains-ai-platform/), checked 29 december 2026
16. [opencode on starting with hosted models without an account](https://opencode.ai/), checked 29 december 2026
17. [opencode on temporary model offers, hosting and training exceptions](https://opencode.ai/docs/console/models/), checked 29 december 2026
18. [kilo on its free model catalogue and cardless signup](https://kilo.ai/landing/free-models), checked 29 december 2026
19. [kilo on auto free, provider limits and background model charges](https://kilo.ai/docs/getting-started/using-kilo-for-free), checked 29 december 2026
20. [kilo on free model selection and possible training use](https://kilo.ai/docs/desktop/quickstart), checked 29 december 2026
21. [zed on the free personal editor and access through your own api keys](https://zed.dev/pricing), checked 29 december 2026
22. [zed on which provider receives requests and applies its data policy](https://zed.dev/docs/ai/privacy-and-security), checked 29 december 2026
23. [ollama on choosing a local model during setup and memory requirements](https://docs.ollama.com/quickstart), checked 29 december 2026
24. [ollama on local prompts and disabling cloud features](https://docs.ollama.com/faq), checked 29 december 2026
25. [microsoft on pausing inline suggestions in vs code](https://code.visualstudio.com/docs/editing/ai-powered-suggestions), checked 29 december 2026
26. [microsoft on explaining a selection of code in vs code](https://code.visualstudio.com/docs/editing/copilot-smart-actions), checked 29 december 2026
27. [github education on student eligibility, academic email and proof of enrollment](https://docs.github.com/en/education/about-github-education/github-education-for-students/apply-to-github-education-as-a-student), checked 29 december 2026
28. [github on activating copilot student after verification and avoiding paid checkout](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students), checked 29 december 2026
29. [kiro on eligible universities, verification and the end of student benefits](https://kiro.dev/students/), checked 29 december 2026
30. [github on setting a spending limit that stops usage](https://docs.github.com/en/billing/how-tos/set-up-budgets), checked 29 december 2026
31. [ollama on downloading and running codegemma](https://ollama.com/library/codegemma), checked 29 december 2026
32. [zed on discovering local ollama models and setting their context length](https://zed.dev/docs/ai/use-a-local-model), checked 29 december 2026
33. [anthropic on the accounts that include claude code](https://code.claude.com/docs/en/setup), checked 29 december 2026
34. [github on where it stores and processes personal data](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), checked 29 december 2026
35. [openai on international processing and storage of personal data](https://openai.com/policies/privacy-policy/), checked 29 december 2026
36. [google on international data processing](https://policies.google.com/privacy), checked 29 december 2026
37. [cognition privacy policy on minimum age and international data processing](https://cognition.com/legal/privacy-policy), checked 29 december 2026
38. [kilo on personal information storage in germany and the us](https://kilo.ai/privacy), checked 29 december 2026
39. [github on account age requirements outside the us](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service), checked 29 december 2026
40. [zed on using a separately billed model provider](https://zed.dev/docs/ai/use-api-access), checked 29 december 2026
41. [jetbrains on detailed code collection by editor licence](https://www.jetbrains.com/legal/docs/terms/product_data_collection/), checked 29 december 2026
42. [ollama on local access without authentication and when sign-in is required](https://docs.ollama.com/api/authentication), checked 29 december 2026
43. [microsoft on copilot chat and inline suggestions built into vs code](https://code.visualstudio.com/updates/v1_116), checked 29 december 2026
44. [spacexsi on cursor becoming grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
45. [jetbrains on junie cli command approvals and edits outside the project](https://junie.jetbrains.com/docs/junie-cli.html), checked 29 december 2026
46. [jetbrains on protected project files and permissions for outside edits](https://junie.jetbrains.com/docs/action-allowlist-junie-cli.html), checked 29 december 2026
47. [opencode on default build permissions, external files and shell access](https://opencode.ai/docs/permissions/), checked 29 december 2026
48. [kilo on default file permissions and which shell commands run without approval](https://kilo.ai/docs/getting-started/settings/auto-approving-actions), checked 29 december 2026
49. [jetbrains on previewing a revert and which later changes it includes](https://junie.jetbrains.com/docs/slash-commands.html), checked 29 december 2026
50. [opencode on which files snapshots can restore and when git is required](https://opencode.ai/docs/snapshots/), checked 29 december 2026
51. [kilo on checkpoints and file recovery when rewinding a conversation](https://kilo.ai/docs/code-with-ai/features/checkpoints), checked 29 december 2026
52. [ollama on the codegemma instruct variant and its chat command](https://ollama.com/library/codegemma:instruct), checked 29 december 2026
53. [github docs: plans for copilot](https://docs.github.com/en/copilot/get-started/plans), checked 31 december 2026
54. [devin on what the free plan includes](https://devin.ai/pricing), checked 29 december 2026
55. [grok build on free plan features and usage limits](https://docs.grok.com/build/agents-window/help/account-and-billing/pricing), checked 29 december 2026
56. [kiro on the recurring free allowance](https://kiro.dev/docs/billing/), checked 29 december 2026
57. [google on the individual antigravity allowance](https://antigravity.google/pricing/), checked 29 december 2026
58. [devin on the free plan's access to swe-2 flash](https://docs.devin.ai/desktop/models), checked 29 december 2026
59. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
60. [kiro on models available to free accounts](https://kiro.dev/faq/), checked 29 december 2026
61. [ollama on eligibility to use its services](https://ollama.com/terms), checked 29 december 2026
62. [zed on the default context length sent to ollama](https://zed.dev/docs/ai/use-a-local-model.md), checked 29 december 2026
63. [openai: minimum age for a personal account](https://openai.com/policies/row-terms-of-use/), checked 29 december 2026
64. [openai: when a parent or guardian must give permission](https://openai.com/policies/terms-of-use/), checked 29 december 2026
65. [kilo on account eligibility](https://kilo.ai/terms), checked 29 december 2026

## read next

- [**how much does github copilot cost?** when extra credits cost less than pro+.](https://dusk.bot/ai-plans/github-copilot)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**microsoft copilot vs chatgpt** start with where your files live.](https://dusk.bot/vs/copilot-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
