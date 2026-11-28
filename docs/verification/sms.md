# SMS (Twilio) chat channel

Bring-your-own Twilio Account SID, Auth Token and number. Inbound texts hit
`/hooks/sms/:botId`; replies go out through the Messages API. Only the owner's
verified phone may text the bot until others are allowed.

## Fake Twilio

`server/testing/fake-twilio.ts` is a loopback REST stand-in. Point the host at
it with `DUSK_TWILIO_API_URL=http://127.0.0.1:PORT` (loopback only).

## Connect

```sh
# Owner HTTP (admin scope), never log the Auth Token:
curl -X PUT "$HARNESS/api/bots/$BOT/messengers/sms" \
  -H "content-type: application/json" \
  -d '{"accountSid":"AC…","authToken":"…","phoneNumber":"+1555…","ownerPhone":"+1555…"}'
```

Or from a conversation: `chat_app_bots` with `action: connect`, `platform: sms`,
and the same four fields.

`ownerPhone` is stored as the owner and is the only allowed sender by default.
Set the Twilio number's SMS webhook to `{publicHttps}/hooks/sms/{botId}` if
the connect step could not set it (Cloud homes set it when a public https base
exists).

## Signature

Twilio's `X-Twilio-Signature` is checked against the **public https** webhook
URL (never the request Host). Unsigned or mismatched posts get 401.

## Tests

```sh
pnpm exec vitest run server/messengers/sms.test.ts
```
