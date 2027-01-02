---
title: "Claude Code buddy guide for terminal, desktop and web"
description: "The /buddy hatching window runs from December 15, 2026 through January 3, 2027 UTC. Find out why the command is missing and what Anthropic receives."
url: https://dusk.bot/guides/claude-code-buddy
---

# how do i get a claude code buddy?

claude code buddy is a virtual pet with a hatching window from 15 december 2026 through 3 january 2027 utc. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-buddy#how-made)

inside those dates, on pro, max or ultra, type `/buddy` in the message box and press Enter twice. [2] [1] after 3 january 2027, your buddy leaves the message box. [1] the command first appeared in v2.1.89 on 1 april 2026. [4]

## why is /buddy missing in claude code?

start with the date and your [claude plan](https://dusk.bot/ai-plans/claude). if the picker opens in your browser on the same account, go straight to the terminal rows. [1] [2]

if you can already see a pet beside the message box, it’s hatched. a quiet buddy has different causes. [1]

| where to look | what you find | what to do |
| --- | --- | --- |
| calendar [1] [2] | the hatching window runs from 15 december 2026 through 3 january 2027 utc | leave your settings alone. after 3 january 2027, the pet leaves the message box |
| account [1] [2] | your plan is outside the eligible list | use an account with pro, max or ultra |
| terminal version [1] [4] | you have v2.1.89 from the april release or another version below v2.1.347 | update to v2.1.347 or later from the latest release channel |
| terminal display [1] [3] | the `Current renderer` line in `/tui` shows you’re using the classic renderer | switch to fullscreen inside claude code using the steps below |
| terminal sign-in [1] | you use an api key or a cloud provider such as amazon bedrock | use claude code with an eligible subscription. the command won’t appear with that connection |
| terminal server address [1] | `ANTHROPIC_BASE_URL` points to a server outside anthropic | keep the address if your work requires it. during the window, open the picker on the web instead |
| terminal accessibility [1] [3] | screen reader mode is on | keep your accessibility settings. the terminal doesn’t offer `/buddy` in this mode |
| terminal privacy settings [1] | `DISABLE_TELEMETRY` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` stops claude code fetching feature flags | keep the setting if you need it. `/buddy` won’t appear in the terminal while feature-flag fetching is off |

see also: [openclaw commands](https://dusk.bot/guides/openclaw-commands), [claude code /btw](https://dusk.bot/guides/claude-code-btw)

## how do i hatch and pet my buddy?

**open the buddy picker wherever you want the pet to sit.** these steps are for the window that ends on 3 january 2027 utc. after that, your buddy leaves the message box. [1] during the window, you can use the terminal, the [desktop app](https://dusk.bot/guides/claude-code-gui) or your browser. [1]

- **desktop.** open claude → `Code` tab → message box.
- **web.** open `claude.ai/code` → message box.
- **terminal.** go to the prompt inside a fullscreen claude code conversation. [1]

before you hatch one, consider the folder you have open. claude code sends anthropic its name when your buddy hatches. in the terminal, it also sends recent commit titles. [1]

type this in the claude code message box.

```
/buddy
```

1. press Enter to open the picker. claude code highlights your unhatched buddy for you. [1]
2. press Enter again to hatch it. on desktop and web, you can click the highlighted buddy instead. [1]
3. click the pet beside the message box to pet it. [1]

if you move from your laptop to another computer, open the picker there too. you’ll get the same pet. [1]

## how do i turn on fullscreen for /buddy?

**use claude code v2.1.347 or later from the latest release channel.** if you have an older version, [update claude code](https://dusk.bot/guides/update-claude-code) first. [1]

at the claude code prompt, ask which display mode you’re using. [2]

```
/tui
```

look for the `Current renderer` line. if fullscreen is active, you already have the display mode buddy needs. if you’re using the classic renderer, you can switch in the same conversation. [1] [3]

one exception matters here. don’t enable fullscreen in iterm2’s `tmux -CC` integration mode. double-clicking there can corrupt the terminal state. open a separate terminal tab or use [regular tmux](https://dusk.bot/guides/claude-code-tmux) without `-CC`. [3]

at the claude code prompt, run this to switch. [3]

```
/tui fullscreen
```

claude code saves the setting and reopens your conversation. the message box should stay at the bottom while claude works. during the window, open `/buddy` there. [3]

if you get `Cannot switch renderers in this session`, read the reasons underneath. claude code can’t carry a session restriction into the restart. it leaves the conversation and saved setting alone. [3] the [claude code display guide](https://dusk.bot/guides/claude-code-tui) covers switching modes.

## what does claude code send to anthropic for my buddy?

**claude code sends anthropic a short excerpt of your conversation to decide whether your buddy should speak.** it starts sending session information for this feature when you hatch or pick a buddy. [1]

- **when you hatch it**, anthropic receives the folder name. terminal users also send recent commit titles. [1]
- **when deciding what to say**, claude code sends parts of your last three messages, claude’s replies and recent tool output. [1]

suppose your folder has a client’s name and the last commit title describes an unannounced product. both can go to anthropic when you hatch a terminal buddy. if those details need to stay private, leave the buddy unselected. [1]

silence doesn’t tell you whether claude code sent an excerpt. deciding to say nothing uses the same information. [1]

## why is my buddy there but quiet?

**during the window, a buddy skips some turns and sometimes takes a break.** even when it’s sitting beside the message box, the kind of session you open can rule out comments. [1]

- **desktop and web.** your buddy stays quiet in shared sessions and sessions inside `Projects`. open an unshared session outside `Projects` if you want comments. [1]
- **terminal.** your buddy stays quiet in a cloud session that belongs to someone else. use your own session for comments. [1]

during the window, even an eligible session can go several turns without a word from your pet. click it if you want to pet it, or open `/buddy` to see its name. [1]

## how do i turn my buddy off and bring it back?

**during the window, choose `no buddy` in the picker wherever you want to hide your pet.** you can keep it on your laptop and hide it on your work computer. [1]

open the message box in the app where the pet appears. type the command and press Enter.

```
/buddy
```

- **hide it.** use the arrow keys to highlight `no buddy` and press Enter, or click that option. [1]
- **bring it back.** during the window, open the same picker and select your buddy again. [1]

if you hatched it in both the terminal and the browser, repeat the change in both places to hide it everywhere. [1]

## can i keep my buddy after 3 january 2027?

**the pet leaves the message box after 3 january 2027 utc.** when we read it on 29 december 2026, anthropic’s buddy guide listed no option to extend that date in the buddy picker. [1] [2]

the april release explains why older guides mention v2.1.89. that was the version that introduced `/buddy` for 1 april 2026. the december terminal requirement is v2.1.347 or later. [4] [1]

skip third-party buddy tools that ask to patch claude code. a patch changes the program you run. anthropic’s instructions for hatching and hiding a buddy use the built-in picker. [1]

## questions

### does my claude code buddy use up my plan limits?

no. anthropic excludes your buddy’s comments from your [claude usage limits](https://dusk.bot/ai-plans/claude-limits). [1] that applies to what the pet says, even when it comments on your work.

### can i reroll my buddy or hatch a different one?

no. your account gets one buddy. opening the picker in another browser, the desktop app or the terminal gives you the same one. [1] choosing `no buddy` hides it in that app. during the window, selecting it again brings it back. [1]

### how rare is my claude code buddy?

anthropic’s buddy guide lists neither species nor the odds of hatching each one. [1] anthropic’s guide doesn’t back the lists and percentages on fan sites. during the window, open `/buddy` in the claude code message box to see your pet’s name. [1]

### can i switch back to the classic terminal after hiding my buddy?

yes. at the claude code prompt, run the following command. it switches back to the classic display, so during the window you’ll need fullscreen again if you want the terminal pet. [1] [3]

```
/tui default
```

if claude code asks why you switched, press Esc to skip the feedback prompt. [3] for a change of colors, see [claude code themes](https://dusk.bot/guides/claude-code-themes).

## sources

1. [claude code buddy requirements, controls and session data](https://code.claude.com/docs/en/buddy), checked 29 december 2026
2. [claude code commands and buddy availability](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [switching claude code to fullscreen and fixing display problems](https://code.claude.com/docs/en/fullscreen), checked 29 december 2026
4. [claude code v2.1.89 and the first april buddy release](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
