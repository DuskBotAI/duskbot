---
title: "Microsoft Teams bot for decisions buried in channel replies"
description: "Read a Teams channel thread through its last reply, compare it with meeting notes and find stale pinned instructions without posting to the channel."
url: https://dusk.bot/integrations/microsoft-teams
---

# find the decision halfway down a teams thread

**bring the decision to the next meeting, even when it sits twelve replies below the original proposal.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/microsoft-teams#how-made)

give a dusk bot the microsoft teams thread and ask who agreed to what. it can read replies, compare them with an available meeting transcript and return the lines that settle the question in your dusk chat.

## what a bot can do in Microsoft Teams

**name the place where people actually answered.** a channel post, a chat pin and a meeting transcript each have a different id. start with the one that holds the decision. use the others when the team needs to reconcile two versions.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get Teams channel message | read | open the proposal at the top of a known channel thread |
| List channel message replies | read | read what colleagues accepted or changed in later replies |
| List pinned messages | read | collect instructions pinned in a particular chat |
| List meeting transcripts | read | find transcript records available for the meeting you named |
| Get meeting transcript content | read | read the words behind a disputed meeting note |
| Send Channel Message | send: emails wait for your yes, the rest can go out alone | publish a reviewed announcement as a fresh channel post |

composio, the connection service behind dusk bot's apps, lists **253 Microsoft Teams actions** (version 20261120_00, read 20 november 2026 [4]). dusk bot treats 127 as reads, 7 as sends and 119 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send channel message.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [meeting notes](https://dusk.bot/use-cases/meeting-notes), [confluence](https://dusk.bot/integrations/confluence)

## connect Microsoft Teams

1. open **Connected apps** in the sidebar.
2. pick Microsoft Teams and sign in on Microsoft Teams's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Microsoft Teams.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot the team, channel and parent message ids for a recurring discussion.** connect microsoft teams in connected apps and allow the named read actions. for a chat pin review, give it the chat id instead. channel replies belong to their parent post. put the planning call’s online meeting id in the bot’s job.

## routines to copy

**agree on what counts as a decision.** some teams use an owner’s yes. others need a date and a named person to act. tell the bot which evidence to bring back.

### decisions in the launch thread

```
at 4 each weekday, open our launch thread in teams. read the original message and every page of replies. list decisions made today, the person who agreed and the line that confirms each one. leave suggestions under open questions here.
```

weekdays at 4 pm · confirmed decisions with the replies that support them

### meeting promises

```
every thursday at 3, read the available transcript for the planning call whose online meeting id is in your job. pick out promises people made in their own words. show the speaker and deadline when the text gives them. bring me any unclear ownership. do not post minutes.
```

thursdays at 3 pm · commitments for the meeting organizer to confirm

### instructions pinned in chat

```
every monday at 9, read all pinned messages in our operations chat, including their text. find any that name a date already past. quote the instruction and date here so i can decide whether to keep the pin. leave the pins alone.
```

mondays at 9 am · pinned instructions with dates worth revisiting

## what it asks you first

**keep the decision note in dusk until someone chooses its audience.** posting a channel message counts as a send. the post action creates a new top-level message. it will not put the note under the proposal. editing an existing channel message is a change and has no send prompt.

a new bot starts on **Full access**, where channel messages can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## what it cannot do

- **retrieve a transcript that the meeting does not have.** the transcript content action needs a calendar-backed online meeting with an available transcript.
- **read a whole channel thread from its parent alone.** replies have their own action. it can take several pages to reach the last one.
- **start a routine the moment a teams reply lands through this connector.** choose a review time or ask in dusk when you need the answer.

## when the team still disagrees

**a summary cannot break a tie.** if the replies contain two different launch dates, give the owner both lines. if you need a decision in a live conversation, ask the people in teams. use the bot to recover the record once the discussion has moved on.

## what it looks like

a fictional example.

before

```
helen cross proposed tuesday in the first channel post. later she agreed to thursday after the installer changed dates.
```

after the bot

```
agreed date: thursday. helen confirmed it in the later reply. tuesday was the initial proposal.
```

an illustration with made-up names and numbers.

## questions

### will this bot join our meeting to take notes?

**the transcript routine reads a transcript after one exists.** give it a supported meeting id. if there is no transcript to read, it should say so.

### does a pinned message belong to a channel or a chat here?

**the pin lookup takes a chat id.** give it the operations chat for that routine. a channel thread needs the team, channel and parent message instead.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permissions](https://dusk.bot/docs/computer)
4. [composio, Microsoft Teams toolkit (catalog version 20261120_00)](https://docs.composio.dev/toolkits/microsoft_teams), checked 20 november 2026

## read next

- [**a slack assistant that finds the decision in the thread** catch up without losing the thread.](https://dusk.bot/integrations/slack)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
