// Whether the page waits for the person to approve a sign-in outside it, in the website's app or on
// their phone. LinkedIn serves this at /checkpoint/challengesV2/, Google at /signin/challenge/.
function awaitsApproval() {
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    if (!/login|log-in|signin|sign-in|checkpoint|challenge|verif|mfa|2fa|two-?(factor|step)|\bauth(orize|enticate|wall)?\b/i.test(location.hostname + location.pathname)) return false;
    if ([...document.querySelectorAll('input[type=password],input[type=text],input[type=tel],input[type=number]')].some(visible)) return false;
    const text = (document.title + ' ' + (document.body?.innerText || '').slice(0, 4000)).replace(/\s+/g, ' ');
    return /\bapp challenge\b|check your (\w+ ){0,2}(app|phone|device)\b|(tap|press|select|choose) .?yes\b|sent (a |an )?(push )?(notification|request|prompt) to your|\bapprove (the )?(sign[- ]?in )?request|(approve|confirm) (the |this |your )?(sign[- ]?in|log[- ]?in)( attempt| request)? (on|in|from|with) (your|the)/i.test(text);
}
