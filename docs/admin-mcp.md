# Admin MCP server

Everything the admin panel at `/admin` shows, and every change it can make, as MCP tools for the owner's own coding
agent. It runs on the owner's computer over stdio (`apps/dashboard/admin-mcp/`) and talks to the same `/v1/admin/*`
routes as the panel ([admin-api.md](admin-api.md)).

## Switch it on

1. The account service must run a version that has admin access for tools. Older ones answer the sign-in with "does not
   offer admin access for tools yet", and nothing is saved.
2. Sign in once. This opens the approval page in the browser; check the code matches the terminal, then approve:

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

Changes that can be undone run at once: `cloud_power`, `note`, `ops_run`, and `bug_report_status` for anything but fixed.

Changes that delete, move money, reach a person or can't be undone ask twice (`destructiveHint`): `cloud_change`,
`plan_change`, `admin_role`, `ops_change`, and marking a report fixed (the app tells its sender). The first call changes
nothing, says what would happen and gives a code. The code works once, for five minutes, for the same arguments, and only
while what it would change still looks the same.

The panel has no refund, so there is none here. The `DUSK_OPS_TOKEN` routes under `/v1/billing/ops/*` are not the
panel's and are not tools. `cloud_change` `end_trial` settles a home update; a customer's free trial ends with
`plan_change` `cancel`, `when: "now"`.

`apps/dashboard/admin-mcp/coverage.test.ts` reads the route source and the panel's calls, and fails when one has no tool.

## Admin access

- It starts like a desktop app sign-in (`POST /api/cloud/desktop/authorize`) with `scope: "admin"`, and ends in a bearer
  `oma_…` kept in `auth_admin_grants`, apart from sessions. Only its hash is stored.
- Only an account in `DUSK_ADMIN_EMAILS` can approve, by its own click, on a page that says what it gives. The same-computer
  hop and emailed links are refused for it, and so is a browser that an app's handoff signed in: an app session can never
  turn itself into an admin.
- Every request checks the grant and `DUSK_ADMIN_EMAILS` again. The growth role gets no grant.
- It opens `/v1/admin/*` and its own sign-out, nothing else. It lasts 30 days and is never renewed.
- It ends with `logout`, with "sign out everywhere" on the account page, or with `DELETE /v1/account/sessions/:id`.
- The panel's cookie and CSRF rules are unchanged. A request with an `oma_` bearer is judged by that alone.
- On macOS the token is in the login Keychain ("dusk admin mcp"), elsewhere in `~/.config/duskbot/admin-mcp-<env>.json`
  (0600). It is never printed, and only ever sent to the address it was made for.
- Every change is in the admin audit log with `source: "mcp"`; giving and ending access are logged as `admin.access.*`.

Known limits: any program running as the owner can read the Keychain item or file, so it is as safe as that user account.
The confirm codes live in the MCP process: they stop an agent's mistake, not a program that holds the token and calls the
API itself. Text people wrote is marked `[untrusted]`, which helps an agent but cannot force it.

## Check it

```sh
node apps/dashboard/scripts/admin-mcp-e2e.ts                  # every tool over stdio, on made-up data
pnpm exec vitest run apps/dashboard/admin-mcp
```

By hand: `node apps/dashboard/scripts/fixture.ts --demo --port 7497`, then `main.ts login --url http://127.0.0.1:7497
--credentials /tmp/admin-fixture.json`.
