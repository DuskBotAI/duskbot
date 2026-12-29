import { SCENES as deStart } from '../art/de-start.mjs';
import { SCENES as dePlans } from '../art/de-plans.mjs';
import { SCENES as deApps } from '../art/de-apps.mjs';
import { SCENES as jaStart } from '../art/ja-start.mjs';
import { SCENES as jaApps } from '../art/ja-apps.mjs';
import { SCENES as brStart } from '../art/br-start.mjs';
import { SCENES as brApps } from '../art/br-apps.mjs';

const scenes = { ...deStart, ...dePlans, ...deApps, ...jaStart, ...jaApps, ...brStart, ...brApps };

export function illustration(at) {
  const scene = scenes[at];
  if (!scene) return null;
  const id = at.slice(1).replaceAll('/', '--');
  const base = `/art/languages/${id}`;
  return { id, scene, alt: scene.alt, wide: base + '.jpg', hero: base + '.webp', small: base + '-660.webp' };
}
