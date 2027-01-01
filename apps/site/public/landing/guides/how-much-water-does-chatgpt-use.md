---
title: "How much water does ChatGPT use per question?"
description: "Compare OpenAI’s 2026 water figures with the older bottle estimate, then see what 10 questions add up to in millilitres and teaspoons."
url: https://dusk.bot/guides/how-much-water-does-chatgpt-use
---

# how much water does chatgpt use?

**openai found that a typical chatgpt or codex request consumed 0.002 ml of water at the data centre.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/how-much-water-does-chatgpt-use#how-made)

generating electricity for us sites consumed a separate median of 0.91 ml per request. [1] the averages were much higher, at 0.97 ml and 11 ml respectively. don’t add the two medians. [1]

## how much water does each study say ai uses?

**openai’s 9 december 2026 report gives separate figures for cooling and electricity.** it drew on real chatgpt and codex requests from july 2026. [1] the older estimates below count different things.

| who and when | water per request | what the estimate counts |
| --- | --- | --- |
| openai, 9 december 2026 [1] | median 0.002 ml, average 0.97 ml, 90th percentile 1.0 ml | water consumed at data centres in a global sample, including cooling |
| openai, 9 december 2026 [1] | median 0.91 ml, average 11 ml, 90th percentile 11 ml | water consumed to generate electricity for us sites only |
| google, cooper elsworth and colleagues, 21 august 2025 [1] [3] | median 0.26 ml, about five drops | a gemini apps text prompt in may 2025, using only the data centres’ freshwater consumption rate |
| sam altman, june 2025 [2] [3] | average about 0.3 ml, roughly one fifteenth of a teaspoon | a chatgpt query. altman didn’t say which sources of water he counted or how he calculated it |
| pengfei li, jianyi yang, mohammad a. islam and shaolei ren, april 2023, revised 26 march 2025 [4] [5] | about 10 to 50 ml, or a 500 ml bottle across roughly 10 to 50 replies | one modelled request in a gpt-3 conversation task with medium-length replies, including cooling and electricity generation |

