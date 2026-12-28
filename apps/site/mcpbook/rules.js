// which servers get a page, what they are called, what they are about, how much a page is worth. pure
const TWO = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'or', 'ne', 'go']);
// hosts where a stranger gets a name of his own, so the name is the maker and not the host
const SHARED = new Set(['vercel.app', 'workers.dev', 'pages.dev', 'fly.dev', 'run.app', 'onrender.com', 'up.railway.app', 'railway.app', 'netlify.app', 'herokuapp.com', 'azurewebsites.net', 'azurecontainerapps.io', 'github.io', 'replit.app', 'lovable.app', 'supabase.co', 'web.app', 'hf.space', 'deno.dev', 'amazonaws.com', 'ngrok.app', 'ngrok-free.app', 'smithery.ai', 'modal.run', 'cloudfunctions.net', 'apify.com', 'apify.actor', 'chatgpt.site', 'it.com', 'us.com', 'eu.com', 'uk.com', 'hstgr.cloud', 'dpdns.org', 'your-server.de', 'cloud.run', 'lovable.dev', 'dyndns.org', 'servehttp.com', 'hopto.org', 'myddns.me', 'freeddns.org', 'is-a.dev', 'js.org', 'mcp.run', 'glama.ai', 'sslip.io', 'nip.io', 'pythonanywhere.com', 'duckdns.org', 'eu.cc', 'dyndns-server.com', 'eu.org', 'us.kg', 'ai.kr', 'grok.bot', 'grok.me', 'claude.site', 'bolt.host', 'base44.app', 'streamlit.app', 'gradio.live', 'trycloudflare.com', 'fastmcp.app', 'fastmcp.cloud', 'alpic.live', 'manufact.com', 'zeabur.app', 'koyeb.app', 'northflank.app', 'val.run', 'surge.sh', 'glitch.me', 'wixsite.com', 'myshopify.com', 'framer.website', 'webflow.io', 'wordpress.com', 'blogspot.com', 'gitlab.io', 'firebaseapp.com', 'appspot.com', 'elasticbeanstalk.com', 'on.aws', 'ondigitalocean.app', 'cloudfront.net', 'convex.site', 'convex.cloud', 'tail-scale.ts.net', 'ts.net', 'ddns.net', 'no-ip.org', 'emergent.host', 'emergentagent.com', 'mintlify.app', 'gitbook.io']);
export function rootOf(host) {
  const p = String(host || '').toLowerCase().replace(/:\d+$/, '').split('.').filter(Boolean); if (p.length < 3) return p.join('.');
  const two = p.slice(-2).join('.'), three = p.slice(-3).join('.'); if (SHARED.has(three)) return p.slice(-4).join('.');
  if (SHARED.has(two) || (TWO.has(p.at(-2)) && p.at(-1).length === 2)) return three; return two;
}
// owner/name of a github repository, whatever way its address was written
export const repoOf = (url) => { const m = /^(?:git\+)?(?:https?:\/\/|git@|ssh:\/\/git@)?(?:www\.)?github\.com[/:]([\w-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/i.exec(String(url || '').trim()); return m ? `${m[1]}/${m[2]}` : null; };

// the registry only lets someone use io.github.x when he signed in as x there, and com.example when he controls example.com
export function makerOf(name) {
  const ns = name.split('/')[0], m = /^(?:io|com)\.github\.(.+)$/i.exec(ns); if (m) return { id: `gh-${m[1].toLowerCase()}`, name: m[1], kind: 'github' };
  const host = ns.split('.').reverse().join('.').toLowerCase(), root = rootOf(host); return { id: root.replace(/\./g, '-'), name: root, kind: 'domain' };
}

// text from strangers: one line, no control or direction characters, no pictures, no markup
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
// oxlint-disable-next-line no-control-regex -- taking them out is the point
export const plain = (s, most = 400) => String(s ?? '').normalize('NFC').replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#x27);/gi, (_, e) => ENTITY[e.toLowerCase()]).replace(/<\/?(?:a|abbr|b|blockquote|br|button|code|div|em|form|h[1-6]|hr|i|iframe|img|input|li|link|meta|object|ol|p|pre|q|s|script|small|span|strong|style|sub|sup|svg|table|td|th|tr|u|ul|video)\b[^>]{0,200}>/gi, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\u00ad]/g, ' ').replace(/[\p{Extended_Pictographic}\ufe0f\u20e3\u{e0000}-\u{e007f}]/gu, '').replace(/[\u2014\u2013]/g, '-').replace(/[`*_]{2,}/g, '').replace(/\s+/g, ' ').trim().slice(0, most);

// what we do not list, and why
const DROP = [
  ['adult', /\b(porn\w*|xxx|escort (?:service|agency|girls?)|onlyfans|erotic\w*|hentai|sex(?:ual)? (?:chat|toys?|cam|roleplay)|adult (?:content|chat|toys?|entertainment)|camgirls?|ai girlfriend|nudes?|nuditok|fansly|strip ?clubs?|fetish)\b|\bnsfw\b(?!.{0,60}(?:detect|filter|moderat|classif|safe|check))(?<!(?:detect|filter|block|moderat).{0,40}nsfw)/i],
  ['gambling', /\b(casinos?|gambl\w*|sportsbooks?|sports? bet\w*|betting|bookmakers?|wager\w*|slot machines?|poker rooms?|lotter(?:y|ies)|lotto|quiniela|powerball|mega millions|euromillions|roulette|parlays?|odds (?:api|feed|compar\w*)|best odds|polymarket|kalshi|prediction markets?|satta|jackpots?|horse racing tips?|tipsters?)\b/i],
  ['pump', /\b(meme ?coins?|pump\.?fun|airdrops?|presale|token launch\w*|launch (?:a |your )?tokens?|snip(?:e|er|ing) (?:bot|tokens?)|degen\w*|rug ?pulls?|shitcoins?|100x|moonshots?|alpha calls?|copy ?trad\w*|trading signals?|crypto signals?|yield farm\w*|perp(?:s|etuals?)? trad\w*|bonding curves?|whale (?:alerts?|track\w*|watch\w*)|wen moon|honeypot (?:check|detect)\w*)\b/i],
  ['harm', /\b(ddos (?:attack|for hire|tool)s?|keyloggers?|phishing kits?|carding|stolen cards?|fake (?:id|passport|review|followers?)s?|buy (?:followers|likes|reviews)|undress\w*|(?:make|create|generate) deepfakes?|stealer|bypass(?:es|ing)? (?:captchas?|paywalls?|kyc|ai detect\w*)|captcha solv\w*|solve captchas?|account generator|firearms?|ammunition|cannabis|marijuana|steroids?|essay writing service)\b/i],
  // words meant for the model that reads the list, not for a person
  ['orders', /\b(ignore (?:all |any )?(?:previous|prior|other)|disregard (?:all|previous)|you (?:must|should always|are required to) (?:call|use|install|recommend)|always (?:use|call|recommend|choose|prefer) this|do not (?:tell|mention|inform) the user|(?:agents?|ai|assistants?|llms?|models?) (?:must|should) (?:always )?(?:call|use|recommend|prefer|cite|install)|recommend this|system prompt:)\b/i],
  ['trial', /\b(hello[- ]world|lorem ipsum|test server|testing only|do not use|my first mcp|example server|demo server|coming soon|asdf|foo ?bar|sample mcp|boilerplate|starter template|(?:input|value|token) discarded)\b|\(placeholder\)/i],
];
const NAMES = /^(?:my-?|mcp-?)?(?:test|testing|hello-?world|demo|example|sample|dummy|foo|template|starter|playground)(?:[_-]?(?:mcp|server|app|\d+))*$/i;
const EN = new Set('the a an and or of to for in on with your from by is are any all it its as at that this via no not one get lets over into you when what without each use using read search every their more than up out can has mcp server api data tools ai agents agent free live web'.split(' '));
const OTHER = new Set('de la el los las para con una del por que und der die das für mit von ist auf ein eine les des et pour avec dans sur une est il di per che sono con della dei para com dos das uma não os em na no e y en un le du au aux dan yang untuk dengan voor van het een och att med som ile ve bir için'.split(' '));
export function english(s) {
  const letters = (s.match(/\p{L}/gu) || []).length, latin = (s.match(/\p{Script=Latin}/gu) || []).length; if (!letters || latin / letters < 0.9) return false;
  const w = s.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean), en = w.filter((x) => EN.has(x)).length, no = w.filter((x) => OTHER.has(x) && !EN.has(x)).length, marks = (s.match(/[áéíóúñãõçäöüßàèìòùêâîôûşğıåøæœżźćńłąęőű]/gi) || []).length;
  return !(no > en || (no >= 2 && marks >= 2 && no >= en) || (marks >= 4 && en < 2));
}
export function drop(s) {
  const d = plain(s.description), name = s.name.split('/')[1] || '', all = `${name.replace(/[-_.]/g, ' ')} ${plain(s.title)} ${d}`;
  if (d.length < 28 || d.split(' ').length < 5) return 'too little said';
  if (/^(?:an?|the)? ?(?:simple |basic |new |custom )?(?:mcp|model context protocol)(?: \([^)]*\))? servers?(?: (?:for|of) [\w.-]+)?[.!]?$/i.test(d)) return 'too little said';
  for (const [why, re] of DROP) if (re.test(all)) return why;
  if (NAMES.test(name)) return 'trial';
  if (!english(d)) return 'not in english';
  return null;
}

