# Purchases, email review and product cards

A purchase (an order, a booking, a subscription, a payment, money sent) waits on a
**Confirm purchase** card with its order summary at every access level, Full access
included, whether the bot buys through a connected app, its browser or a computer:
an app call that buys is refused until the person confirmed a `confirm_purchase`
summary in that conversation, which lets one such call through. An email a bot
sends through Gmail, Outlook or a mailbox connected by address and password shows
as a **Send this email?** card with its recipients, subject and whole text, which
the person can edit before **Send email**. Product results show as cards in the
chat; a photo the shop will not serve falls back to the shop mark.

## Run

```sh
DUSK_VITEST_WORKERS=2 pnpm exec vitest run shared/purchase.test.ts server/purchase-gate.test.ts server/computer-purchase.test.ts server/gmail-draft-read.test.ts server/routes/purchases.test.ts server/outbound-hold.test.ts server/email/host.test.ts src/components/ReviewCards.dom.test.ts
```

## What it checks

- `shared/purchase.test.ts`: which app tools buy (create an order, a payment, a
  booking, a subscription, a transfer) and which do not (reads, refunds,
  cancellations, updates); which button names on which pages are a purchase's
  last step, in several languages, and which only look like one (Add to cart,
  Proceed to checkout, Purchase history, Subscribe outside a checkout); the
  summary masks a full card number; the email review reads Gmail and Outlook
  sends and writes the person's edits where each app reads them.
- `server/purchase-gate.test.ts`: the bots' browser refuses Place order, Buy
  now, Pay and the like (by ref, agent-browser `@ref`, selector or text; Enter
  or a submitting fill on a checkout page; a batch step) until a confirmation,
  which lets exactly one through, is given back when that click fails, lasts ten
  minutes and stays with its own browser session.
- `server/routes/purchases.test.ts`: `confirm_purchase` grants the browser its
  one step only after the person's tap; Cancel leaves the browser refusing;
  "buy without asking" stands only on a quote of the person's own latest
  message, and still posts the card as a record.
- `server/outbound-hold.test.ts`: an app tool that buys is refused, with no card,
  until the person confirmed an order summary in that conversation, at Full
  access and under a daily allowance; one confirmation (or a recorded "without
  asking" one) lets exactly one such call through within ten minutes, a
  cancelled one none; an email from the person's own mailbox waits on the same
  review card, named by its address, and goes out as edited; an email at Full access with no
  sending rule waits on its review card, and goes out as the person edited it;
  edits with an address that is not one send nothing; a daily allowance the
  person set still sends on its own.
- `src/components/ReviewCards.dom.test.ts`: the cards as the composer and the
  transcript draw them, on desktop and phone alike (the phone renders the same
  chat): the whole order with Cancel and Confirm purchase and no Always allow;
  the email with Edit and Send email carrying the edits; the record once
  answered; product cards whose photos load only when asked.
- `server/computer-purchase.test.ts`: on a computer (This Mac, a Local VM, a
  cloud computer) each driver bridge reads its screen from the driver's own
  answers (page addresses, window titles, element labels by index) and marks a
  click on Place order or Buy now, a click by point or on an unseen element on a
  checkout or payment screen, and Enter or a typed line break there; the harness
  refuses a marked call until the conversation's purchase is confirmed, for ten
  minutes.
- `server/email/host.test.ts`: a send from a mailbox connected by address and
  password reaches the mail server only after the review answers, with the
  person's edits; a declined one never does.
- `server/gmail-draft-read.test.ts`: a Gmail draft sent by id is read first, so
  its card shows the recipients, subject and text that go out.
- A purchase card is reviewed on screen: a spoken yes on a voice call and a 👍
  reaction never confirm one (`shared/purchase.test.ts`).

## In the real renderer

Start `server/testing/fake-connected-apps.ts` from a small script (set
`connected.shopify = true`), then launch with `DUSK_COMPOSIO_BROKER_URL`,
`DUSK_COMPOSIO_BROKER_TOKEN` and `FAKE_CLAUDE_MCP_TOOLS_FILE` pointing at a JSON
list the fake engine calls each turn (`node --experimental-strip-types
scripts/control-dusk.ts ui launch --tool-calls '[]'`). Rewrite the file before
each `send`:

1. `SHOPIFY_CREATE_ORDER` through `composio` `COMPOSIO_MULTI_EXECUTE_TOOL`, then
   `confirm_purchase` with a summary, then the same order again. The first order
   is refused with no card; the card shows the order; after **Confirm purchase**
   exactly one `SHOPIFY_CREATE_ORDER` reaches the fake service.
2. `show_products` with five products: a row of cards; **Show photos** loads
   them, and an address that fails shows the shop mark.
3. `GMAIL_SEND_EMAIL`: **Edit**, change the text, **Send email**: the fake
   service gets the edited body. Again with **Don't send**: nothing reaches it.
4. `confirm_purchase` with `without_asking` and a quote of the person's message:
   the record card, **Bought without asking first, as you said**.

Last exercised 2026-12-03 at 1440 and 390 wide; screenshots in the owner's review
folder.

## Limits

No real shop, checkout page, mail server, Gmail or Outlook send is exercised: Composio, the
browser and the computer drivers are stand-ins. A click by point in the bot's
browser is named by the element the page has there; a point inside a payment
frame cannot be named and counts as the last step on a checkout page. On a
computer, labels and page context come from the driver's last answers, read in
the shapes its tree and window lines are expected to take; a click by point is
gated only when the last screen the bot read was a checkout or showed a purchase
button.
