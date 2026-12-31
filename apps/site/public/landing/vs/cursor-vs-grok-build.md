---
title: "Cursor vs Grok Build and the plan switch you can skip"
description: "Find out why Cursor opens as Grok Build, which terminal command to use and what happens to your old subscription if you click Unify."
url: https://dusk.bot/vs/cursor-vs-grok-build
---

# is cursor now grok build?

cursor and grok build are the same desktop app, renamed on 30 november 2026. [1] your editor and agent chats still work as before. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/cursor-vs-grok-build#how-made)

the app still reads `.cursor/rules` for project instructions. [10] **unify** is a separate, permanent plan switch. [7] skip it if you want to keep your current plan.

## the short version

### pick already paying for cursor if

- your current plan, price and features continue until you change or cancel. [6]
- you can keep using the renamed app without combining your accounts. [7]

### pick signing up today if

- new customers start on the x subscription, which includes grok and grok build. [7]
- you can add a personal x account for x benefits. that step is optional. [8]

## what changed when cursor became grok build?

|  | then | now |
| --- | --- | --- |
| desktop app [1] | cursor editor and agents window | grok build desktop, with the same editor and a rebuilt agents window |
| terminal [4] [5] | cursor's `agent` and the original grok build terminal | one combined terminal that starts with `grok` |
| plans [6] | hobby, start (india only), pro, pro+, ultra and teams | existing plans continue. new customers start on the x subscription |
| commands in your scripts [2] | scripts that call `agent` | existing calls to `agent` keep working |
| mentions [1] | `@Cursor` in slack, github, linear and jira | `@Build` from 7 december 2026 |
| project rules [10] | `.mdc` files in `.cursor/rules` | the same folder and file extension in the agents window |
| personal settings [11] | the editor and `cursor-agent` read folders such as `~/.cursor/skills/` | the editor still does. the new terminal reads `~/.grok/` with optional cursor paths |
| account [7] [8] | your cursor account and any separate grok account | keep them separate or combine eligible accounts through **unify** |

## what happened to cursor?

**you can pick up a cursor conversation in grok build.** [1]

spacex bought cursor in august 2026. [1] in november, the desktop app took the name of grok's existing terminal app. [1]

the **agents window**, where you manage coding sessions, got a rewrite. it opened in beta on the day of the rename. [2] the editor and your choice of models from other companies carried over. [1]

if you left a bug half fixed, start with the conversation where you pasted the error. there's no need to explain the bug all over again.