see also: [chatgpt accuracy](https://dusk.bot/guides/how-accurate-is-chatgpt), [is chatgpt safe?](https://dusk.bot/guides/is-chatgpt-safe)

## should i use the median or the average?

**use the median to picture one typical question. use the average to estimate a large batch like openai’s.** [1]

imagine lining up the requests from least water to most. the median sits in the middle. the 90th percentile marks the point where about nine in ten requests used that much or less. [1]

the average shares the whole water bill equally across every request. a small share of demanding jobs can pull it up. asking for dinner ideas and asking codex to overhaul a codebase both count as one request. [1]

there’s another catch. the request in the middle for cooling can be different from the one in the middle for electricity. adding those medians won’t tell you what a typical question consumed overall. [1]

## how much water would 10 chatgpt questions use in a day?

**at openai’s on-site average, 10 requests come to 9.7 ml, a little under two teaspoons.** [1] [6]

here’s our invented day. you send four messages to polish an email and six to plan dinners. we’ll use openai’s published figures and a [5 ml measuring teaspoon](https://www.nist.gov/pml/owm/metric-si/metric-kitchen/metric-kitchen-cooking-measurement-equivalencies). [1] [6]

```
4 email requests + 6 dinner requests = 10 requests

at the data centre (global sample)
median    10 × 0.002 ml = 0.02 ml
          0.02 ÷ 5 = 0.004 teaspoons
average   10 × 0.97 ml = 9.7 ml
          9.7 ÷ 5 = 1.94 teaspoons

for electricity (us sites only)
median    10 × 0.91 ml = 9.1 ml
          9.1 ÷ 5 = 1.82 teaspoons
average   10 × 11 ml = 110 ml
          110 ÷ 5 = 22 teaspoons
```

the median lines show what you’d get if every request used the median amount. the average lines assume the same mix of work as the study. neither measures your day. [1]

for your own estimate, count the messages you sent, including follow-ups. you can use a [chatgpt export](https://dusk.bot/guides/export-chatgpt) to count them offline. leave out the replies. openai already counts the steps it takes to answer you, including searches, images and audio. [1]

## why are the estimates thousands of times apart?

**the older bottle estimate includes water for electricity. openai’s smallest figure covers the data centre alone.** [1] [4]

li and his co-authors assumed a gpt-3 reply of 150 to 300 words. they estimated how much electricity the servers needed, then applied water figures for different locations. [4]

look at the us average in [table 1 of their paper](https://arxiv.org/pdf/2304.03271). most of the water in that example went towards generating electricity. [4]

```
gpt-3, estimated us average per request
2.200 ml on site + 14.704 ml for power = 16.904 ml

compared with openai’s on-site median
16.904 ml ÷ 0.002 ml = 8,452
```

that’s how you get a figure 8,452 times as large. the comparison changes the model, the year, the location, the type of average and what counts as water. [1] [4]

compare the electricity estimates alone and the gap looks different. the paper’s us average was 14.704 ml. openai’s was 11 ml. the studies still covered different work, so you can’t read the difference as an efficiency gain. [1] [4]

## why does chatgpt need water in the first place?

**water can carry heat away from servers and help generate the electricity that runs them.** [1] [4]

some data centres circulate the same cooling water repeatedly. others let water evaporate to remove heat. evaporation uses up water locally, but it can cut the electricity needed for cooling. [1]

that trade-off matters. a site that switches to cooling without water could need more electricity. the power plants serving it could then consume more water elsewhere. [1]

when you read a water report, look for these two words. [4]

- **withdrawal** means how much water a facility takes from a source, including water it later returns.
- **consumption** means how much it takes and doesn’t return, for example through evaporation.

openai’s figures describe consumption. [1]

## what does openai’s estimate leave out?

**the figures cover answering requests. they leave out training the models, making chips and building data centres.** openai also excluded api traffic. [1]

openai measured its own service for one month. the sites covered a little over a quarter of its capacity to run trained models. openai says those sites resembled the rest on the measures it compared. [1]

the electricity-related water figures cover us data centres because openai lacked comparable grid data elsewhere. the country that matters here is where the request ran. your home address alone can’t tell you which figure applies. [1]

## does chatgpt waste water in a town beside a data centre?

**a tiny amount per question can still add up to a local problem. you need the site’s total demand and the town’s available supply to judge it.** [1] [7]

in california, researchers found that public planning records often left out how much water a site would use. some didn’t even make clear whether it would use drinking water or recycled water. [7]

openai says its study can’t tell you how an individual site affects a community. it rented the capacity it studied and lacked that local information. [1]

if a data centre is coming to your town, here’s a question you can send to the planning office or water supplier.

```
how much water will this site draw on an average day and on its busiest summer day? how much will it return? please separate drinking water from recycled water and show how the demand compares with the local supply during a dry year.
```

if you get an annual estimate back, ask for the summer figures separately. cooling systems that rely on evaporation can consume more water in hot, dry weather. [3]

## questions

### how many chatgpt questions use a 500 ml bottle of water?

openai puts it at about 250,000 requests at the on-site median, or 500 at the on-site 90th percentile. both comparisons leave out water for generating electricity. the older estimate of roughly 10 to 50 gpt-3 replies per bottle included it. [1] [4]

### does gemini use less water than chatgpt?

the published figures can’t settle that. google studied text prompts in gemini apps. openai counted chatgpt and codex requests, including searches, images and audio. the studies also used different methods to estimate cooling water. [1] [3] if you’re [comparing google ai and chatgpt](https://dusk.bot/vs/google-ai-vs-chatgpt), there’s no matching water estimate here for the same task.

### is chatgpt using less water than it used to?

openai says average water consumption at the data centre fell 49% per request from march to july 2026. that covers chatgpt and codex together. total consumption can still rise if people send more requests. [1]

### how much water does half an hour of chatgpt use?

openai doesn’t give a rate per minute. half an hour reading one answer and half an hour sending follow-ups can involve very different amounts of work. count your requests for a rough estimate. [1]

## sources

1. [openai’s 9 december 2026 report on water and electricity use](https://openai.com/index/how-much-water-and-electricity-does-ai-use/), checked 29 december 2026
2. [sam altman’s 2025 estimate in the gentle singularity](https://blog.samaltman.com/the-gentle-singularity), checked 29 december 2026
3. [google researchers on gemini’s environmental impact, full paper and measurement methods](https://arxiv.org/pdf/2508.15734), checked 29 december 2026
4. [li, yang, islam and ren on gpt-3’s water footprint, full paper and location estimates](https://arxiv.org/pdf/2304.03271), checked 29 december 2026
5. [arxiv publication and revision dates for the gpt-3 water study](https://arxiv.org/abs/2304.03271), checked 29 december 2026
6. [nist kitchen measurements for millilitres and teaspoons](https://www.nist.gov/pml/owm/metric-si/metric-kitchen/metric-kitchen-cooking-measurement-equivalencies), checked 29 december 2026
7. [rachel becker for calmatters on local water supplies and data centre disclosures](https://calmatters.org/environment/water/2026/05/california-data-centers-water-transparency/), checked 29 december 2026

## read next

- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
