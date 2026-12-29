---
title: "Codex vs Copilot when you already pay for ChatGPT"
description: "ChatGPT Plus covers Codex reviews on GitHub. Copilot Pro lets you assign issues to Codex. Using Copilot to sign in to the Codex extension takes Pro+ or Max."
url: https://dusk.bot/vs/codex-vs-copilot
---

# codex vs copilot for writing and reviewing code

pick codex to write code and review pull requests with chatgpt plus. [1] pick github copilot for suggestions as you type or to assign issues to agents. [13]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/codex-vs-copilot#how-made)

you don't need copilot for codex to post a review on github. [1] [3] in github's public preview, copilot pro can run openai's codex as a coding agent without a paid chatgpt plan. [2]

## the short version

### pick codex if

- you want to use your chatgpt allowance in both your editor and your terminal. [1] [14]
- you want github review comments limited to high-priority problems. [3]
- you want the terminal agent to start with network access off. [15]

### pick github copilot if

- you want autocomplete to keep working when you run out of copilot pro credits. [10]
- you want to choose between codex and claude when assigning a github issue. [2]
- you want to accept several suggested fixes in one commit from the pull request. [5]

see also: [claude code vs github copilot](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

## how do codex and github copilot compare?

|  | OpenAI Codex | GitHub Copilot |
| --- | --- | --- |
| where to give codex a task [1] [9] [2] | start a cloud task from your editor with chatgpt plus or pro | assign a github issue to codex on copilot pro, pro+ or max with partner agents enabled (preview) |
| codex in vs code [1] [2] | use chatgpt plus or pro to sign in to the codex extension | copilot sign-in for the codex extension requires pro+ or max |
| while you write [9] [6] | ask for an edit to selected code and see the changes beside your file | get suggestions as you type, up to a monthly limit on copilot free |
| where the code runs [16] [17] | your machine, or openai's cloud | your machine, or github's cloud |
| model choice in the terminal [18] [17] | openai models by default, others through custom providers | several makers, chosen from a list, or your own provider |
| before you commit [4] [12] [6] | review uncommitted changes in the terminal or editor | review uncommitted changes in vs code. copilot free covers selected code only |
| personal plans for github pull request reviews [1] [6] | chatgpt plus or pro | copilot student, pro, pro+ or max |
| where to request a github review [3] [5] | in a pull request comment after you enable reviews for the connected repository | under reviewers in the pull request sidebar |
| what the team sees [3] [4] [5] | high-priority findings on the pull request. a review in codex chat stays there until you share it | comments on the pull request, sometimes with edits you can apply directly |
| what a github review uses [1] [7] | openai counts github reviews as code review usage and local reviews as general usage | github ai credits for the review. gathering context on github's runners can also use actions minutes |

## do i need copilot if i have chatgpt plus?

no. with chatgpt plus you can start a change in your editor and hand it to codex cloud. [1] [9] you can open a pull request from there and have codex review it on github. [19] [3] to set up automatic reviews for a repository, you need push or admin access. [3]

openai is rolling out desktop access to codex on chatgpt free and go. among [individual codex plans](https://dusk.bot/ai-plans/codex), github reviews start at plus. [1]

sign in with chatgpt to use the allowance you already pay for. if you use an [openai api key](https://dusk.bot/ai-plans/api-or-plan), openai bills that work separately. [14] an api key alone doesn't cover github reviews. [1]

## can github copilot run codex?

yes. you can assign an issue to codex or pick codex in a repository's **agents** tab. codex can open a pull request and ask you to review the changes. [2] github offers gpt-5.3-codex and gpt-5.4 nano there. chatgpt plus includes newer models such as gpt-6.3 astra. [2] [1]

[github copilot](https://dusk.bot/ai-plans/github-copilot) includes partner agents on pro, pro+ and max. copilot student includes pull request reviews but leaves out partner agents. copilot free includes neither. [6]

if codex is missing from a personal repository, look under **partner agents** in your copilot cloud agent settings. [8] on business and enterprise, your organization controls access. [2]

there's a different rule in vs code. github reserves the codex extension's **sign in with copilot** option for pro+ and max. [2] if you have copilot pro and chatgpt plus, you can keep pro for github issues. sign in with chatgpt in the extension and skip the upgrade. [1] [14]

## where does each review a pull request?

codex and github copilot can both post reviews directly on the github pull request. [3] [5] want to look into a concern before you raise it with the author? open the pull request in codex's code review chat. you decide which findings to post. [4]

for a **codex** review your teammates can see, connect the repository and turn on code review in codex settings. leave this comment on the pull request. [3]

```
@codex review
```

codex flags only high-priority issues on github. you can add a concern to the same comment to focus the review. [3]

for **github copilot**, choose **request** beside copilot under **reviewers**. copilot can suggest an edit right on the line it flags. [5]

your teammates can read a reply to a copilot review comment. copilot can't. if you've enabled copilot code review and the cloud agent, **fix with copilot** lets you ask the agent to make the change. [5]

see also: [github copilot vs microsoft copilot](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot)

## whose credits does a review use?

a review you request through openai's github integration counts toward codex code review usage. ask codex to review the same change locally and the work counts toward your general allowance. [1]

github charges ai credits for copilot reviews and for tasks you assign to codex through copilot. both can also use github actions minutes. [2] [7] if you run out of credits on copilot pro, pro+ or max, you can wait for the monthly reset or set a budget for extra usage. [10]

for team reviews, github can bill the organization or the member. when github bills members, an automatic review counts against the pull request author's allowance. if a teammate requests the review manually, it counts against that teammate's allowance. [7]

## how we checked

plan details and the pull request comment come from the docs, read 28 december 2026. we compared openai's sign-in options with github's rules for partner agents and code review.

## questions

### can i use codex and copilot together in vs code?

yes. sign in to the codex extension with chatgpt plus for edits. [1] [9] if you don't get copilot through work, copilot free gives you a limited number of inline suggestions each month. [6] that combination lets you keep autocomplete without another paid plan.

### can i choose codex as the model for copilot code review?

no. github lets you choose the agent that writes the change. copilot code review uses its own mix of models, even when codex wrote the code. [2] [7]

### does copilot review every new commit on a pull request?

no, unless you or the repository owner turn on reviews for new pushes. for a fresh look at a fix, request another review beside copilot's name under **reviewers**. [5] [7]

### which terminal agent runs commands in a sandbox by default?

codex does. the sandbox limits where commands can write and blocks network access by default. [15] github copilot leaves local sandboxing off by default. until you turn it on, commands you approve can reach the same files and networks you can. [11]

## sources

1. [openai plans, codex access and what counts as code review](https://learn.chatgpt.com/docs/pricing), checked 28 december 2026
2. [github's codex agent, vs code sign-in and usage costs](https://docs.github.com/en/copilot/concepts/agent-capabilities/about-agents/about-third-party-coding-agents), checked 28 december 2026
3. [openai on requesting a codex review in github](https://learn.chatgpt.com/docs/third-party/github), checked 28 december 2026
4. [openai on reviewing changes in chat, the editor and the terminal](https://learn.chatgpt.com/docs/code-review), checked 28 december 2026
5. [github on requesting a copilot review and applying fixes](https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review), checked 28 december 2026
6. [github copilot plans and feature availability](https://docs.github.com/en/copilot/get-started/plans), checked 28 december 2026
7. [github on review billing, model choice and automatic reviews](https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review), checked 28 december 2026
8. [github on enabling partner agents for a personal account](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 28 december 2026
9. [openai on using the codex editor extension](https://learn.chatgpt.com/docs/codex/ide), checked 28 december 2026
10. [github on ai credits for individual copilot plans](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing), checked 28 december 2026
11. [github on the local copilot sandbox](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes), checked 28 december 2026
12. [github on reviewing changes in vs code](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review?tool=vscode), checked 28 december 2026
13. [github docs: what is copilot](https://docs.github.com/en/copilot/get-started/what-is-github-copilot), checked 28 december 2026
14. [codex docs: authentication](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
15. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
16. [codex docs: codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
17. [github docs: copilot cli](https://docs.github.com/en/copilot/concepts/agents/copilot-cli/about-copilot-cli), checked 28 december 2026
18. [codex docs: advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 28 december 2026
19. [codex docs: codex cloud](https://learn.chatgpt.com/docs/cloud), checked 28 december 2026

## read next

- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**copilot vs chatgpt for work and personal files** start with where your files live.](https://dusk.bot/vs/copilot-vs-chatgpt)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
