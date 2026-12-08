/* No-IO synthetic selftest, plus separately authorized private bootstrap and
 * round-robin dispatcher. No public publishing lane. Old B fixture remains
 * individually callable, subject to its original synthetic scope checks. */
function novelV5UnifiedSelfTest(){
 function enc(t){return Utilities.newBlob(t,'text/plain').getBytes();}
 function dec(b){return Utilities.newBlob(b).getDataAsString('UTF-8');}
 function db(b){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 var r=NovelV5Integrated.run({V:NovelV5,S:NovelV5Store,C:NovelV5Control,G:NovelV5GitInventory,P:NovelV5Source,Q:NovelV5GitPrivate,R:NovelV5Resolution,A:NovelV5ProjectArchive,T:NovelV5RawIntent,J:NovelV5PublicationStorage,Z:NovelV5Provenance,H:NovelV5ProjectRegistration,W:NovelV5Work,L:NovelV5ResolutionLane,Reading:NovelV5Reading},t=>db(enc(t)),enc,dec,db);
 console.log(JSON.stringify(r));return r;
}
function novelV5UnifiedCooldown_(props){return Math.max(0,...['NOVEL_V5_INVENTORY_DRIVE_RETRY_AT','NOVEL_V5_GIT_INVENTORY_RETRY_AT','NOVEL_V5_GIT_PRIVATE_RETRY_AT','NOVEL_V5_LOCAL_RESOLUTION_RETRY_AT','NOVEL_V5_READING_RETRY_AT','NOVEL_V5_UNIFIED_BOOTSTRAP_RETRY_AT','NOVEL_V5_PUBLICATION_FIXTURE_RETRY_AT','NOVEL_V5_FORWARD_RETRY_AT','NOVEL_V5_CLOUD_FIXTURE_RETRY_AT','NOVEL_V5_DESTINATION_AUDIT_RETRY_AT'].map(k=>Number(props.getProperty(k)||0)).filter(Number.isFinite));}
function novelV5UnifiedSeparate_(){
 var p=PropertiesService.getScriptProperties();
 if(['NOVEL_V5_ISOLATION_ENABLED','NOVEL_V5_ISOLATED_TRANSPORT_CONFIG','NOVEL_V5_ISOLATION_RETRY_AT'].some(k=>p.getProperty(k)!==null)||ScriptApp.getProjectTriggers().length!==0)throw Error('UNIFIED_REQUIRES_SEPARATE_SCRIPT');
 return p;
}
function novelV5BootstrapUnifiedRegistry(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,ck='NOVEL_V5_UNIFIED_CONFIG',bk='NOVEL_V5_UNIFIED_REGISTRY_APPROVAL';
 var c=NovelV5Unified.config(JSON.parse(props.getProperty(ck)||'null'),writer),b=JSON.parse(props.getProperty(bk)||'null');
 if(typeof NOVEL_V5_UNIFIED_SEED==='undefined'||!b||b.ownerApproved!==true||b.writerId!==writer||b.controlFolderId!==c.controlFolderId||b.registrySha256!==NOVEL_V5_UNIFIED_SEED_SHA256)throw Error('UNIFIED_REGISTRY_APPROVAL_REQUIRED');
 var seal=S.canonical([c,b]);if(novelV5ActiveBudget_)throw Error('nested budget');
 var k='NOVEL_V5_UNIFIED_BOOTSTRAP_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:0,drive:100,blob:60});novelV5ActiveBudget_=budget;
 try{budget.check();var io=novelV5PrivateIO_(c.controlFolderId,writer);return io.lock(()=>{
  if(S.canonical([JSON.parse(props.getProperty(ck)||'null'),JSON.parse(props.getProperty(bk)||'null')])!==seal)throw Error('UNIFIED_APPROVAL_CHANGED');
  if(io.digest(NOVEL_V5_UNIFIED_SEED)!==NOVEL_V5_UNIFIED_SEED_SHA256)throw Error('UNIFIED_SEED_DIGEST');
  var reg=NovelV5.validate(JSON.parse(NOVEL_V5_UNIFIED_SEED)),store=S.build(Object.assign({},io,{lock:f=>f()}),'control'),old=store.loadHeader();
  if(old){NovelV5.validate(old.state.registry);return {status:'UNIFIED_REGISTRY_EXISTS_PRESERVED',overall:'PARTIAL'};}
  NovelV5Control.bootstrap(NovelV5,store,reg);var h=store.loadHeader();
  if(!h||S.canonical(h.state.registry)!==S.canonical(reg)||h.state.policy.rules.length!==0)throw Error('UNIFIED_REGISTRY_READBACK');
  return {status:'UNIFIED_REGISTRY_BOOTSTRAPPED',projects:reg.projects.length,overall:'PARTIAL'};
 });}finally{novelV5ActiveBudget_=null;}
}
function novelV5RunUnifiedPrivateStep(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,ck='NOVEL_V5_UNIFIED_CONFIG',sk='NOVEL_V5_UNIFIED_DISPATCH_STATE';
 var current=()=>JSON.parse(props.getProperty(ck)||'null'),c=NovelV5Unified.config(current(),writer),seal=S.canonical(c),held=false;
 function parse(k){return JSON.parse(props.getProperty(k)||'null');}
 function cfg(k,folderKey){var v=parse(k);return v&&v.enabled===true&&v.writerId===writer&&v[folderKey||'folderId']===c.controlFolderId;}
 function ready(l){
  if(S.canonical(current())!==seal)return false;
  var d=props.getProperty('NOVEL_V5_INVENTORY_ENABLED')==='true'&&cfg('NOVEL_V5_INVENTORY_CONFIG'),g=props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')==='true'&&cfg('NOVEL_V5_GIT_INVENTORY_CONFIG');
  var dr=d&&props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')==='true'&&cfg('NOVEL_V5_PRIVATE_SOURCE_CONFIG'),gr=g&&props.getProperty('NOVEL_V5_GIT_PRIVATE_ENABLED')==='true'&&cfg('NOVEL_V5_GIT_PRIVATE_CONFIG');
  var local=cfg('NOVEL_V5_LOCAL_RESOLUTION_CONFIG'),registration=cfg('NOVEL_V5_PRIVATE_REGISTRATION_CONFIG','controlFolderId'),archive=cfg('NOVEL_V5_PRIVATE_ARCHIVE_CONFIG','controlFolderId');
  if(l==='drive_inventory')return d;if(l==='git_inventory')return g;if(l==='drive_raw')return dr;if(l==='git_raw')return gr;
  if(l==='reading')return archive&&cfg('NOVEL_V5_PRIVATE_READING_CONFIG','controlFolderId');
  var pair=l.split('_'),lc=local&&parse('NOVEL_V5_LOCAL_RESOLUTION_CONFIG');
  return !!(lc&&Array.isArray(lc.providers)&&lc.providers.includes(pair[0])&&(pair[0]==='drive'?dr:gr)&&(pair[1]==='classify'||pair[1]==='register'&&registration||pair[1]==='archive'&&archive));
 }
 function digest(t){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,t,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 function lock(fn){var l=LockService.getScriptLock();if(!l.tryLock(5000))return {status:'UNIFIED_BUSY'};held=true;try{return fn();}finally{held=false;l.releaseLock();}}
 var env={held:()=>held,writerId:writer,now:()=>Date.now(),digest,nonce:()=>Utilities.getUuid(),getState:()=>parse(sk),setState:v=>props.setProperty(sk,JSON.stringify(v)),ready,
  cooldown:()=>novelV5UnifiedCooldown_(props)};
 var ticket=lock(()=>NovelV5Unified.claim(S,env,c));if(ticket.status!=='UNIFIED_LANE_CLAIMED')return Object.assign({},ticket,{overall:'PARTIAL'});
 var r;
 try{
  var l=ticket.ticket.lane;
  if(!ready(l))r={status:'UNIFIED_SCOPE_CHANGED'};
  else if(l==='drive_inventory')r=novelV5RunInventoryIsolated();
  else if(l==='git_inventory')r=novelV5RunGitInventoryIsolated();
  else if(l==='drive_raw')r=novelV5RunPrivateSourceIsolated();
  else if(l==='git_raw')r=novelV5RunGitPrivateIsolated();
  else if(l==='reading')r=novelV5RunPrivateReadingIsolated();
  else{var p=l.split('_');r=novelV5RunPrivateResolutionIsolated(p[0],p[1]);}
 }catch(e){r={status:e&&e.v5Deferred?'UNIFIED_LANE_DEFERRED':'UNIFIED_LANE_REVIEW_REQUIRED'};}
 var settled=lock(()=>NovelV5Unified.finish(S,env,ticket,r||{})),safe={status:settled.status,lane:ticket.ticket.lane,overall:'PARTIAL'};console.log(JSON.stringify(safe));return safe;
}
