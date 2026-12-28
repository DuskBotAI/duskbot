---
title: "ChatGPT export guide for your history or one chat"
description: "Download your ChatGPT history, open the ZIP without code, save one chat as a PDF or Word file, or turn each conversation into a Markdown file."
url: https://dusk.bot/guides/export-chatgpt
---

# how do i export my chatgpt history or save one chat?

for a zip of your chatgpt history, open your profile menu on the web, choose **Settings** → **Data controls**, then under **Export data**, select **Export** → **Confirm export**. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/export-chatgpt#how-made)

to save one chat as a pdf, open it in desktop chrome or edge, choose **Print** and set the destination to **Save as PDF**. [8] [9]

## which chatgpt export should i use?

**keep the zip for yourself. send a single file when someone asks for a copy.** the full download can contain sensitive account details. [1]

| what you need | how to get it | what to watch for |
| --- | --- | --- |
| your chat history [1] | request a data export | allow up to 7 days. the settings download link lasts 24 hours |
| one chat as a pdf [8] | print from your browser | look through the print preview before saving |
| text you can edit [2] [3] | copy the messages or ask for a word file | compare a generated document with the original |
| a copy someone can open [4] | create a shared link | anyone with a personal account’s link can read the shared content |
| old chats in another account [5] | upload the conversation json | the old chats won’t reappear in your sidebar |

## how do i download my chatgpt history?

**sign in to the account that holds the chats.** you can request an export on free, go, plus and pro. [1] keep access to your account email or phone in case openai asks you to verify ownership. [1]

- web. open your profile → **Settings** → **Data controls**. under **Export data**, select **Export** → **Confirm export**. [1]
- iphone. open your account settings → **Data controls** → **Export data** → **Confirm export**. [1]
- android. open your profile → **Settings** → **Data controls** → **Export Data**. select **Export Data** again to confirm. [1]

if the app offers **Open ChatGPT on web**, follow the web steps with the same account. [1]

allow up to 7 days for an email or text. select **Download data export** within 24 hours of receiving it, signed in to the account that requested it. [1]

business, enterprise and chatgpt for healthcare workspaces don’t offer self-service exports. ask the workspace owner. [1] on edu, access depends on your role, workspace settings and data residency. [1]

## how do i save one chat as a pdf, text or word file?

**if every word matters, print the conversation or copy the messages yourself.**

**pdf.** look for your first question and the last reply in the preview before you save.

- chrome on a computer. choose **Print** and set the destination to **Save as PDF**. [8] [9]
- edge. choose **Settings and more** → **Print**, then select **Save as PDF**. [11] [9]
- safari on a mac. choose **File** → **Print** → **PDF** → **Save as PDF**. [10]

**plain text.** select the messages you want, copy them into a text editor and save a `.txt` file. for a draft in a writing block, use **Copy** or **Download** if it appears. [2]

**word.** ask chatgpt for a file and name word (.docx) as the format. openai’s file guide doesn’t say which plans can create one. [3] if you see separate **Chat** and **Work** tabs, choose **Work** first. [3]

```
create a downloadable word document (.docx) of this conversation up to this request. label my messages and your replies. keep the original wording, links and code. leave out this request. if you can’t see the whole conversation, tell me where your copy starts.
```

compare the file with the original before sending it. for a short chat, copying the text into word may be quicker.

skip browser extensions that ask to read all your chats. you’d be giving another company’s code access to conversations you can save yourself.

