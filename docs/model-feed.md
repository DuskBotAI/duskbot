# The model list keeps itself current

Every app reads `https://dusk.bot/releases/models.json` about every five minutes and adds the models marked `add` to its
pickers. The base is a file in the repo (`apps/site/public/landing/releases/models.json`, the same as
`server/model-catalog/dusk-models.json`). The account service, which dusk.bot's traffic passes through, serves that file
with the models found since on top. Code: `apps/dashboard/server/model-feed/`.

## The job, every hour

It reads models.dev and the vendor's own public page for each engine that has a section in the site's file. None needs a
key. The addresses are in `sources.ts`.

A model is added by itself when all of this holds:

- its id follows a known family of that engine (`judge.ts`);
- models.dev has its id, name, release day, context limit and tool calling, and does not call it beta or deprecated;
- the vendor's page has the exact id, and does not give another limit. Claude models must be named on Claude Code's page
  too, which also gives the first Claude Code release for it (`minVersion`);
- it came out in the last 60 days, or is newer than the newest of its line in the file.

Codex rows get a name only: Codex offers what the person's own account may use.

The job never removes, renames or moves a row, and never changes `codex` or a default. More than eight new models of one
engine at once is treated as a broken source. A model's name is made from its id, never taken from a source. What it added is
kept in MongoDB (`model_feed_additions`). Each addition is read with the app's own parser and picker code before it is served;
one that does not hold up is left out alone.

An app replaces its list with any valid answer, a shorter one too. So while the site or the database cannot be read, the last
good file is served, or a 503 when there is none since the start, and apps keep what they have.

A model that is not certain for six hours is mailed to the owner once, with the reason: a preview, a beta, a new family, a new
version said to take no tools, sources that disagree, or a model Factory offers from another vendor. Not mailed: deprecated
ones, dated copies, fast variants, aliases, OpenAI's "pro", and models for speech, images and the like (`NOT_FOR_BOTS`).

## The check, every hour

It reads the public file, as an app does, and compares it with the same sources. A certain model that is missing, or that is
in the file without `add` so pickers leave it out, opens one incident. It has to be missing for six hours of checks. A
source or the public file that cannot be used for a day opens one incident too. Each closes with one email. The admin
health page shows the state as "model list" under services.

## Say no, or switch it off

- One model: add `"feed": { "skip": ["claude:claude-opus-9"] }` to the site's file and deploy the site. The key is
  `engine:id`. It is no longer served or mailed about.
- All of it: `DUSK_MODEL_FEED=off` on the account service. Nothing more is added. What was added stays, since apps would lose it
  otherwise; `skip` takes one back. The check keeps running.

A row someone adds by hand to the site's file always wins over the job's.

## Editing the site's file by hand

Set `updatedAt` to the present moment, in both copies. A site deploy ships whichever is newer, the checkout's file or the
site's own one (`scripts/site-release-files.ts`). It reads the latter at `/releases/models.json?base`, which leaves out what the
job added, so the job never makes an edit look old and its models never end up in the site's file. The served file is always one
second newer than the site's.

The account service keeps the newest list the site ever had. A site put back to an earlier day therefore takes no model away: only a
list with a later `updatedAt` replaces it.

The deploy stops when the site's list cannot be read, and when a newer checkout lacks a model the site has. To take a model away
on purpose, name it in `feed.skip`.