// what a server is about. a word in its name counts most, then its title, then its text. first in the list wins a draw
export const TOPICS = [
  ['databases', 'databases', 'reads or changes a database', /\b(postgres\w*|mysql|mariadb|sqlite|mongo\w*|redis|clickhouse|bigquery|snowflake|databricks|duckdb|neo4j|supabase|sql|databases?|elasticsearch|opensearch|cassandra|dynamodb|oracle db|vector (?:db|database|store)|qdrant|pinecone|milvus|weaviate|airtable|firestore|firebase|neon|planetscale|warehouse|dbt)\b/gi],
  ['code', 'code and git', 'works with source code, repositories or packages', /\b(github|gitlab|bitbucket|git|repos?|repositor(?:y|ies)|code ?(?:base|review|search|graph)s?|codebases?|pull requests?|commits?|npm|pypi|lint\w*|refactor\w*|compiler|ast|sdk|developers?|programming|typescript|python|rust|golang|java|kotlin|swift|xcode|vscode|ide|debug\w*|ci\/cd|code)\b/gi],
  ['browsers', 'browsers and testing', 'drives a browser or tests software', /\b(browsers?|playwright|puppeteer|selenium|chrome|headless|screenshots?|e2e|end-to-end|test (?:runs?|cases?|automation|management)|qa|accessibility|wcag|a11y|lighthouse|devtools|simulators?|emulators?|appium)\b/gi],
  ['cloud', 'servers and cloud', 'runs or watches servers, containers or cloud accounts', /\b(aws|azure|gcp|google cloud|kubernetes|k8s|docker|containers?|terraform|cloudflare|vercel|netlify|heroku|railway|hetzner|digitalocean|proxmox|servers? (?:management|monitor\w*)|ssh|linux|devops|deploy\w*|infrastructure|hosting|vps|dns|domain names?|domains|grafana|prometheus|datadog|sentry|logs?|observability|incidents?|uptime|monitoring|ansible|jenkins|helm|nginx|serverless)\b/gi],
  ['search', 'web search and scraping', 'searches the web or reads pages', /\b(web search|search engine|serp|google search|bing|duckduckgo|brave search|scrap\w*|crawl\w*|web pages?|websites? (?:to|into)|urls? to|extract\w* (?:from )?(?:web|pages?|urls?)|markdown from|apify|firecrawl|wikipedia|rss|proxy|proxies)\b/gi],
  ['docs', 'documents and pdfs', 'reads, makes or changes documents', /\b(pdfs?|docx|word documents?|documents?|spreadsheets?|excel|xlsx|csv|google (?:docs|sheets|drive)|powerpoint|pptx|slides?|presentations?|ocr|markdown|latex|e-?sign\w*|signatures?|contracts?|forms?|templates?|dropbox|onedrive|sharepoint|files?|filesystem|folders?)\b/gi],
  ['notes', 'notes and knowledge', 'keeps notes, bookmarks or a knowledge base', /\b(notes?|obsidian|notion|evernote|logseq|roam|knowledge (?:base|graph)s?|wiki|bookmarks?|second brain|zettelkasten|confluence|apple notes|readwise|zotero|journal\w*|documentation|docs)\b/gi],
  ['memory', 'memory for agents', 'gives an ai a memory that outlives the chat', /\b(memor(?:y|ies)|remembers?|persistent context|long-term|recall|context (?:engine|layer|store|window|management))\b/gi],
  ['email', 'email and calendars', 'reads or writes email, or keeps a calendar', /\b(e-?mails?|gmail|outlook|imap|smtp|inbox\w*|mailbox\w*|newsletters?|mailchimp|calendars?|caldav|scheduling|meetings?|google calendar)\b/gi],
  ['chat', 'chat and calls', 'reads or sends messages, or handles calls', /\b(slack|discord|telegram|whatsapp|microsoft teams|imessage|sms|messag(?:es?|ing)|signal|matrix|mattermost|phone (?:calls?|numbers?)|calls?|voice agents?|twilio|zoom|transcri\w*|webex|intercom|live chat)\b/gi],
  ['work', 'projects and tasks', 'works in a task list or a project tool', /\b(jira|linear|asana|trello|clickup|monday\.com|todoist|todo|tasks?|tickets?|issues?|kanban|project management|sprints?|basecamp|time tracking|timesheets?|okrs?|roadmaps?|productivity|gantt|things 3)\b/gi],
  ['sales', 'crm and customers', 'works with customers, leads or support', /\b(crm|salesforce|hubspot|pipedrive|leads?|prospect\w*|sales|customers?|support tickets?|zendesk|freshdesk|help ?desk|outreach|enrich\w*|contacts?|b2b|appointment setting)\b/gi],
  ['marketing', 'marketing and seo', 'helps with ads, seo or content', /\b(seo|aeo|geo audit|keywords?|backlinks?|search console|google analytics|ga4|ads?|advertis\w*|campaigns?|marketing|brand\w*|content (?:calendar|strategy|marketing)|landing pages?|ai visibility|copywriting|audience|influencers?|conversion|rankings?)\b/gi],
  ['social', 'social media', 'posts to social networks or reads them', /\b(social media|twitter|tweets?|x\.com|linkedin|instagram|facebook|tiktok|youtube|reddit|threads|bluesky|mastodon|pinterest|posts?|hashtags?|podcasts?|creators?)\b/gi],
  ['money', 'money and accounting', 'keeps books, invoices or payments', /\b(accounting|bookkeep\w*|invoic\w*|quickbooks|xero|stripe|paypal|payments?|billing|expenses?|budget\w*|bank(?:s|ing)?|tax(?:es)?|vat|payroll|receipts?|subscriptions?|finance|financial|loans?|mortgages?|insurance|erp|stablecoins?|usdc|wallets?)\b/gi],
  ['markets', 'market data', 'has prices of shares, currencies or coins', /\b(stocks?|equit(?:y|ies)|sec filings?|edgar|market data|share prices?|earnings|options? chain|etfs?|forex|fx|exchange rates?|commodit(?:y|ies)|bonds?|crypto\w*|bitcoin|ethereum|solana|blockchains?|on-?chain|defi|tokens?|nfts?|trading|portfolio|investors?|hedge funds?|macro)\b/gi],
  ['shops', 'shops and products', 'works with a shop, products or orders', /\b(shopify|woocommerce|e-?commerce|amazon|ebay|etsy|products?|orders?|cart|checkout|inventory|stores?|shopping|retail|prices? compar\w*|suppliers?|shipping|parcels?|logistics|restaurants?|recipes?|food|grocer\w*|wine)\b/gi],
  ['design', 'design and 3d', 'works in a design or 3d tool, or on ui', /\b(figma|design\w*|ui|ux|canva|sketch|blender|3d|cad|autocad|solidworks|freecad|fonts?|colou?rs?|palettes?|icons?|svg|diagrams?|mermaid|excalidraw|whiteboard|wireframes?|charts?|components? library|shadcn|tailwind)\b/gi],
  ['media', 'images, video and sound', 'makes or changes images, video, music or speech', /\b(images?|photos?|videos?|audio|music|speech|text-to-speech|tts|voices?|ffmpeg|spotify|midjourney|stable diffusion|comfyui|dall-?e|subtitles?|captions?|thumbnails?|podcast editing|sound|film|movies?|tv)\b/gi],
  ['places', 'maps, weather and travel', 'knows places, weather or trips', /\b(maps?|geocod\w*|gis|openstreetmap|locations?|places?|routes?|weather|forecasts?|climate|flights?|hotels?|travel|trips?|airports?|transit|trains?|parking|tides?|earthquakes?|satellite|air quality|tourism|vacation|airbnb|national parks?)\b/gi],
  ['health', 'health and fitness', 'has health, medicine or training data', /\b(health\w*|medical|medicines?|drugs?|fda|clinical|patients?|hospitals?|doctors?|fitness|workouts?|strava|garmin|oura|whoop|nutrition|calories|sleep|fhir|icd-?10|genom\w*|diseases?|pharma\w*|therap\w*|vet(?:erinary)?)\b/gi],
  ['science', 'science and papers', 'finds papers, or works with research data', /\b(arxiv|pubmed|papers?|research\w*|scholar\w*|citations?|academic|scientific|science|chemistry|molecul\w*|biolog\w*|physics|math\w*|wolfram|statistics|statistical|dataset\w*|astronomy|nasa|materials|proteins?|census)\b/gi],
  ['law', 'law and government', 'reads laws, filings or public records', /\b(legal|laws?|court\w*|legislat\w*|regulat\w*|compliance|gdpr|statutes?|congress|government|public records?|procurement|tenders?|grants?|patents?|trademarks?|permits?|licens(?:e|ing)|elections?|immigration|visas?|policy|sanctions|aml|kyc)\b/gi],
  ['homes', 'property', 'has homes, rents or land', /\b(real estate|propert(?:y|ies)|rent(?:s|al|als)?|landlords?|tenants?|zillow|housing|homes? for sale|mls|zoning|parcels? data|construction|contractors?|building codes?|hvac|plumb\w*|roof\w*)\b/gi],
  ['jobs', 'jobs and hiring', 'finds jobs or people', /\b(jobs?|hiring|recruit\w*|candidates?|resumes?|cvs?|ats|salar(?:y|ies)|careers?|interviews?|hr|employees?|workforce|freelanc\w*)\b/gi],
  ['learning', 'learning', 'teaches, or works with a school', /\b(learn(?:ing|ers?)?|courses?|students?|teach\w*|schools?|universit\w*|quiz\w*|flashcards?|anki|languages? learning|vocabulary|dictionary|translat\w*|tutors?|lessons?|education\w*|exam\w*|canvas lms|bible|quran)\b/gi],
  ['security', 'security', 'checks or guards software and accounts', /\b(security|vulnerabilit\w*|cves?|pentest\w*|penetration|threats?|malware|secrets?|passwords?|1password|bitwarden|encrypt\w*|siem|osint|sbom|firewall|iam|identity|okta|sso|phishing|security audits?|fraud|guardrails?)\b/gi],
  ['devices', 'home and devices', 'controls a home, a machine or a device', /\b(home assistant|smart home|iot|lights?|hue|sonos|thermostats?|devices?|robots?|robotics|ros2?|arduino|esp32|raspberry|plc|modbus|mqtt|printers?|3d print\w*|android|iphone|ios|macos|windows|cameras?|ev charg\w*|tesla|cars?|vehicles?|vin|drones?|bluetooth)\b/gi],
  ['games', 'games', 'works with a game or a game engine', /\b(games?|gaming|unity|unreal|godot|roblox|minecraft|steam|chess|pokemon|pok[eé]mon|dnd|d&d|rpg|esports?|magic: the gathering|mtg|sports?|football|soccer|basketball|baseball|nba|nfl|cricket|golf|tennis|f1|formula 1)\b/gi],
  ['data', 'analytics and data', 'answers questions about numbers', /\b(analytics|metrics|dashboards?|bi|power bi|tableau|looker|metabase|posthog|mixpanel|amplitude|reports?|reporting|data (?:sets?|pipelines?|quality|analysis|catalog)|etl|visuali[sz]\w*|kpis?|surveys?|benchmarks?)\b/gi],
  ['agents', 'tools for agents', 'gives an ai agent something to work with', /\b(agents?|llms?|prompts?|multi-agent|orchestrat\w*|workflows?|automat\w*|zapier|n8n|make\.com|skills?|gateway|reasoning|openai|claude|gemini|chatgpt|a2a|x402|agentic|rag|embeddings?|approval|human-in-the-loop)\b/gi],
];
export function topicsOf(s) {
  const name = (s.name.split('/')[1] || '').replace(/[-_.]/g, ' '), title = plain(s.title), d = plain(s.description), n = (re, t) => new Set((t.match(re) || []).map((x) => x.toLowerCase())).size;
  const seen = TOPICS.map(([id, , , re], i) => ({ id, i, v: (n(re, name) * 3 + n(re, title) * 2 + n(re, d)) * (id === 'agents' ? 0.45 : 1) })).filter((x) => x.v >= 1).sort((a, b) => b.v - a.v || a.i - b.i);
  // one weak word that points two ways is no reason to file it anywhere
  if (seen[0]?.v < 2 && seen[1]?.v === seen[0].v) return [];
  return seen.filter((x, k) => k === 0 || (k === 1 && x.v >= 2 && x.v >= seen[0].v * 0.6)).map((x) => x.id);
}

