import { stage, C } from '../art/stage.mjs';
import { illustration } from './art.mjs';
import { loadPages } from './build.mjs';

const base = new URL('../../public/landing/art/', import.meta.url);
const art = { base: base.href, font: new URL('../fonts/general-sans.woff2', base).href };
const scenes = loadPages().map((page) => {
  const { id, scene, alt } = illustration(page.path);
  if (!alt) throw new Error(`Missing illustration description for ${page.path}`);
  const s = stage({ seed: page.path, ...scene.set });
  scene.draw(s);
  const dark = ['night', 'teal', 'falls'].includes(scene.set.sky);
  const paper = dark ? C.paper : C.night;
  const ink = dark ? C.ink : C.paper;
  return { id, lang: page.lang, title: page.nav, hero: s.html(art), paper, ink };
});
process.stdout.write(JSON.stringify(scenes));
