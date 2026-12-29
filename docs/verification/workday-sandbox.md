# Workday sandbox

One person's workday on the real server, start to finish: a good morning, a note
and its correction, a weekday routine, a new teammate, a table, a server restart,
a thank you.

```sh
node --experimental-strip-types scripts/workday-sandbox.ts
```

Under two minutes. Exit 0 means every check passed, 1 means a check failed or the
run stopped, 2 means a bad flag. It prints one line per check and a total.

The server runs from this checkout with a new home and data folder. The model is
a loopback script (`startRecorder`) and the artifact store is a loopback stand-in
(`startFakeArtifacts`), so nothing is spent and no sign-in is used.
The server and its Node children can only connect to this computer; the hosts
they tried are printed, and any but `dusk.bot` (the server's own model list) fails
the run. Ctrl-C and failures stop the server and remove the folder.

## What it checks

The script decides what the model says, so replies prove nothing. Each check
reads `MEMORY.md`, the memory journal, the stored messages, bots, routines and
runs, the artifact store, the server's process or the request the server built for
the model:

- A note one bot saves is stored for that bot only. Both the first save and
  its correction get their own Undo entries in the right conversation.
- A correction naming a note that does not exist is refused, changes neither
  the note nor its journal, and leaves the turn marked failed, although the
  reply says it worked.
- The right correction becomes the current fact; the old one stays as history,
  struck through. The other bot's notes do not change.
- "Good morning" gets one back. A second one later in the same chat is dropped
  from the reply before it is stored.
- One routine is stored, on, for the right bot, Monday to Friday at the asked
  time. That time is about 12 hours away, so it never comes due, and no run exists
  at the end.
- One bot is added with the name, role and instructions asked for, and says hello
  once in its own chat.
- One table is saved with every row and cell, and its card is in the chat.
- "Thanks!" reaches the bot once and no message comes back.
- After a restart in a new process, notes, journal, conversation, routine, team
  and table card are the same. A new chat gives the model the corrected fact, and the other bot's
  new chat holds nothing of the first bot's.
- The restarted server saves a new note beside the old ones.

The other bot has *Can read other bots' chats* off. It is on by default, and a
bot's prompt then quotes what the person last told its teammates.

## Check that it can fail

Each of these breaks one thing on purpose and must exit 1:

```sh
node --experimental-strip-types scripts/workday-sandbox.ts --fault skip-correction
node --experimental-strip-types scripts/workday-sandbox.ts --fault leak-to-sibling
node --experimental-strip-types scripts/workday-sandbox.ts --fault lose-on-restart
node --experimental-strip-types scripts/workday-sandbox.ts --fault skip-routine
node --experimental-strip-types scripts/workday-sandbox.ts --fault run-routine
node --experimental-strip-types scripts/workday-sandbox.ts --fault skip-teammate
node --experimental-strip-types scripts/workday-sandbox.ts --fault skip-table
node --experimental-strip-types scripts/workday-sandbox.ts --fault wrong-table
node --experimental-strip-types scripts/workday-sandbox.ts --fault answer-thanks
```

Under a `skip-` fault the bot still says the work is done. Exit 1 alone is not
proof: read which check failed. Run them one at a time, since two starting together
can pick the same port.

`--keep` leaves the folder, with `server.log`, and prints its path.

## Not proven here

Whether a real model would choose any of these steps or stay quiet after a thank
you, a routine coming due, the real artifact service, the app's windows,
sign-in, or a crash: the restart is a clean stop. The connection block covers
Node processes, not other programs the server might start.