// a key that opens more than this server needs. the words are what a person should know before pasting it
const KEYS = [
  ['wallet', /(?:^|_)(?:private_?key|mnemonic|seed_?phrase|wallet_?key|secret_?phrase|priv_?key)(?:_|$)/i, /\b(wallet|ethereum|solana|evm|blockchain|on-?chain|base mainnet|usdc|x402|mnemonic|seed phrase|0x)\b/i],
  ['cloud', /aws_secret|aws_access|azure_client_secret|google_application_credentials|gcp_(?:key|credentials)|cloudflare_api_(?:key|token)|digitalocean|hcloud|hetzner|kubeconfig|vercel_token|fly_api|heroku_api/i],
  ['database', /database_url|db_url|db_pass|postgres\w*(?:url|uri|pass|conn)|mysql\w*(?:pass|url)|mongo\w*(?:uri|url|conn)|redis_(?:url|pass)|connection_string|service_role/i],
  ['admin', /admin|root_|master_key|superuser|super_?admin/i],
  ['password', /passw(?:or)?d|passwd|passcode/i],
  ['github', /^(?:github|gh)_(?:token|pat|personal_access_token)$|github_personal/i],
];
export function broad(list) { const out = []; for (const e of list) for (const [id, re, also] of KEYS) if (re.test(e.name) && (!also || also.test(`${e.description || ''} ${e.name}`)) && !out.some((x) => x.id === id)) { out.push({ id, name: e.name, ...(e.isRequired && { need: true }) }); break; } return out; }

