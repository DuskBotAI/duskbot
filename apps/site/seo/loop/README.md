# the seo loop

Every morning it looks at how dusk.bot does in Google and in AI answers, picks a few changes, has Codex write them and Claude
check them, puts them out, and later judges whether each one worked. Nobody has to be there.

## a day

1. **Start clean.** `daily.sh` makes a fresh copy of the branch `seo/auto` (from `main` the first time) and throws it away at the
   end. `main` is merged in. Built files are built again, ledgers merge entry by entry, and a page a person changed on `main` wins.
2. **Measure.** Search Console for the last 28 days and the 28 before, brand searches left out. Which pages Google has. Our place
   for the tracked searches. Once a week, what the AI assistants answer to the tracked questions, and what rivals win that we have no
   page for: from AnyAPI with a key, from their public sitemaps without one.
3. **Judge.** Changes that have been live 14 and 28 days are held against their own weeks before and against untouched pages of the
   same type. A rewrite or title that clearly lost is put back. Each result becomes a line in `lessons.md`, which the writer reads.
4. **Facts.** New releases in the changelog may add lines to `seo/facts/dusk.md`, each resting on a quote from the notes.
   **Links to pages made from data** (`seo/data-pages.json`): the ones the live wave sitemaps list, looked up again every day. Written pages link to no others,
   so a page that is taken back loses its links the same day. When the live site cannot be read, or a fifth of them is missing at once, the list stays
   and a person hears of it; when most of the same ones are missing at the next run too, the smaller list is taken. These pages, and pages whose words ended on a day (`until`), are a
   reason to deploy by themselves (`due.mjs`). One that is wrong on the live site after its deploy is left out for four weeks.
5. **Prices.** When the plan tracker (`seo/plans/refresh.mjs`) is there it runs. When a price or limit changed, the pages built from it
   go out again the same day, and written pages that still say the old one are put right the same day, before anything else.
   **Facts**, every day a seventh of them: see "facts stay true" below.
6. **Plan.** `plan.mjs` gives every possible change a score: the extra visits it could bring in 28 days, from Search Console and from
   search volume and difficulty. Each kind of page has a weight (`families.mjs`): price pages, x vs y, best lists and alternatives start
   high, app pages low, and what our own pages of 28 days and older earn moves it. A kind with twenty such pages and no click gets no
   new ones. No model decides here. A page that was changed rests for 28 days.
7. **Write and check.** Codex writes. When it is missing, signed out or over its limit, Claude writes for the rest of that day. The
   writer gets the page, the facts and the notes, can search the web, and has no shell, no keys and no way to reach the repo. The record
   must pass `seo/check.mjs` (two repairs, then it is dropped). Then a Claude that never sees the writer's words checks every claim
   against the facts and the sources. Only its yes, agreeing with its own findings, sets the page to approved.
8. **Release.** New pages wait in stock once written and approved: the page factory's ready ones (`seo/factory-queue.json`),
   and the loop's own, in one line, the most expected visits first. 20 go out a day. When at least 10 of them are older than 10 days, Google decides: 30 a day while it has 60% of
   those or more, 5 a day under 40%. `seo/growth.json` stays above that: its freeze, its caps, and its gate on the last cohort made by
   hand: 10 a day while that is under 7 days old, none when Google turns it down, until the loop's own pages can be measured. When the stock is under two days' worth, the next ones are written, the queue's open specs and
   the best groups of searches first, up to 12 a day. For every change the build, the link and
   index checks and the seo tests run. A branch that touches anything but the seo files is never pushed. Each change is one commit. The branch is pushed and one pull request into `dev` kept up to date.
9. **Deploy**, only when `DUSK_SEO_DEPLOY` is set, and never over a newer site: it is refused unless the build has every live address, a
   changelog at least as new, and no page the live site has a newer version of (a status page dated by an incident is not newer). Before that look the newest app release's files are fetched and the pages built with them, as `deploy.sh` does; the loop never commits those files. The changed pages are then read on the live site. If
   one is wrong, the day is taken back and the site before it goes out again. IndexNow hears about it last.
10. **Report.** Once a week, in plain words.

| kind | when |
| --- | --- |
| improve | shown on place 4 to 30, or a tracked search with real volume belongs to it |
| retitle | a good place and few clicks |
| answer | people or assistants reach it with a question it does not answer |
| new | the factory's open specs, tracked searches or a group of real ones have no page |
| link | Google has not taken the page in: related pages link to it |
| merge | day 120, refreshed once, still unseen, never clicked: it sends people to the page that covers it |

**The pace** is a set of numbers in the environment, all under `seo/growth.json`:

| name | is | what |
| --- | --- | --- |
| `DUSK_SEO_RELEASE_YOUNG` | 10 | new pages a day while the last cohort made by hand is too young to measure |
| `DUSK_SEO_RELEASE_START`, `_HIGH`, `_LOW` | 20, 30, 5 | new pages a day after that |
| `DUSK_SEO_RELEASE_HIGH_SHARE`, `_LOW_SHARE` | 0.6, 0.4 | the share Google has, for high and for low |
| `DUSK_SEO_RELEASE_SETTLED_DAYS` | 10 | how old a page is before it counts |
| `DUSK_SEO_WRITE_PER_DAY`, `DUSK_SEO_STOCK_DAYS` | 12, 2 | new pages written a day, and how many days of stock to keep |
| `DUSK_SEO_IMPROVE_PER_DAY`, `DUSK_SEO_LINK_PER_DAY`, `DUSK_SEO_MERGE_PER_DAY` | 4, 1, 1 | changes to pages that are live; links and merges are part of the 4 |
| `DUSK_SEO_PAGE_REST_DAYS`, `DUSK_SEO_RETRY_DAYS` | 28, 14 | rest after a change, and after a try that did not ship |

## facts stay true

Pages print facts from `seo/facts/{agents,products,models,commands-coding,commands-assistants}.json` by name and are written from `lists.json`.
`truth.mjs` holds the ones on live and stocked pages against their sources again, each about once a week, longest ago first.

- The text of a source is remembered as a hash in `sources.json`, not in git. Same hash, nothing to do, no model call. The first look only
  remembers the page. If its facts are more than two weeks old, their words must still be on it, or the models read it. A source whose facts
  changed counts as read once the change is pushed and, with a deploy, live. A copy of this memory lies beside the state folder.
- A source with prices is only read as a visitor in the United States, through Nimble.
- When it changed, Codex gets that page and its facts, with no tools. A new value needs a quote that is really on the page, and a separate
  Claude that agrees with a quote of its own. Then the file and its date change and the pages that print it are built the same day.
- The old value stays beside the new one under `was`. A page that still types it is put right the same day, up to 10 a day, and a page in
  stock does not go out while it does. A rewritten page keeps the names of its facts, so the next change reaches it by itself.
- A page held for a number that means something else goes free when Claude or the writer says its words are right (`cleared.json`).
- Words that end on a known day, like an offer, stand in the record's `until` with that day. The first build after it leaves them out.
- A source that is gone is reported and its facts stay. One that cannot be read changes nothing and is reported after two weeks. A
  value or command with another package, GitHub owner, address, currency or shell mark is refused and reported.
- More than 15% of a file within 7 days, or more than 5 facts (20% on a big page) from one source: those stay as they are, the rest goes
  on, and a person is called. A source the models fail on comes back after 1, 2, 4 and then every 7 days.

