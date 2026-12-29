import { STORIES, ownAlt, ownHtml } from '../../seo/art/own-scenes.mjs';
import { C } from '../../seo/art/stage.mjs';

const covers = {
  '/guides/claude-code-status': ['claude code status line', C.night, true],
  '/alternatives/simular': ['simular alternatives', C.paper],
  '/alternatives/carly': ['carly alternatives', C.night, true],
  '/vs/open-webui-vs-librechat': ['open webui vs librechat', C.ink],
  '/vs/openclaw-vs-open-webui': ['openclaw vs open webui', C.paper, true],
  '/use-cases/vendor-quote-comparison': ['compare vendor quotes', C.night],
  '/use-cases/agency-client-report': ['agency client reports', C.ink, true],
  '/guides/claude-code-to-codex': ['claude code to codex', C.ink, true],
  '/guides/codex-computer-use': ['codex computer use', C.paper],
  '/routines/shipping-labels-without-scans': ['where’s the first scan?', C.night],
  '/routines/monthly-customer-churn': ['customer churn', C.ink, true],
  '/routines/google-calendar-rsvp-check': ['who hasn’t replied?', C.paper],
  '/routines/missing-job-runs': ['did the job run?', C.night, true],
  '/vs/rakazo-vs-mausbot': ['rakazo vs mausbot', C.paper],
  '/guides/claude-code-modes': ['claude code modes', C.night],
  '/guides/codex-api-key': ['codex login or api key?', C.ink, true],
  '/guides/codex-automations': ['codex automations', C.paper],
  '/guides/codex-exec': ['codex exec', C.night, true],
  '/guides/codex-worktrees': ['codex worktrees', C.ink],
  '/guides/gemini-api-key': ['your gemini api key', C.paper, true],
  '/guides/gemini-cli-migration': ['leaving gemini cli', C.ink],
  '/guides/gemini-gmail': ['ask gemini about gmail', C.night],
  '/guides/gemini-mac-app': ['gemini on your mac', C.paper, true],
  '/guides/openclaw-backup': ['back up openclaw', C.ink, true],
  '/guides/openclaw-cron-jobs': ['openclaw cron jobs', C.night],
  '/guides/openclaw-tailscale': ['openclaw on tailscale', C.night, true],
  '/guides/move-a-telegram-or-discord-bot': ['move a chat bot', C.ink],
  '/for/sales': ['after the sales call', C.paper],
  '/for/project-managers': ['spot the delay', C.night, true],
  '/for/operations-managers': ['short shipments', C.ink],
  '/for/customer-success-managers': ['customer reviews', C.paper, true],
  '/use-cases/contract-renewal-tracker': ['contract renewals', C.night],
  '/use-cases/data-analysis': ['counting orders', C.ink, true],
  '/vs/codex-vs-gemini-cli': ['codex vs gemini cli', C.paper],
  '/vs/openclaw-vs-chatgpt-agent': ['openclaw vs chatgpt agent', C.night],
  '/vs/openclaw-vs-zapier': ['openclaw vs zapier', C.ink, true],
  '/vs/grok-bot-vs-cursor': ['grok bot vs cursor', C.paper],
};

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function storyCard(r, base) {
  if (!STORIES[r.path] || !covers[r.path]) return null;
  const [title, paper, below] = covers[r.path];
  const art = { base: base + '/', font: base + '/../fonts/general-sans.woff2' };
  const picture = ownHtml(r.path, r.art?.bubble, art);
  const html = picture + `<style>
body { top:${below ? 0 : 150}px; transform:scale(calc(10 / 11)); transform-origin:top left; overflow:visible; }
header { display:flex; align-items:center; justify-content:space-between; padding:0 46px; width:1320px; height:165px; top:${below ? 528 : -165}px;
  color:${paper === C.paper ? C.ink : C.paper}; background:${paper}; gap:32px; }
h1 { font-weight:500; font-size:92px; letter-spacing:-.055em; white-space:nowrap; line-height:1; }
p { flex:0 0 378px; text-wrap:balance; line-height:1.08; font-size:33px; letter-spacing:-.028em; }
</style><header><h1>${escape(title)}</h1><p>${escape(r.og_line)}</p></header>
<script>(async()=>{await document.fonts.ready;const h=document.querySelector('h1');let f=92;while(h.offsetWidth>810&&f>46)h.style.fontSize=--f+'px';document.body.dataset.ready='1'})()</script>`;
  return { html, alt: `${title}: ${ownAlt(r.path, r.art?.bubble)}` };
}
