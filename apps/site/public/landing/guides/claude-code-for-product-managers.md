---
title: "Claude Code for product managers in 7 prompts"
description: "Trace a feature in the repo, verify interview quotes, audit a CSV, draft a spec and build a throwaway prototype. See what to look for in each answer."
url: https://dusk.bot/guides/claude-code-for-product-managers
---

# how can a product manager use claude code?

product managers can use claude code to trace a feature through a local repo, draft a spec against its tests and build a prototype. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-product-managers#how-made)

start in claude desktop’s `Code` tab, select the project folder and choose `Plan`. [2] ask which file rejects an expired invite and which test covers that case.

## what should i ask claude code to do first?

suppose you’re deciding whether to let someone with an expired invite request a new one. paste the prompt for your next decision into claude code. work on a spare copy. even in `Plan`, a shell command can change local files. [6]

| job | prompt to copy | what to check |
| --- | --- | --- |
| understand the feature [1] [3] | trace an expired invite from the link to the server. cite the files and tests. | does the server reject the invite, or does the screen hide a button? |
| find when a rule changed [1] [3] | find the last commit that changed when invites expire. show the old and new rules. | read the changed lines. an edit to the error message may leave the rule intact |
| group interview notes [1] [4] | read every transcript in `@interviews/`. group invite problems by theme. give exact quotes and file names. | find each quote in the original transcript and confirm who said it |
| count affected invites [4] [5] | read `@invite-opens.csv`. count distinct invites that expired before their first recorded open. | compare the number of distinct invites with the number of rows |
| draft a feature spec [1] [4] | draft a spec for requesting a fresh invite. separate existing rules from proposed changes. cite the code. | find the source for every rule the draft calls existing |
| build a throwaway prototype [2] [3] | in this empty folder, make `invite.html` with fake data. simulate a request, a failure and a retry offline. | click twice while a request is pending. try again after a failure |
| brief support [1] [4] | draft a reply explaining how to recover from an expired invite today. leave it in the chat. | remove any step that depends on the proposed feature |

## how do i get read access to the repo without breaking anything?

**ask for read access on github and start claude code in plan mode.** github controls who can push changes back. claude code’s permission mode controls what it can do on your computer. [6] [7]

1. ask the administrator of your organization’s github repo to open `Settings > Collaborators & teams > Add people`. under `Choose a role`, ask for `Read`. confirm that your account has no push rights through another team or role. [7] [8]
2. on the repo’s home screen, choose `Code > Open with GitHub Desktop`. follow the prompts to make a separate local copy, also called a clone. [9]
3. in claude desktop, open `Code`. choose the first entry under `Local`, then the folder control and `Open folder…`. select your clone. [10]
4. choose `+ > Permission mode > Plan` or use the mode selector below the prompt. choose it again for each new session. [2]

