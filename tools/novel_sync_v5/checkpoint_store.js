/* Private immutable checkpoint store. One active writer per script scope.
 * io.put/get are immutable object storage, io.head/setHead are a small pointer,
 * io.lock must serialize the ENTIRE read/modify/write across one writer deployment.
 * Cross-script concurrency is deliberately not claimed.
 */
var NovelV5Store=(function(){
'use strict';
var N=16,MAX_CHARS=2*1024*1024,hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var good=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
function canonical(x){
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 if(typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 throw Error('unsupported checkpoint value');
}
function bucket(k){var h=2166136261;for(var i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619);return (h>>>0)%N;}
// Optional, digest-bound routing hints for two hot workspace journals.
 // They are derived from the actual rows by the only checkpoint writer,
 // never supplied by a caller. They do not authorize a source operation.
 // Old manifests (including a rollback to older software) lack hints and
 // use complete reads until the next transaction rebuilds the index.
 function hintKind(scope){return scope==="v6_workspace_author_writer"?"AUTHOR":scope==="v6_workspace_decision_queue"?"QUEUE":null;}
 function makeHint(kind,p,ref){
  if(!kind)return null;
  const h={sha256:ref.sha256,counts:{},dueAt:null,actionCommit:null,actionMixed:false,active:0,readback:0,pending:0};
  for(const r of Object.values(p.rows)){
   if(kind==="AUTHOR"){
    if(!r||typeof r!=="object"||Array.isArray(r))return null;
    if(["ADMITTED","PREPARED","PENDING"].includes(r?.phase))h.active++;
    if(r?.phase==="PENDING")h.pending++;
    if(r?.phase==="READBACK")h.readback++;
   }else{
    if(typeof r?.status!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(r.status))return null;
    h.counts[r.status]=(h.counts[r.status]||0)+1;
    if(["QUEUED","RETRY"].includes(r.status)){
     if(!Number.isSafeInteger(r.nextAt)||r.nextAt<0)return null;
     h.dueAt=h.dueAt===null?r.nextAt:Math.min(h.dueAt,r.nextAt);
    }
    if(["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status)&&!r.scopeReviewRequired&&!r.identityReviewRequired){
     const c=r.lastObservation?.git?.commit;
     if(typeof c!=="string"||!/^[a-f0-9]{40}$/.test(c))h.actionMixed=true;
     else if(h.actionCommit===null)h.actionCommit=c;
     else if(h.actionCommit!==c)h.actionMixed=true;
    }
   }
  }
  return h;
 }
 function validHint(h,ref){
  const n=x=>Number.isSafeInteger(x)&&x>=0;
  return !!h&&h.sha256===ref.sha256&&h.counts&&typeof h.counts==="object"&&!Array.isArray(h.counts)&&Object.entries(h.counts).every(([k,v])=>/^[A-Z][A-Z0-9_]{0,79}$/.test(k)&&n(v))&&(h.dueAt===null||n(h.dueAt))&&(h.actionCommit===null||typeof h.actionCommit==="string"&&/^[a-f0-9]{40}$/.test(h.actionCommit))&&typeof h.actionMixed==="boolean"&&n(h.active)&&n(h.readback)&&n(h.pending)&&h.pending<=h.active;
 }
 function build(io,scope){
 if(!good(scope))throw Error('invalid storage scope');
 var pinnedSession=null;
 const kind=hintKind(scope);
 function hints(m){
  const z=m?.rowHints;
  if(!kind||!z||z.schema!==1||z.kind!==kind||!Array.isArray(z.shards)||z.shards.length!==N||!z.shards.every((h,i)=>validHint(h,m.shards[i])))return null;
  return z.shards;
 }
 const clone=x=>JSON.parse(canonical(x));
 function checkSession(){if(pinnedSession&&canonical(io.head(scope))!==canonical(pinnedSession.ptr))throw Error('checkpoint session pointer changed');}
 // Caller must hold the exclusive writer lock for the full callback. Cache
 // only the already digest-verified immutable manifest, never shard bytes.
 // No permission/digest bypass across locks or change of current pointer.
 function withPinnedManifest(fn){
  if(typeof fn!=='function'||pinnedSession)throw Error('checkpoint manifest session');
  pinnedSession={ptr:clone(io.head(scope)),manifest:null};
  try{const r=fn();checkSession();return r;}finally{pinnedSession=null;}
 }
 function read(ref){
  if(!ref||!good(ref.id)||!hashOk(ref.sha256))throw Error('invalid object reference');
  var raw=io.get(ref.id);if(typeof raw!=='string'||io.digest(raw)!==ref.sha256)throw Error('checkpoint digest mismatch');
  return JSON.parse(raw);
 }
 function put(value,prior){
  var raw=canonical(value);if(raw.length>MAX_CHARS)throw Error('checkpoint shard exceeds limit; split required');
  var sha256=io.digest(raw);if(!hashOk(sha256))throw Error('invalid digest implementation');
  if(prior&&prior.sha256===sha256)return prior;
  var id=io.put(scope,raw);if(!good(id))throw Error('invalid stored object id');
  var ref={id,sha256};if(canonical(read(ref))!==raw)throw Error('checkpoint readback mismatch');return ref;
 }
 function loadSelected(selected,pinned){
  checkSession();
  var ptr=pinned?pinned.ptr:io.head(scope);if(ptr===null)return null;
  if(pinnedSession&&canonical(ptr)!==canonical(pinnedSession.ptr))throw Error('checkpoint session pointer changed');
  var m=pinned?pinned.manifest:pinnedSession&&pinnedSession.manifest?clone(pinnedSession.manifest):read(ptr);
  if(pinnedSession&&!pinnedSession.manifest)pinnedSession.manifest=clone(m);
  if(m.schema!==1||m.scope!==scope||m.shards.length!==N||!Number.isSafeInteger(m.revision))throw Error('manifest mismatch');
  var state=Object.assign({},m.header,{rows:Object.create(null),receipts:Object.create(null)});
  if(state.scope!==scope||state.revision!==m.revision)throw Error('header mismatch');
  const hs=hints(m);
  m.shards.forEach((ref,i)=>{
   if(selected!==null&&!selected.has(i))return;
   var p=read(ref);if(p.scope!==scope||p.bucket!==i)throw Error('shard identity mismatch');
   if(hs&&canonical(makeHint(kind,p,ref))!==canonical(hs[i]))throw Error('checkpoint row hint mismatch');
   ['rows','receipts'].forEach(k=>Object.keys(p[k]).forEach(id=>{if(bucket(id)!==i||Object.prototype.hasOwnProperty.call(state[k],id))throw Error('shard key collision');state[k][id]=p[k][id];}));
  });
  checkSession();return {ptr,manifest:m,state,partial:selected!==null};
 }
 // Compare an older immutable manifest against the current full, pinned load.
 // No previous unchanged shards are fetched. Header-only cursor changes are not rows.
 function diffRows(previous,current,maxBuckets,maxIds){
  const fallback=reason=>({status:"FULL_REQUIRED",reason,changedBuckets:0,changedIds:[]});
  if(!previous||!current||current.partial||!Number.isSafeInteger(maxBuckets)||maxBuckets<1||maxBuckets>N||!Number.isSafeInteger(maxIds)||maxIds<1||maxIds>200000)throw Error("checkpoint diff input");
  if(canonical(io.head(scope))!==canonical(current.ptr))throw Error("checkpoint diff current pointer changed");
  const next=current.manifest;
  if(!next||next.scope!==scope||next.schema!==1||!Array.isArray(next.shards)||next.shards.length!==N)throw Error("checkpoint diff current manifest");
  let old;
  try{old=canonical(previous)===canonical(current.ptr)?next:read(previous);}
  catch(e){if(e&&e.v5Deferred)throw e;return fallback("PREVIOUS_UNAVAILABLE");}
  if(!old||old.scope!==scope||old.schema!==1||!Array.isArray(old.shards)||old.shards.length!==N||!Number.isSafeInteger(old.revision)||old.revision>next.revision||old.header?.epoch!==next.header?.epoch||old.header?.scope!==scope)return fallback("BASE_CHANGED");
  const validRef=r=>r&&good(r.id)&&hashOk(r.sha256);
  if(!old.shards.every(validRef)||!next.shards.every(validRef))throw Error("checkpoint diff shard reference");
  const changed=[];
  for(let i=0;i<N;i++)if(old.shards[i].sha256!==next.shards[i].sha256)changed.push(i);
  if(changed.length>maxBuckets)return fallback("BUCKET_LIMIT");
  const selected=new Set(changed),now=Array.from({length:N},()=>Object.create(null));
  if(changed.length)for(const [id,row] of Object.entries(current.state.rows)){const i=bucket(id);if(selected.has(i))now[i][id]=row;}
  const ids=new Set();
  try{
   for(const i of changed){
    const page=read(old.shards[i]);if(page.scope!==scope||page.bucket!==i||!page.rows||typeof page.rows!=="object"||Array.isArray(page.rows))throw Error("checkpoint diff old shard");
    for(const id of new Set([...Object.keys(page.rows),...Object.keys(now[i])])){
     if(bucket(id)!==i)throw Error("checkpoint diff old key");
     const a=page.rows[id],b=now[i][id];
     if(a===undefined||b===undefined||canonical(a)!==canonical(b))ids.add(id);
     if(ids.size>maxIds)return fallback("ID_LIMIT");
    }
   }
  }catch(e){if(e&&e.v5Deferred)throw e;return fallback("PREVIOUS_SHARD_UNAVAILABLE");}
  if(canonical(io.head(scope))!==canonical(current.ptr))throw Error("checkpoint diff current pointer changed");
  return {status:"DELTA",reason:null,changedBuckets:changed.length,changedIds:[...ids].sort()};
 }
 // The verified header is kept inside this store instance only. The
 // complete current shards still undergo normal identity and digest reads.
 const verifiedHeaders=new WeakMap();
 function load(){return loadSelected(null);}
 function loadHeader(){
  const h=loadSelected(new Set());
  if(h)verifiedHeaders.set(h,JSON.parse(canonical({ptr:h.ptr,manifest:h.manifest})));
  return h;
 }
 function loadFromHeader(h){return loadBucketsFromHeader(h,null);}
 function loadBucketsFromHeader(h,buckets,keys=[]){
  const trusted=h&&verifiedHeaders.get(h);
  if(!trusted)throw Error("checkpoint unverified header");
  if(canonical(io.head(scope))!==canonical(trusted.ptr))throw Error("checkpoint header pointer changed");
  if(buckets!==null&&(!Array.isArray(buckets)||buckets.some(i=>!Number.isSafeInteger(i)||i<0||i>=N)))throw Error("checkpoint invalid buckets");
  const selected=selectedKeys(keys);if(buckets!==null)for(const i of buckets)selected.add(i);
  const full=loadSelected(buckets===null?null:selected,trusted);
  if(canonical(io.head(scope))!==canonical(trusted.ptr))throw Error("checkpoint header pointer changed");
  return full;
 }
 function rowHints(h){
  const trusted=h&&verifiedHeaders.get(h);
  if(!trusted||canonical(io.head(scope))!==canonical(trusted.ptr))throw Error("checkpoint unverified hint header");
  const hs=hints(trusted.manifest);return hs?clone(hs):null;
 }
 function loadShard(i){if(!Number.isSafeInteger(i)||i<0||i>=N)throw Error('invalid shard index');return loadSelected(new Set([i]));}
 function scan(fn){if(typeof fn!=='function')throw Error('scan callback required');var h=loadHeader();if(!h)return fn(null,null);return fn(h.state,i=>{if(!Number.isSafeInteger(i)||i<0||i>=N)throw Error('invalid shard index');return loadSelected(new Set([i]),h).state;});}
 function transact(expected,selected,fn){
  return io.lock(function(){
   var old=loadSelected(selected),rev=old?old.state.revision:null;
   if(!old&&selected!==null)throw Error('bootstrap requires full transaction');
   if(rev!==expected)throw Error('checkpoint CAS mismatch');
   var next=fn(old?old.state:null);
   if(!next||next.scope!==scope||next.schema!==1||next.revision!==(rev===null?0:rev+1))throw Error('invalid next state');
   var pieces=Array.from({length:N},(_,i)=>({scope,bucket:i,rows:Object.create(null),receipts:Object.create(null)}));
   ['rows','receipts'].forEach(k=>Object.keys(next[k]).forEach(id=>{
    var b=bucket(id);if(selected!==null&&!selected.has(b))throw Error('mutation outside selected shards');
    pieces[b][k][id]=next[k][id];
   }));
   var shards=pieces.map((p,i)=>selected!==null&&!selected.has(i)?old.manifest.shards[i]:put(p,old&&old.manifest.shards[i]));
   var header=Object.assign({},next);delete header.rows;delete header.receipts;
   var m={schema:1,scope,revision:next.revision,header,shards,previous:old?old.ptr:null};
   if(kind){
    const prior=old&&hints(old.manifest);
    const projected=shards.map((ref,i)=>{
     if(selected===null||selected.has(i))return makeHint(kind,pieces[i],ref);
     if(prior)return prior[i];
     // One-time legacy upgrade; verify every previously unindexed shard
     // before committing any index. Never invent a summary from absence.
     const page=read(ref);
     if(page.scope!==scope||page.bucket!==i||!page.rows||!page.receipts||Object.keys(page.rows).concat(Object.keys(page.receipts)).some(k=>bucket(k)!==i))throw Error("checkpoint hint upgrade shard");
     return makeHint(kind,page,ref);
    });
    if(projected.every((h,i)=>validHint(h,shards[i])))m.rowHints={schema:1,kind,shards:projected};
   }
   var ptr=put(m,null);
   if(canonical(io.head(scope))!==canonical(old?old.ptr:null))throw Error('checkpoint pointer changed');
   io.setHead(scope,ptr);
   if(canonical(io.head(scope))!==canonical(ptr))throw Error('checkpoint pointer readback mismatch');
   // put() already verified the newly written manifest and changed shards.
   // Retain only its exact verified header until this lock/session ends.
   if(pinnedSession){pinnedSession.ptr=clone(ptr);pinnedSession.manifest=clone(m);}
   return {state:next,pointer:ptr,partial:selected!==null};
  });
 }
 function transaction(expected,fn){return transact(expected,null,fn);}
 function selectedKeys(keys){if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'||!k||k.length>1024))throw Error('invalid selected shard keys');return new Set(keys.map(bucket));}
 function loadKeys(keys){return loadSelected(selectedKeys(keys));}
 function transactionKeys(expected,keys,fn){return transact(expected,selectedKeys(keys),fn);}
 return {load,loadHeader,loadFromHeader,loadBucketsFromHeader,rowHints,loadShard,loadKeys,scan,diffRows,shardCount:N,transaction,transactionKeys,withPinnedManifest};
}
return {build,canonical};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Store;
