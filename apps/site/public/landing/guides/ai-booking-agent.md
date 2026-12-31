---
title: "AI booking agents for appointments, tables and trips"
description: "Compare phone, chat and web booking costs for a small business. See how to prevent double bookings and who approves a dinner or travel reservation."
url: https://dusk.bot/guides/ai-booking-agent
---

# which ai booking agent do i need?

for customer appointments, retell can take calls and website chats and book the time in cal.com. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-booking-agent#how-made)

for your own plans, chatgpt can reserve a table and gemini can book flights and hotels for adults in the us. [3] [4] wait for a booking confirmation before you count on having the slot.

## which tools can take bookings for my business?

we chose these options from the makers' prices, limits, licence terms and booking features as of 29 december 2026. nobody here ran them side by side.

| how customers book | us price | calendar | if the time is busy | how a person steps in |
| --- | --- | --- | --- | --- |
| goodcall starter by phone [5] [6] | $79 a month for 100 customers [5] | google calendar | looks for openings before offering times | transfer to your chosen contact |
| retell by phone [1] [7] | $0.07 to $0.44 per minute [15] | cal.com in this setup | a conflict returns an error. fetch fresh times | warm transfer to your front desk |
| retell website chat [1] [2] [8] | $0.0075 per reply with gpt 5.4 mini before extras [15] | the same cal.com link | ask again if the chosen slot disappears | connect your helpdesk through a webhook |
| cal.com booking link [9] [10] | $0 for individuals [19] | google, outlook or apple | hides busy times on selected calendars | approve requests from your inbox |
| square appointments booking site [11] [12] [13] | $0 a month per location on square free, plus payment fees [11] | square staff calendars | mark personal events as block time | accept or decline requests in square |

## do i need an ai receptionist or a booking link?

**start with a link if customers can pick the right service themselves.**

a salon can put a booking button on its website through square. if you need to approve requests, open **calendar & booking**. under **reservation guarantee**, choose the option to accept or decline every request. [11] [13]

choose a phone agent when the caller needs help deciding what to book. a plumber might need to distinguish an estimate from a repair before offering a time.

goodcall provides local us numbers and counts repeat calls from the same number once per month. [5] starter charges $0.79 per extra customer. [33] ask goodcall which terms cover your business. its terms describe business customers and also contain a personal-use clause. [14]

