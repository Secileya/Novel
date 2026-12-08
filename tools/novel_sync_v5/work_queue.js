/* Inventory-backed durable work queue. No independent enqueue cursor: inventory
 * row IS the pending work record. Version-scoped leases and receipts survive
 * process failure; a worker must recheck live source before any external write.
 * This is the Drive discovery lane, not proof of Git reverse/full coverage.
 */
var NovelV5Work=(function(){
'use strict';
var cp=x=>JSON.parse(JSON.stringify(x)),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
var unavailable=r=>!r||['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(r.status);
function identity(s,r){return JSON.stringify([s.scope,r.id,r.version,r.name,r.mime,r.driveId,r.parents.slice().sort(),r.shortcut]);}
function current(s,id){var r=s.rows[id];if(unavailable(r)||r.epoch!==s.epoch||!r.version)return null;return r;}
function work(s,r){var w=r.work;return w&&w.identity===identity(s,r)?w:null;}
function publicationLane(o){return o&&o.lane==='publication';}
function publicationRevision(o){if(!publicationLane(o)||typeof o.policyRevision!=='string'||!o.policyRevision||o.policyRevision.length>240)throw Error('publication revision required');return o.policyRevision;}
function privateProof(r,w){var p=w&&w.privateKey&&r.privateReceipts&&r.privateReceipts[w.privateKey];return p&&p.sourceId===r.id&&p.version===r.version&&p.objectId===w.privateReceipt&&p.key===w.privateKey&&p.readbackVerified===true?p:null;}
function eligible(s,r,now,options){
 if(unavailable(r)||r.epoch!==s.epoch||!r.version||r.mime==='application/vnd.google-apps.folder')return false;
 var w=work(s,r);
 if(publicationLane(options)){
  var rev=publicationRevision(options);
  if(!w||!privateProof(r,w))return false;
  if(w.status==='LEASED')return w.lane==='publication'&&w.expires<=now;
  return w.status==='PRIVATE_PENDING'&&(w.publicationRevision!==rev||!Number.isFinite(w.publicationRecheckAt)||w.publicationRecheckAt<=now);
 }
 if(!w)return true;
 if(w.lane==='publication')return false;
 if(w.status==='METADATA_PENDING'&&options&&Number.isSafeInteger(options.policyRevision))return w.policyRevision!==options.policyRevision||Number.isFinite(w.recheckAt)&&w.recheckAt<=now;
 return w.status==='RETRY'&&w.retryAt<=now||w.status==='LEASED'&&w.expires<=now;
}
function candidates(s,now,limit,after,options){
 if(!s||!Number.isFinite(now)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('invalid work scan');
 var ids=Object.keys(s.rows).sort(),out=[];
 for(var i=0;i<ids.length&&out.length<limit;i++){var id=ids[i];if(after&&id<=after)continue;var r=s.rows[id];if(eligible(s,r,now,options))out.push(id);}
 return out;
}
function claim(s,expected,id,worker,nonce,now,ttl,options){
 if(s.phase!=='LIVE'||!s.complete)throw Error('inventory not caught up');
 if(s.revision!==expected||!idOk(worker)||!idOk(nonce)||!Number.isFinite(now)||!Number.isSafeInteger(ttl)||ttl<1000||ttl>600000)throw Error('invalid claim');
 var r=current(s,id);if(!r||!eligible(s,r,now,options))throw Error('work not eligible');
 var n=cp(s),old=work(s,r),w={identity:identity(s,r),status:'LEASED',worker,nonce,expires:now+ttl,attempt:old?old.attempt+1:1};
 if(publicationLane(options)){w.lane='publication';w.privateKey=old.privateKey;w.privateReceipt=old.privateReceipt;w.publicationRevision=publicationRevision(options);}
 n.rows[id].work=w;n.revision++;return n;
}
function lease(s,id,nonce,now){
 var r=current(s,id),w=r&&work(s,r);
 if(!w||w.status!=='LEASED'||w.nonce!==nonce||w.expires<=now)throw Error('stale work lease');
 return {r,w};
}
function settle(s,expected,id,nonce,now,result){
 if(s.revision!==expected||!result)throw Error('work CAS mismatch');
 var x=lease(s,id,nonce,now),n=cp(s),w=Object.assign({},x.w);
 delete w.worker;delete w.nonce;delete w.expires;
 var publishing=x.w.lane==='publication';
 if(publishing&&!['REPRESENTATION_VERIFIED','PUBLICATION_PENDING'].includes(result.status))throw Error('publication result lane mismatch');
 if(!publishing&&result.status==='PUBLICATION_PENDING')throw Error('private lane cannot settle publication');
 if(result.status==='REPRESENTATION_VERIFIED'){
  var p=result.proof;
  if(!p||p.sourceId!==id||p.version!==x.r.version||!hash(p.sourceSha256)||p.sourceSha256!==p.destinationSha256||p.readbackVerified!==true||p.privateSourceVerified!==true||!idOk(p.representation)||typeof p.receiptId!=='string'||!p.receiptId||typeof p.destination!=='string'||!p.destination||typeof p.projectId!=='string'||!p.projectId)throw Error('invalid transfer receipt');
  if(publishing){var saved=privateProof(x.r,x.w);if(!saved||p.sourceSha256!==saved.sha256||p.representation!==saved.representation||p.privateReceipt!==saved.objectId)throw Error('publication receipt does not match private raw');delete w.lane;delete w.publicationRevision;}
  // Receipts remain in the same source-ID shard as the work row, using the row
  // as the durable pointer. Historical receipts never get overwritten.
  var key=id+':'+x.r.version+':'+p.representation,old=n.rows[id].workReceipts||{};
  if(old[key]&&JSON.stringify(old[key])!==JSON.stringify(p))throw Error('immutable receipt collision');
  n.rows[id].workReceipts=Object.assign({},old,{[key]:cp(p)});
  w.receiptKey=key;
  // Native items require a verified bundle inventory, not just a text export.
  // Until a bundle verifier exists, never mark a native source as fully handled.
  if(String(x.r.mime||'').startsWith('application/vnd.google-apps.')){
   w.status='NATIVE_BUNDLE_PENDING';w.reason='additional representations and attachments require verification';
  }else if(x.r.mime==='text/plain'||x.r.mime==='image/png'||x.r.mime==='image/jpeg'||x.r.mime==='image/webp'||x.r.mime==='image/gif'||x.r.mime==='application/pdf'||x.r.mime==='text/markdown'){
   if(p.representation!=='raw')throw Error('raw source receipt required');
   w.status='REPRESENTATION_VERIFIED';
  }else{w.status='REPRESENTATION_SCOPE_PENDING';w.reason='source type requires representation policy';}
 }else if(result.status==='PUBLICATION_PENDING'){
  if(!privateProof(x.r,x.w)||typeof result.reason!=='string'||!result.reason||result.publicationRevision!==x.w.publicationRevision||!Number.isFinite(result.recheckAt)||result.recheckAt<=now)throw Error('invalid publication hold');
  w.status='PRIVATE_PENDING';w.reason=result.reason;w.publicationRecheckAt=result.recheckAt;delete w.lane;
 }else if(result.status==='PRIVATE_PENDING'){
  if(typeof result.reason!=='string'||!result.reason||!result.privateReceipt)throw Error('private preservation evidence required');
  w.status='PRIVATE_PENDING';w.reason=result.reason;w.privateReceipt=result.privateReceipt;
  if(result.privateProof){var pp=result.privateProof;
   if(pp.sourceId!==id||pp.version!==x.r.version||pp.objectId!==result.privateReceipt||!hash(pp.sha256)||!hash(pp.key)||pp.readbackVerified!==true||!Number.isSafeInteger(pp.bytes)||pp.bytes<0)throw Error('invalid private proof');
   var prior=n.rows[id].privateReceipts||{},key=pp.key;
   if(prior[key]&&JSON.stringify(prior[key])!==JSON.stringify(pp)){
    // Live-current status may change on rerun; immutable bytes and identity may not.
    var old=prior[key];if(['sourceId','version','sha256','bytes','mime','representation','objectId'].some(k=>old[k]!==pp[k]))throw Error('private receipt collision');
   }
   n.rows[id].privateReceipts=Object.assign({},prior,{[key]:cp(pp)});w.privateKey=key;
  }
 }else if(result.status==='METADATA_PENDING'){
  if(typeof result.reason!=='string'||!result.reason||!Number.isSafeInteger(result.policyRevision)||result.policyRevision<1)throw Error('metadata hold reason required');
  w.status='METADATA_PENDING';w.reason=result.reason;w.policyRevision=result.policyRevision;
  if(result.recheckAt!==undefined){if(!Number.isFinite(result.recheckAt)||result.recheckAt<=now)throw Error('invalid metadata recheck deadline');w.recheckAt=result.recheckAt;}
 }else if(result.status==='RETRY'){
  if(!Number.isFinite(result.retryAt)||result.retryAt<=now)throw Error('invalid retry deadline');
  w.status='RETRY';w.retryAt=result.retryAt;w.reason=String(result.reason||'retry');
 }else if(result.status==='EXCLUDED'){
  if(!['CONTROL_INTERNAL','DERIVED_READING_COPY','NON_CREATIVE_CONFIRMED'].includes(result.reason)||!result.evidenceId)throw Error('exclusion evidence required');
  w.status='EXCLUDED';w.reason=result.reason;w.evidenceId=result.evidenceId;
 }else throw Error('unknown work result');
 n.rows[id].work=w;n.revision++;return n;
}
function tick(store,worker,nonce,now,ttl,process,limit,clock,selection){
 // Full audit scans should not be used per job. Caller supplies a bounded
 // selected shard view; this helper consumes one selected source ID.
 var loaded=store.loadHeader();if(!loaded)return {status:'NO_INVENTORY'};
 var s=loaded.state;if(s.phase!=='LIVE'||!s.complete)return {status:'INVENTORY_PENDING'};
 if(!idOk(limit))throw Error('source ID required');
 var id=limit,claimResult;
 if(selection&&selection.revision!==s.revision)return {status:'WORK_CURSOR_RECHECK'};
 try{claimResult=store.transactionKeys(s.revision,[id],x=>{var n=claim(x,s.revision,id,worker,nonce,now,ttl,selection&&selection.options);if(selection&&selection.cursor)n[publicationLane(selection.options)?'publicationCursor':'workCursor']=selection.cursor;return n;});}catch(e){if(e&&e.v5Deferred)throw e;return {status:'NOT_CLAIMED',reason:String(e.message||e)};}
 var row=claimResult.state.rows[id],result;
 try{result=process({scope:s.scope,id,version:row.version,metadata:cp(row),leaseNonce:nonce});}
 catch(e){if(e&&e.v5Deferred)throw e;return {status:'LEASED_RECOVERY_REQUIRED'};}
 // A provider may have committed even if the worker lost its response.
 // Never settle a stale lease. The executor's immutable destination readback
 // makes a later recovery safe.
 var at=typeof clock==='function'?clock():result&&result.finishedAt;
 if(!Number.isFinite(at)||at<now)return {status:'LEASED_RECOVERY_REQUIRED'};
 try{var latest=store.loadHeader();var done=store.transactionKeys(latest.state.revision,[id],x=>settle(x,latest.state.revision,id,nonce,at,result));return {status:done.state.rows[id].work.status,id};}
 catch(e){if(e&&e.v5Deferred)throw e;return {status:'SETTLEMENT_RECHECK_REQUIRED'};}
}
/* Scan a pinned manifest, advancing the durable cursor only when a lease is
 * actually claimed. Empty shards are read once per pass, not written.
 * A full idle pass can be cached by revision and earliest eligibility time.
 */
function selected(store,worker,nonce,clock,ttl,process,id,options){
 if(!idOk(id)||typeof clock!=='function')throw Error('selected source required');
 var h=store.loadHeader();if(!h)return {status:'NO_INVENTORY'};
 if(h.state.phase!=='LIVE'||!h.state.complete)return {status:'INVENTORY_PENDING'};
 var x=store.loadKeys([id]);if(!x||x.state.revision!==h.state.revision)return {status:'WORK_CURSOR_RECHECK'};
 var row=x.state.rows[id];if(!row)return {status:'SELECTED_SOURCE_NOT_FOUND'};
 var at=clock();if(!eligible(x.state,row,at,options))return {status:'SELECTED_SOURCE_HELD'};
 return tick(store,worker,nonce,at,ttl,process,id,clock,{revision:h.state.revision,options});
}
function next(store,worker,nonce,clock,ttl,process,idle,options){
 if(typeof clock!=='function'||typeof store.scan!=='function')throw Error('pinned store/clock required');
 if(publicationLane(options))publicationRevision(options);
 var at=clock(),pick=store.scan((st,read)=>{
  if(!st)return {status:'NO_INVENTORY'};
  if(st.phase!=='LIVE'||!st.complete)return {status:'INVENTORY_PENDING'};
  if(idle&&idle.revision===st.revision&&idle.policyRevision===(options?options.policyRevision:undefined)&&Number.isFinite(idle.until)&&at<idle.until&&idle.until-at<=300000)return Object.assign({status:'IDLE_CACHED',revision:st.revision,until:idle.until},options?{policyRevision:options.policyRevision}:{});
  var c=st[publicationLane(options)?'publicationCursor':'workCursor']||{shard:0,after:null},earliest=Infinity,first=null;
  if(!Number.isSafeInteger(c.shard)||c.shard<0||c.shard>=store.shardCount)throw Error('invalid work cursor');
  for(var i=0;i<store.shardCount;i++){
   var idx=(c.shard+i)%store.shardCount,p=read(idx);if(i===0)first=p;
   var ids=candidates(p,at,1,i===0?c.after:null,options);
   if(ids.length)return {id:ids[0],revision:st.revision,cursor:{shard:idx,after:ids[0]}};
   Object.keys(p.rows).forEach(id=>{var r=p.rows[id],v=work(p,r);if(!unavailable(r)&&r.epoch===p.epoch&&v){var when=publicationLane(options)?(privateProof(r,v)?v.status==='LEASED'&&v.lane==='publication'?v.expires:v.status==='PRIVATE_PENDING'?v.publicationRecheckAt:Infinity:Infinity):v.lane==='publication'?Infinity:v.status==='RETRY'?v.retryAt:v.status==='LEASED'?v.expires:v.status==='METADATA_PENDING'&&options&&Number.isFinite(v.recheckAt)?v.recheckAt:Infinity;if(when>at)earliest=Math.min(earliest,when);}});
  }
  // Wrap the starting shard so a changed/new item before the last ID is found.
  if(c.after){var ids=candidates(first,at,1,null,options);if(ids.length)return {id:ids[0],revision:st.revision,cursor:{shard:c.shard,after:ids[0]}};}
  return Object.assign({status:'IDLE',revision:st.revision,until:Math.min(earliest,at+300000)},options?{policyRevision:options.policyRevision}:{});
 });
 if(!pick.id)return pick;
 pick.options=options;
 return tick(store,worker,nonce,clock(),ttl,process,pick.id,clock,pick);
}
function reconsider(s,expected,id,reason){
 if(s.revision!==expected||!['POLICY_CHANGED','REPRESENTATION_READY','OPERATOR_REVIEW'].includes(reason))throw Error('reconsideration invalid');
 var r=current(s,id),w=r&&work(s,r);
 if(!w||!['PRIVATE_PENDING','METADATA_PENDING','NATIVE_BUNDLE_PENDING','REPRESENTATION_SCOPE_PENDING','EXCLUDED'].includes(w.status))throw Error('not a held work item');
 var n=cp(s);delete n.rows[id].work;n.revision++;return n;
}
return {identity,eligible,candidates,claim,settle,tick,next,selected,reconsider};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Work;
