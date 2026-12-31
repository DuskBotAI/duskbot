---
title: "AI agent architecture diagram and a step-by-step example"
description: "Follow a draft email through an AI agent loop. Find the code behind each part in OpenClaw and Hermes Agent, and see where to block a send."
url: https://dusk.bot/guides/ai-agent-architecture
---

# what does ai agent architecture look like?

ai agent architecture connects a model to tools, working state and optional long-term memory in a loop. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agent-architecture#how-made)

the runtime applies guardrails to each proposed action, calls permitted tools and returns their results until the model answers or a limit stops the run. [2] [6]

## where do the parts of an ai agent live?

as of 29 december 2026, these files and folders show how openclaw’s built-in runtime and hermes agent divide the work. [4] [5] the last column gives examples of what could go wrong in your own app.

| part | openclaw | hermes agent | what could go wrong? |
| --- | --- | --- | --- |
| runtime setup [4] [6] | `src/agents/runtime/` | `agent/agent_init.py` | the draft tool never loads |
| instructions [7] [6] | workspace `AGENTS.md` | `agent/prompt_builder.py` | the model treats newest as approved |
| model connection [4] [5] | `src/llm/` | `hermes_cli/runtime_provider.py` | the wrong provider gets the prompt |
| agent loop [4] [6] | `packages/agent-core/` | `agent/conversation_loop.py` | the same search runs again and again |
| tools [4] [5] | `src/agents/agent-tools*.ts` | `tools/registry.py` | the file tool omits revision ids |
| session state [4] [5] | `src/agents/sessions/` | `persistence/sqlite/` | a restart loses the draft id |
| long-term memory [7] [8] | workspace `USER.md` | `~/.hermes/memories/USER.md` | the next job forgets your preferences |
| guardrails [9] [6] | `tools.deny` in `openclaw.json` | `approval/gate.py` for risky commands | a draft job can send mail |

