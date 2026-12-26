---
name: inline-visuals
description: "Draw one interactive picture that explains something, right inside the answer: a diagram, a simulation with sliders, a step-through, a comparison to scale. Use when the person asks to see, draw, visualize or simulate how something works. For business data, KPIs and whole pages use data-dashboards."
---

# Inline visuals

A good visual is one drawing that answers one question. You decide what it's about and what stands out. The kit next to this guide does the craft: light and dark, phones, sliders, buttons, Play, smooth changes, and keeping labels apart. Everything it can do is on this page, so you don't need to open it.

## Decide first

A picture where every part is equally loud is hard to read. Give each part its rank before you draw, and the kit turns rank into looks.

1. **The subject.** The one thing the picture is about: the flight of the ball, the message on its way. It gets colour, size and the middle of the space. Whatever has a colour gets body and light, so colour is your way of saying "look here".
2. **The setting.** The ground, the axes, the other devices, the case it's compared with. All in `soft`, `line` or `guide`, thin and without colour.
3. **The moment.** What happens now has full strength, what's done is calmer, what's still to come is faint. For steps, `s.step` does this. Something that moves has a solid line behind it and a dashed one ahead.
4. **The words.** Everything the question or a slider names can be seen at its own place: an angle as its arc, a distance as a measuring line, a highest point as a dot, with its value right there. Say each thing once. What only matters at one step belongs in that step's sentence.

## Make one

One command, then one `show_html` call. `draw.mjs` is in this skill's folder, its `root`:

```sh
node <this skill's folder>/draw.mjs visuals/dhcp-lease.html <<'EOF'
const talk = [['DISCOVER', 'is there a server?', 'blue', 'The laptop has no address yet, so it asks everyone'],
              ['OFFER', '192.168.1.20', 'green', 'The server offers one that is free'],
              ['REQUEST', '192.168.1.20', 'blue', 'The laptop says it wants that one'],
              ['ACK', 'for 24 hours', 'green', 'The server agrees. Now the laptop can use it']];
const step = v.steps(talk.map(m => m[3]));                // the sentence of each step
v.stage(s => {
  s.size(286);
  const now = step.value, left = s.narrow ? 44 : 130, right = s.w - left, mine = now === 3;
  const pc = s.node(left, 18, 'laptop', 'Laptop', {sub: mine ? '192.168.1.20' : 'no address', color: mine ? 'green' : 'soft'});
  s.node(right, 18, 'server', 'DHCP server');
  for (const x of [left, right]) s.line(x, pc.bottom, x, s.h);
  talk.forEach(([text, sub, color], i) => s.step(i, () => {   // draw all of them every time, the kit gives each its rank
    const y = pc.bottom + 24 + i * 50, [a, b] = i % 2 ? [right, left] : [left, right];
    s.arrow(a, y, b, y + 12, {color, text, sub});
  }));
  s.describe('A laptop gets an address in four messages. Now: ' + talk[now][0]);
});
EOF
```

It writes the page, opens it in a real browser as on a computer and as on a phone, moves every control, and says what overlaps, is cut off, does nothing or breaks. Fix what it lists and run it again. It can't know if the content is right, so compare the numbers it prints with one case you work out yourself. In PowerShell, write the drawing to a file and name it last: `draw.mjs visuals/x.html x.js`. If it says the check could not run, the page is written all the same. No `node` there? Copy `kit.html` from the same folder to `visuals/x.html` and add `<div id="app"></div><script>{ const v = viz('#app'); … }</script>` at its end, with the drawing in place of the dots.

It also saves `preview.png`: what the person will see first, on a computer and beside it on a phone. Look at it once, with fresh eyes. Does the eye land on the subject? Is something else louder, is much of the space empty, is anything said twice, is anything the words name missing? If so, change that and run it again. Then it's done. Most drawings are 15 to 50 lines.

