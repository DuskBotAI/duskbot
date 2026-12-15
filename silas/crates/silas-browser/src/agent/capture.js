// Runs in every page of a bot's browser before the page's own scripts. It keeps the login the
// person typed so Silas can save it to the vault. Only trusted events count: a page's own script
// cannot fake them, and the bot's typing is not trusted, so neither one is ever saved.
(() => {
    if (globalThis.__silasCaptureRead) return;
    const USER_KEY = '__silasTypedUser';
    const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]'];
    const secure = () => location.protocol === 'https:' || (location.protocol === 'http:' && LOOPBACK.includes(location.hostname));
    let typed = null;

    const isPassword = el => el instanceof HTMLInputElement && el.type === 'password';
    const isUser = el => el instanceof HTMLInputElement && ['text', 'email', 'tel'].includes(el.type) &&
        (/username|email/i.test(el.autocomplete || '') || el.type === 'email' ||
            /user|email|login|account|identifier/i.test([el.name, el.id, el.getAttribute('placeholder'), el.getAttribute('aria-label')].join(' ')));

    const rememberedUser = () => {
        try { return sessionStorage.getItem(USER_KEY) || ''; } catch { return ''; }
    };

    function userNear(password) {
        const scope = password.form || document;
        const field = [...scope.querySelectorAll('input')].find(el => isUser(el) && el.value.trim());
        return field ? field.value.trim() : rememberedUser();
    }

    document.addEventListener('input', event => {
        const el = event.target;
        if (!event.isTrusted || !secure()) return;
        if (isUser(el)) {
            try { sessionStorage.setItem(USER_KEY, el.value.trim()); } catch { /* storage off */ }
            if (typed && !typed.submitted) typed.user = el.value.trim();
        } else if (isPassword(el) && el.value) {
            typed = {user: userNear(el), password: el.value, submitted: false};
        }
    }, true);

    const submitted = () => {
        if (typed && typed.password) typed.submitted = true;
    };
    document.addEventListener('submit', event => {
        if (event.isTrusted) submitted();
    }, true);
    document.addEventListener('keydown', event => {
        if (event.isTrusted && event.key === 'Enter' && isPassword(event.target)) submitted();
    }, true);
    document.addEventListener('click', event => {
        const button = event.target instanceof Element ? event.target.closest('button,input[type=submit],[role=button]') : null;
        if (!event.isTrusted || !button) return;
        const label = [button.textContent, button.value, button.getAttribute('aria-label')].join(' ');
        if (button.form?.querySelector('input[type=password]') || /sign|log ?in|continue|next|submit|create|register|join/i.test(label)) submitted();
    }, true);

    Object.defineProperty(globalThis, '__silasCaptureRead', {
        value: () => {
            const found = typed && typed.password ? {...typed} : null;
            if (found && found.submitted) typed = null;
            return JSON.stringify(found);
        },
        enumerable: false,
        configurable: false,
    });
})();
