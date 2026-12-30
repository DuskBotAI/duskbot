---
title: "NotebookLM API access, pricing and a first curl request"
description: "Choose between Google's personal and business APIs, create a notebook with curl, fix sign-in errors and find the upload limits for REST and MCP."
url: https://dusk.bot/guides/notebooklm-api
---

# does notebooklm have an api?

yes, the notebooklm api is in public preview for personal google accounts. [1] google renamed notebooklm to gemini notebook in july 2026. [12]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/notebooklm-api#how-made)

you can create notebooks and add sources. [1] the personal api can't ask questions about your sources yet. google has that on its roadmap. [2] for enterprise notebooks, use the separate gemini notebook for business api. [3]

## which notebooklm api should i use?

**decide who should own a business notebook before you create it.** the account that creates it keeps ownership. google doesn't allow transfers. [3]

| what you need | gemini notebook api | gemini notebook for business api |
| --- | --- | --- |
| access [4] [3] | personal google account and oauth | business license and cloud notebooklm user role |
| create a notebook [4] [3] | send `display_name` | send `title` with project and location |
| add sources [4] [8] [3] | public web pages, public youtube videos with captions, text, markdown or supported files | business data sources api |
| ask questions about sources [1] [2] [3] | no chat endpoint in the preview | the business notebook management guide lists no chat endpoint |
| find notebooks [1] [3] | list notebooks | recently viewed or by id |
| make an audio overview [2] [3] | artifact generation on the roadmap | audio overview api |
| delete a notebook [2] [3] | on the roadmap | `notebooks.batchDelete` |

