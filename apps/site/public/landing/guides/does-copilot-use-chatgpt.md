---
title: "Does Copilot use ChatGPT? Models, memory and plans"
description: "See which GPT and Claude models Copilot uses, who keeps your chats and why your ChatGPT Plus subscription stays separate."
url: https://dusk.bot/guides/does-copilot-use-chatgpt
---

# does copilot use chatgpt?

**microsoft copilot and chatgpt are separate apps that use the same family of openai gpt models.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/does-copilot-use-chatgpt#how-made)

microsoft’s app can also use anthropic’s claude at work, enabled by default for most customers in commercial cloud unless an admin turns it off. [20] your chatgpt conversations, saved memories and plus subscription don’t carry over to copilot. [4] [5]

## what model does copilot use?

**the answer depends on which copilot you open and which account you use.** these are the model choices microsoft and github list as of 29 december 2026 for us users. a model on the list isn’t necessarily the one answering your next question. [3] [13]

| which copilot? | whose models? | who keeps your data? |
| --- | --- | --- |
| microsoft copilot, personal account on the free tier [6] [7] | microsoft, openai and other providers. microsoft doesn’t name a fixed gpt version for the free tier in its december guide. | microsoft keeps your copilot conversation history. the updated app keeps prompts, replies and file contents out of foundation model training. |
| microsoft 365 copilot at work [3] [8] | choices in cowork include openai’s gpt-6.2 sol and anthropic’s claude sonnet 5.5 and opus 5.6. your admin controls availability. | microsoft stores chat history with your organization’s microsoft 365 data. some claude choices also let anthropic retain prompts and replies. |
| github copilot for coding [9] [10] | options include openai’s gpt-6.3 astra, anthropic’s claude sonnet 5.6 and google’s gemini 4 carbon. | github holds cloud session records. on personal plans, sessions from its desktop app and command line save locally and sync to github by default. on business and enterprise, they stay local unless an admin sets **Store local sessions in the Cloud** to at least **View from cloud**. |

