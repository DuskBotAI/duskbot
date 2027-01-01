// draws the bots of the town once into data/bots.json (node mcpbook/tools/bots.mjs). the server only reads that file
import fs from 'node:fs';
import { DuskPixel, bodyName, colourName, COLOURS } from '../../mascot-src/pixel/crowd.js';
const WHO = [['bruin', 'emerald'], ['loaf', 'tangerine'], ['hop', 'sky'], ['boo', 'pink'], ['puff', 'cyan'], ['goo', 'mint'], ['kit', 'coral'], ['cheep', 'sun'], ['pip', 'blue'], ['egg', 'lime']];
const hex = (name) => { const c = COLOURS[colourName(name)]; return typeof c === 'string' ? c : Object.values(c)[0]; };
const out = WHO.map(([shape, colour]) => { const b = DuskPixel.create(null, { body: bodyName(shape) }); b.T = 0.3; b.draw('open', 'open', 0, 0); return { g: b.G, c: hex(colour), b: b.d[0], e: b.d[1] }; });
fs.writeFileSync(new URL('../data/bots.json', import.meta.url), `${JSON.stringify(out)}\n`); console.log(out.map((v) => `${v.g} ${v.c} ${v.b.length}`).join('\n'));
