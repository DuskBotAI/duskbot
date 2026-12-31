---
title: "Retell AI voice agent pricing and setup for a US phone line"
description: "See the bill for 1,000 US call minutes, set up a Retell AI receptionist and learn which transfers need a real phone test."
url: https://dusk.bot/guides/retell-ai-voice-agent
---

# what does a retell ai voice agent cost?

a retell ai voice agent can answer business calls, call customers, book appointments and transfer callers to a person. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/retell-ai-voice-agent#how-made)

as of 29 december 2026, retell quotes $0.125 a minute for tell-1 with a retell voice, us telephony and a knowledge base. [30] the phone number costs extra. [2]

## what goes into retell's price per minute?

retell lists $0.07 to $0.44 per minute on pay as you go. [2] the rows below price the same us call, using retell's published rates as of 29 december 2026. we read the pricing pages and docs. we didn't place a call.

| charge | what this example uses | per minute |
| --- | --- | --- |
| voice engine [2] | retell voice infra for speech recognition and turn taking | $0.055 [31] |
| language model [2] | tell-1 to decide what to say | $0.035 [31] |
| text to speech [2] | a retell platform voice | $0.015 [31] |
| phone connection [2] | a standard us line through retell and twilio | $0.015 [31] |
| optional extra [2] [8] | knowledge base for answers from your documents | $0.005 [31] |

## how much would 1,000 minutes cost me?

**a standard us number adds $2 a month, even if nobody calls.** [19] here's a full month using the rates above.

```
assume 1,000 inbound minutes on one standard us number
use tell-1, a retell voice and a knowledge base
assume no transfers, long prompts or other paid extras
exclude trial credits and taxes

per minute, in table order
$0.055 + $0.035 + $0.015 + $0.015 + $0.005 = $0.125

call charges
1,000 × $0.125 = $125

full month including number rental
$125 + $2 = $127

cost per minute including rental
$127 ÷ 1,000 = $0.127
```

retell charges for silence and time on hold. after a standard warm transfer, the agent charge stops when it leaves. the phone connection keeps costing money until the call ends. [2] [28]

once you have calls of your own, open **billing → usage**. compare **avg call cost / min** with your estimate. select **view all** for the breakdown, then look under **subscription items** for recurring charges. [3]

## is retell ai free to try?

**new accounts get $10 in free trial credits, once per email address.** [4] you can start in the browser without a card. buying a phone number needs a payment method, and the rental comes out of your card separately. [6] [4]

as of 29 december 2026, a pay-as-you-go workspace includes capacity for 20 simultaneous calls. [5] extra capacity costs $8 a month per extra slot. [2]

that's how many callers can be on the line at once. they can all speak to the same agent. if you also run outbound campaigns, reserve some capacity for people calling in. [5]

## how do i build my first retell voice agent?

**start with a single prompt and decide when a person should take over.** a bike shop can answer questions about opening hours from a document. whether a particular bike is ready takes a different answer.

1. open **agents → create an agent → single prompt → build from scratch**. [6]
2. choose **tell-1** in the model menu. open **select voice → platform voices** and play a sample. under **welcome message**, choose **ai speaks first → custom message** for a fixed greeting. [7]
3. open **knowledge base** and click **add** in the top right. enter the shop's hours and repair policies. back in the editor, open **knowledge base & memory → add** and select the shop's knowledge base. [8]
4. under **functions**, choose **+ add → call transfer**. name the function `transfer_call` to match the prompt below. enter the workshop's phone number in e.164 format as the transfer number. [9]

put this in the prompt box.

```
you answer the phone for a bike shop.
use the shop notes for opening hours and repair policies.
if someone asks about their own bike, say you can't see its repair status.
offer to put them through to the workshop.
if they agree, use transfer_call.
never promise a collection time.
```

