# The desktop first run as a funnel

What a brand-new person meets in the desktop app, where they hesitate, and how the run was reshaped (November 2026). The
code lives in `src/components/onboarding/` (`WelcomeFlow.tsx` orders it, `funnel.ts` decides the steps). The end-to-end
check is `scripts/smoke/flows/onboarding.mjs --path mac|cloud|server`.

## The job

The first run has one job: get the person to the first useful bot reply (the "wow") with as few decisions as possible.
For people who want their bots running 24/7, it also has to make buying dusk cloud quick and calm. It is a Persuade
surface that has to feel like Operate: short, quiet, nothing to read twice.

## Now: the hello, signing in, one AI choice, then Dusk speaks first

About 40% of sign-ups never sent a message, 128 people went on with no Mac permission granted, and almost half of Claude
sign-ins were cancelled. The desktop first run is now three screens before the chat (it was up to seven: welcome,
account, place, AI, bring, phone, permissions; for a while it was two, with the account asked later in the chat, which
read as a missing step: "shouldnt it be sign in after the get started??", 2026-11-26):

1. **Hello** ("Meet dusk bot", Get started). The free model downloads at the server's start (`DUSK_PREINSTALL_FREE_BACKUP`)
   and, once ready, gets one test message while the hello shows (`free-warmup.ts`), so its first answer is warm.
2. **Sign in** (`AccountStep.tsx`, "Sign in to dusk bot"): Google or Apple in the browser, or an emailed code, with the
   terms line under it (signing in is the consent; usage events wait for it, see below). Gone for someone already signed
   in (an account handed over from the website, or one from before), read again while the hello shows. Where the
   install works without an account, a quiet **Continue without an account** sits in the top corner; whoever takes it
   gets the later in-chat ask (`SignInPill`, `CloudSignInLine`). `DUSK_REQUIRE_ACCOUNT=1` shows no way past it. A replay
   of the welcome from Settings never asks (`accountDue` in `funnel.ts`).
