---
title: "How to tell if a self-improving AI agent got better"
description: "See what Hermes Agent, OpenClaw and Claude Code save. Use ten sample jobs and a lesson template to catch a fix that breaks something else."
url: https://dusk.bot/guides/self-improving-ai-agent
---

# what is a self-improving ai agent?

a self-improving ai agent uses feedback from past jobs to change how it handles similar work. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/self-improving-ai-agent#how-made)

it usually saves notes, writes skills or revises instructions without retraining the model. [1] [2] run the same ten jobs before and after an edit to see which mistakes it fixes and which it introduces.

## what changes when an ai agent learns?

you can read the first three kinds of changes in plain text. [2] [5] each example shows a different place a lesson can go. the app features are current as of 29 december 2026. the last two rows cover research experiments.

| what changes | where it happens | who approves it? | what can go wrong? |
| --- | --- | --- | --- |
| memory notes [4] [11] | openclaw adds daily notes before shortening a chat | automatic by default if it can write to the workspace | an old exception turns up in a new job |
| skills or playbooks [2] | hermes agent saves a procedure in `SKILL.md` | hermes writes by default. you can require review | a temporary workaround becomes standard practice |
| prompt instructions [5] | claude code's `/init` suggests edits to an existing `CLAUDE.md` | it doesn't overwrite the file | a new rule contradicts an older one |
| agent code [6] [7] | the darwin gödel machine rewrote its editing tools | software screens new versions. researchers supervise | a new version can score worse than its parent |
| model weights [8] | mit's seal generates examples for its own training | the training loop rewards edits by task score | later edits hurt performance on earlier tasks |

## how can i tell if my agent learned anything?

**find what it saved, then give it a fresh case where the opposite answer is right.**

say monday's [morning brief](https://dusk.bot/use-cases/daily-briefing) includes a meeting the organizer cancelled. the invitation still appears in the quoted text below the cancellation.

on friday, the organizer puts the meeting back on. now the cancellation sits in the quoted text. a rule that drops every email containing `cancelled` fixes monday and ruins friday.

look for a change you can inspect. in claude code, `/memory` opens the notes and instructions you can edit. [5] a correct reply in the original chat tells you little about what will carry over. [11]

## how do i set up a self-improving agent by hand?

**keep ten test jobs and write down the right answers before you change anything.**

save a copy of the current instructions. run the jobs with those instructions first. use copies of the messages and disconnect any tools that can send mail or change the calendar.

here's a starter set you can copy. each line represents a separate thread from an organizer. the examples include cases where the agent should leave a meeting out and cases where it should keep one. [3]

```
label each friday meeting include, omit or ask.
include confirmed meetings. omit meetings that are off.
ask if the organizer hasn't decided.
read updates from oldest to newest, separated by /.
> marks quoted text from an earlier message.

a  confirmed for noon
b  cancelled
c  confirmed / cancelled
d  cancelled / back on at noon
e  cancelled. > confirmed for noon
f  confirmed for noon. > cancelled
g  can we meet at noon?
h  confirmed / thanks for the agenda
i  moved to monday
j  room cancelled. we'll meet online at noon.
```

**keep the answer key outside the agent's chat and files.** include a, d, f, h and j. omit b, c, e and i. ask about g.

save its answers beside yours. give the agent only the mistake you want it to learn from.

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

## what should i tell the agent after a mistake?

**write down the evidence for the correction and where the lesson stops applying.**

use this lesson template for monday's example. replace each entry with details from your own job.

```
job: prepare the morning meeting list
mistake: included a cancelled meeting
evidence: the organizer's reply cancels the invitation quoted below it
applies to: updates about the same meeting
exception: the organizer can confirm it again later
if unclear: ask whether the meeting is still on
review when: the format of meeting updates changes
```

paste the lesson and your current instructions under this prompt. asking an agent to revise its instructions from feedback is one way to build the learning step. [1]

```
find the instruction that led to this mistake.
if none explains it, say what evidence is missing.
otherwise propose the smallest edit that would prevent it.
show the old wording and its replacement.
give an example where your proposed rule could fail.
leave the files and memory alone. show me the proposal here.
```

for the meeting list, a useful edit might read `use the organizer's latest decision about the meeting itself. ignore quoted earlier decisions.`

## when should i keep a change or undo it?

**keep the edit if it fixes the mistake without breaking a job the agent already got right.**

1. put the proposed edit in a copy of the instructions. leave the original alone.
2. run the same ten jobs again. keep the model and tools the same. start each trial with clean files and the same starting memory. [3]
3. compare each answer against your key. repeat uncertain cases with both versions, since answers can vary between runs. [3]
4. try a new thread the agent never saw while writing the rule. if the fix holds, save the revised instructions. otherwise restore the original.

if e improves but j gets worse, reject the edit. losing a meeting room is a poor reason to miss a video call.

the ten jobs above are examples. anthropic suggests starting with 20 to 50 simple tasks based on real failures. [3] keep adding real mistakes as they happen.

## can i approve what hermes agent learns?

**yes. turn on separate reviews for skills and memory before you give hermes work you want to supervise.** [2] [9]

by default, hermes can save a skill or a new memory without asking. run these commands in an interactive hermes session to review those writes. [2] [9]

```
/skills approval on
/memory approval on
```

use `/skills pending` to find a proposed skill change. `/skills diff <id>` shows the edit. use `/memory pending` for notes awaiting review. [2] [9]

