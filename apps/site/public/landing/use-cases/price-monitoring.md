---
title: "Monitor supplier prices against your reorder target"
description: "Give a bot a supplier link, pack size and target unit price. Get a buying note when the right pack qualifies, with the listing and arithmetic to verify."
url: https://dusk.bot/use-cases/price-monitoring
---

# watch the unit price on items you reorder

**a cheaper carton can still cost more per piece.** put your usual pack and reorder target in google sheets.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/use-cases/price-monitoring#how-made)

a dusk bot can visit the supplier in its own browser and divide the listed price by the count. ask for a buying note only when the exact item qualifies, or the comparison breaks.

## the routine

**write the target as a price per usable piece.** include the part number and unit in your sheet.

paste this into a chat with your bot

```
on tuesday mornings at 9, read the reorder rows from reorders!a2:h40 in https://docs.google.com/spreadsheets/d/1h5x8n2w4c7r9j3k6m8q2v5b7t4p9s3z6a2d8f5l7g4/edit. use your own browser to visit each listed supplier url. match the part number, currency and pack count. use only an in-stock pack available at our listed order quantity. divide the pack price by its count. tell me here if the unrounded unit price meets our target.

show the link, reading time, displayed pack price, count and any extra costs the page lists. flag unknown shipping. if the pack changed or the page blocks access, report that instead. don't add items to a cart or buy anything.
```

**when**

tuesdays at 9 am, before the supply order

**needs**

a read only google sheets range, supplier links and a bot with its own browser. use your reorder sheet link and range.

what comes back looks like this (an example, not a real inbox)

```
example buying note for eileen
brass eyelet e14 | 100 per pack | £18 | £0.18 each
sheet target £0.19 each before delivery | in stock at one pack
shipping unknown | confirm the delivered total before ordering
```

## write down what your target buys

**put the pack count next to the price ceiling.** add the exact part, supplier link, currency and how many packs you normally order. include the tax basis if it matters. a price for ten cartons says little about the cost of buying one.

## read the selected variant in the browser

**compare the price you could actually order at.**

1. read the named range in google sheets for the purchase rules. [1]
2. open the product page on the bot's own desktop. match the selected size, finish and pack count. [2]
3. divide only after the details match. show the calculation and page link so the buyer can repeat it.

## decide whether to place the order

**let the buyer settle freight, tax and minimum quantities.** a listing below target can still cost more delivered. if the seller hides shipping until checkout, mark it unknown. you handle the order.

if prices move minute by minute, use the seller's price feed or alerts. a scheduled browser visit only captures the price it sees.

## the guard rails

- use take control for permitted sign-ins, captchas and two-step codes. hand control back after access is ready. [2]
- some sites block bots. stop at the block and use a permitted source for the price.
- keep sheets read only and keep the bot out of checkout. a price target gives no authority to spend.

## try it in 2 minutes

1. choose one item you bought last month
2. enter its part number, count and unit ceiling
3. compare the bot's arithmetic with the supplier listing

## what it looks like

an invented stationery order

before

```
eileen pays £18 for 100 eyelets. the same link now shows £15 on the tile. opening the listing reveals a pack of 75.
```

after the bot

```
the new pack costs £0.20 per eyelet. the bot flags the pack change. eileen keeps the £0.19 reorder target and skips the apparent deal.
```

an illustration with made-up names and numbers.

## what it could save you

a possible 9 minutes per purchasing round

```
4 listings × 3 minutes comparing by hand = 12 minutes
12 minutes - 3 minutes verifying the buying note = 9 minutes
```

a rough estimate. it assumes:

- time four repeat purchases with known part numbers
- include your sign-in and verification time
- adjust the review time when suppliers change packaging

## mistakes people make

**rounding down to trigger the target**

compare using the full calculation. round only the figure you display.

**using a coupon price for every order**

count the discount only if the terms apply to your order quantity and account.

## questions

### can it compare member pricing?

if the seller permits it, sign in yourself using take control. mark the observation as a member price so buyers know who can get it.

### will it catch a short flash sale?

only if a run sees it. local runs need dusk open and the machine awake. [3] use a seller alert for a deal you cannot afford to miss.

## sources

1. [composio: google sheets actions](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026
2. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)

## read next

- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**spot a real price change on a competitor’s pricing page** hold the terms steady before comparing prices.](https://dusk.bot/routines/competitor-pricing-page-check)
- [**an ai agent that controls a computer for you** a first task on a bot's own desktop.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**let a bot fill a web form up to the review screen** review the fields before you submit.](https://dusk.bot/use-cases/form-filling)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**add new records to the end of a google sheets table** new entries after the table you chose.](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