see also: [notebooklm alternatives](https://dusk.bot/alternatives/notebooklm)

## how do i create a notebook with curl?

**sign in at [notebook.google.com](https://notebook.google.com) once before you run curl.** use the same personal google account in your terminal. [4] [5]

you'll need the google cloud cli and a google cloud project. [4] run `gcloud auth list` to see which account you're using. `gcloud config get-value project` shows your current project id. [4]

replace `YOUR_PROJECT_ID` below with your project id. these commands turn on the api and request permission to work with notebooks. [4] the api takes oauth tokens only, not api keys. [9]

the login command overwrites any application default credentials already saved on your computer. [10] its token can reach your google cloud account as well as your notebooks, so keep it out of chats, screenshots and git.

```
export PROJECT_ID="YOUR_PROJECT_ID"
gcloud services enable notebook.googleapis.com --project="$PROJECT_ID"
gcloud auth application-default login --scopes="https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/notebook"
export ACCESS_TOKEN=$(gcloud auth application-default print-access-token)
export API_ROOT="https://notebook.googleapis.com/v1"
```

run google's first request in the same terminal. it creates a notebook called `Autonomous Agent Research`. [4]

```
NOTEBOOK=$(curl -s -X POST "${API_ROOT}/notebooks" -H "Authorization: Bearer ${ACCESS_TOKEN}" -H "x-goog-user-project: ${PROJECT_ID}" -H "Content-Type: application/json" -d '{"display_name": "Autonomous Agent Research"}')
```

a quiet terminal is normal here. the command saves the reply in `NOTEBOOK`. [4] run `echo "$NOTEBOOK"` to read it. keep the full value of `name` for your next request. [4]

the personal api can't delete a notebook yet. [2] remove your tests in the web app.

## why does the notebooklm api return 403 or 404?

**read the message beside the error number before changing your project.**

- **`404 NOT_FOUND` with `Account not found for user.`** google hasn't seen this account sign in to gemini notebook. [4] open the web app with that account, sign in and repeat the create request. [4]
- **`403 PERMISSION_DENIED` with `WORKSPACE_ACCOUNT_NOT_SUPPORTED`.** the personal preview rejects google workspace accounts. [4] for a business notebook, ask your administrator for a license and the `roles/discoveryengine.notebookLmUser` role. [3]
- **missing notebook permission.** the regular `gcloud auth print-access-token` command leaves out the notebook scope. [4] repeat the `application-default login` command above and generate a fresh token. keep the `x-goog-user-project` header on every request. [4]

business setup follows a different path. run `gcloud auth login` with your licensed account. [3] use your project number and data store location in google's business request url. [3]

## how do i add a source and tell when it's ready?

**wait for the source to reach `ACTIVE` before you use it.** google processes sources after it accepts the request. [4]

type `export NOTEBOOK_NAME=` and paste the notebook's `name` after the equals sign. keep the `notebooks/` prefix. [4] [5]

google's next example adds its gemini api guide as a web source. [4]

```
SOURCE=$(curl -s -X POST "${API_ROOT}/${NOTEBOOK_NAME}/sources" -H "Authorization: Bearer ${ACCESS_TOKEN}" -H "x-goog-user-project: ${PROJECT_ID}" -H "Content-Type: application/json" -d '{ "display_name": "Gemini API Guide", "web_content": {"url": "https://ai.google.dev/gemini-api/docs"} }')
```

run `echo "$SOURCE"` and find the source's `name`. set `SOURCE_NAME` to that full value using `export SOURCE_NAME=`. [4]

```
curl -s -X GET "${API_ROOT}/${SOURCE_NAME}" -H "Authorization: Bearer ${ACCESS_TOKEN}" -H "x-goog-user-project: ${PROJECT_ID}"
```

repeat the request every two seconds while `state` reads `PROCESSING`. [4] [5] stop at `ACTIVE` or `FAILED`. if processing fails, read the `error` field before sending the file again. [4]

## what does the notebooklm api cost?

**google charges nothing for the personal api during the public preview.** [11] it hasn't said what comes after. the business api needs an active license for the person making the request. [3] google lists that license at $9 a month, with a minimum of 15, after a 30-day trial. [13]

you can add 20 web or text sources a minute. other methods allow 60 requests a minute each. go over and you get a `429` error, so wait before you retry. [11]

for file uploads, count rest and mcp together. they share a limit of 20 uploads per minute per person. [5]

- **mcp:** `upload_source` takes files up to 4 mib. [5]
- **rest:** use `UploadSource` for larger files, up to 200 mib. [5]

each source can contain up to 500,000 words. [8] free accounts hold 100 notebooks, [11] with 50 sources in each. [12] compare [notebooklm plans](https://dusk.bot/guides/notebooklm-pricing) if you're running out of room.

to see your ai usage in the app, open **settings → usage** at the top right. [14]

## when should i use the gemini api or mcp instead?

**if you need one answer from a file, skip the notebook.** the gemini api offers gemini 3.5 flash-lite for jobs such as parsing documents. [7] give it the document and a narrow request.

```
find the submission deadline in this file. return the date, time and time zone. quote the sentence that gives the deadline. flag any missing detail.
```

if you want to build a reading list from your editor, connect [google's notebooklm mcp server](https://dusk.bot/guides/notebooklm-mcp) to claude code or cursor (now grok build). [5] [15] use the same personal account and cloud project as above. [5]

point the client at `https://notebook.googleapis.com/mcp` and use the notebook oauth scope. [5] send both `Authorization: Bearer $ACCESS_TOKEN` and `x-goog-user-project: $PROJECT_ID`. [5]

the distinction matters when you ask your editor to read a notebook. `get_notebook` returns metadata. `get_source` reports source details and processing status. neither tool answers questions about the contents. [5]

see also: [notebooklm vs gemini](https://dusk.bot/vs/notebooklm-vs-gemini)

## should i use notebooklm-py?

**the unofficial python library uses your google session cookies with its default web login.** [6] google can change the internal endpoints without notice and break your script. [6]

watch for look-alike packages before you install anything. match the package name `notebooklm-py` to the repository `teng-lin/notebooklm-py`. [6] it isn't affiliated with google. [6]

**use a separate google account.** anyone who copies those saved cookies may be able to act as you, so keep them private. its `--master-token` login stores a powerful full-account credential, in the maintainer's own words. [6]

teng-lin's library can ask questions about sources, generate audio overviews and download the results. [6] its maintainer recommends it for prototypes, research and personal projects. [6]

if your python script only needs to create notebooks and add sources, google's quickstart uses `requests` with an oauth token. [4] you can leave your browser cookies out of it.

## questions

### can i add a google drive link through the notebooklm api?

google still lists drive urls on the personal api roadmap. [2] if you have a local copy of the document, you can upload a pdf instead. [1]

### how long does the notebooklm access token last?

a token from `gcloud auth application-default print-access-token` lasts one hour. [5] run the command again when it expires and update the bearer token your client sends. [5]

### why can't my colleague open a business notebook i shared?

the recipient needs the cloud notebooklm user role in your google cloud project. [3] open the notebook, click **share** and look under **people with access**. confirm the email address and the reader or writer role. [3]

### why is a business notebook missing from my api results?

`notebooks.listRecentlyViewed` returns the last 500 notebooks you viewed by default. [3] if you know the notebook id, use `notebooks.get` to retrieve it directly. [3] you'll find the id after `/notebook/` in the notebook's browser address. [3]

## sources

1. [google's gemini notebook api overview](https://developers.google.com/notebook/docs), checked 29 december 2026
2. [google's gemini notebook api roadmap](https://developers.google.com/notebook/docs/roadmap), checked 29 december 2026
3. [google cloud on managing notebooks with the business api](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-notebooks), checked 29 december 2026
4. [google's gemini notebook api quickstart and curl requests](https://developers.google.com/notebook/docs/quickstart), checked 29 december 2026
5. [google's notebook mcp tools, authentication and upload limits](https://developers.google.com/notebook/docs/mcp), checked 29 december 2026
6. [teng-lin's notebooklm-py repository and authentication notes](https://github.com/teng-lin/notebooklm-py), checked 29 december 2026
7. [google's gemini api reference for gemini 3.5 flash-lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), checked 29 december 2026
8. [google help on supported notebook sources and import limits](https://support.google.com/gemininotebook/answer/16215270?hl=en), checked 29 december 2026
9. [google on notebook api authentication and scopes](https://developers.google.com/notebook/docs/authentication), checked 29 december 2026
10. [google cloud on the application default login command](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/login), checked 29 december 2026
11. [google on notebook api price, rate limits and quotas](https://developers.google.com/notebook/docs/rate-limits), checked 29 december 2026
12. [google's notebook plans and name change](https://notebook.google/plans), checked 29 december 2026
13. [google cloud on gemini notebook for enterprise](https://cloud.google.com/resources/notebooklm-enterprise), checked 29 december 2026
14. [google help on finding notebook usage and weekly limits](https://support.google.com/gemininotebook/answer/17670842?hl=en&co=GENIE.Platform%3DDesktop), checked 29 december 2026
15. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**how do i use notebooklm for studying?** turn wrong answers into flashcards.](https://dusk.bot/guides/notebooklm-for-studying)
- [**how much does gemini cost per month?** when to pay for more than plus.](https://dusk.bot/ai-plans/gemini)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**what are google gemini gems and where did mine go?** find your gems and switch to skills.](https://dusk.bot/guides/gemini-gems)
- [**how do i set up gemini scheduled actions?** your morning brief can be an hour old.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**how do i add a youtube video to notebooklm?** bring the captions into your notebook.](https://dusk.bot/guides/youtube-to-notebooklm)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
