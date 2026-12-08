/* Incremental private destination audit. Immutable originals and derivatives
 * are checked against receipt bytes, owner, identity and version. No repair,
 * no deletion, no change to source/current status, no external publishing.
 */
var NovelV5DestinationAudit=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),pid=x=>typeof x==='string'&&/^p[0-9]{5,}$/.test(x),DAY=86400000;
function config(c,w){
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PRIVATE_DESTINATION_AUDIT_ONLY'||c.writerId!==w||!id(w)||!id(c.controlFolderId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.projectIds)||new Set(c.projectIds).size!==c.projectIds.length||c.projectIds.some(x=>!pid(x))||typeof c.allArchivedProjects!=='boolean'||!c.allArchivedProjects&&!c.projectIds.length||!Number.isSafeInteger(c.intervalMs)||c.intervalMs<3600000||c.intervalMs>30*DAY)throw Error('DESTINATION_AUDIT_SCOPE');
 return c;
}
function target(r,kind){
 if(!r||r.readbackVerified!==true)return null;
 var derived=kind==='derived';
 if(derived?r.authority!=='DERIVED_ONLY'||!['index','edition'].includes(r.type):r.authority!=='SOURCE_ONLY'||!r.identity)return null;
 var key=derived?r.key:r.identity,version=derived?r.version:r.destinationVersion,mime=derived?'text/html':r.mime;
 if(!hash(key)||!hash(r.sha256)||!id(r.objectId)||!id(r.folderId)||!pid(r.projectId)||typeof version!=='string'||!/^[0-9]+$/.test(version)||typeof mime!=='string'||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024)throw Error('DESTINATION_AUDIT_RECEIPT_INVALID');
 return {kind,key,version,mime,objectId:r.objectId,folderId:r.folderId,projectId:r.projectId,sha256:r.sha256,bytes:r.bytes};
}
function build(S,stores,env){
 function digest(x){var k=env.digestText(S.canonical(x));if(!hash(k))throw Error('DESTINATION_AUDIT_DIGEST');return k;}
 function reportKey(t){return digest(['destination-audit-v1',t.kind,t.key,t.objectId,t.version,t.sha256]);}
 function result(t){var k=reportKey(t),h=stores.audit.loadKeys([k]);return h&&h.state.rows[k]||null;}
 function record(t,status,at,guard){
  guard();var k=reportKey(t),row={target:t,status,checkedAt:at,authority:'AUDIT_ONLY'},h=stores.audit.loadHeader();
  if(!h)stores.audit.transaction(null,()=>({schema:1,scope:'destination_audit',revision:0,rows:{[k]:row},receipts:{}}));
  else stores.audit.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=row;s.revision++;return s;});
  if(S.canonical(result(t))!==S.canonical(row))throw Error('DESTINATION_AUDIT_REPORT_READBACK');
 }
 function step(c){
  config(c,env.writerId);if(!env.held())throw Error('DESTINATION_AUDIT_LOCK');
  var seal=S.canonical(c),now=env.now(),ptr=env.cursorGet(),kinds=['archive','derived'],n=stores.archive.shardCount;
  if(n!==stores.derived.shardCount||!Number.isSafeInteger(n)||n<1)throw Error('DESTINATION_AUDIT_SHARD_COUNT');
  function guard(){if(!env.held()||S.canonical(env.current())!==seal)throw Error('DESTINATION_AUDIT_AUTHORITY_CHANGED');}
  function advance(next){guard();env.cursorSet(next);if(S.canonical(env.cursorGet())!==S.canonical(next))throw Error('DESTINATION_AUDIT_CURSOR_READBACK');}
  var index=ptr&&ptr.revision===c.revision?ptr.index:0,after=ptr&&ptr.revision===c.revision?ptr.after:null;
  if(!Number.isSafeInteger(index)||index<0||index>=2*n||after!==null&&typeof after!=='string')throw Error('DESTINATION_AUDIT_CURSOR');
  var kind=kinds[Math.floor(index/n)],st=stores[kind],pick=st.scan((h,read)=>{
   if(!h)return null;
   var rows=read(index%n).rows,keys=Object.keys(rows).sort().filter(k=>!after||k>after);
   // Bound receipt lookups as well as provider reads.
   var slice=keys.slice(0,12);
   for(var k of slice){var t=target(rows[k],kind);if(!t||!c.allArchivedProjects&&!c.projectIds.includes(t.projectId))continue;var prev=result(t);
    if(!prev||!Number.isFinite(prev.checkedAt)||prev.checkedAt>now||now-prev.checkedAt>=c.intervalMs)return {key:k,t,revision:h.revision};
   }
   return {skip:slice.length===12?slice[11]:null};
  });
  if(!pick||!pick.t){advance({revision:c.revision,index:pick&&pick.skip?index:(index+1)%(2*n),after:pick&&pick.skip||null});return {status:'DESTINATION_AUDIT_CURSOR_ADVANCED',overall:'PARTIAL'};}
  var t=pick.t;guard();
  var verdict;
  try{env.verifyFolder(t);
   var o=env.read(t);
   if(!o||o.objectId!==t.objectId||o.parentId!==t.folderId||o.key!==t.key||o.mime!==t.mime||o.ownerOnly!==true||o.identityVerified!==true||o.version!==t.version||!o.bytes||o.bytes.length!==t.bytes||env.digestBytes(o.bytes)!==t.sha256)verdict='DESTINATION_CHANGED_REVIEW';
   else{var p=env.provenance(t);verdict=p&&p.status==='VERIFIED_REPLICA_NO_ECHO'&&p.receipt&&p.receipt.destination.id===t.objectId&&p.receipt.destination.sha256===t.sha256&&(kind==='derived'?p.receipt.kind==='DERIVED_OUTPUT':['DRIVE_INTERNAL_REPLICA','GITHUB_REPLICA'].includes(p.receipt.kind))?'DESTINATION_BYTES_VERIFIED':'DESTINATION_PROVENANCE_REVIEW';}
  }catch(e){if(e&&e.v5Deferred)throw e;verdict=env.classifyError(e);if(!['DESTINATION_MISSING_REVIEW','DESTINATION_CHANGED_REVIEW','DESTINATION_ACCESS_REVIEW'].includes(verdict))throw e;}
  guard();var h=st.loadHeader();if(!h||h.state.revision!==pick.revision)throw Error('DESTINATION_AUDIT_MANIFEST_CHANGED');
  record(t,verdict,now,guard);advance({revision:c.revision,index,after:pick.key});
  return {status:verdict,kind,overall:'PARTIAL'};
 }
 return {step,result};
}
return {config,target,build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5DestinationAudit;
