---
title: "Trello bot for overdue cards in email, Telegram or Discord"
description: "Set up Trello’s overdue email report, find unassigned cards with one search, or ask a read-only bot which print jobs still need signoff."
url: https://dusk.bot/integrations/trello
---

# do i need a trello bot to find overdue cards?

trello free can email you up to 100 overdue cards per report without a separate bot. [3] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/trello#how-made)

open **Automation** on the board and choose **Email reports**, then **Overdue cards**. [3] to ask about cards in telegram or discord, connect trello to dusk bot. [1] [5] on your computer, dusk bot costs $0 for personal use or $12 a month for work. [6]

## what a bot can do in Trello

**for a one-time list, type `is:open due:overdue` in trello’s search box.** add `-has:members` to see only unassigned cards. [7]

for the email report, pick a time and add up to 10 recipients. send yourself a test, then select **Schedule report**. [3] [4]

if the email shows exactly 100 cards, there may be more. open the board and press `f` to filter by due date. press `x` to clear the filters afterwards. [3] [12]

dusk bot is a desktop app for running ai bots. it can compare the attachments and checklist on each card. try asking “which jobs in ready for print have a proof attached but still need signoff?”

all six actions below are read-only. the setup assumes **Ask for approval** for edits and **Ask every time** for sends through connected apps. [8]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get board's lists | read | identify the lists your team treats as finished, such as packed and collected |
| Get cards by board ID | read | read open cards, including ones nobody has edited lately. one request returns up to 1,000 cards |
| Get card members | read | list everyone on a late card and flag cards with no members |
| Get card checklists by ID | read | see whether someone ticked the proof signoff item |
| Get card attachments | read | look for the proof by filename and file type, even if another attachment is the cover |
| Get card actions by id | read | find the last move into waiting, even if someone added a comment yesterday |

composio, the connection service behind dusk bot's apps, lists **336 Trello actions** (version 20261116_01, read 20 november 2026 [13]). dusk bot treats 150 as reads, 2 as sends and 184 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [dropbox](https://dusk.bot/integrations/dropbox), [trello outages, day by day](https://dusk.bot/status/trello)

## connect Trello

1. open **Connected apps** in the sidebar.
2. pick Trello and sign in on Trello's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Trello.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot read-only access to trello for these reports.** select **Connect apps** in dusk bot. link your own composio account. [1] a pasted trello token skips the read-only setting.

paste the board link into the chat. last season’s board might have the same list names. ask “which lists are open on this board?” then name the ones that count as finished and the checklist item your team uses for signoff.

## routines to copy

**send one of these messages in the same chat as the board link.** replace the print shop’s list names with yours. open the routine in the bot’s side panel and select **Run now** to compare its first report with the board. [2]

### which cards are overdue at 7 am?

```
every weekday at 7 am, read all open cards in open lists on the trello board i linked. skip packed and collected. include only cards whose due time has passed and whose due date is still incomplete.

put unassigned cards in a separate group first. sort each group by earliest deadline. give me the card link, list, due time with time zone and all card members here. tell me if you couldn’t read the whole board. otherwise stay quiet if none are late. leave the board alone.
```

