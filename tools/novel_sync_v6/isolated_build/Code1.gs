/* GENERATED V6 isolated build, source bf937e18926add532a91d01d0b640826feb6d6d3. Part 1 of 3. Do not edit. */
/* novel_sync_v5/isolation_budget.js */
/* Isolation request budget. Logical service calls, NOT official quota counters.
 * Each entrypoint execution has its own limits. Persistent cooldown only on
 * observed quota responses. No automatic retries of ambiguous writes.
 */
var NovelV5Budget=(function(){
'use strict';
function stop(reason,until){var e=Error(reason);e.v5Deferred=true;e.retryAt=until||0;return e;}
function rate(e){
 var status=Number(e&&(e.httpStatus||e.statusCode||e.code)),msg=String(e&&e.message||'');
 if(status===429||/quota|rate.limit|too many requests|too many times|resource.exhausted|配額|叫用.*次數過多|服務.*次數過多/i.test(msg)){
  var daily=/daily|per day|一天|單日|每日/i.test(msg);
  return daily?3600000:60000;
 }
 return 0;
}
function create(now,readCooldown,writeCooldown,limits){
 var start=now(),used={fetch:0,drive:0,blob:0},blocked=false;
 function defer(reason,delay){blocked=true;var until=delay?now()+delay:0;if(until)writeCooldown(until);throw stop(reason,until);}
 function check(){
  if(blocked)throw stop('ISOLATION_ALREADY_DEFERRED');
  var until=Number(readCooldown()||0);
  if(Number.isFinite(until)&&until>now())throw stop('ISOLATION_COOLDOWN',until);
  if(now()-start>=limits.ms)defer('ISOLATION_TIME_BUDGET',0);
 }
 function before(lane){check();if(!Object.prototype.hasOwnProperty.call(used,lane))throw Error('unknown budget lane');if(used[lane]>=limits[lane])defer('ISOLATION_'+lane.toUpperCase()+'_BUDGET',0);used[lane]++;}
 function call(lane,fn){before(lane);try{return fn();}catch(e){if(e&&e.v5Deferred)throw e;var delay=rate(e);if(delay)defer('ISOLATION_PROVIDER_RATE_LIMIT',delay);throw e;}}
 function http(code,headers){
  var h={};Object.keys(headers||{}).forEach(k=>h[k.toLowerCase()]=String(headers[k]));
  if(code!==429&&!(code===403&&(h['x-ratelimit-remaining']==='0'||h['retry-after'])))return;
  var delay=60000,retry=h['retry-after'];
  if(retry){var sec=Number(retry),when=Date.parse(retry);if(Number.isFinite(sec)&&sec>=0)delay=Math.max(delay,sec*1000);else if(Number.isFinite(when))delay=Math.max(delay,when-now());}
  var reset=Number(h['x-ratelimit-reset']);if(Number.isFinite(reset)&&reset>0)delay=Math.max(delay,reset*1000-now());
  defer('ISOLATION_HTTP_RATE_LIMIT',delay);
 }
 function reserve(need,ms){
  check();if(limits.ms-(now()-start)<ms||Object.keys(need).some(k=>used[k]+need[k]>limits[k]))defer('ISOLATION_INSUFFICIENT_READBACK_RESERVE',0);
 }
 return {call,http,reserve,check,counts:()=>Object.assign({},used)};
}
return {create,rate};
})();
var novelV5ActiveBudget_=null;
function novelV5Call_(lane,fn){if(!novelV5ActiveBudget_)throw Error('isolation budget required');return novelV5ActiveBudget_.call(lane,fn);}


/* novel_sync_v5/checkpoint_store.js */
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
function build(io,scope){
 if(!good(scope))throw Error('invalid storage scope');
 var pinnedSession=null;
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
  m.shards.forEach((ref,i)=>{
   if(selected!==null&&!selected.has(i))return;
   var p=read(ref);if(p.scope!==scope||p.bucket!==i)throw Error('shard identity mismatch');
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
 function loadFromHeader(h){
  const trusted=h&&verifiedHeaders.get(h);
  if(!trusted)throw Error("checkpoint unverified header");
  if(canonical(io.head(scope))!==canonical(trusted.ptr))throw Error("checkpoint header pointer changed");
  const full=loadSelected(null,trusted);
  if(canonical(io.head(scope))!==canonical(trusted.ptr))throw Error("checkpoint header pointer changed");
  return full;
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
 return {load,loadHeader,loadFromHeader,loadShard,loadKeys,scan,diffRows,shardCount:N,transaction,transactionKeys,withPinnedManifest};
}
return {build,canonical};
})();


/* novel_sync_v5/drive_inventory.js */
/* Drive v3 Advanced Service adapter, no content reads or GitHub writes.
 * Inject Drive, owner-only control folder, digest and single-writer persistence.
 * Shared-drive roster is explicit and must be refreshed; user scope excludes shared drives.
 */
var NovelV5Drive=(function(){
'use strict';
var FIELDS='id,name,mimeType,version,parents,trashed,driveId,shortcutDetails(targetId,targetMimeType)';
function scopeConfig(s){
 if(s==='user')return {scope:s,driveId:null};
 if(typeof s==='string'&&/^shared_[A-Za-z0-9_-]+$/.test(s))return {scope:s,driveId:s.slice(7)};
 throw Error('unsupported scope');
}
function normalized(f){
 if(!f||!f.id)throw Error('missing provider file metadata');
 var v=f.version;
 if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('unsafe provider version precision');
 if(typeof v!=='string'&&typeof v!=='number')throw Error('missing provider version');
 var m={id:f.id,version:String(v),name:f.name||null,mime:f.mimeType||null,parents:f.parents||[],driveId:f.driveId||null,shortcut:f.shortcutDetails||null};
 // Only metadata needed for origin checks; never persist arbitrary appProperties.
 if(f.ownedByMe!==undefined||f.shared!==undefined||f.appProperties!==undefined||f.size!==undefined){
  var p=f.appProperties||{},tags={};
  ['novelV6Writer','novelV6Intent','novelV6Placement','novelV6Derived','novelV6Native','novelV5Writer','novelV5Scope','novelRuleReportDigest'].forEach(k=>{if(typeof p[k]==='string'&&p[k].length<=200)tags[k]=p[k];});
  m.originMeta={ownedByMe:f.ownedByMe===true,shared:f.shared!==false,trashed:f.trashed!==false,size:f.size===undefined?null:String(f.size),tags:tags};
 }
 return m;
}
function create(D,controlIds,pageSize){
 pageSize=pageSize===undefined?100:pageSize;if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>1000)throw Error('invalid inventory page size');
 var controls=new Set(controlIds||[]);
 function control(f){return controls.has(f.id)||(f.parents||[]).some(p=>controls.has(p));}
 function opts(s){var c=scopeConfig(s);return c.driveId?{driveId:c.driveId,supportsAllDrives:true}:{supportsAllDrives:true};}
 function start(s){var r=D.Changes.getStartPageToken(opts(s));if(!r||!r.startPageToken)throw Error('start token missing');return r.startPageToken;}
 function list(s,cursor){
  var c=scopeConfig(s),o=Object.assign(opts(s),{corpora:c.driveId?'drive':'user',includeItemsFromAllDrives:!!c.driveId,spaces:'drive',q:'trashed = false',pageSize,fields:'nextPageToken,incompleteSearch,files('+FIELDS+')'});
  if(cursor)o.pageToken=cursor;
  var r=D.Files.list(o);if(!r||r.incompleteSearch)throw Error('incomplete search');
  return {items:(r.files||[]).filter(f=>!control(f)&&!f.trashed).map(normalized),next:r.nextPageToken||null};
 }
 function changes(s,cursor){
  var c=scopeConfig(s),o=Object.assign(opts(s),{includeItemsFromAllDrives:!!c.driveId,includeRemoved:true,includeCorpusRemovals:true,spaces:'drive',pageSize,fields:'nextPageToken,newStartPageToken,changes(changeType,fileId,removed,driveId,file('+FIELDS+'))'});
  var r=D.Changes.list(cursor,o);if(!r)throw Error('empty change page');
  var rosterChanged=false,items=[];
  (r.changes||[]).forEach(ch=>{
   if(ch.changeType==='drive'){rosterChanged=true;return;}
   if(!ch.fileId)throw Error('unidentified change');
   if(controls.has(ch.fileId)||ch.file&&control(ch.file))return;
   if(ch.removed||ch.file&&ch.file.trashed){items.push({id:ch.fileId,removed:true});return;}
   if(!ch.file||ch.file.id!==ch.fileId)throw Error('unresolved live change; cursor not advanced');
   items.push(normalized(ch.file));
  });
  return {items,next:r.nextPageToken||null,final:r.newStartPageToken||null,rosterChanged};
 }
 function roster(cursor){
  var o={pageSize:100,fields:'nextPageToken,drives(id,name)'};if(cursor)o.pageToken=cursor;
  var r=D.Drives.list(o);return {drives:(r.drives||[]).map(d=>({scope:'shared_'+d.id,id:d.id})),next:r.nextPageToken||null};
 }
 return {start,list,changes,roster};
}
function tick(L,store,provider,scope,epoch){
 var selective=typeof store.loadHeader==='function'&&typeof store.transactionKeys==='function';
 var old=selective?store.loadHeader():store.load();
 if(!old)return store.transaction(null,()=>L.init(scope,provider.start(scope),epoch));
 var s=old.state;
 function mutate(keys,fn){return selective&&keys!==null?store.transactionKeys(s.revision,keys,fn):store.transaction(s.revision,fn);}
 if(s.phase==='RESCAN_REQUIRED')return mutate([],current=>L.restart(current,s.revision,provider.start(scope),epoch));
 if(s.phase==='LIST'){
  var listed=provider.list(scope,s.listCursor);
  return mutate(listed.items.map(x=>x.id),current=>L.listPage(current,s.revision,s.listCursor,listed));
 }
 var page;
 try{page=provider.changes(scope,s.changeCursor);}catch(e){
  if(e&&Number(e.code||e.statusCode)===410)return mutate([],current=>L.invalidate(current,s.revision,'expired change cursor'));
  throw e;
 }
 // A completed live poll with no changes and the same terminal token needs no write.
 if(s.phase==='LIVE'&&s.complete===true&&typeof page.final==='string'&&page.final.length>0&&page.final.length<=4096&&!page.next&&!page.rosterChanged&&!page.incomplete&&Array.isArray(page.items)&&page.items.length===0){
  if(page.final===s.changeCursor)return {status:'NO_CHANGE',revision:s.revision,partial:true};
  if(typeof store.advanceEmpty==='function')return store.advanceEmpty(s.revision,s.changeCursor,page.final);
 }
 // Final replay must check all rows from previous generations. Ordinary pages only touch listed IDs.
 var keys=s.phase==='REPLAY'&&page.final?null:page.items.map(x=>x.id);
 return mutate(keys,current=>{
  var next=L.changes(current,s.revision,s.changeCursor,page);
  if(page.rosterChanged)next.rosterRefreshRequired=true;
  return next;
 });
}
return {create,tick,scopeConfig};
})();


/* novel_sync_v5/ledger_core.js */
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