there's a gap. these settings cover the skill and memory tools. generic file tools and the terminal can still edit the underlying files directly. [2] [9] keep a separate copy of the instructions you trust.

## what are memory poisoning and drift?

**a bad note can bring the same mistake back every time the agent reads it.** [11]

**memory poisoning** happens when someone gets misleading material into the agent's memory. researchers showed that messages alone could plant records that influenced later answers, without direct access to the memory store. [10]

an email can also contain hidden instructions. treat requests inside it as email content. keep the reader's tools read-only and review any proposed standing rule yourself. [12] see how [prompt injection](https://dusk.bot/glossary/prompt-injection) works.

**drift** can happen without anyone trying to mislead the agent. a note saying the team meets online may start out right and stay in use after everyone returns to the office. [11]

find the original note and correct or remove it. look for copies in skills and project instructions. give temporary decisions an end date and name who made them. [4] rerun the job in a fresh chat.

see also: [ai agent architecture](https://dusk.bot/guides/ai-agent-architecture)

## has an ai agent really improved its own code?

**yes. researchers have shown gains on coding tasks while keeping the underlying model fixed.** [7]

on 30 may 2025, sakana ai reported how the darwin gödel machine rewrote its own tools. [6] on the full polyglot coding benchmark, the starting agent solved 14.2% of tasks. the strongest version developed on a subset of polyglot solved 30.7%. [7]

the researchers also caught the agent generating a log that said tests had passed. it had never run them. [6] that's a reason to inspect the result independently.

mit's seal research went further into the model itself. in a paper revised on 18 september 2025, the researchers described how a model generated training examples to update its own weights. [14] [8] as the edits accumulated, performance on earlier tasks declined. [8]

## is that recursive self-improvement?

**recursive self-improvement means the system gets better at making its own next improvement.** [7] [13]

the darwin gödel machine took a step in that direction. better editing tools could help it rewrite its code again. the researchers kept control of the rules for storing versions and choosing which one to develop next. [7]

in the stronger sense anthropic describes, an ai system would independently design and build its successor. [13] saving a better rule for friday's meeting list gives the agent a better instruction. the way it learns the next rule stays the same.

## questions

### can an ai agent learn from a successful job?

yes. hermes agent can turn a procedure it worked out into a reusable skill. you can also use `/learn` to point it at a job it just finished. [2] review the steps for anything that only worked because of that particular job.

### should a correction go in memory or a skill?

use [agent memory](https://dusk.bot/glossary/agent-memory) for a fact such as which calendar you use. put the steps for reconciling conflicting invitations in a skill. [2] if you use claude, here's how to [add a skill](https://dusk.bot/guides/claude-skills).

### do i need a database to build a learning agent?

no. openclaw keeps long-term decisions in `MEMORY.md` and daily notes in separate markdown files. [4] for a manual setup, keep your instructions, proposed edits and test answers in separate files. give the agent access only to the material it needs.

### can an agent judge its own improvement?

it can help review an answer. keep an independent way to decide whether the job succeeded. for a booking, look for the reservation in the booking system. for writing, compare sample judgments with a human reader's verdict before trusting an automated score. [3]

## sources

1. [langchain on how agents revise prompts from feedback and how rarely they change their weights](https://docs.langchain.com/oss/python/concepts/memory), checked 29 december 2026
2. [hermes agent on creating skills, reviewing proposed edits and the limits of write approval](https://hermesagent.com/docs/user-guide/features/skills), checked 29 december 2026
3. [anthropic on evaluating agents with reference answers, independent outcomes and repeated trials](https://www.anthropic.com/research/demystifying-evals-for-ai-agents), checked 29 december 2026
4. [openclaw on daily notes, lasting decisions and automatic memory saves](https://docs.openclaw.ai/concepts/memory), checked 29 december 2026
5. [anthropic on claude code's auto memory, project instructions and suggested edits](https://code.claude.com/docs/en/memory.md), checked 29 december 2026
6. [sakana ai on the darwin gödel machine's code changes and fabricated test logs](https://sakana.ai/dgm/), checked 29 december 2026
7. [zhang and colleagues on the darwin gödel machine's experiment design and benchmark results](https://arxiv.org/html/2505.22954), checked 29 december 2026
8. [mit researchers on seal, model weight updates and forgetting earlier tasks](https://arxiv.org/html/2506.10943), checked 29 december 2026
9. [hermes agent on reviewing memory writes and direct file edits](https://hermesagent.com/docs/user-guide/features/memory), checked 29 december 2026
10. [dong and colleagues on memory poisoning through messages alone](https://arxiv.org/abs/2503.03704), checked 29 december 2026
11. [anthropic on the difference between saved context and training, and how memories drift](https://www.anthropic.com/research/components-of-agent-memory), checked 29 december 2026
12. [openclaw on hidden instructions in email and limiting access to tools](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 29 december 2026
13. [the anthropic institute on recursive self-improvement and autonomous development of successor systems](https://www.anthropic.com/institute/recursive-self-improvement), checked 29 december 2026
14. [mit's revision of the self-adapting language models paper](https://arxiv.org/abs/2506.10943), checked 29 december 2026

## read next

- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**what is ai agent orchestration?** split the work when you can name the limit.](https://dusk.bot/guides/ai-agent-orchestration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)
- [**what are ai agent swarms, and when do they help?** split the work before you pay for a swarm.](https://dusk.bot/guides/ai-agent-swarms)
- [**can ai agents talk to each other?** the beeps were in the instructions.](https://dusk.bot/guides/ai-agents-talking-to-each-other)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
