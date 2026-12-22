// Isolated regression tests. Never calls GitHub, Drive, Docs or ScriptApp.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, 'NovelDriveFallback.gs'), 'utf8');
const sha = n => String(n).padStart(40, '0');
const digest = bytes => crypto.createHash('sha1').update(Buffer.from(bytes.map(x=>x&255))).digest('hex');
const blob = x => ({getBytes:()=>[...Buffer.from(x)],getDataAsString:()=>x});
const P = 'novel.mirror.v1', jobPrefix = P+'.job.';
function setup(saved = {}) {
  const state = {...saved}; let now = 1_000_000;
  const p = {getProperty:k=>state[k]??null, setProperty:(k,v)=>{state[k]=v;},
    deleteProperty:k=>delete state[k], getProperties:()=>({...state})};
  class Clock extends Date { static now(){return now;} }
  const env=vm.createContext({console:{log(){},warn(){}}, Date:Clock,
    PropertiesService:{getScriptProperties:()=>p}, LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    Utilities:{newBlob:blob, DigestAlgorithm:{SHA_1:'SHA_1'},computeDigest:(_a,b)=>[...Buffer.from(digest(b),'hex')],sleep(){}}
  });
  vm.runInContext(code,env);
  const e = x=>vm.runInContext(x,env);
  const jobs=()=>Object.entries(state).filter(([k])=>k.startsWith(jobPrefix)).map(([,v])=>JSON.parse(v));
  return {env,e,state,p,jobs,tick:()=>now+=3600000};
}
function test(name, fn){ fn(); console.log('PASS '+name); }
const event = (name,n,modified=false)=>({path:'小說/'+name+'.md',sha:sha(n),modified});

