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
function eligible(s,r,now){
 if(unavailable(r)||r.epoch!==s.epoch||!r.version||r.mime==='application/vnd.google-apps.folder')return false;
 var w=work(s,r);if(!w)return true;
 return w.status==='RETRY'&&w.retryAt<=now||w.status==='LEASED'&&w.expires<=now;
}
function candidates(s,now,limit,after){
 if(!s||!Number.isFinite(now)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('invalid work scan');
 var ids=Object.keys(s.rows).sort(),out=[];
 for(var i=0;i<ids.length&&out.length<limit;i++){var id=ids[i];if(after&&id<=after)continue;var r=s.rows[id];if(eligible(s,r,now))out.push(id);}
 return out;
}
function claim(s,expected,id,worker,nonce,now,ttl){
 if(s.revision!==expected||!idOk(worker)||!idOk(nonce)||!Number.isFinite(now)||!Number.isSafeInteger(ttl)||ttl<1000||ttl>600000)throw Error('invalid claim');
 var r=current(s,id);if(!r||!eligible(s,r,now))throw Error('work not eligible');
 var n=cp(s),old=work(s,r),w={identity:identity(s,r),status:'LEASED',worker,nonce,expires:now+ttl,attempt:old?old.attempt+1:1};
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
 if(result.status==='REPRESENTATION_VERIFIED'){
  var p=result.proof;
  if(!p||p.sourceId!==id||p.version!==x.r.version||!hash(p.sourceSha256)||p.sourceSha256!==p.destinationSha256||p.readbackVerified!==true||p.privateSourceVerified!==true||!idOk(p.representation)||typeof p.receiptId!=='string'||!p.receiptId||typeof p.destination!=='string'||!p.destination||typeof p.projectId!=='string'||!p.projectId)throw Error('invalid transfer receipt');
  // Receipts remain in the same source-ID shard as the work row, using the row
  // as the durable pointer. Historical receipts never get overwritten.
  var key=id+':'+x.r.version+':'+p.representation,old=n.rows[id].workReceipts||{};
  if(old[key]&&JSON.stringify(old[key])!==JSON.stringify(p))throw Error('immutable receipt collision');
  n.rows[id].workReceipts=Object.assign({},old,{[key]:cp(p)});
  w.status='REPRESENTATION_VERIFIED';w.receiptKey=key;
 }else if(result.status==='PRIVATE_PENDING'){
  if(typeof result.reason!=='string'||!result.reason||!result.privateReceipt)throw Error('private preservation evidence required');
  w.status='PRIVATE_PENDING';w.reason=result.reason;w.privateReceipt=result.privateReceipt;
 }else if(result.status==='RETRY'){
  if(!Number.isFinite(result.retryAt)||result.retryAt<=now)throw Error('invalid retry deadline');
  w.status='RETRY';w.retryAt=result.retryAt;w.reason=String(result.reason||'retry');
 }else if(result.status==='EXCLUDED'){
  if(!['CONTROL_INTERNAL','DERIVED_READING_COPY','NON_CREATIVE_CONFIRMED'].includes(result.reason)||!result.evidenceId)throw Error('exclusion evidence required');
  w.status='EXCLUDED';w.reason=result.reason;w.evidenceId=result.evidenceId;
 }else throw Error('unknown work result');
 n.rows[id].work=w;n.revision++;return n;
}
function tick(store,worker,nonce,now,ttl,process,limit){
 // Full audit scans should not be used per job. Caller supplies a bounded
 // selected shard view; this helper consumes one selected source ID.
 var loaded=store.loadHeader();if(!loaded)return {status:'NO_INVENTORY'};
 var s=loaded.state;if(s.phase!=='LIVE'||!s.complete)return {status:'INVENTORY_PENDING'};
 if(!idOk(limit))throw Error('source ID required');
 var id=limit,claimResult;
 try{claimResult=store.transactionKeys(s.revision,[id],x=>claim(x,s.revision,id,worker,nonce,now,ttl));}catch(e){return {status:'NOT_CLAIMED',reason:String(e.message||e)};}
 var row=claimResult.state.rows[id],result;
 try{result=process({scope:s.scope,id,version:row.version,metadata:cp(row),leaseNonce:nonce});}
 catch(e){return {status:'LEASED_RECOVERY_REQUIRED'};}
 // A provider may have committed even if the worker lost its response.
 // Never settle a stale lease. The executor's immutable destination readback
 // makes a later recovery safe.
 var at=result&&result.finishedAt;
 if(!Number.isFinite(at)||at<now)return {status:'LEASED_RECOVERY_REQUIRED'};
 try{var latest=store.loadHeader();store.transactionKeys(latest.state.revision,[id],x=>settle(x,latest.state.revision,id,nonce,at,result));return {status:result.status,id};}
 catch(e){return {status:'SETTLEMENT_RECHECK_REQUIRED'};}
}
return {identity,eligible,candidates,claim,settle,tick};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Work;
