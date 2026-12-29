# Context size

What a chat turn puts in the model's context before the person has said much, and
whether a bot still reaches every tool with most of them found on demand.

## Measure

```sh
node --experimental-strip-types scripts/context-size.ts --browser [--engines claude,codex,api,pi] [--turns 10] [--repo <other checkout>] [--dump-dir DIR]
```

It starts an isolated server and runs the real engine CLIs against a loopback model
that records each request and gives a fixed answer: nothing is spent. Bytes are
measured; tokens are bytes / 4, an estimate. `--repo` measures another checkout with
the same script, for a before and after. `--own-setup` puts a marked CLAUDE.md,
AGENTS.md, skills and MCP server in the fixture's home and prints which of them an
engine passed on.

First request of a new chat, browser on, 2026-12-28 (Claude Code 2.1.314, Codex
0.177.3, Pi 1.12.0):

| Engine | Before | After | Tenth turn, before | Tenth turn, after |
|---|---|---|---|---|
| Hosted API model | 155.5 KB | 129.4 KB | 164.7 KB | 138.6 KB |
| Pi | 165.1 KB | 148.3 KB | 167.3 KB | 150.5 KB |
| Claude Code | 142.5 KB | 130.1 KB | 152.9 KB | 140.6 KB |
| Codex | 108.2 KB | 108.2 KB | 123.7 KB | 123.7 KB |

The figure under a reply (Settings > Advanced) adds up every model call of the turn,
so a question that needs one tool counts this twice.

### Opening greetings

With the same loopback recorder, the same `hi` and the same engine order, the
hosted API model now starts with 27 directly listed agents tools instead of 56.
The other tools are still available through search. An opening task, even one
starting with "hi", uses the full task list.

| Hosted API request | Before (bytes) | After (bytes) |
|---|---:|---:|
| First, browser off | 97,913 | 73,550 |
| First, browser on | 132,546 | 108,183 |
| Tenth, browser on | 141,996 | 141,996 |

The system instructions stayed the same size. These are request sizes, not
billed tokens or a test of which tool a live model would choose.

## Check that every tool is still reachable

```sh
node --experimental-strip-types scripts/context-capabilities.ts [--engines api,pi,claude] [--cases memory,routine]
```

The model is scripted: it calls one tool per group, through the engine's own search
when the request does not list it, and each case is checked by what the tool did.
It does not show that a model would think of the tool. For that, with a real model behind
an OpenAI-compatible address (it costs model calls):

```sh
node --experimental-strip-types scripts/context-tool-choice.ts --url http://127.0.0.1:PORT/v1 --models <a weak one>,<another>
```

Run it before hiding another tool; the last results are in
[Agents tool bridge](../agents-tool-bridge.md).

## Budget

`server/context-size.e2e.test.ts` fails when a hosted API model's first request, or
the tools Claude Code and Pi are listed up front, grow past their budgets.

```sh
pnpm exec vitest run server/context-size.e2e.test.ts server/drivers/agents-mcp-env.test.ts server/drivers/pi-mcp-extension.test.ts server/drivers/claude-bundled-skills.test.ts server/agents-bridge-switch.test.ts
```
