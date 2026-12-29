---
title: "When does Codex usage reset? Track both limits with /status"
description: "Find which Codex limit ran out, keep your limits in view as you type and see when a banked reset will move your weekly reset date."
url: https://dusk.bot/guides/codex-usage-reset
---

# when does codex usage reset?

type `/status` in codex cli or open **settings > usage** in chatgpt to see when your codex limit resets. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-usage-reset#how-made)

on plus and business standard, if both the five-hour and weekly allowances run out, you need the later reset. [3] pro and business premium have a weekly allowance with no five-hour limit. [1]

## which codex reset applies to me?

as of 30 december 2026, the first three rows show scheduled refills. the rest explain what can change that schedule. [1] [2]

| plan or reset | when codex refills your allowance | what to do |
| --- | --- | --- |
| plus or business standard [1] [3] | the five-hour and weekly limits reset separately | read both times in `/status`. the five-hour reset won't refill your week |
| pro or business premium [1] | once a week for shared usage, with no five-hour limit | find the weekly date in **settings > usage**. if a notice names a model or feature, use the time in that notice |
| go [2] | monthly | look for the monthly allowance in **settings > usage** |
| banked reset [2] | you choose when to use a saved reset before it expires | if you can't wait for the scheduled reset, open `/usage` and choose **redeem reset** |
| automatic or global reset [2] | openai decides which accounts and limits get a refill, and when | nothing to redeem or save. no tracker can predict the next offer |
| paid instant reset [2] | purchases of instant resets are paused | if a past purchase didn't refill your allowance, contact openai support from the account that paid |

see also: [gemini usage limits](https://dusk.bot/ai-plans/gemini-limits)

## how do i see my codex reset time in the terminal?

**in an active [codex cli session](https://dusk.bot/guides/install-codex-cli), type `/status` at the chat prompt.** look for **resets** beside the percentage left. [8] [4] over ssh, the time can look wrong because codex uses the time zone on the machine running the cli. [5]

to track your limits as you work, type `/statusline`. choose the rate limits field and confirm. codex saves your choice. the context field tells you how much room the conversation has left, a different number. [7]

if a time is missing, find that limit in **settings > usage**. on plus or business standard, the reset calculator can estimate the end of a five-hour period if you know when it started. [1]

## when do the five hours start?

**the first request that counts after the old period ends starts the next five hours.** this applies on plus and business standard. [3] idle time between periods doesn't count against the new one. [3]

if you [share an allowance with chatgpt](https://dusk.bot/ai-plans/chatgpt-limits), using voice or generating an image can start the clock before you open codex. [3] on plus with separate chat limits, the first request in work or codex starts it. [3]

if you finish for the night and your window ends while you sleep, the next one can start at breakfast. it depends on when you send that next request. [3]

see also: [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## when should i use a banked codex reset?

**save a banked reset for work you'd otherwise have to put off.** if the warning names file uploads, keep the reset. it won't restore a separate feature limit. [2]

look under **available** for the deadline. you have to redeem by then, but you can use the refreshed allowance afterwards. [2]

a full reset refills every covered allowance below 100%. an allowance already at 100% keeps its schedule. [2] if the reset restarts your week, the new date replaces the old one. your billing date stays put. [2]

say your week refills at lunch but your five-hour allowance stays empty until dinner. to keep that weekly date, let the week refill first. redeem before sending another request that counts. [2]

**how to keep your weekly date on plus**

1. **before lunch** your week is nearly over. the five-hour allowance is empty.
2. **weekly refill** let the week reach 100%. hold off on the next request.
3. **redeem now** only the five-hour allowance needs a refill.

this assumes the banked reset covers both limits and is still valid at lunch. [2]

## how do i redeem a banked reset?

**type `/usage` in codex cli, then choose redeem reset.** [8] before you confirm, make sure the reset covers the limit you hit. [2]

if the option is missing, open **settings > usage & billing** on desktop or **usage settings** on the web. select the summary that shows your available resets. [codex mobile](https://dusk.bot/guides/codex-mobile) has no reset controls. [2]

for a manual reset in usage settings, read the percentage **remaining**. [2]

- **more than 48 hours before expiry**, at least one covered allowance must have less than 80% left. [2]
- **in the last 48 hours**, you can redeem if any covered allowance falls below 100%. [2]

if nothing qualifies, the reset stays available until it expires. [2]

asking codex to spend a reset for you has a stricter rule. you need **allow your assistant to use resets** turned on in the desktop app. your main five-hour or weekly allowance must have 10% or less left. [2]

## why does my reset history show a reset i can't use?

**history tells you what happened in the last 30 days. open available to see what you can spend now.** on desktop, open **settings > usage & billing**, then **history** under **usage limit resets**. [2]

| what you see | what it means |
| --- | --- |
| reset received | openai gave you a banked reset. you may have spent it since, or it may have expired. |
| reset used | a reset restored at least one allowance. look at the remaining balance for the limit that stopped you. |
| a new date without a history entry | a global reset can move the date. neither global nor paid resets appear in this list. |

if a reset looks wrong, reopen usage and confirm the account and workspace. don't spend a second reset to test the first. [2]

## can a codex reset tracker predict a surprise reset?

**no.** free resets are promotional with no guaranteed schedule. [2] a tracker can count down to a time your account already shows. past announcements can't tell you when openai will run another offer or whether you'll qualify. even people on the same plan can get different offers. [2]

a global reset can move your weekly date without adding anything to your banked reset history. if the date changes, use the new time in **usage**. before the new period starts, that time can still be an estimate. [2]

## questions

### if my codex task failed, do i get the usage back?

a failed task can still use your allowance or credits. [1] if a chat keeps compacting, stop it and inspect any changed files. open a new chat with the remaining work. your usage carries over. [1]

### what if openai resets codex right after i use my banked reset?

if a global reset covers the same allowance, it tops you back up to 100%. openai won't return the reset you spent. any unused resets keep their original expiry dates. [2]

### can i get a banked reset by inviting a friend?

some plus and pro referral promotions add a banked reset. [1] if **invite a friend** appears in your profile, open it to see the reward and what your friend needs to do. [1]

### can i reset codex by starting a new chat?

no. a new codex chat leaves your usage limits in place. [1] openai support does not reset usage limits. [1] if you keep working past your included limit on plus or pro, eligible requests can automatically spend [codex credits](https://dusk.bot/ai-plans/codex) you already bought. [6]

## sources

1. [openai on codex usage and reset times by chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
2. [openai on banked, automatic and paid codex resets](https://help.openai.com/en/articles/20001498), checked 28 december 2026
3. [openai on when the five-hour allowance starts](https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex), checked 28 december 2026
4. [openai's codex cli code for displaying reset times in /status](https://raw.githubusercontent.com/openai/codex/main/codex-rs/tui/src/status/card.rs), checked 30 december 2026
5. [how the codex cli converts reset times to local time](https://raw.githubusercontent.com/openai/codex/main/codex-rs/tui/src/status/rate_limits.rs), checked 30 december 2026
6. [openai on credit use after reaching a codex limit](https://learn.chatgpt.com/docs/pricing.md), checked 30 december 2026
7. [openai on /status, /statusline and /usage in codex cli](https://learn.chatgpt.com/docs/cli/slash-commands), checked 30 december 2026
8. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**chatgpt work vs chat** where work went and what counts.](https://dusk.bot/vs/chatgpt-work-vs-chat)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
