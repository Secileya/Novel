/* Dedicated cloud fixture setup. Runs one role at a time, no public writes.
 * Owner explicitly approves user-scope METADATA inventory, while byte reads
 * are restricted to the generated synthetic source subtree. */
function novelV5PrepareUnifiedCloudFixture(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,ck='NOVEL_V5_CLOUD_FIXTURE_CONFIG',sk='NOVEL_V5_CLOUD_FIXTURE_STATE',current=()=>JSON.parse(props.getProperty(ck)||'null'),c=NovelV5CloudFixture.config(current(),writer);
 if(novelV5ActiveBudget_)throw Error('nested cloud fixture budget');
 var k='NOVEL_V5_CLOUD_FIXTURE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>novelV5UnifiedCooldown_(props),u=>props.setProperty(k,String(u)),{ms:180000,fetch:0,drive:200,blob:100});novelV5ActiveBudget_=budget;
 var lock=LockService.getScriptLock(),held=false;
 try{
  budget.check();if(!lock.tryLock(5000))throw Error('cloud fixture writer busy');held=true;
  var encode=t=>Utilities.newBlob(t,'text/plain').getBytes(),db=b=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
  function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,name,mimeType,parents,version,size,sha256Checksum,trashed,ownedByMe,shared,driveId,appProperties',supportsAllDrives:true}));}
  function status(e){var n=Number(e&&(e.httpStatus||e.statusCode||e.code));if(Number.isFinite(n)&&n>0)return n;return /\b404\b|File not found:/i.test(String(e&&e.message||''))?404:/\b409\b|already exists/i.test(String(e&&e.message||''))?409:0;}
  var env={writerId:writer,held:()=>held,current,otherMode:()=>['NOVEL_V5_FORWARD_CONFIG','NOVEL_V5_FORWARD_ENABLED','NOVEL_V5_FORWARD_RECOVERY_CONFIG','NOVEL_V5_PUBLICATION_FIXTURE_CONFIG','NOVEL_V5_PUBLICATION_FIXTURE_ENABLED','NOVEL_V5_B_SETUP_CONFIG','NOVEL_V5_GIT_PRIVATE_CONFIG','NOVEL_V5_GIT_INVENTORY_CONFIG','NOVEL_V5_UNIFIED_REGISTRY_APPROVAL'].some(k=>props.getProperty(k)!==null),hasConfiguration:()=>['NOVEL_V5_INVENTORY_CONFIG','NOVEL_V5_PRIVATE_SOURCE_CONFIG','NOVEL_V5_LOCAL_RESOLUTION_CONFIG','NOVEL_V5_PRIVATE_REGISTRATION_CONFIG','NOVEL_V5_PRIVATE_ARCHIVE_CONFIG','NOVEL_V5_PRIVATE_READING_CONFIG','NOVEL_V5_UNIFIED_CONFIG'].some(k=>props.getProperty(k)!==null)||Object.keys(props.getProperties()).some(k=>k.startsWith('NOVEL_V5_HEAD_')),
   getState:()=>JSON.parse(props.getProperty(sk)||'null'),setState:v=>props.setProperty(sk,JSON.stringify(v)),root:()=>meta('root'),meta,permissions:id=>novelV5Call_('drive',()=>Drive.Permissions.list(id,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true})),raw:id=>novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes()),encode,decode64:s=>Utilities.base64Decode(s),digestText:t=>db(encode(t)),digestBytes:db,
   allocate:()=>{var x=novelV5Call_('drive',()=>Drive.Files.generateIds({count:1,space:'drive',type:'files'}));if(!x||!Array.isArray(x.ids)||x.ids.length!==1)throw Error('CLOUD_FIXTURE_ALLOCATE');return x.ids[0];},find:id=>{try{return meta(id);}catch(e){if(e&&e.v5Deferred)throw e;if(status(e)===404)return null;throw e;}},
   create:(id,parent,r,tag)=>novelV5Call_('drive',()=>Drive.Files.create({id,name:r.name,mimeType:r.mime,parents:[parent],appProperties:{v5UnifiedFixture:tag,v5FixtureRole:r.role}},r.bytes===null?null:Utilities.newBlob(r.bytes,r.mime,r.name),{fields:'id'})),isConflict:e=>status(e)===409,
   get:k=>props.getProperty(k),set:v=>props.setProperties(v,false),
   bootstrap:(folder,reg)=>{var io=novelV5PrivateIO_(folder,writer),store=S.build(Object.assign({},io,{lock:f=>f()}),'control'),h=store.loadHeader();if(h){if(S.canonical(h.state.registry)!==S.canonical(reg)||h.state.policy.rules.length)throw Error('CLOUD_FIXTURE_REGISTRY_CONFLICT');return;}NovelV5Control.bootstrap(NovelV5,store,reg);var x=store.loadHeader();if(!x||S.canonical(x.state.registry)!==S.canonical(reg)||x.state.policy.rules.length)throw Error('CLOUD_FIXTURE_REGISTRY_READBACK');}
  };
  var r=NovelV5CloudFixture.prepare(S,env,c),safe=Object.assign({},r,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'CLOUD_FIXTURE_DEFERRED',retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{if(held)lock.releaseLock();novelV5ActiveBudget_=null;}
}
