// writes seo/art/scenes.json (every page's and hub's picture, laid out) without building the site, so new pictures can be
// drawn first:  node seo/art/scenes.mjs && python3 seo/art/render.py
// SEO_FROM=<checkout>[,<checkout>] also draws the pages those have and this one does not (ahead.mjs)
import path from 'node:path';
import { loadRecords, TYPES } from '../records.mjs';
import { writeScenes, scenePicks } from '../build-seo.mjs';
import { savePicks } from './picks.mjs';
import { recordsAhead, rememberAhead } from './ahead.mjs';
import { seoDir } from '../records.mjs';

const here = loadRecords(), ahead = recordsAhead(here), records = [...here, ...ahead];
rememberAhead(here, ahead);
savePicks(scenePicks(records));
const scenes = writeScenes(path.join(seoDir, '..', 'public', 'landing'), records);
console.log(`${scenes.length} scenes in seo/art/scenes.json (${Object.keys(TYPES).length} page types)`);
