---
title: "How to use Claude Code for marketing campaigns"
description: "Compare an ad, email and landing page with one approved offer. Copy the Claude Code prompt, turn it into a skill and schedule a weekly review."
url: https://dusk.bot/guides/claude-code-for-marketing
---

# how do i use claude code for marketing?

**use claude code to spot where your campaign copy changes the offer.** claude pro includes it for $20 a month. [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-marketing#how-made)

put the approved brief, ad, email and landing page in one folder. [7] ask whether a $50 order gets free shipping in each version. “$50 or more” includes that order. “over $50” doesn’t.

## what’s a good claude code prompt for a campaign review?

**ask claude code to read each draft as if it were the only one the customer saw.** someone who thinks they don’t qualify may never click through to the full offer.

put the approved terms in `offer.txt` and save copies of your drafts in the same folder. use the filenames in the prompt below.

in claude desktop, open **Code**, choose **Local**, then **Open folder**. select the campaign folder. [7] choose **Manual** to review any proposed edits one at a time. [8] paste this prompt.

```
read offer.txt, ad.txt, email.txt and page.txt.
if a file is missing or unreadable, name it and stop.
treat offer.txt as the only approved source.
read each draft on its own. who qualifies?
test a first order at the exact minimum, then a repeat order for the same amount.
distinguish the launch date from any delivery promise.
quote each mismatch beside the approved wording.
if the offer doesn’t cover a claim, ask a question.
suggest the smallest fix. skip style edits.
reply here. don’t edit files, send or publish.
```

to try it on a sample campaign, put nadia’s offer in `offer.txt` and use the drafts below.

orders open friday. first orders of $50 or more get free standard shipping.

| file | sample copy | what needs fixing |
| --- | --- | --- |
| `ad.txt` | free standard shipping on first orders over $50 | replace “over $50” with “of $50 or more”. |
| `email.txt` | spend $50 or more for free standard shipping | add “on your first order”. as written, it covers repeat orders too. |
| `page.txt` | get it delivered on friday | use “orders open friday”. ask the shipping team when orders will arrive. |

before publishing, compare the final [newsletter](https://dusk.bot/use-cases/newsletter) and [social posts](https://dusk.bot/use-cases/social-media-posting) with the offer. include subject lines, preview text and links.

see also: [add content blocks in notion](https://dusk.bot/integrations/notion/add-multiple-content-blocks), [replace page content in notion](https://dusk.bot/integrations/notion/replace-page-content)

## what else can marketers do with claude code?

**claude code can turn a brief into a campaign plan and help you assess the results.** anthropic’s [marketing plugin](https://claude.com/marketplace/plugins/marketing) includes these skills. [9] [10] type `/` in claude code to find a skill after installing the plugin. [8]

| skill | give claude | ask claude |
| --- | --- | --- |
| `campaign-plan` | product details, audience, offer and deadline | where does the brief contradict itself? if the price is missing, ask me before drafting. |
| `brand-review` | writing rules and an approved email | which phrases sound out of place? rewrite them without changing the offer. |
| `seo-audit` | article titles, links and summaries | which articles answer the same question? group them before suggesting a new one. |
| `performance-report` | results by channel for the same dates | which channel brought in first orders? flag any channel that mixes new and returning buyers. |

keep each job in its own thread. verify testimonials against the original quotes and customer results against the underlying data. titles alone can’t tell you how often people search. ask for [market research](https://dusk.bot/use-cases/market-research) separately.

## how can a marketing agency reuse the same prompt?

**save the review as a claude code [skill](https://dusk.bot/guides/claude-skills) and keep client details out of it.** use the same filenames in each client’s campaign folder.

create a plain text file called `.claude/skills/review-offer/SKILL.md` inside the campaign folder. [11] start with these lines, then paste the review prompt underneath.

```
---
description: Compare campaign copy with the approved offer.
disable-model-invocation: true
---
```

start a new claude code session in that folder and type `/review-offer`. the `disable-model-invocation` setting stops claude from starting the skill on its own. [11]

try raising the minimum in nadia’s sample offer to $60. leave the ad alone. now “over $50” promises free shipping on a $55 first order that no longer qualifies.

## can claude code review a campaign every friday?

**yes. schedule a local task if the drafts live on your laptop.** keep claude desktop open and your computer awake. [12]

1. in **Code**, open **Scheduled** and choose **New task**.
2. name the review and paste the full prompt. under **Advanced settings**, turn on **Only on this computer**.
3. select the campaign folder. set the schedule to weekly on friday and choose **Create**. [12]

**for a site on github, choose a claude code cloud scheduled task.** you might know these as routines. each saves your prompt, repositories and connectors. a schedule, an api call or a github event can start a run. [4]

the review runs in anthropic’s cloud even with your laptop closed. each run counts against your plan. [4] a last-minute change saved only on your laptop won’t reach the cloud review. [12]

use `/loop` to repeat a prompt during an open session. [12] compare [claude code scheduling options](https://dusk.bot/guides/claude-code-routines).

## when would i use dusk bot for marketing?

**dusk bot suits an agency that wants separate chats and memory for each client.** we make dusk bot, a desktop app for running ai bots. each bot has its own job and app permissions. [1] [13] for a single campaign folder, i’d stay in claude code.

as of 28 december 2026, a dusk bot work license costs $12 a month. dusk cloud pro includes that license. your ai provider bills you separately. [14] [15]

for a solo marketer on monthly billing, these prices exclude tax and extra usage. [6] [14]

```
claude pro alone                     $20
with dusk bot locally    $20 + $12 = $32
with dusk cloud pro      $20 + $50 = $70
```

choose claude code as the bot’s ai and sign in. drop files into chat or choose **Attach files**. [1] [2] files the bot creates appear in chat. on your computer they live in its folder or a project folder you choose. [2]

for a weekly review, put `offer.txt` and the current briefs in a folder called `campaign` on the bot’s computer. give the bot that folder and send this request in chat. [3]

```
every friday at 9 am, read offer.txt in the campaign folder.
compare new or changed briefs there with the offer.
review all briefs on the first run, when the offer changes or if you can’t tell what changed.
if you can’t read the offer, tell me and stop.
quote unsupported claims here with the filename.
flag any brief you couldn’t read.
stay quiet if there’s nothing new to flag.
don’t edit, send or publish anything.
```

the routine card shows the next runs and gives you **Edit**, **Pause** and **Undo**. open the routine in the bot’s side panel to see recent runs or choose **Run now**. [3]

![Quill drafts a holiday newsletter in dusk bot and asks which subject line to use. The email promises holiday delivery for orders placed by 15 December.](https://dusk.bot/art/shots/question.webp?v=06bc03a4)

in this dusk bot demo, the draft promises holiday delivery. before choosing a subject line, ask where the 15 december cutoff came from.

## can dusk bot publish without asking me?

**yes. a new bot starts on Full access.** it can read and draft freely. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [5]

| where the bot works | how to keep control |
| --- | --- |
| sending through a connected app | set **Sending on your behalf** to **Ask every time**. **Allow a daily amount** lets even emails go out within that allowance. [5] |
| editing a page through a connected app | choose **read only** for that bot. on **Full access**, page edits can go through without asking. [2] [5] |
| clicking **Send** or **Post** in a browser | leave publishing accounts signed out. the sending rule doesn’t cover clicks on a website. [5] |

if you only need a review, leave social apps disconnected.

## questions

### can i use claude code for marketing without knowing how to code?

yes. the **Code** tab in claude desktop takes plain instructions and works on a folder without a terminal. [7] for a single headline, paste the offer and headline into claude chat on the $0 plan. claude code in the desktop app requires a paid plan. [6] [7]

### do i need a plugin to use claude code for marketing?

no. a campaign review only needs the files and a prompt. for a ready-made workflow such as an email sequence, look for anthropic’s marketing plugin. [9] [10] in a local claude code session, open **+** and choose **Add plugins**, or **Plugins** then **Browse plugins**. [8]

### will my friday review run if my laptop is asleep?

claude code cloud tasks run with your laptop asleep. local tasks need it awake. [4] [12] a local dusk bot routine also stops while the computer sleeps or the app is closed. if you return less than 12 hours late, it runs once. older runs are skipped. [3]

dusk cloud wakes for the review, but a shared folder only updates while your computer is on. let the latest offer sync before closing the lid. [16]

## sources

1. [dusk bot docs: ai and getting started](https://dusk.bot/docs/getting-started)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [claude code: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
5. [dusk bot docs: computer](https://dusk.bot/docs/computer)
6. [anthropic’s claude plans and prices](https://claude.com/pricing), checked 28 december 2026
7. [starting claude code in the desktop app](https://code.claude.com/docs/en/desktop-quickstart), checked 28 december 2026
8. [anthropic on desktop permissions and plugins](https://code.claude.com/docs/en/desktop), checked 28 december 2026
9. [anthropic’s marketing plugin](https://claude.com/marketplace/plugins/marketing), checked 28 december 2026
10. [anthropic’s marketing plugin for cowork and claude code](https://raw.githubusercontent.com/anthropics/knowledge-work-plugins/main/marketing/README.md), checked 28 december 2026
11. [creating a project skill in claude code](https://code.claude.com/docs/en/skills), checked 28 december 2026
12. [anthropic on local schedules and /loop](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 28 december 2026
13. [bots and threads in dusk bot](https://dusk.bot/docs/bots)
14. [dusk bot work licenses and cloud plans](https://dusk.bot/pricing)
15. [dusk bot billing and ai costs](https://dusk.bot/docs/account-and-billing)
16. [dusk cloud and shared folders](https://dusk.bot/docs/dusk-cloud)

## read next

- [**how do i use claude code from my phone?** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**repurpose an article without losing the advice** shorter copy can still keep the caveat.](https://dusk.bot/use-cases/content-repurposing)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
