---
title: "AI agent orchestration in 7 patterns, from tools to teams"
description: "Compare 7 patterns by token cost and failure risk. Replay a duplicate-ticket bug to decide when to split the work, what to pass on and when to stop."
url: https://dusk.bot/guides/ai-agent-orchestration
---

# what is ai agent orchestration?

ai agent orchestration decides which agent works next, what context it gets and who has the last word. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agent-orchestration#how-made)

start with a single agent and split only when you can name the limit. [1] if logs leave no room for the bug report, try filtering them before adding a log reader. [6]

## which orchestration pattern fits my job?

choose by what the next step needs. a chain needs the previous result. parallel work can start without it. [1] the rough token costs assume the same job and model, short replies and no retries. how much history you pass along can change the ranking. [6]

| pattern | use when | breaks when | rough token cost |
| --- | --- | --- | --- |
| single agent with tools [1] [6] | the same tools and permissions fit throughout | the agent keeps picking the wrong tool | baseline, one running history |
| chain [1] [2] | a reviewer needs a finished patch | a bad first result passes straight through | medium, each stage reads the last result |
| router [2] [6] | a ticket needs billing, technical support or both | it sends a refund request only to technical support | low for one short path, more to combine replies |
| parallel [1] [5] | you can inspect logs and code independently | both workers edit the same file | higher if every branch rereads the log |
| manager and workers [2] [4] | a lead discovers subtasks as it goes | workers repeat the same search | variable, the lead plans and combines reports |
| handoff [3] [6] | a specialist should take over mid-task | the ticket keeps bouncing back | grows with the history each recipient reads |
| peer team [1] [5] | reviewers need to challenge each other's theories | nobody has the final say | high if everyone rereads the discussion |

## how do i know if i need more than one agent?

**replay a failed job with less input before you split it.** keep the model, tools and budget the same. decide what counts as a pass before you run either version. [3] [4]

say a webhook retry opens a duplicate ticket. ask the agent to fix the importer. use these cases for every attempt. [8]

- deliver the same event twice. expect a single ticket.
- deliver distinct events with the same title. expect a ticket for each event.

first give the agent the full log. then give it only the relevant events. if the shorter input fixes both cases, filter the log in code. if finding those events takes judgment, try a read-only log reader. [6]