Then call `show_html` with `path` "visuals/dhcp-lease.html", a short `title`, `frameless` true, and `fallback_text` with the main result. Leave out `height`. To change one that's already in the chat, edit the end of its file, run `draw.mjs --check visuals/dhcp-lease.html`, and call `show_html` again with its `app_id`.

## Pick the drawing

| They want to see | Draw |
|---|---|
| What happens if I change this | One to three sliders on a true-scale scene or curve |
| How it works, in what order | The real parts with messages moving between them. Steps when each stage needs its own sentence, Play when timing matters, never both |
| What it's made of | Boxes or icons placed like the real thing, with steps or tabs |
| Which one is better | The cases on the same scale, one under the other |
| Plain numbers | A table or a chart, without this kit |

## What makes it good

- **One drawing, wide and low.** No cards, stat tiles, formulas, instructions or a title that repeats the question. The explaining goes in your message.
- **The real thing, to scale.** A laptop, a router, a ball in the air. Distances, sizes and times in true proportion.
- **The first picture already answers.** Steps start at the first one, with the way ahead faintly there. Play is paused in the middle of the action, or at the end if the result is the answer. Motion shows how it happens, 3 to 7 seconds in all, and never loops.
- **One function for positions.** The way ahead, the way behind and the moving object all come from it, so they can't disagree.
- **Labels in the normal text colour,** next to the mark that has the colour. Keys are only for what a colour means and for numbers that change while things move.
- **At most three colours,** each with one meaning from start to end.
- **Only controls that teach.** If moving it doesn't change what they understand, leave it out.
- **Text.** Sentence case, nothing under 11px, real symbols (→ × · ≥). Use the person's language: `viz.lang = 'it';` as the first line matches the buttons and decimals (de, en, es, fr, it, pt).

## The kit

`v` is already there.

