// the two small tools that share the status pages' look. both work in the browser and send nothing anywhere: the form, the
// rules (with the day we read them) and the words are here, the working in public/landing/tools/<name>.js
const READ = '28 december 2026';
const crumb = (name) => `<p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span><a href="/tools">free tools</a><span aria-hidden="true">/</span>${name}</p>`;
const faq = (t, { inline }) => `<section class="wrap st-faq" aria-labelledby="questions"><h2 id="questions">questions</h2><div>${t.faq.map((q) => `<div><h3>${inline(q.q)}</h3><p>${inline(q.a)}</p></div>`).join('')}</div></section>`;
const more = (h, items) => `<section class="wrap st-tools" aria-labelledby="more"><h2 id="more">${h}</h2><ul>${items.map(([href, b, s]) => `<li><a href="${href}"><b>${b}</b><span>${s}</span></a></li>`).join('')}</ul></section>`;

export const TOOLS = [
  {
    path: '/tools/usage-reset', nav: 'Usage reset helper', script: 'tools/usage-reset.js',
    title: 'Claude limit reset time, and Codex and ChatGPT usage too', description: 'Work out when your Claude, Codex or ChatGPT limit resets. Enter when you started and get the time it ends. The rules are quoted from the help pages, with dates.',
    faq: [
      { q: 'when does the claude five-hour limit reset?', a: 'five hours after the first message of the session, all at once. it does not refill bit by bit.' },
      { q: 'when does the codex limit reset?', a: 'on plus and business standard the five-hour period starts with your first request that uses the allowance after the last one ended. on plus with separate chat limits, that is your first request in work or codex. the weekly limit has its own date, shown in settings, usage. pro and business premium have only the weekly limit.' },
      { q: 'does the five-hour reset give me my weekly usage back?', a: 'no, for all of them. the two are counted apart. when the weekly one is used up, a fresh five hours does not help.' },
      { q: 'can you see how much i have left?', a: 'no. only claude or chatgpt know that. this works from the time you type in, and nothing leaves your browser.' },
    ],
    body(x) {
      return `<div class="st st-tool">
<header class="st-top wrap">${crumb('usage reset')}<h1>when does my limit reset?</h1><p class="st-now">claude counts five hours from your first message. codex and chatgpt count from the first request that uses the five-hour allowance. say when that was, and this gives you the time it ends.</p></header>
<form class="wrap st-form" data-reset>
<fieldset class="st-pick"><legend>which one</legend><label><input type="radio" name="ai" value="claude" checked><span>claude</span></label><label><input type="radio" name="ai" value="codex"><span>codex</span></label><label><input type="radio" name="ai" value="chatgpt"><span>chatgpt</span></label></fieldset>
<div class="st-fields">
<label>your plan<select name="plan"><option value="five">free, pro, max or team</option><option value="five-ultra">ultra, not verified</option><option value="weekly">ultra, verified</option></select></label>
<label><span data-label>first message sent at</span><input type="time" name="started" required></label>
<button class="btn" type="button" data-now>i'm starting now</button>
</div>
<div class="st-back" data-out aria-live="polite"><p class="st-answer" data-big><b>five hours</b> after your first message.</p><p class="st-now" data-small>type the time above to see yours.</p></div>
<div class="st-scene st-hours is-down" data-scene><svg class="st-ground" viewBox="0 0 848 176" shape-rendering="crispEdges" aria-hidden="true"><g data-ground></g><g data-who transform="translate(740 47)"><svg width="72" height="72" viewBox="0 0 100 100">${x.bot('claude', 'down')}</svg></g></svg></div>
<fieldset class="st-week"><legend>your weekly limit</legend><p>copy the day and time from settings, usage. it is set per account, so nobody can work it out for you.</p><div class="st-fields"><label>day<select name="day"><option value="">pick one</option>${['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((d, i) => `<option value="${(i + 1) % 7}">${d}</option>`).join('')}</select></label><label>time<input type="time" name="at"></label></div><p class="st-now" data-week aria-live="polite"></p></fieldset>
<p class="st-save"><button class="btn" type="button" data-ics disabled>add it to my calendar</button><span>kept in this browser only. <button type="button" class="st-link" data-forget>forget it</button></span></p>
</form>
<section class="wrap st-record" aria-labelledby="rules"><h2 id="rules">the rules, as the companies write them</h2><table><thead><tr><th scope="col">plan</th><th scope="col">five hours</th><th scope="col">weekly</th></tr></thead><tbody>
<tr><th scope="row">claude free</th><td data-label="five hours">yes</td><td data-label="weekly">not stated</td></tr>
<tr><th scope="row">claude pro, max and team</th><td data-label="five hours">yes, from your first message</td><td data-label="weekly">yes, at a fixed time set for your account</td></tr>
<tr><th scope="row">claude ultra, not verified</th><td data-label="five hours">yes, from your first message</td><td data-label="weekly">yes</td></tr>
<tr><th scope="row">claude ultra, verified</th><td data-label="five hours">no</td><td data-label="weekly">yes</td></tr>
<tr><th scope="row">chatgpt and codex on plus and business standard</th><td data-label="five hours">yes, from the first request that uses the allowance</td><td data-label="weekly">yes, both must have room</td></tr>
<tr><th scope="row">chatgpt and codex on pro and business premium</th><td data-label="five hours">no</td><td data-label="weekly">yes</td></tr>
</tbody></table>
<p><strong>claude.</strong> its help page says "your limit resets in full five hours later". chat, claude code and the desktop app draw on the same limit. <a href="https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work" rel="noopener">how usage limits work</a>, read ${READ}.</p>
<p><strong>codex and chatgpt.</strong> openai says the five-hour reset "doesn't refill the weekly allowance". text replies on instant do not count, and do not start it. higher reasoning, voice, image generation and codex tasks do. on plus with separate chat limits, the period starts with your first request in work or codex. <a href="https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits" rel="noopener">shared usage limits</a> and <a href="https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex" rel="noopener">managing usage</a>, read ${READ}.</p>
<p><strong>chatgpt free and go.</strong> openai's pages give no period we could quote on that day, so the tool leaves those plans out. the limit notice in the app names your time.</p>
<p class="st-fine">the companies change these rules and sometimes hand out extra resets. what settings, usage says always wins.</p></section>
${faq(this, x)}
${more('not your limit?', [['/is-claude-down', 'is claude down?', 'every part of it, checked about once a minute.'], ['/is-codex-down', 'is codex down?', 'the cli, the web, the extension and the app.'], ['/is-chatgpt-down', 'is chatgpt down?', 'chats, sign-in, voice, images and files.'], ['/tools/token-counter', 'how many tokens is this?', 'an estimate for each model family.']])}
</div>`;
    },
  },
  {
    path: '/tools/token-counter', nav: 'Token counter', script: 'tools/token-counter.js',
    title: 'Token counter for GPT, Claude and Gemini, in your browser', description: 'Paste text and see about how many tokens it is for GPT, Claude and Gemini. An honest estimate with a range, worked out in your browser. Nothing is sent.',
    faq: [
      { q: 'why is this an estimate and not an exact count?', a: 'every company cuts text its own way, and only openai publishes the cutter. anthropic and google count for you through their api, which needs a key and sends them your text. this page does neither.' },
      { q: 'why does claude show more tokens than gpt?', a: 'anthropic says claude 4.7 and later cut the same text into about 30 percent more tokens than its older models did.' },
      { q: 'how many words is 1,000 tokens?', a: 'about 750 english words by openai’s rule. google gives 600 to 800. code, lists and other languages fit fewer.'.replace('’', "'") },
      { q: 'is my text sent anywhere?', a: 'no. the page has no upload in it. you can turn your connection off and it still counts.' },
    ],
    body(x) {
      const row = (id, name, note) => `<li><div><b>${name}</b><span>${note}</span></div><p><output data-n="${id}">0</output><span data-r="${id}">tokens</span></p></li>`;
      return `<div class="st st-tool">
<header class="st-top wrap">${crumb('token counter')}<h1>how many tokens is this?</h1><p class="st-now">paste your text. you get about how many tokens it makes for each family of models, with the range it should fall in.</p></header>
<form class="wrap st-form st-count" data-tokens>
<label for="text">your text</label><textarea id="text" name="text" rows="9" spellcheck="false" placeholder="paste a prompt, a document or some code"></textarea>
<p class="st-fine" data-about>0 words, 0 characters. it stays in this browser.</p>
<ul class="st-tokens" aria-live="polite">${row('gpt', 'gpt', 'openai models')}${row('claude', 'claude 4.7 and later', 'with the newer tokenizer')}${row('older', 'claude before 4.7', 'the older tokenizer')}${row('gemini', 'gemini', 'google models')}</ul>
<p class="st-note" data-warn hidden></p>
</form>
<section class="wrap st-record" aria-labelledby="how"><h2 id="how">how it gets its number</h2>
<p>it starts from the rule each company gives for english, then corrects it for what you pasted. code, symbols and scripts such as chinese make more tokens for the same length, and long plain words make fewer.</p>
<table><thead><tr><th scope="col">family</th><th scope="col">the company's own rule</th><th scope="col">where it says so</th></tr></thead><tbody>
<tr><th scope="row">gpt</th><td data-label="rule">1 token is about 4 characters, or three quarters of a word</td><td data-label="source"><a href="https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens" rel="noopener">openai help</a></td></tr>
<tr><th scope="row">claude 4.7 and later</th><td data-label="rule">about 30 percent more tokens than the older ones, so about 2.7 characters each</td><td data-label="source"><a href="https://platform.claude.com/docs/en/about-claude/glossary" rel="noopener">claude docs</a></td></tr>
<tr><th scope="row">claude before 4.7</th><td data-label="rule">1 token is about 3.5 english characters</td><td data-label="source"><a href="https://platform.claude.com/docs/en/about-claude/glossary" rel="noopener">claude docs</a></td></tr>
<tr><th scope="row">gemini</th><td data-label="rule">1 token is about 4 characters, and 100 tokens are 60 to 80 english words</td><td data-label="source"><a href="https://aistudio.google.com/docs/tokens" rel="noopener">gemini docs</a></td></tr>
</tbody></table>
<p class="st-fine">all three read on ${READ}. the 2.7 is our arithmetic from anthropic's two figures.</p>
<h3>how far off it can be</h3><p>we held the gpt row against openai's open tokenizer (o200k) on 180 files from our own project, 80 of prose and 100 of code. the true count was inside the range for 174 of them. the usual miss was 4 percent on prose and 13 percent on code. the claude and gemini rows follow the companies' rules and were not checked this way.</p>
<h3>when you need the exact number</h3><p>for a bill or a hard limit, ask the company. openai has an open tokenizer called tiktoken. anthropic and google each have a free counting call in their api. pictures, files and tools add tokens that no text counter can see.</p></section>
${faq(this, x)}
${more('more small tools', [['/tools/usage-reset', 'when does my limit reset?', 'claude, codex and chatgpt, from when you started.'], ['/status', 'which ai is down right now?', 'fifteen tools on one page, from their own feeds.'], ['/tools/always-on-cost', 'what does an always-on bot cost?', 'a laptop, a spare computer, a server or the cloud.']])}
</div>`;
    },
  },
];
