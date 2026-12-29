// what the coding agent comparisons show, from the shared facts (seo/facts/agents.json), which the loop reads again each week
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENTS = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'facts', 'agents.json'), 'utf8')).items;
