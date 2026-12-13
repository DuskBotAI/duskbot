import { createServer } from 'node:http';
import { randomBytes,createHash } from 'node:crypto';
const base='https://gmail.googleapis.com/gmail/v1/users/me/';
const tokens='https://oauth2.googleapis.com/token';
async function exchange(params) {
  const r=await fetch(tokens,{method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(30000)});
  if(!r.ok) throw Error('Google authorization failed (HTTP '+r.status+'). Reconnect Gmail in Personal settings.');
  return r.json();
}
export async function connectGmail(cfg,save,onError) {
  if(!cfg.googleId || !cfg.googleSecret) throw Error('Save the Google desktop OAuth client ID and secret first.');
  const state=randomBytes(32).toString('hex'), verifier=randomBytes(48).toString('base64url');
  let redirect;
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname!=='/oauth' || url.searchParams.get('state')!==state) {res.writeHead(400).end();return;}
    server.close();clearTimeout(timer);
    try {
      const token=await exchange({client_id:cfg.googleId,client_secret:cfg.googleSecret,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:redirect,code:url.searchParams.get('code')??''});
      if(!token.refresh_token) throw Error('Google did not grant offline access.');
      const profile=await gmailGet('profile',{},token.access_token);
      save(token.refresh_token,profile);res.end('Gmail is connected. You can close this window.');
    } catch(e) {onError(e.message);res.writeHead(400).end('Connection failed. Open Personal settings for details.');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const timer=setTimeout(()=>server.close(),300000);timer.unref();
  redirect='http://127.0.0.1:'+server.address().port+'/oauth';
  const params=new URLSearchParams({client_id:cfg.googleId,redirect_uri:redirect,response_type:'code',scope:'https://www.googleapis.com/auth/gmail.readonly',access_type:'offline',prompt:'consent',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
  return 'https://accounts.google.com/o/oauth2/v2/auth?'+params;
}
async function gmailGet(route,params,token) {
  const r=await fetch(base+route+'?'+new URLSearchParams(params),{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
  if(!r.ok) throw Object.assign(Error('Gmail returned HTTP '+r.status),{status:r.status});
  return r.json();
}
export function messageText(part) {
  if(!part || part.filename || part.body?.attachmentId || part.headers?.some(h=>h.name.toLowerCase()==='content-disposition' && /^attachment/i.test(h.value))) return '';
  if(part.parts) {
    const pieces=part.parts.map(messageText).filter(Boolean);
    return part.mimeType==='multipart/alternative'?pieces[0]??'':pieces.join('\n');
  }
  const text=Buffer.from(part.body?.data??'','base64url').toString('utf8');
  if(part.mimeType==='text/plain') return text;
  return part.mimeType==='text/html'?text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim():'';
}
export async function syncGmail(cfg, inbox, enqueue, checkpoint) {
  const {access_token}=await exchange({client_id:cfg.googleId,client_secret:cfg.googleSecret,refresh_token:cfg.googleToken,grant_type:'refresh_token'});
  const get=(path,query)=>gmailGet(path,query,access_token);
  const ids=new Set();
  let cursor=inbox.cursor;
  try {
    let page='';
    do {
      const batch=await get('history',{startHistoryId:inbox.cursor,labelId:'INBOX',...(page?{pageToken:page}:{})});
      for(const h of batch.history??[]) for(const {message} of [...h.messagesAdded??[],...h.labelsAdded??[]]) ids.add(message.id);
      cursor=batch.historyId;page=batch.nextPageToken;
    } while(page);
  } catch(e) {
    if(e.status!==404) throw e;
    cursor=(await get('profile',{})).historyId;
    let page='';
    do {
      const batch=await get('messages',{labelIds:'INBOX',q:'after:'+Math.floor((inbox.synced-60000)/1000),...(page?{pageToken:page}:{})});
      for(const m of batch.messages??[]) ids.add(m.id);
      page=batch.nextPageToken;
    } while(page);
  }
  for(const id of ids) {
    let msg;
    try {msg=await get('messages/'+id,{format:'full'});} catch(e) {if(e.status===404) continue;throw e;}
    if(!msg.labelIds?.includes('INBOX') || Number(msg.internalDate)<inbox.start) continue;
    const header=name=>msg.payload.headers?.find(h=>h.name.toLowerCase()===name)?.value??'';
    enqueue(id,header('subject')||'(no subject)',header('from'),messageText(msg.payload).slice(0,64000),msg.threadId,Number(msg.internalDate));
  }
  checkpoint(cursor);
}
