# Local password sign-in

Run the isolated credential, CLI and HTTP fixtures:

```sh
pnpm exec vitest run server/passwords.test.ts server/cli-password.test.ts server/password-signin.test.ts server/email-signin.test.ts server/sessions.test.ts server/cli.test.ts
```

They verify private salted scrypt storage, equal hash work for unknown and wrong
credentials, password bounds, hidden CLI confirmation, live allow-list roles,
JSON-only requests, shared per-address lockout, secure cookies, password reset
revoking password and email sessions and SSE streams, revoked stream tickets,
access removal, pairing continuity, and the disabled-until-configured state.
The password branch can be verified independently of the self-hosted interface
changes; those changes are stacked on this branch for conflict-free review.
No test sends a real email or connects a real provider.

For the real browser form:

```sh
DUSK_UI_E2E=1 pnpm exec vitest run scripts/testing/password-signin.e2e.test.ts
```

This uses the verification launcher with a temporary home, the fake engine,
and a disposable browser profile. Set `AGENT_BROWSER_EXECUTABLE_PATH` to use
an existing test Chromium; otherwise the usual verification browser installer
is used. The test submits a wrong password and then the correct password through
the rendered form and verifies the resulting cookie session. It then signs out through the profile
menu and confirms the old cookie can no longer access the server. Light and dark
screenshots of password, email-code and pairing forms go to
`.dusk-scratch/password-signin/` (override with `DUSK_UI_EVIDENCE_DIR`).
`DUSK_AUTH_BASELINE=<git ref>` captures the original pairing component at that
ref for comparison, with synthetic names and no personal data. All fixture
processes and data are removed on exit. This does not test a production upgrade.

Browser sign-out is a related session-lifecycle follow-up: it calls the existing
logout endpoint through the existing confirmation dialog, revokes the browser
session and returns to sign-in. It does not add password or email editing,
sign-up, recovery mail, or another authentication mechanism. Password changes
and recovery remain operator CLI actions described in [self-hosting](../self-hosting.md).

Run the sign-out and session component checks as well:

```sh
pnpm exec vitest run src/components/ServerSignOut.dom.test.ts src/components/SidebarProfileMenu.test.ts src/lib/session.test.ts
```
