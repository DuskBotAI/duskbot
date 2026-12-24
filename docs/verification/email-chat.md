# Email chat channel

A bot answers mail at its chat address, `<handle>+chat@in.dusk.bot` (the same
handle as its routine mail address), and replies from the person's own
connected mailbox (Connected apps, Email: IMAP and SMTP). `chat_app_bots`
`connect` with `platform: email` (or `PUT /api/bots/BOT/messengers/email`
with an optional `{"mailbox"}` when more than one mailbox can send) turns the
address on and shows a code. The person mails that code from their own
address, as the subject or the whole message, and that address becomes the
owner.

What a message must pass before it reaches a conversation:

- The mail edge's verdict (`auth` in its delivery), read from the first
  `Authentication-Results` field, which Cloudflare Email Routing prepends as
  `mx.cloudflare.net`. A DMARC pass for the From domain, or a DKIM or SPF pass
  aligned with it, is needed; a DMARC fail or no verdict drops the message.
  Authentication headers inside the message are never read.
- No machine mail: `Auto-Submitted` other than `no`, `Precedence`
  bulk/list/junk, any `List-*` header, a null or mailer-daemon envelope
  sender, a From on the edge's own domain, or a copy of the bot's own reply
  (its Message-ID is recorded before it is sent).
- A sender who is not the owner or let in is listed for the owner and never
  answered.

Replies go only to the owner: one per message they send (the message's
Message-ID is marked answered before the send, so a redelivery or restart
never answers it twice), cut at 8,000 characters, at most 20 per bot an hour,
with `In-Reply-To` and `References` set and `Auto-Submitted: auto-replied`.
A reply to anyone else stays in dusk bot; the bot can mail them with the
email tools, whose sends go through the person's review. Mail never answers
an approval or question card: the reply says to answer it in dusk bot.

## Tests

```sh
pnpm exec vitest run server/messengers/email.test.ts server/bot-mail.test.ts
pnpm mail-edge:test
```

`server/messengers/email.test.ts` drives the real bot mail door over HTTP, as the edge posts
to it, into the real messenger host and bridge, with a recorded mailbox in
place of SMTP: claiming, a threaded reply and a follow-up in the same
conversation, each drop above, one reply per message across a restart, the
hourly cap, a card kept in dusk bot, and a let-in person's reply kept in dusk
bot. It also checks the composed reply's `Message-ID`, `In-Reply-To`,
`References` and `Auto-Submitted` headers.

## Gotchas

- The verdict needs the mail edge from this change deployed. Until then the
  edge sends no `auth`, and every message to a chat address is dropped as
  failed authentication; routine mail is unaffected.
- A self-hosted or desktop home needs a public https address for the edge to
  reach it, the same as routine mail.
- Gmail connected through Connected apps (not IMAP/SMTP) cannot send these
  replies yet.
