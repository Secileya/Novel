/* Isolated actual Apps Script transport adapter. Never install production trigger.
 * Reuses V3 nsGh_, nsGitBytes_, nsSha_, nsPath_, nsDriveBytes_.
 * Only synthetic fixture bytes explicitly pinned by operator config are admitted.
 * No public writes to main, no canonical writes, no automatic publication.
 */
var NovelV5GasTransport=(function(){
'use strict';
var hex40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
var hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
var fixtureRoot='tools/novel_sync_v5/validation_fixtures/';
var projectRoot='小說/V5_合成驗收';
function assertConfig(cfg,scriptId,repo){
 if(!cfg||cfg.enabled!==true||cfg.writerId!==scriptId||repo!=='Secileya/Novel'||!/^validation\/novel-v5-transport-[0-9]{8}$/.test(cfg.branch)||!token(cfg.folderId)||!Array.isArray(cfg.fixtures)||!cfg.fixtures.length||cfg.fixtures.length>12)throw Error('isolation config required');
 var ids=new Set();
 cfg.fixtures.forEach(f=>{
  if(!f||!token(f.id)||ids.has(f.id)||!hex64(f.sha256)||!['text/plain','image/png'].includes(f.mime)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>1048576||typeof f.name!=='string'||!/^[-_a-zA-Z0-9]+\.(txt|png)$/.test(f.name)||!['drive','github'].includes(f.provider))throw Error('invalid synthetic fixture');
  ids.add(f.id);
  if(f.provider==='drive'&&!token(f.driveId))throw Error('fixture Drive source missing');
  if(f.provider==='github'&&(!hex40(f.blob)||!hex40(f.commit)||f.path!==fixtureRoot+f.name))throw Error('fixture Git identity missing');
 });
 return cfg;
}
function destinationPath(path){if(typeof path!=='string'||!path.startsWith(projectRoot+'/來源原件/drive/fixture/')||path.split('/').some(p=>!p||p==='.'||p==='..')||/[\\\u0000-\u001f]/.test(path))throw Error('fixture path guard');return path;}
function git(env,cfg){
 var ref=cfg.branch.split('/').map(encodeURIComponent).join('/'),snapshots=new Map();
 function head(){var h=env.gh('/git/ref/heads/'+ref).object.sha;if(!hex40(h))throw Error('invalid branch head');return h;}
 function snapshot(commit){
  if(!hex40(commit))throw Error('invalid snapshot commit');
  if(snapshots.has(commit))return snapshots.get(commit);
  var c=env.gh('/git/commits/'+commit),t=env.gh('/git/trees/'+c.tree.sha+'?recursive=1');
  if(t.truncated||t.sha!==c.tree.sha||!Array.isArray(t.tree))throw Error('incomplete pinned tree');
  var files=new Map();
  t.tree.forEach(f=>{if(files.has(f.path))throw Error('duplicate tree entry');files.set(f.path,f);});
  var snap={head:commit,tree:c.tree.sha,files};
  if(snapshots.size>=4)snapshots.delete(snapshots.keys().next().value);
  snapshots.set(commit,snap);return snap;
 }
 function find(s,path){var f=s.files.get(path);if(!f)return null;if(f.type!=='blob'||f.mode!=='100644'||!hex40(f.sha))throw Error('not a regular file');return f;}
 function read(path,commit){
  var f=find(snapshot(commit||head()),path);if(!f)return null;
  var bytes=env.gitBytes(f.sha);if(env.gitSha(bytes)!==f.sha)throw Error('Git bytes mismatch');
  return {bytes,sha256:env.digestBytes(bytes),blob:f.sha,receiptId:'git:'+f.sha};
 }
 function create(x){
  destinationPath(x.path);if(!x.expectedAbsent||!hex40(x.expectedHead)||head()!==x.expectedHead||env.digestBytes(x.bytes)!==x.sha256)throw Error('create-only CAS refused');
  var s=snapshot(x.expectedHead);if(s.files.has(x.path))throw Error('destination already exists');
  var blob=env.gh('/git/blobs','post',{encoding:'base64',content:env.base64(x.bytes)});
  if(blob.sha!==env.gitSha(x.bytes))throw Error('created blob mismatch');
  var tree=env.gh('/git/trees','post',{base_tree:s.tree,tree:[{path:x.path,type:'blob',mode:'100644',sha:blob.sha}]});
  var next=env.gh('/git/commits','post',{message:'V5 isolated synthetic source fixture',tree:tree.sha,parents:[s.head]});
  if(head()!==s.head)throw Error('branch changed before commit');
  if(env.reserveReadback)env.reserveReadback();
  env.gh('/git/refs/heads/'+ref,'patch',{sha:next.sha,force:false});
  var actual=read(x.path);
  if(!actual||actual.sha256!==x.sha256)throw Error('Git commit readback mismatch');
  return actual;
 }
 return {head,read,create};
}
function privateBytes(env,cfg,key,role,bytes,mime,name){
 if(!hex64(key)||!['raw','git-return'].includes(role)||!['text/plain','image/png'].includes(mime))throw Error('invalid private object');
 var found=env.listObjects(cfg.folderId,key,role);
 if(found.length>1)throw Error('duplicate private immutable object');
 var file=found[0]||env.createObject(cfg.folderId,key,role,bytes,mime,name);
 var checked=env.readObject(cfg.folderId,file.id,key,role);
 if(env.digestBytes(checked.bytes)!==env.digestBytes(bytes)||checked.bytes.length!==bytes.length||checked.mime!==mime)throw Error('private readback mismatch');
 return {receiptId:'drive:'+file.id,sha256:env.digestBytes(checked.bytes),readbackVerified:true,bytes:checked.bytes};
}
function driveFixture(env,cfg,f){
 var m=env.meta(f.driveId);
 if(!m||m.trashed||m.ownedByMe!==true||m.shared!==false||m.mimeType!==f.mime||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==cfg.folderId||m.name!==f.name)throw Error('fixture source identity mismatch');
 if(typeof m.version==='number'&&!Number.isSafeInteger(m.version))throw Error('unsafe Drive version');
 if(typeof m.version!=='string'&&typeof m.version!=='number')throw Error('missing Drive version');
 return m;
}
function sameMetadata(a,b){return a.id===b.id&&String(a.version)===String(b.version)&&a.modifiedTime===b.modifiedTime&&a.name===b.name&&a.mimeType===b.mimeType&&JSON.stringify(a.parents)===JSON.stringify(b.parents);}
function sourceRead(env,cfg,f){
 var before=driveFixture(env,cfg,f),bytes=env.driveBytes(before),after=driveFixture(env,cfg,f);
 if(!sameMetadata(before,after)||env.digestBytes(bytes)!==f.sha256||bytes.length!==f.bytes)throw Error('fixture bytes/version changed');
 return {source:{provider:'drive',scope:'fixture',id:f.id,version:String(after.version),name:f.name},rep:{sha256:f.sha256,label:'raw',mime:f.mime,bytes:f.bytes},bytes,meta:after};
}
function registry(){return {schema:1,revision:1,nextId:2,projects:[{id:'p00001',title:'V5_合成驗收',path:projectRoot,aliases:[],worldlines:[],kind:'creative_project'}]};}
function forward(V,A,C,E,env,cfg,f){
 if(f.provider!=='drive')throw Error('wrong fixture direction');
 var g=git(env,cfg);
 // Read metadata/bytes inside the same exclusive writer scope as journal updates.
 var initial=env.lock(()=>driveFixture(env,cfg,f)),verifiedMeta=null;
 var state={registry:registry(),policy:{schema:1,revision:1,rules:[{id:'fixture-only',effect:'allow',ownerApproved:true,provider:'drive',scope:'fixture',sourceId:f.id,targets:['project:p00001'],mimes:[f.mime],maxBytes:f.bytes}]},revision:1};
 var io={lock:env.lock,digestBytes:env.digestBytes,digestText:env.digestText,getJournal:env.getJournal,putJournal:env.putJournal,
 stableRead:()=>{var l=sourceRead(env,cfg,f);verifiedMeta=l.meta;return l;},preservePrivate:(key,live)=>privateBytes(env,cfg,key,'raw',live.bytes,live.rep.mime,'V5_PRIVATE_'+f.name),
 loadControl:()=>state,evidence:(live)=>({scope:'creative',boundProjectId:'p00001',kind:f.mime==='image/png'?'image':'chapter',key:V.key(live.source),version:live.source.version,digest:f.sha256,label:'raw',mime:f.mime,liveVerified:true,ancestryVerified:true,ancestors:[cfg.folderId],screening:{passed:true,sha256:f.sha256,label:'raw',mime:f.mime}}),
 liveMatches:(s,rep)=>{try{var current=driveFixture(env,cfg,f);return !!verifiedMeta&&sameMetadata(verifiedMeta,current)&&String(current.version)===s.version&&rep.sha256===f.sha256;}catch(e){if(e&&e.v5Deferred)throw e;return false;}},
 destination:path=>g.read(destinationPath(path)),destinationHead:g.head,createOnly:g.create,readDestination:path=>g.read(destinationPath(path)),
 recordDifference:r=>env.event('difference',r),refreshIndex:r=>env.event('index',r)};
 // The fixture state is intentionally not the live production control registry.
 return E.execute(V,A,C,io,{source:{provider:'drive',scope:'fixture',id:f.id,version:String(initial.version),name:f.name},rep:{sha256:f.sha256,label:'raw',mime:f.mime,bytes:f.bytes}});
}
function reverse(env,cfg,f){
 if(f.provider!=='github')throw Error('wrong fixture direction');
 return env.lock(()=>{
  var g=git(env,cfg),r=g.read(f.path,f.commit);
  if(!r||r.blob!==f.blob||r.sha256!==f.sha256||r.bytes.length!==f.bytes)throw Error('pinned Git source mismatch');
  var key=env.digestText(JSON.stringify(['git',f.id,f.commit,f.blob,f.sha256]));
  env.putJournal(key,{status:'GIT_TO_DRIVE_INTENT',blob:f.blob,sha256:f.sha256});
  var saved=privateBytes(env,cfg,key,'git-return',r.bytes,f.mime,'V5_GIT_RETURN_'+f.name);
  var receipt={status:'REPRESENTATION_VERIFIED',direction:'GITHUB_TO_DRIVE',blob:f.blob,sha256:saved.sha256,receiptId:saved.receiptId};
  env.event('index',receipt);env.putJournal(key,receipt);return receipt;
 });
}
return {assertConfig,git,privateBytes,sourceRead,forward,reverse};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5GasTransport;

/* Actual GAS integration; no public execution until manually installed in the
 * isolated script and configured with non-sensitive synthetic fixture hashes.
 * Reuses verified V3 transport primitives but not nsWriteMain_ or nsSnapshot_.
 */
function novelV5RunIsolatedTransport(){
 var props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty('NOVEL_V5_ISOLATED_TRANSPORT_CONFIG')||'null');
 if(props.getProperty('NOVEL_V5_ISOLATION_ENABLED')!=='true')throw Error('isolation disabled');
 NovelV5GasTransport.assertConfig(cfg,ScriptApp.getScriptId(),NS.repo);
 var cooldownKey='NOVEL_V5_ISOLATION_RETRY_AT';
 if(novelV5ActiveBudget_)throw Error('nested isolation entry');
 var budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(cooldownKey),until=>props.setProperty(cooldownKey,String(until)),{ms:180000,fetch:40,drive:100,blob:40});
 novelV5ActiveBudget_=budget;
 try{
 budget.check();
 nsIdentity_();
 var env=novelV5GasEnvironment_(cfg);
 var selected=cfg.fixtures.filter(f=>f.id===cfg.selectedFixture);
 if(selected.length!==1)throw Error('select exactly one fixture');
 var f=selected[0];
 var result=f.provider==='drive'?NovelV5GasTransport.forward(NovelV5,NovelV5Authority,NovelV5Control,NovelV5Executor,env,cfg,f):NovelV5GasTransport.reverse(env,cfg,f);
 // Only status, never source bytes or private identifiers, in execution log.
 console.log(JSON.stringify({status:result.status,direction:f.provider}));
 return {status:result.status,direction:f.provider,requests:budget.counts()};
 }catch(e){if(e&&e.v5Deferred){var deferred={status:'DEFERRED_RETRY_REQUIRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts()};console.log(JSON.stringify(deferred));return deferred;}throw e;}finally{novelV5ActiveBudget_=null;}
}
function novelV5GasEnvironment_(cfg){
 var privateIO=novelV5PrivateIO_(cfg.folderId,cfg.writerId),held=false,stateCache=null;
 function check(){if(!held)throw Error('single writer lock required');}
 function hex(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,name,mimeType,version,modifiedTime,parents,trashed,shared,ownedByMe,appProperties',supportsAllDrives:true}));}
 function readState(scope){
  var ref=privateIO.head(scope);if(!ref)return null;
  if(stateCache&&stateCache.has(scope)){var cached=stateCache.get(scope);if(JSON.stringify(cached.ref)===JSON.stringify(ref))return cached;}
  var raw=privateIO.get(ref.id);if(privateIO.digest(raw)!==ref.sha256)throw Error('private journal digest mismatch');
  var loaded={ref,value:JSON.parse(raw)};if(stateCache)stateCache.set(scope,loaded);return loaded;
 }
 function writeState(scope,value){
  check();var old=readState(scope),raw=JSON.stringify({value,previous:old?old.ref:null}),ref={id:privateIO.put(scope,raw),sha256:privateIO.digest(raw)};
  if(privateIO.get(ref.id)!==raw)throw Error('journal readback mismatch');
  privateIO.setHead(scope,ref);
  if(JSON.stringify(privateIO.head(scope))!==JSON.stringify(ref))throw Error('journal pointer mismatch');
  if(stateCache)stateCache.set(scope,{ref,value:JSON.parse(raw)});
 }
 function ensureEvent(type,receipt){
  check();var id=privateIO.digest(JSON.stringify([type,receipt.key||receipt.blob,receipt.version||null,receipt.sha256,receipt.label||null,receipt.path||null]));
  var scope='event_'+id,old=readState(scope);
  if(old){if(JSON.stringify(old.value.value)!==JSON.stringify(receipt))throw Error('event identity collision');return;}
  writeState(scope,receipt);
 }
 return {
  lock:fn=>privateIO.lock(()=>{if(held)throw Error('nested writer lock');held=true;stateCache=new Map();try{return fn();}finally{stateCache=null;held=false;}}),
  reserveReadback:()=>novelV5ActiveBudget_.reserve({fetch:8,drive:16,blob:8},30000),
  gh:(p,m,b)=>{check();return nsGh_(p,m,b);},gitBytes:sha=>{check();return nsGitBytes_(sha);},gitSha:nsSha_,base64:bytes=>Utilities.base64Encode(bytes),
  digestBytes:hex,digestText:privateIO.digest,meta:meta,driveBytes:m=>{check();return nsDriveBytes_(m);},
  listObjects:(folder,key,role)=>{
   check();var r=novelV5Call_('drive',()=>Drive.Files.list({q:"trashed = false and '"+folder+"' in parents and appProperties has {key='v5FixtureKey' and value='"+key+"'} and appProperties has {key='v5FixtureRole' and value='"+role+"'}",fields:'nextPageToken,incompleteSearch,files(id)',pageSize:100,supportsAllDrives:true}));
   if(r.nextPageToken||r.incompleteSearch)throw Error('incomplete fixture object search');return r.files||[];
  },
  createObject:(folder,key,role,bytes,mime,name)=>{
   check();return novelV5Call_('drive',()=>Drive.Files.create({name,parents:[folder],mimeType:mime,appProperties:{v5FixtureKey:key,v5FixtureRole:role,novelV5Writer:cfg.writerId}},Utilities.newBlob(bytes,mime,name),{fields:'id'}));
  },
  readObject:(folder,id,key,role)=>{
   check();var m=meta(id);if(m.trashed||m.ownedByMe!==true||m.shared!==false||!m.parents||m.parents.length!==1||m.parents[0]!==folder||!m.appProperties||m.appProperties.v5FixtureKey!==key||m.appProperties.v5FixtureRole!==role||m.appProperties.novelV5Writer!==cfg.writerId)throw Error('private raw identity changed');
   return {bytes:novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes()),mime:m.mimeType};
  },
  getJournal:key=>{check();var r=readState('job_'+key);return r?r.value.value:null;},
  putJournal:(key,value)=>writeState('job_'+key,value),
  event:ensureEvent
 };
}
