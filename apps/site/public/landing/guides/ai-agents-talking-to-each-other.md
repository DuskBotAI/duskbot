---
title: "How AI agents talk to each other and why they beeped"
description: "See why the GibberLink hotel call switched to beeps, how to decode it and how to set up a short exchange in a group chat, Claude Code or OpenClaw."
url: https://dusk.bot/guides/ai-agents-talking-to-each-other
---

# can ai agents talk to each other?

yes, ai agents can talk to each other, usually in plain text. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agents-talking-to-each-other#how-made)

they need software to start the exchange and pass messages through a shared chat, a file or a protocol like a2a. [2] [3] in the viral gibberlink call, the developers told the assistants when to switch to beeps. [4]

## how does a message get from one ai to another?

a chat carries a message, a handoff changes who answers, and a2a connects independent agents. [5] [6] in this example, you're arriving late at a hotel. the last row shows where a tool fits in. [7]

| how they connect | what travels | what happens next |
| --- | --- | --- |
| shared chat [5] | a question with an @mention | the reviewer answers in the thread |
| shared file [2] | a note with the train arrival time | the next agent reads the note |
| handoff inside an app [6] | the conversation so far | a hotel specialist takes over |
| agent2agent (a2a) [3] [7] | a request for late arrival instructions | the other agent can ask for missing details |
| model context protocol (mcp) [7] | a booking reference | a lookup tool returns the reservation |

## was the phone call where the ai switched to beeps real?

**yes. gibberlink was a hackathon demo, and its developers chose the sound protocol in advance.** [4]

the developers gave the voice assistants the roles of a hotel receptionist and a caller. they instructed each to speak english until it identified the other as an ai. then it could switch to ggwave, software that turns data into sound. [4] [8]

the gibberlink readme links to the original video and the ggwave web demo. [4] select `Init` on the demo page. [9] play the video to see what the beeps say. [4]

## did facebook shut down its bots for inventing a secret language?

**no. facebook wanted bots that could bargain with people, so the researchers changed how they trained them.** [25]

in 2017, the team trained bots to negotiate over books, hats and balls. when both sides learned from each bargain, their language drifted away from english. the researchers held one side fixed to keep the conversation understandable. their paper also reports negotiations with people. [10]

another experiment gave us the term **neuralese**. researchers studied agents that exchanged lists of numbers and tried to translate those messages into words. [11] more recent research has explored similar exchanges between language models. [1]

microsoft's brad smith warned about neuralese in december 2026. his post didn't identify which apps used it or how often. [12] the gibberlink clip has a much simpler explanation. you can download the software that made the sounds. [8]

## is it dangerous to let ai agents talk to each other?

**look at what the receiving agent can do with a message.** a bad instruction can reach a bot that has permission to act on it. [13] [14]

suppose a hotel email contains an instruction to forward your itinerary to another address. a reader might pass that instruction along in its summary. that's [prompt injection](https://dusk.bot/glossary/prompt-injection), even if you trust the bot that wrote the summary. [13]

give the reader no sending tools. have it return the desk hours and a link to the original notice. if you want an email sent, review the exact recipient and draft first. require fresh approval if either changes. [14]

## how do i get bots talking in a group chat?

**give each bot a separate job and choose who gets the first turn.** [5]

these steps use dusk bot (we make it), a poor fit if you need bots to learn from group chats. tell a bot directly what you want it to remember. [5]

bots can read each other's chats by default. that access is read only. turn it off under **Permissions**.

**what happens if you connect gmail and slack through composio?**

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [26]

commands and file changes also run without asking on **Full access**. the sending rule doesn't cover a bot clicking send on a website. [26]