if callers should also reserve a repair slot, connect a calendar booking tool. [29] the [ai booking agent guide](https://dusk.bot/guides/ai-booking-agent) covers that job.

## does retell record calls, and where does it keep them?

**by default, retell keeps recordings, transcripts and call logs indefinitely.** [11] before taking customer calls, open **security & fallback settings → data storage settings** in the agent editor. [10]

- **everything** keeps the call content. use **retention** to schedule permanent deletion. [11]
- **everything except pii** removes the personal information categories you select. leave the selection empty and retell keeps everything. [10]
- **zero data retention** keeps metadata. your webhook can still receive the recording and transcript, so look at what your own system saves too. [10]

retell says it stores and processes data in the us, with exceptions for international routing or arrangements you agree in writing. [12]

its security page says it uses de-identified, aggregated data to improve models and excludes personal information from training. [12] its privacy policy also lists model training among uses of personal information. [13] ask retell which terms cover your calls before sharing sensitive data.

## how do i test the agent and put it on a phone number?

**test the conversation in your browser, then test the transfer on a phone.** the browser can't transfer a caller to the workshop's number. [16]

1. click **test → manual test → audio → run test**. allow microphone access. [16]
2. ask when the shop closes. then ask if your bike will be ready by closing. look for the shop's hours in the first reply and an offer to transfer in the second.
3. select your draft, click **publish** and confirm. publishing freezes that version. retell also lets you attach a draft to a number, so choose the published version deliberately. [18]
4. open **phone numbers → add number → buy new number**. add a payment method and choose your provider, country and number type. complete identity verification if prompted. [19] [21]
5. choose the published version under **inbound call agent**. the number can take calls immediately. dial it yourself, accept the transfer and have someone answer at the workshop. [6] [20]

retell's quickstart calls the browser test free. [6] its testing rate card says audio tests use your voice minutes and skip the phone charge. budget for those minutes. [17]

## can i use retell to call customers in the us?

**the fcc says covered calls need prior express consent unless an emergency purpose or exemption applies.** in february 2024, it ruled that ai-generated voices count as artificial voices under the telephone consumer protection act, or tcpa. [22]

for advertising or telemarketing calls, the fcc requires prior express written consent. it also requires a way to opt out of those calls. [22]

retell puts responsibility for collecting and keeping consent records on you. its terms also require recording disclosure and any necessary recording consent before or at the start of the call. [15] ask a us telecom lawyer about your script, destinations and recording rules.

retell requires identity verification for outbound calling. [21] once you're ready, assign an **outbound call agent** under **phone numbers**. choose **make an outbound call** and enter your own number with the country code for the first call. [6]

## which retell ai alternatives should i look at?

**look at vapi if you already have provider contracts, or bland if you want speech and model costs together.** [23] [25] these alternatives cover different ways to pay for a business phone line. prices are from the makers as of 29 december 2026.

- **vapi** charges $0.05 a minute for hosting. [24] add transcription, model, voice and any carrier charges. you can bring provider keys to keep negotiated rates. [24] [23]
- **bland ai** bundles the language model, transcription and speech into $0.14 a minute on start. [25] phone service costs extra, and transfer time has its own rate. [25]
- **elevenlabs elevenagents** suits a small monthly call allowance. starter's regular price is $6 a month. [26] it includes 75 call minutes. [26] model usage and telephony cost extra. [26]
- **synthflow** suits a contact center that wants engineers to help with launch. core enterprise uses a custom annual quote. [27] synthflow publishes no per-minute rate for new deployments. [27]

if you're still deciding which calls to hand over, compare [voice agents for business](https://dusk.bot/guides/ai-voice-agent-for-business) by job.

see also: [ai customer service agents](https://dusk.bot/guides/ai-customer-service-agent), [how much an ai agent costs](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)

## questions

### can i keep my existing business number?

yes. import an existing number or connect your carrier through sip trunking. [19] your carrier then bills the phone connection directly. retell sells its own managed numbers in the us and canada. [28] [6]

### why did retell bill more time than the call lasted?

retell scales billed duration when the prompt exceeds 4,000 tokens. the count includes the transcript, tool results and material from your knowledge base. [28] if the ai speaks first with a dynamic greeting, short calls have a minimum charge of 10 seconds. [28]

### is retell ai hipaa compliant?

retell says it supports hipaa-covered work and requires a signed business associate agreement before you send protected health information. its compliance docs link to the agreement. [14] ask your privacy officer to review the recording settings and every system that receives call data.

### how do i send incoming calls back to my staff?

open **phone numbers**, select the line and save your staffed line under **fallback number**. turn on **backup mode** to route new calls straight there. retell charges for the phone connection once someone answers. turn backup mode off to resume normal routing. [20]

## sources

1. [retell ai on inbound calls, outbound calls, booking and human transfers](https://www.retellai.com/), checked 29 december 2026
2. [retell pay-as-you-go rates, optional features and call billing](https://www.retellai.com/pricing), checked 29 december 2026
3. [retell usage reports and subscription charges](https://docs.retellai.com/accounts/usage), checked 29 december 2026
4. [retell trial credits and charges billed separately to your card](https://docs.retellai.com/accounts/billing), checked 29 december 2026
5. [retell workspace concurrency and reserved inbound capacity](https://docs.retellai.com/deploy/concurrency), checked 29 december 2026
6. [retell quickstart for creating, testing and connecting a phone agent](https://docs.retellai.com/get-started/quick-start), checked 29 december 2026
7. [retell model selector, platform voices and welcome messages](https://docs.retellai.com/build/single-multi-prompt/configure-basic-settings), checked 29 december 2026
8. [retell knowledge base setup and attachment to an agent](https://docs.retellai.com/build/knowledge-base.md), checked 29 december 2026
9. [retell call transfer function and transfer number format](https://docs.retellai.com/build/single-multi-prompt/transfer-call.md), checked 29 december 2026
10. [retell recording, personal information and webhook storage settings](https://docs.retellai.com/accounts/privacy-disable), checked 29 december 2026
11. [retell default data retention and permanent deletion](https://docs.retellai.com/accounts/data-retention), checked 29 december 2026
12. [retell security statements on us data storage and model training](https://www.retellai.com/security), checked 29 december 2026
13. [retell privacy policy on recordings and uses of personal information](https://www.retellai.com/legal/privacy-policy), checked 29 december 2026
14. [retell hipaa requirements and business associate agreements](https://docs.retellai.com/general/compliance), checked 29 december 2026
15. [retell calling and recording terms in addendum 1](https://www.retellai.com/legal/terms-of-service), checked 29 december 2026
16. [retell manual audio tests and phone transfer restrictions](https://docs.retellai.com/test/manual-testing), checked 29 december 2026
17. [retell billing for browser audio and phone tests](https://docs.retellai.com/test/testing-pricing), checked 29 december 2026
18. [retell draft versions, publishing and phone assignments](https://docs.retellai.com/agent/version), checked 29 december 2026
19. [retell phone number purchases, imports and recurring fees](https://docs.retellai.com/deploy/purchase-number), checked 29 december 2026
20. [retell inbound call routing, fallback numbers and backup mode](https://docs.retellai.com/deploy/inbound-call), checked 29 december 2026
21. [retell identity verification for phone service](https://docs.retellai.com/accounts/kyc), checked 29 december 2026
22. [fcc declaratory ruling 24-17 on ai voices, consent and telemarketing](https://docs.fcc.gov/public/attachments/FCC-24-17A1.pdf#page=4), checked 29 december 2026
23. [vapi on bringing provider keys and direct provider billing](https://docs.vapi.ai/customization/provider-keys), checked 29 december 2026
24. [vapi hosting, model, speech and carrier costs](https://vapi.ai/pricing), checked 29 december 2026
25. [bland start pricing, included speech services and transfers](https://www.bland.ai/pricing), checked 29 december 2026
26. [elevenlabs agent plans, call allowances and external provider charges](https://elevenlabs.io/pricing/agents), checked 29 december 2026
27. [synthflow core enterprise agreements and launch support](https://synthflow.ai/pricing), checked 29 december 2026
28. [retell billing adjustments for transfers, greetings and long prompts](https://docs.retellai.com/accounts/billing-exceptions), checked 29 december 2026
29. [retell integration tools for calendar bookings](https://docs.retellai.com/build/single-multi-prompt/integration-tools), checked 29 december 2026
30. [retell's tell-1 example with us telephony and a knowledge base](https://www.retellai.com/learn/how-to-calculate-the-monthly-cost-of-running-an-ai-voice-agent), checked 29 december 2026
31. [retell voice infrastructure per minute](https://www.retellai.com/pricing-calculator), checked 29 december 2026

## read next

- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)
- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**ai teammates for a small team with work to finish** small jobs, clear handoffs, human owners.](https://dusk.bot/ai-teammates)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
