# the catalog: pages made from data

Holds up to 100,000 addresses (`/status/...`, `/models/...`, `/mcp/...`) that are made when somebody asks, from data on disk.
Nothing here is written into `public/`. Every address works for a visitor from the first day. Whether Google may index it is
a separate state: `stock` or `released`.

## a family

A folder beside this one with an `index.js`. Its place is in `config.js`. The shortest example is `fake/index.js`.

```js
export function createFamily({ dataDir, siteData, siteUrl, page, asset, state, log, now }) → {
  id,                       // as in config.js
  start({ poll }), stop(),  // may be async. poll false: load what is on disk, ask nobody, write nothing
  health(),                 // { ok, updatedAt, note }. a new updatedAt makes the sitemaps again, ten minutes apart at most
  owns(path),               // cheap, no disk
  render(path, { state, query, wantsMarkdown }),
                            // null (404), { redirect: '/new' } (301), or
                            // { title, description, body, canonical?, head?, jsonLd?, styles?, scripts?, kind?, card?, markdown?, status?, updatedAt, cacheSeconds?,
                            //   connect?: ['https://github.com'] (the only outside addresses this page's script may ask) }
  list(),                   // every address worth making: { path, score, family, updatedAt, group }
  former?(path),            // the addresses this page had before; they answer with a redirect, and the page keeps their release
  files(path),              // null or { type, body, cacheSeconds? }: its json, svg, rss, ics. never indexable, any site may read them
}
```

- `siteData` is the folder of the site's own files (`ai-status.json`), to read only. The daily job has none: it is `null` there.
- `asset('models.css')` gives the address of a file in the family's own folder, with its content hash in it. Put those in `styles` and `scripts`.
- `page()` is called for you with what `render` returns: header, footer, fonts, canonical, share tags, robots. `kind` is extra classes on
  `<main>`, `card` is `home`, `status` or `{ wide, alt }`. Text in `title` and `description` is escaped for you, `body` and `head` are not.
- The site's content policy forbids inline styles (`style="..."`, `<style>`) and inline scripts. Use classes, svg attributes and files.
- Each family runs in a thread of its own (`worker.js`) with its own memory limit (`heapMb`), no environment and the site's data folder
  `DUSK_CATALOG_DIR/<id>/`. A page that takes over 4 s ends the thread; it starts again by itself. Never hold it with long loops: slice them.
- Data files must be readable by everyone (mode 0644): the daily release job runs as another user. Write to a new file, then rename.
- Try it: `DUSK_CATALOG_FAMILIES=models DUSK_CATALOG_DIR=<folder> DUSK_STATUS=still PORT=4801 MONGODB_URI= node server.js landing`.
  A query string never changes what is indexed; it is only passed to `render`.

## switches

| what | how |
| --- | --- |
| off while it runs | `echo "why" > $DUSK_CATALOG_DIR/STOP`: within 5 s every address here answers 503 and the waves leave the sitemap. delete the file to go on |
| off for good | `DUSK_CATALOG=0`, or no `DUSK_CATALOG_DIR` (tests, a server started by hand): as if it never existed |
| ask nobody | `DUSK_CATALOG=still` |
| how it is | `/catalog/health.json` |

## what is released, and who decides

`release/released.json` in the data folder says which addresses are released and in which wave. Only `release.mjs` and the daily job
write it, one at a time. The site reads it again within 5 seconds: no deploy, no restart. It is not in git.

`loop.mjs` runs once a day after the seo loop (`seo/loop/daily.sh`), when `DUSK_CATALOG_DIR` is set in the loop's environment. It looks at up to
300 released pages in Google's index, never past 1,800 looks a day together with the seo loop (Google allows 2,000), and decides for each
family by the numbers in `pace.json`:

| what it does | when |
| --- | --- |
| wait | the pages or the last wave are younger than 7 days. A wave of under 10 pages, like a few made by hand, does not count |
| hold | too few pages looked at, or between the lines |
| grow | Google has 60% of those looked at and has shown 10%: a new wave of 30% of what is out, 50 to 1,000 pages |
| shrink | under 20% of the pages 28 days and older: the ones Google does not have and never showed go back |
| back for silence | the feed of a released service, part or comparison has not answered for 3 days: back into stock, and out again into its old wave once it answers. Only a feed that was asked and failed counts. Many at once, in all or at one host of status pages, is taken for our own fault or a refusal: those are not moved and a person is told. What a person took back stays back |
| call a person | more than 5% of the released status pages cannot tell how things are now. The site's own health answer (`/catalog/health.json`) says how many it is, and calls itself ill from 25%, half an hour after a start, and names a host that asked us to wait |
| stop everything | clicks on our main pages, or the whole site's impressions, fall far under their usual days, or `MANUAL_ACTION` is there |

No status page about how something is now goes out without a fresh answer of its feed. Months and notices are about the past and need none.

