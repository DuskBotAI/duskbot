# Browser feel: frame rate and latency of the live view

`scripts/browser-feel/bench.ts` measures how the Browser panel feels through the real path: the browser service on a
headless Chrome, `StreamV2` on a loopback server, and the panel's own stream client, frame painter and control rules
(`scripts/browser-feel/client.ts`) in a page of a second headless Chrome. Every latency is input sent from that page to
the first frame it paints after it; the test pages repaint only for the input, so that frame shows it.

A `cloud` run reaches the server through a proxy that delays every chunk each way and caps the bandwidth, under a host
name the client treats as another machine's, so it asks for H.264 as the web app does. `cloud-jpeg` is the same with
`DUSK_BROWSER_VIDEO=off`, a server without ffmpeg.

```sh
DUSK_CDP_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node --experimental-strip-types scripts/browser-feel/bench.ts --path local|cloud|cloud-jpeg [--rtt 80] [--mbps 20] [--trials 30]
```

It prints one JSON line:

| Field | What it is |
|---|---|
| `firstPress` | a click after the browser went back to the bot, through the panel's control rules (the press takes it first) |
| `click`, `key`, `wheel` | a click, a key and one wheel tick while the person holds the browser |
| `scroll` | a 3 s fling of wheel ticks, one per animation frame: frames painted per second, and the p95 and longest gap |
| `nav` | a page whose server answers after 300 ms: the server's loading word, and the first frame painted after the address went |
| `takeMs` | takeControl to its grant, on the raw protocol |

The headless shell is refused by the engine's identity check, so use Google Chrome. Compare a before and an after from
frozen trees, alternating runs, on an otherwise idle machine.

## Results, 2026-11-30

Before is dev at a2b43f49ab, after is dev with the frame window, the queued take and the loading bar. 5 alternating runs
per side and path, 20 trials each, on an M-series Mac with Google Chrome 159; median of the runs, their range in
brackets. Cloud is 20 Mbit/s.

| | local before | local after | cloud 80 ms before | cloud 80 ms after | cloud 160 ms before | cloud 160 ms after |
|---|---|---|---|---|---|---|
| Scroll, frames painted per second | 59.7 (32.5-61.7) | 61 (58.2-61.5) | 29.9 (29.7-30) | 60.5 (60.2-60.6) | 15.9 (14.8-16) | 46.5 (31.7-46.6) |
| Scroll, frame gap p95 | 20 ms | 19 ms | 56 ms | 19 ms | 156 ms | 60 ms |
| First press after the bot had it, p50 / p95 | 17 / 34 ms | 18 / 25 ms | 177 / 188 ms | 93 / 100 ms | 338 / 345 ms | 175 / 185 ms |
| Click while held, p50 / p95 | 18 / 24 ms | 17 / 29 ms | 95 / 102 ms | 94 / 113 ms | 175 / 180 ms | 175 / 182 ms |
| Key, p50 / p95 | 18 / 28 ms | 18 / 35 ms | 94 / 100 ms | 94 / 109 ms | 175 / 180 ms | 174 / 181 ms |
| Wheel tick, p50 / p95 | 24 / 44 ms | 24 / 39 ms | 110 / 120 ms | 109 / 131 ms | 190 / 203 ms | 187 / 200 ms |
| Navigation (300 ms server), first frame p50 | 344 ms | 348 ms | 435 ms | 431 ms | 513 ms | 515 ms |
| Loading bar shown after Enter | 3 ms | 0 ms | 86 ms | 0 ms | 166 ms | 0 ms |

Without ffmpeg (`cloud-jpeg`, 80 ms): scroll 25.9 to 32.9 frames per second, the first press 176 to 94 ms, the rest within
a few ms; its frame gap p95 rose from 53 to 79 ms because 20 Mbit/s carries only about 25 of its 100 KB frames a second
and the window now waits for the link instead of the round trip. The loading bar row is the server's nav word before;
after, the panel shows the bar when Enter is pressed (`src/components/BrowserPanel.loading.dom.test.ts`).

Locally nothing moved beyond the run-to-run spread: a loopback stream already ran at Chromium's rate. Latency while
holding the browser is the round trip plus about 15 ms on every path, so it is bounded by the network, not the code.
An H.264 view now encodes up to 60 pictures a second while a page scrolls instead of the ~25 the round trip allowed
(about 1.8 times the encoder CPU while scrolling, none while still); a machine with two cores or fewer still caps it at 20.

## What a bigger change would buy

- **The person's own scroll applied at once.** The panel could move the last frame by the wheel delta and fill in when
  the real frame lands, but it cannot know whether the page scrolls (nested scrollers, scroll-jacking, the page end, a
  sticky header): a wrong guess jumps back. It needs the frame's scroll offset on the wire and the page's scroll
  container for the point, and still only helps the window's own scroll.
- **A native webview for the person's own browsing on this machine.** Clicks, typing and scrolling would be the
  operating system's (0 ms locally instead of ~20), at the price of a second browser whose page and sign-ins are not the
  bot's: the bot's view and the person's would no longer be the same page.
- **WebRTC video for cloud views.** Congestion control, loss recovery and hardware encode, instead of ffmpeg over a
  WebSocket; the round trip stays, the 20 Mbit/s JPEG fallback's uneven gaps go.
- **Decoding off the main thread.** The painter decodes on the renderer's main thread with `createImageBitmap`; a
  worker with an OffscreenCanvas would keep frames coming while the app renders a long chat. Not measured here: the
  bench page has nothing else on its main thread.
