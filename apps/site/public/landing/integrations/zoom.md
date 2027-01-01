---
title: "Can a Zoom bot check attendance without joining the call?"
description: "Find out who attended a recurring Zoom meeting without adding a bot to the call. See how to count repeat joins and what a live transcript costs."
url: https://dusk.bot/integrations/zoom
---

# does a zoom bot have to join my meeting?

dusk bot can show who attended a zoom call without joining it. on zoom pro ($16.99 per user, billed monthly) or higher, you can look back 15 months. [3] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/zoom#how-made)

for a recurring meeting, give the bot the date, time and time zone. for [live transcripts](https://dusk.bot/integrations/zoom#how-do-i-build-a-zoom-bot-that-transcribes-live) in your app, use recall.ai’s api to send a bot into the call. [5]

## what a bot can do in Zoom

**the meeting id alone gives you the latest attendance list.** each class in a recurring series has its own code, called an instance uuid. use that code to match the names, summary and recording to the same date. [3]

for a single list, [export it directly from zoom](https://dusk.bot/integrations/zoom#how-do-i-see-who-attended-a-zoom-meeting-without-a-bot). for a weekly report, connect the host’s zoom account in dusk bot, a desktop app for running ai bots. [1]

```
who attended my workshop last thursday at 10 am london time?
ask me for the meeting id if you need it.
show me the start time of the session you found.
if several sessions fit, ask me which one. if none fit, stop.
use that session’s uuid for attendance, the summary and the list of cloud recordings.
keep the results here. leave out download links.
```

the approval steps below assume you’ve set **Sending on your behalf** to **Ask every time**.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List past meeting instances | read | start with the numeric meeting id. match the local start time to an ended session’s uuid |
| Get past meeting participants | read | read every page of names and join times for that session |
| Get a meeting summary (Paid accounts only) | read | retrieve zoom’s summary if available. the series uuid won’t work here |
| Get meeting recordings | read | list the cloud recording files for the same session. the numeric id alone selects the latest one |
| List meetings | read | find the host’s upcoming workshops. instant meetings won’t appear |
| Get a meeting | read | confirm the time and settings for the next workshop |
| List meeting registrants | read | count approved signups for that date using its occurrence id. zoom returns up to 300 registrations per page |

composio, the connection service behind dusk bot's apps, lists **111 Zoom actions** (version 20261120_00, read 20 november 2026 [16]). dusk bot treats 60 as reads, 3 as sends and 48 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create zra conversation comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [calendly](https://dusk.bot/integrations/calendly), [meeting notes](https://dusk.bot/use-cases/meeting-notes)

## connect Zoom

1. open **Connected apps** in the sidebar.
2. pick Zoom and sign in on Zoom's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Zoom.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**sign in as the workshop host.** in dusk bot, select **Connect apps** and link your own free composio account. give the bot read-only access to zoom. [1]

try a date you recognise first. give the bot the series name, numeric meeting id and your time zone. compare the start time it found with your calendar.

on your own computer, dusk bot costs $0 for personal use. a work license costs $12 a month, separate from your zoom plan. [14]

## routines to copy

paste a message into the bot’s chat. the schedule card shows when it will run next. to try it now, open the routine in the bot’s side panel and choose **Run now**. [2]

### how many people signed up for each workshop?

```
every monday at 8 am, find this week’s scheduled workshops in my zoom series. for each date, use its occurrence id to count approved registrations across all pages. show the start time in my time zone and the count here. leave out join links and passcodes.
```

mondays at 08:00 · approved signups by date

### who came to thursday’s class?

```
every thursday at 5 pm, find today’s session of my zoom workshop. if it hasn’t ended or there’s no match, tell me and stop. if several sessions match, ask which one. use its instance uuid to read every page of participants. list names and join times here. flag possible repeat joins. never merge people on name alone.
```

thursdays at 17:00 · attendance for that class, with possible duplicates marked

### what did we promise to send?

```
every friday at 10 am, find this week’s completed zoom workshops. for each session, use its uuid to read the zoom summary and list cloud recording file types. quote each promise to send materials. if the summary doesn’t say who promised, ask me. flag missing summaries or recordings. keep the recap here without download links.
```

fridays at 10:00 · a list of promises and available recordings for each date

see also: [is zoom down right now?](https://dusk.bot/status/zoom)

## what it asks you first

**read-only access covers all three routines.** sending rules don’t cover moving or deleting meetings. if the bot can edit zoom, choose **Ask for approval** to review changes first. [7] you can also write “ask me before you change anything” in the routine.

a new bot starts on **Full access**. by default, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. choose **Ask every time** to review each send through a connected app. that setting doesn’t cover clicks on a website.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the top setting makes meeting changes wait for approval. the lower one makes each send through a connected app wait.

## what it cannot do

- **join a call or listen live through the zoom connection.** dusk bot reads the records zoom makes available.
- **show a solo test meeting by default.** to include it in attendance results, enable **Show one person meetings and webinars on Dashboard and Reports** in zoom. [3]
- **create a missing zoom summary.** the lookup needs a host on pro or higher with **Meeting Summary with AI Companion** enabled. end-to-end encrypted meetings don’t support summaries. [3]
- **find a local recording in zoom’s cloud.** an empty list can also mean zoom couldn’t find the host account. confirm the account and session before assuming the recording is lost.

## how do i see who attended a zoom meeting without a bot?

**open the participant report in zoom’s web portal.** sign in as the licensed host. [6]

1. click your profile picture and choose **My account**. open **Reports**, then **Meetings & Webinars**.
2. under **Usage reports**, open **Meeting and webinar history**. search by meeting id within a date range of up to one month.
3. find the right start time and click the number under **Participants**.
4. select **Show unique users** to combine repeat entries. choose **Export** for a csv file. [6]

if attendance is in dispute, look at the individual rows first. a guest whose only entries say **Yes** under **In waiting room** never got in. [6]

## how do i build a zoom bot that transcribes live?

**use recall.ai’s zoom meeting bot api to join the call as a participant.** [5] put the zoom link in `meeting_url` in the [Create Bot request](https://docs.recall.ai/docs/bot-real-time-transcription).

under `recording_config`, set `transcript.provider` and add a webhook or websocket to `realtime_endpoints`. subscribe to `transcript.data`. if you leave out the provider or the destination, your app won’t receive the transcript live. [8]

## does a zoom bot cost money while it waits to get in?

**yes. recall.ai counts waiting room time toward your bill.** by default, the bot leaves after 20 minutes if nobody admits it. [10] [15]

on pay as you go, the first 5 recording hours are free. after that, a standard bot costs $0.50 per active hour. built-in transcription starts at $0.15 per hour. [9] [10]

say the bot waits 10 minutes before a 20-minute workshop. at those rates, you pay for half an hour of bot time.

```
10 minutes waiting + 20 minutes in class = 30 active minutes
30 minutes of bot time at $0.50 an hour = $0.25
20 minutes of transcription at $0.15 an hour = $0.05
recording and transcription = $0.30
```

## which class did i promise the worksheet to?

**the 4 june class.** rosalie used the same meeting id a week later. the latest summary would have sent her looking for the answer key.

two zoom summaries

```
4 june, 10 am
“rosalie will send the worksheet.”

11 june, 10 am
“we’ll send the answer key.”
```

follow-up in dusk chat

```
4 june · worksheet
rosalie promised it. use the 4 june attendance list.

11 june · answer key
who agreed to send it?
```

an illustration with made-up names and numbers.

## questions

### why did a bot join my zoom meeting without an invite?

a calendar integration can send a bot to a scheduled meeting automatically. [5] as host or co-host on desktop, open **Participants**, click the three dots beside the bot and choose **Remove**. [11] for future calls, use the waiting room to review guests before you admit them. [12]

### can i get a zoom summary without a bot in the call?

yes. on an eligible plan, the host can open **Zoom AI** on desktop, select **Meeting summary** and click **Start Zoom AI**. it covers only the time it runs and skips breakout rooms. [13] zoom basic includes summaries for 3 hosted meetings a month. retrieving them through the api requires pro or higher. [4] [3]

### why does the attendance list have more rows than people?

zoom gives someone who leaves and rejoins a new entry with its own duration. [3] compare join and leave times before counting people. the registration list only tells you who signed up. someone can register and never attend.

### why does zoom show zero minutes for someone who attended?

zoom can return a duration of zero while it processes a large meeting. wait briefly and request the same session again before marking anyone absent. [3]

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [zoom meetings api, past sessions, participants and summaries](https://developers.zoom.us/docs/api/meetings/), checked 28 december 2026
4. [zoom workplace, basic and pro pricing](https://zoom.us/pricing), checked 28 december 2026
5. [recall.ai, zoom meeting bot api and calendar integration](https://www.recall.ai/product/meeting-bot-api/zoom), checked 28 december 2026
6. [zoom, meeting history and attendance reports](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0073594), checked 28 december 2026
7. [dusk bot docs, approval levels](https://dusk.bot/docs/computer)
8. [recall.ai, real-time transcription setup](https://docs.recall.ai/docs/bot-real-time-transcription), checked 28 december 2026
9. [recall.ai, recording and transcription prices](https://www.recall.ai/pricing), checked 28 december 2026
10. [recall.ai, how waiting time counts toward usage](https://docs.recall.ai/docs/calculating-usage), checked 28 december 2026
11. [zoom, removing a participant](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0065566), checked 28 december 2026
12. [zoom, blocking bots from meetings](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0088381), checked 28 december 2026
13. [zoom, starting meeting summary and what it covers](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0058013), checked 28 december 2026
14. [dusk bot, personal use and work licenses](https://dusk.bot/pricing)
15. [recall.ai, automatic waiting room timeout](https://docs.recall.ai/docs/automatic-leaving-behavior), checked 28 december 2026
16. [composio, Zoom toolkit (catalog version 20261120_00)](https://docs.composio.dev/toolkits/zoom), checked 20 november 2026

## read next

- [**how do i use claude as a google calendar bot?** find 90 minutes without moving a meeting.](https://dusk.bot/integrations/google-calendar)
- [**what is a meeting brief and how do i write one?** one meeting brief in six lines.](https://dusk.bot/routines/meeting-prep-brief)
- [**take the decisions out of a miro workshop frame** keep each decision tied to its sticky.](https://dusk.bot/integrations/miro)
- [**how do i use claude with outlook?** draft in outlook or search from claude.](https://dusk.bot/integrations/outlook)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