The rules for a page (how many notices, how many days on record, how new its models are) decide only what may go out. Once it is out it keeps its address, answers 200 and stays in its
wave's sitemap, and says what is true by then ("too few notices to tell"). The notices a released month or notice page is about are kept past the 400 days, in `kept` of the feed's
file. Only when what it was about is gone does it lead elsewhere, with a 302, as it may come back.

**What a later wave is made of** (`batch` in `pace.json`): never a list, always these rules. No page under the floor of expected visits a month goes out; the floor goes 3, 1, 0.5, 0.2, one step
with each batch of a family, a week apart, and never lower: batches then get smaller, and the report says how many pages wait under it. At most 8 parts of one service go in a batch, only the better one
of two that mean the same ("images" and "image generation"), and none whose name says a word twice. Weak kinds (single months, single notices, model sellers) wait until Google has 60% and has shown 10% of the ones of that kind that are out, of at least 10 looked
at. A weak kind with none out sends 10 ahead, or it could never show anything. When the floor leaves less than the wave may hold, the wave is smaller. How many batches a family has had is in `batches.json` in
the private state folder; when that is lost it starts at the top again.

A family's first wave is always made by hand. A stop writes `release/HOLD` and stays until a person runs `--go`. It does not take pages back.
**Google's manual actions cannot be read through its API.** A person who sees one puts its words in `~/.local/state/dusk-seo-loop/catalog/MANUAL_ACTION`.
The daily words are in `catalog/report.md` in that private state folder, with a copy of the release file.

## when something big breaks

A released service whose company has an open notice it rates major or critical itself, begun in the last 3 days and moved in the last one (`loudest` in `statusbook/facts.js`):

- its page says so in the title and the description, with the time it began, so that both stay true when they are read later. Closed, old or without a fresh answer: the usual ones are back.
- it stands on top of `/status/all`, and its line in the wave's sitemap has the exact time of the last word instead of the day, for 2 days.
- IndexNow hears of it from the site itself within minutes (`news.js`): once when it opens and once when it has stayed closed for 30 minutes, never more for one notice. At most 4 a day for a page and 100
  in all, 30 of them kept for what is over, the most looked for first; the daily job has the other 400 of the 500 a day for pages made from data. Written pages that a deploy changed are told of by `seo/jobs/indexnow.mjs` and do not count here. What was told is in `status/news.json`, written before it is sent.

Only dusk.bot does the last one: `deploy.sh` sets `DUSK_CATALOG_NEWS=1` for it, never for the preview. `release/HOLD` and `STOP` hold it too. To switch it off for good, set `news.per_day` to 0 in `pace.json`.

## what search engines are led to

Tens of thousands of pages wait in stock with `noindex`. Each one a crawler opens is one it does not spend on a page that matters. So the engine looks at every link to
a page made from data before a page goes out (`quiet` in `host.js`), whatever the family wrote:

- to a released page: followed;
- to a stock page: a released page may lead to 4 of them, its closest neighbours. The others say `nofollow`, and a stock page leads to no stock page at all;
- with a question in it, or to a file: always `nofollow`. The search and "more" on `/mcp/servers` run by script.

How it was checked, 29 december 2026: `DUSK_CATALOG_DIR=<folder> node catalog/crawl.mjs --steps 4` goes the way a crawler goes, from the 2,000 pages of wave 1 through every
link that does not say `nofollow`. Of 110,000 stock pages it meets 3,445 and then stops. Without the rule it met 29,435 after two steps and went on. `nofollow` is a hint
to Google, not a lock: look at the crawl numbers in Search Console a week after a family goes up.

## runbook

Not done yet on the server when this was written. The steps on the server need the owner's yes.

**1. Before the first deploy**, as root on the server, once. The site runs as root and fills the folder; the loop runs as `agent` and writes `release/`:

```sh
install -d -m 755 /var/lib/dusk-catalog
install -d -o agent -g agent -m 755 /var/lib/dusk-catalog/release
```

**2. First data.** Build it on the Mac or Oracle, never on the server, into one folder `<data>`:

- status: `node statusbook/tools/build.mjs <data>/status` (about 25 minutes, see `statusbook/README.md`)
- models: a few seconds with `node models/refresh.mjs <data>/models`. The first set, made on 29 december 2026, is copied as it is, so the price history starts that day

Hold each against the site with `DUSK_CATALOG_DIR=<data> node catalog/audit.mjs status` (or `models`). Then copy it while the site is not using the folder: before the
first deploy, or with a `STOP` file in place. Copy models once only: a second copy puts the price history kept on the server back to the old one.

```sh
rsync -rlpt <data>/status/ contabo:/var/lib/dusk-catalog/status/
rsync -rlpt <data>/models/ contabo:/var/lib/dusk-catalog/models/
```

The Mac's own `rsync` knows no `--chmod`, so files must be 644 and folders 755 before they go (`find <data> -type f ! -perm 644`). `-rlpt` and not `-a`, or the Mac's
user number goes along.