see also: [chatgpt canvas](https://dusk.bot/guides/chatgpt-canvas)

## what’s in the zip and how do i read conversations.json?

**unzip the download and open `index.html` in your browser.** you can read your conversations without opening the json yourself. [1]

1. select **Choose folder** and pick the folder you extracted. [1]
2. open **ChatGPT** and search for a phrase from a conversation you want to keep. [1]
3. open **Files** to see file explanations and previews. the viewer reads the files locally without uploading or changing them. [1]

older exports may have `chat.html` instead. open it directly to read the chats. [1]

the zip contains conversation data in `conversations.json` or numbered json files for larger exports. [5] other account data may come in csv or other formats. [1]

personal exports include shared conversation details in `shared_conversations.json`. [4] they currently leave out [scheduled tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks), shared task links and saved snapshots of shared task links. [4]

if files are missing from a personal settings export, openai suggests requesting a copy through the privacy portal. [1] find the files you care about before you [delete your chat history](https://dusk.bot/guides/delete-chatgpt-history). an export can’t recover a chat you already deleted. [1]

see also: [chatgpt wrapped](https://dusk.bot/guides/chatgpt-wrapped)

## why hasn’t my chatgpt export arrived?

**give the request up to 7 days and let it finish before submitting another.** [1]

- **no email.** look in spam and promotions. if your account uses only a phone number, look for a text. [1]
- **still waiting after 7 days.** see whether the request is processing. if it is, contact openai support. if a personal settings request has finished without a download, try the privacy portal. [1]
- **link won’t open.** sign in to the original account on a computer and open the link there. request another export if it expired. [1]
- **zip won’t open or chats are missing.** make sure the download finished and you chose the right workspace. for a personal settings export, try the privacy portal next. [1]

to use openai’s privacy portal, select **Make a Privacy Request** → **I have a consumer ChatGPT account** → **Download my data**. [1] follow the expiry time in the portal notification. the 24-hour rule applies to exports from settings. [1]

if the portal export or an eligible edu export still has gaps, tell support which chats are missing and their approximate dates. [1]

## who can open a shared chatgpt conversation?

**anyone with a personal account’s link can open the shared copy, including someone who gets it secondhand.** [4]

open the chat → **Share**. read the preview, including any images and uploaded files. choose **Create link** or **Copy link**, whichever appears. [4]

later messages stay out of that personal copy until you choose **Share** → **Update link**. [4]

business, enterprise, edu and healthcare links only work for eligible members of the same workspace. those links can include later messages automatically. [4]

to stop access, open **Settings** → **Data controls** → **Shared links** → **Manage** → **Delete shared link**. anyone who already saved a copy keeps it. [4]

## can i move my chats to another chatgpt account or another ai?

**another personal chatgpt account can use your export as a reference. it won’t rebuild your old sidebar.** [5]

unzip the export, sign in to the account you’re keeping and start a new chat. upload `conversations.json` there. [5] if it’s too large, upload the numbered files separately or select only the conversations you need. [5]

this leaves your subscription, memories, custom instructions, gpts and workspace access behind. [5] review any paid plans before you [cancel the old subscription](https://dusk.bot/guides/cancel-chatgpt-subscription).

moving to [another ai](https://dusk.bot/alternatives/chatgpt)? start with the conversation you’re working on. ask for a short handover, review it and remove anything private before pasting it into the new service.

```
write a handover for someone continuing this work. include the goal, decisions we made, constraints, unfinished work and the next step. separate my instructions from your suggestions. leave out personal details and credentials.
```

see also: [delete your chatgpt account](https://dusk.bot/guides/delete-chatgpt-account)

## how do i turn each chatgpt conversation into a markdown file?

**our python script writes a separate `.md` file for each conversation on your own computer.** it uses the standard library and sends nothing anywhere.

save it as `chats.py` beside the extracted conversation json files. open a terminal in that folder and run `python3 -I chats.py` with python 3 installed.

openai doesn’t say what it calls the numbered files. [5] the script assumes their names match `conversations*.json` and skips subfolders. if yours have different names, change the pattern in `root.glob()` to match them.

```
import json
from pathlib import Path
from tempfile import mkdtemp
from textwrap import indent

def obj(value):
    return value if isinstance(value, dict) else {}

def turns(chat):
    nodes = chat['mapping']
    key = chat.get('current_node')
    path, seen = [], set()
    while isinstance(key, str) and key in nodes and key not in seen:
        seen.add(key)
        node = obj(nodes[key])
        path.append(node)
        key = node.get('parent', False)
    if path and key is None:
        return reversed(path)
    return nodes.values()

root = Path(__file__).resolve().parent
files = [p for p in sorted(root.glob('conversations*.json'))
         if p.is_file() and not p.is_symlink()]
if not files:
    raise SystemExit('no conversation json files found')
out = Path(mkdtemp(prefix='markdown-', dir=str(root)))
count = 0
for src in files:
    try:
        chats = json.loads(src.read_text(encoding='utf-8-sig'))
    except (OSError, ValueError) as error:
        print('skipping', src.name, error)
        continue
    if not isinstance(chats, list):
        print('unexpected format in', src.name)
        continue
    for chat in chats:
        if not isinstance(obj(chat).get('mapping'), dict):
            continue
        count += 1
        title = str(chat.get('title') or 'untitled')
        created = str(chat.get('create_time') or '')
        body = [f'# chat {count}', indent(title + '\n' + created, '    ')]
        for node in turns(chat):
            msg = obj(obj(node).get('message'))
            role = obj(msg.get('author')).get('role')
            parts = obj(msg.get('content')).get('parts')
            if role not in ('user', 'assistant') or not isinstance(parts, list):
                continue
            text = '\n'.join(p for p in parts if isinstance(p, str))
            if text.strip():
                body.extend(['## ' + role, indent(text, '    ')])
        with (out / f'{count:05}.md').open('x', encoding='utf-8', errors='replace') as f:
            f.write('\n\n'.join(body) + '\n')
print(count, 'files written to', out)
```

each run creates a fresh folder. numbered filenames keep chats with identical titles separate.

the script keeps the original timestamp as a number. it puts each message in a code block, so markdown formatting stays visible as plain text.

the script saves text from your messages and the assistant’s replies. it skips attachments and non-text parts. it follows the selected conversation branch when it can. otherwise it uses file order, which can mix alternate replies. keep the original zip.

## questions

### can i export chatgpt data without signing in?

you can request your data through openai’s privacy portal if you can’t sign in. you may need access to the account’s email or phone. if neither works, ask openai support for an ownership review. [1]

### does a chatgpt export include archived and temporary chats?

[archived chats](https://dusk.bot/guides/chatgpt-archived-chats) stay saved until you delete them or a workspace retention rule removes them. temporary chats stay out of history unless you save them. [6] openai’s export guide doesn’t list either category separately. search the downloaded copy for the conversations you need. [1]

### can i download a file chatgpt made without exporting my history?

yes. on free and go, open **Library**, select the file and choose **Download**. [7] on eligible plus and pro accounts, look in **Space** → **All** → **Your items** on the web. [7] in a business, enterprise, edu or healthcare workspace, open **Space** if you see it, or **Library** if you don’t. [7]

### should i export before moving to a company or school workspace?

yes, if the move will remove your personal workspace. download and open the zip first. you could lose access to an earlier download link after the move. [1] copying your history to chatgpt business doesn’t require an export. [1]

## sources

1. [openai help on exporting your chatgpt history and data](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data), checked 29 december 2026
2. [openai help on copying and downloading writing blocks](https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt), checked 29 december 2026
3. [openai help on creating documents and other files in chatgpt](https://help.openai.com/en/articles/20001278-creating-and-editing-documents-spreadsheets-and-presentations-with-chatgpt), checked 29 december 2026
4. [openai help on shared conversations, link access and export exclusions](https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt), checked 29 december 2026
5. [openai help on transferring exported conversations between chatgpt accounts](https://help.openai.com/en/articles/9106926-transfer-exported-conversations-between-chatgpt-accounts), checked 29 december 2026
6. [openai help on chat and file retention](https://help.openai.com/en/articles/8983778-chat-and-file-retention-in-chatgpt), checked 29 december 2026
7. [openai help on finding and downloading saved files](https://help.openai.com/en/articles/20001052-using-library-to-manage-files-in-chatgpt), checked 29 december 2026
8. [google help on printing and saving a pdf in chrome](https://support.google.com/chrome/answer/1069693?hl=en), checked 29 december 2026
9. [western washington university on saving a webpage as a pdf in chrome and edge](https://gradschool.wwu.edu/uploading-unofficial-transcripts), checked 29 december 2026
10. [apple support on saving a pdf from the mac print dialog](https://support.apple.com/guide/mac-help/save-a-document-as-a-pdf-mchlp1531/mac), checked 29 december 2026
11. [microsoft support on printing web pages in edge](https://support.microsoft.com/en-us/edge/print-in-microsoft-edge), checked 29 december 2026

## read next

- [**deepseek vs chatgpt: which should you use?** where your chats go and what one job costs.](https://dusk.bot/vs/deepseek-vs-chatgpt)
- [**does chatgpt have a family plan?** one plus subscription covers one person.](https://dusk.bot/guides/chatgpt-family-plan)
- [**how do i use chatgpt translate?** tell it who will read the translation.](https://dusk.bot/guides/chatgpt-translate)
- [**does chatgpt have a watermark?** a watermark can’t tell you who wrote it.](https://dusk.bot/guides/chatgpt-watermark)
- [**can i use chatgpt without logging in?** copy your answer before starting another chat.](https://dusk.bot/guides/chatgpt-without-login)
- [**does copilot use chatgpt?** a shared model doesn't share your chats.](https://dusk.bot/guides/does-copilot-use-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
