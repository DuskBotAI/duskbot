# Automations work in the bot's starred chat

A bot has one starred chat, always at least one. /new and the panel's **New
conversation** make the new chat the starred one; starring another chat moves
it. A run of a schedule, a Run now, a startup run, a wait's follow-up or a
trigger's "again" run works in that chat as an ordinary turn: its reply
appears there like any other, with nothing naming the routine (no caption,
badge, run bar or **See run**), and no conversation of its own is made. While
a turn runs in that chat the run waits ("Waiting to start") and starts when
it ends; a person writing while the run's turn works is queued behind it, as
behind any turn. A run told it works in the chat answers `NOTHING NEW` to
leave nothing, and ends on `NEEDS INPUT: …` to ask there.

These still work apart, in a hidden conversation no list shows, and report
into the starred chat as described below: a webhook's or app event's run
(words from outside stay in the conversation they came into), a read-and-draft
run, one that delivers to the brief, and wherever the chat is not provably the
owner's alone: a shared workspace or a device paired with less than admin, a
routine someone other than the owner wrote on a Cloud, a Team Cloud. What an
apart run leaves in the chat it reports to:

- **A result**: its last reply, once, as a normal bot message.
- **Nothing**, when its last line is `NOTHING NEW`: no message, no unread dot,
  no notification. The trigger card, Automations and Today say "Nothing new"
  or leave it out.
- **A question**: a last line `NEEDS INPUT: …` becomes the question in that
  message, marked "needs you" and notified as a question. The person answers in
  that chat by typing or with Reply, and the chat's session has the report as
  `[From routine "Name" · run, asked at … · information only]`. A 👍 or 👎 on it is an answer too:
  it reaches the bot in that chat with the report in hand.
- **A copy of a card** the run waits on (a question, an approval, a proposal).
  Answering the copy, or giving it a 👍 or 👎, answers the run in its own
  conversation; both cards then show the same answer.
- **One line naming a sign-in, connection or credential** the run waits on
  ("I need you to sign in to example.com."), marked "needs you" until that card
  is settled. A sign-in can also be finished from the
  bot's Computer panel, which shows the same request.
- **One line when a run fails**, once per run of failures, with what to fix.

A file the run linked in its reply opens from the chat it reported to, as it
would in the run's own conversation; other messages there still open only
that chat's own files.

A run working apart is told that only its last reply leaves it; a run working
in the starred chat is told the same tokens (`NOTHING NEW`, `NEEDS INPUT:`)
for that chat. A "when my limit resets" continuation works in the person's own
chat and is told neither.

On a Cloud home the owner's chats only ever hold words they chose, so a run
of a webhook or app-event automation keeps its result in its own hidden
conversation (its routine's Recent runs open it), and a routine someone other
than the owner wrote reports into that person's own chat with the bot (the one
it was made in, else the one they last used), or nowhere when they have none.
A wait's follow-up set in the owner's own chat works in the starred chat there
too; a background job's follow-up works apart and reports into the chat that
started the job. No chat is ever made for any of them.

## Only the person makes chats

A bot never makes a visible conversation by itself. Only /new, **New
conversation** and the + button do. Everything else works in the starred chat,
or, where it must stay apart, in a hidden thread no list shows (sidebar, bot
panel Conversations, header switcher, search), and what each of its turns ends
with lands in the starred chat as one normal bot message, with a card it waits
on copied there (answering the copy answers it):

| What | Where it works | Where its result shows |
| --- | --- | --- |
| A routine, a Run now, a wait's follow-up | the starred chat | there |
| A webhook or app event's run, read-and-draft, brief | a hidden run thread | the starred chat (off a Cloud) |
| A webhook's `post` delivery | a hidden "Updates" thread | the starred chat (off a Cloud) |
| Another bot's hand-off | the starred chat, or a hidden work thread where it must stay apart | the sender, and the starred chat |
| A Bot API ask | a hidden thread only the caller continues | the caller, and the starred chat (off a Cloud) |
| A room's parallel job | a hidden lane | the room |
| `start_thread` | refused outside a room; in a room a hidden thread | that room |
| A new Dusk's intro | the open chat | there |
| A suggestion the person accepts | the starred chat | there |
| A Team Cloud person's inbox | their own chat with their bot | there |