see also: [self-improving agents](https://dusk.bot/guides/self-improving-ai-agent)

## how do i draw an ai agent architecture diagram?

**draw the arrow from the tool back to the loop.** that result tells the model what to do next. [1] [6]

```
request + instructions
                    |
+-- runtime loop ---v--------------------+
| memory ------> run state <-----------+ |
|                   |                  | |
| stop <--- no -- budget left?         | |
|                   | yes              | |
| reply <------- model call            | |
|                   | proposed action  | |
| deny or ask <- guardrails            | |
|                   | allow            | |
|                tool call             | |
|                   |                  | |
|                   +-- result/error --+ |
+----------------------------------------+
```

the runtime is the code that runs the loop. it builds the model’s input from the instructions, current state and relevant memory. the model can reply or request a tool call. [5] [6]

label the return arrow with what the tool can prove. for an email draft, that might be a draft id. wait for that id before reporting success. [10]

## what happens when i ask an agent to draft an email?

**in this example, the agent has to find the approved cover, even if a newer filename says `final`.**

**example request**

```
draft a reply to the printer about the spring catalogue.
attach the latest approved cover. leave it unsent.
```

1. **the runtime** records the printer’s thread id. it gives the run access to the files, approval records and a draft tool. the tool has no permission to send.
2. **memory** holds your preference for putting the job name in the subject line.
3. **the model** asks the file tool to list covers. the newest is `cover-final.pdf`.
4. **the loop** returns the list to the model. it lacks approval dates, so the model requests the approval log. the latest approval names an older file, `cover-blue.pdf`.
5. **a guardrail** compares the proposed attachment’s revision id with the approved id. a mismatch stops the write.
6. **the runtime** records a request key before calling `save_draft`. the mail service returns a draft id. the runtime saves it in the run state and shows you the draft with `cover-blue.pdf` attached.

see also: [human in the loop](https://dusk.bot/glossary/human-in-the-loop)

## which ai agent architecture pattern should i use?

**start with a single loop when the next step depends on the last tool result.** the missing approval date tells the model what to look up next. [1] if it keeps choosing the wrong tool, clarify the tool names and inputs before splitting the job. [2]

- add a **router** when you can reliably tell requests apart up front. a print quote needs pricing tools. a proof correction needs artwork tools. [1]
- use a **planner and workers** when you discover the subtasks as you go. the planner can read a print order, assign each language edition to a worker and combine their findings. [1] [2]
- add a **reviewer loop** when specific feedback can improve another draft. ask which of the printer’s questions the reply missed, then revise it. use code for an exact file id match. [1]

see [agent orchestration](https://dusk.bot/guides/ai-agent-orchestration) for how to pass work between roles.

## what belongs in state and what belongs in memory?

**keep progress with the request. save a preference only if it should carry over to another job.** [3]

- **for a read you can repeat**, start with an object in ram. keep the thread id, candidate files and latest tool result. a restart loses that state. [3]
- **to resume after a crash**, save a checkpoint on disk before the write. record the request key and mark the draft `pending`. add the draft id when the mail service confirms it. [3] [11]
- **for future jobs**, an editable note can hold your subject line format. both openclaw and hermes agent use `USER.md` for preferences. [7] [8]

keep the subject format in [long-term memory](https://dusk.bot/glossary/agent-memory). fetch the latest approval each time.

## where should i put guardrails and limits?

**enforce limits in the runtime and permissions in the tool itself.** instructions alone leave the decision to the model. [2] [10]

before each step, compare elapsed time and tool calls with the run budget. count retries too. give each call its own timeout. [2] [10]

at the tool, validate the arguments and the caller’s right to use that mailbox. give the draft tool credentials that cannot send. if sending becomes part of the job, show the recipient and attachment for approval first. [2] [10]

in openclaw, the tools section of `AGENTS.md` gives guidance. [7] `tools.deny` blocks tools by name. if you block the file editor alone, shell commands can still change files. [9]

## what if the tool times out after saving the draft?

**treat the save as unconfirmed.** a lost reply can leave a real draft in the mailbox. repeating the write could create a duplicate. [10]

if the service supports idempotency keys, reuse the original key with the same request within its retry window. that tells the service to treat it as the same save. [11]

otherwise, look for the draft in the original thread. if you can’t tell which draft belongs to the request, stop and ask before retrying. [11]

in [openclaw’s agent loop](https://dusk.bot/guides/openclaw-architecture), an `agent.wait` timeout ends the wait. the run continues. wait again with the same `runId` to learn how it ended. [12]

## what should i ask at an agent design review?

- which decision needs a model, and which rule can code enforce?
- what tool result proves the job finished?
- what happens if the newest file lacks approval?
- can a different tool still send the message?
- which limit stops repeated calls, including retries?
- after a crash, can we tell a pending save from a confirmed one?
- what can the next request read, and whose memory is it?

## questions

### when is a fixed workflow enough?

use a fixed workflow if you know the steps in advance. if every print order includes an approved file id and a template, code can fill the draft directly. an agent earns its place when the evidence changes what to do next. [1]

### where does rag fit in an ai agent diagram?

draw retrieval as a tool if the model decides when to search. for retrieval-augmented generation (rag) that always starts with a search, put retrieval before the model call. either way, the matching passages go into the model’s input. [13]

### do i need a framework to build an ai agent?

no. you can call the model directly and write the loop yourself. a framework can handle tool calls, though it can also make the underlying prompts harder to inspect. [1] the [first agent guide](https://dusk.bot/guides/how-to-build-an-ai-agent) walks through a build.

### how do i tell whether the model or the tool picked the wrong file?

compare the approved revision id with the id in the tool call and the one on the draft. if the call had the right id and the draft has another, inspect the attachment tool. log those ids so you can follow the request later. [10]

## sources

1. [anthropic on building effective agents, routing, workers and reviewer loops](https://www.anthropic.com/research/building-effective-agents), checked 29 december 2026
2. [openai’s practical guide to building agents, stopping rules and guardrails](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf), checked 29 december 2026
3. [langgraph on saving thread state and memory across conversations](https://docs.langchain.com/oss/python/langgraph/persistence), checked 29 december 2026
4. [openclaw’s source guide to the built-in agent runtime and its folders](https://github.com/openclaw/openclaw/blob/main/contributing/agent-runtime-architecture.md), checked 29 december 2026
5. [hermes agent’s architecture and source directory map](https://hermesagent.com/docs/developer-guide/architecture), checked 29 december 2026
6. [hermes agent on the conversation loop, tool execution and command approvals](https://hermesagent.com/docs/developer-guide/agent-loop), checked 29 december 2026
7. [openclaw on workspace instructions, preferences and configuration files](https://docs.openclaw.ai/concepts/agent-workspace), checked 29 december 2026
8. [hermes agent on persistent memory files and user preferences](https://hermesagent.com/docs/user-guide/features/memory), checked 29 december 2026
9. [openclaw on tool policy and what blocking a file editor leaves open](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated), checked 29 december 2026
10. [model context protocol on tool calls, lost replies, permissions and timeouts](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), checked 29 december 2026
11. [amazon on preventing duplicate writes with idempotent requests](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/), checked 29 december 2026
12. [openclaw on the agent loop and what happens when a wait times out](https://docs.openclaw.ai/concepts/agent-loop), checked 29 december 2026
13. [langchain on retrieval before generation and retrieval as an agent tool](https://docs.langchain.com/oss/python/deepagents/retrieval), checked 29 december 2026

## read next

- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)
- [**what are ai agent swarms, and when do they help?** split the work before you pay for a swarm.](https://dusk.bot/guides/ai-agent-swarms)
- [**can ai agents talk to each other?** the beeps were in the instructions.](https://dusk.bot/guides/ai-agents-talking-to-each-other)
- [**when does an ai customer service agent count a case as solved?** a handoff can still cost you money.](https://dusk.bot/guides/ai-customer-service-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
