# Posters

Use the WebP files directly. These are standalone posters for review, separate from the article images in the site build.

## Six buyer questions

The screenprints in `plate` lead the series. The laptop hinge tells time, and an opening claw lets the Telegram plane go. Both shapes still read on a phone.

Each subject has a matching desk object in `object` and a type treatment in `type`. Compare the same filename across the three folders.

| File | Article |
| --- | --- |
| laptop.webp | /agents-when-laptop-closed |
| plan.webp | /use-your-ai-subscription |
| computer.webp | /ai-agent-that-controls-your-computer |
| text.webp | /alternatives/ai-assistant-you-text |
| grok.webp | /alternatives/grok-bot |
| claw.webp | /alternatives/openclaw |

## Other subjects

The filenames in `press`, `studio` and `letters` identify the guides and comparisons. Each series has its own renderer. The scripts in `press` and `letters` share drawing functions with `plate` and `type` respectively. The Blender renderer in `object` lists its dependencies inline.

The six posters in `ink` use generated illustrations with type set separately. Their finished artwork is in this folder.

| File | Article |
| --- | --- |
| analysis.webp | /use-cases/data-analysis |
| handoff.webp | /for/project-managers |
| modes.webp | /guides/claude-code-modes |
| relay.webp | /guides/openclaw-browser-relay |
| reset.webp | /guides/codex-usage-reset |
| sales.webp | /for/sales |

## Article art

Run from `apps/site` with Python, Pillow, Playwright and headless Chromium available. The translated article cards also need a Japanese font such as Hiragino Sans or Noto Sans CJK JP.

```sh
node seo/art/scenes.mjs
python3 seo/art/render.py
python3 art-src/og6/render.py
python3 seo/languages/render.py
```

To redraw one translated scene, pass its language and slug separated by two hyphens, for example `python3 seo/languages/render.py ja--claude-code-install`