see also: [github copilot vs microsoft copilot](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot), [copilot for powerpoint](https://dusk.bot/guides/copilot-for-powerpoint)

## how can i tell which gpt model i’m using?

**look for the full model name. gpt-6.2 sol and gpt-6.2 astra are different models.** [2]

- **personal copilot.** microsoft’s 16 december 2026 description names the model providers. it doesn’t promise the same model for every personal chat. [6]
- **copilot chat at work.** open **Auto** at the top of chat to see your choices. left on automatic, copilot picks a model based on your request. [13] [14]
- **copilot cowork at work.** open **Model** in the conversation box. if you leave it on **Auto**, look for the model badge on the reply to see what cowork picked. [3] [15]
- **github copilot.** the free and student plans use automatic model selection. the [github copilot plans](https://dusk.bot/ai-plans/github-copilot) offer different model choices and credit allowances. [12]

on chatgpt plus or pro, select the model name in the message box. with chat and work together, select the name above the slider to stay on one model. [2]

there’s a catch with the latest release. on 17 december 2026, microsoft announced gpt-6.3 astra for eligible users in word, excel, powerpoint, cowork and copilot studio. the rollout to copilot chat started through frontier. microsoft bills astra by usage, and availability depends on your region and organization. [11]

## does chatgpt plus give me paid copilot features?

**no. your chatgpt plus allowance doesn’t carry over to copilot.** [4] a copilot or microsoft 365 subscription doesn’t give you chatgpt plus either.

openai does let you spend your chatgpt allowance in [some other apps](https://dusk.bot/guides/apps-that-use-your-ai-subscription). as of 29 december 2026, its partner list includes neither microsoft copilot nor github copilot. [4]

if you’ve paid and still see an upgrade button, look up the subscription before paying again.

- **chatgpt plus bought on the web.** open your profile → **Settings** → **Billing**. if the plan is missing, switch to your personal workspace and confirm which account you used to pay. [16]
- **copilot at work.** sign in with your work account on the web. scroll to the bottom of the home screen and read the label under your name. **M365 Copilot (Premium)** means your employer assigned the add-on license. [17]

if you’re deciding which subscription to keep, see [microsoft copilot vs chatgpt](https://dusk.bot/vs/copilot-vs-chatgpt).

see also: [cancel copilot](https://dusk.bot/guides/cancel-copilot-subscription)

## can copilot see my chatgpt chats or saved memories?

**no. using a gpt model doesn’t give copilot your chatgpt history or memories.** [4] [5]

even when you let a participating app use your chatgpt allowance, that permission doesn’t include access to your conversations or memories. [4]

copilot keeps its own preferences. sign in with your personal microsoft account in the updated copilot app on the web, desktop or mobile. open **Settings** → **Personalization** → **Manage** next to **Saved memories**. [18] turning off **Saved memories** leaves existing memories in place. to remove them all, select **Delete all memories**. [18]

if you want to continue a project in copilot, open the original chatgpt thread and ask for a short handover.

```
write a brief for someone taking over this task. include the goal, decisions we’ve made, preferences i gave you and what’s still open. leave out private details. flag anything you’re unsure about.
```

read the brief before pasting it into copilot. add the latest draft if you want edits to the wording. a summary won’t preserve every sentence.

## why do copilot and chatgpt give different answers with the same model?

**the words you type can be identical while the information reaching the model differs.** [6] [19]

personal copilot adds its own instructions and recent conversation history. it can also bring in web results. [6] chatgpt can draw on saved memories and earlier chats when you have memory turned on. [19]

at work, look at the controls above copilot chat. **Auto** controls the model. **Work IQ** controls whether copilot looks through work information you can access. [14]

here’s an invented example. you ask when a product ships. the project plan says friday. a later email moves shipping to monday. a chat that can read the email has a reason to give you a different date.

when you get conflicting answers, give both apps the same text you’re allowed to share. try this prompt in a new chat in each.

```
use only the text below. what is the latest confirmed shipping date? quote the sentence that supports your answer. if the dates conflict, explain which decision came later. if you can’t tell, say so.

[paste the relevant text here]
```

compare the quoted lines with the originals. that tells you more than comparing how confident the replies sound.

## why can’t copilot find a work file i can open?

**being able to open a file yourself doesn’t mean your copilot license includes automatic file search.** [13]

look at the label under your name on the copilot home screen. [17]

- **Copilot Chat (Basic)** or **M365 Copilot (Basic)**. attach the file to your prompt. you can also ask about content you have open in outlook or teams. [13]
- **M365 Copilot (Premium)**. on the web, check that **Work IQ** is on at the top of chat. name the file you want copilot to use. it can search work content you already have permission to read. [13] [14]

if the whole conversation is missing, look for **Work** under your profile and the green shield. personal and work chats stay separate even in the same copilot app. [5] [13]

## questions

### does openai receive my microsoft copilot prompts?

it depends on who runs the model. in copilot cowork at work, microsoft hosts gpt-6.2 sol at its regular speed. openai processes requests on microsoft’s behalf for sol’s **Fast** option and gpt-6.2 astra. [3] microsoft stores the conversation with your organization’s microsoft 365 data. [8]

microsoft’s rollout announcement doesn’t say who hosts gpt-6.3 astra. [11] its copilot overview doesn’t say who hosts the models in copilot chat at work. [13]

for personal copilot, microsoft names openai among its model providers. its transparency note doesn’t say which prompts openai receives. [6]

### can my employer read my microsoft 365 copilot chats?

authorized admins can search stored prompts and replies using microsoft purview. they can also set how long your organization keeps them. microsoft says it doesn’t use those stored conversations to train its foundation models. [8]

### what does the data retention warning in copilot cowork mean?

it means anthropic will keep data from that claude model. these models stay off by default until your admin opts in, even if other claude models are on. [3] [20] anthropic keeps most inputs and replies for up to 30 days under those terms. it can keep flagged content longer. [20]

### does github copilot use my code to train ai?

since 24 april 2026, github may use your inputs, outputs, code snippets, and associated context on free, pro, pro+ and max. [21] to opt out on the web, open your profile picture → **Copilot settings** → **Allow GitHub to use my data for AI model training** → **Disabled**. [21]

github excludes business and enterprise customer data from training. students and teachers receiving pro through github education are also exempt. [21]

## sources

1. [microsoft on gpt-6.2 sol and astra in copilot, 20 november 2026](https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/available-today-openais-gpt-6-2-sol-and-gpt-6-2-astra-in-microsoft-copilot/4574229), checked 29 december 2026
2. [openai on choosing a model in chatgpt](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 29 december 2026
3. [microsoft on copilot cowork models, hosting and data retention](https://learn.microsoft.com/en-us/copilot/cowork/cowork-models), checked 29 december 2026
4. [openai on chatgpt sign-in partners, plan access and memory](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 29 december 2026
5. [microsoft on copilot accounts, subscriptions and separate chat histories](https://copilot.microsoft.com), checked 29 december 2026
6. [microsoft’s transparency note for personal copilot, 16 december 2026](https://support.microsoft.com/en-us/privacy/microsoft-copilot/transparency-note), checked 29 december 2026
7. [microsoft on personal copilot activity history and model training](https://support.microsoft.com/en-us/privacy/microsoft-copilot/activity-history), checked 29 december 2026
8. [microsoft on work copilot data storage, administrator access and training](https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy), checked 29 december 2026
9. [github on who hosts each copilot model](https://docs.github.com/en/copilot/reference/ai-models/model-hosting), checked 29 december 2026
10. [github on local and cloud copilot session storage](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/session-data), checked 29 december 2026
11. [microsoft on the gpt-6.3 astra rollout and usage charges, 17 december 2026](https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/available-today-openais-gpt-6-3-astra-in-microsoft-copilot/4583376), checked 29 december 2026
12. [github copilot plans and model selection](https://docs.github.com/en/copilot/get-started/plans), checked 29 december 2026
13. [microsoft on copilot licenses, automatic model selection and work data](https://learn.microsoft.com/en-us/copilot/plan/copilot-overview), checked 29 december 2026
14. [microsoft on the work iq switch and model picker in copilot chat](https://support.microsoft.com/en-us/microsoft-365-copilot/get-started-with-microsoft-365-copilot-chat), checked 29 december 2026
15. [microsoft on access to copilot cowork at work](https://learn.microsoft.com/en-us/copilot/cowork/cowork-access), checked 29 december 2026
16. [openai on chatgpt plus benefits, billing and missing subscriptions](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 29 december 2026
17. [microsoft on finding your copilot license](https://support.microsoft.com/en-us/microsoft-365-copilot/what-copilot-license-do-i-have), checked 29 december 2026
18. [microsoft on memory and privacy controls in the updated personal copilot app](https://support.microsoft.com/en-us/privacy/microsoft-copilot/privacy-controls), checked 29 december 2026
19. [openai on saved memories and previous conversations in chatgpt](https://help.openai.com/en/articles/8590148-memory-in-chatgpt), checked 29 december 2026
20. [microsoft on claude models and anthropic data retention](https://learn.microsoft.com/en-us/copilot/implement/connect-to-ai-subprocessor), checked 29 december 2026
21. [github on copilot model training and personal privacy settings](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 29 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**how accurate is chatgpt?** one wrong date can spoil a good answer.](https://dusk.bot/guides/how-accurate-is-chatgpt)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**deepseek vs chatgpt: which should you use?** where your chats go and what one job costs.](https://dusk.bot/vs/deepseek-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
