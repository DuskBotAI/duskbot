---
title: "Codex usage reset times and when to use a banked reset"
description: "Find your next Codex reset with /status, see which limit is holding up your work and decide whether to spend a banked reset or wait."
url: https://dusk.bot/guides/codex-usage-reset
---

# when does codex usage reset?

codex usage resets at the time shown for the limit you hit. [1] find yours with `/status` in the codex cli or under **settings > usage** in chatgpt. [1] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-usage-reset#how-made)

on plus and business standard, codex draws from both a five-hour allowance and a weekly one. [2] if both run out, wait for the later reset to use your plan allowance again. [3]

## which codex reset applies to me?

| plan or reset | when codex refills your allowance | what to do |
| --- | --- | --- |
| plus or business standard [1] [3] | the five-hour and weekly limits reset separately | read both times in `/status`. the five-hour reset won't refill your week |
| pro or business premium [1] | once a week for shared usage, with no five-hour limit | find the weekly date in **settings > usage**. if a notice names a model or feature, use the time in that notice |
| go [1] [2] | monthly | look for the monthly allowance in **settings > usage** |
| banked reset [2] | you decide when to spend the free reset saved on your account | if you can't wait for the scheduled reset, open `/usage` and choose **redeem reset** |
| automatic or global reset [2] | openai decides which accounts and limits get a refill, and when | nothing to redeem or save. no tracker can predict the next offer |
| paid instant reset [2] | as of 28 december 2026, purchases of instant resets are paused | if a past purchase didn't refill your allowance, contact openai support from the account that paid |

see also: [gemini usage limits](https://dusk.bot/ai-plans/gemini-limits)

## how do i see my codex reset time in the terminal?

type this at the chat prompt in the codex cli, openai's coding agent for the terminal. [1]

```
/status
```

look for **resets** beside the percentage left. [4] the codex cli shows the time on the machine running it. over ssh, that can be the server's time zone. [5]

if the time is missing, look up the same limit in chatgpt under **settings > usage**. [1] on plus or business standard, use the reset calculator to work out when your five hours end.

both slash commands are from the docs, read 28 december 2026. [7]

see also: [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## when do the five hours start?

on plus and business standard, the next five hours start with the first request that counts after the previous period ends. [3] idle time between periods doesn't count against the new one. [3]

if you [share an allowance with chatgpt](https://dusk.bot/ai-plans/chatgpt-limits), using voice or generating an image can start the clock before you open codex. [3] on plus with separate chat limits, the first request in work or codex starts it. [3]

## when should i use a banked codex reset?

save a banked reset for work you'd otherwise have to put off. it's especially useful when your weekly allowance runs out with days to go. redeem it before the deadline under **available**. you can still use the refreshed allowance after that deadline. [2]

a full banked reset tops up each allowance it covers to 100%. [2] an allowance already at 100% keeps its schedule. [2] if codex restarts your week, you lose the old reset date. your billing date stays the same. [2]

say you're on plus and your weekly allowance refills at lunch, but your five-hour allowance is empty until dinner. to keep your weekly schedule, wait for the weekly refill and redeem before your next request that counts. codex can then refill just the five-hour allowance. [2]

## how do i redeem a banked reset?

open the usage menu in your codex cli session with this command. [7]

```
/usage
```

choose **redeem reset**. before you confirm, make sure the reset covers the limit you hit. [2]

if the option is missing, open **settings > usage & billing** on desktop or **usage settings** on the web. select the summary that shows your available resets. the mobile app has no reset controls. [2]

for a manual reset in usage settings, read the percentage **remaining**. [2]

- **more than 48 hours before expiry**, at least one covered allowance must have less than 80% left. [2]
- **in the last 48 hours**, you can redeem if any covered allowance falls below 100%. [2]

if nothing qualifies, the reset stays available until it expires. [2]

asking codex to spend a reset for you has a stricter rule. you need **allow your assistant to use resets** turned on in the desktop app. your main five-hour or weekly allowance must have 10% or less left. [2]

## can a codex reset tracker predict a surprise reset?

no. free resets are promotional with no guaranteed schedule. [2] a tracker can count down to a time your account already shows. past announcements can't tell you when openai will run another offer or whether you'll qualify. even people on the same plan can get different offers. [2]

a global reset can move your weekly date without adding anything to your banked reset history. if the date changes, use the new time in **usage**. before the new period starts, that time can still be an estimate. [2]

## questions

### why did i get a codex reset but my usage didn't change?

**reset received** in your history means openai added a reset for later. **reset used** means you spent it. on desktop, open **usage & billing** and look under **available** for resets you can still use. [2] if you've already redeemed one, reopen usage. the balance can take a moment to update. [2]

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
4. [openai's codex cli code for displaying reset times in /status](https://raw.githubusercontent.com/openai/codex/main/codex-rs/tui/src/status/card.rs), checked 28 december 2026
5. [how the codex cli converts reset times to local time](https://raw.githubusercontent.com/openai/codex/main/codex-rs/tui/src/status/rate_limits.rs), checked 28 december 2026
6. [openai on credit use after reaching a codex limit](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
7. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**chatgpt work vs chat** where work went and what counts.](https://dusk.bot/vs/chatgpt-work-vs-chat)
- [**does chatgpt have a student discount?** the plus offer closed. codex credits remain.](https://dusk.bot/guides/chatgpt-student-discount)
- [**how do i use codex mobile on iphone or android?** choose where the code runs before you leave.](https://dusk.bot/guides/codex-mobile)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
