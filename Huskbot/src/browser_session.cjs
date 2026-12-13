/* Embedded in the desktop executable and run with Node's built-in WebSocket client. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {createInterface} = require('node:readline/promises');
const {setTimeout: wait} = require('node:timers/promises');

function inspectForm(profile, allowedOrigin) {
    if (location.origin !== allowedOrigin)
        return 'This tab moved to a different website. Continue there yourself or start a session for that URL.';
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const challenge = [...document.querySelectorAll('iframe, [class*="captcha" i], [id*="captcha" i]')]
        .some(el => visible(el) && /captcha|turnstile|challenge|verify.*human/i.test([el.src, el.title, el.id, el.className].join(' ')));
    if (challenge || /verify (that )?you are (a )?human|checking your browser|complete (the |this )?captcha|verify you.re human/i.test(document.body?.innerText || ''))
        return 'I need your help with a verification step. Complete it in the open browser, then type done in this chat or select Resume.';
    if ([...document.querySelectorAll('input[type=password]')].some(visible) ||
        /\/(login|signin|sign-in|authwall|checkpoint)(\/|$)/i.test(location.pathname || ''))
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

async function run() {
    const input = createInterface({input: process.stdin});
    const lines = input[Symbol.asyncIterator]();
    const first = await lines.next();
    if (first.done) return;
    const config = JSON.parse(first.value);
    const url = new URL(config.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('Enter an HTTPS application URL.');
    const candidates = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
    const exe = (config.profileDir ? ['Google/Chrome/Application/chrome.exe'] : ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'])
        .flatMap(name => candidates.map(root => path.join(root,name))).find(p => fs.existsSync(p));
    if (!exe) throw Error('Install Chrome or Edge to open a browser session.');
    const dir = config.profileDir || fs.mkdtempSync(path.join(os.tmpdir(),'huskbot-browser-'));
    fs.mkdirSync(dir,{recursive:true});
    let child, socket, closeBrowser;
    try {
        child = spawn(exe, ['--user-data-dir='+dir,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--new-window','about:blank'], {stdio:['ignore','ignore','pipe']});
        // Use only the debugging endpoint announced by the process started here.
        let port;
        const diagnostics = createInterface({input:child.stderr});
        diagnostics.on('line', line=>{
            const match = line.match(/^DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\//);
            if (match) port=Number(match[1]);
        });
        let launchError;
        child.once('error', e => { launchError = e; });
        let target;
        for (let i=0; i<100 && !target; i++) {
            if (launchError || child.exitCode !== null) throw Error('Close all connector Chrome windows, then start the application browser again.');
            try {
                if (!port) { await wait(150); continue; }
                const tabs = await (await fetch('http://127.0.0.1:'+Number(port)+'/json/list',{signal:AbortSignal.timeout(1000)})).json();
                target = tabs.find(t => t.type==='page' && t.url==='about:blank');
            } catch {}
            if (!target) await wait(150);
        }
        if (!target) throw Error('Could not connect to the application window.');
        socket = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((ok,fail) => { socket.onopen=ok; socket.onerror=()=>fail(Error('Browser connection failed.')); });
        socket.onclose=()=>input.close();
        let serial=0;
        const pending=new Map();
        socket.onmessage=e=>{
            const msg=JSON.parse(e.data);
            if (pending.has(msg.id)) pending.get(msg.id)(msg);
        };
        function call(method,params={}) {
            const id=++serial;
            return new Promise((ok,fail)=>{
                const timer=setTimeout(()=>{pending.delete(id);fail(Error('Browser did not respond.'));},10000);
                pending.set(id,msg=>{clearTimeout(timer);pending.delete(id);if(msg.error) fail(Error(msg.error.message)); else ok(msg.result);});
                socket.send(JSON.stringify({id,method,params}));
            });
        }
        const navigation=await call('Page.navigate',{url:url.href});
        closeBrowser = () => call('Browser.close');
        if (navigation.errorText) throw Error('Could not open the application: '+navigation.errorText);
        let signIns=0, linkOpened=false, formOpened=false;
        for (;;) {
            let loaded=false;
            for(let i=0;i<40;i++){
                const ready=await call('Runtime.evaluate',{expression:"location.href !== 'about:blank' && document.readyState !== 'loading'"});
                if(ready.result.value){loaded=true;break;}
                await wait(200);
            }
            if(loaded && config.login && signIns<2) {
                const step=(await call('Runtime.evaluate',{expression:'('+signIn.toString()+')('+JSON.stringify(config.login)+')',userGesture:true})).result.value;
                if(step==='submitted' || (step==='opened' && !linkOpened)) {
                    if(step==='submitted') signIns++; else linkOpened=true;
                    console.log('STATUS Signing in with your saved login…');
                    await wait(3500);
                    continue;
                }
            }
            let status='The page is still loading. Check the browser, then select Resume.';
            if(loaded){
                const result=await call('Runtime.evaluate',{expression:'('+inspectForm.toString()+')('+JSON.stringify({name:config.name,email:config.email})+','+JSON.stringify(url.origin)+')',returnByValue:true});
                status=result.result.value || 'I could not read this page. Please take over, then select Resume.';
            }
            let offerApply=false;
            if(loaded && !/verification step|Sign in yourself|different website/.test(status)) {
                const check=await call('Runtime.evaluate',{expression:'('+applicationEntry.toString()+')(false)'});
                offerApply=check.result.value===true;
            }
            if(signIns && /Sign in yourself/.test(status))
                status='I used your saved login, but the website still needs you. Finish signing in in the browser, then select Resume.';
            if(offerApply && !formOpened) {
                formOpened=true;
                await call('Runtime.evaluate',{expression:'('+applicationEntry.toString()+')(true)',userGesture:true});
                console.log('STATUS Opening the application form…');
                await wait(1500);
                continue;
            }
            console.log((offerApply?'APPLY ':'PAUSED ')+status);
            const command=await lines.next();
            if(command.done || command.value==='stop') break;
            if(command.value==='read') {
                const found=await call('Runtime.evaluate',{expression:'('+listJobs.toString()+')('+JSON.stringify(url.origin)+')',returnByValue:true});
                console.log('JOBS '+JSON.stringify(found.result.value || []));
                continue;
            }
            if(command.value==='apply' && offerApply) {
                await call('Runtime.evaluate',{expression:'('+applicationEntry.toString()+')(true)',userGesture:true});
                await wait(500);
                console.log('PAUSED Application action requested. Review the form in Chrome. If it opened in a new tab, continue there manually. You control final submission.');
                const next=await lines.next();
                if(next.done || next.value!=='resume') break;
            } else if(command.value!=='resume') break;
        }
    } finally {
        input.close();
        process.stdin.pause();
        if(closeBrowser && socket?.readyState===WebSocket.OPEN) {
            try { await Promise.race([closeBrowser(),wait(900)]); } catch {}
        }
        if(socket) socket.close();
        if(child && child.exitCode===null) {
            const exited=new Promise(resolve=>child.once('exit',resolve));
            if(config.profileDir) await Promise.race([exited,wait(1200)]);
            if(child.exitCode===null) child.kill();
            await Promise.race([exited, wait(1500)]);
        }
        if (!config.profileDir) try { fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:150}); } catch {}
    }
}

if(require.main===module) run().catch(e=>{console.log('ERROR '+e.message);process.exitCode=1;});
module.exports={inspectForm,applicationEntry,signIn,listJobs};
