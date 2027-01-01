---
title: "GitHub Copilot vs Microsoft Copilot plans and prices"
description: "Find out which Copilot you pay for, which account to sign in with and why the Code tab in Microsoft Copilot can connect to GitHub."
url: https://dusk.bot/vs/github-copilot-vs-microsoft-copilot
---

# is github copilot the same as microsoft copilot?

no, paying for github copilot doesn't give you microsoft 365 copilot or vice versa. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot#how-made)

for code suggestions in your editor, sign in with the github account that has access. [2] [3] for help drafting a report in word or summarizing email in outlook, use microsoft copilot with an eligible microsoft 365 plan. [5]

## the short version

### pick github copilot if

- you want to hand over a github issue and get a pull request back for review. [2]
- you want to customize copilot's responses with instructions from your repository. [2] [3]

### pick microsoft copilot if

- you want help making sense of the figures in an excel workbook. [5]
- you want to ask about a conversation you have open in teams. [1]

see also: [microsoft copilot status](https://dusk.bot/status/microsoft-copilot)

## what does each copilot plan cover?

|  | GitHub Copilot | Microsoft Copilot |
| --- | --- | --- |
| what it's for [2] [5] | writing, explaining and reviewing code | questions, documents, email and spreadsheets |
| where it runs [3] [4] | editor, terminal, github website and mobile app | web, desktop, mobile and microsoft 365 apps |
| account [2] [4] | github account with a plan or work seat | personal microsoft account or work or school login |
| without paying [3] [5] | copilot free for eligible individual developers | limited personal chat, or copilot chat (basic) at no extra cost with eligible microsoft 365 work licenses [1] |
| regular monthly price for individuals in the us [3] [5] | github copilot pro $10. pro+ and max cost more | microsoft 365 personal from $9.99 |
| monthly price at work [3] | business $19 per seat or enterprise $39 per seat on github enterprise cloud. unavailable on github enterprise server | microsoft 365 copilot add-on, enterprise: $30 per user per month, paid yearly. your office apps need their own license [7] [10] |
| what a work license adds [3] [1] | central access controls and policies on business and enterprise | full copilot in office apps with the premium license |
| data it can use [2] [1] | code, repository history, issues and pull requests | web, files and permitted work data, depending on license |

see also: [copilot vs chatgpt](https://dusk.bot/vs/copilot-vs-chatgpt), [does copilot use chatgpt?](https://dusk.bot/guides/does-copilot-use-chatgpt), [codex vs copilot](https://dusk.bot/vs/codex-vs-copilot)

## why does copilot work in outlook but not in my editor?

**if your employer pays for github copilot, your github admin has to assign you a seat.** [2] even an enterprise license that includes access requires that step. [2] if you have your own plan, sign in with the github account that holds it. [2]

open [your github copilot settings](https://github.com/settings/copilot). look for **get copilot from an organization** and request access there. [2] if the option is missing, ask your organization or enterprise admin. [2]

once you have a seat, sign in to your editor with that github account. [2] open [your copilot features](https://github.com/settings/copilot/features) to see what's available. [2] your admin can restrict features or exclude files from copilot. [2]

see also: [when github last had trouble](https://dusk.bot/status/github)

## why can microsoft copilot read an email but miss a work file?

**the difference is whether you have to bring the file to chat.** [1]

first, look beside your profile in the navigation pane. the label says **work or personal**. [4] for company work, sign in with your microsoft entra account. [1]

both basic licenses let you attach a file or ask about open content in outlook and teams. [1] neither gives chat automatic access to your organization's files through microsoft graph. [1]

with **m365 copilot (premium)**, copilot can find work content automatically, within your permissions. [1] if word itself is missing copilot, compare the microsoft 365 license labels. copilot chat (basic) leaves word out, while m365 copilot (basic) includes limited access. [1]

## is the code tab in microsoft copilot github copilot?

**no. microsoft's copilot code can connect to github and work with branches and pull requests.** [6]

that connection doesn't grant a github copilot seat. [1] [2]

microsoft launched the personal preview in the us and canada for microsoft 365 premium and pro subscribers. [6] participants in the windows insider program get access first. [6] microsoft is rolling it out gradually on windows and macos. [6]

sign in with the personal microsoft account that has the subscription. [6] open the microsoft copilot desktop app. choose **code in the tab switcher on the left**. [6]

review requests before code runs commands, connects to the internet or changes files. [6] check for personal information before attaching a spreadsheet. [6] you can ask for a dashboard and edit the files it creates. [6]

code and cowork share a weekly allowance on those plans. [6] to see what's left, open your microsoft account and choose **services & subscriptions**. [5]

see also: [cancel copilot](https://dusk.bot/guides/cancel-copilot-subscription)

## what can cost extra after you buy a work license?

**ask which tasks draw on a budget before you approve the seat.**

github copilot business contributes 1,900 ai credits per seat each month. enterprise contributes 3,900. [3] the team shares them. github charges $0.01 usd per ai credit beyond the pool. [3]

agent mode, code review, copilot in the cloud, copilot cli and the copilot app spend github ai credits. [9] so does copilot chat. [9] inline suggestions don't spend those credits. [3]

eligible enterprises can choose **copilot access**. they can't mix it with business or enterprise seats. [3] there's no seat charge for github enterprise cloud license holders. [3] copilot standalone costs $10 per user per month. [3]

neither option includes credits. github bills metered usage from the first use. [3] compare the [github copilot plans](https://dusk.bot/ai-plans/github-copilot) before choosing a budget.

at work, microsoft offers copilot code through usage-based billing. [1] if you see **request access**, ask your admin about the spending policy for your account. [1] admins can manage those charges under **cost management** in the microsoft 365 admin center. [11]

## what happens to my code and work chats?

**paying for github copilot pro doesn't keep your code out of training. switch it off yourself.** [8]

on copilot free, pro, pro+ and max, github may train on your inputs, outputs, code snippets and context unless you opt out. [8] open your profile picture, then **Copilot settings**. set **Allow GitHub to use my data for AI model training** to **Disabled**. [8]

github doesn't train on business or enterprise data. students and teachers with free pro through github education aren't affected. [8]

on the microsoft side, work or school copilot chats aren't used for model training. [12] for eu users, microsoft keeps traffic within its eu data boundary. elsewhere, it can send requests to other regions for processing. [1]

on github copilot, anthropic keeps prompts and outputs by default for safety screening with claude fable 5.1, fable 5.2 and opus 5.6. [3] some business and enterprise customers can qualify for zero data retention. [3] ask your github account team about eligibility before sending sensitive code. [3]

## someone asked for copilot. what should an admin ask?

**send these three questions before assigning a license.**

1. which app do you want to open, and what should copilot do there?
2. which github username or microsoft work address needs access?
3. what should it be able to read, and who can approve any usage charges?

if the request is for microsoft 365, look for an existing entitlement first. microsoft 365 e7 includes copilot. [7] microsoft also sells it separately, but the person still needs licenses for the apps they plan to use. [7]

for a github request, a useful reply is `i need github copilot in vs code to review changes in our repository. can you confirm which github account has my seat?`

## how we checked

we read github's and microsoft's product, support and licensing pages on 29 december 2026. we compared access for the same person at home and at work. individual prices exclude first-month offers. the microsoft enterprise price uses the monthly rate for yearly payment.

## questions

### how much coding can i do on github copilot free?

you get 2,000 code completions a month and a limited allowance of ai credits. [3] for code review, the free plan offers **review selection** in vs code. [3] github reserves the free plan for individuals without copilot access through an organization or enterprise. [3]

### do i need microsoft 365 copilot to use copilot studio?

no. microsoft licenses copilot studio independently. [1] choose studio if you want to build an agent that connects to business data and handles a process such as a help desk request. [1]

### does everyone on microsoft 365 family get copilot in word?

no. only the subscription owner gets the plan's copilot features in word, excel, powerpoint and outlook. [5] other family members need an eligible subscription of their own for those features. [5]

## sources

1. [microsoft learn, copilot licenses, work data and independently licensed products](https://learn.microsoft.com/en-us/copilot/overview), checked 29 december 2026
2. [github docs, what github copilot does and how to request a work seat](https://docs.github.com/en/copilot/get-started/what-is-github-copilot), checked 29 december 2026
3. [github docs, copilot plans, credit allowances and model policies](https://docs.github.com/en/copilot/get-started/plans), checked 29 december 2026
4. [microsoft support, copilot app accounts and sign-in options](https://support.microsoft.com/en-us/microsoft-365-copilot/what-is-microsoft-copilot-app), checked 29 december 2026
5. [microsoft, individual copilot plans, prices and family benefits](https://www.microsoft.com/en-us/copilot/pricing/individuals), checked 29 december 2026
6. [microsoft support, copilot code personal preview and github connections](https://support.microsoft.com/en-us/microsoft-365-copilot/get-started-with-copilot-code), checked 29 december 2026
7. [microsoft learn, copilot license options and app requirements](https://learn.microsoft.com/en-us/copilot/plan/copilot-license-options), checked 29 december 2026
8. [github docs, copilot settings and the model training switch](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 29 december 2026
9. [github, copilot plans and what spends ai credits](https://github.com/features/copilot/plans), checked 29 december 2026
10. [microsoft 365 copilot enterprise monthly price per user with yearly payment](https://www.microsoft.com/en-us/copilot/pricing/enterprise), checked 29 december 2026
11. [microsoft 365 admin center menu for copilot usage charges](https://www.microsoft.com/en-us/copilot/pricing/business), checked 29 december 2026
12. [microsoft: data protection in copilot chat](https://support.microsoft.com/en-us/privacy/data-protection-when-using-microsoft-365-copilot-chat-for-work-or-school), checked 28 december 2026

## read next

- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude vs copilot for word and excel** copilot can use claude in word and excel.](https://dusk.bot/vs/claude-vs-copilot)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
