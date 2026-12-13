import { createHash } from 'node:crypto';

const families = [
  ['Data', /\b(data (analyst|engineer|scientist|intern|graduate)|data (engineering|analytics|science) (intern|graduate)|analytics? (engineer|analyst)|bi (analyst|developer)|business intelligence (analyst|developer))\b/i],
  ['AI', /\b((ai|ml|machine learning|llm) (software )?(engineer|developer|analyst)|applied ai|forward[- ]deployed engineer|ai (intern|graduate)|software (engineer|developer)[\s(:,/–—-]+(?:(?:in|for)\s+)?(ai|ml|machine learning|llm))\b/i],
  ['Software', /\b(software (engineer|developer|intern|graduate)|software engineering (intern|graduate)|((full[- ]?stack|back[- ]?end|front[- ]?end|platform) (software )?(engineer|developer))|developer (intern|graduate))\b/i],
];
const senior = /\b(senior|sr\.?|staff|principal|lead|manager|director|head|architect|vp)\b/i;
const junior = /\b(junior|graduate|associate|entry[- ]level|intern(ship)?|early career|level (1|i))\b/i;
const city = /\b(sydney|melbourne|brisbane|nsw|victoria|queensland|vic|qld)\b/i;
const australia = /\b(australia|australian|au)\b/i;
const minimumExperience = /\b(\d{1,2})\s*(?:[-–]\s*\d{1,2})?\s*\+?\s*years?\s+(?:of\s+)?(?:(?:relevant|professional|commercial|industry|hands-on|practical|full[- ]time)\s+)*(?:experience|working|building)\b/gi;

export function cleanDescription(value = '') {
  const decode = (text) => text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|nbsp|quot|apos);/gi, (match, entity) => {
    const code = entity.startsWith('#x') ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    if (entity.startsWith('#') && code > 0 && code < 0x110000) return String.fromCodePoint(code);
    return { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', apos: "'" }[entity] ?? match;
  });
  return decode(decode(String(value).slice(0, 250_000))
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:p|div|li|ul|h[1-6]|br)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' '))
    .replace(/[^\S\n]+/g, ' ').split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
}

export function canonicalUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    url.hostname = url.hostname.replace(/^www\./, '').replace(/^job-boards\.greenhouse\.io$/, 'boards.greenhouse.io');
    url.hash = '';
    url.pathname = url.pathname.replace(/\/apply\/?$|\/+$/g, '') || '/';
    for (const name of Array.from(url.searchParams.keys())) {
      if (/^(utm_.*|ref|source|trackingId|gh_src|embed|action)$/i.test(name)) url.searchParams.delete(name);
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return '';
  }
}

export function postingIdentity(value) {
  const url = canonicalUrl(value);
  if (!url) return '';
  const { hostname, pathname, searchParams } = new URL(url);
  const greenhouse = searchParams.get('gh_jid') ?? (hostname === 'boards.greenhouse.io' && pathname.match(/\/jobs\/(\d+)$/)?.[1]);
  if (/^\d+$/.test(greenhouse)) return `greenhouse:${greenhouse}`;
  if (hostname === 'jobs.ashbyhq.com' || hostname === 'jobs.lever.co') {
    const id = pathname.match(/\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$/i)?.[1];
    if (id) return `${hostname}:${id.toLowerCase()}`;
  }
  return '';
}

const normalize = (value) => String(value ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
export const roleKey = (company, title) => `${normalize(company)}|${normalize(title)}`;

export async function jsonRequest(url, options = {}, fetcher = fetch) {
  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(15_000), ...options });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  return response.json();
}

export async function readBoard(board, fetcher = fetch) {
  const endpoints = {
    ashby: `https://api.ashbyhq.com/posting-api/job-board/${board.slug}`,
    greenhouse: `https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs?content=true`,
    lever: `https://api.lever.co/v0/postings/${board.slug}?mode=json`,
  };
  const data = await jsonRequest(endpoints[board.type], {}, fetcher);
  const postings = board.type === 'lever' ? data : data.jobs;
  if (!Array.isArray(postings)) throw Error('Unexpected job board response');
  return postings.filter((item) => item.isListed !== false).flatMap((item) => {
    const fields = {
      ashby: [item.title, [item.location, ...(item.secondaryLocations ?? []).map((x) => x.location)], item.applyUrl ?? item.jobUrl, item.descriptionPlain ?? item.descriptionHtml, item.publishedAt],
      greenhouse: [item.title, [item.location?.name], item.absolute_url, item.content, item.first_published],
      lever: [item.text, [item.categories?.location, ...(item.categories?.allLocations ?? [])], item.applyUrl ?? item.hostedUrl, [item.descriptionPlain ?? item.description, ...((item.lists ?? []).map((list) => list.content))].join('\n'), undefined],
    };
    const [title, locations, link, description, published] = fields[board.type];
    const url = canonicalUrl(link);
    if (!title?.trim() || !url) return [];
    const remote = item.isRemote === true || String(item.workplaceType).toLowerCase() === 'remote';
    if (remote && !locations.some((location) => /\bremote\b/i.test(location ?? ''))) locations.push('Remote');
    const key = createHash('sha256').update(url).digest('hex').slice(0, 16);
    const date = typeof published === 'string' && Number.isFinite(Date.parse(published)) ? published.slice(0, 10) : null;
    return [{ key, title: title.trim(), locations: locations.filter(Boolean).join(' / '), link, url, company: board.company, description: cleanDescription(description), published: date, reference: String(item.id ?? item.requisition_id ?? '') }];
  });
}

export function evaluate(job, evidence) {
  const subject = `${job.title} ${job.locations}`;
  if (!city.test(subject) && !(australia.test(subject) && /\bremote\b/i.test(subject))) return null;
  const family = families.find(([, pattern]) => pattern.test(job.title))?.[0];
  if (!family || senior.test(job.title) || /\bpitch us a role\b/i.test(job.title)) return null;
  const lines = job.description.split('\n');
  const experience = [...job.description.matchAll(minimumExperience)].filter((match) => {
    const prefix = job.description.slice(Math.max(0, match.index - 50), match.index);
    return !/\b(?:up to|less than|under|up to about)\s*$/i.test(prefix);
  });
  const years = Math.max(0, ...experience.map((match) => Number(match[1])));
  const requirements = lines.filter((line) => /\b(?:citizenship|citizens only|permanent residency|permanent residents?|visa sponsorship|work rights|security clearance|closing date|applications close|apply by|application deadline)\b/i.test(line)).slice(0, 5).map((line) => line.slice(0, 380));
  const explicitJunior = junior.test(job.title);
  if (years >= 4) return null;
  const content = ` ${normalize(job.title + ' ' + job.description)} `;
  const matches = evidence.map((item) => ({ ...item, hits: [...new Set(item.keywords)].filter((word) => content.includes(` ${normalize(word)} `)) }))
    .filter((item) => item.hits.length).sort((a, b) => b.hits.length - a.hits.length).slice(0, 3);
  const likelyJunior = explicitJunior || years === 1 || years === 2;
  const score = (likelyJunior ? 20 : 0) + (/\bsydney\b/i.test(subject) ? 5 : 0) + Math.min(12, new Set(matches.flatMap((item) => item.hits)).size) - (years === 3 ? 8 : 0);
  return { ...job, family, years, likelyJunior, score, matches, requirements };
}
