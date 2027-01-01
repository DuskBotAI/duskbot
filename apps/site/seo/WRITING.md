# writing an seo page record

Every seo page is one JSON file in `seo/pages/<type>/<name>.json`. The templates (`seo/templates.mjs`) do the layout;
the record carries what is this page's own. Read one finished exemplar of the same type before writing:

| type | exemplar | what the page is built around |
| --- | --- | --- |
| pillar | `pages/pillar/agents-when-laptop-closed.json` | sections, optional comparison `table` |
| guide | `pages/guide/is-it-safe-to-let-ai-control-your-computer.json` | sections, optional `table`, optional `steps` |
| alternative, comparison | `pages/alternative/openclaw.json` | `verdict`, `compare` table with sources per row, `method` |
| integration | `pages/integration/gmail.json` | `app` (Composio toolkit + highlighted actions), `routines`, `asks`, `cannot` |
| use-case | `pages/use-case/email-triage.json` | `routine` (message, when, needs, sample output), `safeguards` |
| role | `pages/role/founders.json` | `day` table, `pack` of routines |
| routine | `pages/routine/weekly-calendar-preview.json` | `routine`, `knobs`, `fails` |
| glossary | `pages/glossary/always-on-ai-agent.json` | `definition`, `example` |
| tool | `pages/tool/always-on-cost.json` | `tool` (seo/tools/<name>.html + public/landing/tools/<name>.js), `method` |

## fields every record has

