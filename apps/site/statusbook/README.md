# the status pages made from data

About 2,000 services, each read from its company's own status page. Family `status` of the catalog (`../catalog/README.md`).
The older pages (`/is-claude-down` and its kind, `../status/`) stay as they are and stay the page for their service: `/status/claude` goes to them.

| address | what it is |
| --- | --- |
| `/status/all` | all of them: search, what is broken now, groups, the ones people ask about most |
| `/status/all/<group>` | one group, such as games: what is broken in it, which ones broke most and least in 90 days, all of them by name |
| `/status/<service>` | how it is now, part by part, 90 days, months, when it breaks, past notices, a check from the visitor's side |
| `/status/<service>/<part>` | one part, only when at least 3 notices name it and not all of them do |
| `/status/<service>/<2026-11>` | one month, only with 3 notices (or 2, one of them major) and when the whole month is on record |
| `/status/<service>/<2026-11-25-title>` | one notice, only when the company wrote something of its own and it was major or lasted 45 minutes |
| `/status/<a>-vs-<b>` | two rivals people choose between (`pairs.json`), only when both lists cover 60 of the 90 days and hold 5 notices together |
| `/status/compare?a=github&b=gitlab` | two side by side; one address for search engines |
| `/status/<service>.json .xml .svg .ics`, `/status/all.json` | data, rss, badge, calendar of planned work |

`plan.js` holds the rules (`RULES`) and how a page is scored (`SHARE`): searches a month for "is x down", "x status" and "x outage" times a small share.
About 210 services have measured numbers (`asked: 1`, US, DataForSEO, December 2026); for the rest `vol` is worked out from how well known the name is, so it is a rough order and not a count.

## what we say and what we do not

- We read the company's page. We do not test the service and take no reports. An answer older than twice the time between two checks stops saying "up", and every page prints how old its answer is.
- A feed that lists only problems can never give "up", only "no open notice".
- An open notice with no word for a week no longer counts in the answer; the page says so.
- "down" needs half of the parts down. "having trouble" needs a third with trouble, or a critical notice with a tenth. Less is "mostly up".
- Names only, no logos.

## files

`formats.js` reads each kind of feed, `reader.js` runs it in a thread of its own, `book.js` asks and stores, `facts.js` counts, `plan.js` picks the pages,
`words.js` writes the sentences, `draw.js` the pictures, `render.js` the pages, `index.js` ties it together. `services.json` is the list: one line in `sources`
for each feed (`k` kind, `h` host, `x` what else its address needs, `t` how often: 1, 2 or nothing), one in `services` for each page. `only` limits a service to some
parts of a shared feed (`group:Fortnite` for a whole group).

## asking the feeds (`BUDGET` in book.js)

The 150 most looked for feeds every 6 minutes, the next 500 every 40, the rest every 8 hours. One with an open notice, or that is down, every 5 minutes when it is among the 500 most looked for, otherwise every 30.
Opening a page whose answer is older than 5 minutes asks again at once (20 such a minute at most) and the page picks the new answer up by itself.
Most feeds sit with one provider, which also answers the live `/is-claude-down` pages from the same server address, so these hold for everything above, long lists and opened pages too:

- at most **1 request a second** in total and one at a time for each provider (`statuspage`, `betterstack`, `instatus`, `statusio`, or the company's own host), with `If-None-Match`;
- openai, claude, perplexity, replit and mistral are never asked here: the older pages ask them every minute, and their answers are taken from `ai-status.json`;
- on a 429, or a 403 from a page that was open to us, the whole provider rests for 30 minutes, twice as long each time up to 6 hours, and goes on slower after it. When the older pages are turned away, their provider rests here for an hour, so they get through first.

The rhythm needs about 0.95 requests a second, up to 1.3 with many visitors, so at busy times everything is asked up to 30% later, and all of it alike. `node statusbook/tools/load.mjs <copy of the data> 30` counts it from the outside.

A company that changes a title or the name of a part changes an address. The old one is kept in the feed's file (`moved`) and leads to the new one.
The long list only when something moved (10 minutes apart at least) and once a day. Errors double the wait, up to 6 hours; `Retry-After` is kept.
Statuspage's robots.txt asks crawlers to stay out of `/api/`. We read those addresses because the company's own `/api` page offers them to programs. History pages are only read where robots.txt lets us.
`DUSK_CATALOG=still` asks nobody.

## first data

Never on the production server.

```sh
node statusbook/tools/build.mjs <folder>/status        # about 25 minutes; can be stopped and started again
node statusbook/tools/deepen.mjs <folder>/status       # older notices in full, from each company's own page for them; an hour or more
DUSK_CATALOG_DIR=<folder> node catalog/audit.mjs status
rsync -rlpt <folder>/status/ contabo:/var/lib/dusk-catalog/status/incoming/   # step 8 of the catalog's runbook (the very first copy: step 2)
```

`<folder>/status` holds `s/<feed>.json` (parts and notices of each feed) and `state.json` (when each was asked). Data older than a few hours is fine:
the first round of checks takes about half an hour, the most looked for first, and until its turn a page says it cannot tell. A new service: add its two lines, run the build with `--only <id>`, copy that one file.
`node statusbook/tools/find.mjs` looks for companies we do not read yet; its head says how the list is judged before anything of it is used.
`node statusbook/tools/bots.mjs` redraws `bots.json` when the mascots change. Tests: `node --test statusbook/test/*.test.mjs`.
