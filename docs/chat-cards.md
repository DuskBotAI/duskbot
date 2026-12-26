# Chat cards

A bot puts a small card in its reply by writing a fenced block named `card`, one plain line per thing. There is no
tool call, no JSON and no HTML, so the smallest model can write one, and nothing it writes can fail: any text gives a
card or ordinary words.

The reader is `shared/chat-card.ts` with `shared/card-formula.ts`. Every app must read a card as
[`shared/fixtures/chat-card-format.json`](../shared/fixtures/chat-card-format.json) says. That file is the test for a
native reader: `lines` in, `card` out.

## What a client is sent

A message whose reply holds a card leaves the server with two fields:

- `text`: the reply in plain lines (each card as its `plain` lines). Any client can show it as it is.
- `written`: the reply as the bot wrote it, with its card blocks. It is absent when there is no card.

So an app that draws cards reads `written ?? text`, and an app that does not know the field shows words, never a fence.
There is no flag to send and nothing to negotiate: old versions, caches, search, push and the messengers are covered by
`text`. Streamed text (`content.delta`) is always plain: a card is held back until its closing fence, then sent as its
lines, and the card itself comes with the message. `written` is made on the way out and is never stored.

## The block

- Opening fence: three or more backticks or tildes, then `card`. `Card`, `cards`, `ui` and `chat-card` count too. Any
  other language is a code block and stays one.
- After the name there may be a template name (`card plan`, `card:plan`) or a title (`card Trip to Kyoto`). A template
  name only settles a close call; an unknown one is the title, or is ignored when the card has a title of its own.
- A missing closing fence runs the card to the end of the reply.
- Buttons on a line of their own right after the card belong to it. As the last line of a reply with a card, they are a
  card of buttons where they stand.

## Lines

| Line | Item | Notes |
|---|---|---|
| `# Dinner bill` | `title`, later ones `section` | also a first line of plain words, or `**bold**` alone |
| `Gate: B12` | `fact` | bullets, bold marks and a full-width colon are fine |
| `Paid: 3/5`, `Done: 60%`, `Spent: $400 of $1,000` | `progress` | `ratio` is 0 to 1; dates, rates and a lone percentage among other numbers stay facts |
| `Rain: Mon 2, Tue 8, Wed 4` | `chart` | 3 to 31 numbers with one unit; also one `Mon: 2` per line, four or more |
| `- [x] Pack` | `step` | also ✅ and ☐ |
| `9:00: Demo`, `Day 1: Kyoto`, `1. Whisk` | `event` | two or more in a row |
| `Mon: 14° to 22°, Sunny` | `day` | three or more in a row |
| `Arsenal 2 - 1 Chelsea` | `score` | |
| a Markdown table, or `Camera: 48MP vs 50MP` twice or more | `table` | up to 5 columns and 12 rows |
| `Angle: 0 to 90, 45` | `slider` | low, high, start; a fact or progress when no result uses it |
| `Range = 20^2 * sin(2*Angle) / 9.8 m` | `result` | the words after the arithmetic are its unit; `working` ones are reckoned but not shown |
| `[Show hotels]` | `button` | at most 3; sends its words as the person's next message |
| anything else | `text` | Markdown; never dropped |

Past a cap (`CARD_LIMITS`) a line shows as text. A block with only prose is `null`: show its words as Markdown. A block
holding code is `null` too: show it as code.

## Results

`sum` is the arithmetic as data, so an app needs no formula reader if the server sends cards read, and a small walker
if it does not: a number, `{ "name": key }`, or `[operator, ...parts]`.

- Operators: `+ - * / % ^` (one part after `-` negates) and `sqrt cbrt abs floor ceil ceiling exp ln log log10 log2 pow
  round min max sum avg sin cos tan asin acos atan`. `log` is base 10; `round` may take decimal places.
- Angles are radians and percentages are shares by then: the reader put the conversion into the sum.
- A name is a slider, a fact in `constants`, or another result. Reckon in any order until all are known.
- Never run a formula as code. A value that is not finite shows as `–`.

Show a number as `prefix`, digits with grouping, then `unit` (a space before it, none before `%` or `°`). A unit is
written after the arithmetic (`= Distance / Speed hours`) or in brackets after the name (`Range (m) = ...`). A whole
number has no decimals. Otherwise a result keeps three figures (`40.8 m`, `387 m`, `5.26`, `0.123`) and money its cents,
or none from 10,000. A slider's own value is what the person set: never rounded further than it is written.

## Templates

`template` says what the card mostly is, so its main thing can lead. Items keep their order.

| Template | When | Leads with |
|---|---|---|
| `calculator` | a slider or a result | the last result, large |
| `summary` | a forecast or a score | the days on one scale, or the two sides |
| `compare` | mostly a table | the columns side by side |
| `plan` | mostly events | the times down a line |
| `checklist` | mostly steps | how many are done |
| `chart` | a chart | the bars, the highest marked |
| `progress` | mostly progress | how far; one alone comes first, large |
| `stat` | up to 4 facts that are all short numbers | the numbers, large |
| `facts` | other facts | label and value |
| `choices` | only buttons | the buttons |

## Drawing rules every app keeps

- The card takes the message's full width; no text is smaller than the chat's own small size; every control is 44 points.
- Colour is the bot's, in its button tone, not its bubble's: a grey bot's marks are near white (`#f5f5f5`, dark tick)
  at night, where its bubble (`#3b3b3b`) would vanish among the unlit ones. Lit against unlit is 4.5:1 for grey.
- A card reads right to left when its first letter does.
- A slider follows the finger exactly and snaps on release; it never takes a vertical scroll. Its place, and a step the
  person ticked, are kept for that message on that device.
- Haptics: a light tick as a slider passes a step, on a button and on a step ticked; success when the last step is
  ticked. None when a card appears or scrolls.
- Away from the chat (notifications, messengers, copy, speech, a watch face) a card is the `plain` lines.