- `path`: the address, exactly as planned (seo/planned.json). `type`: the folder name.
- `title`: the browser tab and search result title, 30 to 65 characters, sentence case, unique. No " · Dusk Bot" needed.
- `nav`: the short name in sidebars and breadcrumbs, lowercase.
- `h1`: lowercase, like the site's headings, unique. Phrase it the way people search when that reads naturally.
- `description`: 70 to 160 characters, unique, sentence case. Says what the page gives the reader.
- `keyword` and `keywords`: from the plan; for the record only, never stuffed into copy.
- `answer`: the first paragraph, 40 to 80 words, answers the page's question directly and on its own. Lowercase like the site.
- `updated`: the day you last edited the page (YYYY-MM-DD), shown as "edited". The page also shows "sources read", which the build takes from the oldest `checked` date in `sources`: read them all again to move it.
- `shot`: a real screenshot of the app, by its name in `seo/shots.json` (`"routines"`), or `{ "id", "caption"?, "alt"?, "at"? }` to change its words or put it under the section with that heading (`"last"` for your last section). Without it the page gets the one `shots.json` lists for its address, if any. New screenshots go in `docs/readme` (the real app, demo data) and `shots.json`, then `python3 seo/art/shots.py`.
- `review`: `{ "status": "needs_review" }` when you draft it. Only the lead sets `approved`; only approved pages go out.
- `tags`, `connectors` (Composio toolkit slugs like `gmail`, `googlecalendar`), `related` (2 to 5 paths from seo/planned.json): these pick the related pages, the sidebar and the "see also" links the build adds under your sections until every page has three links from other pages' text (`seo/links.mjs`).
- `figures`: at most two drawn figures inside the article, see "figures" below.
- `art`: `{ "props": [one or two kit objects], "bubble": "a short line, 2 to 5 words" }`, plus `"logo": "<file in public/landing/art/logos without extension>"` for an app that has one there, or `"label": "Name"` for a neutral name tile (competitors: always a label, never a drawn mark). Kit objects: s-books s-button s-clock s-cloud s-coins s-computer s-key s-mailbox s-map s-mobile s-notebook s-palette s-parcel s-phone s-plug s-server s-signpost p-bag p-binoculars p-briefcase p-bubbles p-cap p-chart p-folder p-house p-laptop p-magnifier p-megaphone p-mug p-newspaper p-receipt p-shield.
- `og_line`: under 50 characters, lowercase, ends with a full stop; shown on the share card under the h1. A key page's hero is set by hand, by address (`seo/art/own-scenes.mjs`, `own-plans.mjs`, `own-search.mjs`); it takes only its `bubble` from here. Every other guide and comparison gets one composed for its topic (`seo/art/compose.mjs`): a "vs" address names both sides, words like `telegram`, `sandbox` or `not-working` in the address pick what is drawn, a list page shows the names in its table, and anything else shows `art.props`. Keep `bubble` under 26 characters with no price or limit in it (one with a digit is not drawn).
- Pictures for records on another branch: `SEO_FROM=<checkout> node seo/art/scenes.mjs`, then the two `render.py`. Commit `scene-picks.json` and `ahead.json` with them.
- `sections`: `[{ "h": "lowercase heading", "md": "markdown" }]`. Markdown: paragraphs, `- lists`, `1. lists`, `**bold**`, `` `code` ``, `[words](/address)`, `| tables |`, `> note:` callouts, and `[^3]` to cite source 3.
- `faq`: 2 to 4 `{ "q", "a" }` taken from how people actually ask (the plan's keywords, the Reddit phrasing in omb-ref/seo-research/03-keywords-competitors.md section 3). The build turns them into FAQPage structured data, so each answer must be true on its own and match what the page shows.
- `sources`: `[{ "label", "url", "checked" }]`. Dusk Bot docs as `/docs/...` with no date. Every outside source needs `checked`. Integration pages get their Composio source added by the build; do not add it yourself.

## voice (owner, 12 november 2026: "be more human and genuine, hit hard")

Write like a sharp friend who has done this, not a manual. Every record gets `"voice": 2` once it's written this way;
the build then holds it to the lint below.

- **Point first, proof second.** Each section opens with the takeaway in one bold line, then 2 to 4 short lines that
  back it up. Lead with the stakes: what it costs you, what you get back, what goes wrong if you skip it.
- **No claims about people nobody measured.** "Most people ..." needs a source mark in the same sentence, or it goes.
- **Short and active.** Sentences average under 17 words. Paragraphs stay under 60 words. "The bot files it", not
  "it is filed by the bot". "You", not "the user".
- **Real pain, real trade-offs.** The laptop that dies at 2am. The morning brief that never came. The weekend lost to
  VPS updates. Say when dusk bot is the wrong pick, and say it plainly.
- **Opinions where they're honest.** "Start with one bot, not five." "Don't hand it your
  bank yet." A little wit is fine; jokes that cost clarity are not.
- **Make it scannable.** Bullets for lists. A tiny table for comparisons. Any maths goes in a `text` code block, one
  step per line, never inside a sentence. Don't list every assumption in prose: put them in a short list.
- **No throat-clearing.** Banned (the build refuses them): it's worth noting, it's important to, please note, in
  today's, whether you're, in conclusion, furthermore, moreover, additionally, in order to, unlock, supercharge,
  seamless, game-changer, revolutionary, effortless, leverage, delve, robust, cutting-edge, empower, streamline,
  elevate, a wide range of, "this page", documented, establish, supplied. No hedging stacks ("may potentially").
- **No counts of bots, ever.** Not "2 awake on plus", not "start with three bots". Say "a good amount", "heavy workloads", "a few focused bots", "start with one".
- Lowercase body text and headings, like the rest of the site; titles and descriptions in sentence case. No em dash,
  ever. No hype. Every claim still comes from the facts files.

- **Hooks, not hedges.** Open with the moment it hurts (the client call you walk into blind, the flight email you trashed). Don't make every line a warning; one clear safety point per page beats ten "check it" reminders (the build flags more than six "check"s).
- **The Full access line is always these words:** "a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first."
- Example names should look like names people have (maya, theo, ines works once, not quessira or thessaline), and never repeat across pages.

## blocks that make a page useful

Use the ones that are true for the page and say something the body does not; leave the rest out. A page shows two at most.
With more in the record the template picks by kind (`EXTRA_ORDER` in `seo/templates.mjs`); `"blocks": ["worked", "mistakes"]`
chooses them yourself, in that order. Each is a record field the templates render with art.

- `quick`: `{ "steps": [3 or 4 short steps] }`, "try it in 2 minutes", rendered as illustrated cards.
- `worked`: `{ "intro"?, "before", "after", "before_label"?, "after_label"? }`, a before/after with clearly invented
  names and numbers (the page says so).
- `checklist`: `{ "h"?, "items": [...] }` or `decide`: `{ "h"?, "cols": [...], "rows": [[...]] }`, a quick decision aid.
- `mistakes`: `[{ "mistake", "fix" }]`, 2 to 4 real ones.
- `tip`: `{ "text", "careful"? }`, one line a pixel bot says beside the page.

## figures

A figure explains with a picture what words say slowly: who runs where, what happens with the lid shut, whose plan pays,
what a bot asks before doing. Its words are real text, so they show on a phone, in a screen reader and in the `.md`
version; the little scenes bring their own alt text. Two per page at most (the build refuses a third), and none that only
repeats a table. Every word in one is a claim, so the facts rules below hold.

`"figures": [{ "kind", "at", "h", ... , "note"? }]`

- `at`: the heading of the section it goes under, exactly as on the page, or `"last"`. The build stops when no heading matches.
- `h`: the line above it, lowercase, under 60 characters. `note`: one optional line under it.

| kind | its fields | use it for |
| --- | --- | --- |
| `places` | `items`: 2 to 4 of `{ "pic", "name", "text" }` | things side by side: where each one runs, what each bill counts |
| `pays` | `items`: 2 or 3 of the same, joined by a plus | parts of one bill |
| `route` | `items`: 2 or 3 of the same, joined by an arrow | steps, a handoff, where a message goes |
| `night` | `times`: 3; `rows`: `{ "pic": "laptop" or "cloud", "name", "steps": 3 of { "text", "on": true when awake } }`; `light`? 3 of `night`, `dawn`, `day` | the same hours, lid shut and in the cloud |
| `lanes` | `lanes`: 2 or 3 of `{ "mood": "go", "ask" or "stop", "h", "items" }` | what goes ahead, what waits for a yes, what stays off |

`pic` is one of laptop, computer, home, server, cloud, phone, chat, plan, bill, coins, work, file, notes, clock, mail,
parcel, shield, looking. Keep `name` under 26 characters and `text` under 70: on a phone each sits beside its scene.

Figures planned for pages whose text is still moving wait in `seo/art/article-art.json`;
`node seo/art/merge-article-art.mjs` copies them into the records and names any whose heading has changed.

## facts

- About Dusk Bot, use only `seo/facts/dusk.md`. If a claim is not there, leave it out.
- About an app's actions, use only `seo/facts/connectors/<toolkit>.json` (highlight action slugs that exist there).
- About competitors, use only `seo/facts/competitors.json`, citing the `source_url` of each fact you use with its `checked` date. Skip facts marked low confidence or unknown. Say "as of 12 november 2026" where a price or status could change.
- About AI vendors' own features and terms, use only `seo/facts/vendors.json` the same way.
- Never invent: features, numbers, users, ratings, testimonials, measured results, quotes, dates. Example outputs are allowed only where the template labels them as examples, and must use made-up names (sam, priya, acme).

## ai plan pages (`plan-price`, `plan-limits`, `plan-choice`, `plan-tools`)

Every price, limit and date on `/ai-plans/...` comes from `seo/facts/plans.json`. Never type one into a record.

- `{{claude.pro.month}}` prints a value; `{{claude.facts.weekly}}` and `{{claude.models.opus.in}}` work the same way. Sums: `{{sum a b}}`, `{{diff a b}}`, `{{ratio a b}}`, `{{year12 claude.pro}}`, `{{save claude.pro}}`, `{{job claude-opus-5-6 coding}}` and the rest of `FN` in `seo/plans/data.mjs`. A value nobody published stops the build.
- `[^claude-pricing]` cites a source by its name in `plans.json`; the build numbers it and dates it. No `sources` field.
- a section's `show` draws a table from the data (`seo/plans/template.mjs`): `plans`, `versus`, `facts`, `value`, `credits`, `breakeven`, `rates`, `seats`, `changes`, `calc`.
- `holds`: when words say "half", "the same" or "twice", add the two sums that make it true. If a price breaks one, the page fails the gate until its words are rewritten.
- a price goes in digits and tokens, a rule goes in the vendor's own words (`facts`).

Refresh, once a day (needs `NIMBLE_API_KEY` or `~/.config/nimble/key`):

```sh
node apps/site/seo/plans/refresh.mjs --json        # add --dry-run to write nothing
```

Exit 0: all read, nothing changed. 10: prices changed, commit `plans.json`. 20: something is held or a page failed; what was read is still written, and `held`, `failed` and `rewrite` in the JSON say what a person must look at. 1: it broke, nothing written. A changed price needs two reads that agree; a jump over half is always held. Run one at a time. New value: add it to `plans.json` with `checked: null`, a `read` pattern (one captured number) or a `quote`, then run the refresh.

## pages that compare products or explain a command

Facts about products, models, coding agents and commands live in `seo/facts/products.json`, `models.json`, `agents.json`, `commands-coding.json` and `commands-assistants.json`, each value with its source and the day it was read. Any record may name one, so one correction fixes every page (`seo/facts.mjs`):

- `{{products.claude.context_window}}` prints it. `{{plans.claude.pro.month}}` prints a price from `plans.json`: never type a plan price. The mark prints its own currency sign: write `{{plans.claude.pro.month}}`, never `$` in front of it.
- `[^agents.codex.sandbox]` cites the page it was read from.
- `{ "fact": "agents.sandbox", "of": ["claude-code", "codex"], "label": "sandbox" }` is a whole table row, sources included.

A flag that removes a safety check comes after its risk, with the safer way beside it. "from the docs" or "from claude --help on macos" is said only when true. dusk bot is named once at most, with "we make it" and its limit.

What an independent reviewer had to correct on the first 17 pages, so do not repeat it:

- **Look at the other side before you call something exclusive.** ChatGPT also has an Excel add-in, OpenCode also takes a Claude plan, Claude also connects to Outlook on a personal account. Before "only x can" or a reason to pick x, open the other maker's page for the same feature. If both have it, it is not a reason.
- **State a training default in the maker's own terms**: opt-out or opt-in, per plan, as its pricing table words it. "only with your permission" was wrong for Claude: its pricing table says opt-out on free, pro, max and ultra.
- **Give the limit that decides the choice**: which plan, which country, what age, how many minutes or files, which operating system or chip. "on paid plans" is wrong when the cheapest paid plan leaves it out.
- **Grok's plans are Plus, Premium, Super and Ultra, under The X Subscription.** Call the $30 one "the X Subscription's Premium plan". X Premium is an older plan from X that new customers can't buy.
- **Say when a plan pays extra.** If a model or feature runs on paid credits for some plans, name those plans.
- **The risk comes before the command** that skips a permission, every time it appears, and so does the way to limit it (no internet access, a throwaway machine).
- **A cited page must say what it is cited for.** Open it and find the line.
- **Say where the data is kept and whether it trains models**, in the same place, whenever a page helps someone choose an ai: DeepSeek and Kimi keep it in China, Manus in the US and Singapore. Read it in the maker's privacy policy, not from memory.
- **Age and country limits** of the feature the page recommends, not only of the product.
- **Charges outside the plan**: features billed in credits even for subscribers (a cloud review, some models, runs after a free allowance), with the usual amount if the maker gives one.
- **What the tool can delete or change without asking**, at its default setting, and whether a deleted file can come back.
- **Who can message a bot when a list is empty.** For every allowlist, say what an empty one means: nobody, or everybody.
- **What runs without asking on a fresh install**, not only in the mode the page is about: Claude Code's terminal starts in auto mode, OpenClaw runs commands on its own computer without a prompt.
- **Third-party add-ons**: name who makes it, say it is not the vendor's, say what passes through it (prompts, code, keys, telemetry), where it keeps a key, and warn about look-alike packages.
- **What deleting or reinstalling does to saved chats**, memory and settings, whether there is an undo, and what the tool deletes by itself after some days.
- **Who a stranger's message reaches** when a routing id is misspelled, a rule does not match or a list is empty: the default agent, everybody, or nobody.
- **Whether a container or sandbox still has open internet.** Isolated files are not an isolated network. Say it, and how to close it.
- **Whether setup or the tool sends diagnostics or usage data**, to whom, and the switch that stops it.
- **What a flag or a clean-up can lose** that git does not hold: ignored files such as `.env`, uncommitted edits, a worktree's own files.
- Never call anything grok bot's with "own" after it (a repo test refuses the phrase), and never write "nothing to report".

`node seo/factory/gate.mjs <record>` must print `gate: ready`: it runs the check below with a 20% likeness limit, plus these rules.

## pages in other languages

German, Brazilian Portuguese and Japanese pages are in `seo/languages/<lang>/<name>.json`, apart from `seo/pages`, so the daily loop never rewrites them. Each is written for that reader, not translated. `en` names the english page it pairs with; the build adds hreflang to both. Prices are named the same way (`{{claude.pro.month}}`), and what a buyer in that country sees is under `local` in `plans.json` (`{{local.de.chatgpt.plus.month}}`), read every day from that country. Never write that two prices are equal or one is half the other: print the sum (`{{ratio a b}}`). `{{tax a 10}}` adds a tax, `{{yen a 160 10}}` is a worked yen example whose rate the page must state. The labels around a page are in `seo/languages/words.mjs`. Only `"review": {"status": "approved"}` goes out, after one reader checked the language and another the facts.

`node build-pages.mjs ../.. && node seo/languages/check.mjs` must print `all checks pass`.

## claims the build refuses

Never imply that an AI vendor endorses, approves or partners with Dusk Bot, and never call any AI free or unlimited (the
list is `SUBSCRIPTION` in `seo/quality.mjs`). Plain wording about using the AI subscription you already have is fine
(owner, 2026-11-12). Pages about vendor terms state what the vendor's own page says, dated and linked, and tell people to
check their provider's current terms.

## check

```sh
node seo/check.mjs seo/pages/<type>/<name>.json
```

It must print `all checks pass`. It checks lengths, required fields, words of the page's own (shared template text does not count), placeholder text, em dashes, the words above, links, dated sources and how close the page is to every other page (over 40% alike fails, over 25% warns: rewrite until there is no warning for your page).
