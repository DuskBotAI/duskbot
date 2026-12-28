---
title: "Is ChatGPT Wrapped 2026 out? How to make your own"
description: "Find Your Year with ChatGPT, copy a prompt for your 2026 recap and count chats by month without uploading your private conversations."
url: https://dusk.bot/guides/chatgpt-wrapped
---

# how do i get chatgpt wrapped for 2026?

**as of 29 december 2026, the only official chatgpt wrapped we can confirm is the 2025 edition.** [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-wrapped#how-made)

look for **Your Year with ChatGPT** on your home screen or type that name in a new chat. for 2026, use memory for highlights and your data export for monthly chat counts. [5]

## who could get your year with chatgpt in 2025?

**openai launched the recap on 22 december 2025.** it showed themes from your conversations and stats about your year. [1] the rules below applied to that edition. openai hasn’t confirmed which rules would carry over to 2026. [2] [3]

| country or requirement | what qualified in 2025 |
| --- | --- |
| us, uk, canada, australia and new zealand [1] | free, plus and pro |
| india [1] | go, plus and pro |
| excluded plans [1] | business, enterprise and edu |
| memory settings [1] [3] | both Reference saved memories and Reference chat history had to be on |
| chat activity [1] [3] | openai required a minimum but gave no number. very light use meant basic chat stats only. |

## where do i look for the official chatgpt wrapped?

**start on the chatgpt home screen on the web, iphone or android.** [2]

1. look for **Your Year with ChatGPT**.
2. if you don’t see it, start a new chat and type `Your Year with ChatGPT`.
3. if chatgpt writes you a summary, that alone doesn’t mean the official recap has arrived. [2] [3]

on 15 december, gulf news reported that openai hadn’t announced a 2026 recap. on 24 december, ai toolbox reported that openai’s release notes through 23 december still listed only the 2025 edition. [3] [2]

openai hasn’t given a return date. [2] don’t upgrade a plan or switch on memory for the recap alone.

## what prompt can i use to make my own chatgpt wrapped?

**ask how your questions changed over the year.** chatgpt can draw on memories and relevant past chats. it doesn’t have a complete activity log to count from. any totals it gives from memory are guesses. [4] [2]

open **Settings** → **Personalization** → **Memory**. look for **Reference saved memories** and **Reference chat history**. the controls vary by plan, country, device and workspace. [4]

here’s our prompt to paste into a new chat.

```
write my chatgpt year in review for 2026. use only memories and past conversations you can tie to this year.

give my year a short title.

find a question i kept asking in different ways. show how i asked it early in the year and how i asked it later. paraphrase both.

pick a project i kept coming back to. what did i plan to do? what did i later say i’d finished? keep those separate.

give me a lighthearted award for a habit you can point to in my chats. explain why it fits.

finish with a question i left open that would be worth revisiting next year.

leave out private details, names and direct quotes. don’t invent counts, rankings or dates. if you have too little to go on, tell me what’s missing.
```

if **Sources** appears below the reply, open it. you may find the original conversation behind a claim. openai says it can leave some sources out. [4]

missing a project you spent months on? [look through your archived chats](https://dusk.bot/guides/chatgpt-archived-chats) and paste a short extract from the conversation you wanted included.

see also: [chatgpt water use](https://dusk.bot/guides/how-much-water-does-chatgpt-use)

## how do i download my chat history for the recap?

**request an export from the account where you had the conversations.** free, go, plus and pro accounts can request one in settings. edu access depends on your role, workspace settings and data residency. [5]

- **web:** open your profile → **Settings** → **Data controls** → **Export data** → **Export** → **Confirm export**. [5]
- **iphone:** open account settings → **Data controls** → **Export data** → **Confirm export**. [5]
- **android:** open your profile → **Settings** → **Data controls** → **Export Data**. select **Export Data** again to confirm. [5]

if your phone offers **Open ChatGPT on web**, follow it and sign in to the same account. business, enterprise and chatgpt for healthcare users need to contact their workspace owner. [5]

allow up to 7 days for the email or text. select **Download data export** within 24 hours of receiving it. stay signed in to the account that requested it. [5]

if the link expires or the zip won’t open, see [how to get another chatgpt export](https://dusk.bot/guides/export-chatgpt).

## how do i count exactly how many chats i started each month?

**count each conversation once, in the month it started.** a chat you opened in january and continued all spring goes under january. this counts new conversations, regardless of how many messages you sent in each.

extract the zip. openai includes your conversations as json files, other account data and a viewer called `index.html`. [5]

look for `conversations.json`. larger exports can have numbered parts such as `conversations-000.json` and `conversations-001.json`. [6] keep all the parts from the same export together.

our python script expects a list of chats in each file, with `create_time` in unix seconds. openai doesn’t promise a particular field name or time format in its export guide. [5]

save this as `recap.py` beside the conversation files on a computer with python 3.

```
import json
from datetime import datetime
from pathlib import Path

folder = Path(__file__).parent
parts = sorted(folder.glob('conversations-[0-9]*.json'))
files = parts or [folder / 'conversations.json']
counts = [0] * 12
skipped = 0

for path in files:
    with path.open(encoding='utf-8') as f:
        chats = json.load(f)
    if not isinstance(chats, list):
        raise SystemExit('expected a list of chats')
    for chat in chats:
        t = chat.get('create_time')
        if type(t) not in (int, float):
            skipped += 1
            continue
        start = datetime.fromtimestamp(t)
        if start.year == 2026:
            counts[start.month - 1] += 1

for month, count in enumerate(counts, 1):
    print(f'2026-{month:02d}', count)
print('total', sum(counts))
print('skipped, no start time', skipped)
```

open a terminal in that folder and run `python3 recap.py` or `py recap.py` on windows.

you’ll get a line for each month, including quiet months, and a total. the script uses your computer’s time zone and sends nothing anywhere.

the count covers the chats in the files. an export made before year-end can’t include the rest of december. deleted chats can’t be recovered through an export. [5]

## should i upload my chatgpt export to a wrapped website?

**keep the whole zip on your computer.** treat it as a copy of every chat in your saved history. it also holds other account data. [5] [2]

some sites ask you to select the entire zip. kapwing says its unofficial wrapped tool reads conversations in your browser and sends only anonymous totals. that’s kapwing’s description of its own tool. [6]

you can read the export yourself. open `index.html`, select **Choose folder** and choose the extracted folder. openai says the viewer works locally without uploading your files. [5]

for something to share, paste only the monthly counts into the chat where you made your recap. try our follow-up prompt.

```
turn my recap into a short caption i can share. use the monthly counts below to name the month i started the most chats. mention any ties. include my award and leave out names, chat titles and private details.

[paste monthly counts here]
```

read the caption before posting. even a topic with all the names removed can give away a job search.

see also: [chatgpt prompts](https://dusk.bot/guides/chatgpt-prompts)

## questions

### can i make a chatgpt year in review with memory off?

yes. turning off **Memory** leaves your past chats in your history. [4] pick the conversations you want to include and paste short extracts into a new chat. ask for a recap based only on those extracts. you can also count chats from your export.

### do temporary chats count towards chatgpt wrapped?

the 2025 recap left temporary chats out. [3] temporary chats don’t create or update memories. if you save one, it becomes a regular chat and follows your account’s memory settings. [4]

### why does my recap mention something from a deleted chat?

[deleting a chat](https://dusk.bot/guides/delete-chatgpt-history) can leave a separate saved memory behind. open **Settings** → **Personalization** → **Memory** and review the saved information. openai says removing a detail completely can also mean removing it from other chats, files and connected sources. [4]

### what if my export is missing conversations?

confirm you exported the right account and workspace. search for the missing chats in the export viewer. if a personal export from settings is incomplete, wait for it to finish and request a copy through openai’s privacy portal. contact support if that copy is incomplete too. [5]

## sources

1. [openai release notes on your year with chatgpt, 22 december 2025](https://help.openai.com/en/articles/6825453-chatgpt-release-notes), checked 29 december 2026
2. [ai toolbox on the 2026 recap status, updated 24 december 2026](https://www.ai-toolbox.co/ai-toolbox-chatgpt-features/chatgpt-wrapped-2026), checked 29 december 2026
3. [gulf news on the missing 2026 recap and last year’s requirements](https://gulfnews.com/technology/chatgpt-wrapped-2026-what-happened-to-your-year-end-recap-1.500784088), checked 29 december 2026
4. [openai help on memory, past chats and sources](https://help.openai.com/en/articles/8590148-memory-in-chatgpt), checked 29 december 2026
5. [openai help on exporting chatgpt history and viewing your data](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data), checked 29 december 2026
6. [kapwing on numbered conversation files and its unofficial wrapped tool](https://www.kapwing.com/chatgpt-wrapped), checked 29 december 2026

## read next

- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**how do i use chatgpt translate?** tell it who will read the translation.](https://dusk.bot/guides/chatgpt-translate)
- [**what should you never tell chatgpt?** paste the problem. keep the password.](https://dusk.bot/guides/things-to-never-tell-chatgpt)
- [**deepseek vs chatgpt: which should you use?** where your chats go and what one job costs.](https://dusk.bot/vs/deepseek-vs-chatgpt)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**can chatgpt analyze videos?** a timestamp doesn’t mean it heard the audio.](https://dusk.bot/guides/can-chatgpt-analyze-videos)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
