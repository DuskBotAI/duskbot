---
title: "Mailchimp campaign reports explained with a worked example"
description: "Find and share a Mailchimp campaign report. See how bounces affect open and click rates, compare revenue by email and get a daily summary in chat."
url: https://dusk.bot/routines/mailchimp-campaign-report
---

# how do i read a mailchimp campaign report?

in mailchimp, open **campaigns**, choose your audience and click **view report** beside the sent email. [4] start with **successful deliveries**.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/routines/mailchimp-campaign-report#how-made)

that’s the number mailchimp uses for both [open and click rates](https://dusk.bot/routines/mailchimp-campaign-report#what-do-opens-clicks-and-bounces-mean). in this example, 3 of 240 emails bounced. of the 237 delivered, 88 registered an open (37.1%) and 19 registered a click (8.0%). [4]

## the message

paste this into a chat with your bot

```
every day at 9 am, find campaigns sent to the mailchimp audience "winter glaze list" two calendar days ago. use midnight to midnight in my time zone. read every page of the list. include only campaigns with status "sent".

read each report and give me five lines in this chat. label each figure.
- campaign title and audience
- send time and time you read the report
- emails sent, hard bounces and soft bounces
- unique opens and open rate
- recipients who clicked (clicks.unique_subscriber_clicks) and click rate

write "unavailable" for a missing figure. use 0 only when the report gives 0. flag an incomplete list or a report you can’t read. stay quiet if the complete list has no matches. never change the audience, resend a campaign or look up individual subscribers.
```

**when**

9 am daily in your time zone. a tuesday afternoon send appears in thursday morning’s summary.

**needs**

in dusk bot, use **connect apps** to [connect mailchimp](https://dusk.bot/integrations/mailchimp) through your own composio account. [2] give the bot read access to the campaign list and reports. [3] replace “winter glaze list” with your audience name.

see also: [todoist](https://dusk.bot/integrations/todoist), [mailchimp outages, day by day](https://dusk.bot/status/mailchimp)

## what comes back

an example, not a real run

```
marta’s kiln notes · winter glaze list
sent tuesday 2 pm · report read thursday 9 am
emails sent 240 · hard bounces 2 · soft bounces 1
unique opens 88 · open rate 37.1%
recipients who clicked 19 · click rate 8.0%
```

## make it yours

- **choose one audience.** keep your wholesale offers separate from your public newsletter.
- **give weekend readers time.** change “two calendar days ago” to “seven calendar days ago” if they tend to catch up on sunday.
- **compare sends at the same age.** the example gives tuesday’s email 43 hours to collect clicks. keep both timestamps when you copy the figures into a weekly report.

## when it goes wrong

- **every figure is zero.** confirm the campaign went out. the report action can return zeros for a draft. [3]
- **opens or clicks are missing.** look at the email’s tracking settings. mailchimp can only report the activity you chose to track. [4]
- **opens or clicks look unusually high.** apple's mail privacy protection can register an open for an email nobody read. security software can follow links before a reader does. look under **analytics** for the bot filtering setting. it applies to the whole account. [11] in the daily message, you can ask for `opens.proxy_excluded_unique_opens` instead of unique opens. [12]

## what do opens, clicks and bounces mean?

**a bounce means the email didn’t get through.** in mailchimp’s overview, **opened** and **clicked** each count a recipient once. total opens and total clicks include repeats. [4]

| mailchimp figure | how to read the example |
| --- | --- |
| hard bounces | 2 deliveries failed for a permanent reason. [5] |
| soft bounces | 1 delivery failed. the cause is usually temporary, like a full inbox. [5] |
| opened | mailchimp recorded at least one open for 88 recipients. |
| clicked | 19 recipients clicked at least one tracked link. [4] |

**why are there two percentages for the same 19 recipients?** mailchimp’s **click rate** uses all 237 deliveries. **clicks per unique opens** uses only the 88 recipients with a recorded open. [4]

```
successful deliveries   240 - 2 - 1 = 237
open rate               88 ÷ 237 ≈ 37.1%
click rate              19 ÷ 237 ≈ 8.0%
clicks per unique opens 19 ÷ 88 ≈ 21.6%
```

## how do i share a mailchimp campaign report?

**open the report’s actions menu and choose share report with your team.** copying the address from your browser won’t give someone access. [6]

- for a teammate who already has access to the account, choose **share with active account users**. select their name and click **done**.
- for a new user, choose **invite new user to share**, then **next**. enter their email, choose an access level and click **invite**. they have 7 days to accept. [6]

if a client only needs the figures, choose **actions**, then **export csv**. the spreadsheet leaves out which subscribers opened or clicked. [7]

see also: [ai marketing agents](https://dusk.bot/guides/ai-marketing-agent)

## which mailchimp campaign drove the most revenue this month?

**compare email attributed revenue by campaign.** a click alone doesn’t tell you whether someone bought anything. this custom report needs a connected store and mailchimp standard or higher. [8] [9]

1. open **analytics**, then **custom reports**. click **create new report**.
2. select **email attributed revenue** and group by **campaign**. filter by audience to narrow the results to one list. [9]
3. set **date range** from the first of the month through today. click **apply**. mailchimp uses your account’s time zone. [8]
4. find the largest amount in the table. to compare campaigns of different sizes, add **email attributed revenue per recipient**. [9]

## which audience segment responded best?

**if the goal was to bring readers to your site, compare click rates by segment.** in mailchimp standard or premium, open **campaign performance** under **custom reports** to compare segments side by side. [10]

a larger segment can produce more clicks even when a smaller share of its recipients clicked. use the same email for both groups.

## where do i find my daily report in dusk bot?

**the summary appears in the bot’s chat.** for a single newsletter, opening the report in mailchimp is quicker. for regular sends, paste [the daily message](https://dusk.bot/routines/mailchimp-campaign-report#the-message) into dusk bot, a desktop app for running ai bots. the reply shows the schedule and next runs. [1]

if the summary doesn’t arrive, look at recent runs in the bot’s side panel. a local routine needs your computer awake and dusk bot open. if you return less than 12 hours late, the routine runs once. dusk bot skips older runs. [1]

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the routines panel beside a chat in dusk bot. this demo shows inbox routines.

## questions

### how do i see which links people clicked in mailchimp?

**open click performance in the email report.** mailchimp lists unique and total clicks for each tracked link. someone who clicks two links appears in both rows. for a count of recipients, use **clicked** in the overview or `clicks.unique_subscriber_clicks` in the report data. [4] [12]

### are the figures final after two days?

**no. the report shows activity up to the time you read it.** subscribers can still open the email or click later. ask for the same campaign report again if you need an updated count.

### does dusk bot need permission to send campaigns?

**no. set mailchimp to read only for this bot.** the routine reads the campaign list and each matching report. sending a campaign is a separate action. [2] [3]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [composio: mailchimp actions](https://docs.composio.dev/toolkits/mailchimp), checked 20 november 2026
4. [mailchimp: about email reports](https://mailchimp.com/help/about-email-campaign-reports/), checked 28 december 2026
5. [mailchimp: soft vs. hard bounces](https://mailchimp.com/help/soft-vs-hard-bounces/), checked 28 december 2026
6. [mailchimp: share a campaign report](https://mailchimp.com/help/share-a-campaign-report/), checked 28 december 2026
7. [mailchimp: download a campaign report](https://mailchimp.com/help/download-a-campaign-report/), checked 28 december 2026
8. [mailchimp: create a custom report](https://mailchimp.com/help/create-custom-reports/), checked 28 december 2026
9. [mailchimp: all the custom report metrics](https://mailchimp.com/help/custom-report-metrics/), checked 28 december 2026
10. [mailchimp: campaign performance by segment, 11 june 2026](https://mailchimp.com/whats-new/), checked 28 december 2026
11. [mailchimp: bot activity and bot filtering](https://mailchimp.com/help/about-bot-activity/), checked 28 december 2026
12. [mailchimp marketing api: get campaign report](https://mailchimp.com/developer/marketing/api/reports/get), checked 28 december 2026

## read next

- [**a weekly newsletter draft from the sources you choose** your sources, a draft, your final say.](https://dusk.bot/use-cases/newsletter)
- [**which ai project manager should you use?** the seat price is only part of the bill.](https://dusk.bot/guides/ai-project-manager)
- [**draft the weekly report from the work log in google docs** let dated notes carry the weekly report.](https://dusk.bot/routines/google-docs-weekly-report-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