anthropic’s desktop walkthrough covers pro, max, ultra, team and enterprise. the [non-developer setup guide](https://dusk.bot/guides/claude-code-for-non-developers) covers installation and sign-in. [10]

already use the terminal? from v2.1.284, interactive terminal sessions default to `Auto` where available, unless settings override it. [18] that mode can allow a push without asking. [6] open your terminal in the clone and start in [plan mode](https://dusk.bot/guides/claude-code-plan-mode). [1]

```
claude --permission-mode plan
```

look for `plan mode on` in the status bar. if claude offers to implement a plan, choose `No, keep planning` to continue the investigation. [1] [6]

see also: [ai project manager](https://dusk.bot/guides/ai-project-manager)

## what can claude code tell me about a feature that chat can’t?

**claude code can inspect recent commits and edits you haven’t committed in your local clone.** [3] claude chat’s github integration brings in files from a branch. [12] it leaves out commit history. [12]

where anthropic has combined chat and cowork, chat can already group interviews. local folder access works only in claude desktop and only while the app is open. [11] on team and enterprise, your organization must turn on `Chat and Cowork unified`. [11]

the reason to [switch from chat to claude code](https://dusk.bot/vs/claude-vs-claude-code) here is to follow a rule through the code and its history.

at the claude code prompt, ask for the evidence behind the answer. [1]

```
what happens when someone opens an expired invite?
trace the screen, the server decision and the recovery options.
cite file paths and line numbers for each step.
find the test that covers expiry and explain what it asserts.
flag anything that depends on settings outside this repo.
answer here. make no edits.
```

click a file path in the desktop reply to open it. [2] read the condition that rejects the request. if claude cites only the wording on the screen, ask where the server decides.

before telling support what customers see, confirm which version is live. a local branch can contain changes that haven’t shipped. [3]

## how do i turn a folder of interviews into themes with quotes?

**ask claude to read each transcript and give you a way back to every quote.** an `@` reference to a folder gives claude a list of files. it still needs to open them. [1]

put copies of the transcripts you have permission to use in a folder called `interviews`. open its parent folder in claude code. type `@` and press Tab to complete the path in the terminal. [1]

paste this at the claude code prompt.

```
read each transcript in @interviews/ about joining a workspace.
list the files you read and any you skipped.
for each theme, give an exact participant quote, filename and line number.
count distinct participants where the notes identify them.
include evidence that contradicts each theme.
keep your interpretation separate from the quotes.
```

compare the file list with your folder. search the originals for the quotes you plan to share. read the interviewer’s question above each one.

someone asking for help joining a workspace might have the wrong email address. keep that separate from an expired link when you decide which problem to tackle.

see also: [claude code artifacts](https://dusk.bot/guides/claude-code-artifacts)

## how do i read an analytics export without counting retries twice?

**decide what you’re counting before you ask for a percentage.** an invite can appear on several rows if someone opens the link repeatedly.

claude code can work with csv exports. [5] for this example, use an export with an invite identifier, an opening time and a result. substitute your column names in the claude code prompt.

```
read @invite-opens.csv and show the column names first.
group rows by invite_id and sort each group by opened_at.
what share of distinct invites had result expired on their first recorded open?
show both counts and the calculation.
report missing ids, missing times and conflicting ties separately.
stop if the columns cannot answer the question.
```

pick an invite that appears more than once. sort its rows yourself and compare the earliest result with claude’s choice.

if the export starts halfway through the month, an earlier open could be missing. widen the date range or keep the words **first recorded open** in the report. the export alone can’t tell you when someone first tried the link.

## how do i write a product spec against the existing code?

**give each current rule a source and each proposed change an acceptance test.** return to the repo session where you traced the invite. add the interview findings you verified.

paste this into claude code to draft the product requirements document in the conversation. [1] [4]

```
draft a spec for letting someone request a fresh invite from an expired link.
start with the problem and the evidence i gave you.
cite a file and test for each current rule, or mark it unconfirmed.
list proposed changes, exclusions and open decisions separately.
write acceptance criteria for success, repeated clicks and failure.
leave unknown targets blank. make no file edits.
```

read the open decisions first. who can request another invite? should a second click send another email? if the draft quietly picks an answer, move it back into the questions.

for a requirement that says the product already prevents duplicate requests, look for a test that sends the same request twice. a test for one successful request leaves that question open.

## how do i build a clickable prototype without touching the app?

**start a new local session in an empty folder outside the repo.** choose `Manual` so you can review the proposed file edit before accepting it. [2]

paste this into the desktop `Code` tab.

```
create one self-contained invite.html file.
show an expired invitation and a button to request another.
use fake data and no network calls or external libraries.
let me switch between success and failure.
while a request is pending, disable the button.
after a failure, let me retry.
link to the file in your reply.
```

review the edit before approving it. decline any request to connect an email service. click the `invite.html` link in claude’s reply to open the local preview in the `Browser` pane. [2]

switch to failure and try the button. can you tell what went wrong and how to recover? if the button stays disabled, ask claude to restore it after the error. the mockup can demonstrate the interaction. it can’t confirm email delivery.

## questions

### do i need the official product management plugin?

no. you can start with the prompts above. anthropic’s product management plugin adds reusable instructions for specs, research, roadmaps, metrics and stakeholder updates. the marketplace lists v1.2.0, dated 18 december 2026. [4]

in a local desktop session, open `+ > Add plugins` or `+ > Plugins > Browse plugins`. look for `Product Management`. [2] you can give it the context yourself without connecting a project tracker. [15]

plugins can run code with your account’s privileges. inspect the source and confirm the publisher before installing. [14] the [claude code plugin guide](https://dusk.bot/guides/claude-code-plugins) covers review and removal.

if you use the command line, run these in your shell. [16] [15]

```
claude plugin marketplace add anthropics/knowledge-work-plugins
claude plugin install product-management@knowledge-work-plugins
```

### why can’t i find /write-spec in claude code?

anthropic’s marketplace uses the short name `/write-spec`. [4] in claude code, another command can already hold a short name. the form `/plugin-name:skill-name` points to the plugin’s own skill. [17] type the full command at the claude code prompt. [16]

```
/product-management:write-spec
```

in desktop, open `+ > Slash commands` to see the available skills. if the plugin is missing, look under `+ > Plugins > Manage plugins`. desktop doesn’t support plugins in wsl sessions. [2]

### does plan mode keep interview notes on my computer?

no. local claude code sends prompts and model responses over the network. use copies with identifying details removed and follow your organization’s rules for research data. [13]

on pro, max and ultra, anthropic uses your data for training when you allow model improvement. under team and enterprise terms, anthropic excludes code and prompts from training unless the customer opts in. [13]

### why did /plan leave claude code in auto mode?

from v2.1.346, `/plan` can open a sidebar in a fullscreen terminal at least 110 columns wide. in that layout, claude keeps its current permissions while planning. [6]

start a new terminal session with the plan flag shown above. at a plan approval prompt, press Esc first. pressing Shift+Tab there approves the plan. [6]

## sources

1. [claude code workflows for files, tests and code exploration](https://code.claude.com/docs/en/common-workflows), checked 29 december 2026
2. [claude desktop folders, permissions, previews and plugins](https://code.claude.com/docs/en/desktop), checked 29 december 2026
3. [how claude code reads a project and its git history](https://code.claude.com/docs/en/how-claude-code-works), checked 29 december 2026
4. [anthropic’s product management plugin and included skills](https://claude.com/marketplace/plugins/product-management), checked 29 december 2026
5. [anthropic’s example of using csv exports in claude code](https://claude.com/customers/opusclip), checked 29 december 2026
6. [claude code permission modes, defaults and plan approval](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
7. [github organization repository roles and push permissions](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization), checked 29 december 2026
8. [github repository access settings for people and teams](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/managing-teams-and-people-with-access-to-your-repository), checked 29 december 2026
9. [cloning a repository with github desktop](https://docs.github.com/en/repositories/creating-and-managing-repositories/cloning-a-repository), checked 29 december 2026
10. [starting a local claude code session in desktop](https://code.claude.com/docs/en/desktop-quickstart), checked 29 december 2026
11. [folder access and research in unified claude chat and cowork](https://support.claude.com/en/articles/16761823-claude-cowork-and-chat-are-one-claude), checked 29 december 2026
12. [what claude’s github integration retrieves](https://support.claude.com/en/articles/10167454-use-the-github-integration), checked 29 december 2026
13. [claude code data handling and model training](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
14. [claude code plugin security and permissions](https://code.claude.com/docs/en/plugins/overview), checked 29 december 2026
15. [anthropic’s product management plugin installation and usage](https://github.com/anthropics/knowledge-work-plugins/tree/main/product-management), checked 29 december 2026
16. [anthropic’s knowledge work plugins for claude code](https://github.com/anthropics/knowledge-work-plugins), checked 29 december 2026
17. [how claude code names plugin skills and resolves conflicts](https://code.claude.com/docs/en/skills), checked 29 december 2026
18. [claude code changelog and the auto mode default in v2.1.284](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
