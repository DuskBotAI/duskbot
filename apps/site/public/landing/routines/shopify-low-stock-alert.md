---
title: "Shopify low-stock alert for one pickup location"
description: "Find tracked Shopify items at or below your shelf minimum at one location. Get the SKU and available quantity before deciding what to count or reorder."
url: https://dusk.bot/routines/shopify-low-stock-alert
---

# flag low shopify stock where the order gets packed

**find the shelf that needs a count before promising another pickup.** a shop can have plenty of stock across town and none where an order gets packed.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/routines/shopify-low-stock-alert#how-made)

this routine reads available quantities at one shopify location. your dusk chat gets the low items by sku, with zero and negative quantities first.

## the message

paste this into a chat with your bot

```
daily at 7am local time, read shopify inventory levels for my pickup location (id 482). follow every page for that id. look up inventory item details to match quantities to skus.

show tracked items with five or fewer available units here, lowest first. include the location, sku and available quantity. use the item id if the sku is blank. skip untracked items. if a tracked quantity is unknown, flag it for a count.

never change stock, move inventory or place an order. stay quiet when the full location read finds no low or unknown tracked quantities. report an incomplete read with the location id.
```

**when**

every day at 7am in the pickup location’s time zone

**needs**

shopify inventory-level and inventory-item reads, a location id, and your own composio project key and shopify auth config. use your pickup location id in the message.

see also: [shopify](https://dusk.bot/integrations/shopify), [stripe failed payments](https://dusk.bot/routines/stripe-failed-payments-check)

## what comes back

an example, not a real run

```
alice booth’s pickup counter · location 482
linen-ink · -1 available · count first
tin-small · 2 available
item 8914 · 4 available · no sku on record
```

## make it yours

- **set a floor per sku.** a box of gift wrap and a slow-selling vase need different minimums. give each exception its own number.
- **pick a counting order.** put negative balances at the top so staff can compare them with the shelf.
- **move the run before packing.** leave time to count stock before someone calls a customer about a missing item.

see also: [ecommerce](https://dusk.bot/for/ecommerce)

## when it goes wrong

- **an untracked item looks sold out.** shopify can return a null quantity for untracked inventory. skip it instead of turning the blank into zero. [1]
- **the last aisle never appears.** the location read returns one page at a time. follow the next page using the same location id. [1]

## when a low count deserves a purchase order

**count a flagged item before buying more.** an available quantity tells you where to look. it doesn’t tell you whether a delivery is due tomorrow. compare the shelf count with your incoming orders before deciding how many to buy.

if you need to prevent an oversell during checkout, use a stock control in the checkout process. a morning digest arrives too late for that decision.

## questions

### does a quantity of five trigger the alert?

**yes, five qualifies.** the routine includes the floor itself. change the wording to “fewer than five” if five units still cover your busiest pickup day.

### why does the bot need an inventory item read too?

**the item id connects the balance to the sku.** keep that id in the report when a product has no sku. a similar product name can point staff to the wrong shelf. [1]

## sources

1. [composio: shopify actions](https://docs.composio.dev/toolkits/shopify), checked 12 november 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)

## read next

- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
