/* Private project destination. Dedicated per-project folder, immutable
 * original bytes, version-specific manifest. No Canon or public write.
 * The manifest is machine-readable source inventory, not a reading edition.
 */
var NovelV5ProjectArchive=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),pid=x=>typeof x==='string'&&/^p[0-9]{5,}$/.test(x),FOLDER='application/vnd.google-apps.folder';
function parentPlan(c,project){
 if(!c||!id(c.rootId)||!id(c.controlFolderId)||c.rootId===c.controlFolderId||!pid(project.id))throw Error('PROJECT_PARENT_CONFIG');
 var rules=c.existingFolders===undefined?[]:c.existingFolders;
 if(!Array.isArray(rules)||rules.length>200||rules.some(r=>!r||!pid(r.projectId)||!id(r.folderId)||r.folderId===c.controlFolderId||r.folderId===c.rootId||r.ownerApproved!==true)||new Set(rules.map(r=>r.projectId)).size!==rules.length||new Set(rules.map(r=>r.folderId)).size!==rules.length)throw Error('PROJECT_EXISTING_FOLDER_BINDINGS_INVALID');
 var binding=rules.find(r=>r.projectId===project.id);
 return {parentId:binding?binding.folderId:c.rootId,adopted:!!binding};
}
function bindParent(S,env,writer,project,parent,guard){
 if(!id(writer)||!pid(project.id)||!id(parent)||!env.held())throw Error('PROJECT_PARENT_INTENT');
 var k=env.digestText(S.canonical(['project-parent-intent-v1',writer,project.id])),v={jid:k,status:'PROJECT_PARENT_INTENT',writer,projectId:project.id,parentId:parent},old=env.getJournal(k);
 if(!hash(k)||old&&S.canonical(old)!==S.canonical(v))throw Error('PROJECT_FOLDER_RELOCATION_REVIEW');
 guard();if(!old)env.putJournal(k,v);
 if(S.canonical(env.getJournal(k))!==S.canonical(v))throw Error('PROJECT_PARENT_INTENT_READBACK');
 return v;
}
function folder(S,env,parent,project,writer,guard,expectedFolder){
 if(!id(parent)||!id(writer)||!pid(project.id))throw Error('PROJECT_FOLDER_IDENTITY');
 var key=env.digestText(S.canonical(['project-folder-v1',writer,parent,project.id]));
 if(!hash(key))throw Error('PROJECT_FOLDER_KEY');
 var binding={parent,projectId:project.id,writer,key},j=env.getJournal(key);
 function check(){if(!env.held())throw Error('PROJECT_FOLDER_LOCK');guard();env.verifyRoot(parent);}
 function verifyJournal(x){if(!x||x.jid!==key||!id(x.objectId)||!['FOLDER_INTENT','FOLDER_VERIFIED'].includes(x.status)||S.canonical(x.binding)!==S.canonical(binding))throw Error('PROJECT_FOLDER_JOURNAL_CONFLICT');}
 function save(x){env.putJournal(key,x);var read=env.getJournal(key);verifyJournal(read);if(S.canonical(read)!==S.canonical(x))throw Error('PROJECT_FOLDER_JOURNAL_READBACK');}
 check();
 if(expectedFolder&&(!j||j.objectId!==expectedFolder))throw Error('PROJECT_FOLDER_RELOCATION_REVIEW');
 if(!j){var objectId=env.allocate();if(!id(objectId)||objectId===parent)throw Error('PROJECT_FOLDER_ALLOCATE');j={jid:key,binding,objectId,status:'FOLDER_INTENT'};save(j);}else verifyJournal(j);
 check();var f=env.find(j.objectId);
 if(!f){
  if(j.status==='FOLDER_VERIFIED')throw Error('PROJECT_FOLDER_MISSING');
  check();try{var made=env.createFolder(j.objectId,parent,project,key);if(!made||made.id!==j.objectId)throw Error('PROJECT_FOLDER_CREATE_ID');}catch(e){if(e&&e.v5Deferred||!env.isConflict(e))throw e;}
 }
 f=env.readFolder(j.objectId);
 if(!f||f.id!==j.objectId||f.parentId!==parent||f.mime!==FOLDER||f.ownerOnly!==true||f.identityVerified!==true||f.projectId!==project.id||f.key!==key||f.writer!==writer)throw Error('PROJECT_FOLDER_READBACK');
 check();save(Object.assign({},j,{status:'FOLDER_VERIFIED'}));return {folderId:f.id,projectId:project.id,key};
}
function build(V,S,store,env){
 function dig(x){var k=env.digestText(S.canonical(x));if(!hash(k))throw Error('PROJECT_ARCHIVE_DIGEST');return k;}
 function load(key){var x=store.loadKeys([key]);return x&&x.state.rows[key]||null;}
 function policy(project,source,rep,route){
  var c=env.policy(),k=V.key(source);
  if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PRIVATE_PROJECT_ARCHIVE_ONLY'||!id(c.writerId)||!id(c.rootId)||c.rootId===c.controlFolderId||!id(c.controlFolderId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>200)return null;
  var matches=c.rules.filter(r=>r&&r.provider===source.provider&&(r.projectId===project.id&&(r.sourceKey===k||r.anchor&&route.verifiedAnchors.includes(r.anchor))||r.projectId===null&&(r.effect==='deny'||r.autoArchive===true&&route.structuralProjectVerified===true)&&(r.sourceKey===k||typeof r.anchor==='string'&&route.verifiedAnchors.includes(r.anchor))));
  if(matches.some(r=>r.effect==='deny'))return null;
  matches=matches.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&id(r.id)&&Array.isArray(r.mimes)&&r.mimes.includes(rep.mime)&&Number.isSafeInteger(r.maxBytes)&&rep.bytes<=r.maxBytes);
  return matches.length===1?{config:c,ruleId:matches[0].id,seal:S.canonical(c)}:null;
 }
 function importRaw(reg,input){
  if(!env.held())throw Error('PROJECT_ARCHIVE_LOCK');V.validate(reg);
  var s=input.source,r=input.rep,p=input.proof,k=V.key(s);
  if(!r||r.label!=='raw'||!hash(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024||typeof r.mime!=='string'||r.mime.startsWith('application/vnd.google-apps.')||!p||p.sourceId!==s.id||p.version!==s.version||p.sha256!==r.sha256||p.bytes!==r.bytes||p.mime!==r.mime||p.representation!==r.label||p.readbackVerified!==true||!id(p.objectId)||!hash(p.key))throw Error('PROJECT_ARCHIVE_INPUT');
  var route=env.resolveFresh(reg,input);
  if(!route||route.status!=='PRIVATE_PROJECT_IDENTIFIED'||route.authority!=='PRIVATE_ROUTING_ONLY'||route.key!==k||route.sourceVersion!==s.version||route.sha256!==r.sha256||route.label!==r.label||route.registryRevision!==reg.revision||!Array.isArray(route.verifiedAnchors)||!route.screen||route.screen.status==='SENSITIVE_REVIEW_REQUIRED')return {status:'PROJECT_ARCHIVE_ROUTE_REVIEW'};
  var project=reg.projects.find(x=>x.id===route.projectId);
  if(!project||project.kind!=='creative_project'||route.worldlineId&&!project.worldlines.some(x=>x.id===route.worldlineId))return {status:'PROJECT_ARCHIVE_ROUTE_REVIEW'};
  var grant=policy(project,s,r,route);if(!grant)return {status:'PROJECT_ARCHIVE_POLICY_REQUIRED'};
  var bindingKey=dig(['archive-source-binding',k,r.label]),binding=load(bindingKey);
  if(binding&&binding.projectId!==project.id)return {status:'PROJECT_ARCHIVE_CROSS_PROJECT_REVIEW'};
  function guard(){if(!env.held()||S.canonical(env.policy())!==grant.seal||!env.liveMatches(s,r,route)||!env.registryMatches(reg.revision))throw Error('PROJECT_ARCHIVE_AUTHORITY_CHANGED');}
  guard();var raw=env.readPrivate(p);
  if(!raw||raw.objectId!==p.objectId||raw.key!==p.key||raw.mime!==p.mime||raw.ownerOnly!==true||raw.identityVerified!==true||!raw.bytes||raw.bytes.length!==r.bytes||env.digestBytes(raw.bytes)!==r.sha256)throw Error('PROJECT_ARCHIVE_PRIVATE_READBACK');
  var targetKey=dig(['project-target',project.id]),targetBinding=load(targetKey),plan=parentPlan(grant.config,project);
  if(targetBinding&&(targetBinding.parentId!==plan.parentId||targetBinding.projectId!==project.id))return {status:'PROJECT_ARCHIVE_RELOCATION_REVIEW'};
  // Legacy manifests predate the project target pointer. Read once only when
  // no pointer exists, never infer a new destination from a folder name.
  if(!targetBinding){
   var priorManifest=store.load(),folders=priorManifest?Array.from(new Set(Object.values(priorManifest.state.rows).filter(x=>x.projectId===project.id&&x.readbackVerified===true&&x.authority==='SOURCE_ONLY').map(x=>x.folderId))):[];
   if(folders.length>1)return {status:'PROJECT_ARCHIVE_RELOCATION_REVIEW'};
   if(folders.length)targetBinding={projectId:project.id,folderId:folders[0],parentId:plan.parentId};
  }
  guard();var target=env.folderFor(grant.config,project,guard,targetBinding&&targetBinding.folderId);
  if(!target||target.projectId!==project.id||!id(target.folderId)||target.folderId===grant.config.rootId||target.folderId===grant.config.controlFolderId||target.folderId===p.objectId||targetBinding&&targetBinding.folderId!==target.folderId)throw Error('PROJECT_ARCHIVE_TARGET');
  var identity=dig(['archive-v1',project.id,k,s.version,r.sha256,r.label,r.mime]),indexKey=dig(['manifest',project.id,identity]),latestKey=dig(['latest',project.id,k,r.label]),previous=load(latestKey);
  if(previous&&previous.projectId!==project.id)throw Error('PROJECT_ARCHIVE_INDEX_COLLISION');
  var old=load(indexKey);
  if(old&&(old.folderId!==target.folderId||old.sha256!==r.sha256||old.sourceKey!==k||old.sourceVersion!==s.version))throw Error('PROJECT_ARCHIVE_INDEX_CONFLICT');
  guard();var dest=env.preserve(target,identity,raw.bytes,{key:identity,sha256:r.sha256,bytes:r.bytes,mime:r.mime},guard,s);
  if(!dest||dest.key!==identity||dest.parentId!==target.folderId||dest.sha256!==r.sha256||dest.bytes!==r.bytes||dest.mime!==r.mime||!id(dest.objectId)||dest.objectId===p.objectId||typeof dest.destinationVersion!=='string'||!dest.destinationVersion||dest.ownerOnly!==true||dest.readbackVerified!==true)throw Error('PROJECT_ARCHIVE_DESTINATION_READBACK');
  // Register exact replica before marking current. This remains valid historical
  // evidence even if source policy changes immediately after the authorized write.
  env.recordReplica({source:s,rep:r,proof:p,destination:dest,identity,projectId:project.id,authority:'SOURCE_ONLY'});
  var live=true;try{guard();}catch(e){if(e&&e.v5Deferred)throw e;live=false;}
  var receipt={identity,projectId:project.id,folderId:target.folderId,sourceKey:k,sourceVersion:s.version,sourceName:String(s.name||'來源原件').slice(0,240),sha256:r.sha256,bytes:r.bytes,mime:r.mime,label:r.label,worldlineId:route.worldlineId||null,kind:route.kind||'unknown',sourceLayerHint:route.sourceLayerHint||null,objectId:dest.objectId,destinationVersion:dest.destinationVersion,authority:'SOURCE_ONLY',readbackVerified:true};
  if(old&&S.canonical(old)!==S.canonical(receipt))throw Error('PROJECT_ARCHIVE_IMMUTABLE_RECEIPT_CONFLICT');
  var head=store.loadHeader(),diffKey=previous&&previous.identity!==identity&&previous.sha256!==r.sha256?dig(['difference',project.id,k,previous.identity,identity]):null,keys=[indexKey,latestKey,bindingKey,targetKey];if(diffKey)keys.push(diffKey);
  var latest={projectId:project.id,identity,sha256:r.sha256,sourceVersion:s.version,status:'CURRENT_SOURCE_VERIFIED'};
  if(old&&(!live||binding&&previous&&S.canonical(previous)===S.canonical(latest)))return {status:live?'PROJECT_RAW_ALREADY_VERIFIED':'PROJECT_RAW_HISTORICAL_VERIFIED',projectId:project.id,identity};
  function mutate(st){st.rows[indexKey]=receipt;st.rows[targetKey]={projectId:project.id,folderId:target.folderId,parentId:plan.parentId};if(live){st.rows[bindingKey]={projectId:project.id,sourceKey:k,label:r.label,authority:'SOURCE_ONLY'};st.rows[latestKey]=latest;if(diffKey)st.rows[diffKey]={projectId:project.id,sourceKey:k,previous:previous.identity,current:identity,authority:'NOT_CANON',status:'DIFFERENCE_REVIEW'};}st.revision++;return st;}
  if(!head)store.transaction(null,()=>mutate({schema:1,scope:'project_archive_manifest',revision:-1,rows:{},receipts:{}}));else store.transactionKeys(head.state.revision,keys,mutate);
  if(S.canonical(load(indexKey))!==S.canonical(receipt)||live&&(S.canonical(load(latestKey))!==S.canonical(latest)||!load(bindingKey)||load(bindingKey).projectId!==project.id))throw Error('PROJECT_ARCHIVE_INDEX_READBACK');
  return {status:live?'PROJECT_RAW_VERIFIED':'PROJECT_RAW_HISTORICAL_VERIFIED',projectId:project.id,identity};
 }
 function list(projectId){if(!env.held()||!pid(projectId))throw Error('PROJECT_ARCHIVE_LIST');var h=store.load();return h?Object.values(h.state.rows).filter(x=>x.projectId===projectId&&x.readbackVerified===true&&x.authority==='SOURCE_ONLY'):[];}
 return {importRaw,list};
}
return {folder,parentPlan,bindParent,build,FOLDER,SCOPE:'project_archive_manifest'};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ProjectArchive;
