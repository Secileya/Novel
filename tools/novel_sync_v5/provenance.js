/* Private cross-direction receipt registry. No raw content, external calls,
 * grant creation, or destination writes. Trusted runtime adapters only.
 * Exact destination identity/version/hash, not name or appProperties.
 * Historical records remain in immutable checkpoint chain.
 */
var NovelV5Provenance=(function(){
'use strict';
var SCOPE='cross_direction_receipts',REPO='Secileya/Novel',hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function endpoint(x){
 if(!x||x.readbackVerified!==true||!hex(x.sha256)||!Number.isSafeInteger(x.bytes)||x.bytes<0)throw Error('PROVENANCE_READBACK_REQUIRED');
 var common={provider:x.provider,sha256:x.sha256,bytes:x.bytes,readbackVerified:true};
 if(x.provider==='drive'){
  if(x.scope!=='user'||!id(x.id)||typeof x.version!=='string'||!/^[0-9]{1,40}$/.test(x.version)||!id(x.parentId)||typeof x.mime!=='string'||x.ownerOnly!==true)throw Error('PROVENANCE_DRIVE_IDENTITY_REQUIRED');
  return Object.assign(common,{scope:'user',id:x.id,version:x.version,parentId:x.parentId,mime:x.mime,ownerOnly:true});
 }
 if(x.provider==='github'){
  if(x.repository!==REPO||x.branch!=='main'||typeof x.path!=='string'||!x.path||x.path.length>4096||x.path.includes('\u0000')||x.path.split('/').some(p=>!p||p==='.'||p==='..')||!blob(x.commit)||!blob(x.blob)||!['100644','100755'].includes(x.mode))throw Error('PROVENANCE_GIT_IDENTITY_REQUIRED');
  return Object.assign(common,{repository:REPO,branch:'main',path:x.path,commit:x.commit,blob:x.blob,mode:x.mode});
 }
 throw Error('PROVENANCE_PROVIDER_UNSUPPORTED');
}
function targetKey(S,digest,e){
 var v=e.provider==='drive'?['drive','user',e.id]:['github',REPO,'main',e.path],k=digest(S.canonical(v));if(!hex(k))throw Error('PROVENANCE_KEY_INVALID');return k;
}
function version(e){return e.provider==='drive'?e.version:e.blob+':'+e.mode;}
function build(S,store,digest,held){
 function guard(){if(!held())throw Error('PROVENANCE_LOCK_REQUIRED');}
 function record(w){
  guard();if(!w||w.authority!=='SOURCE_ONLY'||typeof w.transferReceipt!=='string'||!w.transferReceipt||w.transferReceipt.length>240)throw Error('PROVENANCE_TRANSFER_WITNESS_REQUIRED');
  var from=endpoint(w.source),to=endpoint(w.destination);
  var internal=from.provider==='drive'&&to.provider==='drive'&&w.internalArchive===true&&from.id!==to.id;
  if(from.provider===to.provider&&!internal||from.sha256!==to.sha256||from.bytes!==to.bytes)throw Error('PROVENANCE_REPLICA_MISMATCH');
  var k=targetKey(S,digest,to),h=store.loadHeader(),x=h&&store.loadKeys([k]);
  if(x&&x.state.revision!==h.state.revision)throw Error('PROVENANCE_CAS_CHANGED');
  var prev=x&&x.state.rows[k];
  // Same destination version from differing origin is ambiguous, never silently
  // replace its lineage. A changed destination version gets its own observation.
  var receipt={kind:internal?'DRIVE_INTERNAL_REPLICA':from.provider==='drive'?'DRIVE_REPLICA':'GITHUB_REPLICA',source:from,destination:to,authority:'SOURCE_ONLY',transferReceipt:w.transferReceipt};
  receipt.receiptId=digest(S.canonical(receipt));
  if(!hex(receipt.receiptId))throw Error('PROVENANCE_RECEIPT_ID_INVALID');
  if(prev){
   if(prev.kind==='DERIVED_OUTPUT')throw Error('PROVENANCE_DERIVED_ID_COLLISION');
   if(version(prev.destination)===version(to)){
    if(prev.receiptId===receipt.receiptId)return prev;
    // Git head may move without changing destination blob. A readback at a
    // different commit is equivalent only if all other lineage fields match.
    function lineage(r){var p=JSON.parse(JSON.stringify(r));delete p.receiptId;if(p.source.provider==='github')delete p.source.commit;if(p.destination.provider==='github')delete p.destination.commit;return p;}
    if(S.canonical(lineage(prev))===S.canonical(lineage(receipt)))return prev;
    throw Error('PROVENANCE_SAME_VERSION_CONFLICT');
   }
  }
  var lane=to.provider==='github'?'gitRevision':'driveRevision';
  if(!h)store.transaction(null,()=>({schema:1,scope:SCOPE,revision:0,gitRevision:to.provider==='github'?1:0,driveRevision:to.provider==='drive'?1:0,rows:{[k]:receipt},receipts:{}}));
  else store.transactionKeys(h.state.revision,[k],s=>{if(!Number.isSafeInteger(s.gitRevision)||!Number.isSafeInteger(s.driveRevision))throw Error('PROVENANCE_REVISION_INVALID');s.rows[k]=receipt;s.revision++;s[lane]++;return s;});
  return receipt;
 }
 function recordDerived(w){
  guard();if(!w||w.authority!=='DERIVED_ONLY'||!/^p[0-9]{5,}$/.test(w.projectId)||!['edition','index'].includes(w.type)||!hex(w.sourceId)||!hex(w.key))throw Error('PROVENANCE_DERIVED_WITNESS_REQUIRED');
  var to=endpoint(w.destination);if(to.provider!=='drive'||to.mime!=='text/html')throw Error('PROVENANCE_DERIVED_DESTINATION');
  var k=targetKey(S,digest,to),h=store.loadHeader(),x=h&&store.loadKeys([k]);
  if(x&&x.state.revision!==h.state.revision)throw Error('PROVENANCE_CAS_CHANGED');
  var receipt={kind:'DERIVED_OUTPUT',projectId:w.projectId,type:w.type,sourceId:w.sourceId,authority:'DERIVED_ONLY',destination:to,transferReceipt:w.key};
  receipt.receiptId=digest(S.canonical(receipt));if(!hex(receipt.receiptId))throw Error('PROVENANCE_RECEIPT_ID_INVALID');
  var prev=x&&x.state.rows[k];if(prev){if(prev.receiptId===receipt.receiptId)return prev;throw Error('PROVENANCE_DERIVED_ID_COLLISION');}
  if(!h)store.transaction(null,()=>({schema:1,scope:SCOPE,revision:0,gitRevision:0,driveRevision:1,rows:{[k]:receipt},receipts:{}}));
  else store.transactionKeys(h.state.revision,[k],s=>{if(!Number.isSafeInteger(s.driveRevision))throw Error('PROVENANCE_REVISION_INVALID');s.rows[k]=receipt;s.revision++;s.driveRevision++;return s;});
  return receipt;
 }
 function readFor(e){guard();var k=targetKey(S,digest,e),x=store.loadKeys([k]);return x&&x.state.rows[k]||null;}
 function revision(){guard();var x=store.loadHeader();return x?'receipts-'+x.state.revision:'receipts-empty';}
 function gitView(){
  guard();var h=store.loadHeader();if(h&&(!Number.isSafeInteger(h.state.gitRevision)||h.state.gitRevision<0))throw Error('PROVENANCE_REVISION_INVALID');var rev='git-receipts-'+(h?h.state.gitRevision:0),rows=null;
  return {revision:rev,lookup:path=>{
   guard();if(!h||h.state.gitRevision===0)return null;
   if(!rows){var x=store.load();if(!x||x.state.gitRevision!==h.state.gitRevision)throw Error('PROVENANCE_VIEW_CHANGED');rows=x.state.rows;}
   var r=rows[targetKey(S,digest,{provider:'github',path})];if(!r||r.kind!=='DRIVE_REPLICA'||r.destination.path!==path)return null;
   var d=r.destination;return {repository:d.repository,branch:d.branch,path:d.path,blob:d.blob,mode:d.mode,sha256:d.sha256,verified:true,readbackVerified:true,kind:r.kind,receiptId:r.receiptId};
  }};
 }
 function drive(m){
  guard();if(!m||!id(m.id))return {status:'NO_RECEIPT'};
  var r=readFor({provider:'drive',id:m.id});if(!r)return {status:'NO_RECEIPT'};
  var d=r.destination,ver=typeof m.version==='number'&&Number.isSafeInteger(m.version)||typeof m.version==='string'?String(m.version):null;
  var exact=['GITHUB_REPLICA','DRIVE_INTERNAL_REPLICA','DERIVED_OUTPUT'].includes(r.kind)&&d.id===m.id&&d.version===ver&&d.sha256===m.sha256Checksum&&['number','string'].includes(typeof m.size)&&String(m.size).length>0&&Number(m.size)===d.bytes&&m.mimeType===d.mime&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===d.parentId;
  return {status:exact?'VERIFIED_REPLICA_NO_ECHO':r.kind==='DERIVED_OUTPUT'?'KNOWN_DERIVED_REVIEW':'KNOWN_OUTPUT_REVIEW',receiptId:r.receiptId,receipt:r};
 }
 return {record,recordDerived,readFor,revision,gitView,drive};
}
return {build,SCOPE};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Provenance;
