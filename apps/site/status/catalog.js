// the feeds we read and the pages made from them. every address the poller may ask is in SOURCES and nowhere else. the
// words about each service are its page's own; what the feeds say is added at request time
import { statuspageSummary, statuspageIncidents, incidentIoAtom, xaiRss, deepseekFeeds, openrouterRss, googleIncidents } from './parse.js';

const page = (host) => ({ host, urls: { now: `https://${host}/api/v2/summary.json`, list: `https://${host}/api/v2/incidents.json` }, read: { now: (t) => statuspageSummary(t, host), list: (t) => statuspageIncidents(t, host) } });
const GW = 'https://www.google.com/appsstatus/dashboard/', GC = 'https://status.cloud.google.com/';
export const SOURCES = {
  claude: page('status.claude.com'),
  openai: { ...page('status.openai.com'), urls: { now: 'https://status.openai.com/api/v2/summary.json', parts: 'https://status.openai.com/feed.atom', list: 'https://status.openai.com/api/v2/incidents.json' },
    read: { now: (t) => statuspageSummary(t, 'status.openai.com'), parts: (t) => incidentIoAtom(t, 'status.openai.com'), list: (t) => statuspageIncidents(t, 'status.openai.com') } },
  github: page('www.githubstatus.com'),
  perplexity: page('status.perplexity.com'),
  mistral: page('status.mistral.ai'),
  replit: page('status.replit.com'),
  xai: { host: 'status.x.ai', urls: { now: 'https://status.x.ai/feed.xml' }, read: { now: (t) => xaiRss(t, 'status.x.ai') } },
  deepseek: { host: 'status.deepseek.com', urls: { now: 'https://status.deepseek.com/history.rss', ends: 'https://status.deepseek.com/history.atom' },
    read: { now: (t) => deepseekFeeds(t, null, 'status.deepseek.com'), ends: (t, all) => (all.now ? deepseekFeeds(all.now, t, 'status.deepseek.com') : { incidents: [], from: null }) } },
  openrouter: { host: 'status.openrouter.ai', urls: { now: 'https://status.openrouter.ai/history.rss' }, read: { now: (t) => openrouterRss(t, 'status.openrouter.ai') } },
  workspace: { host: 'www.google.com', urls: { now: `${GW}incidents.json` }, read: { now: (t) => googleIncidents(t, 'www.google.com', GW, ['Gemini', 'Gemini Notebook'], /gemini(?! (?:admin console|notebook))/i) } },
  gcloud: { host: 'status.cloud.google.com', urls: { now: `${GC}incidents.json` }, read: { now: (t) => googleIncidents(t, 'status.cloud.google.com', GC, ['Vertex Gemini API'], /gemini (?:enterprise )?api|vertex.*gemini/i) } },
};