compare the passing cases, elapsed time, tokens and files changed. keep the [single-agent setup](https://dusk.bot/guides/ai-agent-architecture) if it does the job within budget. [3]

permissions can settle the decision sooner. if the person reading production logs must never edit code, give those jobs separate tools and access. [1]

## how many more tokens does a team use?

**anthropic saw agents use about 4× as many tokens as chat and multi-agent systems about 15× as many.** chat was the baseline for both figures in anthropic's research data. [4]

for your own comparison, count tokens across every model call. langchain gives an example comparing python, javascript and rust for web development. each language has about 2,000 tokens of reference material. [6]

the subagent setup uses 5 calls and about 9,000 tokens overall. the single agent with skills uses 3 calls and about 15,000 tokens. it keeps reading the material it already loaded. [6]

see also: [agent vs agentic ai](https://dusk.bot/vs/ai-agent-vs-agentic-ai)

## what should an agent pass to the next agent?

**pass enough evidence to finish the job and a test that can prove the fix wrong.** a worker reports back to its manager. in a handoff, the recipient takes over. [3] [4]

here's an example handoff from ticket triage to the developer fixing the importer.

```
from = triage
to = importer maintainer
goal = prevent duplicate tickets on redelivery
done when = same event id twice creates one ticket
            distinct ids with the same title create separate tickets
files = fixtures/events.jsonl, importer.py, tests/test_importer.py
ruled out = matching titles merges unrelated events
limits = local tests only. edit only the python files.
stop if = missing event id. ask the on-call engineer.
return = patch and results for both cases
```

give the maintainer local files and a test runner. keep live ticket access out of its tool list. leave the merge decision to a human reviewer. [1]

## which ai agent orchestration tools should i use?

**use code for steps you can predict. let an agent choose the next step when the evidence changes the plan.** [2] [3]

for work inside a repository, [claude code subagents](https://dusk.bot/guides/claude-code-subagents) can read long logs in their own context. [22] [agent teams](https://dusk.bot/guides/claude-code-agent-teams) add a shared task list and direct messages. teams are experimental and off by default. [5]

once you enable teams, claude code can start one without your request or confirmation. [5] new teammates normally inherit the lead's permission mode, even when it skips approval prompts. [5] you can't choose a separate permission mode for each teammate at launch. [5] for a read-only log reader, leave teams off and restrict the subagent's tools. [22]

as of 29 december 2026, anthropic's consumer or commercial terms cover claude code, depending on your account. [10]

i chose a sample of python libraries for coordinating agents or running fixed steps. each publishes its licence. their uses overlap. microsoft agent framework and google adk both support parallel work and human review. [13] [14] the licences cover the listed code as of 29 december 2026.

| framework | licence | example of what you can do |
| --- | --- | --- |
| openai agents sdk for python | mit [11] | call a specialist with `Agent.as_tool()` or hand over the conversation. [3] |
| langgraph for python | mit [12] | inspect and change a running workflow's state during review. [12] |
| microsoft agent framework | mit [13] | build a chain or group discussion in python or .net. [13] |
| google adk for python | apache-2.0 [14] | split a workflow into parallel branches and join the results. [14] |
| crewai | mit [21] | give each specialist a role in a crew and run it from an event-driven flow. [21] |
| temporal python sdk | mit [15] | keep the steps fixed and set a retry policy per activity. [16] the default policy has no cap on attempts. [16] |

see also: [ai agent swarms](https://dusk.bot/guides/ai-agent-swarms)

## why do multi-agent systems fail?

**a bad task description, a missed message or a weak test can each derail a run.** the mast researchers identified 14 failure modes. their full dataset covers 1,642 run histories across 7 frameworks. [7]

table 7 has a useful warning for anyone building a loop detector. the researchers' automated reviewer flagged repeated steps in 20% of successful chatdev runs and 20% of failed ones. [7]

running the same test after an edit makes sense. running it again on unchanged code because nobody read the failure deserves a closer look.

## what should i log for each run?

**give the whole job a run id and link each step to its parent.** that lets you trace a duplicate ticket back to the handoff or retry that created it. [1] [17]

- record the acting agent, the tool or destination, and the reason for each handoff.
- save the input revision, result or error, elapsed time and tokens in and out. [1]
- for a write, keep the approval decision, request id and resulting ticket id. [8]

the openai agents sdk for python sends traces to openai by default. these can include model and tool inputs and outputs. [17] use `RunConfig(trace_include_sensitive_data=False)` to omit those contents. keep private data out of custom spans too. [17]

## how do i stop an agent loop?

**enforce a shared budget in the code that starts each step.** cap elapsed time, tokens, tool calls and retries across the whole run. [18]

when the budget runs out, block new work and request cancellation of active calls. [18]

pause if the same failing call returns with unchanged inputs and no new evidence. save the last good result and ask for [human review](https://dusk.bot/glossary/human-in-the-loop) with the blocker attached. [1]

in the openai agents sdk for python, `max_turns` counts model turns. catch `MaxTurnsExceeded` and inspect `exc.run_data.new_items` before deciding what to resume. [19]

## questions

### is ai orchestration the same as agent orchestration?

ai orchestration is broader. it includes connecting models, data pipelines and apis. agent orchestration focuses on assigning tasks to agents and coordinating their work. [20]

### do i need an orchestration framework?

no. ordinary code can route requests, run independent tasks in parallel and validate results between steps. [3] consider a framework when you need to save progress across interruptions or manage approvals across several branches. [1]

### does a handoff include the whole conversation?

by default, the openai agents sdk for python passes the conversation history. if your app manages history, use `input_filter` to select what goes through. [9] for server-managed history, start a separate run with only the handoff packet. leave out the previous response and conversation ids. [9]

### what if a worker times out after it creates a ticket?

look up the original request before retrying. if the ticket service supports idempotency keys, give each distinct event a unique key. reuse that key on retries so the service can recognise the same request. [8] if you can't tell what happened, pause for review.

## sources

1. [microsoft on orchestration patterns, cost and failure handling](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns), checked 29 december 2026
2. [anthropic on chains, routing and how a lead assigns work](https://www.anthropic.com/research/building-effective-agents), checked 29 december 2026
3. [openai on agents as tools, handoffs and replaying failures](https://openai.github.io/openai-agents-python/multi_agent/), checked 29 december 2026
4. [anthropic on token use relative to chat in its research system](https://www.anthropic.com/research/multi-agent-research-system), checked 29 december 2026
5. [anthropic on claude code agent teams and coordination costs](https://code.claude.com/docs/en/agent-teams), checked 29 december 2026
6. [langchain on context and token use in a language comparison](https://docs.langchain.com/oss/python/langchain/multi-agent), checked 29 december 2026
7. [why do multi-agent llm systems fail? the mast study, sections 3 and 4 and table 7](https://arxiv.org/pdf/2503.13657), checked 29 december 2026
8. [aws on request identifiers and safe retries](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/), checked 29 december 2026
9. [openai on handoff history and input filters](https://openai.github.io/openai-agents-python/handoffs/), checked 29 december 2026
10. [anthropic on the licence terms for claude code](https://code.claude.com/docs/en/legal-and-compliance), checked 29 december 2026
11. [openai agents sdk for python and its licence](https://github.com/openai/openai-agents-python), checked 29 december 2026
12. [langgraph for python, human review and licence](https://github.com/langchain-ai/langgraph), checked 29 december 2026
13. [microsoft agent framework workflow patterns and licence](https://github.com/microsoft/agent-framework), checked 29 december 2026
14. [google agent development kit for python, workflow branches and licence](https://github.com/google/adk-python), checked 29 december 2026
15. [temporal python sdk, workflows and licence](https://github.com/temporalio/sdk-python), checked 29 december 2026
16. [temporal on retry policies for python activities](https://docs.temporal.io/develop/python/best-practices/error-handling), checked 29 december 2026
17. [openai on trace ids, default exports and sensitive data](https://openai.github.io/openai-agents-python/tracing/), checked 29 december 2026
18. [microsoft on limiting agent steps, retries and spend](https://learn.microsoft.com/en-us/security/zero-trust/catalog-ai-defense-capabilities/resource-governance-abuse-prevention), checked 29 december 2026
19. [openai on turn limits and inspecting unfinished runs](https://openai.github.io/openai-agents-python/running_agents/), checked 29 december 2026
20. [ibm on the scope of ai orchestration and agent orchestration](https://www.ibm.com/think/topics/ai-agent-orchestration), checked 29 december 2026
21. [crewai on role-based crews, event-driven flows and licence](https://github.com/crewAIInc/crewAI), checked 29 december 2026
22. [claude code docs: subagents](https://code.claude.com/docs/en/sub-agents), checked 28 december 2026

## read next

- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
