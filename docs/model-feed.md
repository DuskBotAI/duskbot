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
engine at once is treated as a broken source. What it added is kept in MongoDB (`model_feed_additions`), so an outage or a
restart changes nothing. The result is read with the app's own parser and picker code before it is served; on any failure
the site's own file is served as it is.

A model that is not certain for six hours is mailed to the owner once, with the reason.

## The check, every six hours

It reads the public file, as an app does, and compares it with the same sources. A certain model that is missing, or that is
in the file without `add` so pickers leave it out, opens one incident. The sources give a release day and no hour, so the
clock starts when the check first notices it or when that day ends (UTC), whichever is earlier, and runs six hours. A
source or the public file that cannot be used for a day opens one incident too. Each closes with one email. The admin
health page shows the state as "model list" under services.

## Say no, or switch it off

- One model: add `"feed": { "skip": ["claude:claude-opus-9"] }` to the site's file and deploy the site. The key is
  `engine:id`. It is no longer served or mailed about.
- All of it: `DUSK_MODEL_FEED=off` on the account service. The site's file is served untouched; the check keeps running.

A row someone adds by hand to the site's file always wins over the job's.

## Editing the site's file by hand

Set `updatedAt` to the present moment, in both copies. A site deploy ships whichever of the checkout's file and the live one
is newer (`scripts/site-release-files.ts`), and the live one carries the time of the job's last addition: an edit dated
earlier is left out of the deploy. For the same reason a model the job added can already be in the site's own file, so to take
one back, delete its row there as well as adding it to `skip`.