weekdays at 07:00 · an [overdue list for standup](https://dusk.bot/integrations/trello) in chat

### which jobs in ready for print still need a proof or signoff?

```
every weekday at 2 pm, open the cards in ready for print on the trello board i linked. look for an attached pdf with “proof” in its name and a ticked “proof signoff” item.

if either is missing, link the card here. say what’s missing and suggest one question for the shift lead to ask. distinguish an unticked box from a missing checklist item. don’t post a comment or move the card.
```

weekdays at 14:00 · a question for each job missing a file, a signoff or both

### which decisions have waited more than a week?

```
every thursday at 3 pm, read the waiting list on the trello board i linked. find each card’s last move into waiting. ignore later comments and unrelated edits.

for cards that arrived more than 7 days ago, give me the link, move date and question from the description here. if there’s no question, say so. list cards with no visible move separately under “date unknown”. leave the cards in place.
```

thursdays at 15:00 · the decision each job needs and how long it has waited

## what it asks you first

**moving a trello card, changing its due date or adding a comment counts as an edit.** if you grant write access, dusk bot can do all three without asking on **Full access**. choose **Ask for approval** to review each edit. you can also tell the routine “ask me before you change anything.” [8]

sending rules don’t cover trello comments. a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [8]

see also: [clickup](https://dusk.bot/integrations/clickup)

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

these settings let you review edits and sends through connected apps. you choose them for each bot.

## what it cannot do

- **recover every move.** trello can omit old actions. the earliest visible edit may be days after the card arrived in waiting.
- **identify the approver from an attachment alone.** a file called `final.pdf` can still be waiting for signoff.
- **move a card through a read-only connection.** the shift lead gets the link and decides where the job goes. [1]
- **run on a sleeping computer.** keep dusk bot open and the computer awake. if you return less than 12 hours late, the routine runs once. dusk bot skips older runs. [2]

## how do i ask about trello cards in telegram or discord?

**ask the bot that reads your trello board to set up telegram or discord.** paste your botfather token for telegram or your discord bot token. claim the bot with the pairing link or code. [5]

only you can talk to the bot until you allow another person or group by name. try asking “which overdue cards in artwork have no members?”

## can trello free email my team every weekday?

**yes, if you stay within the workspace’s monthly quotas.** trello free includes 250 automation runs and 250 automation emails. one report counts as one run, but each recipient uses one email. [9]

say 10 people get the report on each of 22 workdays. that leaves 30 emails for all other automations in the workspace.

```
22 reports × 10 recipients = 220 emails
250 emails − 220 emails = 30 emails left
```

to see how much you’ve used, open **Automation** on any board, then **Activity** and **Workspace activity**. [9]

## can ruben’s menu cards go to press?

**ask ruben first.** the proof is attached, but the signoff box is still empty.

trello card

```
menu cards · ready for print
attachment · menu-proof.pdf
[ ] proof signoff
approver named in the brief · ruben
```

question for the shift lead to ask

```
ruben, have you approved the attached menu proof for this print run?
```

an illustration with made-up names and numbers.

see also: [asana](https://dusk.bot/integrations/asana)

## questions

### can i still add butler bot to trello?

no. trello no longer supports the old butler bot. new users get built-in automation instead. [10] to archive cards when they move to done, open **Automation**, choose **Rule**, then **Create automation**. pick the move as the trigger and archive as the action. select **Save**. [11]

### does every member on a trello card own the deadline?

no. the member list tells you who’s on the card. if your team records the owner in the description, tell the bot where to look. otherwise ask it to list everyone without picking a lead.

### why is a card due today missing from the overdue list?

the 7 am routine compares the full due time with the time it runs. a card due at noon is still on time. the routine uses the card’s deadline, so an overdue checklist item alone won’t put it on the list.

### what if a card has no due date?

ask for a separate list of active cards with no deadline. if your team rarely sets dates, use the time each card entered waiting to spot stalled jobs.

## sources

1. [dusk bot docs, connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [atlassian, trello email reports and their limits](https://support.atlassian.com/trello/docs/creating-reports-with-butler/), checked 28 december 2026
4. [atlassian, trello automation and scheduling a report](https://support.atlassian.com/trello/docs/automation-overview), checked 28 december 2026
5. [dusk bot changelog, telegram and discord](https://dusk.bot/changelog)
6. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
7. [atlassian, trello search operators](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/), checked 28 december 2026
8. [dusk bot docs, approval levels](https://dusk.bot/docs/computer)
9. [atlassian, trello automation quotas by plan](https://support.atlassian.com/trello/docs/butler-quotas-and-limits/), checked 28 december 2026
10. [atlassian, butler bot and built-in automation](https://support.atlassian.com/trello/docs/butler-bot-vs-butler-in-trello/), checked 28 december 2026
11. [atlassian, creating trello rules](https://support.atlassian.com/trello/docs/create-and-manage-automations/), checked 28 december 2026
12. [atlassian, board filters and keyboard shortcuts](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/), checked 28 december 2026
13. [composio, Trello toolkit (catalog version 20261116_01)](https://docs.composio.dev/toolkits/trello), checked 20 november 2026

## read next

- [**ai teammates for a small team with work to finish** small jobs, clear handoffs, human owners.](https://dusk.bot/ai-teammates)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**how do i use ai to label gmail messages in bulk?** archive the notices. keep the replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
