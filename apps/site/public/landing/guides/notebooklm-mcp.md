---
title: "NotebookLM MCP setup for Claude Code and Cursor"
description: "Connect Claude Code or Cursor to Google's official NotebookLM MCP server, fix sign-in errors and see which servers can answer questions about your sources."
url: https://dusk.bot/guides/notebooklm-mcp
---

# how do i set up notebooklm mcp in claude code?

google runs an official mcp server for notebooklm, the app now known as gemini notebook. [2] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/notebooklm-mcp#how-made)

connect claude code or cursor (now grok build) [11] with a personal google account and a google cloud project. [1] you can create notebooks and add sources, but the server can't answer questions about them. [1]

## which notebooklm mcp server should i use?

already connected? open `/mcp` in claude code and select the server to see its url or launch command. [3] google's server uses `https://notebook.googleapis.com/mcp` over http. [1]

| server | who runs it | sign-in | what it can do | risk |
| --- | --- | --- | --- | --- |
| google (official) [1] [2] | google | oauth token | create notebooks, import sources | preview can change |
| jacob-bd (community) [4] | you, locally | browser cookies | cited chat, slides, audio | can share notebooks publicly |
| teng-lin (community) [9] [10] | you, locally or on your server | browser cookies or master token | cited chat, audio, downloads | master token opens the full account |
| pleaseprompto (community) [5] | you, locally | saved chrome profile | questions, citations, audio | archived, no fixes |

## how do i get a notebooklm access token?

