---
title: "NotebookLM alternatives for private files, audio and writing"
description: "Compare seven NotebookLM alternatives for local files, podcasts, bigger libraries and team writing. See what each costs and when to stay with Google."
url: https://dusk.bot/alternatives/notebooklm
---

# what are the best notebooklm alternatives?

open notebook is our pick for an open source alternative that cites your files and makes podcasts. [1] google renamed notebooklm to gemini notebook in july 2026. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/notebooklm#how-made)

choose perplexity projects for a large folder of papers. [2] for writing, pick chatgpt projects. [7] stay with google if you like asking the audio hosts questions in english. [17]

## the short version

### pick gemini notebook if

- you want citations alongside answers drawn from your own sources. [18]
- you want the app to decline a question when your sources lack the answer. [19] turn its web app off first. [16]
- you want a video overview of the same reading material. [20]

### pick an alternative if

- your files have to stay on your computer. anythingllm desktop runs locally without an account. [5]
- you want to choose the podcast voices and edit the script. pick open notebook. [1] [10]
- you want to save a draft as a source for your next revision. pick chatgpt projects. [7]

see also: [notebooklm vs gemini](https://dusk.bot/vs/notebooklm-vs-gemini), [notebooklm vs chatgpt](https://dusk.bot/vs/notebooklm-vs-chatgpt)

## what do the seven notebooklm alternatives cost?

file chat means you can ask about an upload. **unverified** means the maker's page doesn't confirm that feature. voice chat and a podcast are different things.

|  | why switch? | cost | file citations | audio | the catch |
| --- | --- | --- | --- | --- | --- |
| open notebook [1] [10] | host your own rest api | no api fees for local text with ollama | yes | podcasts | you set up the models |
| anythingllm desktop [5] | local file chat | free download | yes [15] | meeting transcripts. xda found no podcast generator. [11] | web search starts on |
| recall [6] | chat with saved material | plus costs 10 dollars monthly, billed yearly | unverified | reads saved summaries aloud | chat and listen mode need plus |
| perplexity projects [2] | store up to 10,000 files per project | from $0 [21] | unverified | unverified | 5 gb total |
| chatgpt projects [7] | file chat and writing in canvas | from $0 [22] | unverified | live voice, podcasts unverified | 5 files and 5 collaborators on the free plan |
| claude projects [8] | let colleagues question a draft | from $0 for up to 5 projects. sharing needs team, $25 per standard seat monthly, at least 2 seats [23] [23] | unverified | unverified | the beta lacks sharing |
| notion [9] | write a wiki you can export | free plan with an ai trial | unverified | unverified | 5 mb per file, 512 mb total. the block limit stops new blocks |

## which open source notebooklm alternative keeps files on my computer?

**start with anythingllm desktop if you want to skip docker.** [5]

it runs on macos, windows and linux. pick a local model or let the app recommend one for your hardware. [5] web search starts on from your first chat. keep private material out of web searches. [5] the app also sends anonymous usage data to its maker. turn that off under **privacy** in the sidebar. [15]

switch the workspace from **chat** to **query**. in xda's review, query declined questions when it found no matching document context. [11]

xda's reviewer tried three open source options and recommended a different one, surfsense. it's built more for teams, and you can use the hosted version or run it yourself. [11] open notebook is still our pick for one person who wants podcasts and local models.

open notebook takes more setup, and xda found it slow with local models. [11] its default docker configuration exposes the app and api on every network interface without a password. [1]

before starting it on a shared network, change the port mappings in `docker-compose.yml` to `127.0.0.1:8502:8502` and `127.0.0.1:5055:5055`. [1]

its fallback encryption key is public. [1] on a new install, set `OPEN_NOTEBOOK_ENCRYPTION_KEY` in `.env` beside `docker-compose.yml` to a long random secret before saving provider keys. keep that secret. preserve your existing custom key when upgrading. [1]

open **manage → models**, find ollama and choose **add configuration**. enter a name and ollama's local base url. choose **add configuration**, then **test**. [1]

open **models** and add a local language model and an embedding model. under **default model assignments**, choose **auto-assign defaults** or select your local models yourself. [1]

## which alternative can turn my notes into a podcast?

**you can get local chat working and still have no voice for your podcast.** [1]

open notebook supports up to 4 speakers with custom profiles. [1] ollama handles text and embeddings. open notebook's provider table lists no text-to-speech support for ollama. [1]

choose a speech provider separately. if the script contains private material, find out where that provider processes it before sending it.

for a straight reading, recall plus lets you choose a voice for a saved summary. [6] its free plan includes 10 ai summaries a month and lets you write your own notes. [6]

## where can i put more sources than notebooklm allows?

**count your notes separately before you move your library.** [4]

google allows 500 note sources per notebook on free, plus and pro. [4] for other sources, the limits are 50, 100 and 300 respectively. [4] ultra allows 500 on the 20 tb plan and 600 on the 30 tb plan. [4]

if you only need the next tier, [google ai plus](https://dusk.bot/guides/notebooklm-pricing) costs $4.99 monthly in the us. [24]

check your largest file first. google accepts uploads up to 200 mb each. [25] perplexity caps each file at 100 mb on every plan. [2] a folder of scans can fill the storage allowance before you reach the file count.

open the project and choose **see all settings → sources → files**. open the project files menu and select **project file usage**. [2]

perplexity requires you to be at least 18 and legally an adult where you live. [26]

## where can i write a draft with my team?

**even with chat access, reviewers can see every project chat and download every file.** [7] if they should see only the draft, put it in a separate project before inviting them.

in chatgpt, open **share → only those invited**. enter each reviewer's email and choose **chat**. editors can remove files and invite others. [7]

write in canvas. teammates can branch a chat to try another version, but they can't work in the same chat simultaneously. [7] when a reply captures a decision, open its message menu and choose **add to project sources**. [7] keep the original evidence alongside that decision.

on personal accounts, openai can use shared project data for training only if the owner and every contributor enable **improve the model for everyone**. [7] in a private project, your own switch decides. [7] openai stores data in the us and other countries. [27]

for claude, choose a classic project on team or enterprise. you can share within your organization if its owner allows sharing. [8] **can view** lets colleagues ask questions without editing the project. [8] keep the original if you upgrade. deleting it also removes its chats from the new project. [8]

## do i need to switch to get a notebooklm api?

**use [google's notebook api](https://dusk.bot/guides/notebooklm-api) to create notebooks or add sources with a personal google account.** [12]

the personal preview can't answer questions about your sources yet. google lists retrieval on its roadmap. [12] [13]

if you need to run the api yourself, open notebook offers a rest api. [1] recall includes api and mcp access on its free plan for work with your saved material. [6]

## what can i export from notebooklm?

**you can export reports to google docs and data tables to google sheets.** [14]

in **studio**, open the three-dot menu beside a report and choose **export to docs**. [14] for a data table, choose **export to sheets**. the first tab holds the table and the second holds its citations. [14]

we couldn't verify a whole-notebook export. keep your original files and copy important notes with their citations.

start the move with a document and its revision. paste this into the new chat.

`use only the attached schedules. which deadline changed? quote the old line and the new one. give the filename and page for each. if either date is missing, say so.`

still getting the old deadline in perplexity? a file from a connected app is a one-time copy. ask perplexity to fetch the latest version or add the file again. [2]

## how we checked

we compared each maker's published features and limits on 29 december 2026. we counted an audio reading separately from a conversation between hosts. we also looked for ways to take your work elsewhere.

## questions

### does sharing a notebooklm notebook give me more sources?

no. sharing leaves each collaborator's source limit alone. [4] to see your own usage, open **settings → usage** at the top right. [28]

### which alternative can import a folder of markdown notes?

recall plus accepts up to 10,000 markdown notes in a bulk import. [6] if you already have a folder of notes, start with a few that link to each other. make sure those links still lead where you expect.

### can i keep my chats when i leave a shared chatgpt project?

yes. in the sidebar, open the project's menu and choose **leave project**. select **save a copy of my chats** before you confirm. chatgpt puts your conversations in a new private project. [7]

### can i stop perplexity using my research for training?

turn off **settings → preferences → artificial intelligence → ai data retention** before uploading your research. [29] training starts on by default. [29] the opt-out covers data perplexity collects after that date. [29]

## sources

1. [open notebook on local models, citations, podcasts, api access and docker setup](https://github.com/lfnovo/open-notebook), checked 29 december 2026
2. [perplexity on project files, storage limits and connected sources](https://www.perplexity.ai/help-center/en/articles/10352961-what-are-projects), checked 29 december 2026
3. [google on the notebooklm rename and syncing with gemini](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/), checked 29 december 2026
4. [google on gemini notebook plans, source limits and sharing](https://support.google.com/gemininotebook/answer/16213268?hl=en), checked 29 december 2026
5. [anythingllm on local document chat, desktop setup and web search](https://anythingllm.com/), checked 29 december 2026
6. [recall on pricing, listen mode, imports and api access](https://www.recall.it/pricing), checked 29 december 2026
7. [openai on chatgpt projects, canvas, sharing and file limits](https://help.openai.com/en/articles/10169521-projects-in-chatgpt), checked 29 december 2026
8. [anthropic on classic claude projects, sharing and the new beta](https://support.claude.com/en/articles/9517075-what-are-projects), checked 29 december 2026
9. [notion on free uploads, ai trials and workspace exports](https://www.notion.com/pricing), checked 29 december 2026
10. [open notebook on customizable podcast voices](https://www.open-notebook.ai/), checked 29 december 2026
11. [xda's review of anythingllm chat and query modes](https://www.xda-developers.com/tried-open-source-notebooklm-alternatives-only-one-is-the-real-deal/), checked 29 december 2026
12. [google's gemini notebook api overview](https://developers.google.com/notebook/docs), checked 29 december 2026
13. [google's gemini notebook api roadmap](https://developers.google.com/notebook/docs/roadmap), checked 29 december 2026
14. [google on exporting reports, data tables and citations from gemini notebook](https://support.google.com/gemininotebook/answer/16206563?hl=en), checked 29 december 2026
15. [anythingllm's repository on citations and telemetry](https://github.com/Mintplex-Labs/anything-llm), checked 29 december 2026
16. [google help on the web app and other connected apps in gemini notebook](https://support.google.com/gemininotebook/answer/18784282?hl=en), checked 29 december 2026
17. [gemini notebook help: audio overviews](https://support.google.com/gemininotebook/answer/16212820?hl=en), checked 28 december 2026
18. [gemini notebook help: overview](https://support.google.com/gemininotebook/answer/16164461?hl=en), checked 28 december 2026
19. [google help on questions that notebook sources cannot answer](https://support.google.com/gemininotebook/answer/16269187?hl=en), checked 29 december 2026
20. [gemini notebook help: video overviews](https://support.google.com/gemininotebook/answer/16454555?hl=en), checked 28 december 2026
21. [perplexity pricing](https://www.perplexity.ai/hub/pricing), checked 28 december 2026
22. [chatgpt pricing](https://chatgpt.com/pricing/), checked 28 december 2026
23. [claude pricing](https://claude.com/pricing), checked 28 december 2026
24. [google ai plans](https://gemini.google/subscriptions/), checked 28 december 2026
25. [google help on the size limit for uploaded notebook files](https://support.google.com/gemininotebook/answer/16215270?hl=en), checked 29 december 2026
26. [perplexity terms on minimum age and legal adulthood](https://www.perplexity.ai/hub/legal/terms-of-service), checked 29 december 2026
27. [openai: us privacy policy](https://openai.com/policies/us-privacy-policy/), checked 28 december 2026
28. [google help on finding notebook usage and weekly limits](https://support.google.com/gemininotebook/answer/17670842?hl=en&co=GENIE.Platform%3DDesktop), checked 29 december 2026
29. [perplexity help on finding the ai training switch](https://www.perplexity.ai/help-center/en/articles/11564572-data-collection-at-perplexity), checked 28 december 2026

## read next

- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what are the best apps like grok?** where to get news and make a clip for free.](https://dusk.bot/alternatives/grok)
- [**how much does gemini cost per month?** when to pay for more than plus.](https://dusk.bot/ai-plans/gemini)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**does chatgpt have a family plan?** one plus subscription covers one person.](https://dusk.bot/guides/chatgpt-family-plan)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