// parts: feed is the name the vendor's page uses, ids its ids where two parts share a name, words how to place a notice that
// names no part. core marks what people mean by the service's name: it alone decides yes or no
export const SERVICES = [
  {
    id: 'claude', name: 'claude', vendor: 'anthropic', path: '/is-claude-down', source: ['claude'], official: 'https://status.claude.com', bot: ['loaf', 'tangerine'], main: 'claude.ai',
    title: 'Is Claude down? Live Claude status, checked every minute', description: "Whether Claude is down right now, part by part: claude.ai, the API, Claude Code and Cowork. Read from Anthropic's own status page, with 90 days of outages.",
    parts: [
      { id: 'app', name: 'claude.ai', what: 'the website and the desktop and phone apps', core: true, feed: ['claude.ai'], words: /claude\.ai|multiple models|elevated errors/i },
      { id: 'api', name: 'claude api', said: 'the claude api', what: 'what other apps and api keys use', feed: ['Claude API (api.anthropic.com)'], words: /\bapi\b|multiple models/i },
      { id: 'code', name: 'claude code', what: 'the coding tool, in the terminal and on the web', feed: ['Claude Code'], words: /claude code/i },
      { id: 'cowork', name: 'claude cowork', what: 'the agent that works in your files', feed: ['Claude Cowork'], words: /cowork/i },
      { id: 'console', name: 'claude console', said: 'the claude console', what: 'keys, billing and logs for developers', feed: ['Claude Console (platform.claude.com)'], words: /console/i },
    ], fallback: 'app',
    trouble: ['switch the model in the picker first. many notices name one or two models, and the others can keep working.', "if only claude.ai is affected, an app that uses an api key may still answer. look at the api row.", 'copy your long prompt somewhere safe before you reload. an unsent message can be lost.'],
    fine: ["look for a usage message before you blame the servers. a full five-hour limit also stops replies, and [this tool works out when it ends](/tools/usage-reset).", 'open claude.ai in a private window. if it works there, an extension or an old cookie is the problem.', 'try your phone on mobile data. if that works, the trouble is your network or vpn.'],
    about: [
      { h: 'why claude can be up and still fail for you', md: "**many claude notices are about a model, not the whole service.** a typical title reads \"elevated errors for\" and then a model's name. anthropic marks claude.ai, the api, claude code and cowork together when that happens, because all of them call the same models.\n\nso a red row does not always mean a blank page. it can mean one model in the picker fails while the next one answers." },
      { h: 'app trouble and api trouble', md: "**sign-in and billing notices are usually about claude.ai alone.** notices about connectors, such as gmail or google calendar, can also name claude code and cowork. api errors have their own codes. 500 and 529 are on anthropic's side: an error in its systems, or too many people at once. 429 is a rate limit on your key." },
    ],
    faq: [
      { q: 'what does error 529 from claude mean?', a: "it is anthropic's code for overloaded: too many people at once. wait a few minutes, or pick another model, since each one has its own room. it is not your usage limit. a 500 is also on their side." },
      { q: 'is claude down or did i hit my limit?', a: 'a limit shows a message with the time it ends, and settings, usage shows the same. an outage shows a plain error or no reply at all, and usually several rows above turn at once.' },
      { q: 'does a claude outage stop claude code too?', a: 'often, yes. claude code calls the same models. it has its own row and [its own page](/is-claude-code-down), because its cloud sessions can fail while the chat works.' },
    ],
    aliases: ['/claude-status', '/claude-down', '/claude-outage', '/is-claude-ai-down', '/status/claude'],
  },
  {
    id: 'chatgpt', name: 'chatgpt', vendor: 'openai', path: '/is-chatgpt-down', source: ['openai'], official: 'https://status.openai.com', bot: ['pip', 'emerald'], main: 'chats and sign-in',
    title: 'Is ChatGPT down? Live ChatGPT status, checked every minute', description: "Whether ChatGPT is down right now: chats, sign-in, voice, images, files and search. Read from OpenAI's own status page, with 90 days of outages.",
    parts: [
      { id: 'chat', name: 'chats', what: 'sending a message and getting a reply', core: true, feed: ['Conversations'], ids: ['01JMXBNJXGV1T5GT2M9XA83XNG'], words: /chatgpt|conversation/i },
      { id: 'login', name: 'sign-in', what: 'getting into your account', core: true, feed: ['Login'], ids: ['01JMXBNJXG1S2D9V65P1ZZTD94'], words: /log ?in|sign[- ]?in/i },
      { id: 'voice', name: 'voice', what: 'talking to it out loud', feed: ['Voice mode'], words: /voice/i },
      { id: 'images', name: 'image generation', what: 'making and editing pictures', feed: ['Image Generation'], words: /image/i },
      { id: 'files', name: 'file uploads', what: 'documents, photos and spreadsheets you attach', feed: ['File uploads'], words: /file|upload/i },
      { id: 'search', name: 'search and deep research', what: 'answers that read the web', feed: ['Search', 'Deep Research'], words: /search|research/i },
      { id: 'agent', name: 'work and agent', what: 'longer jobs it carries out for you', feed: ['ChatGPT Work', 'Agent'], words: /\bagent\b|work/i },
    ],
    trouble: ['start a new chat before anything else. one long or broken chat can fail while new ones work.', 'if sign-in is the row in trouble, stay signed in where you already are. signing out can lock you out until it is fixed.', 'uploads, voice and images fail on their own. paste the text instead of the file and carry on.'],
    fine: ["openai's own first step for \"something went wrong\" is to refresh or start a new chat, then clear cookies or try a private window.", 'turn off your vpn, secure dns and privacy extensions for a minute. openai names all of these as causes.', 'on a phone, check that the date and time are set automatically. a wrong clock makes the app refuse to connect.'],
    about: [
      { h: 'how openai splits chatgpt up', md: "**openai lists chatgpt in 15 pieces, and the headline number hides which one broke.** a notice about deep research or plugins counts as chatgpt trouble on its page, while plain chats carry on. we answer yes or no from two pieces only: chats and sign-in. everything else is listed under them." },
      { h: 'chatgpt, the openai api and codex are three things', md: "**the api can fail while chatgpt works, and the other way round.** apps that run on openai's models use the api, which has [its own page](/is-openai-down). the coding tool is on [the codex page](/is-codex-down)." },
    ],
    faq: [
      { q: 'why does chatgpt say something went wrong when nothing is down?', a: 'the message covers many causes: a broken chat, an old cookie, a vpn or an extension. try a new chat, then a private window, then another network.' },
      { q: 'is it an outage or did i reach a limit?', a: "a limit notice names the model or feature and when it resets. on plus and business standard there is a five-hour and a weekly allowance; pro has only the weekly one. [work out your reset here](/tools/usage-reset)." },
      { q: 'what is the official chatgpt status page?', a: "status.openai.com. it covers chatgpt, the api, codex and ads together. here you get only the chatgpt lines, with a plain answer first." },
    ],
    aliases: ['/chatgpt-status', '/chatgpt-down', '/chatgpt-outage', '/is-chat-gpt-down', '/status/chatgpt'],
  },
  {
    id: 'gemini', name: 'gemini', vendor: 'google', path: '/is-gemini-down', source: ['workspace', 'gcloud'], official: 'https://www.google.com/appsstatus/dashboard/', officialName: "google's workspace dashboard", bot: ['starry', 'blue'], main: 'the gemini app',
    title: "Is Gemini down? Live Google Gemini status and outages", description: "Whether Google Gemini is down right now: the Gemini app and the Gemini API on Google Cloud, read from Google's two public status dashboards.",
    parts: [
      { id: 'app', name: 'gemini app', said: 'the gemini app', what: 'gemini.google.com and the phone app', core: true, feed: ['Gemini'] },
      { id: 'cloud', name: 'gemini api on google cloud', said: 'the gemini api on google cloud', what: 'what companies build on, through vertex ai', feed: ['Vertex Gemini API'] },
      { id: 'notebook', name: 'gemini notebook', what: 'notebooklm, under its newer name', feed: ['Gemini Notebook'] },
    ],
    note: "google posts few gemini notices. if it fails for you and there is no notice here, believe your own screen.",
    trouble: ["open [ai studio](https://aistudio.google.com) and try the same prompt. it is a separate service from the gemini app.", "if you only need gemini inside docs or gmail, check whether the side panel fails too. google's notices say which one is hit.", 'pick another model in the menu. google sometimes names a single model in its notice.'],
    fine: ['sign out and try one question. if it works signed out, the problem sits with your account, not with gemini.', 'on a work or school account, ask your admin whether gemini is switched on for you.', 'on android, force stop the app, update it and open it again.'],
    about: [
      { h: 'where google says gemini is down', md: "**there is no single gemini status page.** the app is a line on google's workspace dashboard, made for companies. the api on google cloud has a second dashboard. we read both.\n\na third page, [ai studio status](https://aistudio.google.com/status), covers the developer api. it offers no public feed we can read, so open it yourself if you use an ai studio key." },
      { h: 'what google counts as an outage', md: "**google uses three words: information, disruption and outage.** most gemini notices are the first two, for things like missing chat history or higher error rates. we show those as partly down, never as down." },
    ],
    faq: [
      { q: 'why is there no notice when gemini fails for me?', a: "google only posts a notice once a problem is wide enough. short or regional trouble never reaches its dashboard. check your own account and network, then trust what you see." },
      { q: 'does a gemini outage hit gmail and docs?', a: "sometimes. the gemini side panel in google's apps has failed together with the gemini app. gmail and docs themselves are separate lines on the same dashboard." },
      { q: 'is the gemini api down when the app is?', a: 'not always. the app and the api on google cloud report on different dashboards, and the rows above show each one.' },
    ],
    aliases: ['/gemini-status', '/gemini-down', '/gemini-outage', '/status/gemini'],
  },
  {
    id: 'grok', name: 'grok', vendor: 'xai', path: '/is-grok-down', source: ['xai'], official: 'https://status.x.ai', bot: ['boo', 'indigo'], main: 'grok.com and the apps',
    title: 'Is Grok down? Live Grok status, checked every minute', description: "Whether Grok is down right now: grok.com, the iPhone and Android apps, image generation, voice and the Grok API. Read from xAI's own incident feed.",
    parts: [
      { id: 'web', name: 'grok.com', what: 'grok in the browser', core: true, feed: ['grok-com', '?grok'] },
      { id: 'ios', name: 'iphone app', said: 'the iphone app', what: 'grok on ios', core: true, feed: ['ios-app'] },
      { id: 'android', name: 'android app', said: 'the android app', what: 'grok on android', core: true, feed: ['android-app'] },
      { id: 'imagine', name: 'imagine and voice', what: 'pictures, video and talking', feed: ['imagine', 'voice'] },
      { id: 'api', name: 'grok api', said: 'the grok api', what: 'what other apps and api keys use', feed: ['api-chat', 'api-global', 'api-us', 'api-imagine', 'api-voice', '?grok-api'] },
    ],
    trouble: ['try the other door. grok.com and the phone apps are listed apart and do not always fail together.', "if pictures or files fail but text works, ask in words and come back for the image. xai lists imagine on its own.", 'grok inside x is part of x. if x itself is slow, no fix on this page will help.'],
    fine: ['sign out of grok.com and back in. a stale session looks just like an outage.', 'update the app. an old version can stop working after a change on the server.', 'check whether you have used up your plan. a used-up allowance stops replies while everything else reads fine.'],
    about: [
      { h: 'what xai tells people', md: "**xai lists every notice once for each part it touches.** one bad evening can show up four times in its feed: web, iphone, android and imagine. we count it once.\n\nthe same feed carries cursor (now grok build) and grok bot. they have pages of their own: [cursor](/is-cursor-down) and [grok bot](/is-grok-bot-down)." },
      { h: 'what we can and cannot see', md: "**we read xai's public feed of notices, not its status page.** the feed says when something is wrong. it has no line that says all is well, so the best news here is that xai has no open notice." },
    ],
    faq: [
      { q: 'is grok down or is x down?', a: "try grok.com. it does not need the x app. if grok.com answers and grok inside x does not, the trouble is on x's side, which this feed does not cover." },
      { q: 'why do images fail when grok still chats?', a: 'imagine, the part that makes pictures, runs apart from the chat and has its own row above.' },
      { q: 'is the grok api covered?', a: 'yes, on the last row. a developer problem with one model shows there and does not turn the main answer to yes.' },
    ],
    aliases: ['/grok-status', '/grok-down', '/grok-outage', '/status/grok'],
  },
  {
    id: 'copilot', name: 'github copilot', short: 'copilot', vendor: 'github', path: '/is-copilot-down', source: ['github'], official: 'https://www.githubstatus.com', bot: ['boxo', 'violet'], main: 'copilot itself',
    title: 'Is Copilot down? Live GitHub Copilot status and outages', description: "Whether GitHub Copilot is down right now, or only one of the AI models behind it. Read from GitHub's status page. Microsoft Copilot is explained too.",
    parts: [
      { id: 'copilot', name: 'copilot', what: 'suggestions, chat and the agent', core: true, feed: ['Copilot'], words: /copilot/i },
      { id: 'models', name: 'model providers', said: 'the model providers behind it', what: 'the outside models copilot lets you pick', feed: ['Copilot AI Model Providers'], words: /availability for|degraded model|gpt|claude|gemini|mai /i },
    ], only: /copilot/i, fallback: 'copilot',
    note: 'this is github copilot, the coding tool. microsoft copilot, the chat assistant, is a different service with no public feed we can read. microsoft posts its news at [status.cloud.microsoft](https://status.cloud.microsoft).',
    trouble: ['switch the model in the chat picker. when only the providers row is in trouble, another model usually answers.', 'keep coding. your editor, your files and git do not need copilot.', "if git pushes and pull requests fail too, it is wider than copilot. github's page shows every part."],
    fine: ['in vs code, run **developer: chat diagnostics** from the command palette and read the reachability section.', "github's docs say a proxy whose address starts with https:// is not supported. ask your office it team if you are behind one.", 'check that your seat is still active. a removed licence looks like copilot going quiet.'],
    about: [
      { h: 'copilot or the model behind it', md: "**github lists two lines for copilot: the tool, and the ai models it borrows.** many notices are about a single model running short. copilot keeps working, that one choice in the picker does not. our yes or no follows the first line." },
      { h: 'which copilot do you mean', md: "**two products share the name.** github copilot writes code in your editor. microsoft copilot chats on the web, in windows and in office. an outage of one says nothing about the other. the rows, numbers and notices here are github's." },
    ],
    faq: [
      { q: 'is microsoft copilot down?', a: 'we cannot tell you: microsoft offers no public feed for it that we can read. look at status.cloud.microsoft, or your admin centre if you have a work account.' },
      { q: 'why do suggestions stop when nothing is down?', a: 'look at the network first. a proxy, a firewall or a vpn can block the connection. chat diagnostics in vs code shows which address fails.' },
      { q: 'does a github outage take copilot with it?', a: 'it can. some notices list copilot next to pages, actions or the api. when that happens copilot appears above like any other notice.' },
    ],
    aliases: ['/copilot-status', '/copilot-down', '/github-copilot-status', '/is-github-copilot-down', '/status/copilot'],
  },
  {
    id: 'claude-code', name: 'claude code', vendor: 'anthropic', path: '/is-claude-code-down', source: ['claude'], official: 'https://status.claude.com', bot: ['tofu', 'coral'], main: 'claude code',
    title: 'Is Claude Code down? Live Claude Code status by part', description: "Whether Claude Code is down right now, and if the cause is the tool, the Claude API or sign-in. Read from Anthropic's status page, with what to try.",
    parts: [
      { id: 'code', name: 'claude code', what: 'the terminal tool, the editor add-ons and cloud sessions', core: true, feed: ['Claude Code'], words: /claude code/i },
      { id: 'api', name: 'claude api', said: 'the claude api', what: 'the models it calls, and all of it if you use a key', feed: ['Claude API (api.anthropic.com)'], words: /\bapi\b/i },
      { id: 'app', name: 'claude.ai', what: 'where a subscription signs in', feed: ['claude.ai'], words: /claude\.ai/i },
    ],
    trouble: ['switch the model with `/model`. many notices name one or two models.', 'your work is on your disk. close the terminal, and `claude --resume` in the same folder brings the session back later.', 'if you use a cloud session, check its files before you go on. anthropic has warned about missing files after one outage.'],
    fine: ['run `/doctor` inside claude code. it checks the install, settings and extensions and offers fixes.', 'if it will not start at all, run `claude doctor` from your shell.', '"you\'ve hit your session limit" is your plan, and it [ends at a set time](/tools/usage-reset). a 500 or 529 is their side. "request rejected (429)" can be a temporary capacity issue, or a stray api key: `/status` shows which login is in use.'],
    about: [
      { h: 'three things have to be up', md: "**claude code leans on the claude api for every answer, and on claude.ai to sign in with a plan.** so it can fail while its own row is fine. read the rows in order: the tool, then the models, then the sign-in." },
      { h: 'terminal and cloud fail differently', md: "**the terminal tool runs on your computer and only the answers come from anthropic.** cloud sessions run on anthropic's machines, so files and long jobs can be affected too. notices about \"claude code on the web\" are about the second kind." },
    ],
    faq: [
      { q: 'claude works but claude code does not. why?', a: 'cloud sessions, the login and the tool itself have trouble of their own. look at the first row, then run /doctor.' },
      { q: 'do i lose my session when claude code goes down?', a: 'a terminal session is kept on your computer. run claude --resume in the same folder to pick it up.' },
      { q: 'can i keep working during an outage?', a: 'with another model from another company, yes. a bot or tool that is tied to claude alone has to wait.' },
    ],
    aliases: ['/claude-code-status', '/claude-code-down', '/claude-code-outage', '/status/claude-code'],
  },
  {
    id: 'codex', name: 'codex', vendor: 'openai', path: '/is-codex-down', source: ['openai'], official: 'https://status.openai.com', bot: ['hoot', 'mint'], main: 'codex',
    title: 'Is Codex down? Live OpenAI Codex status by part', description: "Whether OpenAI Codex is down right now: the CLI, the web version, the VS Code extension and the desktop app. Read from OpenAI's own status page.",
    parts: [
      { id: 'cli', name: 'codex cli', said: 'the codex cli', what: 'codex in the terminal', core: true, feed: ['CLI'], words: /\bcli\b/i },
      { id: 'web', name: 'codex on the web', what: 'cloud tasks and pull request reviews', core: true, feed: ['Codex on Web'], words: /codex/i },
      { id: 'ide', name: 'vs code extension', said: 'the vs code extension', what: 'codex in the editor', core: true, feed: ['VS Code extension'], words: /vs ?code|extension/i },
      { id: 'desktop', name: 'codex in the chatgpt app', what: 'the desktop version', core: true, feed: ['Codex in ChatGPT Desktop'], words: /desktop/i },
      { id: 'api', name: 'codex api', said: 'the codex api', what: 'the service all of them call', core: true, feed: ['Codex API'], words: /codex api/i },
    ], only: /codex/i,
    trouble: ['move to another surface. the cli, the web and the extension have separate rows, and one can work when another does not.', 'cloud tasks wait on openai. run the job in the cli instead if its row is fine.', 'leave a long job alone for a few minutes. codex retries a dropped connection by itself.'],
    fine: ['type `/status` in a codex session. it shows the model and what is left of your limits.', '"stream disconnected" is often a proxy or vpn. look for an old `HTTPS_PROXY` in your shell.', 'log out and in again. a stale login keeps failing after your plan changes.'],
    about: [
      { h: 'five doors into the same tool', md: "**codex runs in the terminal, on the web, in vs code and inside the chatgpt desktop app.** openai gives each a row. we say codex is down when at least half of them are, and partly down when it is fewer." },
      { h: 'limit or outage', md: "**a used-up allowance is an easy false alarm.** chatgpt and codex share one allowance on most paid plans, so an afternoon in chatgpt with a heavy model can stop codex. [work out when it comes back](/tools/usage-reset)." },
    ],
    faq: [
      { q: 'why does codex say stream disconnected?', a: 'the connection dropped before the answer finished. if every row above is up, look at your proxy, vpn or firewall first.' },
      { q: 'does codex go down with chatgpt?', a: 'not always. they share sign-in and some models, but openai reports them apart. compare with [the chatgpt page](/is-chatgpt-down).' },
      { q: 'when do codex limits reset?', a: 'plus and business standard have a five-hour and a weekly limit. pro and business premium have only the weekly one. your own times are in settings, usage.' },
    ],
    aliases: ['/codex-status', '/codex-down', '/codex-outage', '/status/codex'],
  },
  {
    id: 'cursor', name: 'cursor', vendor: 'cursor', path: '/is-cursor-down', source: ['xai'], official: 'https://status.x.ai', officialName: 'the status page cursor shares with xai', bot: ['drip', 'sky'], main: 'the cursor editor',
    title: 'Is Cursor down? Live Cursor status, editor and agents', description: 'Whether Cursor is down right now: the editor, the CLI, cloud agents and the outside models it uses. Read from the official feed, with 90 days of outages.',
    parts: [
      { id: 'editor', name: 'the editor', what: 'cursor, now called grok build, on your computer', core: true, feed: ['cursor-desktop', '?cursor'] },
      { id: 'cli', name: 'the terminal version', what: 'cursor in the command line', feed: ['cursor-cli'] },
      { id: 'agents', name: 'cloud agents', what: 'jobs that run on their machines', feed: ['cloud-agents', 'agent-sdk', 'automations'] },
      { id: 'review', name: 'review agents', what: 'bugbot and pull request reviews', feed: ['review-agents', 'review-agents-bugbot'] },
      { id: 'web', name: 'website, dashboard and iphone app', what: 'your account, and agents away from your desk', feed: ['cursor-com', 'enterprise-dashboard', 'cursor-ios', 'origin'] },
      { id: 'models', name: 'outside models', what: 'claude, gpt and the others it can use', feed: ['third-party-models'] },
    ],
    trouble: ['if the outside models row is in trouble, pick a model from another company in the chat.', 'your files are local. editing, search and git carry on without the ai.', 'if cloud agents are the problem, run the same job in the editor.'],
    fine: ['open cursor settings, network and run the diagnostics. it tests each connection it needs.', 'behind an office network or vpn, set **http compatibility mode** to http/1.1 in the network settings and restart. newer versions call the page grok build settings.', 'reload the window. an agent that hangs in one window can work in a fresh one.'],
    about: [
      { h: 'where cursor reports trouble now', md: "**cursor has been called grok build since 30 november 2026, and its old status address leads to xai's status page.** the two now share one feed, where cursor's parts carry the name grok build. we translate them back: \"grok build: desktop\" is the editor you know." },
      { h: 'the editor and the agents', md: "**many notices are about agents that run in the cloud, not about the editor.** that is why the answer at the top follows the editor alone. the table above sets the two side by side." },
    ],
    faq: [
      { q: 'why is cursor stuck on thinking?', a: 'if no notice is open above, look for a proxy that holds back streamed answers. the network diagnostics in cursor settings show it.' },
      { q: 'does a claude or gpt outage stop cursor?', a: 'only for that model. it shows on the outside models row. choose another one and keep going.' },
      { q: 'can i work in cursor while it is down?', a: 'as a plain editor, yes. your code is on your computer. chat, tab completion and agents need the servers.' },
    ],
    aliases: ['/cursor-status', '/cursor-down', '/cursor-outage', '/status/cursor'],
  },
  {
    id: 'perplexity', name: 'perplexity', vendor: 'perplexity', path: '/is-perplexity-down', source: ['perplexity'], official: 'https://status.perplexity.com', bot: ['goo', 'cyan'], main: 'the website and the app',
    title: 'Is Perplexity down? Live Perplexity status by part', description: "Whether Perplexity is down right now: the website, the app, Computer and the Sonar API, each on its own row. Read from Perplexity's own status page.",
    parts: [
      { id: 'web', name: 'website', said: 'the website', what: 'perplexity.ai in the browser', core: true, feed: ['Website'], words: /website|site|outage$/i },
      { id: 'app', name: 'app', said: 'the app', what: 'the phone and desktop apps', core: true, feed: ['App'], words: /\bapp\b/i },
      { id: 'computer', name: 'computer', what: 'the agent that does jobs for you, and its connectors', feed: ['Computer'], words: /computer|sandbox|connector|slack|integration/i },
      { id: 'api', name: 'api', said: 'the api', what: 'sonar, for developers', feed: ['API'], words: /\bapi\b|sonar/i },
    ], fallback: 'web',
    trouble: ['try the app if the website fails, or the other way round. they are listed apart.', 'for a quick fact, any search engine will do until it is back.', 'if only computer is in trouble, normal questions still work.'],
    fine: ['reload once, then try a private window. an extension that blocks scripts can stop answers from loading.', 'if you picked a model by hand, go back to the default one.', 'turn the vpn off and try again.'],
    about: [
      { h: 'a quiet status page', md: "**perplexity posts few notices.** that can be good news, and it can also mean short trouble goes unposted. so if the site fails for you and every row says up, give it a few minutes and look again." },
      { h: 'how we sort the notices', md: "**perplexity's list does not say which part a notice belongs to.** we read the title: \"sandbox\" goes under computer, \"sonar\" under the api. a title that says neither counts against the website, so we never make things look better than they are." },
    ],
    faq: [
      { q: 'is perplexity down or is it my network?', a: 'open it on your phone with wifi off. if it loads there, the problem is your network, your vpn or an extension.' },
      { q: 'is the perplexity api the same as the site?', a: 'no. sonar, the api, has its own row and its own trouble.' },
      { q: 'how often is this checked?', a: "about once a minute, from perplexity's own status page. the time of the last answer is at the top." },
    ],
    aliases: ['/perplexity-status', '/perplexity-down', '/status/perplexity'],
  },
  {
    id: 'openai', name: 'the openai api', short: 'openai api', vendor: 'openai', path: '/is-openai-down', source: ['openai'], official: 'https://status.openai.com', bot: ['bruin', 'emerald'], main: 'responses and chat completions',
    title: 'OpenAI status: is the OpenAI API down right now?', description: "Live OpenAI API status: responses, chat completions, realtime, images, files and batch. Read from OpenAI's status page, with 90 days of incidents.",
    parts: [
      { id: 'responses', name: 'responses', what: 'the main way apps call the models', core: true, feed: ['Responses'], words: /responses|\bapis?\b/i },
      { id: 'chat', name: 'chat completions', what: 'the older call many apps still use', core: true, feed: ['Chat Completions'], words: /completions|\bapis\b/i },
      { id: 'realtime', name: 'realtime and audio', what: 'voice in and out', feed: ['Realtime', 'Audio', 'Live'], words: /realtime|audio/i },
      { id: 'images', name: 'images', what: 'making pictures from code', feed: ['Images'], words: /image api/i },
      { id: 'data', name: 'embeddings, files and batch', what: 'the background jobs', feed: ['Embeddings', 'Files', 'Batch', 'Fine-tuning'], words: /embedding|batch|fine-?tun/i },
      { id: 'agents', name: 'agents', what: 'hosted agents and tools', feed: ['Agents', 'Decisions'] },
      { id: 'login', name: 'platform sign-in', what: 'the dashboard, not your running keys', ids: ['01JSM5RTJWHRWDTS6Q604VEW3B'], feed: ['Login'] },
    ],
    trouble: ['retry with a growing pause, not in a tight loop. a burst of retries can put you over your own rate limit.', 'try a second model. a notice can be about one family only.', 'move jobs that can wait to batch, or hold them until the row is up.'],
    fine: ['read the code. 401 is your key, 429 is your limit or an empty balance, and 500 or 503 is their side.', 'send one tiny request with curl from another network. it tells you in seconds whose problem it is.', 'look at your usage page. a monthly budget you set yourself also stops calls.'],
    about: [
      { h: 'the api is not chatgpt', md: "**openai reports the api and chatgpt as two groups, and one can fail without the other.** if a person cannot open chatgpt, look at [the chatgpt page](/is-chatgpt-down). if an app you use says its ai is unavailable, this is the right one." },
      { h: 'what the percentages leave out', md: "**openai's page gives an uptime figure averaged over every plan and model.** it says so itself, in small print. a bad hour for one model barely moves it. the days and lengths here are counted from the notices instead." },
    ],
    faq: [
      { q: 'what is the difference between a 429 and a 503?', a: 'a 429 is about you: too many requests, or no credit left. a 503 is about them: the servers are too busy. only the second one counts as trouble here.' },
      { q: 'do my api keys work when sign-in is down?', a: 'as a rule, yes. platform sign-in is the dashboard. a running key does not go through it.' },
      { q: 'can i get this as data?', a: 'yes. add .json to the short address: /status/openai.json. it needs no key.' },
    ],
    aliases: ['/openai-status', '/openai-down', '/openai-api-status', '/status/openai'],
  },
  {
    id: 'deepseek', name: 'deepseek', vendor: 'deepseek', path: '/is-deepseek-down', source: ['deepseek'], official: 'https://status.deepseek.com', bot: ['puff', 'blue'], main: 'the deepseek chat',
    title: 'Is DeepSeek down? Live DeepSeek status, chat and API', description: "Whether DeepSeek is down right now, chat and API apart. Read from DeepSeek's own incident feed, with its notices in English and how long each lasted.",
    parts: [
      { id: 'chat', name: 'chat', said: 'the chat', what: 'the website and the app', core: true, feed: ['chat'], words: /web|chat/i },
      { id: 'api', name: 'api', said: 'the api', what: 'what other apps and api keys use', feed: ['api'], words: /\bapi\b/i },
      { id: 'search', name: 'web search', said: 'web search', what: 'answers that read the web', feed: ['search'], words: /search/i },
    ], fallback: 'chat',
    trouble: ['if only the api row is in trouble, the free chat still works, and the reverse.', "deepseek's models are open. other hosts run them, so an app that lets you pick a host can carry on.", 'expect little detail. the feed carries only the latest word on each notice.'],
    fine: ['"server busy" can show up without a notice. try again in a few minutes.', 'for the api, a 402 means your balance is empty and a 503 means their servers are full.', 'try another browser or network before you give up.'],
    about: [
      { h: 'chat and api, side by side', md: "**deepseek names the exact model in its notices.** a notice about the api of one model does not mean the chat is down. the table above counts the two apart." },
      { h: 'notices in two languages', md: "**deepseek writes each notice in chinese and english.** we keep the english half. its feed has no line that says all is well, so the best news here is that no notice is open." },
    ],
    faq: [
      { q: 'why does deepseek say server busy?', a: 'too many people are asking at once. it is not always posted as an outage. wait a few minutes and send it again.' },
      { q: 'what does deepseek error 503 mean?', a: "deepseek's docs call it server overloaded and tell you to wait a little and send the request again." },
      { q: 'can i use deepseek somewhere else while it is down?', a: 'yes. the models are openly available and several other companies host them.' },
    ],
    aliases: ['/deepseek-status', '/deepseek-down', '/status/deepseek'],
  },
  {
    id: 'openrouter', name: 'openrouter', vendor: 'openrouter', path: '/is-openrouter-down', source: ['openrouter'], official: 'https://status.openrouter.ai', bot: ['hop', 'violet'], main: 'openrouter itself',
    title: 'Is OpenRouter down? Live OpenRouter status and incidents', description: "Whether OpenRouter is down right now, or only one of the model providers behind it. Read from OpenRouter's own incident feed, with recent incidents.",
    parts: [
      { id: 'router', name: 'openrouter itself', what: 'sign-in, the api and routing', core: true, words: /openrouter\.ai|sign-?in|sign-?up|all (?:models|requests)|\brouting\b|web ?hook|site|api (?:is|down|errors)/i },
      { id: 'providers', name: 'one provider or model', what: 'a company behind it is having trouble', words: /model|provider|requests (?:to|routed)|azure|errors on/i },
      { id: 'reports', name: 'logs and usage', what: 'late numbers, not failed requests', words: /usage|activity|report|logs|metrics/i },
    ], fallback: 'router',
    trouble: ['if one provider is in trouble, openrouter normally moves you to the next one by itself.', 'list a second model in the `models` field of your request, and it is tried when the first one fails.', 'if openrouter itself is down, call the model company directly with its own key.'],
    fine: ['open the page of the model and look at its providers. a model with one provider has nowhere to fall back to.', 'check your credits. an empty balance stops paid models at once.', 'make sure `allow_fallbacks` is not set to false in your request.'],
    about: [
      { h: 'down at the router or behind it', md: "**openrouter stands between your app and many model companies.** when google or azure has a bad hour, openrouter posts a notice too, though the router works. we keep those apart: only trouble with openrouter itself changes the answer to yes." },
      { h: 'how we read its notices', md: "**the feed does not say how bad a notice is or which part it touches.** we sort by the title, and call any open notice about the router partly down. we have no level for fully down here." },
    ],
    faq: [
      { q: 'does openrouter switch provider by itself?', a: 'yes, by default. it turns to the next provider of the same model. switching to another model only happens if you list one.' },
      { q: 'why does one model fail while others work?', a: 'its provider is in trouble, or it has only one. look at the second row and at the notices.' },
      { q: 'is planned maintenance counted?', a: 'no. openrouter announces it ahead of time, and we leave it out of the numbers.' },
    ],
    aliases: ['/openrouter-status', '/openrouter-down', '/status/openrouter'],
  },
  {
    id: 'mistral', name: 'mistral', vendor: 'mistral', path: '/is-mistral-down', source: ['mistral'], official: 'https://status.mistral.ai', bot: ['wisp', 'tangerine'], main: 'vibe and the main api',
    title: 'Is Mistral down? Live status of Vibe (Le Chat) and the API', description: "Whether Mistral is down right now: Vibe, the app once called Le Chat, the completion API, agents, audio and OCR. Read from Mistral's own status page.",
    parts: [
      { id: 'vibe', name: 'vibe', what: 'the assistant that used to be called le chat', core: true, feed: ['Vibe'], words: /vibe|le chat/i },
      { id: 'completion', name: 'completion api', said: 'the completion api', what: 'the main way apps call the models', core: true, feed: ['Completion API'], words: /completion|mistral services|elevated error rate|api service|availab|^GLM|ML4/i },
      { id: 'agents', name: 'agents and conversations', what: 'longer jobs through the api', feed: ['Agents API', 'Conversations API', 'Workflows API'], words: /agent|conversation|workflow/i },
      { id: 'media', name: 'audio, ocr and embeddings', what: 'speech, documents and search', feed: ['Audio API', 'OCR API', 'Embedding API'], words: /audio|ocr|embedding/i },
      { id: 'console', name: 'console and files', what: 'keys, files and batch jobs', feed: ['Console', 'Files API', 'Batch API'], words: /console|files|batch/i },
    ], fallback: 'console',
    trouble: ['in vibe, switch the model. several notices are about one model while the rest answer.', 'if vibe work or vibe code hangs, start a new session. old ones have failed to resume after trouble.', "mistral publishes many of its models openly, so another host or your own computer can stand in."],
    fine: ['sign in at chat.mistral.ai with the address you used for le chat. the account moved over with the new name.', 'for the api, look at the limits on your workspace in the console.', 'try a private window to rule out an extension.'],
    about: [
      { h: 'le chat is now vibe', md: "**mistral renamed its assistant.** if you search for le chat trouble, the row to read is vibe. accounts, plans and old chats carried over, according to mistral's help pages." },
      { h: 'a very detailed list', md: "**mistral posts small things that others keep to themselves.** a slow text-to-speech call gets a notice of its own. many notices here do not mean mistral breaks more often. look at the first two rows of the table, they are what most people use." },
    ],
    faq: [
      { q: 'is le chat down?', a: "le chat is called vibe now. its row is at the top, and it follows mistral's own page." },
      { q: 'why are there so many mistral notices?', a: 'mistral reports each small api apart, down to audio and ocr. only vibe and the completion api change our answer.' },
      { q: 'can i run mistral models without mistral?', a: 'many of them, yes. they are published openly and run on other hosts or a strong computer of your own.' },
    ],
    aliases: ['/mistral-status', '/mistral-down', '/le-chat-status', '/is-le-chat-down', '/status/mistral'],
  },
  {
    id: 'replit', name: 'replit', vendor: 'replit', path: '/is-replit-down', source: ['replit'], official: 'https://status.replit.com', bot: ['cheep', 'sun'], main: 'replit.com and the agent',
    title: 'Is Replit down? Live Replit status, Agent and publishing', description: "Whether Replit is down right now: the site, Replit Agent, publishing and the apps you already published. Read every minute from Replit's own status page.",
    parts: [
      { id: 'site', name: 'replit.com', what: 'the site and your projects', core: true, feed: ['replit.com', 'Development Sandboxes'], words: /replit\.com|platform access|temporary outage|chats? (?:are|is)|workspace|repls|login/i },
      { id: 'agent', name: 'replit agent', what: 'the ai that builds for you', core: true, feed: ['Replit Agent'], words: /agent|anthropic|model/i },
      { id: 'publish', name: 'publishing', what: 'putting an app online', feed: ['Publishing'], words: /publish|deploy/i },
      { id: 'apps', name: 'published apps', what: 'what your visitors see', feed: ['Published Apps', 'Published App Databases'], words: /deployed apps|published app/i },
      { id: 'more', name: 'connectors and sign-in', what: 'mcp, integrations and replit auth', feed: ['Integrations', 'Replit Auth', 'Replit MCP Server', 'Mobile App'], words: /connector|integration|mcp|billing|plan|voice|mobile/i },
    ], fallback: 'more',
    trouble: ['check the published apps row first. your live app can be fine while the editor is not.', 'let one publish finish or fail before you start another.', 'download your code or push it to github as soon as the site opens. then the next outage costs you less.'],
    fine: ['reload the project. a sleeping one takes a moment to wake.', 'an agent that stops mid-job may have used up your credits. look at your usage.', 'try another browser, with extensions off.'],
    about: [
      { h: 'building and running are separate', md: "**replit has a building side and a running side.** the agent can fail, or publishing can, while apps that are already online keep serving visitors. the rows show which side you are on." },
      { h: 'borrowed models', md: "**replit agent thinks with models from other companies.** when one of them has a bad hour, the agent does too, and replit says so in its notice. compare with [claude](/is-claude-down) when the agent slows down." },
    ],
    faq: [
      { q: 'is my published app down too?', a: 'look at its row above. it runs apart from the editor and the agent.' },
      { q: 'why did replit agent stop halfway?', a: 'a model problem, a used-up balance or a stuck project. if the agent row is up, reload and ask it to carry on.' },
      { q: 'where do the times come from?', a: "from replit's own notices. they are shown in your time zone when your browser lets us." },
    ],
    aliases: ['/replit-status', '/replit-down', '/status/replit'],
  },
  {
    id: 'grok-bot', name: 'grok bot', vendor: 'xai', path: '/is-grok-bot-down', source: ['xai'], official: 'https://status.x.ai', bot: ['egg', 'pink'], main: 'grok bot',
    title: 'Is Grok Bot down? Live Grok Bot status and outages', description: "Whether Grok Bot is down right now, along with its computers and image making. Read from xAI's own incident feed, with 90 days of outages.",
    parts: [
      { id: 'bot', name: 'grok bot', what: 'your bots, their chats and routines', core: true, feed: ['grok-bot', '?grok-bot'] },
      { id: 'computer', name: 'bot computer', what: 'the machine a bot works on', feed: ['grok-bot-computer'] },
      { id: 'imagine', name: 'images in grok bot', what: 'pictures your bots make', feed: ['grok-bot-imagine'] },
      { id: 'agents', name: 'cloud agents', what: 'named together with grok bot in some notices', feed: ['cloud-agents'] },
    ],
    trouble: ['look at anything a bot was due to do in that time, and run the important ones again by hand.', 'send your message once, then wait. repeating it can start the same job twice.', 'keep a copy of the instructions you gave each bot. you need them if you want to run it anywhere else.'],
    fine: ['check your usage. grok bot and grok draw on one weekly pool on the x subscription, so a busy day in grok can stop your bots. that is not an outage.', 'open it on another device. if it works there, update or reinstall the app.', 'ask a second bot something small. if it answers, only the first one is stuck.'],
    about: [
      { h: 'grok and grok bot are not the same', md: "**grok is the chat. grok bot runs bots that work for you.** xai lists them apart, and either can fail alone. for the chat, see [the grok page](/is-grok-down)." },
      { h: 'why some notices name two products', md: "**xai has posted notices that name grok bot and cloud agents together.** cloud agents is the service cursor (now grok build) uses too. that is why it has a row on this page." },
    ],
    faq: [
      { q: 'will my bots catch up after an outage?', a: 'do not count on it. look at each routine that was due while the notice was open, and run what you still need.' },
      { q: 'is grok bot down or am i out of usage?', a: 'an empty weekly allowance shows a message about usage. an outage shows errors for every bot at once, and a notice above.' },
      { q: 'who makes this page?', a: 'dusk bot, which also makes an app for running bots, so we compete with grok bot. the numbers are counted from the feed xai publishes, and nothing is added to them.' },
    ],
    aliases: ['/grok-bot-status', '/grok-bot-down', '/status/grok-bot'],
  },
];
export const byId = new Map(SERVICES.map((s) => [s.id, s]));
export const byPath = new Map(SERVICES.map((s) => [s.path, s]));
