# Self-hosted interface

The public environment descriptor identifies an operator-managed server by
`capabilities.selfUpdate === "operator"` without `cloudHome`. No configuration
switch is required. While the descriptor is unavailable, cloud offers stay
hidden; the client retries the lookup.

The existing server sign-in page names the server and offers only enabled access
methods. Optional dusk bot accounts and AI provider connections are separate from
server access. A browser without a dusk bot account bridge does not offer account
sign-in or the hosted account dashboard. Self-hosted Usage & billing has no dusk
cloud offer or link. Desktop and dusk cloud keep their existing account flows.

The related settings refinements use the same copy and capability boundary:

- Computer names the current server (the hostname while loading) and hides
  workspace setup that needs the desktop bridge. Advanced says "this server";
  functional server browser, pairing and access controls remain available.
- Phone keeps pairing and describes the bots on this server.
- Profile hides the profile email field on self-hosted instances because that
  value does not change server credentials. Other profile fields remain editable.
- Updates hides Diagnostics when the desktop export bridge is unavailable.
- General hides Help improve dusk bot until the workspace has a confirmed dusk
  account link. This is visibility only: it does not change consent, collected
  data, session notes or the Shared data controls.

The existing `GET /api/dashboard/link` response adds `accountLinked`. Enrollment
alone (`connected`) is insufficient: an unclaimed workspace has no account owner.
`accountLinked` uses the reporter's existing persisted `claimed` state. Enrollment
with no pending claim confirms ownership; a later report/wait response containing
an account-only `usageOptOut` boolean confirms completion of a pending claim.
Unlink, remote removal and a new pending enrollment do not keep the old account
status. Old records without confirmation remain hidden until confirmed, and the
UI hides the option when the field is missing or the request fails. No new
endpoint, persistence store, dependency, account flow or consent mechanism is
introduced.

This UI branch is stacked on the local-password branch. Both pull requests target
`dev`; `main` is reserved for releases. Review the UI diff against the password
branch; land local passwords first, then rebase this branch onto updated `dev`.
This also keeps password changes out of the UI diff if the password change is
squash-merged.
Usage auto-refresh and self-service credential changes/recovery are outside this
change.

Use isolated fixtures only, as described in [the verification guide](README.md).
Run the descriptor, menu, settings, pairing and account-status tests:

```sh
pnpm exec vitest run src/lib/use-self-hosted.test.ts src/components/WorkspacesSettings.browser.test.ts src/components/SidebarProfileMenu.test.ts src/components/CloudUpsell.test.ts src/components/ProIntroduction.test.ts src/pair/PairPage.test.ts src/components/DataSharingRows.test.ts src/components/ProfileSettings.test.ts src/components/SettingsModal.grok.test.ts src/components/LocalComputerSection.dom.test.ts src/components/ServerPairingCard.elsewhere.test.ts src/components/WorkspacesGroup.dom.test.ts server/dashboard-reporter.test.ts server/routes/dashboard.test.ts
```

Capture the affected existing pages and menu in both themes:

```sh
DUSK_UI_E2E=1 DUSK_SELF_HOSTED_CHECK=1 DUSK_SURFACES_ENDS=1 \
DUSK_SURFACES_ONLY=settings:computer,settings:computer-advanced,settings:computer-computers,settings:computer-elsewhere,settings:general,settings:usage,settings:engines,settings:texting,settings:updates,small:account-menu \
DUSK_SURFACES_SKINS=grok,grok-dark DUSK_SURFACES_VIEWPORTS=desktop \
DUSK_GALLERY_DIR=.dusk-scratch/selfhost-after \
pnpm exec vitest run scripts/testing/surface-gallery.e2e.test.ts
```

Capture Profile separately with `DUSK_SURFACES_ONLY=settings:profile`. The gallery's
About me textarea surface-style check also fails on the base revision; compare
the screenshots and email-field assertions separately from that baseline warning.
The password browser fixture in [local passwords](local-passwords.md) captures the
sign-in form and exercises browser sign-out. Run the gallery on the comparison
base without `DUSK_SELF_HOSTED_CHECK` for before images. Inspect each PNG and the
`opened` and layout results in `surfaces-report.json`; do not count a screenshot
alone as a working interaction.

The fixtures use synthetic identities and a fake engine; no live account,
provider subscription or deployed server is used. Keep evidence local until
publication is authorized, then attach immutable before/after image links using
[the screenshot guidance](../brand-studio.md). No personal deployment data belongs
in the feature diff or public evidence.
