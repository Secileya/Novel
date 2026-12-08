/* Publication private IO and immutable audit. No network/model/public writes.
 * Caller must hold the same writer lock as inventory and control state.
 * 16 fixed pointers per namespace; job history lives in immutable objects.
 * This is not the actual project reading index.
 */
var NovelV5PublicationStorage=(function(){
'use strict';
var hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
var cp=x=>JSON.parse(JSON.stringify(x));
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function rawReader(env,folder,writer){
 if(!id(folder)||!id(writer))throw Error('private reader identity');
 function permissions(file){
  var r=env.permissions(file);
  if(!r||r.nextPageToken||!Array.isArray(r.permissions)||r.permissions.length!==1||r.permissions[0].type!=='user'||r.permissions[0].role!=='owner')throw Error('PRIVATE_PERMISSIONS_UNVERIFIED');
 }
 function folderCheck(){
  var m=env.meta(folder);
  if(!m||m.id!==folder||m.mimeType!=='application/vnd.google-apps.folder'||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId)throw Error('PRIVATE_FOLDER_UNVERIFIED');
  permissions(folder);
 }
 function version(m){if(typeof m.version==='number'&&!Number.isSafeInteger(m.version)||!['string','number'].includes(typeof m.version)||!String(m.version))throw Error('PRIVATE_VERSION_UNVERIFIED');return String(m.version);}
 function inspect(p){
  var m=env.meta(p.objectId);
  if(!m||m.id!==p.objectId||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.mimeType!==p.mime||!m.parents||m.parents.length!==1||m.parents[0]!==folder||!m.appProperties||m.appProperties.v5PrivateRawKey!==p.key||m.appProperties.novelV5Writer!==writer||m.shortcutDetails||!m.capabilities||m.capabilities.canDownload!==true||!['string','number'].includes(typeof m.size)||Number(m.size)!==p.bytes)throw Error('PRIVATE_RAW_IDENTITY_UNVERIFIED');
  permissions(p.objectId);
  return JSON.stringify([m.id,version(m),m.modifiedTime||null,m.mimeType,m.parents,m.size,m.appProperties.v5PrivateRawKey,m.appProperties.novelV5Writer]);
 }
 return function(p){
  if(!env.held()||!p||!id(p.objectId)||!hex(p.key)||!hex(p.sha256)||!Number.isSafeInteger(p.bytes)||p.bytes<0||p.bytes>20*1024*1024)throw Error('PRIVATE_READ_FENCE');
  folderCheck();var before=inspect(p),bytes=env.raw(p.objectId);
  if(!env.held()||!bytes||bytes.length!==p.bytes||env.digestBytes(bytes)!==p.sha256)throw Error('PRIVATE_RAW_READBACK_FAILED');
  var after=inspect(p);folderCheck();
  if(before!==after||!env.held())throw Error('PRIVATE_RAW_CHANGED');
  return {objectId:p.objectId,key:p.key,mime:p.mime,bytes,ownerOnly:true,identityVerified:true,version:JSON.parse(before)[1],parentId:folder};
 };
}
function build(S,io,held,namespace){
 if(!id(namespace)||namespace.length>40)throw Error('audit namespace');
 var canonical=S.canonical,MAX=2*1024*1024;
 function check(){if(!held())throw Error('AUDIT_WRITER_LOCK_REQUIRED');}
 function digest(v){var h=io.digest(canonical(v));if(!hex(h))throw Error('AUDIT_DIGEST_INVALID');return h;}
 function read(ref){
  if(!ref||!id(ref.id)||!hex(ref.sha256))throw Error('AUDIT_POINTER_INVALID');
  var raw=io.get(ref.id);
  if(typeof raw!=='string'||io.digest(raw)!==ref.sha256)throw Error('AUDIT_READBACK_FAILED');
  var val=JSON.parse(raw);if(canonical(val)!==raw)throw Error('AUDIT_NONCANONICAL');return val;
 }
 function put(scope,val){
  var raw=canonical(val);if(raw.length>MAX)throw Error('AUDIT_PARTITION_LIMIT');
  var ref={id:io.put(scope,raw),sha256:io.digest(raw)};
  if(canonical(read(ref))!==raw)throw Error('AUDIT_WRITE_READBACK_FAILED');return ref;
 }
 function partition(key){if(!hex(key))throw Error('AUDIT_KEY_INVALID');return namespace+'_'+key[0];}
 function load(key){
  check();var scope=partition(key),ptr=io.head(scope),v=ptr?read(ptr):{schema:1,scope,revision:0,rows:{}};
  if(v.schema!==1||v.scope!==scope||!Number.isSafeInteger(v.revision)||v.revision<0||!v.rows||Array.isArray(v.rows)||typeof v.rows!=='object')throw Error('AUDIT_PARTITION_INVALID');
  return {scope,ptr,v,ref:v.rows[key]||null};
 }
 function node(key,ref){
  var n=read(ref);if(n.schema!==1||n.namespace!==namespace||n.key!==key||!Number.isSafeInteger(n.seq)||n.seq<1||!['journal','event','evidence'].includes(n.kind)||!Object.prototype.hasOwnProperty.call(n,'value'))throw Error('AUDIT_NODE_INVALID');
  return n;
 }
 function get(key,kind){var x=load(key);if(!x.ref)return null;var n=node(key,x.ref);if(n.kind!==kind)throw Error('AUDIT_KIND_COLLISION');return cp(n.value);}
 function append(key,kind,value,once){
  check();var x=load(key),previous=x.ref?node(key,x.ref):null;
  if(previous&&previous.kind!==kind)throw Error('AUDIT_KIND_COLLISION');
  if(previous&&canonical(previous.value)===canonical(value))return x.ref;
  if(previous&&once)throw Error('AUDIT_IMMUTABLE_COLLISION');
  var ref=put(x.scope,{schema:1,namespace,key,kind,seq:previous?previous.seq+1:1,previous:x.ref,value:cp(value)});
  var next={schema:1,scope:x.scope,revision:x.v.revision+1,rows:Object.assign({},x.v.rows,{[key]:ref})};
  var ptr=put(x.scope,next);
  check();if(canonical(io.head(x.scope))!==canonical(x.ptr))throw Error('AUDIT_CAS_CHANGED');
  io.setHead(x.scope,ptr);
  if(canonical(io.head(x.scope))!==canonical(ptr))throw Error('AUDIT_POINTER_READBACK_FAILED');
  return ref;
 }
 function history(key,kind,limit){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('AUDIT_HISTORY_LIMIT');
  var x=load(key),ref=x.ref,out=[],seq=null,seen=new Set();
  while(ref&&out.length<limit){
   if(seen.has(ref.id))throw Error('AUDIT_HISTORY_CYCLE');seen.add(ref.id);
   var n=node(key,ref);if(n.kind!==kind||seq!==null&&n.seq!==seq||n.seq===1&&n.previous||n.seq>1&&!n.previous)throw Error('AUDIT_CHAIN_INVALID');
   out.push(cp(n.value));seq=n.seq-1;ref=n.previous;
  }
  return {values:out,more:!!ref};
 }
 function journalKey(jid){if(!hex(jid))throw Error('JOURNAL_ID_INVALID');return digest(['journal',jid]);}
 function getJournal(jid){return get(journalKey(jid),'journal');}
 function putJournal(jid,value){if(!value||value.jid!==jid||typeof value.status!=='string')throw Error('JOURNAL_VALUE_INVALID');return append(journalKey(jid),'journal',value,false);}
 function event(type,r){
  if(!['difference','index'].includes(type)||!r||!hex(r.sha256)||typeof r.key!=='string'||typeof r.version!=='string'||typeof r.path!=='string'||typeof r.projectId!=='string'||r.authority!=='SOURCE_ONLY'||!r.destinationReceipt)throw Error('EVENT_RECEIPT_INVALID');
  // Executor emits the same logical receipt on retry. Reject changed payload.
  var key=digest(['event',type,r.key,r.version,r.sha256,r.label,r.path,r.projectId]);
  return append(key,'event',{type,receipt:cp(r)},true);
 }
 function evidenceKey(source,rep,st,revision){
  if(!source||!['drive','github'].includes(source.provider)||!id(source.scope)||!id(source.id)||typeof source.version!=='string'||!source.version||!rep||!hex(rep.sha256)||typeof rep.label!=='string'||typeof rep.mime!=='string'||!Number.isSafeInteger(rep.bytes)||rep.bytes<0||!st||!st.registry||!st.policy||!Number.isSafeInteger(st.registry.revision)||!Number.isSafeInteger(st.policy.revision)||!Number.isSafeInteger(revision)||revision<1)throw Error('EVIDENCE_IDENTITY_INVALID');
  return digest(['evidence',source.provider,source.scope,source.id,source.version,rep.sha256,rep.label,rep.mime,rep.bytes,st.registry.revision,st.policy.revision,revision]);
 }
 function putEvidence(source,rep,st,revision,e,operator){
  if(!operator||operator.ownerAuthorized!==true||typeof operator.receipt!=='string'||!operator.receipt||!e||!e.screen||!e.project)throw Error('EVIDENCE_OWNER_ATTESTATION_REQUIRED');
  var common={key:source.provider+':'+source.scope+':'+source.id,version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,registryRevision:st.registry.revision};
  var screen=Object.assign({},common,{policyRevision:st.policy.revision,scope:e.screen.scope,passed:e.screen.passed===true,privateData:e.screen.privateData,credentials:e.screen.credentials,thirdPartyOriginal:e.screen.thirdPartyOriginal,derived:e.screen.derived});
  if(screen.scope!=='creative'||screen.passed!==true||['privateData','credentials','thirdPartyOriginal','derived'].some(k=>screen[k]!==false))throw Error('EVIDENCE_SCREEN_UNAPPROVED');
  var project=Object.assign({},common,{ownerVerified:true,folderBindings:cp(e.project.folderBindings||[]),kind:e.project.kind||'unknown'});
  if(!Array.isArray(project.folderBindings)||project.folderBindings.length>16||project.folderBindings.some(b=>!b||!id(b.folderId)||!st.registry.projects.some(p=>p.id===b.projectId)))throw Error('EVIDENCE_PROJECT_BINDING_INVALID');
  if(e.project.worldlineId)project.worldlineId=e.project.worldlineId;
  if(e.project.conflict===true)project.conflict=true;
  if(e.project.declaration&&e.project.declaration.authorVerified===true)project.declaration=cp(e.project.declaration);
  return append(evidenceKey(source,rep,st,revision),'evidence',{screen,project,operatorReceipt:operator.receipt,revision},true);
 }
 function getEvidence(source,rep,st,revision){return get(evidenceKey(source,rep,st,revision),'evidence');}
 return {getJournal,putJournal,journalHistory:(jid,limit)=>history(journalKey(jid),'journal',limit),event,putEvidence,getEvidence};
}
return {rawReader,build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5PublicationStorage;

/* Actual GAS service adapter, used only under an existing verified outer lock.
 * Evidence writes are a separate owner-authorized action; no blanket approval.
 * These audit events are private receipts, NOT the public reading index.
 */
function novelV5PublicationServices_(folder,writer,held,privateIO){
 if(ScriptApp.getScriptId()!==writer||typeof held!=='function'||!held())throw Error('publication writer not held');
 function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,name,mimeType,version,parents,modifiedTime,size,sha256Checksum,trashed,ownedByMe,shared,driveId,shortcutDetails,capabilities(canDownload),appProperties',supportsAllDrives:true}));}
 function permissions(id){return novelV5Call_('drive',()=>Drive.Permissions.list(id,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));}
 function digestBytes(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 var readPrivate=NovelV5PublicationStorage.rawReader({held,meta,permissions,digestBytes,raw:id=>novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes())},folder,writer);
 var audit=NovelV5PublicationStorage.build(NovelV5Store,privateIO,held,'publication_audit');
 return {meta,readPrivate,digestBytes,digestText:privateIO.digest,audit};
}
