import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspaceTracker, shortlist} from '../connectors/job_tools.mjs';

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