A dry run and a rehearsal (`SITE_URL` or `DUSK_SEO_LIVE_URL` is not https://dusk.bot, or `DUSK_PAID=0`) never call a paid service: no Nimble, no AnyAPI, no plan prices.

`node seo/loop/run.mjs --dry-run --facts --most=100` looks and changes nothing. It may call the models for sources that changed.

| name | is | what |
| --- | --- | --- |
| `DUSK_SEO_FACTS_EVERY_DAYS`, `_PER_DAY` | 7, 400 | how often a source is read, and how many facts a day |
| `DUSK_SEO_FACTS_MINUTES`, `_CALLS` | 10, 18 | the most time, and changed sources given to the models, a day (inside the day's caps) |
| `DUSK_SEO_FACTS_MOST_CHANGED` | 0.15 | the share of a file that may change within 7 days |
| `DUSK_SEO_FACTS_EFFORT` | medium | how hard Codex thinks while reading |

## where things are

In git, on `seo/auto`: the pages, `seo/loop/ledger.json` (every change, when it went live, how it was judged).
Not in git, because the repo is public and this is private: the state folder, `~/.local/state/dusk-seo-loop`.

| there | what |
| --- | --- |
| `reports/<day>.md` | the weekly report |
| `logs/<day>.log` | everything a run did |
| `lessons.md` | what worked, for the writer. edit it if you like |
| `tracked.json` | the searches and questions it follows. starts from `seo/loop/tracked.json`, then grows by itself |
| `tries.json` | what was dropped and why |
| `work/<day>/<page>/` | what the writer and the reviewer saw and said |
| `aeo.json` | the last answer of the ai answer tracker, when that script is there |
| `sources.json` | when each fact source was last read, and the hash of its text |
| `openings.json` | what rivals win, from the last weekly look |
| `history.json`, `snapshots/`, `spend/` | the numbers, and what was spent |

## stop it, undo it

- **Stop:** `echo "why" > ~/.local/state/dusk-seo-loop/STOP`. A run that is going stops at its next step and leaves the live site alone.
  Delete the file to start again.
- **Undo one page:** on `seo/auto`, `git log --oneline -- apps/site/seo/pages/<type>/<name>.json`, then
  `git checkout <commit>^ -- <that file>`, run `node apps/site/build-pages.mjs`, commit and push.
- **Undo a day:** write the STOP file. On `seo/auto`, find the last commit before that day (`git log --oneline --before=<day>`), then
  `git restore --source=<commit> --staged --worktree -- apps/site`, run `node apps/site/build-pages.mjs`, commit, push and deploy. If `main`
  was merged that day, the next run brings it back in. Then delete the STOP file.

It ends with an error and one line starting `NEEDS A PERSON:` when it cannot go on by itself: `main` does not merge or build, the live
site has work `main` does not, Claude is signed out, a deploy had to be put back.

## settings

| name | what |
| --- | --- |
| `DUSK_SEO_REPO` | a clone of the repo it may fetch, push and make copies from. needed |
| `DUSK_GSC_CREDENTIALS`, `DUSK_GSC_SITE` | Search Console: the service account's key file and the property. needed |
| `DUSK_SEO_DEPLOY` | the command that ships the site, run in the copy, for example `apps/site/deploy.sh landing`. empty: push only |
| `DUSK_NIMBLE_KEY_FILE` | a file with the Nimble key, `~/.config/nimble/key` unless set. without it: no ranks, no AI answers, no rival pages |
| `ANYAPI_API_KEY` | optional, for the owner to add: Perplexity, Google AI Mode and Copilot answers, search volumes and new search ideas |
| `DUSK_SEO_ANYAPI_USD` | the most AnyAPI may cost in a month, 5 dollars unless set |
| `DUSK_SEO_CODEX_CAP`, `DUSK_SEO_CLAUDE_CAP`, `DUSK_SEO_NIMBLE_CAP`, `DUSK_SEO_INSPECT_CAP` | calls a day: 48, 40, 300 and 400 unless set |
| `DUSK_SEO_WRITER` | `codex` unless set, or `claude` |
| `DUSK_SEO_CODEX`, `DUSK_SEO_CODEX_MODEL`, `DUSK_SEO_CODEX_EFFORT` | `codex`, `gpt-6.3-astra` and `xhigh` unless set |
| `DUSK_SEO_MODEL`, `DUSK_SEO_CLAUDE`, `DUSK_SEO_PYTHON` | `opus`, `claude` and `python3` unless set |
| `DUSK_SEO_STATE` | the state folder |
| `DUSK_SEO_AEO` | the ai answer tracker, run with `--json` once a week when it exists: `seo/aeo/track.mjs` unless set |
| `DUSK_SEO_BRANCH`, `DUSK_SEO_BASE`, `DUSK_SEO_PR_BASE` | `seo/auto`, `main` and `dev` unless set |
| `SITE_URL` | `https://dusk.bot` unless set |
| `DUSK_SEO_LIVE_URL` | where the live pages are read, `SITE_URL` unless set. for trying a whole day against a copy |

## put it on the server

The loop must be on `main` first. As the user `agent`, with Node 22, git, and `gh`, `codex` and `claude` signed in:

```sh
systemctl --user disable --now dusk-seo.timer                # the old job
git clone https://github.com/DuskBotAI/duskbot.git /code/duskbot
python3 -m venv ~/.venvs/dusk-seo && ~/.venvs/dusk-seo/bin/pip install playwright pillow
~/.venvs/dusk-seo/bin/playwright install chromium            # new pages need their pictures drawn
cp /code/duskbot/apps/site/seo/loop/systemd/dusk-seo.env.example ~/.config/dusk-seo.env && chmod 600 ~/.config/dusk-seo.env
# fill it in, with DUSK_SEO_PYTHON=/home/agent/.venvs/dusk-seo/bin/python, and copy over the two key files (chmod 600)
cp /code/duskbot/apps/site/seo/loop/systemd/dusk-seo.{service,timer} ~/.config/systemd/user/
systemctl --user daemon-reload
set -a; . ~/.config/dusk-seo.env; set +a; node /code/duskbot/apps/site/seo/loop/run.mjs --dry-run
systemctl --user enable --now dusk-seo.timer
```

Watch the first days with `DUSK_SEO_DEPLOY` empty: it does everything but deploy.
The clone is only a source of copies. `git -C /code/duskbot pull` brings a changed `daily.sh`; the rest is always read from the branch.

## try it

```sh
node seo/loop/run.mjs --dry-run                                # measures and plans, writes nothing
node seo/loop/run.mjs --try=/guides/grok-tasks --out=/tmp/x    # writes and reviews one page into a folder
node --test seo/loop/test/loop.test.mjs
```
