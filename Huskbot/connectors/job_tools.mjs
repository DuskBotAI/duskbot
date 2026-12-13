import {readFile, realpath, stat} from 'node:fs/promises';
import {resolve, relative, isAbsolute, basename} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {readBoard,evaluate,roleKey} from './jobs.mjs';
import {readTracker,trackerIndex} from './tracker.mjs';
import {connectGmail} from './gmail.mjs';
import {checkAppPassword,searchMail} from './imap.mjs';

const emit = event => console.log(JSON.stringify(event));
const api = 'https://gmail.googleapis.com/gmail/v1/users/me/';
const timeout = () => AbortSignal.timeout(20000);
async function json(url,options) {
  const response = await fetch(url,{redirect:'error',signal:timeout(),...options});
  if(!response.ok) throw Error('Google returned HTTP '+response.status+'. Check Gmail authorization.');
  return response.json();
}

async function confirmations(auth) {
  const query = 'newer_than:1y {"thank you for applying" "application received" "thanks for applying" "your application to"}';
  if(auth.appPassword) return searchMail(auth,query);
  const token = await json('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
    client_id:auth.googleId,client_secret:auth.googleSecret,refresh_token:auth.googleToken,grant_type:'refresh_token'})});
  const get = route => json(api+route,{headers:{authorization:'Bearer '+token.access_token}});
  const messages = [];
  const batch = await get('messages?'+new URLSearchParams({q:query,maxResults:100}));
  for(let i=0;i<(batch.messages??[]).length;i+=8) {
    const results = await Promise.all(batch.messages.slice(i,i+8).map(m=>get('messages/'+encodeURIComponent(m.id)+'?format=metadata&metadataHeaders=Subject&metadataHeaders=From')));
    for(const msg of results) {
      const header = name => (msg.payload?.headers??[]).find(h=>h.name.toLowerCase()===name)?.value??'';
      messages.push({subject:header('subject'),from:header('from')});
    }
  }
  return {messages,more:Boolean(batch.nextPageToken)};
}

export async function workspaceTracker(folder) {
  if(!isAbsolute(folder)) throw Error('Select the full path to your job-search folder.');
  const root=await realpath(folder);
  const inside=async file=>{
    const p=await realpath(resolve(root,file)), rel=relative(root,p);
    if(rel.startsWith('..')||isAbsolute(rel)||!(await stat(p)).isFile()) throw Error('Tracker file must be inside the selected workspace.');
    return p;
  };
  async function snapshot(name) {
    try { return JSON.parse((await readFile(await inside(name),'utf8')).replace(/^\uFEFF/,'')); }
    catch(e){if(e.code==='ENOENT')return null;throw e;}
  }
  const applications=await snapshot('applications.json');
  if(applications) {
    if(!Array.isArray(applications.rows))throw Error('Invalid applications.json rows.');
    const applied=trackerIndex([applications.headers,...applications.rows]);
    const vacancies=await snapshot('vacancy-tracker.json');
    if(!vacancies)return applied;
    const columns=['Employer','Role','Job ref','URL','Block re-apply'].map(h=>vacancies.headers.indexOf(h));
    if(columns.includes(-1)||!Array.isArray(vacancies.rows))throw Error('Invalid vacancy-tracker.json columns or rows.');
    const blocked=vacancies.rows.filter(row=>/^(true|yes|1)$/i.test(String(row[columns[4]])))
      .map(row=>columns.slice(0,4).map(i=>row[i]));
    const excluded=trackerIndex([['Company','Role title','Job ref','Apply URL'],...blocked]);
    return {count:applied.count,blocked:excluded.count,has:j=>applied.has(j)||excluded.has(j)};
  }
  let config;
  try {config=JSON.parse(await readFile(await inside('config.json'),'utf8'));}
  catch(e){if(e.code!=='ENOENT')throw e;}
  const tracker=config?.tracker??{mode:'csv',file:'tracker.csv'};
  if(!['csv','sheets'].includes(tracker.mode)||typeof tracker.file!=='string')throw Error('Expected a CSV or Sheets tracker configuration.');
  const file=await inside(tracker.file);
  return readTracker({...tracker,file},root);
}

