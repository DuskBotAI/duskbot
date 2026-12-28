# Admin MCP server

Everything the admin panel at `/admin` shows, and every change it can make, as MCP tools for the owner's own coding
agent. It runs on the owner's computer over stdio (`apps/dashboard/admin-mcp/`) and talks to the same `/v1/admin/*`
routes as the panel ([admin-api.md](admin-api.md)).

## Switch it on

1. The account service must run a version that has admin access for tools. Older ones answer the sign-in with "does not
   offer admin access for tools yet", and nothing is saved.
2. Sign in once. This opens the approval page in the browser. Type the approval code the terminal shows, then approve. The
   browser needs a sign-in from the last 10 minutes; the page offers one when it is older:

   ```sh
   node apps/dashboard/admin-mcp/main.ts login                 # dusk.bot
   node apps/dashboard/admin-mcp/main.ts login --env preview   # preview.dusk.bot
   ```

3. Register it with the agent, with the checkout's full path:

   ```sh
   claude mcp add --scope user dusk-admin -- node /path/to/dusk/apps/dashboard/admin-mcp/main.ts
   claude mcp add --scope user dusk-admin-preview -- node /path/to/dusk/apps/dashboard/admin-mcp/main.ts --env preview
   ```

Production is the default. Every answer starts with the environment it came from. `status` and `logout` work like
`login`; the `session` tool does all three from the agent. Needs a Node that runs TypeScript files directly (24 or newer).

## Tools

Reads (`readOnlyHint`): `people`, `money`, `clouds`, `bug_reports` (pictures too), `feedback`, `incidents`, `traffic`,
`usage`, `ops`, `waitlist`. Each takes a `view`. `fields` keeps only the dot paths named, `rows` and `skip` window long
lists, `next` goes back in as `cursor`. An answer never passes 24,000 characters: lists get shorter first, and
`trimmed` says what was left out. An answer is at most five minutes old.

Changes that undo cleanly run at once: `cloud_power` (resume, unblock, retry setup), `note`, `ops_run` (mutes up to 24
hours), and `bug_report_status` for anything but fixed.

Changes that stop a cloud, delete, move money, reach a person or can't be undone ask twice (`destructiveHint`):
`cloud_change`, `plan_change`, `trial` (`allow`: a paused trial runs again and may renew), `admin_role`, `ops_change`
(longer mutes too), and marking a report fixed (the app tells its sender).

1. The first call changes nothing. It says exactly what would happen and gives a code: one use, five minutes, the same
   arguments, and only while what it would change still looks the same. A prorated charge may be up to 10 cents lower by
   then, never higher; the service refuses to charge more than was shown.
2. The second call, with the code, asks the person at the computer. The agent cannot answer for them. An agent app that
   declares MCP elicitation shows the question itself; otherwise macOS shows a dialog with Cancel as the default. No
   answer in two minutes is a no. Where neither exists (a server without a screen), the change is refused.

Blocking a cloud on a free trial cancels its plan at the payment provider for good. If the block was a mistake, `unblock`
lets the trial run to its old end, where it stops without a charge, and `trial` `allow` keeps the rules off the account;
neither gives back the time or the renewal. A paused trial is different: `allow` gives its lost time back.

The panel has no refund, so there is none here. The `DUSK_OPS_TOKEN` routes under `/v1/billing/ops/*` are not the
panel's and are not tools. `cloud_change` `end_trial` settles a home update; a customer's free trial ends with
`plan_change` `cancel`, `when: "now"`.

`apps/dashboard/admin-mcp/coverage.test.ts` reads the route source and the panel's calls, and fails when one has no tool.

## Admin access

- It starts like a desktop app sign-in (`POST /api/cloud/desktop/authorize`) with `scope: "admin"`, and ends in a bearer
  `oma_…` kept in `auth_admin_grants`, apart from sessions. Only its hash is stored.
- Only an account in `DUSK_ADMIN_EMAILS` can approve, on a page that says what it gives, by typing the approval code only the
  tool shows. The code is not in the link or on the page; five wrong ones deny the sign-in. The page warns unless the
  request came from the browser's own network, also when an IPv4 and IPv6 pair makes that impossible to tell.
- The browser must have been signed in directly in the last 10 minutes. The same-computer hop and emailed links are refused,
  and so is a browser that an app's handoff signed in. Such a browser also can't link another Google or Apple sign-in, so an
  app session has no way round to a direct sign-in.
- Every request checks the grant and `DUSK_ADMIN_EMAILS` again. The growth role gets no grant. Once an account is no full
  admin, its grants are deleted at the next start or use, and adding it back does not bring them back.
- It opens `/v1/admin/*` and its own sign-out, nothing else. It lasts 30 days and is never renewed.
- It ends with `logout`, with "sign out everywhere" on the account page, or with `DELETE /v1/account/sessions/:id`.
- The panel's cookie and CSRF rules are unchanged. A request with an `oma_` bearer is judged by that alone.
- On macOS the token is in the login Keychain ("dusk admin mcp"), elsewhere in `~/.config/duskbot/admin-mcp-<env>.json`
  (0600). It is never printed, and only ever sent to the address it was made for.
- Every change is in the admin audit log with `source: "mcp"` and the grant's id; giving and ending access are logged as `admin.access.*`.

Known limits:

- Any program running as the owner can read the Keychain item or file, so it is as safe as that user account. A program
  that holds the token can call the API itself, without the codes or the question.
- An app that answers elicitation by itself, or a program that clicks dialogs, answers for the person.
- Every string the service did not make up itself is marked `[u]`, and invisible characters are removed. That helps an
  agent but cannot force it.
- Owner decision, not changed here: a browser signed in by an app's handoff still opens the admin panel itself, as before.

## Check it

```sh
node apps/dashboard/scripts/admin-mcp-e2e.ts                  # every tool over stdio, on made-up data
pnpm exec vitest run apps/dashboard/admin-mcp
```

By hand: `node apps/dashboard/scripts/fixture.ts --demo --port 7497`, then `main.ts login --url http://127.0.0.1:7497
--credentials /tmp/admin-fixture.json`.
