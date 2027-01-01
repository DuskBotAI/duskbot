// draws every body of the crowd in its four moods, once, into bots.json. run it again when mascot-src changes
import fs from 'node:fs';
import { CROWD } from '../../mascot-src/pixel/crowd.js';
import { botMood } from '../../status/art.mjs';

const out = Object.fromEntries(CROWD.map(([name]) => [name, Object.fromEntries(['up', 'degraded', 'down', 'unknown'].map((m) => [m, botMood(name, m)]))]));
fs.writeFileSync(new URL('../bots.json', import.meta.url), JSON.stringify(out) + '\n');