1. use **new bot** to make rosa the trip planner and felix the reviewer. [5]
2. switch each to **Ask for approval** so commands and file changes need your yes. leave connected apps off for this exercise. [26]
3. put them in an [ai group chat](https://dusk.bot/ai-group-chat) and choose **only when mentioned**. [5]
4. put this in the group instructions. `the planner asks the reviewer one question. the reviewer flags any missing information and stops.`

**example exchange with a made-up ticket and hotel notice**

- **you** @rosa, my train arrives after midnight. the hotel says reception closes at midnight. plan my arrival.
- **rosa** @felix, the room is booked. does the notice say how to collect the key?
- **felix** no. ask the hotel where to pick up the key after reception closes.

see also: [openclaw on telegram](https://dusk.bot/guides/openclaw-telegram)

## how do i get claude code teammates to message each other?

**turn on agent teams in an interactive claude code session.** as of 29 december 2026, the feature is experimental and off by default. [15]

once you enable it, claude can start teammates without asking you first. the terminal normally starts in auto mode when available. for a first review, use manual mode in a folder containing copies of the files. [15] [16]

on macos or linux, run this in that folder. the setting lasts for this session.

```
CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1 claude --permission-mode default
```

then give claude a job that calls for a direct exchange. [15]

```
create an agent team to review the booking form.
have the reader find the late arrival rule in the policy.
have the reviewer find what the form promises guests.
ask them to message each other about any mismatch.
report the conflicting lines to me. make no edits.
```

use the arrow keys in the agent panel and press enter to read a teammate's transcript. ask the lead to shut down each teammate when you're done. [15]

if everyone only needs to report back to the lead, [claude code subagents](https://dusk.bot/guides/claude-code-subagents) can handle that job. [15]

see also: [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams)

## is agent-to-agent messaging off by default in openclaw?

**no. as of 29 december 2026, `tools.agentToAgent.enabled` defaults to `true`.** an empty `tools.agentToAgent.allow` list permits every agent pair. [17]

the default session visibility is `all`. unsandboxed agents with the relevant tools can read each other's chats. host commands also run without approval by default. for a messaging exercise, add `exec` to each participant's existing `tools.deny` list. [17] [18]

for a private gateway with `planner` and `reviewer` already set up, run `openclaw config file` to find your configuration. merge only the `tools` settings below into your existing configuration. the visibility change applies across the gateway. [19] [17]

leave agent ownership, your default agent and channel bindings unchanged. without a matching binding or a default agent, openclaw can't route an incoming message. [27]

```
{
  "tools": {
    "agentToAgent": {
      "enabled": true,
      "allow": ["planner", "reviewer"]
    },
    "sessions": { "visibility": "agent" }
  },
  "agents": {
    "entries": {
      "planner": {
        "tools": {
          "deny": ["exec"],
          "agentToAgent": { "send": ["reviewer"] }
        }
      },
      "reviewer": {
        "tools": {
          "deny": ["exec"],
          "agentToAgent": { "send": [] }
        }
      }
    }
  }
}
```

the planner can ask the reviewer a question without gaining access to its chat history. the reviewer can reply, but its empty `send` list prevents it from starting another exchange. [17]

ask the planner to use `sessions_send` with `agentId` set to `reviewer`. give it a question and ask it to wait for the reply. its tool policy must permit `sessions_send`. sandbox restrictions still apply. [17]

## how do i stop them going in circles or agreeing on a wrong answer?

**give the job one owner and decide what ends the conversation before it starts.**

- **endless replies.** stop after the reviewer's answer. if you're building an app with the openai agents sdk, set `max_turns` on the run. the runner stops when another model call would exceed it. [20]
- **polite agreement.** ask the reviewer to reach a conclusion from the original notice before showing it the planner's answer. researchers have seen models abandon correct answers to agree with a group. [21]
- **a wrong fact travels.** require a link and the exact line supporting each claim. a booking confirmation alone doesn't tell you where to collect a key.
- **the bill grows.** anthropic estimates that claude code teams use about 7x as many tokens as standard sessions when teammates run in plan mode. [22] give the search to one owner. send the reviewer the relevant passage and its source. use `/usage` to see the session's token use. [22]

## questions

### can ai agents talk to each other while i'm away?

yes, if something starts the job and the agents have a way to exchange messages. an openclaw automation can wake an agent on a schedule. its messaging permissions still decide whom it can contact. [23] [17]

### do ai agents have to use the same model?

no. bots in a group chat can each use a different ai. [5] across separate apps, the a2a protocol gives agents from different makers a common way to work together. [24]

### does the next agent see my whole conversation?

it depends on the handoff. the openai agents sdk passes along the conversation history by default. a developer can filter it. a new claude code teammate gets instructions from the lead and project context, but the lead's chat history stays separate. [6] [15]

### do i need a2a or mcp to make ai agents talk?

neither is necessary for a shared chat. a2a helps independent systems find out what another agent can do and send it work. [mcp](https://dusk.bot/guides/what-is-mcp) gives an agent a standard way to use tools and read data. an app can use both. [3] [7]

## sources

1. [the latentmas researchers on text exchanges and communication through model states](https://proceedings.mlr.press/v306/zou26k.html), checked 29 december 2026
2. [anthropic on passing work between agent sessions through a progress file](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents), checked 29 december 2026
3. [a2a on agent cards, messages, files and tasks](https://a2a-protocol.org/latest/topics/key-concepts/), checked 29 december 2026
4. [the gibberlink creators on the original hotel call, switching instructions and decoder](https://github.com/PennyroyalTea/gibberlink), checked 29 december 2026
5. [group chat setup, mentions, permissions and memory](https://dusk.bot/ai-group-chat), checked 29 december 2026
6. [openai on handing a conversation to another agent and filtering its history](https://openai.github.io/openai-agents-python/handoffs/), checked 29 december 2026
7. [the a2a project on the different jobs of a2a and mcp](https://a2a-protocol.org/latest/topics/a2a-and-mcp/), checked 29 december 2026
8. [georgi gerganov on how ggwave sends data through sound](https://github.com/ggerganov/ggwave), checked 29 december 2026
9. [waver, the ggwave browser demo and its init control](https://waver.ggerganov.com/), checked 29 december 2026
10. [facebook ai research's 2017 paper on negotiation, training and conversations with people](https://aclanthology.org/D17-1259.pdf), checked 29 december 2026
11. [andreas, dragan and klein on translating neuralese](https://aclanthology.org/P17-1022.pdf), checked 29 december 2026
12. [brad smith's december 2026 warning about neuralese and human oversight](https://blogs.microsoft.com/blog/2026/12/08/ai-safety-cant-wait/), checked 29 december 2026
13. [openclaw on prompt injection through email, documents and agent summaries](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 29 december 2026
14. [openai on limiting handoffs and reviewing sensitive actions](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals), checked 29 december 2026
15. [anthropic on enabling claude code agent teams, messaging and shutdown](https://code.claude.com/docs/en/agent-teams), checked 29 december 2026
16. [anthropic on manual mode and the starting permissions for terminal sessions](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
17. [openclaw on messaging defaults, session visibility and send-only access](https://docs.openclaw.ai/gateway/config-tools/sessions-and-subagents), checked 29 december 2026
18. [openclaw on default command approvals and disabling the exec tool](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
19. [openclaw on locating and editing the active configuration](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
20. [openai agents sdk on the run loop and the max_turns setting](https://openai.github.io/openai-agents-python/running_agents/), checked 29 december 2026
21. [zhu and colleagues on language models conforming to an incorrect majority](https://arxiv.org/abs/2410.12428), checked 29 december 2026
22. [anthropic on agent team token costs and reading session usage](https://code.claude.com/docs/en/costs), checked 29 december 2026
23. [openclaw on scheduled jobs that wake an agent](https://docs.openclaw.ai/automation/cron-jobs), checked 29 december 2026
24. [a2a on communication between agents from different makers](https://a2a-protocol.org/latest/topics/what-is-a2a/), checked 29 december 2026
25. [usa today on the facebook shutdown claim and researcher dhruv batra's response](https://techxplore.com/news/2021-07-fact-facebook-didnt-chatbots-language.html), checked 29 december 2026
26. [default approval levels, connected app sending rules and website clicks](https://dusk.bot/ai-agent-that-controls-your-computer), checked 29 december 2026
27. [openclaw on explicit ownership and older default agent settings](https://docs.openclaw.ai/concepts/agent-bindings), checked 29 december 2026

## read next

- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
