# Conversation context compaction

Long direct conversations can summarize older exchanges before the next turn.
The full transcript, its branches and attachments are retained. The new session
gets a bounded summary plus recent exchanges; later turns resume that session.
A visible, expandable note explains what was summarized, even with tool chips off;
when no model wrote the summary, it says the agent continues from recent excerpts only.

## Exercise the real path

```sh
pnpm exec vitest run server/context-compaction.e2e.test.ts
pnpm exec vitest run server/context-rebuild.test.ts server/compaction-summary.test.ts server/compaction-archive.test.ts server/context-budget.test.ts server/delta-context.e2e.test.ts
pnpm exec vitest run server/side-jobs.test.ts server/helper-model.e2e.test.ts
pnpm exec vitest run server/store.test.ts server/config.test.ts src/components/DigestChip.test.ts
pnpm test:packaged-server
```

The API fixture launches the shared isolated server and fake engine. It uses
`control-dusk` for create, send, wait, edit and Stop. Its new manual operation is
`POST /api/bots/:id/compact` with `{ "threadId": "owned-thread-id" }`; this uses
normal turn admission, returns 202, and completes through that thread's ordinary
busy/idle state. The route accepts no agent-written summary or file path.
From 80% of a known window, the bot's 1:1 header shows the figure with a
**Compact now** button that calls this route (hidden again once a compaction
record is newer than the last reply).

## /new, /compact and hours away

- **`/new`** starts a fresh conversation for the bot. The chat it was typed in
  captures what it taught to memory at once (not after its quiet minutes)
  and stays in the bot's conversations as it was, where `session_search`
  still finds it. Typed in a chat with nothing said yet, it keeps that chat.
  The chat it lands in gets one centered line, "New session started" (an
  activity row marked `newSession`: never the notice card, the sidebar's
  line or the mascot's news, never read by the model). `/reset` is read the
  same way.
- **`/compact [focus]`** summarizes the conversation now, as Compact now does;
  the words after it go to the summary writer as what to keep in full
  (`POST /api/bots/:id/compact` takes the same as `focus`, at most 1,000
  characters). `/compress` is read the same way.
- **Where:** the composer's `/` menu lists both on desktop and phone (direct
  chats, not rooms). Sent as a whole message through
  `POST /api/bots/:id/messages` (an older app, a script) they act the same
  way and answer `{ ok, threadId, command }`, where `threadId` is the new chat
  after `/new`; a repeated `sendId` answers alike and starts nothing twice.
  Telegram and Discord read them (shared/chat-commands.ts), and Telegram's
  command menu lists them unless the bot's owner set commands of their own in
  BotFather.
- **Hours away** (server/idle-compaction.ts): a direct conversation the
  person has not written in for `context.idleCompactHours` hours (6 by
  default; `0` turns it off, as does `autoCompact: false`;
  `DUSK_IDLE_COMPACT_HOURS` wins) is summarized in the background once its
  context is 32k tokens or more. The clock is the person's own last message
  (`askedAt`): a routine's post or a teammate's report does not keep a chat
  awake. A sweep runs a minute after start and every 5 minutes, at most 3
  summaries each, for absences that began in the last 3 days, never while
  the bot is busy, a message is queued, a teammate works on the chat, a
  wait has fired, or one of the bot's routines runs or is due (the same
  checks as warm summaries, `conversationHold`). A turn that starts drops
  the summary being written. Once per absence; a chat already summarized
  since the person's last message is skipped. The summary row carries
  `awayHours`.
- **Shown in the chat:** only a compaction the person ran (`/compact`,
  Compact now) shows, as one centered line, "Compacted this chat. The whole
  chat stays here". Automatic ones (the size threshold, hours away) are
  silent: their record is kept for the replay, search and debugging, never
  rendered. While a compaction the person waits on runs, the chat's working
  line reads "Compacting this chat. This can take a minute" (the wire task's
  `compacting`); a message sent meanwhile queues, and Stop ends it with no
  late summary.
- **Threshold:** 80% of the model's window, never past 200,000 tokens unless
  the bot's own `compactAt` (its Sessions page: 50%, 70%, 90%) or
  `context.compactAt` names one (a 1M model used to fold at 800k).
