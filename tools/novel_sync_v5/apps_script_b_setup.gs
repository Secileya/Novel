/* B-only, explicitly authorized synthetic fixture setup. No public data write.
 * One private setup property; separate script from installed A and production.
 * All creation is idempotent by writer/role, never replaces existing source.
 */
var NovelV5BSetup=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function config(c,writer){
 if(!c||c.enabled!==true||c.metadataScopeApproved!==true||c.syntheticPublicationApproved!==true||c.writerId!==writer||!id(writer)||!/^validation\/novel-v5-publication-[0-9]{8}$/.test(c.branch)||c.revision!==1)throw Error('EXPLICIT_B_SETUP_REQUIRED');
 return c;
}
function prepare(G,env,c){
 config(c,env.writerId);if(!env.held()||env.hasAState())throw Error('B_REQUIRES_SEPARATE_SCRIPT');
 ['NOVEL_V5_INVENTORY_ENABLED','NOVEL_V5_PRIVATE_SOURCE_ENABLED','NOVEL_V5_PUBLICATION_FIXTURE_ENABLED'].forEach(k=>{var old=env.get(k);if(old!==null&&old!=='true')throw Error('SETUP_EXISTING_CONFIG_CONFLICT');});
 var root=env.rootId();if(!id(root))throw Error('root unverified');
 var tag=env.digestText(JSON.stringify(['novel-v5-b-setup-v1',env.writerId,c.branch]));
 if(!/^[a-f0-9]{64}$/.test(tag))throw Error('setup digest invalid');
 function current(){if(JSON.stringify(env.currentSetup())!==JSON.stringify(c))throw Error('SETUP_AUTHORITY_CHANGED');}
 function verify(m,parent,role,mime,name){
  if(!m||!id(m.id)||m.name!==name||m.mimeType!==mime||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!m.parents||m.parents.length!==1||m.parents[0]!==parent||!m.appProperties||m.appProperties.v5BSetupTag!==tag||m.appProperties.v5BSetupRole!==role)throw Error('SETUP_OBJECT_IDENTITY_UNVERIFIED');
  var p=env.permissions(m.id);if(!p||p.nextPageToken||!p.permissions||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('SETUP_PERMISSIONS_UNVERIFIED');
  return m;
 }
 function ensure(parent,role,mime,name,bytes){
  current();var r=env.find(parent,tag,role);if(!r||r.nextPageToken||r.incompleteSearch||!Array.isArray(r.files)||r.files.length>1)throw Error('SETUP_SEARCH_AMBIGUOUS');
  var x=r.files[0];if(!x){current();x=env.create(parent,tag,role,mime,name,bytes);}
  if(!x||!id(x.id))throw Error('SETUP_CREATE_UNVERIFIED');
  return verify(env.meta(x.id),parent,role,mime,name);
 }
 var folder='application/vnd.google-apps.folder',rootMeta=env.meta(root);
 if(!rootMeta||rootMeta.id!==root||rootMeta.mimeType!==folder||rootMeta.ownedByMe!==true||rootMeta.shared!==false||rootMeta.trashed!==false||rootMeta.driveId)throw Error('SETUP_ROOT_UNVERIFIED');
 var ctl=ensure(root,'control',folder,'NOVEL_V5_B_PRIVATE_CONTROL',null),src=ensure(root,'source_folder',folder,'NOVEL_V5_B_SYNTHETIC_SOURCE',null),body=G.payload();
 if(ctl.id===src.id)throw Error('SETUP_SCOPE_COLLISION');
 var raw=ensure(src.id,'source_file','text/plain',G.name,body);
 if(typeof raw.version==='number'&&!Number.isSafeInteger(raw.version)||!['string','number'].includes(typeof raw.version)||!String(raw.version)||Number(raw.size)!==body.length)throw Error('SETUP_RAW_VERSION_UNVERIFIED');
 var bytes=env.raw(raw.id),after=verify(env.meta(raw.id),src.id,'source_file','text/plain',G.name);
 if(String(after.version)!==String(raw.version)||Number(after.size)!==body.length||!bytes||bytes.length!==body.length||!body.every((v,i)=>v===((bytes[i]+256)%256))||env.digestBytes(bytes)!==env.digestBytes(body))throw Error('SETUP_RAW_READBACK_FAILED');
 var inv={enabled:true,metadataScopeApproved:true,writerId:c.writerId,folderId:ctl.id,controlIds:[ctl.id],scope:'user',mode:'METADATA_ONLY'};
 var read={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId:c.writerId,folderId:ctl.id,controlIds:[ctl.id],revision:1,rules:[{id:'synthetic-read',effect:'allow',ownerApproved:true,sourceId:raw.id,mimes:['text/plain'],maxBytes:body.length}]};
 var pub={enabled:true,syntheticPublicationApproved:true,writerId:c.writerId,sourceId:raw.id,sourceVersion:String(raw.version),folderId:ctl.id,sourceFolderId:src.id,branch:c.branch,revision:1};
 var values={NOVEL_V5_INVENTORY_CONFIG:JSON.stringify(inv),NOVEL_V5_PRIVATE_SOURCE_CONFIG:JSON.stringify(read),NOVEL_V5_PUBLICATION_FIXTURE_CONFIG:JSON.stringify(pub),NOVEL_V5_INVENTORY_ENABLED:'true',NOVEL_V5_PRIVATE_SOURCE_ENABLED:'true',NOVEL_V5_PUBLICATION_FIXTURE_ENABLED:'true'};
 current();
 // Never overwrite an existing divergent policy or silently re-enable one.
 Object.keys(values).forEach(k=>{var old=env.get(k);if(old!==null&&old!==values[k])throw Error('SETUP_EXISTING_CONFIG_CONFLICT');});
 env.set(values);Object.keys(values).forEach(k=>{if(env.get(k)!==values[k])throw Error('SETUP_CONFIG_READBACK_FAILED');});
 return {status:'B_FIXTURE_PREPARED',bytes:body.length,sha256:env.digestBytes(body),overall:'PARTIAL'};
}
function choose(h,row,c,W){
 if(!h||h.phase!=='LIVE'||h.complete!==true)return 'inventory';
 if(!row||row.epoch!==h.epoch)return 'inventory';
 if(['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(row.status))return 'hold';
 if(row.version!==c.sourceVersion||row.name!==NovelV5BSetup.fixtureName||row.mime!=='text/plain'||row.parents.length!==1||row.parents[0]!==c.sourceFolderId)return 'hold';
 if(row.work&&row.work.status==='PRIVATE_PENDING'&&row.work.identity===W.identity(h,row)&&row.work.privateKey&&row.privateReceipts&&row.privateReceipts[row.work.privateKey])return 'publication';
 return 'private';
}
return {config,prepare,choose,fixtureName:'novel-v5-publication-fixture.txt'};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5BSetup;
function novelV5PrepareBFixtureIsolated(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 var current=()=>JSON.parse(props.getProperty('NOVEL_V5_B_SETUP_CONFIG')||'null'),c=NovelV5BSetup.config(current(),writer);
 if(novelV5ActiveBudget_)throw Error('nested B setup budget');
 var k='NOVEL_V5_B_SETUP_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:0,drive:60,blob:10});
 novelV5ActiveBudget_=budget;
 var lock=LockService.getScriptLock(),held=false;
 try{
  budget.check();if(!lock.tryLock(5000))throw Error('B setup writer busy');held=true;
  function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,name,mimeType,parents,version,size,trashed,ownedByMe,shared,driveId,appProperties',supportsAllDrives:true}));}
  function hex(b){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
  var env={writerId:writer,held:()=>held,currentSetup:current,hasAState:()=>['NOVEL_V5_ISOLATION_ENABLED','NOVEL_V5_ISOLATED_TRANSPORT_CONFIG','NOVEL_V5_ISOLATION_RETRY_AT'].some(k=>props.getProperty(k)!==null)||ScriptApp.getProjectTriggers().length!==0,
   rootId:()=>meta('root').id,meta,permissions:id=>novelV5Call_('drive',()=>Drive.Permissions.list(id,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true})),
   digestText:s=>hex(Utilities.newBlob(s).getBytes()),digestBytes:hex,
   find:(parent,tag,role)=>novelV5Call_('drive',()=>Drive.Files.list({q:"trashed = false and '"+parent+"' in parents and appProperties has {key='v5BSetupTag' and value='"+tag+"'} and appProperties has {key='v5BSetupRole' and value='"+role+"'}",fields:'nextPageToken,incompleteSearch,files(id)',pageSize:100})),
   create:(parent,tag,role,mime,name,bytes)=>novelV5Call_('drive',()=>{var m={name,mimeType:mime,parents:[parent],appProperties:{v5BSetupTag:tag,v5BSetupRole:role}};return bytes===null?Drive.Files.create(m,null,{fields:'id'}):Drive.Files.create(m,Utilities.newBlob(bytes,mime,name),{fields:'id'});}),
   raw:id=>novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes()),get:k=>props.getProperty(k),set:v=>props.setProperties(v,false)};
  var r=NovelV5BSetup.prepare(NovelV5PublicationGit,env,c),safe=Object.assign({},r,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'B_SETUP_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{if(held)lock.releaseLock();novelV5ActiveBudget_=null;}
}
function novelV5RunBFixtureStep(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),setup=NovelV5BSetup.config(JSON.parse(props.getProperty('NOVEL_V5_B_SETUP_CONFIG')||'null'),writer);
 if(['NOVEL_V5_ISOLATED_TRANSPORT_CONFIG','NOVEL_V5_ISOLATION_ENABLED','NOVEL_V5_ISOLATION_RETRY_AT'].some(k=>props.getProperty(k)!==null)||ScriptApp.getProjectTriggers().length!==0)throw Error('B_REQUIRES_SEPARATE_SCRIPT');
 if(['NOVEL_V5_INVENTORY_ENABLED','NOVEL_V5_PRIVATE_SOURCE_ENABLED','NOVEL_V5_PUBLICATION_FIXTURE_ENABLED'].some(k=>props.getProperty(k)!=='true'))throw Error('B_FIXTURE_DISABLED');
 var cfg=NovelV5PublicationGit.config(JSON.parse(props.getProperty('NOVEL_V5_PUBLICATION_FIXTURE_CONFIG')||'null'),writer,NS.repo);
 var ic=NovelV5InventoryRuntime.config(JSON.parse(props.getProperty('NOVEL_V5_INVENTORY_CONFIG')||'null'),writer),read=NovelV5Source.config(JSON.parse(props.getProperty('NOVEL_V5_PRIVATE_SOURCE_CONFIG')||'null'),writer);
 if(cfg.branch!==setup.branch||cfg.folderId!==ic.folderId||cfg.folderId!==read.folderId||read.rules.length!==1||read.rules[0].sourceId!==cfg.sourceId||read.rules[0].effect!=='allow')throw Error('B_FIXTURE_SCOPE_MISMATCH');
 if(novelV5ActiveBudget_)throw Error('nested B step budget');
 var k='NOVEL_V5_INVENTORY_DRIVE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:30000,fetch:0,drive:15,blob:8}),lane;
 novelV5ActiveBudget_=budget;
 try{
  budget.check();
  var io=novelV5PrivateIO_(cfg.folderId,writer);
  lane=NovelV5InventoryRuntime.withStore(NovelV5Store,io,inv=>{var h=inv.loadHeader(),s=h&&inv.loadKeys([cfg.sourceId]);return NovelV5BSetup.choose(h&&h.state,s&&s.state.revision===h.state.revision?s.state.rows[cfg.sourceId]:null,cfg,NovelV5Work);});
 }catch(e){if(e&&e.v5Deferred)return {status:'B_STEP_PROBE_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
 if(lane==='hold')return {status:'FIXTURE_SOURCE_CHANGED',overall:'PARTIAL'};
 var result=lane==='inventory'?novelV5RunInventoryIsolated():lane==='private'?novelV5RunPrivateSourceIsolated(cfg.sourceId):novelV5RunPublicationFixtureIsolated();
 return Object.assign({},result,{stage:lane,probeRequests:budget.counts(),overall:'PARTIAL'});
}
