/* V5 private ledger transitions. No remote I/O, no secrets, no publication.
 * Store shards privately with CAS, each scope has independent inventory/change cursor.
 * Adapter must acquire real startPageToken before listing; only final replay may mark coverage.
 */
var NovelV5Ledger=(function(){
'use strict';
var cp=x=>JSON.parse(JSON.stringify(x));
var token=x=>typeof x==='string'&&x.length>0&&x.length<=4096;
var goodId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
var sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function init(scope,startToken,epoch){
 if(!goodId(scope)||!token(startToken)||!goodId(epoch))throw Error('invalid inventory scope');
 return {schema:1,scope,epoch,revision:0,phase:'LIST',startToken,listCursor:null,changeCursor:startToken,rows:{},receipts:{},complete:false,lastPage:null};
}
function guard(s,expected,phase){
 if(!s||s.schema!==1||s.revision!==expected||s.phase!==phase)throw Error('ledger CAS or phase mismatch');
}
function row(item,epoch){
 if(!item||!goodId(item.id)||typeof item.version!=='string'||!item.version||!Array.isArray(item.parents)||item.parents.some(p=>!goodId(p)))throw Error('invalid metadata');
 var r={id:item.id,version:item.version,parents:item.parents.slice(),mime:item.mime||null,name:item.name||null,driveId:item.driveId||null,shortcut:item.shortcut||null,epoch,status:'DISCOVERED_UNCLASSIFIED'};if(item.originMeta)r.originMeta=cp(item.originMeta);return r;
}
function canonicalMeta(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonicalMeta).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonicalMeta(x[k])).join(',')+'}';}
function sameMeta(a,b){return a.version===b.version&&a.mime===b.mime&&a.name===b.name&&a.driveId===b.driveId&&canonicalMeta(a.originMeta||null)===canonicalMeta(b.originMeta||null)&&canonicalMeta(a.shortcut)===canonicalMeta(b.shortcut)&&JSON.stringify(a.parents.slice().sort())===JSON.stringify(b.parents.slice().sort());}
function retainWork(old,r){
 if(!old)return r;
 if(old.workReceipts)r.workReceipts=cp(old.workReceipts);
 if(old.privateReceipts)r.privateReceipts=cp(old.privateReceipts);
 if(sameMeta(old,r)&&old.work&& !['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(old.status))r.work=cp(old.work);
 return r;
}
function listPage(s,expected,cursor,page){
 guard(s,expected,'LIST');if(cursor!==s.listCursor||!page||page.incomplete===true||!Array.isArray(page.items)||page.next!==null&&!token(page.next)||page.next!==null&&page.next===cursor)throw Error('invalid inventory page');
 var n=cp(s);
 page.items.forEach(item=>{var r=row(item,n.epoch),old=n.rows[r.id];if(old&&sameMeta(old,r)&&old.status==='VERIFIED_REPRESENTATION')r.status=old.status;else if(old&&!sameMeta(old,r))r.status='RECHECK_DURING_SCAN';n.rows[r.id]=retainWork(old,r);});
 n.listCursor=page.next;n.revision++;if(page.next===null)n.phase='REPLAY';return n;
}
function changes(s,expected,cursor,page){
 if(s.phase!=='REPLAY'&&s.phase!=='LIVE')throw Error('change phase');
 guard(s,expected,s.phase);
 if(cursor!==s.changeCursor||!page||page.incomplete===true||!Array.isArray(page.items)||!token(page.next||page.final)||page.next&&page.final||page.next===cursor)throw Error('invalid changes page');
 var n=cp(s);
 page.items.forEach(item=>{
   if(!goodId(item.id))throw Error('invalid change id');
   var old=n.rows[item.id];
   if(item.removed===true){n.rows[item.id]=Object.assign({},old||{id:item.id,epoch:n.epoch},{status:'UNAVAILABLE_KEEP_HISTORY',epoch:n.epoch});return;}
   var r=row(item,n.epoch);
   if(old&&sameMeta(old,r)&&old.status==='VERIFIED_REPRESENTATION')r=Object.assign({},old,{epoch:n.epoch});
   n.rows[item.id]=retainWork(old,r);
 });
 n.changeCursor=page.next||page.final;n.revision++;n.complete=false;
 if(page.final){if(n.phase==='REPLAY'){Object.keys(n.rows).forEach(id=>{if(n.rows[id].epoch!==n.epoch)n.rows[id].status='NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY';});}n.phase='LIVE';n.complete=true;}
 return n;
}
function verified(s,expected,sourceId,proof){
 guard(s,expected,'LIVE');
 var r=s.rows[sourceId];
 if(!r||['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(r.status)||r.epoch!==s.epoch||!proof||proof.sourceId!==sourceId||proof.version!==r.version||!sha(proof.sourceSha256)||proof.sourceSha256!==proof.destinationSha256||typeof proof.destination!=='string'||!proof.destination||typeof proof.projectId!=='string'||!proof.projectId||proof.readbackVerified!==true||proof.privateSourceVerified!==true||!token(proof.receiptId)||!goodId(proof.representation))throw Error('readback evidence mismatch');
 var n=cp(s),k=sourceId+':'+r.version+':'+proof.representation;
 var old=n.receipts[k];
 if(old&&JSON.stringify(old)!==JSON.stringify(proof))throw Error('conflicting immutable receipt');
 n.receipts[k]=cp(proof);
 // A single verified representation is not proof of full native bundle or project coverage.
 n.rows[sourceId].status='VERIFIED_REPRESENTATION';n.revision++;return n;
}
function invalidate(s,expected,reason){
 if(!s||s.revision!==expected)throw Error('ledger CAS mismatch');
 var n=cp(s);n.phase='RESCAN_REQUIRED';n.complete=false;n.reason=String(reason||'cursor invalid');n.revision++;return n;
}
function restart(s,expected,startToken,epoch){
 guard(s,expected,'RESCAN_REQUIRED');if(!token(startToken)||!goodId(epoch)||epoch===s.epoch)throw Error('invalid rescan baseline');
 var n=cp(s);n.epoch=epoch;n.startToken=startToken;n.listCursor=null;n.changeCursor=startToken;n.phase='LIST';n.complete=false;n.revision++;delete n.reason;return n;
}
function status(s){var counts={};Object.keys(s.rows).forEach(k=>{var v=s.rows[k].status;counts[v]=(counts[v]||0)+1;});return {inventoryCoverage:s.complete&&s.phase==='LIVE'?'LIST_AND_REPLAY_COMPLETE':'INCOMPLETE',scope:s.scope,counts,representationReceipts:Object.keys(s.receipts).length,overall:'PARTIAL'};}
return {init,listPage,changes,verified,invalidate,restart,status};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Ledger;
