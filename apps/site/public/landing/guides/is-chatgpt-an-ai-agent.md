---
title: "Is ChatGPT an AI agent or a chatbot? How to tell"
description: "See which ChatGPT tools act for you, what replaced agent mode and how to revoke access. Try two prompts and see which one leaves a task you can cancel."
url: https://dusk.bot/guides/is-chatgpt-an-ai-agent
---

# is chatgpt an ai agent?

yes, openai says “chatgpt is an ai agent that you communicate with in natural language”. [19]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/is-chatgpt-an-ai-agent#how-made)

it acts as an agent when it chooses steps and uses tools, and as a chatbot when it only replies. [1] openai retired agent mode. describe the job in the message box, or select **work** first if you see separate tabs. [2]

## which chatgpt features can act for me?

even a written report can take several steps behind the scenes. [5] each row shows what chatgpt can do after your initial request. these are personal plans as of 29 december 2026. availability also depends on your region and which features have reached your account. [4]

| feature | answer or action? | personal plan | without asking again | where it stops |
| --- | --- | --- | --- | --- |
| plain chat [1] [3] [6] | answers | all plans | writes a reminder if you ask for wording only | nothing runs later unless you ask it to schedule a task |
| work on the web [2] [18] | creates files | plus or pro | turns uploaded notes into slides | can't open files directly on your computer |
| cloud browser [4] [18] | acts on websites | plus or pro where available | reads and clicks on approved sites | asks before a booking or payment |
| deep research [3] [5] | investigates, then answers | free and up, limited on free [3] | compares sources and follows up on findings | can read connected apps but can't change them during research |
| scheduled tasks [6] | acts later | all plans for timed tasks | runs your saved instructions on schedule | pauses if an action needs approval |
| dots [7] | works between chats | plus or pro, ages 18 and up in supported regions [7] | researches and remembers information from connected apps | needs permission to change app data |
| codex on desktop [8] [9] | changes code | free and up | edits project files and runs tests | edits outside the project can go to an ai reviewer |