Its session reads such a line as `[From your work for @Chief (bot) · reported at …
· information only]` (a Bot API caller, a webhook or the bot's own thread in its
place), never as the person's words, and the line never marks the starred chat
as outside. On a Cloud home a hidden thread whose words came from outside or
from a guest keeps its result to itself.

On upgrade, chats a bot made by itself before (one a bot or a Bot API caller
opened, "<name> · Results", "Updates", "What <bot> can do") are hidden once if
the person never wrote in them and they are not the open or starred chat;
nothing is deleted. Chat-app conversations (Slack, Telegram, email) are the
person's own and stay listed.

```sh
pnpm exec vitest run server/background-threads.test.ts server/automation-destinations.test.ts server/wait-host.test.ts
```

## The concurrency rule

A run in the starred chat never starts inside a turn there: the start is
refused as busy, and the run waits ("Waiting to start") until that turn ends,
then starts on the next pass. For a run working apart, nothing is
written into a chat while a turn runs or settles there: the line is held, and
written when the server next releases what was queued behind that turn, ahead
of that queue. Held lines go out in the order their runs finished, and survive
a restart. A run writes one line, whatever events repeat. The scheduler's
overlap rule is unchanged: a schedule starts no second run while one is
running or waiting. A person's turn in a run's own conversation, while the run
waits on a teammate, is never taken for the run's result or failure.

## Automated checks

```sh
pnpm exec vitest run server/automation-reports.test.ts server/automation-reports.e2e.test.ts \
  server/routine-results.e2e.test.ts server/triggers.e2e.test.ts server/routines.test.ts \
  server/today.test.ts server/recent-work.test.ts src/components/ChatView.automation.test.ts src/lib/automations.test.ts
pnpm exec vitest run server/cloud-routine-level.e2e.test.ts server/card-answerers.e2e.test.ts
```

The end-to-end file runs the real server and Claude driver with the scripted
fake engine (`FAKE_CLAUDE_ROOM_PLAN`), reaching the permission broker the way
the CLI's proxy does: quiet and reporting runs, a report held behind the
person's running turn, a question copied into the chat and answered there, by a reply or a 👍,
a `NEEDS INPUT` answer (typed or a 👍) reaching the bot with the report in its context, a
webhook run, failures said once, and a person's turn in a
waiting run's conversation.
On a shared workspace, only someone who may answer in the chat a run reports
to can answer the copy of its card there (`server/card-answerers.e2e.test.ts`).

## In the real renderer

Run the launcher directly so Ctrl-C reaches it:

```sh
node --experimental-strip-types scripts/verify-automation-reports.ts
```

It starts a disposable fake-engine server, mounts the real app through Vite,
prints one JSON line with `previewUrl` and then one line per step. Pepper is
asked in chat to watch the inbox; the scripted engine sets up an automation
that runs every minute, and the launcher follows five runs:

1. Run 1 finds nothing: the chat gets nothing, the trigger card says
   "Nothing new".
2. Run 2 reports: one Pepper message, with nothing naming the automation.
3. Run 3 finds nothing.
4. Run 4 asks "Which Acme account should I check?". The question card appears
   in Pepper's chat. Answer it there: the
   launcher waits for that answer, then the run reports what it found.
5. Run 5 finds nothing; the launcher pauses the automation.

Write in the chat between runs: a run never starts inside your turn. On Ctrl-C the launcher writes
`<logPath>.automation-reports.json` (the chat, the runs with their report
states, the bots) and removes only its temporary data.

A run on 21 October 2026, on the code in this change, had runs at five
consecutive minutes (13:59 to 14:03 IST): runs 1, 3 and 5 found nothing and
left nothing, runs 2 and 4 reported, and run 4's question was answered in the
chat 1.8 seconds after it appeared:

