# Self-hosted interface

The public environment descriptor identifies an operator-managed server by
`capabilities.selfUpdate === "operator"` without `cloudHome`. No configuration
switch is required. While the descriptor is unavailable, cloud offers stay
hidden; the client retries the lookup.

The server sign-in page names the server and offers its enabled access methods.
Optional dusk bot accounts and AI provider connections are separate from server
access. A browser without a dusk bot account bridge does not offer account
sign-in or the hosted account dashboard. Settings retains one quiet dusk cloud
link, without plan or trial prompts. In a browser, Settings → Computer names
the current server from its environment descriptor (the hostname while loading)
and hides desktop-only workspace setup. Desktop workspace controls stay available
when the app supplies their bridge.

Use isolated fixtures only, as described in [the verification guide](README.md).
Run the descriptor, menu, plan and pairing tests:

```sh
pnpm exec vitest run src/lib/use-self-hosted.test.ts src/components/WorkspacesSettings.browser.test.ts src/components/SidebarProfileMenu.test.ts src/components/CloudUpsell.test.ts src/components/ProIntroduction.test.ts src/pair/PairPage.test.ts
```

Capture and assert the affected settings and profile menu in both themes:

```sh
DUSK_UI_E2E=1 DUSK_SELF_HOSTED_CHECK=1 \
DUSK_SURFACES_ONLY=settings:computer,settings:general,settings:usage,settings:engines,small:account-menu \
DUSK_SURFACES_SKINS=grok,grok-dark DUSK_SURFACES_VIEWPORTS=desktop \
DUSK_GALLERY_DIR=.dusk-scratch/selfhost-after \
pnpm exec vitest run scripts/testing/surface-gallery.e2e.test.ts
```

Run the gallery on the base revision without `DUSK_SELF_HOSTED_CHECK` to capture
before images. Inspect each PNG and the `opened` and layout results in
`surfaces-report.json`. The fixtures use synthetic identities and a fake engine;
no live account, provider subscription or deployed server is used.