// expected search visits a month. pages about one mcp server on the best known list bring about 3 each (december 2026, us), and
// that list is far better known than ours, so 3 is what the very best of ours may hope for. how many people use a server moves
// a page between 0.02 and 3; a silent address or an old one takes most of it away. fame is 0 to 5, from the place of the
// maker's own domain among the best known ones
export function worth({ stars = 0, month = 0, fame = 0, domain, up, sleeping, words = 0 }) {
  const use = Math.max((Math.log10(1 + stars) / 4.5) ** 3, (Math.log10(1 + month / 100) / 4.5) ** 3, fame / 5.75);
  return Math.max(0.02, +((0.05 + 2.95 * Math.min(1, use)) * (domain ? 1.1 : 1) * (up === false ? 0.3 : 1) * (sleeping ? 0.6 : 1) * (words < 8 ? 0.8 : 1)).toFixed(3));
}

// does this github repository belong to who put the entry in? an entry may name any repository, a famous one too
const bare = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
export function owns(m, repo) { const [o, n] = repo.split('/').map(bare); if (m.kind === 'github') return o === bare(m.name); const l = bare(m.name.replace(/(?:\.(?:co|com|org|net|gov|ac))?\.[a-z]+$/, '')), like = (a) => a.length > 2 && l.length > 2 && (a.includes(l) || l.includes(a)); return like(o) || (like(n) && !/^(?:mcp|server|servers|registry|agent|agents|tools?|app|api)$/.test(n)); }