/* novel_sync_v5/rule_upgrade_core.js */
/* V6 adapted rule upgrade (V5 historical branch unchanged): pure, read-only routing and source-to-destination audit. No publication authority, no I/O, no Canon selection. */
function createRuleCore(){
 const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\u0000-\u001f\u007f]/.test(x)&&x!=="."&&x!==".."&&!x.startsWith(".");
 const path=x=>typeof x==="string"&&x.length<=1800&&x.split("/").every(seg)&&x.startsWith("小說/")&&x.split("/").length>=3;
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const int=x=>Number.isSafeInteger(x)&&x>=0;
 const DOC="application/vnd.google-apps.document";
 const rawExt=/\.(md|txt|json|csv|tsv|pdf|png|webp|jpe?g|gif|svg|docx|xlsx|pptx|markdown|zip)$/i;
 const secret=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 const blocked=/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i;
 const outputPath=x=>path(x)&&!blocked.test(x)&&!secret.test(x);
 function validate(c){
  if(!c||c.schema!==1||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>2000)throw Error("INVALID_ROUTE_TABLE");
  const ids=new Set();
  for(const r of c.rules){
   if(!r||!safeId(r.key)||ids.has(r.key)||!["file","folder"].includes(r.kind)||!safeId(r.sourceId)||!safeId(r.parentId)||!seg(r.sourceName)||!outputPath(r.destination)||!["chapter","plain"].includes(r.layout)||!["native_text","raw","auto"].includes(r.format)||r.reviewed!==true||!safeId(r.projectId)||!safeId(r.lineId)||!["parallel","unselected"].includes(r.edition))throw Error("INVALID_ROUTE");
   if(r.kind==="file"&&(r.layout!=="plain"||r.format==="auto"||r.descendants!==undefined))throw Error("EXACT_FILE_REQUIRES_EXACT_PATH");
   if(r.kind==="file"&&(r.format==="native_text"?!r.destination.endsWith(".txt"):!rawExt.test(r.destination)))throw Error("FILE_FORMAT");
   if(r.layout==="chapter"&&(r.kind!=="folder"||!int(r.firstChapter)||r.firstChapter<1||!/(?:^|\/)01_章節\/GEMINI_[^/]+$/.test(r.destination)))throw Error("INVALID_CHAPTER_ROUTE");
   if(r.descendants!==undefined&&(r.kind!=="folder"||r.layout!=="plain"||r.descendants!=="preserve"))throw Error("INVALID_DESCENDANT_POLICY");
   if(r.allowZip!==undefined&&typeof r.allowZip!=="boolean")throw Error("INVALID_ZIP_POLICY");
   ids.add(r.key);
  }
  return c;
 }
 // view is supplied only by the private journal reader, not by source files.
 function managedArtifact(meta,view){
  if(!meta||!safeId(meta.id))return null;
  const o=meta.originMeta||{},t=o.tags||{},known=view&&view.receipts&&Object.prototype.hasOwnProperty.call(view.receipts,meta.id)?view.receipts[meta.id]:null;
  const shared=view&&view.sharedReceipts&&Object.prototype.hasOwnProperty.call(view.sharedReceipts,meta.id)?view.sharedReceipts[meta.id]:null;
  if(shared||view?.sharedNativeReceipts&&Object.prototype.hasOwnProperty.call(view.sharedNativeReceipts,meta.id)||t.novelV6NativeCandidate)return {status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  const mirror=view&&view.mirrorReceipts&&Object.prototype.hasOwnProperty.call(view.mirrorReceipts,meta.id)?view.mirrorReceipts[meta.id]:null;
  if(mirror){
   const r=mirror.receipt,j=mirror.intent;
   const repair=j?.operation==="G2D_LEGACY_REPAIR",good=view.mirrorVerifiedBinding===true&&r&&j&&r.kind===(repair?"VERIFIED_LEGACY_REPAIR":"VERIFIED_MIRROR_VERSION")&&(!repair||r.candidateKey===j.candidateKey&&r.originalId===j.originalId&&r.originalPreserved===true&&r.canonSelected===false&&r.destinationReadbackVerified===true&&r.destinationLocationVerified===true)&&r.id===meta.id&&j.objectId===meta.id&&r.intentKey===j.key&&r.path===j.path&&r.parentId===j.parentId&&r.version===meta.version&&j.name===meta.name&&r.mime===meta.mime&&r.sha256===j.sha256&&Number.isSafeInteger(r.bytes)&&r.bytes>=0&&o.size===String(r.bytes)&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===r.parentId&&t.novelV6Writer===view.mirrorWriterId&&t.novelV6Placement===j.key;
   return good?{status:repair?"PRIVATE_MIRROR_REPAIR_VERIFIED":"PRIVATE_MIRROR_VERSION_VERIFIED",path:r.path,originalPath:r.originalPath,blob:r.blob,authority:"NO_NEW_SOURCE"}:{status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  }
  const native=view&&view.nativeReceipts&&Object.prototype.hasOwnProperty.call(view.nativeReceipts,meta.id)?view.nativeReceipts[meta.id]:null;
  const evidence=view&&view.evidenceReceipts&&Object.prototype.hasOwnProperty.call(view.evidenceReceipts,meta.id)?view.evidenceReceipts[meta.id]:null;
  const reading=view&&view.readingReceipts&&Object.prototype.hasOwnProperty.call(view.readingReceipts,meta.id)?view.readingReceipts[meta.id]:null;
  if(reading||evidence||native||t.novelV6Native)return {status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  const hinted=!!(t.novelV6Writer||t.novelV6Intent||t.novelV6Placement||t.novelV6Derived||["v6_transfer_journal","v6_placement_intents","v6_native_copy","v6_native_evidence","v6_reading","v6_work_index_drive","v6_work_index_mirror","v6_library_audit","v6_byte_audit","v6_shared_preservation","v6_shared_native_copy"].includes(t.novelV5Scope));
  if(!hinted&&!known)return null;
  const valid=known&&view&&view.verifiedBinding===true&&known.status==="PRIVATE_VERIFIED"&&known.objectId===meta.id&&known.sourceId!==meta.id&&/^[a-f0-9]{64}$/.test(known.key||"")&&/^[a-f0-9]{64}$/.test(known.sha256||"")&&typeof known.destinationVersion==="string"&&known.destinationVersion===meta.version&&known.name===meta.name&&known.mime===meta.mime&&Number.isSafeInteger(known.bytes)&&known.bytes>=0&&o.size===String(known.bytes)&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===view.folderId&&t.novelV6Writer===view.writerId&&t.novelV6Intent===known.key;
  return valid?{status:"PRIVATE_REPLICA_VERIFIED",sourceId:known.sourceId,sourceVersion:known.sourceVersion,representation:known.representation,authority:"NO_NEW_SOURCE"}:{status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
 }
 function resolve(c,meta,folders){
  validate(c);
  if(!meta||!safeId(meta.id)||!seg(meta.name)||!Array.isArray(meta.parents)||meta.parents.length!==1||!safeId(meta.parents[0])||meta.trashed===true)return {status:"METADATA_REVIEW"};
  const artifact=managedArtifact(meta,null);if(artifact)return artifact;
  if(meta.mime==="application/vnd.google-apps.shortcut")return {status:"SHORTCUT_REVIEW"};
  if(secret.test(meta.name))return {status:"SENSITIVE_REVIEW"};
  const candidates=[],rejected=[],formatRejected=[];
  for(const r of c.rules){
   let matched=false,reason=null,relative=[];
   if(r.kind==="file"&&r.sourceId===meta.id){matched=true;if(meta.parents[0]!==r.parentId||meta.name!==r.sourceName)reason="FILE_MOVED_OR_RENAMED";}
   if(r.kind==="folder"){
    let current=meta.parents[0],seen=new Set([meta.id]);
    while(current!==r.sourceId&&r.descendants==="preserve"){
     if(seen.has(current)||seen.size>=128)break;
     seen.add(current);const sub=folders[current];
     if(!sub||sub.id!==current||sub.trashed===true||sub.mime!=="application/vnd.google-apps.folder"||!seg(sub.name)||secret.test(sub.name)||!Array.isArray(sub.parents)||sub.parents.length!==1||!safeId(sub.parents[0]))break;
     relative.unshift(sub.name);current=sub.parents[0];
    }
    if(current===r.sourceId){
     matched=true;const f=folders[r.sourceId];
     if(!f||f.id!==undefined&&f.id!==r.sourceId||f.trashed||f.mime!=="application/vnd.google-apps.folder"||f.name!==r.sourceName||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==r.parentId||seen.has(r.sourceId))reason="FOLDER_LINEAGE_CHANGED";
    }
   }
   if(!matched)continue;
   if(reason){rejected.push(reason);continue;}
   const fmt=r.format==="auto"?(meta.mime===DOC?"native_text":"raw"):r.format;
   if(fmt==="native_text"&&meta.mime!==DOC||fmt==="raw"&&(typeof meta.mime!=="string"||meta.mime.startsWith("application/vnd.google-apps.")||!rawExt.test(meta.name))){(r.kind==="file"?rejected:formatRejected).push("FORMAT_REVIEW");continue;}
   if(fmt==="raw"&&/\.zip$/i.test(meta.name)&&r.allowZip!==true){rejected.push("ZIP_CLASSIFICATION_REVIEW");continue;}
   let name=meta.name,chapter=null;
   if(r.layout==="chapter"){
    const m=/^([0-9]{1,7})[_ -](.+)$/.exec(name);
    if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[1])<r.firstChapter){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    chapter=Number(m[1]);
    let title=m[2].replace(/\.(?:md|markdown|txt|docx)$/i,"").replace(/_Gemini版$/i,"");
    if(!seg(title)){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    if(fmt==="raw"&&!/\.(md|markdown|txt|docx)$/i.test(meta.name)){rejected.push("CHAPTER_FORMAT_REVIEW");continue;}
    name=String(chapter).padStart(3,"0")+"_"+title+"_Gemini版"+(fmt==="native_text"?".txt":meta.name.match(/\.[^.]+$/)[0]);
   }else if(fmt==="native_text"&&!name.endsWith(".txt"))name+=".txt";
   const dest=r.kind==="file"?r.destination:r.destination+"/"+[...relative,name].join("/");
   if(!outputPath(dest)){rejected.push("DESTINATION_REVIEW");continue;}
   candidates.push({status:"ROUTED",path:dest,routeKey:r.key,revision:c.revision,projectId:r.projectId,lineId:r.lineId,chapter,representation:fmt==="native_text"?"NATIVE_TEXT":"RAW",authority:"ROUTING_ONLY"});
  }
  if(rejected.length||candidates.length>1||!candidates.length&&formatRejected.length)return {status:"ROUTE_REVIEW",reasons:rejected.concat(candidates.length>1?["MULTIPLE_RULES"]:[],!candidates.length?formatRejected:[])};
  return candidates[0]||{status:"UNCLASSIFIED"};
 }
 function migration(previous,route){
  if(route.status!=="ROUTED")return "HOLD";
  if(previous&&previous.path!==route.path)return "MIGRATION_REVIEW";
  return "ROUTE_READY";
 }
 function audit(c,files,folders,git,coverage){
  validate(c);
  if(!Array.isArray(files)||!Array.isArray(git)||files.length>100000||git.length>100000)throw Error("AUDIT_INPUT");
  const byPath=new Map(),byBlob=new Map(),ids=new Set();
  for(const g of git){if(typeof g.path!=="string"||!hash(g.sha)||!int(g.size)||byPath.has(g.path))throw Error("GIT_OBSERVATION");byPath.set(g.path,g);const k=g.sha+":"+g.size;if(!byBlob.has(k))byBlob.set(k,[]);byBlob.get(k).push(g.path);}
  const complete=coverage&&coverage.drivePagesComplete===true&&coverage.gitTreeComplete===true&&coverage.scopeMatched===true;
  const rows=[],pathOwners=new Map(),chapters=new Map();
  for(const f of files){
   if(!f||!safeId(f.id)||ids.has(f.id))throw Error("DRIVE_OBSERVATION");ids.add(f.id);
   const route=resolve(c,f,folders),r=f.raw;
   let row={id:f.id,name:f.name,route,status:route.status};
   if(route.status==="ROUTED"){
    const g=byPath.get(route.path),valid=!!(r&&r.readbackVerified===true&&hash(r.blob)&&int(r.bytes)&&r.representation===route.representation),fresh=valid&&typeof f.version==="string"&&f.version.length>0&&r.version===f.version;
    const matches=valid?(byBlob.get(r.blob+":"+r.bytes)||[]):[];
    row.matchPaths=matches;row.versionVerified=fresh;
    if(!valid)row.status="READBACK_REQUIRED";
    else if(!fresh)row.status=matches.length&&!matches.includes(route.path)?"CONTENT_ELSEWHERE_VERSION_UNVERIFIED":"VERSION_UNVERIFIED";
    else if(!g)row.status=matches.length?"CONTENT_ELSEWHERE":complete?"MISSING_DESTINATION":"DESTINATION_NOT_OBSERVED";
    else row.status=g.sha===r.blob&&g.size===r.bytes?"EXACT_AT_ROUTE":"VERSION_DIFFERENCE";
    const group=pathOwners.get(route.path)||[];group.push(row);pathOwners.set(route.path,group);
    if(route.chapter!==null){const key=route.projectId+":"+route.lineId+":"+route.chapter;const a=chapters.get(key)||[];a.push(row);chapters.set(key,a);}
   }
   rows.push(row);
  }
  for(const group of [...pathOwners.values(),...chapters.values()])if(group.length>1)for(const row of group){row.priorStatus=row.priorStatus||row.status;row.status="DESTINATION_OR_CHAPTER_COLLISION";}
  const counts={};for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
  return {authority:"AUDIT_ONLY",coverageComplete:!!complete,rows,counts,status:complete&&rows.length>0&&rows.every(r=>r.status==="EXACT_AT_ROUTE")?"ALL_ROUTED_SOURCE_BYTES_EXACT_IN_SCOPE":"PARTIAL_OR_REVIEW"};
 }
 return {validate,resolve,migration,audit,managedArtifact};
}
function runRuleTests(C){
 const A="a".repeat(40),B="b".repeat(40);
 const r={key:"r1",kind:"folder",sourceId:"folder1",parentId:"root",sourceName:"Gemini drafts",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"native_text",reviewed:true,projectId:"p1",lineId:"g120",edition:"parallel",firstChapter:120};
 const c={schema:1,revision:1,rules:[r]},folders={folder1:{name:r.sourceName,parents:["root"],mime:"application/vnd.google-apps.folder"}};
 const f={id:"doc1",name:"121_第一百二十一章",parents:["folder1"],mime:"application/vnd.google-apps.document",version:"7",raw:{readbackVerified:true,blob:A,bytes:10,representation:"NATIVE_TEXT",version:"7"}};
 const p=r.destination+"/121_第一百二十一章_Gemini版.txt",g={path:p,sha:A,size:10},cov={drivePagesComplete:true,gitTreeComplete:true,scopeMatched:true};let tests=[];
 function check(n,x){if(!x)throw Error(n);tests.push(n);}
 const audit=(fs,gs,co=cov)=>C.audit(c,fs,folders,gs,co);
 check("chapter adjacent",C.resolve(c,f,folders).path===p);
 check("future chapter same folder",C.resolve(c,{...f,name:"300_第三百章"},folders).path.startsWith(r.destination+"/300_"));
 check("root unknown",C.resolve(c,{...f,parents:["root"]},folders).status==="UNCLASSIFIED");
 check("folder move",C.resolve(c,f,{folder1:{...folders.folder1,parents:["other"]}}).status==="ROUTE_REVIEW");
 check("ambiguous rules",C.resolve({...c,rules:[r,{...r,key:"r2"}]},f,folders).status==="ROUTE_REVIEW");
 check("first chapter fence",C.resolve(c,{...f,name:"119_舊章"},folders).status==="ROUTE_REVIEW");
 check("shortcut",C.resolve(c,{...f,mime:"application/vnd.google-apps.shortcut"},folders).status==="SHORTCUT_REVIEW");
 check("renamed or moved work index checkpoint remains managed review",["v6_work_index_drive","v6_work_index_mirror","v6_library_audit","v6_byte_audit"].every(scope=>C.resolve(c,{...f,name:"122_新章.txt",mime:"text/plain",originMeta:{tags:{novelV5Scope:scope}}},folders).status==="MANAGED_ARTIFACT_REVIEW"));
 check("metadata path injection",C.resolve(c,{...f,name:"../121_章"},folders).status==="METADATA_REVIEW");
 check("route migration hold",C.migration({path:"小說/Test/封存/121.txt"},C.resolve(c,f,folders))==="MIGRATION_REVIEW");
 check("exact route",audit([f],[g]).rows[0].status==="EXACT_AT_ROUTE");
 check("content elsewhere not done",audit([f],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE");
 check("no missing assertion on incomplete",audit([f],[],{...cov,gitTreeComplete:false}).rows[0].status==="DESTINATION_NOT_OBSERVED");
 check("actual missing",audit([f],[]).rows[0].status==="MISSING_DESTINATION");
 check("different bytes",audit([f],[{...g,sha:B}]).rows[0].status==="VERSION_DIFFERENCE");
 check("readback unavailable",audit([{...f,raw:null}],[g]).rows[0].status==="READBACK_REQUIRED");
 check("stale source version",audit([{...f,version:"8"}],[g]).rows[0].status==="VERSION_UNVERIFIED");
 check("connector missing version cannot verify",audit([{...f,version:null}],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE_VERSION_UNVERIFIED");
 check("same chapter two titles",audit([f,{...f,id:"doc2",name:"121_另一版本"}],[g]).counts.DESTINATION_OR_CHAPTER_COLLISION===2);
 check("unknown prevents completion",audit([f,{...f,id:"doc2",parents:["root"]}],[g]).status==="PARTIAL_OR_REVIEW");
 check("partial coverage prevents completion",audit([f],[g],{...cov,drivePagesComplete:false}).status==="PARTIAL_OR_REVIEW");
 check("no publication grant",C.resolve(c,f,folders).authority==="ROUTING_ONLY");
 check("native text extension",p.endsWith(".txt"));
 const exact={...r,key:"r2",kind:"file",sourceId:"doc1",parentId:"folder1",sourceName:f.name,layout:"plain",destination:p};
 check("file exact",C.resolve({...c,rules:[exact]},f,folders).path===p);
 check("file rename holds",C.resolve({...c,rules:[exact]},{...f,name:"other"},folders).status==="ROUTE_REVIEW");
 const md={...f,name:"121_章.md",mime:"text/markdown"},raw={...r,key:"raw",format:"raw"},auto={...r,format:"auto"};
 check("incompatible explicit file route cannot fall back to folder route",C.resolve({...c,rules:[auto,{...r,key:"exact",kind:"file",layout:"plain",sourceId:md.id,parentId:"folder1",sourceName:md.name,destination:"小說/Test/原件.txt"}]},md,folders).status==="ROUTE_REVIEW");
 check("mixed legacy formats only compatible rule selected",C.resolve({...c,rules:[r,raw]},md,folders).representation==="RAW"&&C.resolve({...c,rules:[r,raw]},f,folders).representation==="NATIVE_TEXT");
 check("auto format works for Docs and Markdown",C.resolve({...c,rules:[auto]},md,folders).representation==="RAW"&&C.resolve({...c,rules:[auto]},f,folders).representation==="NATIVE_TEXT");
 check("two compatible formats still ambiguous",C.resolve({...c,rules:[auto,raw]},md,folders).status==="ROUTE_REVIEW");
 const pRule={...auto,layout:"plain",destination:"小說/Test/設定",descendants:"preserve"},deep={...folders,sub:{id:"sub",name:"角色",parents:["folder1"],mime:"application/vnd.google-apps.folder"},sub2:{id:"sub2",name:"補充",parents:["sub"],mime:"application/vnd.google-apps.folder"}};
 const dm={...md,name:"補充.md",parents:["sub2"]};
 check("reviewed ancestor preserves nested path",C.resolve({...c,rules:[pRule]},dm,deep).path==="小說/Test/設定/角色/補充/補充.md");
 check("no inheritance without approval",C.resolve({...c,rules:[{...pRule,descendants:undefined}]},dm,deep).status==="UNCLASSIFIED");
 check("unobserved parent cannot inherit",C.resolve({...c,rules:[pRule]},dm,{...deep,sub:undefined}).status==="UNCLASSIFIED");
 check("cycle cannot inherit",C.resolve({...c,rules:[pRule]},dm,{...deep,sub:{...deep.sub,parents:["sub2"]}}).status==="UNCLASSIFIED");
 check("moved anchor blocks descendants",C.resolve({...c,rules:[pRule]},dm,{...deep,folder1:{...deep.folder1,parents:["elsewhere"]}}).status==="ROUTE_REVIEW");
 const z={...md,name:"附件.zip",mime:"application/zip"};
 check("zip requires explicit reviewed route",C.resolve({...c,rules:[pRule]},z,folders).reasons.includes("ZIP_CLASSIFICATION_REVIEW"));
 check("approved unique zip routes raw",C.resolve({...c,rules:[{...pRule,allowZip:true}]},z,folders).path==="小說/Test/設定/附件.zip");
 check("DOCX chapter retains format",C.resolve({...c,rules:[auto]},{...md,name:"121_章.docx",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},folders).path.endsWith("121_章_Gemini版.docx"));
 const key="e".repeat(64),stage={...f,id:"stage",name:"V6_RAW_"+key+".txt",mime:"text/plain",parents:["folder1"],originMeta:{ownedByMe:true,shared:false,trashed:false,size:"10",tags:{novelV6Writer:"writer",novelV6Intent:key}}};
 const receipt={status:"PRIVATE_VERIFIED",key,objectId:"stage",sourceId:"doc1",sourceVersion:"7",destinationVersion:stage.version,name:stage.name,mime:stage.mime,bytes:10,sha256:"f".repeat(64),representation:"NATIVE_TEXT"};
 const view={verifiedBinding:true,writerId:"writer",folderId:"folder1",receipts:{stage:receipt}};
 check("V6 artifact marker alone cannot authorize route or exclusion",C.resolve(c,stage,folders).status==="MANAGED_ARTIFACT_REVIEW");
 check("exact stage receipt identifies private replica",C.managedArtifact(stage,view).status==="PRIVATE_REPLICA_VERIFIED");
 check("changed replica remains visible for review",C.managedArtifact({...stage,version:"8"},view).status==="MANAGED_ARTIFACT_REVIEW");
 check("stripped tags still review with durable receipt",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{}}},view).status==="MANAGED_ARTIFACT_REVIEW");
 check("wrong binding cannot exclude",C.managedArtifact(stage,{...view,folderId:"other"}).status==="MANAGED_ARTIFACT_REVIEW");
 check("ordinary untagged file remains source",C.managedArtifact(md,view)===null);
 const mk="8".repeat(64),mi={key:mk,objectId:"mirrorfile",path:"小說/Test/原稿_GitHub版本_"+ "a".repeat(40)+".txt",parentId:"folder1",name:"原稿_GitHub版本_"+ "a".repeat(40)+".txt",sha256:"f".repeat(64)},mr={kind:"VERIFIED_MIRROR_VERSION",id:mi.objectId,intentKey:mk,path:mi.path,originalPath:"小說/Test/原稿.txt",parentId:mi.parentId,version:"1",mime:"text/plain",sha256:mi.sha256,bytes:10,blob:"a".repeat(40)},mv={mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{mirrorfile:{intent:mi,receipt:mr}}},mm={...stage,id:"mirrorfile",version:"1",name:mi.name,originMeta:{...stage.originMeta,tags:{novelV6Writer:"writer",novelV6Placement:mk}}};
 check("verified mirror edition lineage remains separate",C.managedArtifact(mm,mv).status==="PRIVATE_MIRROR_VERSION_VERIFIED");
 check("stripped tags and moved mirror edition retain review identity",C.managedArtifact({...mm,parents:["other"],originMeta:{...mm.originMeta,tags:{}}},mv).status==="MANAGED_ARTIFACT_REVIEW");
 check("edited mirror edition retained for review",C.managedArtifact({...mm,version:"2"},mv).status==="MANAGED_ARTIFACT_REVIEW");
 const ri={...mi,operation:"G2D_LEGACY_REPAIR",candidateKey:"c".repeat(64),originalId:"old"},rr={...mr,kind:"VERIFIED_LEGACY_REPAIR",candidateKey:ri.candidateKey,originalId:"old",originalPreserved:true,canonSelected:false,destinationReadbackVerified:true,destinationLocationVerified:true},rv={...mv,mirrorReceipts:{mirrorfile:{intent:ri,receipt:rr}}};
 check("verified repair is a managed mirror not a new source",C.managedArtifact(mm,rv).status==="PRIVATE_MIRROR_REPAIR_VERIFIED");
 check("reserved repair without receipt cannot become new source",C.managedArtifact({...mm,originMeta:{...mm.originMeta,tags:{}}},{...rv,mirrorReceipts:{mirrorfile:{intent:ri,receipt:null}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("moved or stripped repair remains managed",C.managedArtifact({...mm,parents:["other"],originMeta:{...mm.originMeta,tags:{}}},rv).status==="MANAGED_ARTIFACT_REVIEW");
 const nv={nativeVerifiedBinding:true,nativeReceipts:{nativecopy:{objectId:"nativecopy",phase:"COPY_OBSERVED"}}},nm={...stage,id:"nativecopy",mime:"application/vnd.google-apps.document",originMeta:{...stage.originMeta,tags:{}}};
 check("native copy with stripped tags still cannot be a new source",C.managedArtifact(nm,nv).status==="MANAGED_ARTIFACT_REVIEW");
 check("native marker without journal is held",C.managedArtifact({...nm,originMeta:{...nm.originMeta,tags:{novelV6Native:mk}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 check("native evidence with stripped tags remains managed",C.managedArtifact({...stage,id:"evidence",originMeta:{...stage.originMeta,tags:{}}},{evidenceReceipts:{evidence:{objectId:"evidence",phase:"WRITE_INTENT"}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("native evidence checkpoint cannot become source",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{novelV5Scope:"v6_native_evidence"}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 check("reading index or edition with stripped marker remains managed",C.managedArtifact({...stage,id:"reading",originMeta:{...stage.originMeta,tags:{}}},{readingReceipts:{reading:{objectId:"reading",phase:"WRITE_INTENT",authority:"DERIVED_ONLY"}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("reading checkpoint is never ordinary source",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{novelV5Scope:"v6_reading"}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 return tests;
}
var NovelRuleUpgrade=createRuleCore();

function readReviewedRouteTable(io,core,binding,previous){
 if(!binding||typeof binding.fileId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.fileId)||typeof binding.controlFolderId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.controlFolderId)||binding.fileId===binding.controlFolderId)throw Error("ROUTE_BINDING_REQUIRED");
 const privateItem=(m,id)=>m&&m.id===id&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 const version=m=>{const v=m&&m.version;if(typeof v==="number"&&!Number.isSafeInteger(v))throw Error("ROUTE_UNSAFE_VERSION");if(typeof v!=="string"&&typeof v!=="number"||!/^[0-9]+$/.test(String(v)))throw Error("ROUTE_VERSION_REQUIRED");return String(v)};
 function observe(){
  const root=io.meta(binding.controlFolderId),f=io.meta(binding.fileId);
  if(!privateItem(root,binding.controlFolderId)||root.mimeType!=="application/vnd.google-apps.folder"||!privateItem(f,binding.fileId)||f.name!=="NOVEL_RULE_ROUTES.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.controlFolderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576)throw Error("ROUTE_PRIVATE_CONTROL_REQUIRED");
  return {fileVersion:version(f),folderVersion:version(root),size:Number(f.size)};
 }
 const before=observe(),payload=io.read(binding.fileId);
 if(!payload||typeof payload.text!=="string"||payload.bytes!==before.size||typeof payload.digest!=="string"||!/^[a-f0-9]{64}$/.test(payload.digest))throw Error("ROUTE_READBACK_REQUIRED");
 const after=observe();
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error("ROUTE_CHANGED_DURING_READ");
 const table=core.validate(JSON.parse(payload.text));
 const seal={fileId:binding.fileId,controlFolderId:binding.controlFolderId,revision:table.revision,digest:payload.digest};
 if(previous){
  if(previous.fileId!==seal.fileId||previous.controlFolderId!==seal.controlFolderId)throw Error("ROUTE_BINDING_CHANGED_REVIEW");
  if(!Number.isSafeInteger(previous.revision)||!(/^[a-f0-9]{64}$/).test(previous.digest)||table.revision<previous.revision||table.revision===previous.revision&&seal.digest!==previous.digest)throw Error("ROUTE_REVISION_ROLLBACK_OR_REUSE");
 }
 return {table,seal,providerVersion:after.fileVersion,authority:"ROUTING_ONLY"};
}
function runRouteReaderTests(core,read){
 let checks=[];const test=(name,fn)=>{if(!fn())throw Error(name);checks.push(name)};
 const c={schema:1,revision:1,rules:[]},str=JSON.stringify(c),b={fileId:"config",controlFolderId:"control"};
 const root={id:"control",ownedByMe:true,shared:false,trashed:false,mimeType:"application/vnd.google-apps.folder",version:"1"};
 const file={id:"config",ownedByMe:true,shared:false,trashed:false,mimeType:"application/json",version:"1",name:"NOVEL_RULE_ROUTES.json",parents:["control"],size:String(str.length)};
 const digest="a".repeat(64);
 const io={meta:id=>id==="control"?root:file,read:()=>({text:str,bytes:str.length,digest})};
 const first=read(io,core,b);
 const fails=fn=>{try{fn();return false}catch(e){return true}};
 test("valid private control read",()=>first.table.revision===1&&first.authority==="ROUTING_ONLY");
 test("unchanged config",()=>read(io,core,b,first.seal).seal.digest===digest);
 test("shared config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,shared:true}},core,b)));
 test("foreign folder refused",()=>fails(()=>read({...io,meta:id=>id==="control"?{...root,ownedByMe:false}:file},core,b)));
 test("moved config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,parents:["elsewhere"]}},core,b)));
 test("read bytes mismatch",()=>fails(()=>read({...io,read:()=>({text:str,bytes:1,digest})},core,b)));
 test("same revision changed digest",()=>fails(()=>read({...io,read:()=>({text:str,bytes:str.length,digest:"b".repeat(64)})},core,b,first.seal)));
 test("rollback rejected",()=>fails(()=>read(io,core,b,{...first.seal,revision:2})));
 test("changed binding rejected",()=>fails(()=>read(io,core,b,{...first.seal,fileId:"old"})));
 let n=0;test("version race",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:String(++n)}},core,b)));
 const two=JSON.stringify({...c,revision:2});
 test("approved new revision accepted without reinstall",()=>read({...io,read:()=>({text:two,bytes:two.length,digest:"b".repeat(64)})},core,b,first.seal).table.revision===2);
 test("unsafe version rejected",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:9007199254740992}},core,b)));
 return checks;
}

/* V6 independent path/companion/chapter ownership index. No publication authority. */
function buildV6ClaimIndex(core,format,ledger,table,binding,artifactView){
 if(artifactView?.sharedNativePending>0)throw Error("V6_SHARED_NATIVE_UNKNOWN_COPY_REVIEW");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(!ledger||ledger.scope!=="user"||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.rosterRefreshRequired||!ledger.rows||!id(ledger.epoch)||!Number.isSafeInteger(ledger.revision)||!binding||!id(binding.rootId)||!id(binding.mirrorId)||binding.rootId===binding.mirrorId||!Array.isArray(binding.anchor)||!binding.anchor.length)throw Error("V6_CLAIM_INVENTORY_REQUIRED");
 core.validate(table);
 const folders=Object.create(null),sources=new Map(),byPath=new Map(),byChapter=new Map();
 const live=x=>x&&x.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 for(const [k,r] of Object.entries(ledger.rows)){if(!r||k!==r.id)throw Error("V6_CLAIM_LEDGER_ID");if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;}
 let parent=binding.rootId;
 for(const expected of binding.anchor){const x=folders[expected.id];if(!x||x.name!==expected.name||!Array.isArray(x.parents)||x.parents.length!==1||x.parents[0]!==parent||x.driveId)throw Error("V6_CLAIM_MIRROR_ANCHOR");parent=x.id;}
 if(parent!==binding.mirrorId)throw Error("V6_CLAIM_MIRROR_ANCHOR");
 function ancestry(r){
  let p=r.parents||[],seen=new Set([r.id]),chain=[];
  while(p.length===1){const k=p[0];if(k===binding.rootId)return chain;if(seen.has(k)||seen.size>=128||!folders[k])return null;seen.add(k);chain.push(folders[k]);p=folders[k].parents||[];}return null;
 }
 function add(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v);}
 const reviews=[];
 function review(r,reason,a){
  // An unresolved file can block only routes it could actually claim.
  // Incomplete ancestry remains conservative for descendant-enabled rules.
  const parents=Array.isArray(r.parents)?r.parents:[],ancestors=new Set((a||[]).map(x=>x.id));
  const possible=table.rules.filter(rule=>rule.kind==="file"?rule.sourceId===r.id:parents.includes(rule.sourceId)||rule.descendants==="preserve"&&(!a||ancestors.has(rule.sourceId)));
  reviews.push({id:r.id,reason,possibleRoutes:possible.map(x=>x.key)});
 }
 function affects(review,entry,path){
  return review.possibleRoutes.some(k=>{
   const r=table.rules.find(x=>x.key===k);
   if(!r)return true;
   const base=r.destination,under=p=>p===base||p.startsWith(base+"/");
   // Exact-file native DOCX companion shares the same stem.
   const companion=r.kind==="file"&&r.format==="native_text"&&base.endsWith(".txt")?base.slice(0,-4)+".docx":null;
   return r.projectId===entry.route.projectId&&r.lineId===entry.route.lineId||under(path)||companion===path;
  });
 }
 for(const r of Object.values(ledger.rows)){
  if(!live(r)||r.mime==="application/vnd.google-apps.folder")continue;
  const a=ancestry(r),route=core.resolve(table,r,folders);
  if(a&&a.some(x=>x.id===binding.mirrorId)){if(route.status==="ROUTED")review(r,"MIRROR_SOURCE_ROUTE_CONFLICT",a);continue;}
  if(core.managedArtifact(r,artifactView))continue;
  if(route.status!=="ROUTED"){if(route.status==="ROUTE_REVIEW"||route.status==="METADATA_REVIEW")review(r,route.status,a);continue;}
  const plan=format.plan(r,route);
  if(!a||r.driveId||plan.status!=="PLANNED"){review(r,"ROUTED_SOURCE_UNVERIFIED",a);continue;}
  const chapter=route.chapter===null?null:JSON.stringify([route.projectId,route.lineId,route.chapter]),entry={meta:r,route,plan,ancestors:a,chapter};
  sources.set(r.id,entry);
  for(const rep of plan.representations)add(byPath,rep.path,{sourceId:r.id,representation:rep.key});
  if(chapter!==null)add(byChapter,chapter,r.id);
 }
 function claim(path,s){
  if(!s||s.path!==path)return null;
  const entry=sources.get(s.sourceId),rep=entry&&entry.plan.representations.find(x=>x.key===s.representation&&x.path===path&&x.mime===s.mime);
  if(!rep||entry.meta.version!==s.sourceVersion)return null;
  const group=byPath.get(path)||[],ch=entry.chapter===null?[]:byChapter.get(entry.chapter)||[],conflict=group.length!==1||new Set(ch).size>1;
  // Unresolved routes may hide another owner. No normal write until resolved;
  // unknown but not routed files remain visible in inventory, not auto assigned.
  if(reviews.some(r=>affects(r,entry,path)))return null;
  return {sourceId:s.sourceId,representation:s.representation,path,parallelPathApproved:true,conflict,conflictArchiveEligible:conflict,inventoryRevision:ledger.revision,routeRevision:table.revision};
 }
 function alternateClaim(s,context,derive,digest){
  const c=claim(s.path,s);if(!c||!context||context.originalPath!==s.path||context.archivePath!==derive(s,digest)||context.archivePath===s.path)return null;
  const entry=sources.get(s.sourceId);
  return {...c,path:context.archivePath,originalPath:s.path,conflict:byPath.has(context.archivePath)||reviews.some(r=>affects(r,entry,context.archivePath)),conflictArchiveApproved:true};
 }
 return {claim,alternateClaim,source:s=>sources.get(s)||null,reviews,revision:ledger.revision,routeRevision:table.revision};
}

function testV6ClaimIndex(build,R,F){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"});
 const source=(id,name,mime="text/plain",parent="src")=>({id,name,mime,version:"1",parents:[parent],epoch:"e"});
 const rootId="root",mirrorId="mirror",binding={rootId,mirrorId,anchor:[{id:mirrorId,name:"小說"}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),doc:source("doc","121_章.txt")};
 const table={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 const path=table.rules[0].destination+"/121_章_Gemini版.txt",s={sourceId:"doc",sourceVersion:"1",representation:"RAW",mime:"text/plain",path};
 const ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1};
 const x=(l=ledger,t=table,b=binding)=>build(R,F,l,t,b,null);
 ok("independent current claim",x().claim(path,s).conflict===false);
 ok("partial inventory and moved mirror rejected",fails(()=>x({...ledger,complete:false}))&&fails(()=>x(ledger,table,{...binding,anchor:[{id:"mirror",name:"other"}]})));
 ok("stale source version rejected",x().claim(path,{...s,sourceVersion:"2"})===null);
 let collision=x({...ledger,rows:{...rows,other:source("other","121_另一章.txt")}});
 ok("same chapter different name collision",collision.claim(path,s).conflict===true&&collision.claim(path,s).conflictArchiveEligible===true);
 const nrows={...rows,doc:source("doc","121_章","application/vnd.google-apps.document"),other:source("other","121_章.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document")};
 ok("native companion collision",x({...ledger,rows:nrows}).claim(path,{...s,representation:"NATIVE_TEXT"}).conflict===true);
 const alt=path.replace(".txt","_異版.txt"),ct={originalPath:path,archivePath:alt};
 ok("alternate claim exact path",x().alternateClaim(s,ct,()=>alt,()=>null).conflict===false&&x().alternateClaim(s,{...ct,archivePath:"小說/else.txt"},()=>alt,()=>null)===null);
 ok("unknown path not a new claim",x().claim("小說/other.txt",{...s,path:"小說/other.txt"})===null);
 ok("mirror not a new source",x({...ledger,rows:{...rows,copy:source("copy","121_章.txt","text/plain","mirror")}}).source("copy")===null);
 ok("unresolved matched route blocks publication",x({...ledger,rows:{...rows,other:source("other","unparsed.txt")}}).claim(path,s)===null);
 const otherRule={...table.rules[0],key:"other",sourceId:"otherfolder",sourceName:"其他",destination:"小說/Other/01_章節/GEMINI_120章起",projectId:"p2",lineId:"l2"},otherTable={...table,rules:[...table.rules,otherRule]},otherRows={...rows,otherfolder:folder("otherfolder","其他","root"),bad:source("bad","未編號.txt","text/plain","otherfolder")};
 ok("unrelated malformed chapter does not block normal work",x({...ledger,rows:otherRows},otherTable).claim(path,s).conflict===false);
 ok("other project's overlapping destination still blocks",x({...ledger,rows:otherRows},{...table,rules:[table.rules[0],{...otherRule,destination:table.rules[0].destination}]}).claim(path,s)===null);
 return out;
}


/* novel_sync_v5/rule_inventory_report.js */
/* Rule-upgrade metadata inventory: reuse V5 provider/ledger/store. No source body reads or publication. */
function createRuleInventory(D,routeCore){
 const FOLDER="application/vnd.google-apps.folder", CHECKPOINT="NOVEL_V5_PRIVATE_CHECKPOINT";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
 const scopes=["inventory_user"];
 function binding(b){if(!b||!id(b.folderId)||!id(b.writerId)||!id(b.rootId)||b.rootId===b.folderId||b.ownerApproved!==true||b.mode!=="RULE_METADATA_ONLY"||!Number.isSafeInteger(b.pageSize)||b.pageSize<1||b.pageSize>1000)throw Error("RULE_INVENTORY_BINDING_REQUIRED");return b;}
 function v6Checkpoint(f,b){
  const p=f&&f.appProperties||{},v=b.verifiedArtifactBindings||{};
  const target=p.novelV5Scope==="v6_transfer_journal"?v.transfer:p.novelV5Scope==="v6_placement_intents"?v.placement:p.novelV5Scope==="v6_work_index_drive"?v.workDrive:p.novelV5Scope==="v6_work_index_mirror"?v.workMirror:p.novelV5Scope==="v6_native_copy"?v.native:p.novelV5Scope==="v6_native_evidence"?v.evidence:p.novelV5Scope==="v6_reading"?v.reading:p.novelV5Scope==="v6_library_audit"?v.libraryAudit:p.novelV5Scope==="v6_byte_audit"?v.byteAudit:p.novelV5Scope==="v6_shared_preservation"?v.sharedPreservation:p.novelV5Scope==="v6_shared_native_copy"?v.sharedNative:null;
  return !!(target&&target.verifiedBinding===true&&target.writerId===b.writerId&&id(target.journalFolderId)&&f.name===CHECKPOINT&&f.mimeType==="application/json"&&f.ownedByMe===true&&f.shared===false&&f.trashed===false&&!f.driveId&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===target.journalFolderId&&p.novelV5Writer===b.writerId);
 }
 function checkpoint(f,b){return v6Checkpoint(f,b)||!!(f&&f.mimeType==="application/json"&&f.ownedByMe===true&&f.shared===false&&!f.trashed&&!f.driveId&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===b.folderId&&f.appProperties&&f.appProperties.novelV5Writer===b.writerId&&((f.name===CHECKPOINT&&(scopes.includes(f.appProperties.novelV5Scope)||b.sharedMetadataApproved===true&&typeof v6SharedCheckpointScope==="function"&&v6SharedCheckpointScope(f.appProperties.novelV5Scope)))||(f.appProperties.novelV5Scope==="rule_inventory_report"&&/^[a-f0-9]{64}$/.test(f.appProperties.novelRuleReportDigest||"")&&f.name==="NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+f.appProperties.novelRuleReportDigest+".json")));}
 function cursorFailure(e,hasCursor){
  if(!hasCursor||!e||e.v5Deferred)return false;
  const status=Number(e.httpStatus||e.statusCode||e.code),msg=String(e.message||"");
  return status===410||((status===400||!Number.isFinite(status))&&/(?:page.?token|change.?token).{0,80}(?:invalid|expired)|(?:invalid|expired).{0,80}(?:page.?token|change.?token)/i.test(msg));
 }
 function cursorCall(fn,hasCursor){
  try{return fn();}catch(e){if(!cursorFailure(e,hasCursor))throw e;const x=Error("RULE_PROVIDER_CURSOR_EXPIRED");x.ruleInventoryCursorExpired=true;throw x;}
 }
 function tick(L,store,provider,scope,epoch){
  try{return D.tick(L,store,provider,scope,epoch);}catch(e){
   if(!e||!e.ruleInventoryCursorExpired)throw e;
   const h=typeof store.loadHeader==="function"?store.loadHeader():store.load();
   if(!h||!["LIST","REPLAY","LIVE"].includes(h.state.phase))throw e;
   const rev=h.state.revision,fn=s=>L.invalidate(s,rev,"provider cursor expired; retain history and restart");
   return typeof store.transactionKeys==="function"?store.transactionKeys(rev,[],fn):store.transaction(rev,fn);
  }
 }
 function provider(api,b){
  binding(b);
  const fields=o=>({...o,fields:o.fields.replace(/shortcutDetails\(targetId,targetMimeType\)/g,"shortcutDetails(targetId,targetMimeType),ownedByMe,shared,size,appProperties")});
  const adapted={
   Files:{list:o=>{const r=cursorCall(()=>api.Files.list(fields(o)),!!o.pageToken);if(!r||!Array.isArray(r.files||[]))throw Error("RULE_PROVIDER_LIST_INVALID");return {...r,files:(r.files||[]).filter(f=>!checkpoint(f,b))};}},
   Changes:{getStartPageToken:o=>api.Changes.getStartPageToken(o),list:(t,o)=>{const r=cursorCall(()=>api.Changes.list(t,fields(o)),!!t);if(!r||!Array.isArray(r.changes||[]))throw Error("RULE_PROVIDER_CHANGE_INVALID");return {...r,changes:(r.changes||[]).filter(ch=>!(ch.file&&ch.file.id===ch.fileId&&checkpoint(ch.file,b)))};}},
   Drives:{list:o=>api.Drives.list(o)}
  };
  // No blanket parent, filename, content type or path exclusion. Only this writer's
  // verified persistence objects are excluded to avoid a self-generating change loop.
  return D.create(adapted,[],b.pageSize);
 }
 function report(state,b,table,request){
  binding(b);routeCore.validate(table);
  if(!state||state.schema!==1||state.scope!=="user"||!state.rows||!Number.isSafeInteger(state.revision))throw Error("RULE_INVENTORY_STATE_REQUIRED");
  if(!request||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>(request.fullSnapshot===true?100000:200)||request.after!==null&&!id(request.after))throw Error("RULE_REPORT_PAGE_REQUIRED");
  if(request.revision!==undefined&&request.revision!==state.revision)throw Error("RULE_REPORT_REVISION_CHANGED");
  if(request.routeRevision!==undefined&&request.routeRevision!==table.revision)throw Error("RULE_REPORT_ROUTE_REVISION_CHANGED");
  const ids=Object.keys(state.rows).sort();
  if(ids.length>100000)throw Error("RULE_REPORT_REQUIRES_SHARDED_READER");
  const folders=Object.create(null),rows=state.rows;
  function live(x){return x&&x.epoch===state.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);}
  for(const k of ids){const x=rows[k];if(!id(k)||x.id!==k)throw Error("RULE_ROW_IDENTITY");if(live(x)&&x.mime===FOLDER)folders[k]=x;}
  function ancestry(x){
   let chain=[],names=[],seen=new Set([x.id]),p=x.parents||[],flag="ROOT_RESOLVED";
   while(p.length===1){
    let parent=p[0];if(parent===b.rootId){return {status:flag,folderIds:chain.reverse(),names:names.reverse()};}
    if(seen.has(parent)){flag="ANCESTRY_CYCLE";break;}
    if(chain.length>=256){flag="ANCESTRY_DEPTH_REVIEW";break;}
    const f=folders[parent];if(!f){flag="PARENT_NOT_OBSERVED";chain.push(parent);break;}
    seen.add(parent);chain.push(parent);names.push(f.name);p=f.parents||[];
   }
   if(flag==="ROOT_RESOLVED")flag=p.length===0?"NO_PARENT_OR_EXTERNAL_ROOT":"MULTIPLE_PARENTS_REVIEW";
   return {status:flag,folderIds:chain.reverse(),names:names.reverse()};
  }
  function describe(x){
   if(!live(x))return {id:x.id,name:x.name||null,version:x.version||null,status:"UNAVAILABLE_KEEP_HISTORY",previousStatus:x.status,location:null};
   const location=ancestry(x);let disposition,route=null;
   if(x.id===b.folderId&&x.mime===FOLDER)disposition="CONTROL_FOLDER_IDENTIFIED";
   else if(x.mime===FOLDER)disposition="FOLDER_OBSERVED";
   else if(x.mime==="application/vnd.google-apps.shortcut")disposition="SHORTCUT_REVIEW";
   else{
    const r=routeCore.managedArtifact(x,request.artifactView)||routeCore.resolve(table,x,folders);route=r;
    disposition=r.status==="ROUTED"?"ROUTED_NEEDS_CONTENT_AUDIT":r.status;
    if(r.status==="ROUTED"&&location.status!=="ROOT_RESOLVED")disposition="ROUTED_ANCESTRY_REVIEW";
   }
   return {id:x.id,name:x.name||null,mime:x.mime||null,version:x.version||null,parents:x.parents||[],driveId:x.driveId||null,location,route,status:disposition};
  }
  const counts=Object.create(null),ancestryCounts=Object.create(null),page=[];let n=0,nextAfter=null;
  for(const k of ids){const row=describe(rows[k]);counts[row.status]=(counts[row.status]||0)+1;
   const status=row.location?.status||"HISTORICAL";ancestryCounts[status]=(ancestryCounts[status]||0)+1;
   if(request.after===null||k>request.after){n++;if(page.length<request.limit)page.push(row);}
  }
  if(n>page.length)nextAfter=page[page.length-1].id;
  return {schema:1,scope:"DRIVE_USER_CORPUS_EXCLUDING_VERIFIED_OWN_CONTROL_ARTIFACTS",sharedDriveCoverage:"NOT_ASSESSED",epoch:state.epoch,revision:state.revision,routeRevision:table.revision,metadataCoverage:state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired?"USER_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE",totalLedgerRecords:ids.length,counts,ancestryCounts,exclusionPolicy:"Only this writer's owner-only tagged direct checkpoint and immutable inventory report objects with verified bindings; managed replicas remain in the report as verified or review. Other objects are not excluded by name.",page,nextAfter,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION"};
 }
 return {binding,provider,report,checkpoint,tick};
}
function runRuleInventoryTests(core,D,L,Routes){
 const x=core(D,Routes),b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:500},good={id:"checkpoint",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["control"],appProperties:{novelV5Writer:"writer",novelV5Scope:"inventory_user"},version:"1"};
 const f=(id,name,parent,mime="text/plain",version="1")=>({id,name,mimeType:mime,version,parents:[parent]});
 const list=[good,{...good,id:"foreign",appProperties:{novelV5Writer:"other",novelV5Scope:"inventory_user"}},{...good,id:"untagged",appProperties:null},f("private","暫存.txt","root"),f("control","control","root","application/vnd.google-apps.folder"),f("nested","陌生工作區","root","application/vnd.google-apps.folder"),f("inner","深層","nested","application/vnd.google-apps.folder"),f("doc","121_章.txt","inner")];
 let start=0,opts,changeOpts,mode="normal";const api={Files:{list:o=>{opts=o;return {files:o.pageToken?[f("late","新文件","inner")]:list,nextPageToken:o.pageToken?undefined:"p2",...(mode==="incomplete"?{incompleteSearch:true}:{})};}},Changes:{getStartPageToken:()=>{start++;return {startPageToken:"c0"}},list:(t,o)=>{changeOpts=o;return {changes:[{fileId:"checkpoint",file:good},{fileId:"private",file:f("private","改名.txt","root","text/plain","2")},{fileId:"new",file:f("new","根目錄新稿","root")},{fileId:"gone",removed:true}],newStartPageToken:"c1"};}},Drives:{list:()=>({drives:[]})}};
 const p=x.provider(api,b),checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n)},fails=fn=>{try{fn();return false}catch(e){return true}};
 let state=L.init("user",p.start("user"),"e1");
 ok("start token acquired before listing",start===1&&state.phase==="LIST");
 let page=p.list("user",null);
 ok("only verified own checkpoint excluded",!page.items.some(a=>a.id==="checkpoint")&&page.items.some(a=>a.id==="foreign")&&page.items.some(a=>a.id==="untagged"));
 ok("root and temporary name visible",page.items.some(a=>a.id==="private"));
 ok("metadata scope no known-folder filter",opts.q==="trashed = false"&&opts.corpora==="user"&&opts.pageSize===500&&opts.fields.includes("appProperties"));
 state=L.listPage(state,state.revision,state.listCursor,page);
 ok("initial page not complete",state.phase==="LIST"&&!state.complete);
 state=L.listPage(state,state.revision,state.listCursor,p.list("user",state.listCursor));
 ok("last list page still replay required",state.phase==="REPLAY"&&!state.complete);
 state=L.changes(state,state.revision,state.changeCursor,p.changes("user",state.changeCursor));
 ok("catch-up records new root file, rename and unavailable",state.rows.new&&state.rows.private.version==="2"&&state.rows.gone.status==="UNAVAILABLE_KEEP_HISTORY"&&!state.rows.checkpoint);
 ok("change scope full user",changeOpts.includeRemoved&&changeOpts.includeCorpusRemovals);
 const table={schema:1,revision:1,rules:[]},r=x.report(state,b,table,{after:null,limit:4});
 ok("metadata complete distinct from overall",r.metadataCoverage==="USER_LIST_AND_REPLAY_COMPLETE"&&r.overall==="PARTIAL"&&r.sharedDriveCoverage==="NOT_ASSESSED");
 ok("report has explicit unknowns and control folder",r.counts.UNCLASSIFIED===6&&r.counts.CONTROL_FOLDER_IDENTIFIED===1);
 const a=x.report(state,b,table,{after:null,limit:200});const row=a.page.find(v=>v.id==="doc");
 ok("deep path reconstructed from parent IDs",row.location.status==="ROOT_RESOLVED"&&row.location.names.join("/") === "陌生工作區/深層");
 ok("bounded report paging",r.page.length===4&&r.nextAfter===r.page[3].id&&x.report(state,b,table,{after:r.nextAfter,limit:200,revision:r.revision,routeRevision:1}).page.length===a.page.length-4);
 ok("revision race refuses report continuation",fails(()=>x.report(state,b,table,{after:r.nextAfter,limit:200,revision:r.revision+1})));
 ok("route revision race refuses report continuation",fails(()=>x.report(state,b,table,{after:r.nextAfter,limit:200,routeRevision:2})));
 mode="incomplete";ok("provider incomplete search rejected",fails(()=>p.list("user",null)));mode="normal";
 const missing={...state,rows:{...state.rows,inner:{...state.rows.inner,parents:["not_observed"]}}};ok("missing ancestor retained for review",x.report(missing,b,table,{after:null,limit:200}).page.find(v=>v.id==="doc").location.status==="PARENT_NOT_OBSERVED");
 const cyc={...state,rows:{...state.rows,inner:{...state.rows.inner,parents:["nested"]},nested:{...state.rows.nested,parents:["inner"]}}};ok("cycle retained for review",x.report(cyc,b,table,{after:null,limit:200}).page.find(v=>v.id==="doc").location.status==="ANCESTRY_CYCLE");
 const inc={...state,complete:false};ok("partial remains incomplete",x.report(inc,b,table,{after:null,limit:200}).metadataCoverage==="INCOMPLETE");
 ok("explicit permission binding",fails(()=>x.provider(api,{...b,ownerApproved:false})));
 const k="a".repeat(64),stage={...f("stage","V6_RAW_"+k+".txt","raw"),ownedByMe:true,shared:false,trashed:false,size:"10",appProperties:{novelV6Writer:"writer",novelV6Intent:k}};
 const checkpoint={...good,id:"journal",parents:["journalFolder"],trashed:false,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_transfer_journal"}};
 const binding={...b,verifiedArtifactBindings:{transfer:{verifiedBinding:true,writerId:"writer",journalFolderId:"journalFolder"}}};
 ok("bound V6 checkpoint excluded; unbound or unrelated file visible",x.checkpoint(checkpoint,binding)&&!x.checkpoint(checkpoint,b)&&!x.checkpoint({...checkpoint,name:"my notes.json"},binding));
 const sharedCheckpoint={...good,id:"sharedCheckpoint",appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_shared_drive_A"}},sharedBinding={...b,sharedMetadataApproved:true};
 ok("shared census checkpoint excluded only when opt-in and exact private binding",typeof v6SharedCheckpointScope!=="function"||x.checkpoint(sharedCheckpoint,sharedBinding)&&!x.checkpoint(sharedCheckpoint,b)&&!x.checkpoint({...sharedCheckpoint,driveId:"A"},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,parents:["other"]},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,shared:true},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,appProperties:{...sharedCheckpoint.appProperties,novelV5Writer:"other"}},sharedBinding));
 const queue={...checkpoint,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_work_index_drive"}},queueBinding={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,workDrive:{verifiedBinding:true,writerId:"writer",journalFolderId:"journalFolder"}}};
 ok("sealed queue checkpoint filtered by exact writer scope and parent",x.checkpoint(queue,queueBinding)&&!x.checkpoint(queue,binding)&&!x.checkpoint({...queue,parents:["root"]},queueBinding));
 ok("queue name permission or writer changes remain visible",!x.checkpoint({...queue,name:"notes.json"},queueBinding)&&!x.checkpoint({...queue,shared:true},queueBinding)&&!x.checkpoint({...queue,appProperties:{...queue.appProperties,novelV5Writer:"other"}},queueBinding));
 const nb={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,native:{verifiedBinding:true,writerId:"writer",journalFolderId:"nativeJ"},evidence:{verifiedBinding:true,writerId:"writer",journalFolderId:"evidenceJ"},reading:{verifiedBinding:true,writerId:"writer",journalFolderId:"readingJ"}}};
 ok("native evidence and reading checkpoints excluded only by their bound scopes",[["v6_native_copy","nativeJ"],["v6_native_evidence","evidenceJ"],["v6_reading","readingJ"]].every(([scope,parent])=>{const f={...queue,parents:[parent],appProperties:{novelV5Writer:"writer",novelV5Scope:scope}};return x.checkpoint(f,nb)&&!x.checkpoint(f,binding)&&!x.checkpoint({...f,parents:["root"]},nb);}));
 const ab={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,libraryAudit:{verifiedBinding:true,writerId:"writer",journalFolderId:"auditJ"}}},ap={...queue,parents:["auditJ"],appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_library_audit"}};
 ok("audit report pages excluded only under matching bound namespace",x.checkpoint(ap,ab)&&!x.checkpoint(ap,binding)&&!x.checkpoint({...ap,shared:true},ab)&&!x.checkpoint({...ap,parents:["root"]},ab));
 const bb={...ab,verifiedArtifactBindings:{...ab.verifiedArtifactBindings,byteAudit:{verifiedBinding:true,writerId:"writer",journalFolderId:"auditJ"}}},bp={...ap,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_byte_audit"}};
 ok("byte evidence checkpoints excluded only under independent seal",x.checkpoint(bp,bb)&&!x.checkpoint(bp,ab)&&!x.checkpoint({...bp,shared:true},bb)&&!x.checkpoint({...bp,parents:["root"]},bb));

 ok("queue removal or missing metadata not silently ignored",x.provider({...api,Changes:{...api.Changes,list:()=>({changes:[{fileId:"queueGone",removed:true},{fileId:queue.id,file:queue}],newStartPageToken:"c2"})}},queueBinding).changes("user","c1").items.some(x=>x.id==="queueGone"&&x.removed));
 const provider=x.provider({...api,Files:{list:()=>({files:[stage,checkpoint,{...checkpoint,id:"other",parents:["root"]}]})}},binding),p2=provider.list("user",null);
 ok("stage retained with exact minimal origin metadata",p2.items.some(v=>v.id==="stage"&&v.originMeta.tags.novelV6Intent===k&&v.originMeta.size==="10")&&!p2.items.some(v=>v.id==="journal")&&p2.items.some(v=>v.id==="other"));
 let s2=L.init("user","c","e");s2=L.listPage(s2,0,null,p2);s2=L.changes(s2,s2.revision,"c",{items:[],final:"c2"});
 const v={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage:{status:"PRIVATE_VERIFIED",key:k,objectId:"stage",sourceId:"original",sourceVersion:"3",destinationVersion:"1",name:stage.name,mime:"text/plain",bytes:10,sha256:k,representation:"RAW"}}};
 ok("report separates exact replica from unknown creation",x.report(s2,b,table,{after:null,limit:200,artifactView:v}).page.find(q=>q.id==="stage").status==="PRIVATE_REPLICA_VERIFIED");
 ok("stage without trusted receipt remains review",x.report(s2,b,table,{after:null,limit:200}).page.find(q=>q.id==="stage").status==="MANAGED_ARTIFACT_REVIEW");
 const altered={...s2,rows:{...s2.rows,stage:{...s2.rows.stage,version:"2"}}};
 ok("edited stage cannot disappear from report",x.report(altered,b,table,{after:null,limit:200,artifactView:v}).page.find(q=>q.id==="stage").status==="MANAGED_ARTIFACT_REVIEW");
 const m=p2.items.find(q=>q.id==="stage"),sortKeys=v=>v&&typeof v==="object"?(Array.isArray(v)?v.map(sortKeys):Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortKeys(v[k])]))):v;
 let persisted=sortKeys(s2);persisted.rows.stage.status="VERIFIED_REPRESENTATION";
 let updated=L.changes(persisted,persisted.revision,persisted.changeCursor,{items:[m],final:"c3"});
 ok("canonical persisted origin metadata retains verification",updated.rows.stage.status==="VERIFIED_REPRESENTATION");
 updated=L.changes(updated,updated.revision,updated.changeCursor,{items:[{...m,originMeta:{...m.originMeta,shared:true}}],final:"c4"});
 ok("actual sharing change requires verification again",updated.rows.stage.status!=="VERIFIED_REPRESENTATION");
 return checks;
}

function publishRuleInventorySnapshot(io,b,snapshot){
 if(!b||b.publishPrivateReportApproved!==true||!snapshot||snapshot.overall!=="PARTIAL"||snapshot.nextAfter!==null||!Array.isArray(snapshot.page)||snapshot.page.length!==snapshot.totalLedgerRecords||snapshot.authority!=="METADATA_ONLY_NO_PUBLICATION")throw Error("RULE_PRIVATE_FULL_SNAPSHOT_REQUIRED");
 const body=JSON.stringify(snapshot),digest=io.digest(body),bytes=io.bytes(body);
 if(!/^[a-f0-9]{64}$/.test(digest)||!Number.isSafeInteger(bytes)||bytes<2||bytes>8*1024*1024)throw Error("RULE_REPORT_SIZE_OR_DIGEST_REVIEW");
 const name="NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+digest+".json";
 let found=io.find(name);
 if(!Array.isArray(found)||found.length>1)throw Error("RULE_REPORT_DUPLICATE_REVIEW");
 let obj=found[0];
 if(!obj)obj=io.create(name,body,digest);
 const check=io.read(obj.id);
 const meta=check&&check.meta;
 if(!meta||meta.id!==obj.id||meta.name!==name||meta.mimeType!=="application/json"||meta.ownedByMe!==true||meta.shared!==false||meta.trashed!==false||meta.driveId||!Array.isArray(meta.parents)||meta.parents.length!==1||meta.parents[0]!==b.folderId||meta.appProperties?.novelV5Writer!==b.writerId||meta.appProperties?.novelV5Scope!=="rule_inventory_report"||meta.appProperties?.novelRuleReportDigest!==digest||check.text!==body||Number(meta.size)!==bytes||io.digest(check.text)!==digest)throw Error("RULE_REPORT_EXACT_PRIVATE_READBACK_REQUIRED");
 return {status:"PRIVATE_INVENTORY_REPORT_READBACK",id:obj.id,sha256:digest,bytes,revision:snapshot.revision,records:snapshot.totalLedgerRecords,metadataCoverage:snapshot.metadataCoverage,overall:"PARTIAL"};
}
function runRuleReportPublishTests(publish){
 let checks=[],ok=(n,x)=>{if(!x)throw Error(n);checks.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const b={folderId:"ctrl",writerId:"writer",publishPrivateReportApproved:true},dig="a".repeat(64),s={overall:"PARTIAL",nextAfter:null,page:[{id:"f"}],totalLedgerRecords:1,authority:"METADATA_ONLY_NO_PUBLICATION",revision:3,metadataCoverage:"INCOMPLETE"};
 let objects=[],writes=0;
 const io={digest:()=>dig,bytes:s=>s.length,find:name=>objects.filter(o=>o.meta.name===name).map(o=>({id:o.meta.id})),create:(name,text,digest)=>{writes++;objects.push({meta:{id:"r"+writes,name,mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"rule_inventory_report",novelRuleReportDigest:digest},size:text.length},text});return{id:"r"+writes}},read:id=>objects.find(o=>o.meta.id===id)};
 let r=publish(io,b,s);
 ok("private full report exact readback",r.status==="PRIVATE_INVENTORY_REPORT_READBACK"&&writes===1&&r.records===1);
 ok("replay reuses exact immutable report",publish(io,b,s).id===r.id&&writes===1);
 ok("no unapproved report",fails(()=>publish(io,{...b,publishPrivateReportApproved:false},s)));
 ok("partial page cannot masquerade as full report",fails(()=>publish(io,b,{...s,nextAfter:"f"})));
 objects[0].text+="!";ok("edited report never overwritten",fails(()=>publish(io,b,s))&&writes===1);
 objects[0].text=JSON.stringify(s);objects[0].meta.shared=true;ok("shared report refused",fails(()=>publish(io,b,s)));objects[0].meta.shared=false;
 objects.push(objects[0]);ok("duplicate report refused",fails(()=>publish(io,b,s)));
 return checks;
}

function runRuleCursorTests(make,D,L,R){
 const core=make(D,R),cfg={folderId:"ctrl",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100},tests=[];
 const ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},err=(message,code)=>Object.assign(Error(message),{code});
 let state=L.init("user","old","epoch1");
 state=L.listPage(state,state.revision,null,{items:[{id:"keep",name:"keep",mime:"text/plain",parents:["root"],version:"1"}],next:"p2"});
 let mode="expired",calls=0;
 const api={Files:{list:()=>{if(mode==="expired")throw err("Invalid page token",400);if(mode==="unrelated")throw err("invalid query",400);return {files:[]};}},Changes:{getStartPageToken:()=>{calls++;return {startPageToken:"new"}},list:()=>{throw err("Expired page token",410)}},Drives:{list:()=>({drives:[]})}};
 const p=core.provider(api,cfg),store={load:()=>({state}),transaction:(rev,fn)=>{if(rev!==state.revision)throw Error("CAS");state=fn(state);return state;}};
 core.tick(L,store,p,"user","epoch2");ok("invalid list cursor requests rescan without losing rows",state.phase==="RESCAN_REQUIRED"&&state.rows.keep.name==="keep"&&!state.complete);
 core.tick(L,store,p,"user","epoch2");ok("rescan has fresh token and retains old history",state.phase==="LIST"&&state.startToken==="new"&&state.rows.keep.epoch==="epoch1"&&calls===1);
 mode="unrelated";let failed=false,rev=state.revision;try{core.tick(L,store,p,"user","epoch3")}catch(e){failed=true;}ok("unrelated HTTP error does not advance cursor or reset",failed&&state.revision===rev);
 mode="normal";core.tick(L,store,p,"user","epoch3");ok("empty terminal list still needs catch-up",state.phase==="REPLAY"&&!state.complete);
 core.tick(L,store,p,"user","epoch3");ok("expired change token retains history and requests rescan",state.phase==="RESCAN_REQUIRED"&&state.rows.keep);
 const digest="a".repeat(64),report={id:"report",name:"NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+digest+".json",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["ctrl"],appProperties:{novelV5Writer:"writer",novelV5Scope:"rule_inventory_report",novelRuleReportDigest:digest}};
 ok("own exact tagged report excluded",core.checkpoint(report,cfg));
 ok("unverified similar report not excluded",!core.checkpoint({...report,appProperties:{...report.appProperties,novelRuleReportDigest:"b".repeat(64)}},cfg));
 return tests;
}


/* novel_sync_v5/rule_report_parts.js */
/* Immutable inventory report partitions. No source mutations. Production io.digest must be SHA256. */
function buildRuleReportParts(snapshot,io,maxBytes,maxRows){
 if(!snapshot||snapshot.nextAfter!==null||!Array.isArray(snapshot.page)||snapshot.page.length!==snapshot.totalLedgerRecords||snapshot.authority!=="METADATA_ONLY_NO_PUBLICATION"||snapshot.overall!=="PARTIAL"||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>4*1024*1024||!Number.isSafeInteger(maxRows)||maxRows<1||maxRows>2000)throw Error("RULE_SHARD_INPUT");
 const header={...snapshot};delete header.page;delete header.nextAfter;
 const seed=io.digest(JSON.stringify(snapshot));if(!/^[a-f0-9]{64}$/.test(seed))throw Error("RULE_SHARD_DIGEST");
 const groups=[];let group=[],last=null;
 function envelope(rows,part){return {schema:1,kind:"INVENTORY_PART",snapshotDigest:seed,part,revision:snapshot.revision,routeRevision:snapshot.routeRevision,overall:"PARTIAL",authority:snapshot.authority,page:rows,nextAfter:null,totalLedgerRecords:rows.length};}
 for(const row of snapshot.page){
  if(!row||typeof row.id!=="string"||!row.id||last!==null&&row.id<=last)throw Error("RULE_SHARD_ORDER_OR_DUPLICATE");
  last=row.id;
  let next=group.concat([row]);
  if(next.length>maxRows||io.bytes(JSON.stringify(envelope(next,groups.length)))>maxBytes){
   if(!group.length)throw Error("RULE_SINGLE_ROW_OVERSIZE");
   groups.push(group);group=[row];
   if(io.bytes(JSON.stringify(envelope(group,groups.length)))>maxBytes)throw Error("RULE_SINGLE_ROW_OVERSIZE");
  }else group=next;
 }
 if(group.length)groups.push(group);
 const parts=groups.map((g,i)=>envelope(g,i));
 const descriptors=parts.map(x=>({part:x.part,records:x.page.length,firstId:x.page[0].id,lastId:x.page[x.page.length-1].id,sha256:io.digest(JSON.stringify(x)),bytes:io.bytes(JSON.stringify(x))}));
 const manifest={schema:1,kind:"INVENTORY_MANIFEST",snapshotDigest:seed,header,parts:descriptors,records:snapshot.page.length,overall:"PARTIAL",authority:snapshot.authority,totalLedgerRecords:0,page:[],nextAfter:null};
 if(io.bytes(JSON.stringify(manifest))>maxBytes)throw Error("RULE_MANIFEST_REQUIRES_SECOND_LEVEL");
 return {seed,parts,manifest};
}
function stepRuleReportParts(plan,progress,publish){
 if(!plan||!Array.isArray(plan.parts)||!plan.manifest)throw Error("RULE_PLAN_REQUIRED");
 let i=0;
 if(progress){
  if(progress.seed!==plan.seed)throw Error("RULE_SNAPSHOT_CHANGED_RESTART_REPORT");
  if(!Number.isSafeInteger(progress.next)||progress.next<0||progress.next>plan.parts.length)throw Error("RULE_SHARD_PROGRESS");
  i=progress.next;
 }
 if(i<plan.parts.length){
  const p=publish(plan.parts[i]);
  if(!p||p.status!=="PRIVATE_INVENTORY_REPORT_READBACK"||p.sha256!==plan.manifest.parts[i].sha256||p.records!==plan.parts[i].page.length)throw Error("RULE_PART_READBACK");
  return {status:"INVENTORY_PART_VERIFIED",progress:{seed:plan.seed,next:i+1},part:i,totalParts:plan.parts.length,overall:"PARTIAL"};
 }
 const m=publish(plan.manifest);
 if(!m||m.status!=="PRIVATE_INVENTORY_REPORT_READBACK")throw Error("RULE_MANIFEST_READBACK");
 return {status:"INVENTORY_MANIFEST_VERIFIED",manifestId:m.id,sha256:m.sha256,records:plan.manifest.records,totalParts:plan.parts.length,overall:"PARTIAL",progress:{seed:plan.seed,next:i}};
}
function testRuleReportParts(build,step){
 const checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const bytes=s=>{let n=0;for(const c of s){let u=c.codePointAt(0);n+=u<128?1:u<2048?2:u<65536?3:4}return n;};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);}; // test only, production SHA256
 const io={bytes,digest},rows=Array.from({length:2500},(_,i)=>({id:"f"+String(i).padStart(5,"0"),name:"繁體中文😀".repeat(240)})),s={page:rows,totalLedgerRecords:rows.length,nextAfter:null,revision:3,routeRevision:1,authority:"METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL"};
 const plan=build(s,io,2*1024*1024,200);
 ok("real UTF8 fixture over 8 MiB",bytes(JSON.stringify(s))>8*1024*1024);
 ok("all records exact and ordered",JSON.stringify(plan.parts.flatMap(p=>p.page))===JSON.stringify(rows));
 ok("shards bounded by bytes and rows",plan.parts.every(p=>p.page.length<=200&&bytes(JSON.stringify(p))<=2*1024*1024));
 ok("manifest counts and hashes",plan.manifest.records===rows.length&&plan.manifest.parts.every((d,i)=>d.sha256===digest(JSON.stringify(plan.parts[i]))));
 let saved=new Map(),calls=0;
 const pub=p=>{const sha=digest(JSON.stringify(p));calls++;saved.set(sha,p);return {status:"PRIVATE_INVENTORY_REPORT_READBACK",sha256:sha,id:"id"+sha,records:p.page.length};};
 let r=step(plan,null,pub);ok("one part per execution",r.progress.next===1&&calls===1&&r.status==="INVENTORY_PART_VERIFIED");
 let recovered=step(plan,null,pub);ok("interruption replay deterministic",recovered.progress.next===1&&saved.size===1);
 ok("new snapshot cannot mix shards",fail(()=>step({...plan,seed:"b".repeat(64)},r.progress,pub)));
 ok("bad part receipt stops advance",fail(()=>step(plan,r.progress,()=>({status:"PRIVATE_INVENTORY_REPORT_READBACK",sha256:"bad",records:0}))));
 while(r.status!=="INVENTORY_MANIFEST_VERIFIED")r=step(plan,r.progress,pub);
 ok("manifest after all parts",r.records===rows.length&&saved.size===plan.parts.length+1);
 ok("incomplete page rejected",fail(()=>build({...s,nextAfter:"f"},io,2*1024*1024,200)));
 ok("duplicate id rejected",fail(()=>build({...s,page:[rows[0],rows[0]],totalLedgerRecords:2},io,2*1024*1024,200)));
 return checks;
}


/* novel_sync_v5/apps_script_private_store.gs */
/* Apps Script V8 private persistence adapter. Not automatically installed.
 * Set only in a dedicated verified writer project; do not use the same folder
 * from independent script projects. This adapter uses Drive service, not UrlFetch.
 */
function novelV5PrivateIO_(folderId,writerId){
 if(ScriptApp.getScriptId()!==writerId)throw Error('wrong writer script');
 var props=PropertiesService.getScriptProperties(),prefix='NOVEL_V5_HEAD_';
 function privateFolder(){
  var m=novelV5Call_('drive',()=>Drive.Files.get(folderId,{fields:'id,mimeType,ownedByMe,shared,trashed,driveId',supportsAllDrives:true}));
  if(m.id!==folderId||m.trashed||m.mimeType!=='application/vnd.google-apps.folder'||m.ownedByMe!==true||m.shared!==false||m.driveId)throw Error('private control folder not verified');
  var p=novelV5Call_('drive',()=>Drive.Permissions.list(folderId,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
  if(p.nextPageToken||!p.permissions||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('control permissions not owner-only');
 }
 function digest(raw){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,raw,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 return {
  digest:digest,
  lock:function(fn){var l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error('writer busy');try{privateFolder();return fn();}finally{l.releaseLock();}},
  head:function(scope){var v=props.getProperty(prefix+scope);return v?JSON.parse(v):null;},
  setHead:function(scope,ptr){props.setProperty(prefix+scope,JSON.stringify(ptr));},
  put:function(scope,raw){
   var f=novelV5Call_('drive',()=>Drive.Files.create({name:'NOVEL_V5_PRIVATE_CHECKPOINT',parents:[folderId],mimeType:'application/json',appProperties:{novelV5Writer:writerId,novelV5Scope:scope}},Utilities.newBlob(raw,'application/json'),{fields:'id'}));
   return f.id;
  },
  get:function(id){
   var m=novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,parents,trashed,appProperties,shared,ownedByMe',supportsAllDrives:true}));
   if(m.trashed||m.shared!==false||m.ownedByMe!==true||(m.parents||[]).length!==1||m.parents[0]!==folderId||!m.appProperties||m.appProperties.novelV5Writer!==writerId)throw Error('checkpoint storage identity changed');
   return novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'));
  }
 };
}


/* novel_sync_v5/apps_script_inventory.gs */
/* B metadata-only isolated runner: explicit opt-in, no Git token, no content
 * reads except its own checkpoint objects, no source writes, no trigger.
 * This entrypoint is not installed in the user's running A transport bundle.
 */
var NovelV5InventoryRuntime=(function(){
'use strict';
function validId(x){return typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);}
function config(c,scriptId){
 if(!c||c.enabled!==true||c.metadataScopeApproved!==true||c.writerId!==scriptId||!validId(c.folderId)||!Array.isArray(c.controlIds)||!c.controlIds.includes(c.folderId)||c.controlIds.some(x=>!validId(x))||c.scope!=='user'||c.mode!=='METADATA_ONLY'||c.pageSize!==undefined&&(!Number.isSafeInteger(c.pageSize)||c.pageSize<1||c.pageSize>1000))throw Error('explicit isolated metadata config required');
 return c;
}
function withStore(S,io,fn,readOnly=false){
 // All state reads and mutations are performed under the one writer lock.
 // Store transactions use a lock adapter that is reentrant only inside this
 // invocation. Do not let other scripts share the writer storage folder.
 return io.lock(()=>{
  var scoped=Object.assign({},io,{lock:fn=>fn()});
  var store=S.build(scoped,'inventory_user');
  // The storage namespace is distinct from A's journal, but Drive scope is user.
  // Map the persisted namespace transparently rather than alter provider scope.
  // Internal checkpoint creation itself generates Drive change events. A
  // filtered-only final page must advance without creating another Drive file.
  // Store an optional small cursor sidecar in ScriptProperties, bound to the
  // exact immutable manifest. If lost/stale, replay from the original manifest.
  var sideKey='inventory_user_empty_cursor',base=store.loadHeader(),side=io.head(sideKey);
  function seal(v){return io.digest(JSON.stringify([v.manifest,v.revision,v.cursor]));}
  function usable(o){
   return !!(o&&o.ptr&&side&&side.manifest===o.ptr.sha256&&side.revision===o.state.revision&&o.state.phase==='LIVE'&&o.state.complete===true&&typeof side.cursor==='string'&&side.cursor.length>0&&side.cursor.length<=4096&&side.checksum===seal(side));
  }
  function unwrapState(s,anchor){return Object.assign({},s,{scope:'user'},usable(anchor)?{changeCursor:side.cursor}:{});}
  function wrap(s){return Object.assign({},s,{scope:'inventory_user'});}
  function unwrap(o){return o&&o.state?Object.assign({},o,{state:unwrapState(o.state,o)}):o;}
  function acceptCommit(result){
   // Store transaction already verified pointer readback. Reuse its immutable
   // header inside this single writer lock, never across invocations.
   base={ptr:result.pointer,state:Object.assign({},result.state,{rows:{},receipts:{}})};
   return unwrap(result);
  }
  var adapted={
   load:()=>{if(!readOnly)return unwrap(store.load());if(base)return unwrap(store.loadFromHeader(base));if(io.head('inventory_user')!==null)throw Error('read-only inventory pointer changed');return null;},loadHeader:()=>unwrap(base),loadKeys:keys=>unwrap(store.loadKeys(keys)),shardCount:store.shardCount,diffRows:(previous,current,maxBuckets,maxIds)=>store.diffRows(previous,current,maxBuckets,maxIds),
   scan:fn=>store.scan((st,read)=>fn(st?unwrapState(st,base):null,read?i=>unwrapState(read(i),base):null)),
   transaction:(rev,fn)=>{if(readOnly)throw Error('read-only inventory store');return acceptCommit(store.transaction(rev,s=>wrap(fn(s?unwrapState(s,base):null))));},
   transactionKeys:(rev,keys,fn)=>{if(readOnly)throw Error('read-only inventory store');return acceptCommit(store.transactionKeys(rev,keys,s=>wrap(fn(unwrapState(s,base)))));},
   advanceEmpty:(rev,previous,next)=>{
    if(readOnly)throw Error('read-only inventory store');
    var latest=base,effective=unwrap(latest);
    if(latest&&JSON.stringify(io.head('inventory_user'))!==JSON.stringify(latest.ptr))throw Error('manifest pointer changed');
    if(!latest||latest.state.revision!==rev||latest.state.phase!=='LIVE'||!latest.state.complete||effective.state.changeCursor!==previous||typeof next!=='string'||!next||next.length>4096)throw Error('empty cursor CAS mismatch');
    var value={manifest:latest.ptr.sha256,revision:rev,cursor:next};value.checksum=seal(value);
    io.setHead(sideKey,value);
    var check=io.head(sideKey);
    if(!check||check.manifest!==value.manifest||check.revision!==rev||check.cursor!==next||check.checksum!==value.checksum)throw Error('empty cursor readback mismatch');
    side=value;
    return {status:'EMPTY_CURSOR_ADVANCED',revision:rev,partial:true};
   }
  };
  return fn(adapted);
 });
}
function step(L,S,D,io,provider,epoch){return withStore(S,io,adapted=>{
  var result=D.tick(L,adapted,provider,'user',epoch);
  var header=adapted.loadHeader();
  return {status:result.status||'INVENTORY_PAGE_COMMITTED',phase:header.state.phase,revision:header.state.revision,metadataCoverage:header.state.phase==='LIVE'&&header.state.complete?'USER_SCOPE_LIST_AND_REPLAY_COMPLETE':'INCOMPLETE',overall:'PARTIAL'};
 });
}
return {config,step,withStore};
})();
function novelV5RunInventoryIsolated(){
 var props=PropertiesService.getScriptProperties();
 if(props.getProperty('NOVEL_V5_INVENTORY_ENABLED')!=='true')throw Error('inventory isolation disabled');
 var cfg=NovelV5InventoryRuntime.config(JSON.parse(props.getProperty('NOVEL_V5_INVENTORY_CONFIG')||'null'),ScriptApp.getScriptId());
 if(novelV5ActiveBudget_)throw Error('nested budget');
 var k='NOVEL_V5_INVENTORY_DRIVE_RETRY_AT';
 var budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:0,drive:100,blob:40});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();
  var D={
   Files:{list:o=>novelV5Call_('drive',()=>Drive.Files.list(o))},
   Changes:{getStartPageToken:o=>novelV5Call_('drive',()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_('drive',()=>Drive.Changes.list(t,o))},
   Drives:{list:o=>novelV5Call_('drive',()=>Drive.Drives.list(o))}
  };
  var io=novelV5PrivateIO_(cfg.folderId,cfg.writerId);
  var result=NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,NovelV5Drive,io,NovelV5Drive.create(D,cfg.controlIds,cfg.pageSize),Utilities.getUuid());
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred){var deferred={status:'INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts()};console.log(JSON.stringify(deferred));return deferred;}throw e;}
 finally{novelV5ActiveBudget_=null;}
}