test('P0-A: conflict retains reason; later head delivers; restart and supersession use newest target',()=>{
  const h=setup({[P]:JSON.stringify({last:sha(1)})});
  const a=event('A',11), b=event('B',12), a2=event('A',13,true);
  let head=sha(2), changes=[a], blocking=true, delivered=[];
  Object.assign(h.env,{delta:()=>({head,changes}),write:(job,from,to)=>{
    if(job.path===a.path && blocking)throw Error('independent change');
    delivered.push({path:job.path,sha:job.sha,from,to});return 'newFile';
  }});
  h.e('nmCompare_=delta; nmRoot_=()=> "root"; nmEditions_=()=>new Map(); nmMirror_=(r,j,f,t)=>write(j,f,t)');
  h.e('nmRun_(false)'); assert.equal(h.jobs().length,1); assert.equal(h.jobs()[0].reason,'independent change');
  assert.equal(JSON.parse(h.state[P]).last,sha(2));
  head=sha(3);changes=[b,a2]; h.e('nmRun_(false)');
  assert.equal(delivered[0].path,b.path); assert.equal(h.jobs()[0].sha,a2.sha);
  assert.equal(h.jobs()[0].base,sha(1));
  const restart=setup(h.state); blocking=false; restart.tick();
  Object.assign(restart.env,{delta:()=>({head,changes:[]}),write:h.env.write});
  restart.e('nmCompare_=delta; nmRoot_=()=> "root"; nmEditions_=()=>new Map(); nmMirror_=(r,j,f,t)=>write(j,f,t)');
  restart.e('nmRun_(false)');
  assert.equal(restart.jobs().length,0); assert.equal(delivered.at(-1).sha,a2.sha); assert.equal(delivered.at(-1).to,sha(3));
});
test('P0-A: replay after interrupted cursor checkpoint, legacy migration, removal cancels only queue',()=>{
  const h=setup({[P]:JSON.stringify({last:sha(1),to:sha(2),next:1,retry:[0],batch:[event('A',11)]})});
  let head=sha(3),changes=[event('A',13)],writes=0;
  Object.assign(h.env,{delta:()=>({head,changes}),write:()=>{writes++;throw Error('busy')}});
  h.e('nmCompare_=delta; nmRoot_=()=> "root"; nmEditions_=()=>new Map(); nmMirror_=()=>write()');
  const checkpoint=h.p.setProperty; let interrupted=false;
  h.p.setProperty=(k,v)=>{
    if(k===P && JSON.parse(v).last===sha(3) && !interrupted){interrupted=true;throw Error('stopped after enqueue')}
    checkpoint(k,v);
  };
  assert.throws(()=>h.e('nmRun_(false)'),/stopped/);
  assert.equal(h.jobs().length,1); assert.equal(writes,0);
  h.p.setProperty=checkpoint; h.e('nmRun_(false)'); assert.equal(h.jobs()[0].attempts,1);
  head=sha(4);changes=[{path:'小說/A.md',removed:true}]; h.e('nmRun_(false)');
  assert.equal(h.jobs().length,0); assert.equal(writes,1);
});
test('P0-A: scan pages resume, delivery drains >40 files',()=>{
  const h=setup({[P]:JSON.stringify({last:sha(1)})});
  let changes=Array.from({length:47},(_,i)=>event('x'+i,i+5));
  const sent=new Set();
  Object.assign(h.env,{delta:(from)=>({head:sha(2),changes:from===sha(2)?[]:changes}),send:(p)=>{assert(!sent.has(p));sent.add(p);return 'same'}});
  h.e('nmCompare_=delta; nmRoot_=()=> "root";nmEditions_=()=>new Map();nmMirror_=(r,j)=>send(j.path)');
  assert.equal(h.e('nmRun_(false)').scanPending,true);
  assert.equal(JSON.parse(h.state[P]).last,sha(1));
  for(let i=0;i<10;i++)h.e('nmRun_(false)');
  assert.equal(sent.size,47);assert.equal(h.jobs().length,0);
});
test('P0-A: quota sets global backoff without losing pending jobs',()=>{
  const h=setup({[P]:JSON.stringify({last:sha(1)})});
  h.env.delta=()=>({head:sha(2),changes:[event('A',11)]});
  h.e('nmCompare_=delta; nmRoot_=()=> "root";nmEditions_=()=>new Map();nmMirror_=()=>{throw Error("GitHub API 429")}');
  assert.throws(()=>h.e('runNovelMirror()'),/429/);
  assert.equal(h.jobs().length,1);assert(JSON.parse(h.state[P+'.wait']).quota);
});
function driveHarness() {
  const h=setup(), files=[], docs=new Map();
  const doc='application/vnd.google-apps.document', dir='application/vnd.google-apps.folder';
  let fail=false, lost=false, failRead=false, id=0, source='完整原稿\n第二段';
  const f=(name,appProperties={},text='',parent='root',mimeType=doc)=>{
    const obj={id:'id'+(++id),name,appProperties,parents:[parent],mimeType,ownedByMe:true,shared:false,trashed:false};
    files.push(obj);docs.set(obj.id,{text,rev:'rev1'});return obj;
  };
  const get=id=>{const obj=files.find(x=>x.id===id);if(!obj)throw Error('missing');return JSON.parse(JSON.stringify(obj))};
  h.env.Drive={Files:{
    get, create:(meta)=>get(f(meta.name,meta.appProperties,'',meta.parents[0],meta.mimeType).id),
    update:({appProperties},id)=>{const a=files.find(x=>x.id===id).appProperties;for(const [k,v] of Object.entries(appProperties))v===null?delete a[k]:a[k]=v;}
  }};
  h.env.raw=()=>({text:source,blob:blob(source)});
  h.env.list=()=>files.filter(x=>x.parents[0]==='root'&&x.mimeType===doc).map(x=>get(x.id));
  h.env.read=(id)=>{if(failRead){failRead=false;throw Error('interrupted before first read')}return {...docs.get(id)};};
  h.env.replace=(file,old,text)=>{
    assert.equal(docs.get(file.id).rev,old.rev);
    if(fail){fail=false;throw Error('interrupted before write')}
    docs.set(file.id,{text,rev:'rev2'});
    if(lost){lost=false;throw Error('interrupted after write')}
    return {...docs.get(file.id)};
  };
  h.e('nmRaw_=raw; nmList_=list; nmRead_=read; nmReplace_=replace');
  const change=event('A',11);
  h.env.change=change; h.env.from=sha(1);h.env.to=sha(2);
  return {h,files,docs,f,doc,dir,change,setFail:()=>fail=true,setLost:()=>lost=true,failRead:()=>failRead=true,source:()=>source,setSource:x=>source=x,
    mirror:()=>h.e('nmMirror_("root",change,from,to)')};
}
test('P0-B: recovery of same-blob shell after create/read, and after revision was marked',()=>{
  for(const mode of ['failRead','setFail']){
    const d=driveHarness();d[mode]();
    assert.throws(d.mirror,/interrupted/);assert.equal(d.files.length,1);
    assert.equal(d.mirror(),'recovered');assert.equal(d.files.length,1);
    assert.equal(d.docs.get(d.files[0].id).text,d.source());
    assert.equal(d.files[0].appProperties.novelPendingSha,undefined);
  }
});
test('P0-B: lost response after write is idempotent and seals metadata',()=>{
  const d=driveHarness();d.setLost();assert.throws(d.mirror,/interrupted/);
  assert.equal(d.mirror(),'same');assert.equal(d.files.length,1);
  assert.equal(d.files[0].appProperties.novelDeliveredSha,d.change.sha);
});
test('P0-B: unknown blank, edited shell, and cleared delivered doc are never overwritten or duplicated',()=>{
  let d=driveHarness();d.f('A.md');assert.throws(d.mirror,/unverified/);assert.equal(d.files.length,1);
  d=driveHarness();d.setFail();assert.throws(d.mirror,/interrupted/);
  d.docs.set(d.files[0].id,{text:'',rev:'changed'});assert.throws(d.mirror,/unverified/);assert.equal(d.files.length,1);
  d=driveHarness();d.setFail();assert.throws(d.mirror,/interrupted/);
  d.docs.set(d.files[0].id,{text:'Gemini draft',rev:'changed'});assert.throws(d.mirror,/independently/);assert.equal(d.files.length,1);
  d=driveHarness();assert.equal(d.mirror(),'newFile');d.docs.set(d.files[0].id,{text:'',rev:'changed'});
  assert.throws(d.mirror,/unverified/);assert.equal(d.files.length,1);
});
test('P0-C: receipt baseline is read; blank, edit, rename, missing, stale SHA, and split/combined mapping defer',()=>{
  const d=driveHarness();const f=d.f('Reading',{},'排版版');
  d.h.env.receipt={sha:d.change.sha,id:f.id,parent:'root',name:f.name,textHash:d.h.e('nmTextHash_("排版版")')};
  d.h.env.change={...d.change,target:sha(2)};
  const check=()=>d.h.e('nmDelivered_("root",new Map([[change.path,[receipt]]]),change)');
  assert.equal(check(),true);
  d.docs.set(f.id,{text:'',rev:'rev3'});assert.throws(check,/empty/);
  d.docs.set(f.id,{text:'修改',rev:'rev4'});assert.throws(check,/edited/);
  d.docs.set(f.id,{text:'排版版',rev:'rev4'});f.name='Renamed';assert.throws(check,/renamed/);
  f.name='Reading';f.trashed=true;assert.throws(check,/missing/);f.trashed=false;
  d.h.env.receipt.sha=sha(90);assert.throws(check,/source changed/);d.h.env.receipt.sha=d.change.sha;
  assert.throws(()=>d.h.e('nmDelivered_("root",new Map([[change.path,[receipt,{...receipt,id:"other"}]]]),change)'),/split/);
  assert.throws(()=>d.h.e('nmDelivered_("root",new Map([[change.path,[receipt]],["小說/other.md",[receipt]]]),change)'),/combined/);
  d.h.env.receipt.textHash=null;assert.throws(check,/without body baseline/);
  d.docs.set(f.id,{text:d.source(),rev:'rev4'});assert.equal(check(),true);
});
test('P0-C: native update uses delivered text baseline; independent edit remains separate',()=>{
  const d=driveHarness();assert.equal(d.mirror(),'newFile');
  d.setSource('新版本');d.h.env.change=event('A',12,true);
  assert.equal(d.mirror(),'updated');assert.equal(d.files.length,1);
  d.docs.set(d.files[0].id,{text:'Gemini independent',rev:'new'});
  d.setSource('下一版本');d.h.env.change=event('A',13,true);d.h.env.to=sha(3);
  assert.equal(d.mirror(),'separate');assert.equal(d.docs.get(d.files[0].id).text,'Gemini independent');
});
test('comparison emits removal/rename cancellation events without Drive deletions',()=>{
  const h=setup();h.env.entry={filename:'小說/new.md',previous_filename:'小說/old.md',status:'renamed',sha:sha(2)};
  assert.deepEqual(JSON.parse(h.e('JSON.stringify(nmEvents_(entry))')),[{path:'小說/new.md',sha:sha(2),modified:false},{path:'小說/old.md',removed:true}]);
});
test('reading registry accepts old five-column rows and separate baseline extensions',()=>{
  const h=setup();const doc='application/vnd.google-apps.document',dir='application/vnd.google-apps.folder';
  const meta=(id,name,mimeType,parents)=>({id,name,mimeType,parents,ownedByMe:true,shared:false,trashed:false});
  const root=meta('root','小說',dir,['work']),ops=meta('ops','00_操作入口',dir,['work']),reg=meta('reg','03_閱讀版對照表',doc,['ops']);
  const row=['小說/A.md',sha(11),'a','root','A'];
  const baseline=[row[0],row[1],row[2],sha(12)];
  h.env.Drive={Files:{get:()=>root}};
  h.env.list=q=>q.includes('00_操作入口')?[ops]:[reg];
  h.env.read=()=>({text:JSON.stringify(row)+'\nBASELINE '+JSON.stringify(baseline)});
  h.e('nmList_=list; nmRead_=read');
  assert.equal(h.e('nmEditions_("root").get("小說/A.md")[0].textHash'),sha(12));
});
test('actual Docs tab read and required revision write; linked reading text is read-only',()=>{
  const h=setup();let body='甲\n乙',rev='r'.repeat(129),called=false;
  const file={id:'id',name:'A.md',ownedByMe:true,shared:false,trashed:false,parents:['root']};
  h.env.Drive={Files:{get:()=>file}};
  h.env.Docs={Documents:{get:()=>({revisionId:rev,tabs:[{tabProperties:{tabId:'tab'},documentTab:{body:{content:[{sectionBreak:{}},{paragraph:{elements:[{textRun:{content:body+'\n',textStyle:{}}}]}}]}}}]}),
    batchUpdate:(payload,id)=>{assert.equal(id,'id');assert.equal(payload.writeControl.requiredRevisionId,rev);assert.equal(payload.requests[0].deleteContentRange.range.tabId,'tab');body=payload.requests[1].insertText.text;called=true;}}};
  h.env.file=file;
  const after=h.e('nmReplace_(file,nmRead_("id"),"新稿","root")');
  assert(called);assert.equal(after.text,'新稿');
  h.env.Docs.Documents.get=()=>({revisionId:rev,tabs:[{tabProperties:{tabId:'tab'},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:'章節目錄\n',textStyle:{link:{url:'https://example.test'}}}}]}}]}}}]});
  assert.equal(h.e('nmRead_("id")'),null);
  assert.equal(h.e('nmRead_("id", true).text'),'章節目錄');
});
test('shell revision fingerprint fits appProperties even with a 129-character Docs revision',()=>{
  const d=driveHarness();
  const create=d.h.env.Drive.Files.create;
  d.h.env.Drive.Files.create=(...args)=>{const f=create(...args);d.docs.get(f.id).rev='r'.repeat(129);return f;};
  d.setFail();assert.throws(d.mirror,/interrupted/);
  const f=d.files[0];assert.equal(f.appProperties.novelPendingRev.length,40);
  assert.equal(d.mirror(),'recovered');
});
test('P1: one compare request discovers multiple commits or unchanged main; ignores non-novel files',()=>{
  const h=setup();let requests=[], commits=[{sha:sha(2)},{sha:sha(3)}];
  const base={base_commit:{sha:sha(1)},merge_base_commit:{sha:sha(1)},behind_by:0};
  let response={...base,status:'ahead',total_commits:2,commits,files:[
    {filename:'小說/A.md',status:'added',sha:sha(10)},
    {filename:'小說/B.md',status:'renamed',previous_filename:'小說/C.md',sha:sha(11)},
    {filename:'tools/a.js',status:'modified',sha:sha(12)}]};
  h.env.api=p=>{requests.push(p);return response;};
  h.e('nmApi_=api');
  const res=JSON.parse(h.e('JSON.stringify(nmCompare_("'+sha(1)+'"))'));
  assert.equal(res.head,sha(3));assert.equal(res.changes.length,3);
  assert.deepEqual(requests,['compare/'+sha(1)+'...main']);
  response={...base,status:'identical',total_commits:0,commits:[],files:[]};requests=[];
  assert.equal(h.e('nmCompare_("'+sha(1)+'").head'),sha(1));
  assert.deepEqual(requests,['compare/'+sha(1)+'...main']);
});
test('P1: large comparison uses fixed last head and tree fallback; reject divergent or mismatched fixed head',()=>{
  const h=setup();let treeCalls=[],requests=[];
  let response={base_commit:{sha:sha(1)},merge_base_commit:{sha:sha(1)},behind_by:0,
    status:'ahead',total_commits:301,commits:[{sha:sha(3)}],files:[]};
  h.env.api=p=>{requests.push(p);return response;};
  h.env.tree=(from,head)=>{treeCalls.push([from,head]);return [event('A',11)];};
  h.e('nmApi_=api;nmTreeDelta_=tree');
  assert.equal(h.e('nmCompare_("'+sha(1)+'").head'),sha(3));
  assert.deepEqual(treeCalls,[[sha(1),sha(3)]]);
  assert.throws(()=>h.e('nmCompare_("'+sha(1)+'","'+sha(4)+'")'),/Comparison changed/);
  response={...response,total_commits:1,files:Array.from({length:300},()=>({}))};
  assert.equal(h.e('nmCompare_("'+sha(1)+'","'+sha(3)+'").changes.length'),1);
  assert.equal(requests.at(-1),'compare/'+sha(1)+'...'+sha(3));
  response={...response,behind_by:1};assert.throws(()=>h.e('nmCompare_("'+sha(1)+'")'),/diverged/);
  assert.equal(treeCalls.length,2);
});
test('P2: existing credential only goes to fixed GitHub repository GET REST endpoints',()=>{
  const token='test-only-placeholder', h=setup({NOVEL_V6_GITHUB_TOKEN:token});
  let calls=[];
  h.env.UrlFetchApp={fetch:(address,opts)=>{
    calls.push({address,opts});
    return {getResponseCode:()=>200,getContentText:()=>'{"ok":true}',
      getAllHeaders:()=>({'X-RateLimit-Limit':'5000','x-ratelimit-remaining':'4999','X-RateLimit-Reset':'1234'})};
  }};
  const result=JSON.parse(h.e('JSON.stringify(novelMirrorAuthStatus())'));
  assert.deepEqual(result,{http:200,limit:5000,remaining:4999,reset:1234});
  h.e('nmApi_("compare/'+sha(1)+'...main")');
  h.e('nmApi_("git/commits/'+sha(1)+'")');
  h.e('nmApi_("git/trees/'+sha(1)+'?recursive=1")');
  assert.equal(calls.length,4);
  for(const c of calls){
    assert.equal(c.opts.method,'get');
    assert.equal(c.opts.followRedirects,false);
    assert.equal(c.opts.headers.Authorization,'Bearer '+token);
    assert(c.address.startsWith('https://api.github.com/repos/Secileya/Novel'));
  }
  h.e('nmGitGet_("https://raw.githubusercontent.com/Secileya/Novel/'+sha(1)+'/README.md", false)');
  assert.equal(calls.at(-1).opts.headers,undefined);
  assert.throws(()=>h.e('nmApi_("contents/README.md")'),/outside allowed scope/);
  assert.throws(()=>h.e('nmGitGet_("https://api.github.com/repos/Secileya/Other",true)'),/outside allowed scope/);
  assert.throws(()=>h.e('nmGitGet_("https://example.test/",false)'),/outside allowed scope/);
  assert.equal(calls.length,5);
});
test('P2: missing or rejected authentication never silently reverts to anonymous REST; errors do not expose secrets',()=>{
  const h=setup();let calls=0;
  h.env.UrlFetchApp={fetch:()=>{calls++;throw Error('secret must not appear');}};
  assert.throws(()=>h.e('novelMirrorAuthStatus()'),/missing or invalid/);
  assert.equal(calls,0);
  h.p.setProperty('NOVEL_V6_GITHUB_TOKEN','test-only-placeholder');
  assert.throws(()=>h.e('novelMirrorAuthStatus()'),/^Error: GitHub read transport failed$/);
  assert.equal(calls,1);
  h.env.UrlFetchApp.fetch=()=>({getResponseCode:()=>401,getAllHeaders:()=>({})});
  assert.throws(()=>h.e('novelMirrorAuthStatus()'),/GitHub API 401/);
  h.env.UrlFetchApp.fetch=()=>({getResponseCode:()=>403,getAllHeaders:()=>({'x-ratelimit-remaining':'0','x-ratelimit-reset':'1234'})});
  assert.throws(()=>h.e('novelMirrorAuthStatus()'),e=>e.message==='GitHub API 403 remaining=0'&&e.reset===1234000);
});

