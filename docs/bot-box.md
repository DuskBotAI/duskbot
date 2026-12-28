# The bot box

On a dusk cloud home every bot turn runs in a box: the engine (Claude Code, Codex, Grok, OpenCode, the ACP agents),
every shell command it runs, the MCP servers it starts and dusk bot's own helper proxies all live inside one
unprivileged [bubblewrap](https://github.com/containers/bubblewrap) sandbox for that process's lifetime. The server,
its database, its settings, other bots' folders and other turns' processes are not in it. Code: `server/bot-box/`.

## What a boxed process sees

| Inside the box | What it is |
|---|---|
| `/usr`, `/etc`, `/opt`, the server's own code folder, read-only | The image: engine CLIs, node, python, git, the bots' browser |
| `HOME`, read-write | The engines' own logins and settings (`~/.claude`, `~/.codex`, `~/.grok`). On a Team Cloud this is the turn's audience's engine home instead, with the team's engine sign-in files bound into it, and the server's HOME is not there at all ([team-cloud.md](team-cloud.md#engine-homes)) |
| the data folder (`~/.duskbot`), **an empty private folder** | `messages.db`, `config.json`, logins, the server's sockets, every other bot's folders are not there |
| put back inside it: the turn's working folder, the bot's own folder (`workspaces/<bot>`) and the folders of its other conversations (`task-workspaces/<bot>`; on a Team Cloud only those with the turn's audience), read-write | What the turn works on, the bot's memory and skills, and files it made in earlier chats |
| put back: this turn's permission socket (the engine's question and approval helper reaches the server through it), and, read-only, the conversation's own hook token folder (the hook helper's bearer, renewed each turn) and the files its command line names (MCP config, system prompt) | What the driver made for this one process |
| private `/tmp`, `/var/tmp`, `/run`, `/dev`, `/proc` | Its own PID namespace: other turns' processes do not exist for it |
| `/sys/devices/system/cpu/possible` and `online`, read-only; nothing else of `/sys` | The machine's CPU count. Programs built with TCMalloc (Google's Antigravity runtime) stop themselves at start without it (exit 134) |
| a network namespace with loopback only | Two loopback ports are bridged to unix sockets from outside (below); nothing else on the machine's loopback is reachable, and there is no route out |

The environment is an allow-list (`server/bot-box/env.ts`): the engine's own settings and keys, the harness capability
tokens and a few names a shell expects. Every `DUSK_CLOUD_*` setting, the server's own placement (`DUSK_DATA_DIR`,
`DUSK_PORT`) and the workspace credentials are refused whatever a driver passed.

## The two gates

- **Egress** (`server/bot-box/egress-gate.ts`): an HTTP proxy (`CONNECT`, and absolute URLs for plain http) at
  `127.0.0.1:3128` inside the box, bridged to the server's gate. `HTTPS_PROXY` and `HTTP_PROXY` point there. The gate
  resolves names itself and connects only to public addresses: this machine, the local network, link-local, the cloud
  metadata service and Fly's private network are refused by address, so neither a name nor a redirect gets around it.
  It is the engines' twin of the browser's SOCKS gate (`server/browser/egress/`), with the same address policy.
- **Harness** (`server/bot-box/harness-gate.ts`): the server's own port inside the box reaches only `/api/internal/`
  routes, which every helper calls with a per-turn capability bearer. Every other route is answered `403` by the gate
  itself, so the server is never asked.

A box with the host's network (`net: "shared"`, for a browser whose Chrome already goes through its own gate) has
neither bridge.

## When it is on

`server/bot-box/detect.ts`: on by default on a Cloud home (`DUSK_CLOUD_ROLE=home` or `team`), off everywhere else
unless `DUSK_BOT_BOX=1`; `DUSK_BOT_BOX=0` turns it off. It is never on without a working unprivileged bubblewrap: if the
kernel refuses user namespaces or the image has no `bwrap`, the box reports `off` with the reason, and the Admin shows
it. The cloud-home image installs `bubblewrap` and `socat` (the in-box bridges; without socat a bundled Node bridge does
the same).

Cost on Fly (measured, T0 build notes): about 5 ms and 3 MB per box, plus one socat per bridge.

## The self-check and the report

At boot, and by hand with `node dist-server/bot-box/box-check.js`, the server runs `box-probe.ts` inside a real box
over a fixture laid out like a data folder, with a canary process and a fixture server, and counts what a hostile bot
could and could not do (`server/bot-box/self-check.ts`). The Admin reads the result in the signed health report and at
`GET /api/cloud/box`: `{ box: "bwrap" | "off", checks: "23/23", failed: [], boxed, refused }`. Running the check with a
mutation (`--mutate=bind-data,share-pid,share-net,env-all,tmp-shared`) removes one protection and must fail exactly the
checks it guards.

