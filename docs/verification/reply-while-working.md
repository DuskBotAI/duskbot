# Reply while working

## Sub-features

- The person's own message, sent in their one-to-one chat while the bot works,
  gets a quick reply from a small fast model in a separate call, usually within
  a few seconds, as an ordinary bot message (`sideReply: true`, no `turnId`,
  so no tool chips, receipts or "Worked for" fold). The working line stays
  below it.
- The same call decides what happens to the running task:
  - **answer** (a question or small talk): only the reply; the turn runs on
    untouched and never sees the question.
  - **steer** (extra information or a correction): an acknowledgement, and the
    person's words go into the running turn with a note not to answer them on
    their own. An engine that cannot take input mid-turn, or a turn that is
    ending, gets them first in the queue, so its continuation runs them.
  - **task** (a separate new ask: something else to find, make or check, or a
    question that needs a lookup): an acknowledgement, and the ask goes into the
    running turn with a note to do it alongside the first and open each result
    with which ask it finishes; the first task is never stopped. An engine that
    cannot take input mid-turn gets it first in the queue, and the reply says it
    starts once the current task is done. Later quick replies see every ask the
    turn has taken on.
  - **stop**: the reply, then the person's own Stop.
  - **redirect**: the reply, the new ask queued first, then Stop, so it runs next.
- No quick reply (no writer, an error, a timeout after 12 s, an unreadable
  answer): the message goes into the running turn with a neutral note (take it
  in, or do it as well if it is a separate ask, and keep the earlier task going
  unless told to stop), or is queued first when the turn cannot take it, with
  person-first.
- Never in rooms: room messages keep queueing for the room's next turn and room
  routing picks who answers. Never for apps, teammates, routines, relayed
  lines, calls, images, an explicit queue or restart choice, a turn waiting on
  the person, or with `features.quickUpdates` off.

## Enter steers, Ctrl/⌘+Enter queues

In a one-to-one chat Enter (a tap of Send on a phone) steers by default: the
line shows in the chat at once as an ordinary user bubble and nothing waits
above the composer. Ctrl/⌘+Enter (a held Send on a phone) is the explicit
queue: only that message waits in the card above the composer, until the turn
ends, on every engine. Settings can swap the two.

| Engine | How a steer reaches the running turn |
|---|---|
| Claude Code | written to the CLI's stream-json stdin mid-turn; read at the next model call |
| Codex | `turn/steer` on the app-server's live turn |
| API bots (OpenAI-compatible, OpenRouter, Groq, Cerebras, Mistral, Claude API, xAI, ...) | added to the running loop's messages before its next request |
| Pi, Muse Code | the engine's own mid-turn input |
| ACP engines (OpenCode, Gemini, Kimi, Qwen, Copilot, Cursor, Cline, Grok, Droid, Antigravity, Hermes) | no mid-turn input: the quick reply's `steer` stops the turn and carries on with the line; with no quick reply the line is shown at once, runs first after the turn, and person-first stops a tool call it has waited 60 s on |

In advanced mode (`features.advancedStopInComposer`, which follows advanced mode
unless set) the composer's call button is Stop while a turn runs and the call
button again once it ends; where there is no call button (live calls off, a
room) Stop takes the mic's place the same way.

## Who writes the quick reply

The `side-reply` side job (`server/side-jobs.ts`), on the engine running the
thread, in a call of its own beside the turn:

| Engine | Quick reply |
|---|---|
| API bots (OpenAI-compatible, OpenRouter, Groq, Cerebras, Mistral, ...) | the bot's own provider in a separate request, on the engine's fastest model (`fastModelFor`) |
| Claude | a separate one-shot `claude -p` process on the person's Claude sign-in, on Claude Haiku (`claude-haiku-5-5`) without tools |
| Codex | a separate one-shot `codex exec` in an empty folder, on the small model Codex's background route picks |
| ACP engines (OpenCode, Gemini, Kimi, Qwen, Copilot, ...) | a separate one-shot ACP session in its own process, on the engine's default model |
| Pi, Muse Code, Antigravity (no one-off call) | the helper model when one is set, else OpenCode's free backup when installed and the bot's helper switch is not off |

Concurrency: every row is a separate request or process, so it runs while the
turn holds its own session. One-shot CLI processes take longer to start than an
API request.

## Driving it

The responder is scripted with `FAKE_CLAUDE_TEXT_ROUTES` (a file of
`{"marker": "reply"}`; the first marker the one-shot prompt contains wins, so
list the newest message's marker first), and the long task with `--script`,
whose `{"ifSteered": "..."}` step says its text only once a steer arrived.

```sh
FAKE_CLAUDE_TEXT_ROUTES=$PWD/routes.json \
  node --experimental-strip-types scripts/control-dusk.ts ui launch --script "$(cat script.json)"
```

`routes.json`:

```json
{
  "<<<\nok please stop now": "{\"kind\":\"stop\",\"reply\":\"Okay, I've stopped.\"}",
  "<<<\nonly direct flights please": "{\"kind\":\"steer\",\"reply\":\"Got it, direct flights only.\"}",
  "<<<\nare you doing this yourself?": "{\"kind\":\"answer\",\"reply\":\"Yes, I'm doing this myself.\"}"
}
```

`script.json`: an ack, `mcp__agents__set_status`, a search, waits of 12 s
between fetches, `{"ifSteered": "Switching to direct flights only."}` after a
wait, and a 60 s wait before the result.

The preview's composer reaches the fixture over plain loopback, which is not a
person's own send (only a session or the desktop app's is), so send as a paired
person: `POST /api/auth/pairing`, `POST /api/auth/pair` with the code, then
`POST /api/bots/BOT_ID/messages` with `authorization: Bearer TOKEN`. The
renderer shows the result over SSE.

Expected, in `GET /api/bots`: the question's row is `steered: true`, a
`sideReply` bot row follows it within a second and the turn stays busy with its
next tool call after it; the steer gets its `sideReply` acknowledgement and the
turn then says the `ifSteered` text; the stop gets its reply, a
`stopped: You stopped this.` row and `busy: false`. The server log has one
`side reply: answer|steer|stop in THREAD after N ms` line per message.

The permanent form is the `replies while working` and `several things at once
in one chat` cases in `server/steer-e2e.test.ts`; routing, timeouts, ordering and who gets a quick
reply are in `server/host/side-replies.test.ts`, and the writer choice in
`server/side-jobs.test.ts`.

### Last exercised

2026-11-17 against the fake engine: answer, steer and stop each 104 to 119 ms
after the message (the fake responder answers at once); light and dark
screenshots in the desktop chat. Not exercised against real engines.

2026-11-24, no quick reply: on the fake engine with `FAKE_CLAUDE_TEXT_FILE`
holding `__FAIL__` (log: `side reply: none ... the message takes its usual
path`), a paired person's second ask reached the running turn with the neutral
note. On Codex with the responder forced to time out, the old raw steer
answered only the second ask and dropped the Word file the first one asked
for; with the note, one reply carried both.