```js
// Controls line up by themselves. Any change redraws the stage, and the kit moves everything softly to the new picture, so don't animate that yourself.
v.slider('Launch angle', {min: 5, max: 85, value: 45, step: 1, unit: '°'})   // .value   show: n => 'text' for a special format
v.tabs('Method', ['Recursive', 'Iterative'])          // .value is 0, 1…
v.toggle('Compare 45°')                               // .value is true or false
v.steps(['The client asks', 'The server answers'])    // Back and Next, with the sentence of the step. .value is 0, 1… A function that gives the list, if a tab changes it
v.button('Add a host', () => { hosts++; v.changed() })
v.key('Speed', 'green', '→')                          // .set('14.1 m/s') puts a live number after the name, .show(false). marks: line dash dots dot box → ← ↑ ↓
v.caption('One line under the drawing')               // call it in the stage to change it

v.stage(s => {   // runs at the start, on resize and after every change
  s.w, s.h, s.narrow      // real pixels: about 330 wide on a phone (s.narrow) and 740 on a computer, so work out every x from s.w
  s.size(260)             // height, if 290 (240 on a phone) doesn't suit. Call it first, 360 at most. A wide scene with equal: true gets lower by itself, so use s.h
  s.describe('The picture in one sentence')
  s.step(2, now => {…})        // what belongs to the third step: in full at that step, calmer after it, faint before it
  s.thing('bar7', () => {…})   // one and the same thing before and after a step. It travels to its new place

  s.line(x1, y1, x2, y2, {color, width, dash: true})   s.path('M0 0L9 9', {color, width, dash: 'dots'})   s.path(closed, {fill: 'blue'})   // a solid shape
  s.area(closed, 'blue')       // a region, as a soft fill
  s.arrow(x1, y1, x2, y2, {color, text: 'SYN', sub: 'seq 100'})   // text above, sub below, below: true swaps them. Leave 45px between two arrows with both, 28 with only text
  s.dot(x, y, {color, r, open: true, halo: true})   s.bar(x, y, w, h, 'blue')   s.box(x, y, w, h, {color, text: 'IP\naddresses'})
  s.label(x, y, 'Peak', {bold, color, align: 'start'})            // y is the baseline. It steps aside from other labels, lines and dots, fixed: true keeps it put
  s.dim(x1, y, x2, y, 'Range 40.8 m')                             // measuring line with its value, also vertical
  s.angle(x, y, 0, 45, {color})                                   // the arc with its value. Degrees go up from the right. .set(from, to) moves it
  const pc = s.node(x, y, 'laptop', 'Client', {sub: '10.0.0.5'})  // icon with its name. Attach lines at pc.left pc.right pc.top pc.bottom
  s.icon('router', x, y, 32, 'blue')   // laptop phone server database router cloud file user lock globe mail
  const g = s.group(() => s.box(-30, -12, 60, 24, {text: 'SYN', color: 'blue'}))   // drawn around 0,0, so g.set(x, y) moves it
  const A = s.axes({x: [0, 40], y: [0, 10], unit: ' m', equal: true, bottom: 64})
    // Pass exactly what you draw at these values. It adds the margin, the grid, round numbers and the lines at zero, and stands still or zooms evenly while a slider moves.
    // For that, the code above s.axes also runs for other slider values, so only work things out there.
    // equal: same scale both ways. bottom: room under the numbers, for s.dim. Also left right top unitX unitY labelX labelY stepX stepY grid: false,
    // and nameX nameY for numbers written another way, like nameY: v => '€' + viz.fmt(v, 0). nameX: () => '' leaves them out
    // The thickest coloured curve is taken as the subject and fades down to zero. fade: false on its s.path leaves that out
  A.x(12) A.y(3) A.at([12, 3])   A.curve(x => height(x), 0, 40)   // value to pixels. The function gives y, or [x, y], or null for a gap. A.toX() A.toY() go back. A.left A.right A.top A.bottom
  s.drag(thing, (x, y) => { angle.value = … })   s.hover((x, y) => …)   // also a tap. x is null when the mouse leaves
})
// Everything takes opacity, and .fade(0 to 1) later. Move things with .set(): arrow and line (x1, y1, x2, y2), dot (x, y), path (d), label (text, x, y).
// Colours: blue green orange carry meaning and have a body. ink soft line guide are neutral and stay back.

v.play({length: () => T, frame(t) {…}})   // Play, Reset, a slider through time and a clock, in real seconds. seconds: 7 fits it into 7. clock: t => 'text' replaces the clock's text
// Before Play it rests a quarter of the way, where one sees what's behind and what's ahead. rest: .6 picks a better moment, finished: true the end.
// frame only moves things the stage made, so keep them in variables outside it.
viz.fmt(n, decimals)  viz.mix(a, b, p)  viz.part(t, start, end)  viz.clamp(n, min, max)   // a message on its way: arrow.set(a, y, viz.mix(a, b, viz.part(t, 1, 1.5)), y)
```

A curve with something moving on it needs no more than this:

```js
const r = v.slider('Resistance', {min: 1, max: 10, value: 4, unit: ' kΩ'});
const volts = t => 5 * (1 - Math.exp(-t / r.value));   // one function for the way ahead, the way behind and the dot
let A, trail, dot;
v.stage(s => {
  A = s.axes({x: [0, 40], y: [0, 5], unitX: ' ms', unitY: ' V'});
  s.path(A.curve(volts, 0, 40), {color: 'blue', dash: true});
  const [x, y] = A.at([r.value, volts(r.value)]);
  s.line(x, A.bottom, x, y, {dash: true}); s.dot(x, y, {open: true});
  s.label(x + 14, y + 5, '63% after ' + r.value + ' ms', {bold: true, align: 'start'});
  trail = s.path('', {color: 'blue', width: 2.6}); dot = s.dot(0, 0, {halo: true});
  s.describe('A 1 µF capacitor charging towards 5 V');
});
v.play({length: 40, seconds: 5, clock: t => viz.fmt(t, 0) + ' ms', frame(t) { trail.set(t ? A.curve(volts, 0, t) : ''); dot.set(...A.at([t, volts(t)])) }});
```
