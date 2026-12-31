---
title: "Claude free plan limits and when to pay for Pro"
description: "Compare Claude Free and Pro, find out when your usage resets, learn five ways to make it last and see how to opt out of model training."
url: https://dusk.bot/guides/claude-free-plan
---

# what do you get on the claude free plan?

yes, claude has a free plan. it needs phone verification by text but no credit card. [3] [1] you can chat, search the web, create files and run code. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-free-plan#how-made)

there’s no fixed message count. [1] your session allowance refills five hours after your first message. [6] anthropic’s pricing table lists a weekly limit on free but gives no number. [1] pay if limits regularly interrupt your work.

## what does claude pro add to the free plan?

as of 29 december 2026, pro gives you more usage, more models and tools for working inside other apps. [1] both plans include memory, app connections and [artifacts](https://dusk.bot/guides/claude-artifacts). [1]

| feature | free | pro |
| --- | --- | --- |
| models [1] | sonnet 5.6 by default [14], plus haiku [1] | adds opus. fable costs extra in usage credits [1] |
| claude code [1] | no. you can still run code in a regular chat [1] | included [1] |
| projects [1] | up to 5 [1] | included. anthropic’s comparison gives no maximum [1] |
| claude in chrome [1] | no [1] | included [1] |
| office apps [1] | claude’s own docs, sheets, slides and whiteboards. no microsoft 365 or google workspace add-ins [1] | adds claude for microsoft 365, outlook and google workspace (beta) [1] |
| research [1] | ordinary web search only [1] | web search and research [1] |
| scheduled tasks [1] | no [1] | hand off work and schedule tasks [1] |
| usage [1] [6] | 5-hour limit. see the note on weekly limits below [1] | at least 5 times the free allowance per session, plus a weekly limit [1] |

## what do i need to sign up for claude free?

you need to be at least 18. [4] you must be in a location where anthropic offers claude. [2] [4]

you’ll also need a mobile number from a supported location. [3] it must be able to receive a verification text. [3]

use a number you plan to keep. anthropic says you can’t change it after verification. landlines and numbers from internet calling apps won’t work. [3]

open `claude.ai` in your browser to get started. you can also use the desktop app on mac or windows, or the mobile app on ios or android. [4]

if you’re looking for a way to try the paid features, the [claude free trial guide](https://dusk.bot/guides/claude-free-trial) covers that separately.

## how many messages can i send on claude free?

**anthropic doesn’t give you a fixed number of messages per day.** how far your allowance goes depends on the model, the work you ask for and the conversation so far. [1]

the length of your message and the size of any attachments both count. [5] web searches, file creation and higher effort settings also use up your allowance faster. [5]

demand can change how many messages you get. [4] and your phone, browser and desktop app all draw from the same allowance. [1]

anthropic’s pricing table lists a weekly limit on free. it doesn’t put a number on it. [1] its faq and usage guide describe weekly limits only for paid plans. [1] [6]

## when does the claude free limit reset?

**count five hours from the first message of your session.** if you start at noon, your session refills at 5 pm, even if you use it up well before then. [6]

if you see a weekly limit warning, the next five-hour reset won’t clear it. weekly limits have their own reset time. [6]

look under **settings** → **usage** for reset information. [1] anthropic only describes the progress bars for paid accounts, so you may not see them on free. [5]

what you do next depends on the warning.

- **usage limit reached.** wait for the relevant reset or upgrade. free doesn’t offer extra usage credits. [1]
- **conversation too long.** start a new chat as in tip 2 below. this makes room for the next question without resetting your account allowance. [6]

see [claude usage limits](https://dusk.bot/ai-plans/claude-limits) for how the different allowances work together.

## does claude save my free chats and train on them?

**regular chats stay in your history until you delete them.** [7] anthropic lists model training as **opt-out** on both free and pro. [1] that means anthropic can use your chats for training unless you switch it off. [1] your personal data can travel to servers in the us or other countries. [8]

if you start or resume a regular chat while **help improve our ai models** is on, anthropic may keep a de-identified copy for up to 5 years to train its models. [11]

before you paste private notes, select your name → **settings** → **privacy**. turn off **help improve our ai models**. [9]

that keeps new and previously saved chats out of future training runs. it can’t undo training that’s already started or finished. [9] anthropic may still use flagged conversations to train its safety systems. [15]

for a conversation you don’t want in your history, open a new chat outside a project and select the ghost icon at the top right. [10] anthropic excludes incognito chats from model improvement even when the setting is on. [15] it still keeps them for 30 days by default. [10]

**be careful with the feedback buttons.** a thumbs up or down lets anthropic keep the whole conversation for up to 5 years. it may use that feedback for training after removing the link to your user id. [15]

deleting a regular chat removes it from your history immediately. anthropic normally clears it from its storage within 30 days. [11] it can keep chats flagged for possible policy violations for up to 2 years. disputes and legal requirements can also affect retention. [11]

see also: [claude pronunciation](https://dusk.bot/guides/how-to-pronounce-claude)

## how can i make my free allowance last longer?

**start by cutting the follow-up messages you could have avoided.** then look at what claude has to read and which tools it needs.

1. **put related requests together.** ask for the meeting summary, action items and follow-up email in one message. give the audience and format upfront. [5]
2. **start a fresh chat if you’re nearing your usage limit in a long conversation.** [6] claude only summarises earlier messages automatically when code execution is on. those summaries use more of your allowance. [6] carry the relevant decisions into a fresh chat.
3. **keep repeat documents in a project.** you can have up to 5 projects on free. [1] if you edit a newsletter every week, put the style guide there. reused portions count less while cached. after a long break, they can count in full again. [5]
4. **lower the effort for routine work if you see the option.** [6] on web and desktop, select the model name beside the send button → **effort** → **low** for a spelling pass or a formatting job. [12] on mobile, tap the model name in the message box → **effort** → **low**. [12]
5. **turn off tools the job doesn’t need.** disable unused app connections. if the answer is in your notes, ask claude to skip the web search. [6]

here’s a prompt you can reuse after a meeting.

```
use only the notes below. skip web search.

draft a follow-up email for everyone who attended. open with what we agreed. list each action with its owner and deadline. flag missing details instead of guessing. end with the questions we still need to settle.

leave the draft here for me to review. don’t send it.

[paste meeting notes]
```

## when is claude pro worth paying for?

**pay when waiting for a reset regularly gets in the way of finishing a job, or when you need a specific paid feature.**

if you can finish your meeting recap on free, keep it. if you want claude to [run a task on a schedule](https://dusk.bot/guides/claude-scheduled-tasks), pro includes that. [1]

if you’re paying for more usage, pro gives you at least 5 times the free allowance per five-hour session. [1] anthropic doesn’t promise five times as many messages or five times the weekly allowance. [1]

until 4 pm pacific time on 3 january 2027, eligible paid plans, including pro, get twice the usual allowance. [16] it applies automatically to accounts created before 10 am pacific time on 21 december 2026. [16] the free plan isn’t included. judge pro by the allowance you get after the holiday offer ends.

compare the [monthly and annual claude prices](https://dusk.bot/ai-plans/claude) against the time you lose waiting. if you choose pro, keep an eye on usage credits. turning them on lets work continue past your allowance at standard api rates, on top of your subscription. [1]

see also: [claude family plan](https://dusk.bot/guides/claude-family-plan)

## questions

### will i lose my chats if i cancel claude pro?

no. your account returns to free when the billing period ends. your chats, projects and files stay with the account, though you lose access to paid features. [1]

### does claude free come with api credits?

no. neither free nor pro includes a monthly allowance of api credits. [1] the code you can run inside a free chat is a separate feature. [1]

### can i download my chat history on claude free?

yes. on the web or desktop app, open **settings** → **privacy** → **export data**. the emailed link expires 24 hours after creation and may work only once. [13]

keep your original uploads separately. the export skips those files and deleted or legacy artifacts. other artifacts appear only as links. [13]

### can i keep a chat in my history without adding it to claude’s memory?

yes. before sending the first message, open the **+** menu and turn off **memory**. claude keeps the conversation in your history without reading or updating memory for that chat. [10] the model training setting is separate. [9]

## sources

1. [anthropic’s comparison of claude plans, features and usage](https://claude.com/pricing), checked 29 december 2026
2. [anthropic’s list of supported locations](https://support.claude.com/en/articles/8461763-where-can-i-access-claude), checked 29 december 2026
3. [anthropic on phone verification for new accounts](https://support.claude.com/en/articles/8287232-verify-your-phone-number), checked 29 december 2026
4. [anthropic on getting started with claude and free usage](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
5. [anthropic on what uses your allowance and how to monitor it](https://support.claude.com/en/articles/9797557-usage-limit-best-practices), checked 29 december 2026
6. [anthropic on session resets, weekly limits and chat length](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 29 december 2026
7. [anthropic on saved conversations and deleting chats](https://privacy.claude.com/en/articles/7996878-can-you-delete-data-sent-via-claude), checked 29 december 2026
8. [anthropic’s privacy policy on international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
9. [anthropic on changing the model improvement setting](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
10. [anthropic on incognito chats, retention and memory controls](https://support.claude.com/en/articles/12260368-use-incognito-chats), checked 29 december 2026
11. [anthropic on consumer data retention and deletion exceptions](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data), checked 29 december 2026
12. [anthropic on choosing a lower effort level](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings), checked 29 december 2026
13. [anthropic on exporting chats from a free account](https://privacy.claude.com/en/articles/9450526-export-your-claude-data), checked 29 december 2026
14. [anthropic on sonnet 5.6 and the holiday usage increase for eligible paid plans](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), checked 29 december 2026
15. [claude privacy: model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
16. [claude help: holiday 2026 promotion](https://support.claude.com/en/articles/19096155-holiday-2026-usage-promotion), checked 29 december 2026

## read next

- [**is claude code free?** the download is free. model access costs money.](https://dusk.bot/guides/use-claude-code-free)
- [**how do claude usage credits work?** set a cap before your next reply.](https://dusk.bot/guides/claude-usage-credits)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much do claude team and enterprise cost?** what a seat buys and when usage costs extra.](https://dusk.bot/ai-plans/claude-team-and-enterprise)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