Codex's own sandbox (bubblewrap) cannot start inside a box: the seccomp filter refuses `mount`, so a nested bwrap
stops at "Failed to make / slave" (codex-cli 0.177 reads `AGENTS.md` through it, so the thread fails to start). In a
box, Codex's Ask and Auto keep their approval policy and run with Codex's sandbox off; the box is the sandbox.

## What runs beside the box on a Cloud home

HOME and the bots' folders are written from inside boxes, so on a Cloud home nothing there is run, or read as a setting,
by a program outside one (`server/host-programs.ts`; no other host changes).

- **A program set for an AI** (Settings' Set CLI and its Test, a saved or restored `config.cli`) runs only when it is a
  copy the app installed (`<data>/tools`), an engine of the system's that root alone can write, or, while helpers are
  boxed, the copy the engine's own name finds (a vendor's installer leaves it in HOME). Set CLI offers only those. Every link on the way
  is judged by itself, and arguments, shells and interpreters are refused. It is checked when it is set, when the engine
  loads (a refused one falls back to the engine's default, and its status
  says so) and, outside a box, as it starts.
- **Every helper start is boxed** (`server/procs.ts` `helperBox`): version checks, sign-ins, model lists, background
  text, keep-warm pings, vendor installers, the MCP servers of chat apps and checks, and the git of checkpoints. The
  box's process namespace is what ends whatever they started: a process that starts its own session or forks twice is
  still in it, and the kernel ends the namespace with its first process. It needs no root and no change to the unit; a
  cgroup per run would need delegation, and a subreaper only finds what it is still alive to find. Sign-ins and vendor
  installers keep the machine's network (a sign-in ends on a loopback page), git has none.
- **Names.** Every box has the one file `/etc/resolv.conf` leads to, when that is a link into `/run` (systemd-resolved,
  resolvconf, NetworkManager), and nothing else of `/run` (`server/bot-box/resolver.ts`). It matters to boxes on the
  machine's network, sign-ins and installers, which last minutes: each start reads the link again. A box of its own
  network asks the egress gate, outside the box, so a network change never leaves it with an old server.
- **The server's own tools** (docker, npm, the browser engine, ssh) stay outside. They are looked up only where no bot
  writes, docker and npm read the server's own settings (`<data>/host`), and ssh takes only plain connection settings
  from `~/.ssh/config` (`Host`, `HostName`, `User`, `Port`, `IdentityFile` and the like; no `ProxyCommand`, `Include` or
  `Match`). The login shell is not asked for its PATH.
- **No box gets a folder the server runs from** (`serverOwned` in `plan.ts`): a working folder, an account folder or a
  link that leads to one is refused, and `~/.agent-browser` is an empty folder in every box.
- **The sweep** (`server/orphan-sweep.ts`) is the last line: every 20 s it ends programs of the server's user, in the
  home's own cgroup, whose parent has been gone for a whole pass, with what they started. The edge, the browser engine
  and its Chrome, a shared SSH connection, running turns and background jobs are left alone. It logs program names only.

## What it does not do yet

- The engines' subscription logins (`~/.claude`, `~/.codex`) are in the box, because the engine needs them. API keys
  stay in the environment until the credential broker (T0b) replaces them with per-turn tokens.
- The box runs as the server's own user inside a user namespace; a separate Linux user per bot needs a privileged
  spawn service (T0c notes).
- An MCP command server runs the account's own command by design. On a Cloud home every one of them runs in a box (in a
  turn, in a check, for a chat app), so it reaches what a bot's shell does and no more. Where the box is off
  (`DUSK_BOT_BOX=0`, or a kernel that refuses it) turns, their MCP servers and helper starts run as the server's user.
- On a Team Cloud each Chrome of the bots' browsers runs in a box of its own (`BotBox.browserBox`, written into the
  launcher agent-browser runs, see [team-cloud.md](team-cloud.md)); the agent-browser daemon is not boxed, and on a My
  Cloud no browser is.

## The credential broker

