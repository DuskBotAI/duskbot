function humanCheck() {
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const challenge = [...document.querySelectorAll('iframe, [class*="captcha" i], [id*="captcha" i]')]
        .some(el => visible(el) && /captcha|turnstile|challenge|verify.*human/i.test([el.src, el.title, el.id, el.className].join(' ')));
    return challenge || /verify (that )?you are (a )?human|checking your browser|complete (the |this )?captcha|verify you.re human/i.test(document.body?.innerText || '');
}

function signInWall() {
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    return [...document.querySelectorAll('input[type=password]')].some(visible) ||
        /\/(login|signin|sign-in|authwall|checkpoint)(\/|$)/i.test(location.pathname || '');
}

function inspectForm(profile, allowedOrigin) {
    if (location.origin !== allowedOrigin)
        return 'This tab moved to a different website. Continue there yourself or start a session for that URL.';
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    if (humanCheck())
        return 'I need your help with a verification step. Complete it in the open browser, then type done in this chat or select Resume.';
    if (signInWall())
        return 'Sign in yourself in the browser, then return to the job listing and select Resume.';
    let count = 0;
    for (const input of document.querySelectorAll('input')) {
        if (!visible(input) || input.value || input.readOnly || input.disabled || !['text','email'].includes(input.type)) continue;
        const labels = [...(input.labels || [])].map(label => label.innerText.trim().replace(/\s*\*$/, '').toLowerCase());
        let value;
        if (input.autocomplete === 'name' || labels.includes('full name')) value = profile.name;
        if (input.autocomplete === 'email' || input.type === 'email') value = profile.email;
        if (!value) continue;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new Event('input', {bubbles:true}));
        input.dispatchEvent(new Event('change', {bubbles:true}));
        count++;
    }
    return (count ? 'Filled ' + count + ' contact field(s). ' : '') +
        'Your turn. Review this page, handle any remaining fields, and select Resume after moving to the next step. You control final submission.';
}

// The saved password is only ever typed into a page served by the website it was saved for.
function signIn(login) {
    const site = login.site.replace(/^www\./, '');
    if (location.protocol !== 'https:' || !(location.hostname === site || location.hostname.endsWith('.' + site))) return 'none';
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const password = [...document.querySelectorAll('input[type=password]')].find(visible);
    if (!password) {
        const link = [...document.querySelectorAll('a[href]')].find(el => visible(el) &&
            ['sign in', 'log in'].includes((el.innerText || '').trim().toLowerCase()));
        if (!link) return 'none';
        link.click();
        return 'opened';
    }
    const scope = password.form || document;
    const user = [...scope.querySelectorAll('input')].find(el => visible(el) && ['text', 'email', 'tel'].includes(el.type));
    const type = (input, value) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new Event('input', {bubbles:true}));
        input.dispatchEvent(new Event('change', {bubbles:true}));
    };
    if (user) type(user, login.user);
    type(password, login.password);
    const submit = [...scope.querySelectorAll('button[type=submit],input[type=submit]')].find(visible);
    if (submit) submit.click(); else if (password.form) password.form.requestSubmit();
    else return 'none';
    return 'submitted';
}

function listJobs(allowedOrigin) {
    if (location.origin !== allowedOrigin) return [];
    const jobs = new Map();
    for (const link of document.querySelectorAll('a[href*="/jobs/view/"],a[href*="/job/"]')) {
        const id = /\/(?:jobs\/view|job)\/(?:[^/?#]*-)?(\d+)/.exec(link.pathname || '');
        const title = (link.getAttribute('aria-label') || link.innerText || '').trim().split('\n')[0].trim();
        if (!id || !title || jobs.has(id[1]) || jobs.size >= 25) continue;
        const card = link.closest('li,article') || link;
        const details = [...new Set((card.innerText || '').split('\n').map(line => line.trim()).filter(Boolean))]
            .filter(line => line !== title).slice(0, 5).join(' · ').slice(0, 240);
        jobs.set(id[1], {title: title.slice(0, 160), details, link: location.origin + link.pathname});
    }
    return [...jobs.values()];
}

// Only offer the initial application action on a job detail page.
function applicationEntry(activate) {
    const linkedin = location.hostname === 'www.linkedin.com' && location.pathname.startsWith('/jobs/');
    const seek = /^(www\.)?seek\.com\.au$/.test(location.hostname) && /^\/job\/\d+/.test(location.pathname);
    if (!(linkedin || seek) || document.querySelector('[role="dialog"],input[type=password]')) return false;
    const allowed = linkedin ? ['easy apply', 'apply'] : ['quick apply','apply','apply now'];
    const button = [...document.querySelectorAll('button,a[href]')].find(el =>
        !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getClientRects().length &&
        getComputedStyle(el).visibility !== 'hidden' && allowed.includes((el.innerText || '').trim().toLowerCase()));
    if (!button) return false;
    if (activate) button.click();
    return true;
}

