// draws each maker's bot once into data/bots.json (node models/bots.mjs). the server only reads that file
import fs from 'node:fs';
import { DuskPixel, bodyName, colourName, COLOURS } from '../mascot-src/pixel/crowd.js';
const WHO = { openai: ['bruin', 'emerald'], anthropic: ['loaf', 'tangerine'], google: ['starry', 'blue'], xai: ['boo', 'indigo'], deepseek: ['drip', 'sky'], moonshotai: ['wisp', 'violet'], alibaba: ['hop', 'violet'], zhipuai: ['puff', 'pink'], meta: ['goo', 'cyan'], mistral: ['boxo', 'coral'], minimax: ['egg', 'pink'], xiaomi: ['tofu', 'sun'], amazon: ['pip', 'sun'], nvidia: ['hoot', 'mint'], other: ['pip', 'indigo'] };
const hex = (name) => { const c = COLOURS[colourName(name)]; return typeof c === 'string' ? c : c?.[0] || c?.body || Object.values(c)[0]; };
const out = {};
for (const [k, [shape, colour]] of Object.entries(WHO)) { const b = DuskPixel.create(null, { body: bodyName(shape) }); b.T = 0.3; b.draw('open', 'open', 0, 0); out[k] = { g: b.G, c: hex(colour), b: b.d[0], e: b.d[1] }; }
fs.writeFileSync(new URL('./data/bots.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.g} ${v.c} ${v.b.length}`).join('\n'));
