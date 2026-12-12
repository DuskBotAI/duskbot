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

async function run() {
    const input = createInterface({input: process.stdin});
    const lines = input[Symbol.asyncIterator]();
    const first = await lines.next();
    if (first.done) return;
    const config = JSON.parse(first.value);
    const url = new URL(config.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('Enter an HTTPS application URL.');
    const candidates = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
    const exe = ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']
        .flatMap(name => candidates.map(root => path.join(root,name))).find(p => fs.existsSync(p));
    if (!exe) throw Error('Install Chrome or Edge to open a browser session.');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'huskbot-browser-'));
    let child, socket;
    try {
        child = spawn(exe, ['--user-data-dir='+dir,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--new-window','about:blank'], {stdio:'ignore'});
        let launchError;
        child.once('error', e => { launchError = e; });
        let target;
        for (let i=0; i<100 && !target; i++) {
            if (launchError || child.exitCode !== null) throw Error('The browser could not start.');
            try {
                const port = fs.readFileSync(path.join(dir,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];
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
                pending.set(id,msg=>{clearTimeout(timer);pending.delete(id);msg.error?fail(Error(msg.error.message)):ok(msg.result);});
                socket.send(JSON.stringify({id,method,params}));
            });
        }
        const navigation=await call('Page.navigate',{url:url.href});
        if (navigation.errorText) throw Error('Could not open the application: '+navigation.errorText);
        for (;;) {
            let loaded=false;
            for(let i=0;i<40;i++){
                const ready=await call('Runtime.evaluate',{expression:"location.href !== 'about:blank' && document.readyState !== 'loading'"});
                if(ready.result.value){loaded=true;break;}
                await wait(200);
            }
            let status='The page is still loading. Check the browser, then select Resume.';
            if(loaded){
                const result=await call('Runtime.evaluate',{expression:'('+inspectForm.toString()+')('+JSON.stringify({name:config.name,email:config.email})+','+JSON.stringify(url.origin)+')',returnByValue:true});
                status=result.result.value || 'I could not read this page. Please take over, then select Resume.';
            }
            console.log('PAUSED '+status);
            const command=await lines.next();
            if(command.done || command.value!=='resume') break;
        }
    } finally {
        input.close();
        process.stdin.pause();
        if(socket) socket.close();
        if(child && child.exitCode===null) {
            const exited=new Promise(resolve=>child.once('exit',resolve));
            child.kill();
            await Promise.race([exited, wait(1500)]);
        }
        try { fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:150}); } catch {}
    }
}

if(require.main===module) run().catch(e=>{console.log('ERROR '+e.message);process.exitCode=1;});
module.exports={inspectForm};
