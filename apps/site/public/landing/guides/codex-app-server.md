---
title: "Codex app server errors and how to connect safely"
description: "Find out why the Codex app server is running, what to do when it's unavailable and how to connect your own client with a short JSON exchange."
url: https://dusk.bot/guides/codex-app-server
---

# what is the codex app server, and can i stop it?

the codex app server is the process that lets apps like the vs code extension talk to codex. [1] if it's unavailable, run `codex doctor` to inspect your setup. [6]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-app-server#how-made)

on macos, compare the desktop and terminal versions. [2] for remote projects, verify ssh and the remote login shell's `PATH`. [3] leave unidentified processes running.

## should i use codex app-server, codex exec or the sdk?

| interface | pick it when | what your code handles |
| --- | --- | --- |
| `codex app-server` [1] [5] | you're building an editor extension or a chat interface with its own approval buttons | send requests, display conversation history, read live events and answer approval requests |
| `codex exec` [4] | a shell script needs a repository summary, release notes or a review | pass a prompt and collect the final answer. add `--json` for individual events. the default sandbox is read-only |
| codex sdk [5] | you're automating a build pipeline or adding coding tasks to an internal tool | call library functions to start and resume conversations. use node.js 18 or later for typescript, or python 3.10 or later |

see also: [claude code harness](https://dusk.bot/guides/claude-code-harness), [best claude code mcp servers](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

## what to try when the codex app server is not available

**start with the machine where codex needs to run.**

1. if you have the codex command-line tool installed, run `codex doctor` to inspect the installation, configuration, sign-in and runtime. [6]
2. if the diagnostic points to sign-in, `codex login status` shows the active method. [7] use `codex login` to open the browser sign-in flow. [7]
3. if codex works in the terminal but fails in the desktop app, compare their versions. the two can ship different versions of codex. [2]

on macos, run both commands below. the second uses the compatibility path for the copy inside the desktop app. [2]

```
codex --version
/Applications/Codex.app/Contents/Resources/codex --version
```

**if only a remote project fails**, confirm you can connect over ssh from the computer running the desktop app. [install and sign in to codex](https://dusk.bot/guides/install-codex-cli) on the remote machine. its login shell must be able to find `codex` on its `PATH` when the desktop app connects. [3]

open **settings > connections** in the desktop app, enable the ssh host and choose the remote project folder again. [3]

## should i kill a stray codex app-server process?

**stop it through the program that launched it once the work is finished. leave it alone if you can't identify it.**

find `codex app-server` in your process list and note its process id. look for its parent, the program that launched it.

- **macos or linux** run `ps -ax -o pid,ppid,command | grep 'codex app-server'` and find the server's row. run `ps -o command= -p <ppid>` with `<ppid>` replaced by the number in the second column.
- **macos activity monitor** choose **view > all processes, hierarchically** and follow the server's branch up one level.
- **windows powershell** run `Get-CimInstance Win32_Process -Filter "Name like 'codex%'" | Select ProcessId,ParentProcessId,CommandLine` and match `ParentProcessId` to a process id in task manager.

if the parent isn't visible, narrow down the likely programs below.

- using [codex in vs code](https://dusk.bot/guides/codex-vs-code)? the extension uses the app server to run its interface. [1]
- running a python integration? the python sdk controls the local codex app server. [5]
- looking at the process list on an ssh host? the desktop app starts the remote codex app server through ssh. [3] that server runs on the remote machine. [3]

closing the chatgpt desktop app on a mac or windows host interrupts [remote access](https://dusk.bot/guides/codex-remote-control). [3] open **settings > connections** to review connected devices before closing it. [3]

let active work finish, then quit one likely program at a time. after each one, refresh the process list and look for the original process id. if it remains and you can't confirm who owns it, leave it running.

on macos with codex cli 0.177.3, `codex app-server --help` lists the `daemon` subcommand for managing the local app server daemon. `codex remote-control --help` marks remote control as `[experimental]`.

`codex remote-control start` runs the local app server in the background as a daemon with remote control enabled. [8] if that's how you started it, finish your remote work first. stop that daemon with the following command. [8]

```
codex remote-control stop
```

for a server your own program started over standard input, let the current task finish. openai's client examples then close the input stream and wait for the process to exit. [1]

## what if the chat or terminal is also stuck?

**look in the affected chat for a pending approval first.** [2]

1. open the project terminal and run `git status` to see whether it responds. if the terminal itself is stuck, close its panel, reopen it and try again. [2]
2. start a new chat with a smaller request. [2] see whether the problem follows you into that chat.
3. if the terminal stays stuck, finish your other active chats and restart the app. [2]

for a persistent mac error, look in `~/Library/Logs/com.openai.codex/YYYY/MM/DD` for that day's app logs. review them for sensitive information before sharing anything with support. [2]

## how to start the codex app server

**start with the default connection. you don't need to open a port.** [1]

with the codex cli installed, have your client program launch the server as a child process. [1] to try the handshake by hand, run the same command in a terminal. [1]

```
codex app-server
```

if the terminal stays quiet, the server is waiting for json input. send the first line of the handshake below. the default connection is `stdio`, short for standard input and output. your program writes one line of json to the process and reads messages back one line at a time. [1]

if you're building a commercial or hosted service, openai doesn't permit app-server authentication for that use. openai directs those developers to sign in with chatgpt. [1]

## the codex app server protocol and first handshake

**send one initialization request, wait for its reply, then acknowledge it.** repeat that sequence for each new connection. [1]

codex uses json-rpc 2.0, a way for both sides to send requests and replies. leave out the usual `"jsonrpc":"2.0"` header. [1]

send this first line from openai's getting started example. replace the example product details with your own when building your client. [1]

```
{"method":"initialize","id":0,"params":{"clientInfo":{"name":"my_product","title":"My Product","version":"0.1.0"}}}
```

wait for a reply with `id` equal to `0` and a `result` containing the server's user agent and platform details. then send this notification. notifications have no request id. [1]

```
{"method":"initialized","params":{}}
```

to see which models your account can use, send this request next. [1]

```
{"method":"model/list","id":6,"params":{"limit":20,"includeHidden":false}}
```

`Not initialized` means you sent a request too early. `Already initialized` means you repeated the opening request on the same connection. [1]

## how to send a prompt and know when it's finished

**a successful reply to `thread/start` gives you a conversation. you still need to send the prompt.** [1]

1. call `thread/start` with an available model. save the returned `thread.id` so you can resume the conversation later. [1]
2. call `turn/start` with that `threadId` and your input. a turn is one request and the work codex does to answer it. [1]
3. keep reading messages. if codex asks for approval, show the request in the right conversation and send back the decision. [1]
4. wait for the matching `turn/completed` event and read its status. a failed turn also produces a completion event. [1]

if initialization succeeds but starting or resuming a conversation fails, inspect any [mcp servers](https://dusk.bot/guides/codex-mcp) you've marked as required. one that fails to start can block both operations. [1]

## which transport should i use?

**use the default `stdio` transport when your client launches the server.** [1]

never expose the app server port directly on a shared network or the public internet. [3]

as of 29 december 2026, websocket listeners bound to addresses outside localhost allow unauthenticated connections by default during rollout. [1]

- **standard input and output** is the default for a client that launches its own server. [1]
- **unix sockets** let a local client connect through a socket file. use `--listen unix://` for the default control socket or `--listen unix://PATH` for a custom path. [1]
- **websocket** carries one message per text frame. websocket transport is experimental and unsupported. [1]
- **off** disables the local connection when you pass `--listen off` at startup. [1]

for a websocket on your own machine, start the listener in one terminal. [1]

```
codex app-server --listen ws://127.0.0.1:4500
```

to drive that server with codex's own terminal interface, run this in a second terminal. [1]

```
codex --remote ws://127.0.0.1:4500
```

keep plain websockets on localhost or inside an ssh tunnel. for a non-local connection, configure websocket authentication with `--ws-auth` and use tls encryption. keep the token in a file or environment variable, away from the command line. [1]

## which parts of the app server are experimental?

**the app server command itself is experimental and unsupported for production workloads.** [9]

leave `capabilities` out of the handshake to stay on the stable api. the server rejects experimental methods and fields unless you opt in. [1] for example, `environment/info` requires `capabilities.experimentalApi` set to `true` at initialization. [1]

check which sandbox policy your client sends with `command/exec`. it accepts `readOnly` and `workspaceWrite`. [1] the full-access policy that removes filesystem and network limits is `dangerFullAccess`. [6] [1]

codex skips its own sandbox enforcement when you set `sandboxPolicy.type` to `"externalSandbox"` on `command/exec`. use that setting only if you already sandbox the server process. [1]

staying on the stable api doesn't keep every command sandboxed. [1] the stable `thread/shellCommand` method runs a user-initiated shell command outside the sandbox with full access. it doesn't inherit the thread's sandbox policy. [1]

the experimental `process/*` methods run outside the codex sandbox. [1] for a single command under the server's sandbox, use `command/exec` with `readOnly` or `workspaceWrite`. [1]

on macos, codex cli 0.177.3 marks `generate-json-schema` as experimental in the output of `codex app-server --help`.

the generated json schema matches the codex version you run. [1]

```
codex app-server generate-json-schema --out ./schemas
```

## questions

### do i need to start codex app-server to use codex from my phone?

no. start [remote control setup](https://dusk.bot/guides/codex-remote-control) in the chatgpt desktop app on your mac or windows pc. open **settings > connections > control this mac or pc**, choose **set up** or **add**, then scan the qr code. your workspace admin may need to enable remote control. [3]

### why does the codex app server return 403 on a health request?

the websocket listener rejects requests that include an `Origin` header. `GET /healthz` returns `200 OK` without that header. use `GET /readyz` to find out whether the listener is accepting new connections. [1]

### what does server overloaded mean in the codex app server?

websocket error `-32001` means the server's incoming request queue is full. retry after a delay. increase the delay after each failure and add some random variation so clients don't all retry together. [1]

### is codex app-server the same as codex mcp-server?

no. openai removed the `codex mcp-server` command and its standalone binary. it directs existing integrations to the app server. codex can still connect to other mcp servers for tools and resources. [5] [1]

## sources

1. [openai codex app server protocol and client examples](https://learn.chatgpt.com/docs/app-server), checked 29 december 2026
2. [openai codex troubleshooting and app logs](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
3. [openai remote connections and network security](https://learn.chatgpt.com/docs/remote-connections), checked 29 december 2026
4. [openai codex non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode), checked 29 december 2026
5. [openai codex sdk for typescript and python](https://learn.chatgpt.com/docs/codex-sdk), checked 29 december 2026
6. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
7. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
8. [openai codex commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
9. [openai on removing the codex mcp server](https://learn.chatgpt.com/docs/mcp-server), checked 29 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
