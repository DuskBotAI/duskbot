import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspaceTracker, shortlist} from '../connectors/job_tools.mjs';
import {createServer,connect} from 'node:net';
import {checkAppPassword,searchMail,decodeHeader} from '../connectors/imap.mjs';

test('tracker combines application history and explicit vacancy blocks and keeps eligible leads',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'job-connector-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=(name,value)=>writeFile(join(dir,name),JSON.stringify(value));
 await file('applications.json',{headers:['Company','Role title','Job ref','Apply URL'],rows:[['Past','Data Analyst','a','https://example.com/a']]});
 await file('vacancy-tracker.json',{headers:['Employer','Role','Job ref','URL','Block re-apply'],rows:[
  ['Blocked','Data Analyst','b','https://example.com/b','TRUE'],['Lead','Data Analyst','c','https://example.com/c',false]]});
 const tracker=await workspaceTracker(dir);
 const job=(company,ref)=>({company,title:'Data Analyst',locations:'Sydney',description:'Graduate opportunity',reference:ref,url:'https://example.com/'+ref});
 const all=[job('Past','a'),job('Blocked','b'),job('Lead','c'),job('Lead','c'),job('Other','d')];
 assert.deepEqual(shortlist(all,tracker,[{subject:'Your application to Other for Data Analyst',from:'recruitment'}]).map(j=>j.company),['Lead']);
 assert.equal(tracker.count,1);assert.equal(tracker.blocked,1);
});

test('missing tracker fails before any roles can be presented as duplicate checked',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'job-connector-empty-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 await assert.rejects(workspaceTracker(dir),{code:'ENOENT'});
});

async function fakeGmail(t,password) {
 const server=createServer(socket=>{
  socket.write('* OK Gimap ready\r\n');
  let pending='';
  socket.on('data',chunk=>{
   pending+=chunk;
   for(let end;(end=pending.indexOf('\r\n'))>=0;) {
    const line=pending.slice(0,end);pending=pending.slice(end+2);
    const [tag,verb]=line.split(' ');
    if(verb==='LOGIN') {socket.write(line.endsWith('"'+password+'"')?tag+' OK signed in\r\n':tag+' NO [AUTHENTICATIONFAILED] Invalid credentials\r\n');continue;}
    if(verb==='LIST') socket.write('* LIST (\\HasNoChildren) "/" "INBOX"\r\n* LIST (\\All \\HasNoChildren) "/" "[Gmail]/All Mail"\r\n');
    if(verb==='EXAMINE'&&!line.includes('"[Gmail]/All Mail"')) {socket.write(tag+' NO wrong mailbox\r\n');continue;}
    if(verb==='SEARCH') socket.write('* SEARCH 4 9\r\n');
    if(verb==='FETCH') {
     const first='Subject: =?UTF-8?B?VGhhbmsgeW91IGZvciBhcHBseWluZyDigJMgQWNtZQ==?=\r\nFrom: Acme <jobs@acme.test>\r\n\r\n';
     const second='Subject: A1 OK not a tagged line\r\nFrom: hr@beta.test\r\n\r\n';
     socket.write('* 9 FETCH (BODY[HEADER.FIELDS (SUBJECT FROM)] {'+Buffer.byteLength(second)+'}\r\n'+second+')\r\n');
     socket.write('* 4 FETCH (BODY[HEADER.FIELDS (SUBJECT FROM)] {'+Buffer.byteLength(first)+'}\r\n'+first+')\r\n');
    }
    socket.write(tag+' OK done\r\n');
   }
  });
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 t.after(()=>server.close());
 return ()=>connect(server.address().port,'127.0.0.1');
}

test('gmail app password signs in, reads the newest confirmations first and reports a refused password plainly',async t=>{
 const open=await fakeGmail(t,'abcdefghijklmnop');
 assert.equal(await checkAppPassword({email:' me@gmail.com ',appPassword:'abcd efgh ijkl mnop'},open),'me@gmail.com');
 const {messages,more}=await searchMail({email:'me@gmail.com',appPassword:'abcdefghijklmnop'},'newer_than:1y "applied"',100,open);
 assert.deepEqual(messages,[{subject:'A1 OK not a tagged line',from:'hr@beta.test'},{subject:'Thank you for applying – Acme',from:'Acme <jobs@acme.test>'}]);
 assert.equal(more,false);
 await assert.rejects(checkAppPassword({email:'me@gmail.com',appPassword:'wrong'},open),/refused the address or app password/);
 await assert.rejects(checkAppPassword({email:'me',appPassword:'x'},open),/full Gmail address/);
 assert.equal(decodeHeader('=?ISO-8859-1?Q?Caf=E9_role?='),'Café role');
});
