'use strict';
// One bounded, offline integration proof of the existing V6 decision, exchange
// and immutable checkpoint code. No GAS token, remote, production path or
// publication grant. Disk Drive simulator has CAS; Google raw media CAS is
// NOT established by this test.
const fs=require('node:fs'),os=require('node:os'),p=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const source=['../novel_sync_v5/checkpoint_store.js','workspace_sync_core.js','workspace_exchange.js'].map(n=>fs.readFileSync(p.join(__dirname,n),'utf8').split('\n').filter(l=>!/^\s*if\s*\(typeof module[^\n]*module\.exports/.test(l)).join('\n')).join('\n');
const {S,core,exchange,journal}=new Function(source+'\nfunction v6NativeCanonical(x){return NovelV5Store.canonical(x);}\nreturn {S:NovelV5Store,core:createV6WorkspaceCore,exchange:createV6WorkspaceExchange,journal:buildV6WorkspaceExchangeJournal};')();
const H=x=>createHash('sha256').update(x).digest('hex'),C=S.canonical;
const spec={path:'小說/測試/正文.txt',profile:'RAW_BYTES',mime:'text/plain'};
const binding={mode:'ISOLATED_VALIDATION_ONLY',productionTarget:false,writerId:'local-fixture',rootId:'local-root',ref:'validation/novel-v6-workspace-substrate'};
const clean=o=>{const x={...o};delete x.bytes;return x;};
const tmp=fs.mkdtempSync(p.join(os.tmpdir(),'novel-substrate-'));
const tests=[];
const ok=(name,v)=>{assert.ok(v,name);tests.push(name);};
function fixture(name){
 const root=p.join(tmp,name),repo=p.join(root,'git'),privateDir=p.join(root,'private'),drivePath=p.join(root,'drive.json');
 fs.mkdirSync(repo,{recursive:true});fs.mkdirSync(privateDir);
 let gitCalls=0,driveReads=0,driveWrites=0,dispatches=0,lost=false,allow=true,cas=true;
 const git=(args,input)=>{gitCalls++;return execFileSync('git',['-C',repo,...args],{input,stdio:['pipe','pipe','pipe']});};
 const str=(...args)=>git(args).toString('utf8').trim();
 git(['init','-q']);git(['config','user.name','Isolated fixture']);git(['config','user.email','fixture@example.invalid']);git(['commit','--allow-empty','-qm','seed']);
 const readJSON=f=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):null;
 const atomic=(f,x)=>{const t=f+'.tmp';fs.writeFileSync(t,JSON.stringify(x),{mode:0o600});fs.renameSync(t,f);};
 const lock=fn=>{const f=p.join(privateDir,'lock');fs.mkdirSync(f);try{return fn();}finally{fs.rmdirSync(f);}};
 const immutable=(f,s)=>{try{fs.writeFileSync(f,s,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST'||fs.readFileSync(f,'utf8')!==s)throw e;}};
 const storage={digest:H,lock,head:k=>readJSON(p.join(privateDir,'head-'+k)),setHead:(k,v)=>atomic(p.join(privateDir,'head-'+k),v),put:(scope,s)=>{const id=H(s);immutable(p.join(privateDir,'obj-'+id),s);return id;},get:id=>fs.readFileSync(p.join(privateDir,'obj-'+id),'utf8')};
 function readDrive(sp=spec){driveReads++;const q=readJSON(drivePath),o={path:sp.path,profile:sp.profile,verified:true,parentId:'fixture-parent'};
  if(!q)return {...o,state:'ABSENT'};const bytes=Array.from(Buffer.from(q.bytes,'base64'));
  return {...o,state:'PRESENT',id:q.id,version:String(q.version),contentSha256:H(Buffer.from(bytes)),bytes};}
 function readGit(sp=spec){const commit=str('rev-parse','HEAD'),entry=str('ls-tree',commit,'--',sp.path),o={path:sp.path,profile:sp.profile,verified:true,commit};
  if(!entry)return {...o,state:'ABSENT'};const m=/^100644 blob ([a-f0-9]{40})\t/.exec(entry);assert.ok(m);
  const bytes=Array.from(git(['cat-file','blob',m[1]]));return {...o,state:'PRESENT',blob:m[1],mode:'100644',contentSha256:H(Buffer.from(bytes)),bytes};}
 function editDrive(bytes,operation=null){const old=readJSON(drivePath);atomic(drivePath,{id:old?.id||'fixture-doc',version:(old?.version||0)+1,bytes:Buffer.from(bytes).toString('base64'),operation,previousVersion:old?String(old.version):null});driveWrites++;}
 function editGit(bytes,msg='external edit',expected=str('rev-parse','HEAD')){
  const blob=git(['hash-object','-w','--stdin'],Buffer.from(bytes)).toString().trim();
  git(['read-tree',expected]);git(['update-index','--add','--cacheinfo','100644,'+blob+','+spec.path]);const tree=str('write-tree');
  const next=str('commit-tree',tree,'-p',expected,'-m',msg);git(['update-ref','HEAD',next,expected]);return next;}
 const snapshot=(d,g)=>({drive:d.state==='PRESENT'?Buffer.from(d.bytes).toString('base64'):null,git:g.state==='PRESENT'?Buffer.from(g.bytes).toString('base64'):null});
 function preserved(key,d,g){const f=p.join(privateDir,'versions-'+key),s=readJSON(f),want=snapshot(d,g);if(!s||C(s)!==C(want))return null;
  return {verified:true,key,driveSha256:s.drive===null?null:H(Buffer.from(s.drive,'base64')),gitSha256:s.git===null?null:H(Buffer.from(s.git,'base64'))};}
 function io(){return {staged:true,journal:journal(S,storage,binding),digestText:H,digestBytes:b=>H(Buffer.from(b)),readDrive,readGit,checkIsolation:(b,sp)=>allow&&C(b)===C(binding)&&C(sp)===C(spec),supportsAtomicCAS:()=>cas,
  preserveBoth:(k,d,g)=>{immutable(p.join(privateDir,'versions-'+k),JSON.stringify(snapshot(d,g)));return preserved(k,d,g);},
  verifyPreserved:preserved,dispatchCAS:(i,bytes)=>{
   assert.equal(C(clean(readDrive())),C(i.direction==='D2G'?i.source:i.destination));
   assert.equal(C(clean(readGit())),C(i.direction==='D2G'?i.destination:i.source));
   if(i.direction==='D2G')editGit(bytes,'sync-op '+i.key,i.destination.commit);else editDrive(bytes,i.key);
   dispatches++;if(lost){lost=false;throw Error('simulated lost response AFTER durable write');}},
  verifyDispatch:(i,to)=>{
   if(i.direction==='D2G'){if(to.commit!==str('rev-parse','HEAD')||str('show','-s','--format=%B',to.commit)!=='sync-op '+i.key||str('rev-parse',to.commit+'^')!==i.destination.commit)return null;}
   else{const q=readJSON(drivePath);if(q.operation!==i.key||q.previousVersion!==(i.destination.version||null)||q.id!==to.id)return null;}
   return {verified:true,operationKey:i.key};}};}
 const tick=(b=binding)=>exchange(core(),io()).run(spec,b);
 function complete(){let r;for(let n=0;n<4;n++){r=tick();if(!['ISOLATED_PREPARATION_RECORDED','ISOLATED_DISPATCH_RECORDED'].includes(r.status))return r;}throw Error('did not converge: '+JSON.stringify(r));}
 return {tick,complete,readDrive,readGit,editDrive,editGit,lose:()=>{lost=true;},revoke:()=>{allow=false;},noCAS:()=>{cas=false;},stats:()=>({gitCalls,driveReads,driveWrites,dispatches,storedVersionPairs:fs.readdirSync(privateDir).filter(x=>x.startsWith('versions-')).length})};
}
const bytes=s=>Buffer.from(s,'utf8'),text=o=>Buffer.from(o.bytes).toString('utf8');
try{
 const f=fixture('roundtrip');f.editDrive(bytes('第一章'));
 ok('new Drive file to actual local Git',f.complete().status==='ISOLATED_EXCHANGE_VERIFIED'&&text(f.readGit())==='第一章');
 const id=f.readDrive().id;
 f.editDrive(bytes('第二章'));ok('Drive update to same logical Git path',f.complete().status==='ISOLATED_EXCHANGE_VERIFIED'&&text(f.readGit())==='第二章');
 f.editGit(bytes('Git 修改'));ok('Git update to same disk Drive identity',f.complete().status==='ISOLATED_EXCHANGE_VERIFIED'&&text(f.readDrive())==='Git 修改'&&f.readDrive().id===id);
 const n=f.stats().dispatches,head=f.readGit().commit;ok('repeat no write and unchanged actual Git head',f.tick().status==='NOOP'&&f.stats().dispatches===n&&f.readGit().commit===head);
 f.editDrive(bytes('Drive 競爭稿'));f.editGit(bytes('Git 競爭稿'));
 const before=f.stats().storedVersionPairs;ok('both changed, durable copies and originals intact',f.tick().status==='CONFLICT_PRESERVED'&&f.stats().storedVersionPairs===before+1&&f.stats().dispatches===n&&text(f.readDrive())==='Drive 競爭稿'&&text(f.readGit())==='Git 競爭稿');
 ok('conflict replay does not create another copy',f.tick().status==='CONFLICT_ALREADY_PRESERVED'&&f.stats().storedVersionPairs===before+1);
 const recovery=fixture('recovery');recovery.editDrive(bytes('recover'));
 ok('prepare persisted before write',recovery.tick().status==='ISOLATED_PREPARATION_RECORDED'&&recovery.stats().dispatches===0);
 recovery.lose();assert.throws(()=>recovery.tick(),/lost response/);
 ok('lost response, actual Git write occurred',text(recovery.readGit())==='recover'&&recovery.stats().dispatches===1);
 ok('new journal instance recovers by Git operation identity, no resend',recovery.tick().status==='ISOLATED_EXCHANGE_VERIFIED'&&recovery.stats().dispatches===1&&recovery.tick().status==='NOOP');
 const unknown=fixture('unknown');unknown.editDrive(bytes('same bytes'));unknown.tick();unknown.lose();assert.throws(()=>unknown.tick(),/lost response/);
 unknown.editGit(bytes('same bytes'),'unrelated writer');ok('equal bytes without operation identity held',unknown.tick().reason==='DISPATCH_UNCERTAIN_NO_RETRY'&&unknown.stats().dispatches===1);
 const rev=fixture('revoked');rev.editDrive(bytes('private'));rev.tick();rev.revoke();ok('revoked scope cannot dispatch',rev.tick().reason==='ISOLATION_REQUIRED'&&rev.stats().dispatches===0);
 const noc=fixture('no-cas');noc.editDrive(bytes('base'));noc.complete();noc.editGit(bytes('different'));noc.noCAS();
 ok('no Drive CAS preserves both instead of unsafe overwrite',noc.tick().status==='RAW_REVERSE_HELD_WITH_PRIVATE_VERSIONS'&&text(noc.readDrive())==='base'&&text(noc.readGit())==='different');
 ok('production ref refused',f.tick({...binding,ref:'main'}).reason==='ISOLATION_REQUIRED');
 console.log(JSON.stringify({status:'V6_LOCAL_SUBSTRATE_PROOF_NOT_CLOUD_ACCEPTANCE',tests,roundtrip:f.stats(),recovery:recovery.stats(),productionWrites:0,driveProvider:'DISK_SIMULATOR_WITH_CAS',googleRawCASVerified:false},null,2));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