see also: [autonomous ai agents](https://dusk.bot/guides/autonomous-ai-agent)

## where did the agent mode button go?

**as of 29 december 2026, you can start a task in the regular message box on plus and pro.** chat and work also share a conversation in eligible self-serve business workspaces. [2]

for a website task, paste the restaurant’s booking link and ask `find an outdoor table for saturday evening. show me the available times and stop before booking.` chatgpt can choose a connected app or its cloud browser. if it offers the browser, select the suggestion. [4]

for a research report, select **+ > deep research** before sending your question. if you still have separate tabs, look under **chat** for this one. [5]

if your screen still shows both tabs, see [what changed between chat and work](https://dusk.bot/vs/chatgpt-work-vs-chat).

see also: [agent vs agentic ai](https://dusk.bot/vs/ai-agent-vs-agentic-ai)

## how can i tell in two minutes whether chatgpt took action?

**look for a task you can cancel.** open chatgpt on the web and send these prompts in separate conversations. [6]

1. **ask for the wording.** `write a short reminder to pack an umbrella tomorrow. give me the wording only. don't schedule anything.`
2. **give it the job.** `create a one-time task for tomorrow morning. look up the forecast for leeds, england, and tell me whether to pack an umbrella for my walk to work.`
3. **open scheduled in the sidebar.** look for the new task and select its title to inspect the schedule. choose **delete** if you only wanted to see how it works. [6]

the first prompt calls for a sentence. the second should leave a confirmation in the conversation and an entry in **scheduled**. that entry tells you chatgpt saved the job. tomorrow’s forecast is still to come. [6]

if the list is empty, use **scheduled > new task** to set it up directly. the [scheduled tasks guide](https://dusk.bot/guides/chatgpt-scheduled-tasks) covers repeat schedules and notifications. [6]

## what can chatgpt do without asking me first?

**chatgpt can take low-risk actions in connected apps without asking if your permissions allow it.** sensitive actions may still need your approval, or chatgpt may refuse them. [10]

to have chatgpt ask before it reads app information, open **settings > plugins** and look for **permissions > always ask**. if your settings show **apps**, open the app and look for **permissions**. individual connections can have their own rules. [10]

in desktop codex, an ai reviewer can approve requests you never see. **approve for me** is the default unless you or your workspace chose otherwise. select **ask for approval** below the message box to review those requests yourself. codex can still edit files inside its working folder. [9]

## how do i turn off access to my apps and websites?

**disconnect the app account and clear the cloud browser’s sign-in separately if you used both.** the browser keeps its own cookies and can reuse a signed-in session later. [4] [11]

- **connected apps.** open **settings > plugins**, select the app, then **connected accounts > ••• > disconnect** beside the account. if that list is missing, look under **connection** or the plugin’s **•••** menu. other accounts can stay connected. [11]
- **websites.** open **settings > cloud browser > browser data > cookies**. clear the site’s data to sign out. you can also block that site under **settings > cloud browser**. [4]

when a site needs a login, inspect the address and enter your password in the secure sign-in form. keep passwords and verification codes out of the conversation. [4]

disconnecting an app leaves existing chats, saved files and memories in place. review those separately if they contain information you wanted to remove. [11]

## what can chatgpt still refuse or fail to do?

**a website can block chatgpt even when you can open it yourself.** you may need to take over the cloud browser or finish a transaction yourself. [4]

say you asked chatgpt to book dinner and got a list of times. look for a reservation on the restaurant’s site before asking again. pressing **stop** might leave a completed booking intact. [4]

chatgpt can refuse requests for harmful or illegal content and attempts to get around its safeguards. a refusal alone doesn't mean openai restricted your account. [12]

## is the openai api an agent too?

**an app can use the openai api to get a text reply or to build an agent.** the developer chooses which tools the model can use. [13]

say a developer gives the model a `create_reminder` function. the model can request a reminder for tomorrow. the developer’s app has to run the function, save the reminder and return the result. [13]

openai bills api use separately from chatgpt subscriptions. [14] you can try the reminder example in chatgpt without building anything. [6]

## are claude, gemini and copilot ai agents too?

**yes, each can take on a job that involves more than writing a reply.** here’s an example from each maker as of 29 december 2026.

- **claude cowork** can click and type in approved mac and windows apps on pro, max and ultra. [15]
- **gemini tasks** can archive newsletters for personal google accounts with history on. you must be 18 or older. google excludes the european economic area, nigeria, switzerland and the uk. [16]
- **microsoft copilot cowork** can schedule meetings and send email. the personal account preview requires an eligible microsoft 365 subscription. [17]

## questions

### is a scheduled reminder really agentic ai?

a timer alone follows a fixed instruction. in the umbrella example, the agentic part is finding the forecast and deciding what it means for your walk. the schedule tells chatgpt when to start. [1] [6]

### can chatgpt start a task when i get an email?

yes, eligible plus and pro accounts can start a task when a gmail message matches a sender or subject. connect gmail under **settings > plugins** and describe the trigger in work. [6] free and go can't start tasks from app events. [6]

### can chatgpt keep working after i close my laptop?

yes, a cloud browser task can continue on openai’s computer. it pauses if it needs you to sign in, supply information or confirm an action. [4] a task that needs your local computer still needs that computer online and the desktop app open. [19]

### does pausing my dot stop everything it started?

no. open your dot’s profile and select **••• > pause**. separate work and codex tasks can keep running, as can independently scheduled tasks. open those individually to stop them. [7]

## sources

1. [openai on how agents choose steps and use tools](https://learn.chatgpt.com/docs/working-with-agents), checked 29 december 2026
2. [openai on the retirement of agent mode and where to start a task](https://help.openai.com/en/articles/20001275-agentic-tools-in-chatgpt), checked 29 december 2026
3. [openai on chatgpt features by personal plan](https://chatgpt.com/pricing/), checked 29 december 2026
4. [openai on cloud browser access, confirmations and saved sign-ins](https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt), checked 29 december 2026
5. [openai on starting deep research and its read-only app access](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt), checked 29 december 2026
6. [openai on creating, reviewing and cancelling scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 29 december 2026
7. [openai on dots, background research and what pausing stops](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot), checked 29 december 2026
8. [openai on desktop codex and cloud access by plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 29 december 2026
9. [openai on default codex permissions and automatic review](https://learn.chatgpt.com/docs/permission-modes), checked 29 december 2026
10. [openai on connected app permissions and approval settings](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt), checked 29 december 2026
11. [openai on disconnecting an app account and what remains](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt), checked 29 december 2026
12. [openai on why chatgpt can decline a request](https://help.openai.com/en/articles/9824988-why-was-my-prompt-blocked-in-chatgpt-or-codex), checked 29 december 2026
13. [openai on how applications execute function calls](https://developers.openai.com/api/docs/guides/function-calling), checked 29 december 2026
14. [openai on separate billing for chatgpt and the api](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform), checked 29 december 2026
15. [anthropic on computer use and app approvals in claude cowork](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork), checked 29 december 2026
16. [google on gemini tasks, supported accounts and regions](https://support.google.com/gemini/answer/17094507?hl=en), checked 29 december 2026
17. [microsoft on copilot cowork for personal accounts](https://support.microsoft.com/en-us/microsoft-365-copilot/get-started-with-cowork), checked 29 december 2026
18. [openai on using chat and work together on the web](https://learn.chatgpt.com/docs/whats-new/chat-and-work), checked 29 december 2026
19. [openai on chatgpt as an ai agent and when the desktop app needs to stay open](https://learn.chatgpt.com/docs/get-started-with-chatgpt), checked 29 december 2026

## read next

- [**what is a browser agent?** look at the filters behind the answer.](https://dusk.bot/glossary/browser-agent)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
