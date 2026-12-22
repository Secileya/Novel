'use strict';
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict'),path=require('node:path');
const dir=__dirname, base=fs.readFileSync(path.join(dir,'NovelDriveFallback.gs'),'utf8'), batch=fs.readFileSync(path.join(dir,'NovelBatchRepair.gs'),'utf8');
function blob(value,mime='text/plain',name='') {
  const b=Buffer.isBuffer(value)?Buffer.from(value):Array.isArray(value)?Buffer.from(value):Buffer.from(String(value),'utf8');
  return {getBytes:()=>[...b],getDataAsString:()=>b.toString('utf8'),setName(){return this;},setContentType(){return this;},name,mime};
}
const gitHash=b=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(b)+'\0').update(b).digest('hex');
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const H='a'.repeat(40), H2='b'.repeat(40);
function env(){
  const props=new Map(), files=new Map(), calls=[], logs=[], triggers=[{name:'runNovelMirror',id:'regular'}];
  const p={getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)};
  let id=0,busy=false,docs=new Map();
  const lock={tryLock:()=>{if(busy)return false;busy=true;return true},releaseLock:()=>busy=false};
  function add(f,b){const x={id:f.id||'f'+(++id),ownedByMe:true,shared:false,trashed:false,parents:['folder'],mimeType:'text/plain',...f};if(b!==undefined){const buffer=Buffer.from(b);x.size=String(buffer.length);x.sha256Checksum=sha256(buffer);x.blob=blob(buffer);}files.set(x.id,x);return x;}
  const ctx=vm.createContext({console:{log:x=>logs.push(x),warn:x=>logs.push(x)},Date,Map,Set,JSON,Object,String,Number,Math,Array,RegExp,Error,
    Utilities:{newBlob:blob,DigestAlgorithm:{SHA_1:'sha1',SHA_256:'sha256'},computeDigest:(a,v)=>[...crypto.createHash(a).update(Buffer.from(v)).digest()],getUuid:()=>String(++id),sleep(){}},
    PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock},
    Drive:{Files:{create:(meta,data)=>{calls.push(['create',meta.name]);return add(meta,data?Buffer.from(data.getBytes()):undefined)},get:id=>{if(!files.has(id))throw Error('missing');return files.get(id);}}},
    DriveApp:{getFileById:id=>({getBlob:()=>files.get(id).blob})},
    ScriptApp:{getProjectTriggers:()=>triggers.map(t=>({getHandlerFunction:()=>t.name,getUniqueId:()=>t.id})),
      deleteTrigger:t=>{calls.push(['deleteTrigger',t.getHandlerFunction()]);const i=triggers.findIndex(x=>x.id===t.getUniqueId());triggers.splice(i,1)},
      newTrigger:name=>({timeBased(){return this;},after(ms){this.ms=ms;return this},create(){calls.push(['trigger',name,this.ms]);triggers.push({name,id:'t'+(++id)})}})}
  });
  vm.runInContext(base+'\n'+batch,ctx);
  // Original production helper signatures remain intact, simulated external state only.
  ctx.nmRead_=(id)=>docs.get(id)||null;
  ctx.nmCompare_=from=>({head:from,changes:[]});
  p.setProperty('novel.mirror.v1',JSON.stringify({last:H,lastRun:{at:new Date().toISOString()}}));
  ctx.nbrFolder_=()=> 'folder';
  ctx.nbrCandidates_=(folder,name)=>[...files.values()].filter(x=>x.parents.includes(folder)&&x.name===name);
  return {ctx,p,props,files,calls,logs,add,docs,triggers,lock,setBusy:v=>busy=v,
    run:(source)=>vm.runInContext(source,ctx)};
}
function source(e, text='原文\n',p='小說/巨構世界（法月懷造物）/00_分類導航/test.md') {
 const b=Buffer.from(text),s={path:p,sha:gitHash(b),size:b.length}; const payload={blob:blob(b),text,sha256:sha256(b)};
 return {s,payload,b};
}
const tests=[];function test(name,fn){tests.push([name,fn]);}
test('unchanged deployed source',()=>assert.equal(gitHash(base),'047d41e386138bba6f5686b17682e16a92189851'));
test('root README path allowed; traversal rejected',()=>{const e=env();assert.equal(e.ctx.nbrParts_('小說/README.md')[0],'README.md');assert.throws(()=>e.ctx.nbrParts_('小說/x/../y'));assert.throws(()=>e.ctx.nbrParts_('archive/x'));});
test('raw GET pinned, unauthenticated, no redirects',()=>{const e=env(),{s}=source(e);const r=e.ctx.nbrRawRequest_(s,H);assert.ok(r.url.startsWith('https://raw.githubusercontent.com/Secileya/Novel/'+H+'/'));assert.equal(r.method,'get');assert.equal(r.followRedirects,false);assert.equal(r.headers,undefined);});
test('raw source hash and size; failure never creates',()=>{const e=env(),{s,b}=source(e);const r=e.ctx.nbrBytes_(s,{getResponseCode:()=>200,getBlob:()=>blob(b)});assert.equal(r.sha256,sha256(b));assert.equal(e.ctx.nbrBytes_(s,{getResponseCode:()=>200,getBlob:()=>blob('x')}).review,'source Git blob/size mismatch');assert.throws(()=>e.ctx.nbrBytes_(s,{getResponseCode:()=>429}),/429/);});
test('LFS pointer not mistaken for original',()=>{const e=env(),{s,b}=source(e,'version https://git-lfs.github.com/spec/v1\n');assert.match(e.ctx.nbrBytes_(s,{getResponseCode:()=>200,getBlob:()=>blob(b)}).review,/LFS pointer/);});
test('existing exact raw is read and not changed',()=>{const e=env(),{s,payload,b}=source(e);const f=e.add({name:'test.md'},b);assert.equal(e.ctx.nbrExisting_([f],'folder',s,payload).action,'same');assert.equal(e.calls.length,0);});
test('native reading text normalization only',()=>{const e=env(),{s,payload}=source(e);const f=e.add({name:'test',mimeType:'application/vnd.google-apps.document'});e.docs.set(f.id,{text:'原文',rev:'r'});assert.equal(e.ctx.nbrExisting_([f],'folder',s,payload).action,'same');e.docs.set(f.id,{text:'新設定',rev:'r2'});assert.equal(e.ctx.nbrExisting_([f],'folder',s,payload).action,'review');});
test('independent conflicting or shared source is not overwritten',()=>{const e=env(),{s,payload}=source(e);const f=e.add({name:'test.md'},'不同');assert.equal(e.ctx.nbrProcess_('root',s,payload,H,new Map(),e.p,Date.now()+50000).action,'review');f.shared=true;assert.equal(e.ctx.nbrExisting_([f],'folder',s,payload).action,'review');assert.equal(e.calls.length,0);});
test('multiple versions preserved and marked',()=>{const e=env(),{s,payload,b}=source(e);const a=e.add({name:'test.md'},b),z=e.add({name:'test.md'},'另一版');assert.equal(e.ctx.nbrExisting_([a,z],'folder',s,payload).action,'same_with_versions');assert.equal(e.calls.length,0);});
test('missing raw source created and checksum read back; replay idempotent',()=>{const e=env(),{s,payload}=source(e);let r=e.ctx.nbrProcess_('root',s,payload,H,new Map(),e.p,Date.now()+50000);assert.equal(r.action,'new');assert.equal(r.sha256,payload.sha256);r=e.ctx.nbrProcess_('root',s,payload,H,new Map(),e.p,Date.now()+50000);assert.equal(r.action,'same');assert.equal(e.calls.filter(x=>x[0]==='create').length,1);});
test('concurrent arrival just before create yields without duplicate',()=>{const e=env(),{s,payload,b}=source(e);let n=0;e.ctx.nbrCandidates_=()=>++n===1?[]:[e.add({name:'test.md'},b)];assert.equal(e.ctx.nbrProcess_('root',s,payload,H,new Map(),e.p,Date.now()+50000).action,'defer');assert.equal(e.calls.length,0);});
test('changed head / busy regular scheduler yields',()=>{const e=env(),{s,payload}=source(e);e.p.setProperty('novel.mirror.v1',JSON.stringify({last:H2,lastRun:{at:new Date().toISOString()}}));assert.equal(e.ctx.nbrProcess_('root',s,payload,H,new Map(),e.p,Date.now()+50000).action,'defer');e.setBusy(true);assert.equal(e.ctx.nbrProcess_('root',s,payload,H2,new Map(),e.p,Date.now()+50000).action,'defer');assert.equal(e.calls.length,0);});
test('bounded window, removed source never written, oversized reviewed',()=>{const e=env(),{s}=source(e);const big={path:'小說/x/big',sha:H,size:30*1024*1024};const a=e.ctx.nbrWindow_([s,big,{path:'小說/x/removed'}],new Map([[s.path,s],[big.path,big]]),0,3);assert.equal(a.length,3);assert.match(a[1].review,/large source/);assert.equal(a[2].removed,true);});
test('initial tree asserts complete and allows root files',()=>{const e=env();e.ctx.nmApi_=x=>x.startsWith('git/commits')?{tree:{sha:H}}:x.includes('recursive')?{tree:[{type:'blob',path:'README.md',sha:H,size:14}]}:{tree:[{path:'小說',type:'tree',sha:H2}]};assert.equal(e.ctx.nbrSnapshot_(H)[0].path,'小說/README.md');e.ctx.nmApi_=x=>x.startsWith('git/commits')?{tree:{sha:H}}:{truncated:true,tree:[]};assert.throws(()=>e.ctx.nbrSnapshot_(H),/Incomplete baseline root/);});
test('one batch trigger only; ordinary trigger untouched; finish removes batch only',()=>{const e=env();e.run("nbrSave_(PropertiesService.getScriptProperties(),{phase:'full',pin:'"+H+"',cursor:0,counts:{}});nbrSchedule_(null);nbrSchedule_(null)");assert.equal(e.triggers.length,2);e.run("let s=nbrState_(PropertiesService.getScriptProperties());s.phase='done';nbrSave_(PropertiesService.getScriptProperties(),s);nbrSchedule_(null)");assert.deepEqual(e.triggers,[{name:'runNovelMirror',id:'regular'}]);});
test('daily budget and ordinary pending jobs protect regular sync',()=>{const e=env();e.run("nbrSave_(PropertiesService.getScriptProperties(),{phase:'full',pin:'"+H+"',cursor:0,counts:{},budget:{from:Date.now(),used:720000}})");assert.equal(e.ctx.nbrClaim_(e.p,'auto'),null);e.ctx.nmJobs_=()=>[{job:{nextAttempt:Date.now()}}];assert.equal(e.ctx.nbrClaim_(e.p,'manual'),null);assert.equal(e.calls.length,0);});
test('running batch advances only after verified receipt; normal state unchanged',()=>{const e=env(),{s,b}=source(e);e.ctx.nbrSnapshot_=()=>[s];e.ctx.nmRoot_=()=> 'root';e.ctx.UrlFetchApp={fetchAll:()=>[{getResponseCode:()=>200,getBlob:()=>blob(b)}]};const seen=[];e.ctx.nbrLog_=(head,mode,rows)=>seen.push(...rows);const before=e.p.getProperty('novel.mirror.v1');e.run("nbrSave_(PropertiesService.getScriptProperties(),{phase:'full',pin:'"+H+"',cursor:0,counts:{}});nbrRun_('manual')");const state=e.ctx.nbrState_(e.p);assert.equal(state.phase,'index');assert.equal(state.counts.new,1);assert.equal(seen[0].action,'new');assert.equal(e.p.getProperty('novel.mirror.v1'),before);});
test('receipt failure leaves cursor, replay sees created raw and does not duplicate',()=>{const e=env(),{s,b}=source(e);e.ctx.nbrSnapshot_=()=>[s];e.ctx.nmRoot_=()=> 'root';e.ctx.UrlFetchApp={fetchAll:()=>[{getResponseCode:()=>200,getBlob:()=>blob(b)}]};e.ctx.nbrLog_=()=>{throw Error('log failed')};e.run("nbrSave_(PropertiesService.getScriptProperties(),{phase:'full',pin:'"+H+"',cursor:0,counts:{}})");assert.throws(()=>e.ctx.nbrRun_('manual'),/log failed/);assert.equal(e.ctx.nbrState_(e.p).cursor,0);e.ctx.nbrLog_=()=>{};e.ctx.nbrRun_('manual');assert.equal(e.calls.filter(x=>x[0]==='create').length,1);assert.equal(e.ctx.nbrState_(e.p).counts.same,1);});
test('main changes between download and creation: no writes, no cursor progress',()=>{const e=env(),{s,b}=source(e);e.ctx.nbrSnapshot_=()=>[s];e.ctx.nmRoot_=()=> 'root';e.ctx.UrlFetchApp={fetchAll:()=>[{getResponseCode:()=>200,getBlob:()=>blob(b)}]};let n=0;e.ctx.nbrHead_=()=>++n===1?H:H2;e.ctx.nbrLog_=()=>{};e.run("nbrSave_(PropertiesService.getScriptProperties(),{phase:'full',pin:'"+H+"',cursor:0,counts:{}});nbrRun_('manual')");assert.equal(e.ctx.nbrState_(e.p).cursor,0);assert.equal(e.calls.length,0);});
let pass=0;for(const[name,fn]of tests){try{fn();console.log('PASS',name);pass++;}catch(e){console.error('FAIL',name,e.stack);process.exitCode=1;}}console.log(pass+'/'+tests.length);
