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
5. **Prices.** When the plan tracker (`seo/plans/refresh.mjs`) is there it runs, and pages whose price or limit changed go out again the
   same day, through the same checks. It prints JSON; every address of ours under a `page`, `pages`, `path` or `paths` key counts as changed.
6. **Plan.** `plan.mjs` gives every possible change a score: the extra visits it could bring in 28 days, from Search Console and from
   search volume and difficulty. Each kind of page has a weight (`families.mjs`): price pages, x vs y, best lists and alternatives start
   high, app pages low, and what our own pages of 28 days and older earn moves it. A kind with five such pages and no click gets no new
   ones. No model decides here. A page that was changed rests for 28 days.
7. **Write and check.** Codex writes. When it is missing, signed out or over its limit, Claude writes for the rest of that day. The
   writer gets the page, the facts and the notes, can search the web, and has no shell, no keys and no way to reach the repo. The record
   must pass `seo/check.mjs` (two repairs, then it is dropped). Then a Claude that never sees the writer's words checks every claim
   against the facts and the sources. Only its yes, agreeing with its own findings, sets the page to approved.
8. **Release.** New pages go through the gate in `seo/jobs/release.mjs` and the caps in `seo/growth.json`. Then the build, the link and
   index checks and the seo tests run. A branch that touches anything but the seo files is never pushed. Each change is one commit. The branch is pushed and one pull request into `dev` kept up to date.
9. **Deploy**, only when `DUSK_SEO_DEPLOY` is set, and never over a newer site: it is refused unless the build has every live address, a
   changelog at least as new, and no page the live site has a newer version of. The changed pages are then read on the live site. If
   one is wrong, the day is taken back and the site before it goes out again. IndexNow hears about it last.
10. **Report.** Once a week, in plain words.

| kind | when |
| --- | --- |
| improve | shown on place 4 to 30, or a tracked search with real volume belongs to it |
| retitle | a good place and few clicks |
| answer | people or assistants reach it with a question it does not answer |
| new | tracked searches or a group of real ones have no page |
| link | Google has not taken the page in: related pages link to it |
| merge | day 120, refreshed once, still unseen, never clicked: it sends people to the page that covers it |

**The pace:** 2 new pages a day and 10 a week, 4 other changes a day (`PACE` in `config.mjs`), under whatever `growth.json` allows.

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
| `DUSK_SEO_CODEX_CAP`, `DUSK_SEO_CLAUDE_CAP`, `DUSK_SEO_NIMBLE_CAP`, `DUSK_SEO_INSPECT_CAP` | calls a day: 24, 24, 300 and 400 unless set |
| `DUSK_SEO_WRITER` | `codex` unless set, or `claude` |
| `DUSK_SEO_CODEX`, `DUSK_SEO_CODEX_MODEL`, `DUSK_SEO_CODEX_EFFORT` | `codex`, `gpt-6.3-astra` and `xhigh` unless set |
| `DUSK_SEO_MODEL`, `DUSK_SEO_CLAUDE`, `DUSK_SEO_PYTHON` | `opus`, `claude` and `python3` unless set |
| `DUSK_SEO_STATE` | the state folder |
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