3. **Connect your AI** (`AiStep.tsx`), shown only when nothing of the person's own is signed in on this computer. When an
   AI of their own is (Claude, ChatGPT or any other, the best one by the shared ranking, unless its test message went
   unanswered), the run goes from the sign-in straight to Dusk's chat: the AIs found here are marked as the person's own
   on this computer's server in the background (`PATCH /api/instances/:id { chosen: true }`, `autoConnects`), and Dusk's
   first chat runs on the best one where it would otherwise start on the free model (owner, 2026-11-26: "if
   claude/chatgpt connected we just move forward normally after login"). Read while the hello and the sign-in show; a
   run on its way to dusk cloud keeps the step, where the cloud is made meanwhile.

   The step itself (the owner: "why not just ask to connect instead") always shows the grid's eight AIs, in the Connect
   an AI dialog's order (ChatGPT, Claude, Grok, Antigravity, Cursor, GitHub Copilot, OpenRouter, Local model), then More
   providers or use an API key. A fresh install lists all eight (the server's `DEFAULT_FLEET`), and each connects in
   place with one tap, installing first where it needs to. A card the server doesn't list (switched off in Settings, or
   an older saved setup without it) still shows: its tap brings a switched-off one back (`hidden: false`) and opens its
   connect, and opens every other provider otherwise. (The 5-card shots of the first version came from the fake-engine
   verification server, which only lists the engines it fakes; a real install showed all eight.) Every AI already signed
   in here is connected the moment the step opens and leads the grid with a soft green fill (`foundFirst`). **Continue**
   is ready as soon as anything is connected; with nothing connected it goes on with the free model and a quiet line
   says "Your bots use the free model until you connect one." While the free model downloads Continue waits; with no
   free model coming, **Set up later** goes on.

Then the chat: Dusk says one message and shows one question card, "What should we start with?", with three first jobs
fitted to what is connected (`introAsks`: Summarize my inbox, What's on my calendar today?, Help me plan my week, Watch
a price for me, Research something for me) and a "Something else" field. Whatever is picked is sent as the person's
first message; the card and the setup chips go as soon as they write anything.

Everything else is raised when it is needed, never as a step: dusk cloud
(the Try cloud chip, the sidebar, and `LateCloudPlan` for a plan bought later), what other AI apps hold (the chip, then
Settings > Import), the phone (the chip), apps (the chip and connector cards), and the Mac's permissions
(`ScreenAccessNotice` when a computer job first needs one). A run already on its way to dusk cloud (a saved checkout,
or an account that owns a cloud) keeps the checkout and the cloud being made after the sign-in: hello, sign in,
checkout, AI, making.

The phone app's first screen already offers signing in as one of its three ways in (scan, sign in, a code), and the web
app is opened from an account or a server that is already signed in, so neither had the ordering problem.

Usage events: the desktop's main process (`electron/product-events.mjs`) keeps and sends nothing until the app first
signs in and drops any event from before that moment, so the hello's and a skipped sign-in's `onboarding_step` events
never leave the computer; the phone sends nothing unless its switch was turned on.

A first run saved on a screen that is gone (place, bring, phone, permissions) resumes on the AI choice
(`knownBeat`, `resumeBeat`); `WELCOME_VERSION` is unchanged, so nobody who finished is asked again.

Analytics: `onboarding_step` keeps its step ids (`welcome`, `ai`, and `account` / `checkout` / `making` where they
show); `onboarding_ai` `{ action: connected | free | later }`; `onboarding_starter` `{ task: inboxSummary | today
| week | price | research | own }` for what the first message was.

## Before (as shipped up to 2be8b8cbc)

| # | Screen | What the person sees and feels | Friction and drop-off risk |
| --- | --- | --- | --- |
| 0 | Account gate (packaged app, before the app) | "Sign in to dusk bot": Google, Apple, X or an emailed code | A wall before any value, the biggest drop-off risk in the whole run. The gate is gone (see "The account comes when something needs it"); the account step inside the funnel stays. |
| 1 | Welcome | "Meet dusk bot", one line, "get started" | One click that decides nothing. Pleasant, but it costs a click and a screen of patience. |
| 2 | Account (only when not signed in yet) | The same sign-in again, inside the funnel | Before the person has chosen anything, they're asked who they are. |
| 3 | Where should your bots live | This Mac (free), dusk cloud ("from $20 a month", hard-coded), own server | The cloud price was a fixed string, not the offer, and the trial wasn't shown. |
| 3a | This Mac's sheet | "dusk cloud runs your bots 24/7 / they stop when it sleeps" with the price | Good and kind. Kept as the owner wrote it. |
| 3b | dusk cloud | An in-app buying sheet over the funnel: sign-in again if needed, a plan list, then a checkout in the browser, then back | A sheet inside a funnel inside the app, then a browser, then the sheet again: three surfaces for one purchase. Closing the sheet left the person on step 3 with no trace of what happened. |
| 4 | Connect an AI | A grid of AIs, the free model, "set up later" | Fine. Its line didn't know a cloud was being made. |
| 5 | Bring what you already use (this Mac) | What other AI apps left here, and the prompt for AIs online | Optional and quiet; the memory import is a real differentiator. |
| 6 | Phone (behind a flag) | QR code | Hidden. Asking for a phone before the first reply would cost people. |
| 7 | Making your cloud (dusk cloud) | Progress, then the cloud's chat | Then a second "welcome to dusk cloud" covered the cloud's chat: a second onboarding right after the first. |

## After

**This Mac:** welcome → account (Skip for now) → where bots live → this Mac's sheet → connect an AI →
bring what you already use → the chat, where Dusk greets you and the first reply comes. The chat opens with its message
box focused, and once Dusk has an AI to think with its follow-up ends with two first jobs to tap ("Keep an eye on my
day", "Set up a bot for my inbox", `INTRO_ASKS` in `src/components/HelperSetup.tsx`), each sent as the person's first
message, before the setup chips.

**dusk cloud:** where bots live → **Continue in your browser** (account, plan and checkout happen there) → making your
cloud → the cloud's own first run: connect your AI there (skipped when one came along already), then this computer's bots
when it has some to move (the existing bring step), then the cloud's chat. This computer's AI grid never shows on this
path. An account counts as having dusk cloud once it has a purchase, a cloud being made or ready, an active paid plan of
its own (not a team's) or a trial in progress (`cloudOwned` in `src/components/onboarding/funnel.ts`); the run switches
to it from any step as soon as the account says so, and back to this computer's run if the plan goes before the cloud is
there.

**Own server:** where bots live → the one install line (unchanged).

| # | Screen | Why it is here, and what changed |
| --- | --- | --- |
| 1 | Where should your bots live | The first screen on the desktop app is now the first real question. The hello moved onto it (the animated mascot plus "A team of bots that does real work for you. You can move them any time."), which removes a screen and a click. dusk cloud's tile shows the live offer: "N days free" as its tag and "Then from $X/month + tax." under it, or "From $X/month" when no trial is offered. The price is shown before anything is asked for. |
| 1a | This Mac's sheet | Unchanged, as the owner wrote it. "Use dusk cloud" there goes to the same browser step as the tile. |
| 2 | Account | Still in the run, right after the welcome, for anyone not signed in yet (`AccountStep.tsx`): Google or Apple in the browser, or an email. **Skip for now** sits in the step's footer under the sign-ins at full strength (not in the top corner, where Windows draws its window buttons). While a browser or magic-link sign-in is under way the step shows "Waiting for your browser" with **Continue without an account** beside it, which goes on and leaves that sign-in to finish in the browser; a sign-in that lands moves the run on by itself, and the app reads the account again whenever its window comes back to the front, so a missed change still counts. A browser that didn't open goes back to the sign-ins. An install that requires an account (`DUSK_REQUIRE_ACCOUNT=1`) shows no way past it. |
| 2c | Continue in your browser (dusk cloud) | The app calls `continueInBrowser({ kind: "upgrade", source: "app_onboarding", move: "computer" })` (`src/lib/account-intent.ts`). Signed out, the browser signs up or in and lands on the plans; signed in, a one-time handoff opens the plans already signed in. This screen is the calm waiting state: what is left ("Create your account, pick a plan and check out", or "Pick a plan and check out" once signed in), a pulsing "Waiting for your sign-in / checkout" line, **Open the page again**, a small, light **Use this Mac instead** text link (which lets go of a sign-in still waiting) and **Back**. No price line here: the price is on the place step and on the page asking for the money. It moves on by itself when the payment shows on the account (main's watch, a re-read every 6 s and whenever the window comes back to the front) and brings the app to the front. The app-wide "Continue in your browser" sheet stays closed during the first run because this screen is that state. |
| 3 | Connect an AI | On dusk cloud it says the cloud is getting ready, so the wait is used for something. There is no way back to a purchase that is done. |
| 4 | Bring what you already use (this Mac) | Kept: it is optional, quiet, and the memory import makes the first reply better. |
| 5 | Making your cloud (dusk cloud) | Unchanged. When the cloud is ready the app opens it, and now marks its onboarding with `cloud-welcome-done` (`electron/cloud-welcome-carry.mjs`, the same idea as `welcomeForServer` for servers). It does the same when the website's "you're all set" deep link (`duskbot://cloud`) opens it. The person lands in a working chat. The one useful part of the cloud's own welcome, connecting an AI, already happened in step 3 while the cloud was made. |

### Principles applied

- **Fewest steps to the first reply.** On the desktop, this Mac path went from 4 screens after the gate (welcome, place,
  AI, bring) to 3 (place, AI, bring). dusk cloud went from welcome, place, sheet (sign-in, plans, pay), AI, making and
  a second welcome to place, browser, AI and making.
- **Price before money.** The dusk cloud tile shows the live offer (the trial and the price after it) before anything
  is asked for, and the plans page in the browser shows it in full. Nothing is charged in the app.
- **Trial framed simply.** "7 days free" as the tile's tag, with "Then from $15/month + tax." under it.
- **Trust at the right moment.** The account is asked for only once it is needed (this Mac's sync, or buying). Paying
  happens on the payment provider's page, not in the app.
- **No dead ends, easy back-out.** Every step before payment has Back. The browser step has Open the page again and Use
  this Mac instead. A browser that didn't open says so and offers the page again.
- **Kind upsell.** dusk cloud is offered on the first screen and once on this Mac's sheet, never again in the run.

## Analytics

Sent through `track()` as `app_action` events while "Help improve dusk bot" is on. It is on by default in the desktop
app (an opt-out); its one line sits at the foot of the place step, and Settings has it too (see `docs/analytics.md`):

- `onboarding_step` `{ step, path?, ms? }`: each screen shown, the path (`mac` / `cloud`) once picked, and the time
  spent on the screen before.
- `onboarding_place` `{ choice: mac | cloud | server }`
- `onboarding_mac_sheet` `{ action: open | mac | cloud | close }` (as before)
- `onboarding_checkout` `{ action: open | again | mac | paid, outcome? }`
- `onboarding_cloud` `{ action: bought }`
- `onboarding_account` `{ action: signed_in | skipped }`
- `onboarding_ai` `{ action: connected | free | later }`
- `onboarding_permissions` `{ action: continue | later, granted }`: the Mac permissions step, last on this Mac, and how
  many of Accessibility, Screen Recording and Notifications were on when the person left it.
- `onboarding_completed` `{ reason, at, path? }`

The admin's Product page has a **desktop first run** table (`apps/dashboard/server/admin/product.ts` `appFirstRun`):
the people who reached each screen per path, their share of the first screen, and the median time on the screen before.
Replays are left out.

## The account comes when something needs it

The installed app no longer opens on a sign-in gate (`electron/account-gate.mjs`: `accountGateRequired` is true only with
`DUSK_REQUIRE_ACCOUNT=1`, for an install that must have an account). The funnel still offers an account right after the
welcome (step 2 above), and it can always be skipped there.

- **dusk cloud:** the account is made or signed in to in the browser, as part of the checkout (`continueInBrowser` with
  the upgrade intent bound to the app's device sign-in). Approving the app on the website goes straight on to the plans;
  that approval also counts as the account's first run, so the website doesn't walk the person through its own
  onboarding first (`apps/dashboard/src/pages/DeviceApproval.tsx`). The app signs itself in when the approval lands and
  notices the payment by itself.
- **This Mac:** no account at all for local use. Anything that needs one asks at that moment, in the browser
  (`continueInBrowser({ kind: "signin" })`: the You menu, Settings, the cloud notice, a server's link). Paid features that
  need an account (X research, pages) say they aren't offered rather than waiting.
- **Own server:** the install line waits on a browser sign-in where it needs one, and makes itself after it.

## Kept on purpose

- **The website's "continue as <email>?" on an app handoff.** It shows only when an app that is already signed in opens
  a website page in a browser that isn't. The one-time link is minted by the app's session and isn't bound to the
  browser, so this click is what stops a link someone else minted from signing a browser into their account
  (login CSRF; `redeemHandoff` in `apps/dashboard/server/auth/index.ts`). A new person never sees it any more: signed
  out, the app uses its device sign-in, which has no such step.
- **The bring step** stays on this Mac's path. If the numbers show people stopping there, move the prompt for AIs online
  into Dusk's first chat.