see also: [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex), [opencode vs cursor](https://dusk.bot/vs/opencode-vs-cursor), [grok build vs claude code](https://dusk.bot/vs/grok-build-vs-claude-code)

## should i click unify on my old cursor plan?

**once you complete the switch, even support can't undo it.** [9]

leave **unify** alone if all you want is to keep coding. switching is optional for individuals and eligible teams that manage their own subscriptions. [9]

before deciding, open `grok.com/dashboard/usage` and look for **other models**. [6] on legacy pro, pro+, ultra and teams, that's the included allowance for models from other companies. even **auto** can spend it when it picks one of those models. [6]

on the x subscription's premium plan and above, those models draw on prepaid credit. [6] claude and gpt start costing you credit with the first request. [7] if you use either regularly, compare [cursor plan prices and the cost of switching](https://dusk.bot/ai-plans/cursor) first.

## who needs to cancel an old subscription?

**if apple bills you for grok build, apple keeps charging after you switch.** [8]

after switching on the web, cancel the old grok build subscription in **settings** on your iphone or ipad. request any refund from apple. [8]

if you bought grok, grok bot or x premium through google play, check your subscriptions there after switching. [7] if one is still set to renew, cancel it in google play. [7]

if you bought grok, grok bot or x premium through the apple app store, grok cancels the subscription and requests a refund for unused time. [7] apple decides on the refund. [7]

for other eligible subscriptions you combine, checkout cancels the old plans and refunds the unused time automatically. [7] your new billing cycle starts the day you switch. [7]

there can still be a final invoice. if you used more than your old plan included and haven't paid for that extra work yet, the switch waits until you pay it. [6]

## which grok build terminal do i have?

**a version starting with `2.` means you're on the new terminal.** [5]

the old grok build terminal and the new one look alike. the new one keeps the original interface and uses cursor's updated software to run the agent. [1]

if you already use `grok`, run this to see your version. [5]

```
grok --version
```

on a team managed by your organization, an admin has to combine the plans before you update. [5] otherwise, pick the command for the terminal you already have.

**original grok terminal** [5]

```
grok update --channel unified
```

**cursor's old `agent` terminal** [5]

```
cursor-agent update --channel grok
```

after updating, run `grok` in your project folder. if your shell can't find the command, open a new terminal. [4]

## where should i replace @cursor with @build?

**change the mention in your team's instructions. leave working scripts alone.**

since 7 december, the tag for slack, github, linear and jira is `@Build` in place of `@Cursor`. [1] existing command-line and api automations can keep calling `agent` as written. [2]

say your github issue template asks someone to tag `@Cursor` when a bug is ready to fix. update that line to use `@Build` instead.

search for the full mention, including the `@` sign. replacing every occurrence of the word cursor would catch folder names too.

## why does a cursor rule work in only one place?

**keep `.cursor/rules` where it is and look at the file extension first.**

a plain `.md` file in that folder loads in the terminal. the desktop agents window ignores it. [10]

the reverse can happen with a nested rule. the agents window reads `.cursor/rules/frontend/components.mdc` as a project rule. the terminal skips `.mdc` files inside subfolders. [10]

on desktop, open **customize → rules** in the sidebar to see each rule's status. choose **new** next to your project to create a rule there. [10]

in the same project folder, this command lists the rules and other settings the terminal found. [12]

```
grok inspect
```

for an instruction you want in every session on both, keep the `.mdc` file directly inside `.cursor/rules` and choose **always apply**. [10] see [how cursor rules work](https://dusk.bot/guides/cursor-rules) for rules that should apply only to certain files.

## why does my usage still say cursor?

**look under cursor for work you did in grok build.**

the usage breakdown groups desktop activity and work from the new terminal under the **cursor** product line. [13] that label alone isn't evidence of a second subscription. use `grok.com/dashboard/billing` to see which plan you're paying for. [6]

the old name also survives in some useful addresses. the desktop download is at `cursor.com/downloads` and the grok build marketplace is at `cursor.com/marketplace` today. [3] [11]

the community forum still lives at `forum.cursor.com` with your existing posts and history. [2]

## how we checked

we compared grok's rename announcement with its desktop, terminal and subscription instructions on 29 december 2026. the table separates the app rename from the later mention change. [1]

## questions

### do i need an x account to keep using cursor?

no. existing customers can keep their current plan. [7] if you combine eligible personal grok build and grok accounts, adding a personal x account for x benefits is optional. [8]

### can i still use claude or gpt in grok build?

on legacy pro, pro+, ultra and teams, yes, through the included **other models** allowance. [6] [7] legacy hobby and start don't include that allowance. [6] on the x subscription, only premium and above offer claude and gpt. both use prepaid credit from the first request. [6] [7]

### can i change my old cursor plan without clicking unify?

yes, existing grok build customers can change tiers without switching to the x subscription. plans billed through the apple app store need to switch first. [8] existing teams can also add seats or change seat types without switching. [6]

### can i go back to the old grok build terminal?

yes. on an organization-managed team, ask your admin. [5] if you updated from the original grok terminal, use `grok update --legacy-stable` to go back. [5] if you updated from cursor's `agent`, use `cursor-agent update --channel cursor` instead. [5]

if you used the install script on macos or linux, run `curl -fsSL https://x.ai/cli/install.sh | bash && grok update --legacy-stable` to go back. [5] if `grok update --legacy-stable` fails with `unexpected argument`, run `grok update --stable` instead. [5] your settings, sessions and sign-ins stay on disk. [5]

## sources

1. [grok announcement of the cursor rename](https://grok.com/news/cursor-is-now-grok-build), checked 28 december 2026
2. [cursor community announcement and forum changes](https://forum.cursor.com/t/cursor-is-now-grok-build/179623), checked 29 december 2026
3. [grok build desktop overview and downloads](https://docs.grok.com/build), checked 29 december 2026
4. [grok build terminal installation and sign in](https://docs.grok.com/build/overview), checked 29 december 2026
5. [grok build terminal updates and earlier versions](https://docs.grok.com/build/whats-new), checked 29 december 2026
6. [grok build legacy plans and billing changes](https://docs.grok.com/build/agents-window/account/pricing/legacy-cursor-plans), checked 29 december 2026
7. [the x subscription and existing accounts](https://docs.grok.com/x-subscription/overview), checked 29 december 2026
8. [grok account eligibility and apple subscriptions](https://docs.grok.com/x-subscription/eligibility), checked 29 december 2026
9. [grok on keeping a current subscription](https://docs.grok.com/x-subscription/do-i-have-to-switch), checked 29 december 2026
10. [grok build project rules on desktop and terminal](https://docs.grok.com/build/agents-window/rules), checked 29 december 2026
11. [grok build customization and home folders](https://docs.grok.com/build/agents-window/customize-cursor), checked 29 december 2026
12. [grok build terminal command reference](https://docs.grok.com/build/cli/reference), checked 29 december 2026
13. [the x subscription: usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 31 december 2026

## read next

- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**how to cancel your cursor subscription** stop the renewal and trace the last charge.](https://dusk.bot/guides/cancel-cursor-subscription)
- [**how to use codex in vs code** open the sidebar, even without the icon.](https://dusk.bot/guides/codex-vs-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