export function shortlist(jobs,tracker,messages) {
  const seen=new Set(), results=[];
  for(const job of jobs.map(j=>evaluate(j,[])).filter(Boolean).sort((a,b)=>b.score-a.score)) {
    const role=roleKey(job.company,job.title);
    const norm=s=>(' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ');
    const confirmed=messages.some(m=>norm(m.subject+' '+m.from).includes(norm(job.company)) && norm(m.subject).includes(norm(job.title)));
    if(tracker.has(job)||confirmed||seen.has(role)||seen.has(job.url))continue;
    seen.add(role);seen.add(job.url);results.push(job);
  }
  return results;
}

async function authorize(file) {
  const cfg=JSON.parse(await readFile(file,'utf8')).installed;
  if(!cfg?.client_id||!cfg?.client_secret)throw Error('Select a Google Desktop OAuth client JSON file.');
  const credentials={googleId:cfg.client_id,googleSecret:cfg.client_secret};
  await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>fail(Error('Google sign-in timed out. Try connecting again.')),305000);
    connectGmail(credentials,(googleToken,profile)=>{
      clearTimeout(timer);
      emit({credential:JSON.stringify({...credentials,googleToken,email:profile.emailAddress})});ok();
    },e=>{clearTimeout(timer);fail(Error(e));}).then(url=>emit({oauth:url}),e=>{clearTimeout(timer);fail(e);});
  });
}

async function main() {
  const input=createInterface({input:process.stdin});
  const {value}=await input[Symbol.asyncIterator]().next();input.close();
  const args=JSON.parse(value);
  if(args.op==='connect')return authorize(args.client);
  if(args.op==='connect_password'){
    const auth={email:String(args.email??'').trim(),appPassword:String(args.password??'').replace(/\s+/g,'')};
    await checkAppPassword(auth);emit({credential:JSON.stringify(auth)});return;
  }
  if(args.op==='tracker'){const tracker=await workspaceTracker(args.folder);emit({text:'Tracker connected. '+tracker.count+' application rows.'+(tracker.blocked?' '+tracker.blocked+' blocked vacancy rows also indexed.':'')});return;}
  if(args.op==='gmail'){
    const {messages,more}=await confirmations(args.auth);
    emit({text:'Recent confirmation candidates ('+messages.length+(more?' of 100+':'')+')\n'+messages.slice(0,20).map(m=>m.subject).join('\n')});return;
  }
  const tracker=await workspaceTracker(args.folder);
  const inbox=args.auth?await confirmations(args.auth):null;
  const {boards}=JSON.parse(await readFile(new URL('./boards.json',import.meta.url),'utf8'));
  const batches=await Promise.allSettled(boards.map(b=>readBoard(b)));
  const unavailable=boards.filter((_,i)=>batches[i].status==='rejected').map(b=>b.company);
  if(unavailable.length===boards.length)throw Error('All employer boards were unreachable. Try again when online.');
  const jobs=shortlist(batches.flatMap(r=>r.status==='fulfilled'?r.value:[]),tracker,inbox?.messages??[]);
  const coverage='Employer boards: '+(boards.length-unavailable.length)+'/'+boards.length+'. Tracker: '+tracker.count+' rows. Gmail: '+(inbox?inbox.messages.length+' recent confirmation candidates checked (up to 100, past year).':'disconnected; confirmations were not checked.');
  emit({text:[coverage,unavailable.length?'Unavailable: '+unavailable.join(', '):'',jobs.length?'Live board matches after duplicate checks: '+jobs.length:'No matching roles found.',...jobs.slice(0,20).map(j=>j.title+' — '+j.company+' · '+j.locations+'\n'+j.url)].filter(Boolean).join('\n\n')});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{emit({error:e.code==='ENOENT'?'Missing '+basename(e.path??'file')+'. Select the workspace containing tracker.csv or a configured job-agent tracker.':e.message});process.exitCode=1;});
