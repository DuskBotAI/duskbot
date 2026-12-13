import {connect as tlsConnect} from 'node:tls';

const quote = value => '"'+String(value).replace(/[\\"]/g,'\\$&')+'"';

export function decodeHeader(value) {
  return value.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=(?:\s+(?==\?))?/gi,(whole,charset,kind,body)=>{
    try {
      const bytes = kind.toLowerCase()==='b' ? Buffer.from(body,'base64')
        : Buffer.from(body.replace(/_/g,' ').replace(/=([0-9a-f]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16))),'latin1');
      return new TextDecoder(charset).decode(bytes);
    } catch { return whole; }
  }).trim();
}

function headers(block) {
  const found = {};
  for(const line of block.replace(/\r?\n[ \t]+/g,' ').split(/\r?\n/)) {
    const at = line.indexOf(':');
    if(at>0) found[line.slice(0,at).toLowerCase()] = decodeHeader(line.slice(at+1));
  }
  return found;
}

function session(socket) {
  let buffer = Buffer.alloc(0), wake = null, failure = null, tag = 0;
  const signal = () => { const w = wake; wake = null; w?.(); };
  socket.on('data',chunk=>{buffer = Buffer.concat([buffer,chunk]);signal();});
  socket.on('error',e=>{failure = e;signal();});
  socket.on('close',()=>{failure ??= Error('Gmail closed the connection.');signal();});
  socket.setTimeout?.(20000,()=>socket.destroy(Error('Gmail did not answer in time. Check your connection and try again.')));

  function take() {
    let at = 0, text = '';
    const literals = [];
    for(;;) {
      const end = buffer.indexOf('\r\n',at);
      if(end<0) return null;
      const line = buffer.toString('latin1',at,end);
      text += line;
      const literal = /\{(\d+)\}$/.exec(line);
      if(!literal) { buffer = buffer.subarray(end+2); return {text,literals}; }
      const size = Number(literal[1]);
      if(buffer.length<end+2+size) return null;
      literals.push(buffer.toString('utf8',end+2,end+2+size));
      at = end+2+size;
    }
  }
  async function next() {
    for(;;) {
      const item = take();
      if(item) return item;
      if(failure) throw failure;
      await new Promise(resolve=>{wake = resolve;});
    }
  }
  async function command(text) {
    const id = 'A'+(++tag);
    socket.write(id+' '+text+'\r\n');
    const untagged = [];
    for(;;) {
      const item = await next();
      if(!item.text.startsWith(id+' ')) { untagged.push(item); continue; }
      const status = item.text.slice(id.length+1);
      if(!/^OK\b/i.test(status)) throw Object.assign(Error(status),{refused:true});
      return untagged;
    }
  }
  return {next,command};
}

async function signedIn(auth,open,run) {
  const email = String(auth.email??'').trim(), password = String(auth.appPassword??'').replace(/\s+/g,'');
  if(!/^[^\s@]+@[^\s@]+$/.test(email)) throw Error('Type your full Gmail address.');
  if(!password) throw Error('Paste the 16-character app password from Google.');
  const socket = open();
  try {
    const imap = session(socket);
    const greeting = await imap.next();
    if(!/^\* OK\b/i.test(greeting.text)) throw Error('Gmail refused the connection.');
    try { await imap.command('LOGIN '+quote(email)+' '+quote(password)); }
    catch(e) {
      if(!e.refused) throw e;
      throw Error('Gmail refused the address or app password. Create a new app password and paste it again; your normal Google password does not work here.');
    }
    const result = await run(imap);
    await imap.command('LOGOUT').catch(()=>{});
    return result;
  } finally { socket.destroy(); }
}

const gmail = () => tlsConnect({host:'imap.gmail.com',port:993,servername:'imap.gmail.com'});

export function checkAppPassword(auth,open=gmail) {
  return signedIn(auth,open,async()=>String(auth.email).trim());
}

export function searchMail(auth,query,limit=100,open=gmail) {
  return signedIn(auth,open,async imap=>{
    const boxes = await imap.command('LIST "" "*"');
    const all = boxes.map(b=>/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$/i.exec(b.text))
      .find(m=>m&&/\\All\b/i.test(m[1]));
    await imap.command('EXAMINE '+(all?all[2]:'INBOX'));
    const found = await imap.command('SEARCH X-GM-RAW '+quote(query));
    const ids = found.flatMap(f=>/^\* SEARCH\b/i.test(f.text)?f.text.split(' ').slice(2).map(Number).filter(Boolean):[]);
    const recent = ids.slice(-limit).reverse();
    if(!recent.length) return {messages:[],more:false};
    const fetched = await imap.command('FETCH '+recent.join(',')+' (BODY.PEEK[HEADER.FIELDS (SUBJECT FROM)])');
    const bySequence = new Map();
    for(const item of fetched) {
      const hit = /^\* (\d+) FETCH\b/i.exec(item.text);
      if(!hit||!item.literals.length) continue;
      const h = headers(item.literals[0]);
      bySequence.set(Number(hit[1]),{subject:h.subject??'',from:h.from??''});
    }
    return {messages:recent.map(id=>bySequence.get(id)).filter(Boolean),more:ids.length>limit};
  });
}