- **Fresh session** (the bot's Sessions page, `freshSession`, server/fresh-session.ts):
  never by default; every day (the person's first message from 4 am in their
  time zone) or after 6 or 24 hours with no message from them, that message
  starts the bot's context empty. A hidden compaction record with `fresh`
  and no summary marks where; the replay gives the model only a line saying
  the earlier messages are saved and `session_search` finds them. Silent,
  once per message (a retried turn adds none), direct chats only (not rooms,
  routines or a bot's own jobs). Hours away skips a bot whose idle span is
  no longer than its own.
- **Reading a long chat:** a fold off the person's time (asked for, warm, or
  hours away) gives the summary writer up to 160 KB per call, oldest first,
  carrying the checkpoint so far, at most 8 calls of 90 s each; a fold at a
  turn's start still reads one call of 60 KB in 20 s. The summary frame tells
  the bot the whole chat is saved and `session_search` finds an exact detail.

```sh
pnpm exec vitest run server/idle-compaction.test.ts server/compaction-summary.test.ts server/context-budget.test.ts server/context-rebuild.test.ts
pnpm exec vitest run server/chat-commands.e2e.test.ts server/fresh-session.test.ts server/messengers/telegram.test.ts src/components/bot-panel/modals/SessionsModal.test.ts src/lib/receipts.test.ts
```

`server/chat-commands.e2e.test.ts` runs the real server with the fake Claude
Code: `/compact <focus>` and `/new` sent as messages (never reaching the
engine as words, a retried `/new` making no second chat, the new chat's first turn carrying no summary), and a chat
left alone summarized by the sweep in seconds (`DUSK_IDLE_COMPACT_HOURS`
0.0005, `DUSK_IDLE_SWEEP_MS`, `DUSK_IDLE_COMPACT_MIN_TOKENS`, test-only), after
which the next turn starts a fresh session from the summary with the
session_search pointer and the last two exchanges word for word.

## What a summary holds

A summary is a checkpoint (`server/compaction-summary.ts`):

- **Helper sections:** the helper writes it under fixed headings: Goal,
  Constraints and preferences, Progress (done, in progress, blocked),
  Decisions, Open items and next steps, and Critical context (names,
  numbers, paths, links and ids, copied exactly). With no helper, recent
  excerpts take that place.
- **Fixed parts:** three parts follow that no model writes:
  - every message the person sent in the folded part, word for word (each
    cut to 700 bytes; past 4,400 bytes the opening ask and the newest stay);
  - identifiers matched by pattern (links, emails, paths, ids, amounts,
    dates);
  - one line per earlier fold naming
    `task-workspaces/<bot>/<thread>/context-archive/through-<id>.md`. That
    file holds the folded part's tool calls with their full results (secrets
    masked). Engines with file tools only. A chat working in a project
    folder keeps read access to its own folder (`engineReadScope`: Claude
    gets it as `--add-dir`, and Codex's profile does not hide it). In the bot
    box only the working folder is mounted, so a boxed chat working outside
    its own folder gets no archive.
- **Later folds:** a later fold carries the earlier checkpoint's quotes,
  identifiers and archive lines forward.
- **Framing:** the replay labels the summary reference only. It tells the
  model not to redo what the summary lists, to answer the latest message,
  and to keep acting with its tools on work in progress.
- **Memory:** the fold first flushes the thread's waiting memory capture.
  Turns being folded reach memory through capture's usual trust rules
  without waiting for the two quiet minutes. The flush adds no extra model
  call.

Room summaries (`server/host/room-earlier.ts`) use the same checkpoint. They
quote what people in the room said, up to 2,400 bytes, and are capped at
7,500 bytes. Rooms have no archive.

`scripts/compaction-eval/` measures recall of early facts and task
continuation across two folds of a 42-turn chat on a live model.

## Warm summaries: summarizing while the conversation is idle

Both kinds of compaction above run when the next turn starts, on the person's
time. On a Team trial every first answer slower than 35 s was Claude Code
summarizing a conversation of about 162k tokens at the start of the person's
turn (35 to 58 s, warm cache or not). A warm summary writes that summary in
the idle gap after the turn before, while the prompt cache is still warm, so
the next turn starts small.

- **When:** a direct conversation (not a room or a routine's run) whose turn
  ended with 100k tokens or more of context gets one about 3 minutes later. A
  conversation at 80% or more of where Claude Code summarizes by itself
  (`DUSK_CLAUDE_AUTOCOMPACT`, 200,000 by default) gets one about 10 seconds
  later, because its next turn would summarize anyway. For other engines,
  dusk bot's own fold runs while idle once the conversation is at 85% of
  the threshold its next turn would fold at.
- **Claude Code:** `/compact` with instructions to keep the person's latest
  requests and every open question (open question cards are named), on a
  fork of the session (`--resume <session> --fork-session`) launched with
  the live process's exact contract, as the keep-warm ping is. It therefore
  reads the cached prompt start and keeps the conversation's tool list. No
  tool can run in it, and the engine hooks never hear it. When it finishes,
  the conversation moves to the fork: the old process is closed, and the
  next turn resumes the fork.
- **Word for word:** the person's last two messages and everything since
  count as not yet seen by the new session. The next turn sends them on the
  existing "not seen yet" path, which is saved with the conversation.
- **Not shown in the chat:** the row "summarized this conversation while it
  was idle; the latest messages carry on word for word"
  (`server.warmSummary.summarized`) is kept, marked `autoSummary`, and hidden
  in every mode and from the sidebar preview, as every automatic compaction
  is; rows from before the mark are known by their words. dusk bot's own fold
  is silent too.
- **A turn that starts meanwhile wins:** the summary is abandoned and nothing
  changes. The exception is a turn that would summarize at its start anyway,
  which waits (up to 3 minutes) for the summary already being written rather
  than writing a second one.
- **Skipped while work is due:**
  - a message waiting in the queue;
  - a teammate working on this conversation's request, or one whose answer
    it awaits;
  - a wait that fired and will carry on here.

  It is retried, every 2 minutes for up to 50 minutes after the turn (the
  cache's life), while the bot is busy, memory is short, or one of the bot's
  routines is due.
- **Opening the conversation:** the app's presence ping names the chat that
  is open. That starts a summary the next turn needs right away, and keeps
  the conversation's engine process alive for 10 minutes past the person's
  last activity.
- **Turning it off:** `context.autoCompact: false` turns warm summaries off
  with the rest of automatic compaction; `DUSK_WARM_SUMMARY=0` turns off only
  warm summaries. The summary's model call is booked to the bot like a
  keep-warm ping.

```sh
pnpm exec vitest run server/warm-summary.e2e.test.ts
pnpm exec vitest run server/warm-summary.test.ts server/host/warm-summary-host.test.ts server/drivers/claude-warm-summary.test.ts server/thread-presence.test.ts server/routes/presence.test.ts
```

The fixture runs the real server with the fake Claude Code:

- the conversation grows 20k tokens a turn from 110k;
- Claude Code's own compaction fires at 162k and takes 6 s (standing in for
  35 to 58 s);
- warm summaries run at 1/100 of their delays (`DUSK_WARM_SUMMARY_TIME_SCALE`).

It proves:

| Case | Time to the next reply |
|---|---|
| Off: the turn waits for the CLI's compaction | about 6.2 s |
| On: the conversation was summarized while idle | about 0.3 s |
| A message sent while the summary it needs is written | about 5.4 s (the rest of that summary, not a second one) |
| A message sent during a summary it did not need | under 0.5 s; the fork is dropped |

It also proves:

- the summary ran on a persisted fork with `/compact`, and the next turn
  resumed that fork;
- the last two exchanges reached the engine word for word, and the first did
  not.

The times are kept in
`<tmp>/duskbot-verification-evidence/warm-summary-timings.jsonl`. No live
model runs: whether a real Claude Code honours `--fork-session` for
`/compact` in print mode is checked only by the fake.

## Rooms

A room turn resumes no stored session: every turn re-sends the room's
bounded recent transcript (but see Room sessions below). What grows is the
warm provider process a driver keeps between one bot's consecutive turns in
a room (Claude's idle reuse).
Each settled room turn records that bot's last measured prompt for the room's
thread (in memory, like the warm process itself) and the room wire carries it
as `memberContext`. From 80% the roster avatar gets a mark and a line under
the header offers **Compact now**: `POST /api/groups/:id/members/:botId/compact`
(202; 409 before a reading, 404 for a non-member). It runs nothing; the bot's
next turn in that room starts with the existing `sessionReset`, so a fresh
provider session gets the same bounded transcript every turn gets. Before a
room turn, a bot at or above `context.roomCompactAt` (default `0.9`, read like
`compactAt`) is compacted the same way without asking; `autoCompact: false`
turns that off, but not the button. Either way the room shows an activity line.
A reading lives only as long as the warm process it measures: it is dropped
when another member's turn dispatches on the same engine in that thread (the
driver replaces the thread's one warm process), and once it is older than the
session idle window or the thread's keep-warm hold, whichever ends later.

```sh
pnpm exec vitest run server/room-context.e2e.test.ts server/room-context.test.ts src/lib/context-warning.test.ts
```

The fixture proves a warm process is kept below the threshold or with
automatic compaction off, and replaced after Compact now and above 90%, and
that another member's turn replaces a bot's process and clears its warning.

### Room sessions (off by default, Claude Code only)

With `"context": { "roomSessions": true }` in config.json (or
`PATCH /api/config`; `DUSK_ROOM_SESSIONS=1` / `0` wins over the file), a room
member whose own provider session is known to hold the room is sent only the
lines that session has not been handed, under one note, instead of the
bounded transcript again. The room remembers, in memory, which native session
ran each member's last turn in a thread, which lines it was handed and how
each read. A line that reads differently now than when it was shown is sent
again, marked as replacing the earlier copy: a teammate's report, whose row
is rendered from the request's state at that moment, and a line with an
attachment, which reads without its tag on the turn that carries the image
and with it afterwards. (A digest row is only given a file list where a
turn took a checkpoint, which room turns do not; it would be sent again
too.) With the setting off nothing is remembered or computed.

Only Claude Code is covered, and only when all of these hold: the CLI is new
enough to declare strict resume (2.1.267), and the turn mounts the
engine-hook channel (on unless `DUSK_HOOKS=0`), which is how the harness hears
that the engine compacted a session. Codex, ACP agents, Pi, Muse Code and the
API models keep the call described above whatever the setting says, and so
does Claude Code without the hook channel.

Every other turn is the call described above, unchanged:

| When | The member's turn |
|---|---|
| Its first turn in the thread, or after a server restart | whole transcript |
| Another member's turn came between, on the same engine instance (the driver keeps one process per thread) | whole transcript |
| Its last turn failed, was stopped, held, timed out, or ended in another session than it began in | whole transcript |
| Compact now, or the automatic 90% threshold | whole transcript, fresh session, the usual line |
| **Claude Code compacted the session** (`PreCompact`, `SessionStart` with source `compact`) | whole transcript on the same warm session: it holds the CLI's summary now, not the room's lines. Also for a turn that was running when it compacted |
| Its last measured context here is at 80% or more of where the engine compacts (`DUSK_CLAUDE_AUTOCOMPACT`, 200,000 tokens by default; the model's window when that is `auto` or `off`) | whole transcript, so no delta is handed to a session about to compact |
| **Its measured context here is lower than after its turn before, in the same native session** | whole transcript. A session's context only grows from one turn's end to the next, so it was compacted, trimmed or replaced, whatever the hooks said |
| Its last turn here ended more than ten minutes ago (the driver's own idle time, counted from when that turn ended, however long it ran) | whole transcript |
| It missed more lines than the window holds | whole transcript |
| Its model, folder, instructions, approval level, tools, connections or `claudeUserMcp` changed, or the engine instance was reloaded | whole transcript |
| A guest's turn | whole transcript, nothing remembered |

A compaction is therefore noticed in two ways: the engine's hook says so
while the turn runs, and, should the hook never arrive, the member's next
reading is lower than the last one kept for that session. A member's last
reading, its record and its place as last speaker are kept for as long as
its turn runs, up to a day (a turn never seen to end is given up after
that), whatever is dispatched in other rooms meanwhile; the record and the
last speaker are kept for the idle time after the member's last turn was
seen to end, the reading for the longer of a day and keep-warm's longest
window, plus two idle times, counted from the same moment. With the hook
delivered, no case is known that leaves a member without a line. What is
still not caught is a compaction on a turn whose hook was lost and whose
reading cannot show it, which is one of these:

- the turn reported no reading (the room keeps the one before, which is not
  lower);
- no earlier reading of that session is held to fall from: the session
  began on that very turn (a reset, a new session after another member's
  turn or a failed one, a refused resume), no turn in it reported a reading
  before, or the member's earlier turns in it ran while the setting was off
  or were not managed (the first room turn after the server starts can go
  out before the CLI's version is confirmed), the member's turn before
  waited more than a day on a person (an open card holds a room turn past
  every timeout; the turn is given up after a day, so its end is not seen
  and it leaves no reading), or the module forgot the thread after a fault
  of its own (it logs one line with the thread's id). The setting case is by design:
  switching it off forgets every reading, so when it is switched on again
  while a session is warm, the first turn back is a start that goes on in
  that session, and a compaction on it has nothing to fall from;
- the turn went on to grow the session past its earlier reading (a long
  turn that began in a small session, or one that compacted early and
  worked on).

The member's next turn is then sent only the new lines although its session
holds the engine's summary in place of the earlier ones, and so is every
turn after it: the session's context grows again from the summary, so no
later reading falls, until another rule in the table gives a start (another
member's turn on the instance, ten quiet minutes, a turn that did not
complete ok, the 80% rule, the room's own reset, or a later compaction
whose hook arrives or whose reading falls). On main the same warm session
would be sent the last lines again on every turn.

Prompt-cache keep-warm (`cacheKeepWarm`, off by default) holds a member's
Claude process past the ten minutes, for its window (three hours by
default, a day at most), and the end of a hold arms the driver's idle timer
once more. It changes nothing about when a member is resumed: a turn more
than ten minutes after the member's last turn ended is a start whatever the
process did. It changes which session that start goes on in: the kept
process takes it, so the session holds more than the record says (safe: a
line sent twice at worst, as on main), and a compaction on that start with
its hook lost is seen only by a reading that outlived the process, which is
why a reading is kept for keep-warm's longest window plus two idle times,
one idle time longer than the process can live after a turn seen to end.

If Claude Code cannot reopen the session, the driver starts a new one from
the whole turn and says so in the room, as it does in a 1:1 chat. Two things
the harness cannot see can make the driver reopen the recorded session from
disk where the turn would otherwise have started a new one: a warm process
that ended by itself, and a change in something only the driver keys its
process on (the project's `.mcp.json`, the account's credentials, a base URL,
a model alias). The session reopened is the recorded one and holds what the
room says it holds; what that costs has not been measured.

```sh
pnpm exec vitest run server/room-sessions.e2e.test.ts
pnpm exec vitest run server/host/room-sessions.test.ts server/host/room-transcript.test.ts server/room-context-settings.test.ts
```

The fixture wraps the fake Claude so every launch records its `--resume` or
`--session-id`, and reads the exact text each room turn's engine received.
It proves: with the setting off a second turn is the whole transcript on the
warm process, as before; with it on, the second turn holds only the new lines
in the same process; a turn after another member's is the whole window on a
new session; so is a turn after a failed one and after a stopped one; Compact
now starts a fresh session with the usual line, and the next turn is a delta
against it; a line posted with `post_to_room` while the member worked arrives
once, in its next turn, under its provenance note; a refused `--resume` ends
with the whole turn on a new session and the driver's notice; after the fake
CLI compacts the session (its hooks reach the harness with the room's thread
and the member) the next turn is the whole window again. No real engine
runs: what a live Claude Code session costs across a resume is not measured
here.
## ACP agents' own readings

An ACP agent reports how full its context is (`usage_update`: `used`, and the
window as `size` when it sends one). A 1:1 conversation shows those figures,
and they are for the meter only: the ACP driver marks its reading
`contextReading: "meter"`, so the fold before a 1:1 turn is still timed from
the transcript estimate and the model's window, and a room keeps no reading
for an ACP member (no mark, no automatic fresh session, 409 from the room's
Compact now). The 1:1 header's warning and its button follow the shown figure.

```sh
pnpm exec vitest run server/acp-context-reports.e2e.test.ts server/context-budget.test.ts
```

The fixture runs each 1:1 scenario twice, with the fake agent silent and with
it reporting, and requires the same compaction at the same turns: a 95% report
folds nothing at the default threshold, a near-empty report does not postpone
a fold the transcript has reached, and a room member reporting 95% keeps its
session.

Evidence covers:

- Automatic compaction keeps the two latest exchanges and the incoming request.
- A completed turn retains the driver's latest-prompt measurement, separately from summed input tokens.
- Claude compaction leaves headroom before the selected account's numeric native threshold, including after a previous compaction; `auto` and `off` do not invent a numeric native limit.
- Manual compaction executes no additional agent turn and retains the original messages.
- A repeated request at the same compacted tip is a no-op.
- Restart before the next send retains the summary and replaces the native session once.
- A later send keeps that replacement session instead of injecting the summary again.
- Editing an old message replays its selected branch, not the abandoned summary.
- Stop aborts a hanging helper without a late record; a new send still works.
- With the `helper` setting naming an instance, a bot on an engine with no tool-free one-shot for the summary (the fake Pi and the fake Codex) gets a model-written summary from that instance, booked as a helper call; without the setting, or with the bot switched to never use the helper, the Pi bot keeps the excerpt summary.
- Private session bookkeeping stays off the task wire shape; stored summaries redact secrets.

Each API fixture retains exact requests, waits and bounded transcripts in
`<server-log>.context.json`, prints that location, and closes its exact child and
temporary home. No live account, computer or user workspace is touched.

## Tool history in a rebuilt session

A session rebuilt from the inline replay (an engine switched in mid-thread, a
rewind, a session the provider lost, a compaction) is sent what was said. With
`context.replayToolHistory: true` in config.json, or `DUSK_REPLAY_TOOL_HISTORY=1`
in the server's environment (`0` forces it off), that replay also names each
earlier tool call on one line, between the two messages it ran between, as
`[ran: Bash: pnpm test — failed]` or `[ran: Read: server/config.ts — ok]`. It is
off by default, and off the replay is byte-for-byte what it was.

```sh
pnpm exec vitest run server/replay-tool-history.e2e.test.ts
pnpm exec vitest run server/context-rebuild.test.ts server/replay-settings.test.ts server/turn-context.test.ts server/config.test.ts
```

The fixture's engine runs a command and reads a file each turn. The test rewinds
with `control-dusk edit` and reads the prompt the engine received: no such line
while the setting is off, both lines in order once it is on (the command, and
the file read), and the plain message for every turn that resumes its session.
It then switches the bot to the fixture's Codex and reads what that engine was
sent: the lines for each of Claude's turns. Its evidence is
`<server-log>.replay-tools.json`.

A line shows the tool, what it acted on and `ok`, `failed` or `no result
recorded`. What it acted on is the command beside the chip in the chat, or, for
a call whose chip shows none (a `Read`, a search), one argument from the input
preview behind the chip: the command, file, search pattern or query. A web
address is cut to its scheme and host (`https://hooks.example.com`), wherever it
is the whole target, so no path, query string or password in it is sent. An
input that is one plain string (a Codex web search's query) is used only when it
is a single line of at most 200 characters. Never a tool result, and nothing
else of the preview (a `Write`'s content, an `Edit`'s old and new text).

Each line is put on one line, redacted, cleared of anything that would open a
harness note (`escapeNotes` in `server/peer-provenance.ts`), then clipped to 120
characters; a long path keeps its end. At most 20 lines are sent, the most
recent, only for calls between the first and last replayed message, and only
from the bytes of `rebuildBytes` that messages left unused: the messages
selected are the same with the setting on or off. Engines that replay natively
(API models sent the transcript itself) and room turns are unchanged. A call is
still named without a target when its preview is arguments that hold none of
those at the top level. A URL inside a command is left as the command ran.

## Bounds and limitations

`context` settings in config.json are optional. `autoCompact: false` disables
automatic folding, `compactAt` is a fraction below 1 or a token count, and
`rebuildBytes` controls replay size (default 24,000 bytes). Context-only settings
do not reload provider processes. The default threshold is 80% of the known
model window; a real latest-prompt measurement wins over a transcript estimate,
except an ACP agent's own reading, which is shown and does not time compaction.
Summed input tokens across tool rounds are never treated as context size.
For Claude, the threshold and post-compaction regrowth floor also leave 10%
headroom below the selected account's numeric native-compaction setting.
That account's setting takes precedence over the inherited launch environment.
Native `auto`/`off` settings supply no known numeric bound; other engines keep
their own model-window threshold. The native CLI setting itself is unchanged.

The selected account's tool-free helper can produce a historical summary, with
a 20-second timeout and source-labelled fallback when unavailable. Summaries
are capped at 11,000 bytes and retain recent source corrections. The helper may
incur provider usage; its one-shot cost is not separately reported by the current
provider interface. Summaries are not verified facts and can omit details.

An engine with no tool-free helper for the summary (Pi and Muse Code, which have
none at all, and Codex and the ACP engines, whose one-shot starts a whole agent
process and is kept for background work) keeps the source-labelled fallback
unless a helper model is set ([the memory guide](../memory.md), "The helper
model"). That instance then writes the summary under the same 20-second timeout
and fallback, and its call is one usage row with the trigger `helper`. A bot
switched to never use the helper (`helperModel: false`) keeps the fallback.
`server/helper-model.e2e.test.ts` boots its own server in a throwaway home with
the fake Claude, Codex and Pi engines, once with the setting and once without.

This slice covers direct threads. It does not add channel compaction, change
provider-native compaction, prove live-model summary quality, or ship native
iOS/Android compaction controls. The renderer test checks note markup and escaping,
not a real browser click. Native mobile indicators remain separate PR work.