**3. Deploy.** The code must be on `main` too, or the seo loop refuses to push. Preview first: `apps/site/deploy.sh preview`. It reads the same folder and asks nobody.
Then `apps/site/deploy.sh landing`. Look at `https://dusk.bot/catalog/health.json` and one page of each family. All of them say `noindex` now.

The first data is some hours old, so at first most status pages say they cannot tell. The first round goes out at 1 request a second and takes about 45 minutes: wait with
wave 1 until the note in `/catalog/health.json` says only a few feeds are without a fresh answer.

**4. Wave 1**, as `agent` on the server, from a copy of the branch that is live:

```sh
git -C /code/duskbot fetch origin && git -C /code/duskbot worktree add --detach /tmp/dusk-wave origin/seo/auto && cd /tmp/dusk-wave/apps/site
export DUSK_CATALOG_DIR=/var/lib/dusk-catalog
nice node catalog/release.mjs --wave --first --dry-run --list ~/wave-1.tsv    # address, kind, score and title of each: read it
nice node catalog/release.mjs --wave --from ~/wave-1.tsv                     # exactly the list that was read, whatever the data did since
node catalog/release.mjs --status
node catalog/release.mjs --ping                                 # 500 a day; the daily job sends the rest
```

Then add `DUSK_CATALOG_DIR=/var/lib/dusk-catalog` to `~/.config/dusk-seo.env` and bring `daily.sh` up to date with `git -C /code/duskbot pull`.

**5. Take back.** `--back` takes an address, `'/status/github/*'`, a family or `wave-1`. They stay reachable and say `noindex` within 5 seconds. A copy
at Cloudflare's edge, where pages are kept there at all (today they are not: `cf-cache-status: DYNAMIC`), can be as old as twice the page's cache time: 2 minutes for a service, 30 minutes for a model, 2 hours for
a month or a notice that is over. Purge it then (Cloudflare, dusk.bot, Caching, Configuration, Custom purge by address; for a whole family Purge everything). They do not go out again until `--free` with the same words.

**6. Switch off.** The `STOP` file (see switches) is for an hour or a day. The same goes for copies at
the edge; Purge everything ends that. `/status/claude` and the other old pages go on working. Search engines drop pages that answer 503 for long. For good: `--back` the families, then `DUSK_CATALOG=0` in
the site's environment and a deploy.

**8. More data for a site that is running.** Never copy over the live folders: they hold what was seen since the first day.

- status: `rsync -rlpt <data>/status/ contabo:/var/lib/dusk-catalog/status/incoming.part/`, then on the server `cd /var/lib/dusk-catalog/status && mv -T incoming.part incoming`, so half a copy is never seen, then deploy (or restart). `-T` matters: when an older `incoming` is still there it refuses instead of putting one folder into the other. Move the older one away first (`mv -T incoming incoming.old`). The server takes it in at its next start, in a few seconds:
  the newer answer says how things are now, and notices, old addresses and counts of both are kept. It says so in its log and moves the folder to `incoming.done`. Cut off halfway, it
  does it again. When a file is missing or could not be written the log says so and the folder stays for the next start. `release/` is never touched.
  After a deploy back to older code, which forgets the feeds it does not know, `mv -T incoming.done incoming` before going forward again.
  Wait 4 to 5 hours after that deploy before a wave is made by hand: the well known feeds are fresh within a quarter of an hour, the last hidden ones only after some 3 hours, and
  a service without a fresh answer is left out of a wave until then.
  Two things stay as they are: a notice with a wrong date in the live data is only put right when the new data has it too, and when the new data's answer is the newer one, its
  line about a notice wins over the live one, dates included.
  What the reader of notices takes as it is: planned work that turned into an outage and never says "in progress" begins at its end; a first word dated up to 60 days too early is
  believed; an end that the company dates a year too early takes the start with it.
- models: nothing to copy, the server reads the list itself.
- mcp: `rsync -rlpt <data>/mcp/ contabo:/var/lib/dusk-catalog/mcp/`, both files together. What was seen on the server is in `changes.json`, which a build does not have.

After a restart the saved answers are used with their true age. Only what is older than twice its rhythm says it cannot tell, and the most asked for are read first.

## the live status pages share the address

`/is-claude-down` and its kind keep their own poller and ask the same provider from the same server address. The status family therefore stays under 1 request a
second, takes the answers for those five from the older pages' file, and rests a provider that refuses it (`BUDGET` in `statusbook/book.js`). In the first days look for `asked us to slow down` in the app's log. If the old pages
ever stop getting answers, write the `STOP` file first and look after.

**7. The release file is gone or broken.** The site goes on with its backup and `/catalog/health.json` says so. Nothing can be released until a person runs `--restore`
(the backup beside it, the same as the file was after its last change) or `--restore ~/.local/state/dusk-seo-loop/catalog/released.json` (the daily job's copy). What was taken back stays back in either case. Look at `--status` after it.

## load numbers

`node catalog/load.mjs` measures the real server with 100,000 made-up released addresses. Run it on the Mac, never on the server.