retell charges for time on hold, too. [15] a standard number adds $2 a month. [34] the [retell phone setup guide](https://dusk.bot/guides/retell-ai-voice-agent) breaks down a call bill.

see also: [browser agent](https://dusk.bot/glossary/browser-agent)

## can an ai book me a restaurant table?

**yes. chatgpt can show live times and let you finish a reservation in chat or through the restaurant's booking provider.** [3]

on eligible personal plans, look for **reserve**. coverage includes opentable worldwide, plus resy in the us and yelp in the us and canada. [3] individual restaurants decide what's available.

if an opentable or yelp reservation needs a card, chatgpt sends you to opentable. keep the provider's confirmation email. you'll need it to change or cancel the booking. [3]

gemini's opentable connection also books tables. you must be 18 or older in the uk or us. [16] use english, a personal google account and **keep activity**. gemini can cancel the reservation, but it sends you to opentable for changes and can't process payments through this connection. [16]

## can an ai travel booking agent pay for my trip?

**yes. gemini purchase tasks can pay for flights and hotel rooms, with your approval by default.** [4]

you must be 18 or older in the us. [4] use english, a personal google account, history and a payment method in google wallet. the maximum budget per purchase task is $1,000. [4]

**keep purchase confirmation on.** otherwise gemini can spend the agreed amount when it finds a match without asking again. review the dates, baggage and cancellation terms before choosing **pay with g pay**. [4]

## how do i stop two people booking the same time?

**give the phone agent, website and front desk the same appointment book.** make each route read its latest openings before it offers a time.

1. in cal.com, open **settings**, **my account**, **calendars**. turn on **check for conflicts** for every calendar that can make you busy. under **add events to**, choose the calendar your staff use. [9]
2. open the booking link's **limits & buffers** tab. set **after event** to the time you need for cleanup or travel. set **minimum notice** to the preparation time you need before a new job. [17]
3. if staff approve requests, enable **requires confirmation** and **unconfirmed bookings still block calendar slots**. otherwise another customer could pick a time you're still deciding about. [10]
4. in retell, give **check availability** and **book appointment** the same cal.com link id and time zone. a `409` means the time is no longer available. offer a fresh choice. [1]

a buffer won't catch a school run missing from every connected calendar. put it on a calendar that blocks bookings. see [google calendar access](https://dusk.bot/integrations/google-calendar) if the assistant can't see your busy times.

## when can the agent say the appointment is confirmed?

**wait until the booking system accepts the appointment and returns a reference.** a customer's yes gives you permission to book. the calendar still has to accept it. [1]

1. **find a slot.** ask which service, location and staff member the customer wants. look up the full duration.
2. **hold it if possible.** cal.com's separate reservation api holds a slot for 5 minutes by default. [18] if your agent only looks up times, tell the customer the slot is still open to others. [18]
3. **get a yes by message.** include the service, full date, local time, time zone and any deposit. if the hold expires, look again.
4. **write the booking once.** save its reference. if staff approval is pending, say so. cal.com adds the event to the calendar once the host accepts. [1] [10]
5. **send the receipt and reminder.** let the scheduler handle them. cal.com lists email and sms notifications on its individual plan. [19]

before going live, use your own email and a spare calendar. pick a time on the website while the phone agent is offering it. let the website finish first. the caller should hear another opening. retell's live booking tools can create real appointments and send notices. [1]

## what instructions should i give my booking agent?

**tell it exactly what counts as a booking and when to get a person.** adapt this for a salon or a trades business.

```
ask what service the customer needs and where.
ask for their preferred day, time zone and staff member.
get their name and a way to send confirmation.
use the service's full duration and the staff calendar.
offer only times the booking system returns.
never promise a hold unless the system has made one.
repeat the date, local time, service and any deposit.
wait for a clear yes before booking.
if the slot has gone, offer fresh times.
if the result is unclear, look up the booking before retrying.
say confirmed only after the system accepts it.
give the customer the booking reference.
never promise a price or refund outside our written policy.
never collect card details in chat.
if asked for a person, transfer or take a callback request.
```

for a repair visit, add the service address to the required questions. retell's dynamic cal.com booking tool can fill required custom questions with default answers. choose the fixed event type when you need the customer's actual answer. [1]

see also: [ai voice agents for business](https://dusk.bot/guides/ai-voice-agent-for-business)

## can a clinic use an ai booking assistant?

**ask your privacy officer and each vendor about a business associate agreement before sending patient details.**

the us department of health and human services says a hipaa-covered clinic needs that agreement with a cloud provider handling electronic protected health information on its behalf. encryption alone doesn't remove the requirement. [20]

goodcall offers the agreement on scale at $299 a month or enterprise. [5] on cal.com teams, the agreement adds $300 a month. [35]

retell offers an agreement, but its terms say the service isn't designed for medical or emergency settings. [21] [22] ask whether your exact scheduling use qualifies. keep clinical questions and urgent calls with trained staff.

## who keeps the booking details?

**the conversation and the appointment can end up with different companies.** ask who keeps the recording as well as who holds the calendar entry.

- **goodcall** saves recordings and transcripts for review in its dashboard. it describes us storage and says it excludes calls and connected calendar data from model training. [23]
- **retell** normally stores data in the us. it excludes personal information from training but may improve models with combined, de-identified data. [24]
- **cal.com** hosts its main service in the us. its terms exclude customer data from training generally available models. [25] [26]
- **chatgpt** stores consumer content in the us and elsewhere. you can opt out of model improvement under **data controls**. [27]
- **gemini** saves tasks in gemini history. its training setting controls whether google uses that content to train models. google runs servers worldwide. [28] [29]

## questions

### can an ai call a restaurant that has no online booking page?

grok bot can call restaurants in some countries. ask if it can reach that number first. [30] you approve each call and can join when **take over** appears. the x subscription includes grok bot on premium, super and ultra. [30] [36] chats live on spacexsi servers. privacy mode excludes chats from training. outgoing calls are always excluded. [30] [31]

### can an ai reschedule an appointment without making a second one?

yes. in retell's cal.com connection, look up the existing booking using the customer's email. use its booking id with **reschedule booking** after they agree to a new opening. keep the latest id that cal.com returns. [1] if you already use calendly, see [what a calendly bot can do](https://dusk.bot/integrations/calendly).

### can customers under 18 book through cal.com?

cal.com sets the minimum age at 18 or the local age of majority, whichever is higher, including for people using scheduling pages. [25] ask cal.com about your intended booking process if you serve children.

### can an ai booking agent find gigs for my band?

for gigs, look for venue contacts and talent buyers through a service such as booking-agent.io. [32]

## sources

1. [retell on live cal.com bookings, rescheduling and unavailable slots](https://docs.retellai.com/integrations/cal-com-functions), checked 29 december 2026
2. [retell on chat functions, website deployment and billing per reply](https://docs.retellai.com/build/create-chat-agent), checked 29 december 2026
3. [openai on restaurant availability, card requirements and confirmations](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt), checked 29 december 2026
4. [google on gemini travel purchases and payment approval](https://support.google.com/gemini/answer/18891937?hl=en), checked 29 december 2026
5. [goodcall on calendar connections, customer billing and call transfers](https://www.goodcall.com/faq), checked 29 december 2026
6. [goodcall on finding openings and texting booking details](https://www.goodcall.com/), checked 29 december 2026
7. [retell on warm transfers to a human receptionist](https://docs.retellai.com/build/single-multi-prompt/transfer-call), checked 29 december 2026
8. [retell on transferring live chats to a helpdesk](https://docs.retellai.com/build/transfer-chat-to-human), checked 29 december 2026
9. [cal.com on conflict calendars and where new events go](https://cal.com/help/my-account/calendars-and-conferencing), checked 29 december 2026
10. [cal.com on manually approving bookings and blocking pending times](https://cal.com/features/requires-confirmation), checked 29 december 2026
11. [square appointments us plans, staff calendars and payment fees](https://squareup.com/us/en/appointments/pricing), checked 29 december 2026
12. [square on blocking personal time from online appointments](https://squareup.com/help/us/en/article/5533-create-a-personal-event-on-your-square-appointments-calendar), checked 29 december 2026
13. [square on requiring staff to accept or decline appointment requests](https://squareup.com/help/us/en/article/8444-accept-or-decline-appointments), checked 29 december 2026
14. [goodcall terms on business customers and commercial use](https://help.goodcall.com/en/articles/8007566-terms-of-service), checked 29 december 2026
15. [retell pricing for voice, chat, phone numbers and hold time](https://www.retellai.com/pricing), checked 29 december 2026
16. [google on opentable reservations and payment restrictions in gemini](https://support.google.com/gemini/answer/17090712?hl=en), checked 29 december 2026
17. [cal.com on buffer times and minimum booking notice](https://cal.com/features/buffers-and-limits), checked 29 december 2026
18. [cal.com on temporarily reserving an appointment slot](https://cal.com/docs/api-reference/v2/slots/reserve-a-slot), checked 29 december 2026
19. [cal.com on email and sms notifications for individuals](https://cal.com/pricing), checked 29 december 2026
20. [us department of health and human services on hipaa and cloud providers](https://www.hhs.gov/hipaa/for-professionals/special-topics/health-information-technology/cloud-computing/index.html), checked 29 december 2026
21. [retell on signing a business associate agreement before sending patient data](https://docs.retellai.com/general/compliance), checked 29 december 2026
22. [retell terms on business use and medical or emergency environments](https://www.retellai.com/legal/terms-of-service), checked 29 december 2026
23. [goodcall privacy policy on recordings, us storage and model training](https://help.goodcall.com/en/articles/8007565-privacy), checked 29 december 2026
24. [retell on storage locations and the use of de-identified data](https://www.retellai.com/security), checked 29 december 2026
25. [cal.com terms on age, customer data and model training](https://cal.com/terms), checked 29 december 2026
26. [cal.com on hosting location and booking data](https://cal.com/gdpr), checked 29 december 2026
27. [openai on consumer chat storage and model improvement controls](https://help.openai.com/en/articles/7039943-how-openai-handles-data-in-consumer-services), checked 29 december 2026
28. [google on gemini history, tasks and model training settings](https://support.google.com/gemini/answer/13594961?hl=en), checked 29 december 2026
29. [google privacy policy on international data processing](https://policies.google.com/privacy?hl=en-US), checked 29 december 2026
30. [spacexsi on grok bot phone reservations, call approval and recordings](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
31. [spacexsi on grok bot conversation storage and privacy mode](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
32. [booking-agent.io on finding venues and talent buyers for musicians](https://booking-agent.io/), checked 29 december 2026
33. [goodcall starter charges above the monthly allowance](https://www.goodcall.com/pricing), checked 29 december 2026
34. [retell standard us phone number rental](https://docs.retellai.com/deploy/purchase-number), checked 29 december 2026
35. [cal.com business associate agreement add-on for teams](https://cal.com/hipaa), checked 29 december 2026
36. [grok bot access on the x subscription](https://docs.grok.com/grok-bot/faq), checked 29 december 2026

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**put a new event in google calendar by asking** a new appointment, with the details checked.](https://dusk.bot/integrations/google-calendar/create-event)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**which ai data analyst should i use?** ask for the formula behind the total.](https://dusk.bot/guides/best-ai-for-data-analysis)
- [**how does the claude code /goal command work?** what counts as done, and when to stop.](https://dusk.bot/guides/claude-code-goal)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