Keys stay in the server process; boxes get tokens (`server/bot-box/broker.ts`). When a bot spawn is boxed, each provider
key in its environment (`ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `OPENAI_API_KEY`, `GEMINI_API_KEY`/`GOOGLE_API_KEY`)
is replaced by a per-process token (`dusk_t0_…`, random, bound to the bot and the conversation, 24 h at most, revoked
when the process exits), and the provider's base URL (`ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, `GOOGLE_GEMINI_BASE_URL`)
points at `http://127.0.0.1:18080/b/<token>/<provider>` inside the box, bridged to the broker's unix socket. The broker
drops whatever credential header the client sent, adds the real key, and forwards to the provider's fixed upstream
(the base URL the server had, or the provider's default); the box cannot choose the upstream. A URL MCP server's
headers ride the same way (`server/bot-box/broker-mcp.ts`): the turn's server list carries
`http://127.0.0.1:18080/b/<token>/mcp-<name>` with no headers, and that token is kept for the conversation's later
turns while the servers are the same, so a long-lived engine process keeps its MCP sessions. A URL server the engine
reports as failed when it started gets the conversation a new token on its next turn, so the engine starts again and
reconnects; the chat says the server didn't connect and that it connects again on the next message. A request for the grant
itself goes to the upstream exactly as it was given (a server at `/mcp` is reached at `/mcp`, never `/mcp/`, which a
Cloudflare Worker answers with 404), anything below it below that address, with the client's query beside the
upstream's own. MCP Settings → **Test** reaches a URL server the same way where turns are boxed
(`server/bot-box/broker-probe.ts`): a grant made like a turn's, through the broker's socket, revoked when the test
ends. A server that answers directly but not through the broker fails the test with "Your bots can't reach this
server", never "Connected", and says the fault is ours. Connected apps (Composio)
were already behind the harness (`/api/internal/connectors/*` with a per-turn bearer) and stay there.

Codex takes no base URL from the environment; each of its model providers names its address and its key's variable on
the command line (`-c model_providers.<id>.base_url=…`, `…env_key=…`): the ChatGPT plan's token, a Company key, a local
model's key. The box rewrites those two settings the same way, so the variable holds the token and the address is the
broker's (grant `codex-<id>`). A key whose CLI takes no base URL at all (xAI, Mistral, Groq, Greenference, Cerebras, MiniMax,
Kimi, Cursor, Factory, Cline, OpenCode, OpenRouter's own variable, `CODEX_API_KEY`) stays raw in that box, and the report names it under `broker.unbrokered`,
so the gap is visible. The self-check adds six broker checks (29 in all): the key is nowhere in the box's environment
or files, the base URL is the broker, a call with the token reaches the upstream with the real key, a wrong token is
401, a grant the token lacks is 403.

## What each layer stops

| Layer | Where | What it stops | What it does not stop |
|---|---|---|---|
| Mount namespace (bubblewrap) | every boxed process | reading the server's data folder, other bots' folders, other turns' files in `/tmp`, `/.fly`; writing anywhere but its own folders | reading HOME's engine logins (the engine's own identity); a path a driver puts back on purpose |
| PID namespace | every boxed process | seeing, reading the environment of, or signalling another turn's or the server's processes | nothing inside the same box |
| Network namespace + the two gates | every boxed process with its own network | reaching this machine's other listeners, the local network, link-local, metadata, Fly's private network; any route out except the egress gate; any server route except `/api/internal/*` | what the harness routes allow with a valid per-turn bearer; a public destination |
| Environment allow-list | every boxed process | `DUSK_CLOUD_*`, the server's placement, workspace credentials, any unlisted name | the engines' own settings |
| Credential broker (T0b) | every boxed process with its own network | holding a provider key or an MCP header; using a token after its process or conversation ends; choosing the upstream | keys with no base-URL setting (named in the report); subscription logins |
| seccomp filter (T0c) | every boxed process on x86-64 and arm64 (each by its own system call numbers; arm64 has no I/O port calls) | 34 system calls that only reach the kernel's attack surface: mount family, kernel modules, bpf, perf, userfaultfd, the kernel keyring, `open_by_handle_at`, `setns`, kexec, reboot, swap, clock setting, I/O ports (EPERM); a process of another architecture (killed) | anything an engine, shell, git, npm, python or Chrome uses: all allowed |
| `hidepid=invisible` on the host's /proc (T0c) | the whole machine, set by the root supervisor at boot | a `maus` process outside a box (the browser engine, a helper) listing or reading root's processes | `maus` processes seeing each other; a box has its own /proc anyway |
| `/.fly` root-only (T0c) | the whole machine | a `maus` process reaching Fly's local API socket | nothing else |

Not built, and why: a **separate Linux user per bot**. The server runs as `maus` under a root supervisor and cannot
switch uid; a per-bot uid needs a privileged spawn service (stdio over FIFOs, kills by proxy, file ownership across
everything the server reads from the workspaces) which is a slice of its own, and with the user namespace the host
sees the box as `maus` anyway. **nftables** rules would add nothing to a box with its own network namespace, and for
the whole machine they would have to allow Fly's resolver on the private network; left for the separate-user design.
`DUSK_CLOUD_HARDEN=0` skips the two supervisor steps if a machine ever needs that.