**sign in at [notebook.google.com](https://notebook.google.com) once with the personal account that holds your notebooks.** [1]

with the google cloud cli installed, run `gcloud auth list` to check you're signed in. [7] run `gcloud projects list --limit=10` to find your project id. [1] replace `YOUR_PROJECT_ID` below and run these commands in the same terminal. [1]

```
export PROJECT_ID="YOUR_PROJECT_ID"
gcloud services enable notebook.googleapis.com --project="$PROJECT_ID"
gcloud auth application-default login --scopes="https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/notebook"
export ACCESS_TOKEN=$(gcloud auth application-default print-access-token)
```

choose the same account when google asks you to sign in. the last command saves the token in `ACCESS_TOKEN` for the next step. [1]

treat that token like a password. the login covers your google cloud account as well as your notebooks. [1] it also overwrites any application default credentials already saved on your computer. [8]

prefer to have your editor handle setup? open [google's mcp instructions](https://developers.google.com/notebook/docs/mcp), select **show prompt** and copy the setup prompt into your editor. [1]

## how do i add google's server to claude code or cursor?

**keep your access token out of git.** claude code saves the connection privately for the current project by default. [3]

**claude code.** from your project folder, run google's command in the terminal where you created the token. [1] [3]

```
claude mcp add gemini-notebook-api --transport http https://notebook.googleapis.com/mcp --header "Authorization: Bearer $ACCESS_TOKEN" --header "x-goog-user-project: $PROJECT_ID"
```

an `added` message means claude code saved the settings. it hasn't verified your credentials yet. [3] run `claude mcp list` and look for **connected** beside the server name. [3]

**cursor.** use `~/.cursor/mcp.json` for all projects or `.cursor/mcp.json` in the project root. [1] keep the project file out of git.

run `gcloud auth application-default print-access-token` in a private terminal to get the token to paste. [1] replace `YOUR_ACCESS_TOKEN` and `YOUR_PROJECT_ID` below. [1]

```
{
  "mcpServers": {
    "gemini-notebook-api": {
      "url": "https://notebook.googleapis.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_ACCESS_TOKEN",
        "x-goog-user-project": "YOUR_PROJECT_ID"
      }
    }
  }
}
```

if the file already has an `mcpServers` section, add the `gemini-notebook-api` entry alongside your other servers. [1]

see also: [perplexity mcp](https://dusk.bot/guides/perplexity-mcp)

## what should i ask notebooklm mcp to do first?

**list your notebooks before you let claude change anything.** google lets you filter the list by ownership. [1]

```
use gemini-notebook-api to list notebooks i own. pass the filter notebook.is_owner = true. show each title and resource name. don't make any changes.
```

missing a notebook someone shared with you? remove the filter to include notebooks you can access but don't own. [1]

next, give claude a public web address to import. this prompt creates a notebook in your account. [1]

```
create a notebook called 'notebook api notes'. add https://developers.google.com/notebook/docs/mcp as a web source. use get_source to report its processing state. keep the source name so we can look it up again.
```

if the result says `PROCESSING`, ask claude to call `get_source` again with the same name. look for `ACTIVE` or `FAILED` before you try another import. [1]

see also: [notebooklm pricing](https://dusk.bot/guides/notebooklm-pricing)

## why isn't notebooklm mcp connecting?

**if claude code shows failed to connect, open `/mcp` and select `gemini-notebook-api`.** read the error in the **issue** row. **connection error** comes without further details. [3]

- **wrong notebooks.** repeat the application default login with the account you use for notebooklm. generate a fresh token and update the authorization header. [1]
- **404 when creating a notebook.** google returns this error if the account has never opened notebooklm. [7] sign in on the web once, then retry. [1]
- **403 with `WORKSPACE_ACCOUNT_NOT_SUPPORTED`.** google excludes workspace accounts from the preview. [7] [2] turning on notebooklm for your organization won't make that account eligible.
- **blocked by enterprise managed policy.** ask your claude code administrator which policy blocks the server. an allowlist can also hide it from the server list. [3]
- **missing permission.** the ordinary `gcloud auth print-access-token` command lacks the notebook scope. [1] repeat the login above with `https://www.googleapis.com/auth/notebook`. generate a new token and replace the saved bearer token. [1] in claude code, find the server under your project's path in `~/.claude.json`, then reconnect from `/mcp`. [3]
- **it worked earlier.** google's token expires after one hour. [1] repeat the last export command. replace the old bearer token in your client's settings. [1] in claude code, run `claude mcp remove gemini-notebook-api`, then the add command again. [3]

## when should i upload the files straight to claude?

**if you want to compare two drafts once, attach both documents to a claude chat.** claude accepts documents, spreadsheets and images. [12]

say you need to find which deadlines changed between drafts. claude needs the text of both files. google's `get_source` tool returns details about the file and its processing state. [1]

keep a notebook if you'll return to the same sources. open its chat to ask questions and follow citations back to the documents. [13] [14]

before uploading private material, review **settings → privacy** in claude. personal plans let you opt out of model training. [15] anthropic stores data in the us and other countries. [16]

## how do i connect a community server for notebooklm chat?

**these community servers aren't google's, and they use your signed-in google session.** pleaseprompto saves cookies in a chrome profile. jacob-bd extracts browser cookies to call google's internal services. [4] [5] teng-lin's library uses browser cookies or a master token, which its maintainer calls a powerful full-account credential. [9]

skip a new install of pleaseprompto's package. its owner archived the repository on 10 september 2026 and stopped issuing fixes. [5]

jacob-bd warns that google can change those internal services without notice. the author also flags a possible conflict with google's terms. [4] questions you send through this server appear in your notebook's web chat history. [4]

a saved session can often reach more than notebooklm, and anyone who gets the file may be able to act as you. [6] use a separate google account and sources that aren't sensitive. [6] answers from your notebook also pass to anthropic when you ask through claude.

jacob-bd's setup wizard connects the server across your claude code projects. [4] [3] its tools can delete sources and make notebooks public. [4] teng-lin's server holds back both until your ai app sends a second, confirmed request. [10]

if you accept that risk, match the package name to [jacob-bd's repository](https://github.com/jacob-bd/gemini-notebook-mcp-cli) before installing. [4]

```
uv tool install notebooklm-mcp-cli
nlm login --storage protected
nlm setup
```

protected mode encrypts your saved login and keeps the key in your operating system's keystore. [4] for an existing login, open **nlm setup → credential protection** to change storage. [4]

choose **add the mcp to my tools/agents**. highlight claude code, press space to select it and press enter. [4] look for `gemini-notebook-mcp` in `/mcp`. [4] [3]

```
use gemini-notebook-mcp to ask my test notebook which sources mention deadlines. include citations.
```

## questions

### how large a pdf can i upload through notebooklm mcp?

google allows up to 4 mib per file through `upload_source` and recommends files under about 1 mb so the encoded data fits comfortably. [1] for larger files up to 200 mib, use the [notebooklm rest api](https://dusk.bot/guides/notebooklm-api) upload endpoint. [1]

### can claude code refresh the notebooklm token automatically?

yes, with a custom `headersHelper` command that returns fresh headers as json. [3] for the local setup above, review the helper and trust the project directory first. [3]

claude code runs the helper when it connects or reconnects. after a 401 or 403, it refreshes the headers and retries the tool call once. [3] have it return both the bearer token and the `x-goog-user-project` header. [1] google's setup command uses a fixed token. [1]

### why does cursor's notebooklm configuration fail in claude code?

google's cursor example leaves out the server type. [1] claude code treats an entry without a type as a local server. add `"type": "http"` alongside `"url"` in the server entry or use the claude code command above. [3]

### can the official notebooklm mcp server delete a notebook?

no. google's preview includes tools to create, list and rename notebooks and read their details. its tool list has no delete action for notebooks or sources. [1]

## sources

1. [google's gemini notebook mcp setup, authentication and tools](https://developers.google.com/notebook/docs/mcp), checked 29 december 2026
2. [google's gemini notebook api preview and account eligibility](https://developers.google.com/notebook/docs), checked 29 december 2026
3. [anthropic's claude code mcp configuration and troubleshooting](https://code.claude.com/docs/en/mcp), checked 29 december 2026
4. [jacob-bd's gemini notebook mcp server, setup and authentication risks](https://github.com/jacob-bd/gemini-notebook-mcp-cli), checked 29 december 2026
5. [pleaseprompto's archived notebooklm mcp server and chrome authentication](https://github.com/PleasePrompto/notebooklm-mcp), checked 29 december 2026
6. [notebooktools on google session risks with community mcp servers](https://www.notebooktools.com/blog/notebooklm-mcp), checked 29 december 2026
7. [google's gemini notebook api quickstart and cli authentication](https://developers.google.com/notebook/docs/quickstart), checked 29 december 2026
8. [google cloud on the application default login command](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/login), checked 29 december 2026
9. [teng-lin's unofficial notebooklm-py library and mcp server](https://github.com/teng-lin/notebooklm-py), checked 29 december 2026
10. [teng-lin on mcp server tools and confirmations](https://github.com/teng-lin/notebooklm-py/blob/main/docs/mcp-guide.md), checked 29 december 2026
11. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
12. [claude help: upload files](https://support.claude.com/en/articles/8241126-upload-files-to-claude), checked 28 december 2026
13. [gemini notebook help: chat](https://support.google.com/gemininotebook/answer/16179559?hl=en), checked 28 december 2026
14. [gemini notebook help: overview](https://support.google.com/gemininotebook/answer/16164461?hl=en), checked 28 december 2026
15. [anthropic privacy: model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 28 december 2026
16. [anthropic: privacy policy](https://www.anthropic.com/legal/privacy), checked 28 december 2026

## read next

- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)
- [**how do i use notebooklm for studying?** turn wrong answers into flashcards.](https://dusk.bot/guides/notebooklm-for-studying)
- [**how much does gemini cost per month?** when to pay for more than plus.](https://dusk.bot/ai-plans/gemini)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
