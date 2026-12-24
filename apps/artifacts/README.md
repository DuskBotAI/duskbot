# dusk Artifacts

The service behind `artifacts.dusk.bot`: the app shell and API (`server/main.ts`), the user-content host that serves
the sandbox shim (`server/usercontent-main.ts`, `usercontent/`), live documents (`server/live/`) and the web app
(`web/`). Architecture, runbook and verification: [`docs/artifacts.md`](../../docs/artifacts.md).

## Deploy

Two deployd apps per stage, from this repo, usercontent first:

```
deploy/artifacts/deploy.sh preview                 # dusk-usercontent-preview, then dusk-artifacts-preview
deploy/artifacts/deploy.sh production              # dusk-usercontent, then dusk-artifacts (owner's OK first)
DRY_RUN=1 deploy/artifacts/deploy.sh preview       # check the env files and print the deploy commands only
```

- Install `corepack pnpm install --frozen-lockfile --ignore-scripts && corepack pnpm build:artifacts`; run with
  `/opt/node24/bin/node` (type stripping only, checked by `deploy/account/check-strip-types.mjs` before every deploy).
- Env from the `[artifacts]` section of `~/.config/duskbot/dusk.env` through `deploy/env.mjs`; every name is in
  `deploy/artifacts/production.env.example`. The usercontent app gets only its origins and mode.
- `ARTIFACTS_DOMAIN` / `USERCONTENT_DOMAIN` deploy to other hosts (a bare label is `<label>.apps.siddz.com`); the env's
  `DUSK_ARTIFACTS_PUBLIC_URL`, `DUSK_ARTIFACTS_USERCONTENT_ORIGIN` and `DUSK_ARTIFACTS_PARENT_ORIGINS` must name the
  same hosts or `deploy/artifacts/check-env.mjs` stops the deploy.
- Kill switch: `DUSK_ARTIFACTS_PUBLIC_VIEWING=0` and `deploy/artifacts/deploy.sh production artifacts`.

## Security

- Untrusted code runs only in an opaque `srcdoc` frame inside the shim on the user-content origin, never on
  `artifacts.dusk.bot`. Sandbox flags: outer `allow-scripts allow-same-origin allow-forms` (site mode) or
  `allow-scripts allow-forms` (opaque mode), inner `allow-scripts allow-forms`, nothing else. A frame holds only the
  flags its parent holds too, so `allow-forms` is on both; `form-action 'none'` and the sandbox keep form data in the
  frame, and the SDK cancels submissions so none reloads or replaces the artifact.
- No token, cookie or live token reaches either frame; capabilities are RPCs over a MessagePort to the parent, and the
  server checks each one again.
- The shim answers only allowlisted parents, with an exact `targetOrigin`, a source check and a nonce, and sends
  `frame-ancestors` with the same list. Its CSP is `default-src 'none'` with `form-action 'none'`, `frame-src 'none'`,
  `connect-src` only the pinned CDNs and `webrtc 'block'`. In opaque mode the parent hands the shim its MessagePort
  with `targetOrigin` `"*"`, since an opaque origin cannot be named; the nonce and the shim's parent check hold there.
- WebRTC: Chromium (159) and Electron (43) ignore the CSP `webrtc` directive and still gather a STUN candidate, which
  shows the viewer's public IP. The real layers are the guard that runs first in every artifact
  (`shared/app-frame/rtc-guard.ts`, a best effort: RTC interfaces removed from every realm the page reaches, nested
  frames torn down, declarative shadow roots not parsed) and, on desktop, the artifacts window's
  `disable_non_proxied_udp` WebRTC policy. `scripts/app-frame-stun-e2e.ts` and the attack suite's `05` pages check
  that nothing reaches a STUN stub.
- The usercontent host holds no secrets and the service never writes an account database; both are enforced at
  deploy by `deploy/artifacts/check-env.mjs`.
- Known open risks:
  - WebRTC on the web and the phones rests on the guard alone; a route around it the attack suite does not cover
    would reveal the viewer's IP to a STUN server. Only the desktop artifacts window also has the UDP policy.
  - `dns-prefetch` (and `preconnect`) links are outside CSP in Chromium: a page can make the viewer's resolver look up
    a host it names, carrying a few bytes out and showing the resolver's address to that host's DNS server.
  - The opaque-mode `"*"` port post, against the exact-`targetOrigin` rule; `site` mode removes it.
  - Opaque mode on `usercontent.dusk.bot`: account cookies are host-only, so the subdomain never sees them, but a
    phishing artifact sits under dusk.bot's name for Safe Browsing. A separate registrable domain (`site` mode)
    removes this.
