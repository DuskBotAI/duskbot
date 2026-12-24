# SMS (Twilio) chat channel

A bot answers texts on the person's own Twilio number. They paste their Account
SID and Auth Token in chat; `chat_app_bots` `connect` with `platform: sms`
reads both from their messages, so the model never copies the token. The bot
then shows a code; the person texts it to the Twilio number from their own
phone, and that phone becomes the owner. Everyone else is listed for the owner
and never answered (each text costs the person money).

Inbound texts reach `/hooks/sms/:botId` on the webhook port. The
`X-Twilio-Signature` is checked against the public https address
(`DUSK_WEBHOOK_PUBLIC_URL`), never the request's Host: unsigned or wrong is
401, a bot without SMS is 404. Replies go out through the Messages API, one
message of at most 640 characters each, at most 30 per bot per hour. A text
never answers an approval or question card: sender numbers can be spoofed.

## Fixture

```sh
# terminal 1: fake Twilio (prints its origin and the fake keys)
node --experimental-strip-types -e 'import("./server/testing/fake-twilio.ts").then(async ({ startFakeTwilio }) => { const f = await startFakeTwilio({ accountSid: "AC" + "a".repeat(32), authToken: "b".repeat(32), phoneNumber: "+15550001111" }); console.log(f.origin); setInterval(() => {}, 1 << 30); })'
# terminal 2: the fixture, pointed at it
DUSK_SAVED_SECRETS_KEY_FILE=/tmp/sms-fixture.key \
DUSK_TWILIO_API_URL=http://127.0.0.1:PORT DUSK_WEBHOOK_PUBLIC_URL=https://sms-fixture.invalid \
  node --experimental-strip-types scripts/control-dusk.ts launch
```

The launcher passes `DUSK_TWILIO_API_URL` only as a loopback
`http://127.0.0.1:PORT` and `DUSK_WEBHOOK_PUBLIC_URL` only on the reserved
`.invalid` domain, so a test token never reaches Twilio. Chat-app tokens need the Vault key, so
pass `DUSK_SAVED_SECRETS_KEY_FILE` at an absolute path outside the data folder. The server itself
ignores any other `DUSK_TWILIO_API_URL`.

Connect over the owner API (`PUT /api/bots/BOT/messengers/sms` with
`{"accountSid","authToken"}`, plus `phoneNumber` when the account has more than
one), then POST form-encoded texts to
`http://127.0.0.1:WEBHOOK_PORT/hooks/sms/BOT` signed with `twilioSignature`
over `https://sms-fixture.invalid/hooks/sms/BOT`. Check the fake's
`messages()` for replies, and that the Auth Token appears nowhere in the data
directory in plain text.

## Tests

```sh
pnpm exec vitest run server/messengers/sms.test.ts
```