test('Pinned blob fallback: raw mismatch uses only authenticated exact blob and verifies bytes',()=>{
  const h=setup({NOVEL_V6_GITHUB_TOKEN:'test-only-placeholder'});
  const source='原始文字\r\n第二行\n', bytes=Buffer.from(source);
  const id=digest([...Buffer.from('blob '+bytes.length+'\0'),...bytes]);
  const calls=[];
  h.env.Utilities.newBlob=x=>{
    const b=Buffer.from(x);return {getBytes:()=>[...b],getDataAsString:()=>b.toString('utf8')};
  };
  h.env.Utilities.base64Decode=x=>[...Buffer.from(x,'base64')];
  let object={sha:id,size:bytes.length,encoding:'base64',content:bytes.toString('base64')};
  let raw='錯誤來源';
  h.env.UrlFetchApp={fetch:(address,opts)=>{
    calls.push({address,opts});
    return {getResponseCode:()=>200,getAllHeaders:()=>({}),
      getBlob:()=>h.env.Utilities.newBlob(raw),getContentText:()=>JSON.stringify(object)};
  }};
  h.env.id=id;
  assert.equal(h.e('nmRaw_("小說/試驗.txt","'+sha(1)+'",id).text'),'原始文字\n第二行\n');
  assert.equal(calls.length,2);assert.equal(calls[0].opts.headers,undefined);
  assert.equal(calls[1].address,'https://api.github.com/repos/Secileya/Novel/git/blobs/'+id);
  assert.equal(calls[1].opts.method,'get');assert.equal(calls[1].opts.followRedirects,false);
  assert.equal(calls[1].opts.headers.Authorization,'Bearer test-only-placeholder');
  calls.length=0;raw=source;
  assert.equal(h.e('nmRaw_("小說/試驗.txt","'+sha(1)+'",id).text'),'原始文字\n第二行\n');
  assert.equal(calls.length,1);
  raw='錯誤來源';object={...object,size:bytes.length+1};
  assert.throws(()=>h.e('nmRaw_("小說/試驗.txt","'+sha(1)+'",id)'),/Git blob verification failed/);
  object={...object,size:bytes.length,sha:sha(999)};
  assert.throws(()=>h.e('nmRaw_("小說/試驗.txt","'+sha(1)+'",id)'),/Invalid pinned Git blob/);
  object={...object,sha:id,content:Buffer.alloc(bytes.length,97).toString('base64')};
  assert.throws(()=>h.e('nmRaw_("小說/試驗.txt","'+sha(1)+'",id)'),/Git blob verification failed/);
  assert.throws(()=>h.e('nmApi_("git/blobs/not-a-sha")'),/outside allowed scope/);
});
