/* GENERATED V6 isolated build, source 16b80a0556ea025c60519a677eec8daecb5d578f. Part 1 of 3. Do not edit. */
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
function create(now,readCooldown,writeCooldown,limits,shared){
 var start=now(),used={fetch:0,drive:0,blob:0},blocked=false;
 if(shared&& (typeof shared.read!=='function'||typeof shared.write!=='function'))throw Error('invalid shared budget');
 function defer(reason,delay,lane){blocked=true;var until=delay?now()+delay:0;if(until){if(shared&&lane)until=Math.max(until,Number(shared.read(lane)||0));until=Math.max(until,Number(readCooldown()||0));if(shared&&lane)shared.write(lane,until);writeCooldown(until);}throw stop(reason,until);}
 function sharedCheck(lane){if(!shared)return;var until=Number(shared.read(lane)||0);if(!Number.isFinite(until)||until<0)throw Error('invalid shared cooldown');if(until>now())throw stop('ISOLATION_SHARED_COOLDOWN',until);}
 function check(){
  if(blocked)throw stop('ISOLATION_ALREADY_DEFERRED');
  var until=Number(readCooldown()||0);
  if(Number.isFinite(until)&&until>now())throw stop('ISOLATION_COOLDOWN',until);
  if(now()-start>=limits.ms)defer('ISOLATION_TIME_BUDGET',0);
 }
 function before(lane){check();if(!Object.prototype.hasOwnProperty.call(used,lane))throw Error('unknown budget lane');sharedCheck(lane);if(used[lane]>=limits[lane])defer('ISOLATION_'+lane.toUpperCase()+'_BUDGET',0);used[lane]++;}
 function call(lane,fn){before(lane);try{return fn();}catch(e){if(e&&e.v5Deferred)throw e;var delay=rate(e);if(delay)defer('ISOLATION_PROVIDER_RATE_LIMIT',delay,lane);throw e;}}
 function http(code,headers){
  var h={};Object.keys(headers||{}).forEach(k=>h[k.toLowerCase()]=String(headers[k]));
  if(code!==429&&!(code===403&&(h['x-ratelimit-remaining']==='0'||h['retry-after']))&&!(code===503&&h['retry-after']))return;
  var delay=60000,retry=h['retry-after'];
  if(retry){var sec=Number(retry),when=Date.parse(retry);if(Number.isFinite(sec)&&sec>=0)delay=Math.max(delay,sec*1000);else if(Number.isFinite(when))delay=Math.max(delay,when-now());}
  var reset=Number(h['x-ratelimit-reset']);if(Number.isFinite(reset)&&reset>0)delay=Math.max(delay,reset*1000-now());
  defer('ISOLATION_HTTP_RATE_LIMIT',delay,'fetch');
 }
 function reserve(need,ms){
  check();if(!need||!Number.isSafeInteger(ms)||ms<0||Object.keys(need).some(k=>!Object.prototype.hasOwnProperty.call(used,k)||!Number.isSafeInteger(need[k])||need[k]<0))throw Error('invalid budget reserve');
  Object.keys(need).filter(k=>need[k]>0).forEach(sharedCheck);
  if(limits.ms-(now()-start)<ms||Object.keys(need).some(k=>used[k]+need[k]>limits[k]))defer('ISOLATION_INSUFFICIENT_READBACK_RESERVE',0);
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
  // Membership changes invalidate the old user baseline. A fresh full
  // list/replay clears the latch, not merely another successful poll.
  if(scope==="user"){
   const h=typeof store.loadHeader==="function"?store.loadHeader():store.load();
   if(h?.state.rosterRefreshRequired===true){
    const rev=h.state.revision,fn=s=>{const n=L.invalidate(s,rev,"shared membership changed; retain history and rescan user corpus");delete n.rosterRefreshRequired;return n;};
    return typeof store.transactionKeys==="function"?store.transactionKeys(rev,[],fn):store.transaction(rev,fn);
   }
  }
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


/* novel_sync_v5/apps_script_rule_inventory.gs */
/* Read-only source inventory diagnostic candidate. Uses existing V5 private
 * ledger/store/runtime under isolated writer lock; never calls V3 transfers.
 * Requires Advanced Drive v3 and explicit private folder binding.
 */
function nsRuleInventoryConfig_(){
  var props=PropertiesService.getScriptProperties();
  var cfg=JSON.parse(props.getProperty('NOVEL_RULE_INVENTORY_CONFIG')||'null');
  if(!cfg||cfg.writerId!==ScriptApp.getScriptId())throw Error('RULE_INVENTORY_WRITER_REQUIRED');
  var actual=novelV5Call_('drive',()=>Drive.Files.get('root',{fields:'id'}));
  if(!actual||actual.id!==cfg.rootId)throw Error('RULE_INVENTORY_ROOT_MISMATCH');
  delete cfg.verifiedArtifactBindings; // derived from live private binding, never trusted from configuration
  var core=createRuleInventory(NovelV5Drive,NovelRuleUpgrade);core.binding(cfg);
  if(cfg.separateStorageConfirmed!==true)throw Error('separate inventory storage required');
  var seal=JSON.stringify({writerId:cfg.writerId,folderId:cfg.folderId,rootId:cfg.rootId}),stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
  if(stored&&stored!==seal)throw Error('inventory storage binding changed; preserve old state');
  if(!stored&&props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('existing inventory pointer requires storage binding recovery');
  return {cfg:cfg,core:core,storageSeal:seal};
}

function nsRuleInventoryIO_(c){
  var cfg=c.cfg,base=novelV5PrivateIO_(cfg.folderId,cfg.writerId),props=PropertiesService.getScriptProperties();
  return Object.assign({},base,{
    lock:function(fn){return base.lock(function(){
      var stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
      if(stored&&stored!==c.storageSeal)throw Error('inventory storage binding changed');
      if(!stored){if(props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('inventory storage seal missing');props.setProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING',c.storageSeal);}
      if(props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING')!==c.storageSeal)throw Error('inventory binding readback');
      cfg.verifiedArtifactBindings=nsV6InventoryArtifactView_(cfg,false).verified;
      return fn();
    });},
    head:function(scope){return base.head('RULE_UPGRADE_'+scope);},
    setHead:function(scope,value){return base.setHead('RULE_UPGRADE_'+scope,value);}
  });
}
function novelRuleUpgradeInventoryStep(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:150000,fetch:0,drive:100,blob:40});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    var api={Files:{list:o=>novelV5Call_('drive',()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_('drive',()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_('drive',()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_('drive',()=>Drive.Drives.list(o))}};
    var result=NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,{tick:c.core.tick},nsRuleInventoryIO_(c),c.core.provider(api,cfg),Utilities.getUuid());
    return Object.assign({},result,{scope:'USER_CORPUS_ONLY',sharedDriveCoverage:'NOT_ASSESSED',requests:budget.counts()});
  }catch(e){if(e&&e.v5Deferred)return {status:'INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}

/* Explicit immutable private report export: no source body read, no public writes.
 * The optional route table must be bound to a private exact file. Without it,
 * all unclassified files remain visible; no route is inferred or approved.
 */
function novelRuleUpgradePublishInventoryReport(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:180000,fetch:0,drive:100,blob:48});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    if(cfg.publishPrivateReportApproved!==true)throw Error('private report approval required');
    var io=nsRuleInventoryIO_(c);
    var metadataFields='id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId,appProperties';
    function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:metadataFields,supportsAllDrives:true}));}
    function stableRead(id){
      var first=meta(id);
      if(first.ownedByMe!==true||first.shared!==false||first.trashed||first.driveId||Number(first.size)>8*1024*1024||!Number.isSafeInteger(Number(first.size)))throw Error('private report read authority');
      var blob=novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob()),text=blob.getDataAsString('UTF-8'),after=meta(id);
      if(JSON.stringify(first)!==JSON.stringify(after)||blob.getBytes().length!==Number(first.size))throw Error('private report read race');
      return {meta:after,text:text,bytes:blob.getBytes().length,digest:io.digest(text)};
    }
    return NovelV5InventoryRuntime.withStore(NovelV5Store,io,function(store){
      var inventory=store.load();
      if(!inventory)throw Error('inventory not started');
      var table={schema:1,revision:1,rules:[]},routeMode='NO_CONFIGURED_ROUTES',seal=null;
      if(cfg.routeFileId||cfg.routeControlFolderId){
        var sealKey='NOVEL_RULE_INVENTORY_ROUTE_SEAL',old=JSON.parse(props.getProperty(sealKey)||'null');
        var r=readReviewedRouteTable({meta:meta,read:stableRead},NovelRuleUpgrade,{fileId:cfg.routeFileId,controlFolderId:cfg.routeControlFolderId},old);
        table=r.table;seal=r.seal;routeMode='REVIEWED_ROUTE_TABLE';
      }else if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL'))throw Error('previous route binding removed; review required');
      var artifact=nsV6InventoryArtifactView_(cfg,true);
      var snap=c.core.report(inventory.state,cfg,table,{after:null,limit:Math.max(1,Object.keys(inventory.state.rows).length),fullSnapshot:true,artifactView:artifact.artifactView});
      if(artifact.artifactView&&artifact.artifactView.revision!==undefined)snap.artifactReceiptRevision=artifact.artifactView.revision;
      if(artifact.artifactView&&artifact.artifactView.mirrorRevision!==undefined)snap.mirrorReceiptRevision=artifact.artifactView.mirrorRevision;
      snap.routeMode=routeMode;
      if(seal)snap.routeTableDigest=seal.digest;
      var reportIO={
        digest:io.digest,bytes:s=>Utilities.newBlob(s,'application/json').getBytes().length,
        find:function(name){
          var r=novelV5Call_('drive',()=>Drive.Files.list({q:"'"+cfg.folderId+"' in parents and trashed = false and name = '"+name+"'",fields:'nextPageToken,incompleteSearch,files(id)',pageSize:2,spaces:'drive'}));
          if(r.incompleteSearch||r.nextPageToken)throw Error('report lookup incomplete');
          return r.files||[];
        },
        create:function(name,text,digest){return novelV5Call_('drive',()=>Drive.Files.create({name:name,parents:[cfg.folderId],mimeType:'application/json',appProperties:{novelV5Writer:cfg.writerId,novelV5Scope:'rule_inventory_report',novelRuleReportDigest:digest}},Utilities.newBlob(text,'application/json'),{fields:'id'}));},
        read:stableRead
      };
      var plan=buildRuleReportParts(snap,reportIO,2*1024*1024,500);
      var progressKey='NOVEL_RULE_INVENTORY_REPORT_PROGRESS',progress=JSON.parse(props.getProperty(progressKey)||'null');
      if(progress&&progress.seed!==plan.seed)progress=null; // previous immutable parts remain; never mix snapshots
      var report=stepRuleReportParts(plan,progress,function(part){return publishRuleInventorySnapshot(reportIO,cfg,part);});
      props.setProperty(progressKey,JSON.stringify(report.progress));
      if(props.getProperty(progressKey)!==JSON.stringify(report.progress))throw Error('report progress readback');
      if(seal){props.setProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL',JSON.stringify(seal));if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL')!==JSON.stringify(seal))throw Error('route seal readback');}
      return Object.assign({},report,{requests:budget.counts()});
    });
  }catch(e){if(e&&e.v5Deferred)return {status:'REPORT_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}

function readV6ArtifactBindings(S,cfg,env,withReceipts,auditPlacement=false){
 const verified=Object.create(null),catalogPins=Object.create(null),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 let artifactView=null,placementRows=null;
 const rechecks=[];
 for(const [lane,b] of [["transfer",cfg.v6TransferBinding],["placement",cfg.v6PlacementBinding],["native",cfg.v6NativeBinding],["evidence",cfg.v6NativeEvidenceBinding],["reading",cfg.v6ReadingBinding]]){
  if(!b)continue;
  if(b.writerId!==cfg.writerId||b.rootId!==cfg.rootId||!id(b.journalFolderId)||b.journalFolderId===b.rootId||!env.privateFolder(b.journalFolderId))throw Error("V6_ARTIFACT_JOURNAL_BINDING");
  let scope,sealScope,identity;
  if(lane==="transfer"||lane==="native"||lane==="evidence"||lane==="reading"){
   if(!id(b.folderId)||new Set([b.folderId,b.rootId,b.journalFolderId]).size!==3||!env.privateFolder(b.folderId,b.rootId))throw Error("V6_ARTIFACT_RAW_BINDING");
   scope=lane==="native"?"v6_native_copy":lane==="evidence"?"v6_native_evidence":lane==="reading"?"v6_reading":"v6_transfer_journal";sealScope=lane==="native"?"v6_native_copy_binding":lane==="evidence"?"v6_native_evidence_binding":lane==="reading"?"v6_reading_binding":"v6_transfer_binding";identity={writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId};
  }else{
   if(!id(b.mirrorId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_ARTIFACT_MIRROR_BINDING");
   scope="v6_placement_intents";sealScope="v6_placement_binding";identity={writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor};
  }
  const io=env.io(b.journalFolderId),digest=io.digest(S.canonical(identity)),seal=io.head(sealScope),store=S.build(io,scope),h=withReceipts?store.load():store.loadHeader();
  if(!/^[a-f0-9]{64}$/.test(digest)||!seal||seal.digest!==digest||!h||h.state.binding!==digest||S.canonical(io.head(scope))!==S.canonical(h.ptr))throw Error("V6_ARTIFACT_SEAL_REQUIRED");
  verified[lane]={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
  catalogPins[lane]={scope,seal:digest,ptr:h.ptr};
  const expectedPtr=S.canonical(h.ptr),expectedSeal=S.canonical(seal);
  rechecks.push(()=>{if(S.canonical(io.head(scope))!==expectedPtr||S.canonical(io.head(sealScope))!==expectedSeal)throw Error('V6_ARTIFACT_SNAPSHOT_CHANGED');});
  if(lane==="transfer"){
   // Shared private representations have a separate immutable receipt namespace.
   // Never merge their receipts into the owner-only publication-stage view.
   const q="v6_shared_preservation",ptr=io.head(q),sealShared=io.head(q+"_binding");
   if(ptr||sealShared){
    const sh=ptr&&(withReceipts?S.build(io,q).load():S.build(io,q).loadHeader());
    if(!sh||!sealShared||sealShared.digest!==digest||sh.state.binding!==digest||S.canonical(io.head(q))!==S.canonical(sh.ptr))throw Error("V6_SHARED_ARTIFACT_SEAL_REQUIRED");
    verified.sharedPreservation={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
    catalogPins.sharedPreservation={scope:q,seal:digest,ptr:sh.ptr};
    const sp=S.canonical(sh.ptr),ss=S.canonical(sealShared);
    rechecks.push(()=>{if(S.canonical(io.head(q))!==sp||S.canonical(io.head(q+"_binding"))!==ss)throw Error("V6_SHARED_ARTIFACT_SNAPSHOT_CHANGED");});
    if(withReceipts){
     const sharedReceipts=Object.create(null);
     for(const [key,j] of Object.entries(sh.state.rows)){
      if(!j||j.key!==key||!id(j.objectId)||j.objectId===j.sourceId||j.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(j.status)||sharedReceipts[j.objectId])throw Error("V6_SHARED_ARTIFACT_ROW");
      sharedReceipts[j.objectId]=j;
     }
     artifactView={...artifactView,sharedReceipts,sharedPreservationRevision:sh.state.revision};
    }
   }else rechecks.push(()=>{if(io.head(q)||io.head(q+"_binding"))throw Error("V6_SHARED_ARTIFACT_SNAPSHOT_CHANGED");});
   const nq="v6_shared_native_copy",np=io.head(nq),ns=io.head(nq+"_binding");
   if(np||ns){
    const nh=np&&(withReceipts?S.build(io,nq).load():S.build(io,nq).loadHeader());
    if(!nh||!ns||ns.digest!==digest||nh.state.binding!==digest||S.canonical(io.head(nq))!==S.canonical(nh.ptr))throw Error("V6_SHARED_NATIVE_ARTIFACT_SEAL");
    verified.sharedNative={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};catalogPins.sharedNative={scope:nq,seal:digest,ptr:nh.ptr};
    const pn=S.canonical(np),sn=S.canonical(ns);rechecks.push(()=>{if(S.canonical(io.head(nq))!==pn||S.canonical(io.head(nq+"_binding"))!==sn)throw Error("V6_SHARED_NATIVE_ARTIFACT_SNAPSHOT_CHANGED");});
    if(withReceipts){const sharedNativeReceipts=Object.create(null);let sharedNativePending=0;
     for(const [k,j] of Object.entries(nh.state.rows)){
      if(!j||j.key!==k||j.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(j.phase)||!id(j.sourceIdentity?.id)||!/^[a-f0-9]{64}$/.test(j.sourceStructure?.sha256||""))throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");
      if(j.phase==="DISPATCHED"){if(j.objectId!==undefined)throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");sharedNativePending++;continue;}
      if(j.phase==="NOT_SENT"){if(j.objectId!==undefined||j.notSentReason!=="PRE_CALL_RECHECK_FAILED")throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");continue;}
      if(!id(j.objectId)||j.objectId===j.sourceIdentity.id||sharedNativeReceipts[j.objectId])throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");sharedNativeReceipts[j.objectId]=j;
     }
     artifactView={...artifactView,sharedNativeReceipts,sharedNativePending,sharedNativeRevision:nh.state.revision};
    }
   }else rechecks.push(()=>{if(io.head(nq)||io.head(nq+"_binding"))throw Error("V6_SHARED_NATIVE_ARTIFACT_SNAPSHOT_CHANGED");});
  }
  if(lane==="placement"){
   const ah=v6LibraryAuditHead(S,io,b);
   if(ah)verified.libraryAudit={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   const bh=v6ByteAuditHead(S,io,b);if(bh)verified.byteAudit={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   // Only a currently bound queue namespace is eligible for the existing
   // narrow metadata checkpoint exclusion. Partial seals stop the run.
   for(const [workLane,label] of [["DRIVE","workDrive"],["MIRROR","workMirror"]]){
    const q="v6_work_index_"+workLane.toLowerCase(),ptr=io.head(q),qs=io.head(q+"_binding");
    if(!ptr&&!qs)continue;
    const expected=io.digest(S.canonical([b.writerId,b.rootId,b.journalFolderId,workLane]));
    const qh=ptr&&S.build(io,q).loadHeader();
    if(!qs||qs.digest!==expected||!qh||qh.state.binding!==expected||!Number.isSafeInteger(qh.state.dispatches)||qh.state.dispatches<0)throw Error("V6_WORK_ARTIFACT_SEAL_REQUIRED");
    verified[label]={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   }
  }
  if(lane==="transfer"&&withReceipts){
   const state=h,receipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||Object.prototype.hasOwnProperty.call(receipts,j.objectId))throw Error("V6_ARTIFACT_RECEIPT_COLLISION");
    receipts[j.objectId]=j;
   }
   artifactView={...artifactView,verifiedBinding:true,writerId:b.writerId,folderId:b.folderId,revision:h.state.revision,receipts};
   if(artifactView.sharedReceipts&&Object.keys(receipts).some(k=>Object.prototype.hasOwnProperty.call(artifactView.sharedReceipts,k)))throw Error("V6_SHARED_ARTIFACT_COLLISION");
  }
  if(lane==="placement"&&withReceipts){
   const state=h,mirrorReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_ARTIFACT_VIEW_CHANGED");
   if(auditPlacement)placementRows=state.state.rows;
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||!["G2D_VERSION_CREATE","G2D_LEGACY_REPAIR"].includes(j.operation))continue;
    if(j.key!==k||!id(j.objectId)||Object.prototype.hasOwnProperty.call(mirrorReceipts,j.objectId))throw Error("V6_MIRROR_ARTIFACT_COLLISION");
    const repair=j.operation==="G2D_LEGACY_REPAIR",rk=io.digest(S.canonical([repair?"V6_LEGACY_REPAIR_RECEIPT":"V6_MIRROR_VERSION_RECEIPT",k])),r=state.state.rows[rk]||null;
    if(r&&(r.kind!==(repair?"VERIFIED_LEGACY_REPAIR":"VERIFIED_MIRROR_VERSION")||r.id!==j.objectId||r.intentKey!==k||r.path!==j.path||repair&&(r.candidateKey!==j.candidateKey||r.originalId!==j.originalId||r.originalPreserved!==true||r.canonSelected!==false)))throw Error("V6_MIRROR_ARTIFACT_RECEIPT");
    if(artifactView&&artifactView.receipts&&Object.prototype.hasOwnProperty.call(artifactView.receipts,j.objectId))throw Error("V6_ARTIFACT_LANE_COLLISION");
    mirrorReceipts[j.objectId]={intent:j,receipt:r};
   }
   artifactView={...artifactView,mirrorVerifiedBinding:true,mirrorWriterId:b.writerId,mirrorRevision:h.state.revision,mirrorReceipts};
  }
  if(lane==="native"&&withReceipts){
   const state=h,nativeReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_NATIVE_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!["DISPATCHED","COPY_OBSERVED"].includes(j.phase))throw Error("V6_NATIVE_ARTIFACT_ROW");
    if(j.phase==="DISPATCHED")continue;
    if(!id(j.objectId)||j.objectId===j.sourceId||nativeReceipts[j.objectId]||artifactView&&artifactView.receipts&&artifactView.receipts[j.objectId]||artifactView&&artifactView.mirrorReceipts&&artifactView.mirrorReceipts[j.objectId])throw Error("V6_NATIVE_ARTIFACT_COLLISION");
    nativeReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,nativeVerifiedBinding:true,nativeWriterId:b.writerId,nativeFolderId:b.folderId,nativeRevision:h.state.revision,nativeReceipts};
  }
  if(lane==="evidence"&&withReceipts){
   const state=h,evidenceReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_EVIDENCE_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||j.objectId===j.sourceId||!["WRITE_INTENT","VERIFIED"].includes(j.phase)||evidenceReceipts[j.objectId]||artifactView&&["receipts","nativeReceipts","mirrorReceipts"].some(l=>artifactView[l]&&artifactView[l][j.objectId]))throw Error("V6_EVIDENCE_ARTIFACT_COLLISION");
    evidenceReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,evidenceVerifiedBinding:true,evidenceRevision:h.state.revision,evidenceReceipts};
  }
  if(lane==="reading"&&withReceipts){
   const state=h,readingReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_READING_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||j.objectId===j.sourceId||!["WRITE_INTENT","VERIFIED"].includes(j.phase)||j.authority!=="DERIVED_ONLY"||readingReceipts[j.objectId]||artifactView&&["receipts","nativeReceipts","mirrorReceipts","evidenceReceipts"].some(l=>artifactView[l]&&artifactView[l][j.objectId]))throw Error("V6_READING_ARTIFACT_COLLISION");
    readingReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,readingVerifiedBinding:true,readingRevision:h.state.revision,readingReceipts};
  }
 }
 if(artifactView?.sharedNativeReceipts&&Object.keys(artifactView.sharedNativeReceipts).some(k=>["receipts","sharedReceipts","mirrorReceipts","nativeReceipts","evidenceReceipts","readingReceipts"].some(l=>artifactView[l]&&Object.prototype.hasOwnProperty.call(artifactView[l],k))))throw Error("V6_SHARED_NATIVE_ARTIFACT_COLLISION");
 if(artifactView?.sharedReceipts&&Object.keys(artifactView.sharedReceipts).some(k=>["receipts","mirrorReceipts","nativeReceipts","evidenceReceipts","readingReceipts"].some(l=>artifactView[l]&&Object.prototype.hasOwnProperty.call(artifactView[l],k))))throw Error("V6_SHARED_ARTIFACT_COLLISION");
 return {verified,artifactView,catalogPins,recheck:()=>{for(const check of rechecks)check();return true;},...(auditPlacement?{placementRows}:{})};
}

function nsV6InventoryArtifactView_(cfg,withReceipts,auditPlacement=false){
 return readV6ArtifactBindings(NovelV5Store,cfg,{
  privateFolder:function(k,parent){
   var m=novelV5Call_('drive',()=>Drive.Files.get(k,{fields:'id,mimeType,parents,ownedByMe,shared,trashed,driveId',supportsAllDrives:true}));
   if(!m||m.id!==k||m.mimeType!=='application/vnd.google-apps.folder'||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&(!m.parents||m.parents.length!==1||m.parents[0]!==parent))return false;
   var p=novelV5Call_('drive',()=>Drive.Permissions.list(k,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
   return !p.nextPageToken&&p.permissions&&p.permissions.length===1&&p.permissions[0].type==='user'&&p.permissions[0].role==='owner';
  },io:k=>novelV5PrivateIO_(k,cfg.writerId)
 },withReceipts,auditPlacement);
}

function testV6ArtifactBindings(read,S){
 let tests=[],ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal"},cfg={writerId:"writer",rootId:"root",v6TransferBinding:b};
 const heads=new Map(),objects=new Map();let seq=0,reads=0;
 const io={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let k="o"+(++seq);objects.set(k,v);return k;},get:k=>{reads++;return objects.get(k);}};
 const seal=digest(S.canonical(b)),key="a".repeat(64),r={key,objectId:"stage",status:"PRIVATE_VERIFIED",sourceId:"source",sourceVersion:"1",destinationVersion:"1"};
 S.build(io,"v6_transfer_journal").transaction(null,()=>({schema:1,scope:"v6_transfer_journal",revision:0,binding:seal,rows:{[key]:r},receipts:{}}));
 io.setHead("v6_transfer_binding",{digest:seal});
 const env={privateFolder:()=>true,io:()=>io};
 reads=0;const first=read(S,cfg,env,true);ok("bound actual journal view read",first.artifactView.receipts.stage.sourceId==="source");
 ok("full artifact view uses one manifest plus sixteen shards",reads===17&&S.canonical(first.catalogPins.transfer.ptr)===S.canonical(io.head("v6_transfer_journal")));
 ok("artifact snapshot recheck reads only current head and seal, not receipt shards",first.recheck()===true&&reads===17);
 const originalPtr=io.head("v6_transfer_journal");io.setHead("v6_transfer_journal",{id:"other",sha256:"f".repeat(64)});
 ok("artifact head change after snapshot refuses reuse",fail(()=>first.recheck()));io.setHead("v6_transfer_journal",originalPtr);
 io.setHead("v6_transfer_binding",{digest:"f".repeat(64)});ok("artifact seal change after snapshot refuses reuse",fail(()=>first.recheck()));io.setHead("v6_transfer_binding",{digest:seal});
 const changingIO={...io,get:k=>{const raw=io.get(k);if(k===first.catalogPins.transfer.ptr.id)heads.set("v6_transfer_journal",{id:"other",sha256:"f".repeat(64)});return raw;}};
 ok("artifact pointer race invalidates catalog identity",fail(()=>read(S,cfg,{...env,io:()=>changingIO},true)));io.setHead("v6_transfer_journal",first.catalogPins.transfer.ptr);
 ok("inventory step only needs header binding",read(S,cfg,env,false).verified.transfer.verifiedBinding===true&&read(S,cfg,env,false).artifactView===null);
 ok("wrong private folder blocked",fail(()=>read(S,cfg,{...env,privateFolder:()=>false},true)));
 ok("changed root binding blocked",fail(()=>read(S,{...cfg,v6TransferBinding:{...b,rootId:"else"}},env,true)));
 ok("changed stage folder seal blocked",fail(()=>read(S,{...cfg,v6TransferBinding:{...b,folderId:"else"}},env,true)));
 const mb={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}]},ms=digest(S.canonical(mb)),mk="b".repeat(64),mi={key:mk,operation:"G2D_VERSION_CREATE",objectId:"copy",path:"小說/Test/原稿.txt"},mr={kind:"VERIFIED_MIRROR_VERSION",id:"copy",intentKey:mk,path:mi.path},rk=digest(S.canonical(["V6_MIRROR_VERSION_RECEIPT",mk]));
 S.build(io,"v6_placement_intents").transaction(null,()=>({schema:1,scope:"v6_placement_intents",revision:0,binding:ms,rows:{[mk]:mi,[rk]:mr,["c".repeat(64)]:{key:"c".repeat(64),operation:"G2D_LEGACY_REPAIR",objectId:"repair",path:"小說/Test/修復.txt"}},receipts:{}}));io.setHead("v6_placement_binding",{digest:ms});
 const both=read(S,{...cfg,v6PlacementBinding:mb},env,true).artifactView;
 ok("placement version receipts read independently of transfer stage",both.mirrorReceipts.copy.receipt.id==="copy"&&both.receipts.stage.objectId==="stage");
 ok("reserved legacy repair object retained even without receipt",both.mirrorReceipts.repair.intent.operation==="G2D_LEGACY_REPAIR"&&both.mirrorReceipts.repair.receipt===null);
 ok("placement-only configuration retains version identity",read(S,{writerId:"writer",rootId:"root",v6PlacementBinding:mb},env,true).artifactView.mirrorReceipts.copy.intent.key===mk);
 ok("audit reuses exact already loaded placement snapshot without exposing it to normal calls",read(S,{...cfg,v6PlacementBinding:mb},env,true,true).placementRows[mk].key===mk&&both.placementRows===undefined);
 const as="v6_library_audit",aseal=v6LibraryAuditSeal(S,io,mb),ap={schema:1,binding:aseal,generation:"f".repeat(64),next:1,total:2,complete:false,ref:{id:"report",sha256:"e".repeat(64)},lastComplete:null};
 io.setHead(as,ap);io.setHead(as+"_binding",{digest:aseal});
 ok("sealed audit report scope separately recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.libraryAudit.verifiedBinding===true);
 heads.delete(as+"_binding");ok("partial audit seal stops inventory",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));heads.delete(as);
 const bs="v6_byte_audit",bseal=v6ByteAuditSeal(S,io,mb);io.setHead(bs+"_binding",{digest:bseal});io.setHead(bs,{schema:1,binding:bseal,sequence:0,cursor:null,ref:null});
 ok("fresh byte audit sealed control namespace independently recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.byteAudit.verifiedBinding===true);
 heads.delete(bs+"_binding");ok("unsealed fresh byte audit namespace rejected",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));heads.delete(bs);
 const workScope="v6_work_index_drive",workSeal=digest(S.canonical([mb.writerId,mb.rootId,mb.journalFolderId,"DRIVE"]));
 S.build(io,workScope).transaction(null,()=>({schema:1,scope:workScope,revision:0,binding:workSeal,dispatches:0,rows:{},receipts:{}}));io.setHead(workScope+"_binding",{digest:workSeal});
 ok("sealed work index separately recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.workDrive.verifiedBinding===true);
 ok("absent optional mirror work index grants no exclusion",!read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.workMirror);
 heads.delete(workScope+"_binding");ok("partial work index seal stops inventory",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));io.setHead(workScope+"_binding",{digest:workSeal});
 const nb={writerId:"writer",rootId:"root",folderId:"native",journalFolderId:"nativejournal"},ns=digest(S.canonical(nb)),nk="c".repeat(64),nr={key:nk,phase:"COPY_OBSERVED",sourceId:"source",objectId:"nativecopy",sourceVersion:"1",copyVersion:"1"};
 S.build(io,"v6_native_copy").transaction(null,()=>({schema:1,scope:"v6_native_copy",revision:0,binding:ns,rows:{[nk]:nr},receipts:{}}));io.setHead("v6_native_copy_binding",{digest:ns});
 ok("native copy lineage reads from sealed native journal",read(S,{...cfg,v6NativeBinding:nb},env,true).artifactView.nativeReceipts.nativecopy.sourceId==="source");
 ok("missing native journal seal fails closed",fail(()=>read(S,{...cfg,v6NativeBinding:{...nb,folderId:"other"}},env,true)));
 const eb={writerId:"writer",rootId:"root",folderId:"evidence",journalFolderId:"evidencejournal"},es=digest(S.canonical(eb)),ek="d".repeat(64),er={key:ek,phase:"WRITE_INTENT",sourceId:"source",objectId:"evidencecopy"};
 S.build(io,"v6_native_evidence").transaction(null,()=>({schema:1,scope:"v6_native_evidence",revision:0,binding:es,rows:{[ek]:er},receipts:{}}));io.setHead("v6_native_evidence_binding",{digest:es});
 ok("evidence reserved ID retained even before verification",read(S,{...cfg,v6NativeEvidenceBinding:eb},env,true).artifactView.evidenceReceipts.evidencecopy.phase==="WRITE_INTENT");
 ok("wrong evidence binding stops inventory",fail(()=>read(S,{...cfg,v6NativeEvidenceBinding:{...eb,folderId:"other"}},env,true)));
 const rb={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"readingjournal"},rs=digest(S.canonical(rb)),rrk="e".repeat(64),rr={key:rrk,phase:"WRITE_INTENT",sourceId:"source",objectId:"readingcopy",authority:"DERIVED_ONLY"};
 S.build(io,"v6_reading").transaction(null,()=>({schema:1,scope:"v6_reading",revision:0,binding:rs,rows:{[rrk]:rr},receipts:{}}));io.setHead("v6_reading_binding",{digest:rs});
 ok("reading intent identity survives missing marker",read(S,{...cfg,v6ReadingBinding:rb},env,true).artifactView.readingReceipts.readingcopy.phase==="WRITE_INTENT");
 ok("reading seal required",fail(()=>read(S,{...cfg,v6ReadingBinding:{...rb,folderId:"other"}},env,true)));
 heads.delete("v6_transfer_binding");ok("lost seal blocks exclusion",fail(()=>read(S,cfg,env,true)));
 return tests;
}

/* V6 read-only claim snapshot and bounded provider catch-up check. */
function verifyV6ClaimFreshness(ledger,provider,core,artifactView,maxPages=4,mode="GLOBAL"){
 if(!["GLOBAL","PRIVATE_USER"].includes(mode))throw Error("V6_CLAIM_SCOPE_MODE");
 if(artifactView?.sharedNativePending>0)throw Error("V6_SHARED_NATIVE_UNKNOWN_COPY_REVIEW");
 if(!ledger||ledger.scope!=="user"||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.rosterRefreshRequired||typeof ledger.changeCursor!=="string"||!ledger.changeCursor||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>16)throw Error("V6_CLAIM_FRESHNESS_INPUT");
 // Full publication still requires an empty shared roster. A separately
 // marked private user-corpus observation never provides public authority.
 let cursor=null,seen=new Set(),pages=0,rosterIds=new Set();
 do{
  if(++pages>maxPages)throw Error("V6_CLAIM_ROSTER_DEFERRED");
  const r=provider.roster(cursor);
  if(!r||!Array.isArray(r.drives))throw Error("V6_CLAIM_ROSTER_UNVERIFIED");
  if(mode==="GLOBAL"&&r.drives.length)throw Error("V6_CLAIM_SHARED_SCOPE_REQUIRED");
  for(const d of r.drives){if(!d||typeof d.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(d.id)||rosterIds.has(d.id)||rosterIds.size>=2000)throw Error("V6_CLAIM_ROSTER_UNVERIFIED");rosterIds.add(d.id);}
  if(r.next!==null&&(typeof r.next!=="string"||!r.next||seen.has(r.next)))throw Error("V6_CLAIM_ROSTER_CURSOR");
  cursor=r.next;if(cursor)seen.add(cursor);
 }while(cursor);
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const identity=r=>[r.id,r.version,r.name,r.mime,r.parents,r.driveId||null,r.shortcut||null,r.originMeta||null];
 cursor=ledger.changeCursor;seen=new Set([cursor]);pages=0;
 do{
  if(++pages>maxPages)throw Error("V6_CLAIM_CHANGES_DEFERRED");
  const p=provider.changes("user",cursor);
  if(!p||!Array.isArray(p.items)||p.incomplete||p.rosterChanged)throw Error("V6_CLAIM_CHANGES_UNVERIFIED");
  for(const item of p.items){
   if(!item||!item.id||item.removed)throw Error("V6_CLAIM_INVENTORY_ADVANCED");
   const old=ledger.rows[item.id];
   if(old&&old.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(old.status)&&canonical(identity(old))===canonical(identity(item)))continue;
   const artifact=core.managedArtifact(item,artifactView);
   if(artifact&&artifact.status==="PRIVATE_REPLICA_VERIFIED")continue;
   throw Error("V6_CLAIM_INVENTORY_ADVANCED");
  }
  if(p.next){if(p.final||typeof p.next!=="string"||seen.has(p.next))throw Error("V6_CLAIM_CHANGE_CURSOR");cursor=p.next;seen.add(cursor);}
  else {if(typeof p.final!=="string"||!p.final)throw Error("V6_CLAIM_CHANGE_TERMINAL");return {inventoryRevision:ledger.revision,epoch:ledger.epoch,observedTerminal:p.final,sharedRosterEmpty:rosterIds.size===0,...(rosterIds.size?{privateUserScopeOnly:true,sharedRosterCount:rosterIds.size}: {})};}
 }while(true);
}

function novelV6ReadClaimSnapshotUnderLock_(held,mirrorBinding,auditPlacement=false,mode="GLOBAL"){
 if(auditPlacement&&mode!=="GLOBAL")throw Error("V6_CLAIM_AUDIT_SCOPE");
 if(typeof held!=="function"||held()!==true)throw Error("V6_CLAIM_LOCK");
 const c=nsRuleInventoryConfig_(),cfg=c.cfg,props=PropertiesService.getScriptProperties(),base=novelV5PrivateIO_(cfg.folderId,cfg.writerId);
 if(props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal||!mirrorBinding||mirrorBinding.rootId!==cfg.rootId||mirrorBinding.writerId!==cfg.writerId)throw Error("V6_CLAIM_STORAGE_BINDING");
 const m=novelV5Call_("drive",()=>Drive.Files.get(cfg.folderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(cfg.folderId,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
 if(!m||m.id!==cfg.folderId||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_CLAIM_PRIVATE_INVENTORY");
 const artifact=nsV6InventoryArtifactView_(cfg,true,auditPlacement);cfg.verifiedArtifactBindings=artifact.verified;
 const core=createRuleCore(),api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 const provider=c.core.provider(api,cfg),io={...base,lock:fn=>{if(!held())throw Error("V6_CLAIM_LOCK");return fn();},head:k=>base.head("RULE_UPGRADE_"+k),setHead:()=>{throw Error("V6_CLAIM_READ_ONLY");},put:()=>{throw Error("V6_CLAIM_READ_ONLY");}};
 return NovelV5InventoryRuntime.withStore(NovelV5Store,io,store=>{
  const loaded=store.load();if(!loaded)throw Error("V6_CLAIM_LEDGER_MISSING");
  const ledger=loaded.state,check=()=>{if(!held()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal||JSON.stringify(io.head("inventory_user"))!==JSON.stringify(loaded.ptr))throw Error("V6_CLAIM_SNAPSHOT_CHANGED");artifact.recheck();const observation=verifyV6ClaimFreshness(ledger,provider,core,artifact.artifactView,4,mode);artifact.recheck();return observation;};
  const observed=check();return {ledger,artifactView:artifact.artifactView,binding:mirrorBinding,observed,recheck:check,catalogIdentity:{inventory:loaded.ptr,artifactPins:artifact.catalogPins,epoch:ledger.epoch},inventoryShards:loaded.manifest.shards.map(r=>r.sha256),diffInventory:(previous,maxBuckets,maxIds)=>{if(!held())throw Error("V6_CLAIM_LOCK");return store.diffRows(previous,loaded,maxBuckets,maxIds);},...(auditPlacement?{placementRows:artifact.placementRows}:{})};
 },true);
}

function testV6ClaimFreshness(verify,core){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const item={id:"doc",version:"1",name:"原件.txt",mime:"text/plain",parents:["src"],epoch:"e"},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,changeCursor:"c",rows:{doc:item}};
 const env={roster:()=>({drives:[],next:null}),changes:()=>({items:[],next:null,final:"c2"})};
 const run=(p=env,l=ledger,v=null,max=4)=>verify(l,p,core,v,max);
 ok("zero shared roster plus terminal change replay",run().observedTerminal==="c2");
 ok("new shared drive blocks user-only claims",fails(()=>run({...env,roster:()=>({drives:[{id:"new"}],next:null})})));
 ok("changed or removed source invalidates snapshot",fails(()=>run({...env,changes:()=>({items:[{...item,version:"2"}],final:"c2"})}))&&fails(()=>run({...env,changes:()=>({items:[{id:"doc",removed:true}],final:"c2"})})));
 ok("identical provider event does not block",run({...env,changes:()=>({items:[{...item,epoch:undefined}],final:"c2"})}).observedTerminal==="c2");
 ok("pagination cycle and missing terminal rejected",fails(()=>run({...env,changes:()=>({items:[],next:"c"})}))&&fails(()=>run({...env,changes:()=>({items:[]})})));
 ok("bounded pagination defers not silently succeeds",fails(()=>run({...env,changes:()=>({items:[],next:"more"})},ledger,null,1)));
 ok("incomplete snapshot cannot be used",fails(()=>run(env,{...ledger,complete:false})));
 const k="a".repeat(64),stage={id:"stage",name:"backup",version:"1",mime:"text/plain",parents:["raw"],originMeta:{ownedByMe:true,shared:false,trashed:false,size:"2",tags:{novelV6Writer:"writer",novelV6Intent:k}}},view={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage:{status:"PRIVATE_VERIFIED",key:k,objectId:"stage",sourceId:"doc",sourceVersion:"1",destinationVersion:"1",name:"backup",mime:"text/plain",bytes:2,sha256:k,representation:"RAW"}}};
 ok("verified new private replica does not stale independent claims",run({...env,changes:()=>({items:[stage],final:"c2"})},ledger,view).observedTerminal==="c2");
 ok("unverified or modified private replica must be inventoried",fails(()=>run({...env,changes:()=>({items:[stage],final:"c2"})}))&&fails(()=>run({...env,changes:()=>({items:[{...stage,version:"2"}],final:"c2"})},ledger,view)));
 return out;
}


/* novel_sync_v5/apps_script_rule_routes.gs */
function novelV6ReadScopePolicy_(held,initialize){
 // Caller owns the single script writer lock; no nested lock or trigger.
 if(typeof held!=="function"||held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
 const props=PropertiesService.getScriptProperties(),binding=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null");
 if(!binding||binding.writerId!==ScriptApp.getScriptId())throw Error("V6_SCOPE_WRITER_REQUIRED");
 const key="NOVEL_V6_PUBLIC_SCOPE_SEAL";
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={
  held,meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
  ownerOnly:id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:id=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=blob.getBytes();if(bytes.length>1048576)throw Error("V6_SCOPE_POLICY_SIZE");return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>JSON.parse(props.getProperty(key)||"null"),
  setSeal:s=>{if(!held())throw Error("V6_SCOPE_LOCK_REQUIRED");props.setProperty(key,JSON.stringify(s));}
 };
 const current=createV6ScopeAuthority().readSealedPolicy(io,binding,initialize===true);
 if(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")===null||JSON.stringify(JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")))!==JSON.stringify(binding))throw Error("V6_SCOPE_BINDING_CHANGED");
 return current;
}

/* V6 independent sealed route reader; no installation or authority changes. */
function readV6SealedRouteTable(read,core,io,binding,initialize=false){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 if(typeof io.held!=="function"||io.held()!==true||!binding||binding.writerId!==io.writerId())throw Error("V6_ROUTE_WRITER_LOCK");
 const prior=io.getSeal();
 if(!prior&&initialize!==true)throw Error("V6_ROUTE_SEAL_MISSING");
 if(prior&&initialize===true)throw Error("V6_ROUTE_ALREADY_INITIALIZED");
 if(prior&&prior.writerId!==binding.writerId)throw Error("V6_ROUTE_SEAL_WRITER");
 const current=read({
  meta:k=>{const m=io.meta(k);if(io.ownerOnly(k)!==true)throw Error("V6_ROUTE_PRIVATE_PERMISSIONS");return m;},
  read:k=>{const r=io.read(k);if(!r||typeof r.text!=="string"||r.digest!==io.digestText(r.text))throw Error("V6_ROUTE_DIGEST");return r;}
 },core,binding,prior);
 const seal={...current.seal,writerId:binding.writerId};
 if(io.held()!==true||canonical(io.getSeal())!==canonical(prior))throw Error("V6_ROUTE_SEAL_RACE");
 if(!prior||canonical(prior)!==canonical(seal)){
  io.setSeal(seal);
  if(canonical(io.getSeal())!==canonical(seal))throw Error("V6_ROUTE_SEAL_READBACK");
 }
 return {...current,seal};
}

function novelV6ReadRouteTable_(held,initialize){
 if(typeof held!=="function"||held()!==true)throw Error("V6_ROUTE_WRITER_LOCK");
 const props=PropertiesService.getScriptProperties(),name="NOVEL_V6_ROUTE_TABLE_BINDING",w=v6EffectivePrivateControl(props,name,ScriptApp.getScriptId()),b=w.binding,key="NOVEL_V6_ROUTE_TABLE_SEAL";
 if(w.active&&initialize===true)throw Error("V6_CONTROL_ALREADY_ACTIVE");
 if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_ROUTE_WRITER");
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const current=readV6SealedRouteTable(readReviewedRouteTable,createRuleCore(),{
  held,writerId:()=>ScriptApp.getScriptId(),
  meta:k=>v6CheckPrivateControlFolder(w,novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}))),
  ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:k=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=b.getBytes();if(bytes.length>1048576)throw Error("V6_ROUTE_SIZE");return {text:b.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>w.active?w.active.routeSeal:JSON.parse(props.getProperty(key)||"null"),setSeal:v=>{if(!held()||w.active)throw Error("V6_ROUTE_WRITER_LOCK");props.setProperty(key,JSON.stringify(v));}
 },b,initialize===true);
 if(!w.current()||held()!==true||w.active&&NovelV5Store.canonical(current.seal)!==NovelV5Store.canonical(w.active.routeSeal))throw Error("V6_ROUTE_BINDING_CHANGED");
 return current;
}

function testV6SealedRoutes(make,read,core){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const binding={fileId:"routes",controlFolderId:"control",writerId:"writer"};
 function fixture(){let f={seal:null,held:true,approved:true,version:"1",table:{schema:1,revision:1,rules:[]},wrongDigest:false};const data=()=>JSON.stringify(f.table);
  f.io={held:()=>f.held,writerId:()=>"writer",getSeal:()=>f.seal,setSeal:s=>{f.seal=s;},meta:k=>({id:k,version:f.version,name:k==="routes"?"NOVEL_RULE_ROUTES.json":"control",mimeType:k==="routes"?"application/json":"application/vnd.google-apps.folder",parents:k==="routes"?["control"]:["root"],ownedByMe:true,shared:false,trashed:false,size:String(data().length)}),ownerOnly:()=>f.approved,read:()=>({text:data(),bytes:data().length,digest:f.wrongDigest?"f".repeat(64):hash(data())}),digestText:hash};
  f.run=(init=false)=>make(read,core,f.io,binding,init);return f;}
 ok("first route seal requires explicit initialization",()=>{let f=fixture();return fails(()=>f.run())&&f.run(true).seal.revision===1&&fails(()=>f.run(true));});
 ok("new approved route revision read and seal without reinstall",()=>{let f=fixture();f.run(true);f.table.revision=2;f.version="2";return f.run().seal.revision===2&&f.seal.revision===2;});
 ok("rollback or same revision changed content blocked",()=>{let f=fixture();f.run(true);f.table.revision=2;f.run();f.table.revision=1;if(!fails(()=>f.run()))return false;f.table.revision=2;f.table.note="different";return fails(()=>f.run());});
 ok("missing seal after initialization never silently accepted",()=>{let f=fixture();f.run(true);f.seal=null;return fails(()=>f.run());});
 ok("owner-only permissions and actual bytes digest required",()=>{let f=fixture();f.approved=false;if(!fails(()=>f.run(true)))return false;f.approved=true;f.wrongDigest=true;return fails(()=>f.run(true));});
 ok("no writer lock or seal persistence failure stops",()=>{let f=fixture();f.held=false;if(!fails(()=>f.run(true)))return false;f.held=true;f.io.setSeal=()=>{};return fails(()=>f.run(true));});
 return tests;
}


/* novel_sync_v5/scope_authority.js */
/* Reusable publication policy. No live grants configured here.
 * Policy and evidence must come from trusted owner-controlled storage and adapters.
 * A model, filename, quoted declaration or root placement cannot authorize publication.
 */
var NovelV5Authority=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var str=x=>typeof x==='string'&&x.length>0;
function issue(V,registry,policy,source,classification,rep,e){
 V.validate(registry);var key=V.key(source);
 function deny(reason){return {status:'PRIVATE_PENDING',reason};}
 if(!policy||policy.schema!==1||!Number.isSafeInteger(policy.revision)||!Array.isArray(policy.rules)||!e||!rep||!hash(rep.sha256)||!str(rep.label)||!str(rep.mime)||!str(source.version))return deny('POLICY_OR_EVIDENCE_MISSING');
 if(!classification||!['IDENTIFIED','NEW_PROJECT'].includes(classification.status))return deny('CLASSIFICATION_UNRESOLVED');
 var target=classification.projectId?'project:'+classification.projectId:'new:'+String(classification.title||'').normalize('NFKC').trim().toLowerCase();
 if(classification.projectId&&!registry.projects.some(p=>p.id===classification.projectId))return deny('PROJECT_UNKNOWN');
 if(!classification.projectId&&!classification.title)return deny('PROJECT_UNKNOWN');
 if(e.liveVerified!==true||e.key!==key||e.version!==source.version||e.digest!==rep.sha256||e.label!==rep.label||e.mime!==rep.mime||e.scope!=='creative'||e.derived||e.privateData||e.credentials||e.thirdPartyOriginal)return deny('LIVE_SOURCE_OR_SCOPE_UNVERIFIED');
 if(!e.screening||e.screening.passed!==true||e.screening.sha256!==rep.sha256||e.screening.label!==rep.label||e.screening.mime!==rep.mime)return deny('SCREENING_UNVERIFIED');
 if(e.ancestryVerified!==true||!Array.isArray(e.ancestors))return deny('ANCESTRY_UNVERIFIED');
 var denied=policy.rules.some(r=>r.effect==='deny'&&r.provider===source.provider&&r.scope===source.scope&&(r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId)));
 if(denied)return deny('EXPLICIT_DENY');
 var matches=policy.rules.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&r.provider===source.provider&&r.scope===source.scope&&
  (r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId))&&Array.isArray(r.targets)&&r.targets.includes(target)&&
  Array.isArray(r.mimes)&&r.mimes.includes(rep.mime)&&(!r.maxBytes||rep.bytes<=r.maxBytes));
 // Same hash already in the correct public project can be verified without a new public write.
 // It is not an authorization to publish other representations, changed bytes or metadata.
 if(matches.length!==1)return deny(matches.length?'AMBIGUOUS_POLICY':'NO_APPROVED_SCOPE');
 return {status:'GRANT_ISSUED',grant:{allowed:true,key,version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,target,registryRevision:registry.revision,policyRevision:policy.revision,ruleId:matches[0].id}};
}
return {issue};
})();

/* V6 adaptation: continuing owner scope -> exact fresh grant. Historical V5 authority remains available. */
// Non-text publication requires an explicit review of the exact immutable
// source version and exported/downloaded bytes. A folder grant alone is never
// sufficient, and a changed image or regenerated DOCX must be reviewed again.
function v6ExactBinaryType59(representation,mime){
 const docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 return representation==="NATIVE_DOCX"?mime===docx:representation==="RAW"&&["image/png","image/jpeg","image/gif","image/webp","image/svg+xml","application/pdf",docx,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.openxmlformats-officedocument.presentationml.presentation","application/zip","application/x-zip-compressed","application/octet-stream"].includes(mime);
}
function v6ExactBinaryReview59(rule,stage,metadataOnly=false){
 if(!rule||rule.effect!=="allow"||rule.privateDataScopeApproved!==true||!stage||!v6ExactBinaryType59(stage.representation,stage.mime)||!Array.isArray(rule.exactBinaryReviews))return null;
 const matches=rule.exactBinaryReviews.filter(r=>r.sourceId===stage.sourceId&&r.sourceVersion===stage.sourceVersion&&r.path===stage.path&&r.representation===stage.representation&&r.mime===stage.mime&&r.contentReviewed===true&&r.privateDataReviewed===true&&r.thirdPartyRightsReviewed===true&&r.metadataReviewed===true&&r.bytes<=rule.maxBytes&&(!metadataOnly?r.bytes===stage.bytes&&r.sha256===stage.sha256:stage.bytes===undefined||r.bytes===stage.bytes));
 return matches.length===1?matches[0]:null;
}

function createV6ScopeAuthority(){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.length<=1800&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 const safeDestination=x=>path(x)&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)|credential|password|secret|api[_ -]?key|oauth|憑證|帳密/i.test(x);
 const nativeKeys=["RAW","NATIVE_TEXT","NATIVE_DOCX"];
 function validate(p){
  if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>2000)throw Error("V6_SCOPE_POLICY");
  const seen=new Set();
  for(const r of p.rules){
   if(!r||!id(r.id)||seen.has(r.id)||!["allow","deny"].includes(r.effect)||!["file","folder"].includes(r.kind)||!id(r.sourceId)||typeof r.descendants!=="boolean"||r.kind==="file"&&r.descendants)throw Error("V6_SCOPE_RULE");
   seen.add(r.id);
   if(r.effect==="deny")continue;
   if(r.conflictArchiveApproved!==undefined&&typeof r.conflictArchiveApproved!=="boolean")throw Error("V6_SCOPE_CONFLICT_POLICY");
   if(r.exactBinaryReviews!==undefined){
    if(!Array.isArray(r.exactBinaryReviews)||r.exactBinaryReviews.length>1000)throw Error("V6_BINARY_REVIEW_LIST");
    const keys=new Set();
    for(const x of r.exactBinaryReviews){
     if(!x||Object.keys(x).sort().join(",")!==["sourceId","sourceVersion","path","representation","mime","bytes","sha256","contentReviewed","privateDataReviewed","thirdPartyRightsReviewed","metadataReviewed"].sort().join(",")||!id(x.sourceId)||!ver(x.sourceVersion)||!safeDestination(x.path)||!x.path.startsWith(r.destinationPrefix+"/")||!v6ExactBinaryType59(x.representation,x.mime)||!r.representations?.includes(x.representation)||!r.mimes?.includes(x.mime)||!Number.isSafeInteger(x.bytes)||x.bytes<1||x.bytes>r.maxBytes||!hash(x.sha256)||x.contentReviewed!==true||x.privateDataReviewed!==true||x.thirdPartyRightsReviewed!==true||x.metadataReviewed!==true||r.kind==="file"&&x.sourceId!==r.sourceId)throw Error("V6_BINARY_REVIEW_INVALID");
     const key=JSON.stringify([x.sourceId,x.sourceVersion,x.representation,x.path]);if(keys.has(key))throw Error("V6_BINARY_REVIEW_DUPLICATE");keys.add(key);
    }
   }
   if(r.ownerApproved!==true||r.futureAuthorContentApproved!==true||r.publicMetadataApproved!==true||r.authorRightsScopeApproved!==true||!id(r.projectId)||!id(r.lineId)||!id(r.routeKey)||!id(r.parentId)||typeof r.sourceName!=="string"||!r.sourceName||!safeDestination(r.destinationPrefix)||!Array.isArray(r.representations)||!r.representations.length||r.representations.some(x=>!nativeKeys.includes(x))||!Array.isArray(r.mimes)||!r.mimes.length||r.mimes.some(x=>typeof x!=="string"||!x||x.startsWith("application/vnd.google-apps."))||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<1||r.maxBytes>20*1024*1024)throw Error("V6_SCOPE_OWNER_APPROVAL");
  }
  return p;
 }
 function issue(policy,seal,stage,e){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  validate(policy);
  if(!seal||seal.revision!==policy.revision||!hash(seal.digest)||!stage||stage.authority!=="PRIVATE_STAGE_ONLY"||!id(stage.sourceId)||!ver(stage.sourceVersion)||!hash(stage.sha256)||!safeDestination(stage.path)||!nativeKeys.includes(stage.representation)||!Number.isSafeInteger(stage.bytes)||stage.bytes<0||typeof stage.mime!=="string")return deny("SOURCE_OR_POLICY");
  if(!e||e.liveVerified!==true||e.ancestryVerified!==true||e.sourceId!==stage.sourceId||e.sourceVersion!==stage.sourceVersion||e.sha256!==stage.sha256||e.bytes!==stage.bytes||e.mime!==stage.mime||e.representation!==stage.representation||e.path!==stage.path||e.provider!=="drive"||e.scope!=="user"||e.managedArtifact!==false||e.privateData!==false||e.credentials!==false||e.thirdPartyOriginal!==false||e.parallelPathApproved!==true||!Array.isArray(e.ancestors)||!e.ancestors.length&&(!id(e.rootId)||e.source?.parentId!==e.rootId||e.sourceId===e.rootId)||e.ancestors.some(x=>!x||!id(x.id)||!id(x.parentId)||typeof x.name!=="string")||new Set(e.ancestors.map(x=>x.id)).size!==e.ancestors.length||e.ancestors.some((x,i)=>i>0&&e.ancestors[i-1].parentId!==x.id)||!e.source||e.source.id!==stage.sourceId||e.source.version!==stage.sourceVersion||e.source.parentId!==(e.ancestors[0]?.id||e.rootId)||typeof e.source.name!=="string")return deny("LIVE_SOURCE_EVIDENCE");
  const s=e.screening;
  if(!s||s.passed!==true||s.sha256!==stage.sha256||s.mime!==stage.mime||s.representation!==stage.representation||s.bytes!==stage.bytes)return deny("SCREENING_REQUIRED");
  const r=e.route;
  if(!r||r.status!=="ROUTED"||r.authority!=="ROUTING_ONLY"||!Number.isSafeInteger(r.revision)||r.revision<1||!id(r.routeKey)||!id(r.projectId)||!id(r.lineId)||!(stage.path===r.path&&stage.representation===r.representation||stage.representation==="NATIVE_DOCX"&&r.representation==="NATIVE_TEXT"&&r.path.endsWith(".txt")&&stage.path===r.path.slice(0,-4)+".docx"))return deny("ROUTE_EVIDENCE");
  const match=x=>x.kind==="file"?x.sourceId===e.source.id:e.ancestors.some((a,i)=>a.id===x.sourceId&&(x.descendants||i===0));
  if(policy.rules.some(x=>x.effect==="deny"&&match(x)))return deny("EXPLICIT_DENY");
  const matches=policy.rules.filter(x=>{
   if(x.effect!=="allow"||!match(x)||x.projectId!==r.projectId||x.lineId!==r.lineId||x.routeKey!==r.routeKey||!stage.path.startsWith(x.destinationPrefix+"/")||!x.representations.includes(stage.representation)||!x.mimes.includes(stage.mime)||stage.bytes>x.maxBytes)return false;
   const a=x.kind==="file"?e.source:e.ancestors.find(a=>a.id===x.sourceId);
   return a.name===x.sourceName&&a.parentId===x.parentId;
  });
  if(matches.length!==1)return deny(matches.length?"AMBIGUOUS_SCOPE":"NO_APPROVED_SCOPE");
  const chosen=matches[0],binary=v6ExactBinaryType59(stage.representation,stage.mime);
  if(binary&&(s.kind!=="EXACT_BINARY_REVIEW"||!v6ExactBinaryReview59(chosen,stage)))return deny("EXACT_BINARY_REVIEW_REQUIRED");
  if(!binary&&s.kind==="EXACT_BINARY_REVIEW")return deny("SCREENING_REQUIRED");
  return {status:"GRANT_ISSUED",grant:{...(binary?{grantKind:"EXACT_REVIEW",contentReviewed:true}:{grantKind:"CONTINUING_SCOPE",futureAuthorContentApproved:true,automaticScreeningPassed:true}),explicitOwnerApproval:true,metadataReviewed:true,thirdPartyRightsReviewed:true,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,path:stage.path,sha256:stage.sha256,mime:stage.mime,bytes:stage.bytes,repository:policy.repository,branch:policy.branch,layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:policy.revision,policyDigest:seal.digest,scopeRuleId:chosen.id,routeRevision:r.revision,routeKey:r.routeKey}};
 }
 // A conflict edition is a different exact public destination, so a normal
 // continuing grant is insufficient. The owner must opt in within that scope.
 function issueConflict(policy,seal,stage,e,context,derivePath,digestText){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  const parent=issue(policy,seal,stage,e);
  if(!parent.grant)return parent;
  const chosen=policy.rules.find(r=>r.id===parent.grant.scopeRuleId);
  if(!chosen||chosen.conflictArchiveApproved!==true)return deny("CONFLICT_SCOPE_NOT_APPROVED");
  if(typeof derivePath!=="function"||typeof digestText!=="function"||!context||context.originalPath!==stage.path||context.sourceId!==stage.sourceId||context.sourceVersion!==stage.sourceVersion||context.representation!==stage.representation||context.sha256!==stage.sha256||context.bytes!==stage.bytes||context.mime!==stage.mime||context.originalBlob!==null&&!/^[a-f0-9]{40}$/.test(context.originalBlob||""))return deny("CONFLICT_CONTEXT");
  const target=derivePath(stage,digestText);
  if(!target||target!==context.archivePath||target===stage.path||!safeDestination(target)||!target.startsWith(chosen.destinationPrefix+"/")||target.slice(0,target.lastIndexOf("/"))!==stage.path.slice(0,stage.path.lastIndexOf("/")))return deny("CONFLICT_DESTINATION");
  const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
  const parentGrantDigest=digestText(canonical(parent.grant));if(!hash(parentGrantDigest))throw Error("V6_CONFLICT_GRANT_DIGEST");
  return {status:"GRANT_ISSUED",grant:{...parent.grant,grantKind:"CONTINUING_CONFLICT_SCOPE",path:target,originalPath:stage.path,originalBlob:context.originalBlob,conflictArchiveApproved:true,layer:"PARALLEL_CONFLICT_ONLY",parentGrantDigest}};
 }
 // Deliberate exact folder + version proof, digest and policy revision are
 // independent of the routing table. Owner-approved scope is not derived from text.
 function readPolicy(io,binding,previous){
  if(!binding||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId)throw Error("V6_SCOPE_BINDING");
  const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ver(String(m.version))&&!(typeof m.version==="number"&&!Number.isSafeInteger(m.version));
  function observe(){const root=io.meta(binding.folderId),f=io.meta(binding.fileId);if(!owner(root,binding.folderId)||root.mimeType!=="application/vnd.google-apps.folder"||!owner(f,binding.fileId)||f.name!=="NOVEL_V6_PUBLIC_SCOPE.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.folderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576||io.ownerOnly(binding.folderId)!==true||io.ownerOnly(binding.fileId)!==true)throw Error("V6_SCOPE_PRIVATE_CONTROL");return [String(root.version),String(f.version),Number(f.size)];}
  const before=observe(),raw=io.read(binding.fileId);
  if(!raw||typeof raw.text!=="string"||raw.bytes!==before[2]||!hash(raw.digest)||raw.digest!==io.digestText(raw.text)||JSON.stringify(before)!==JSON.stringify(observe()))throw Error("V6_SCOPE_READBACK");
  const policy=validate(JSON.parse(raw.text)),seal={fileId:binding.fileId,folderId:binding.folderId,revision:policy.revision,digest:raw.digest};
  if(previous&&(previous.fileId!==seal.fileId||previous.folderId!==seal.folderId||!hash(previous.digest)||!Number.isSafeInteger(previous.revision)||previous.revision>seal.revision||previous.revision===seal.revision&&previous.digest!==seal.digest))throw Error("V6_SCOPE_ROLLBACK_OR_REUSE");
  return {policy,seal,providerVersion:before[1]};
 }
 function readSealedPolicy(io,binding,initialize=false){
  if(typeof io.held!=="function"||io.held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
  const prior=io.getSeal();
  if(!prior&&initialize!==true)throw Error("V6_SCOPE_SEAL_MISSING");
  if(prior&&initialize===true)throw Error("V6_SCOPE_ALREADY_INITIALIZED");
  const current=readPolicy(io,binding,prior);
  // Check again in the same writer lock before accepting a higher revision.
  const check=io.getSeal();
  if(JSON.stringify(check)!==JSON.stringify(prior)||io.held()!==true)throw Error("V6_SCOPE_SEAL_CHANGED");
  if(!prior||prior.revision!==current.seal.revision||prior.digest!==current.seal.digest){
   io.setSeal(current.seal);
   const stored=io.getSeal();
   if(!stored||stored.fileId!==current.seal.fileId||stored.folderId!==current.seal.folderId||stored.revision!==current.seal.revision||stored.digest!==current.seal.digest)throw Error("V6_SCOPE_SEAL_READBACK");
  }
  return current;
 }
 return {validate,issue,issueConflict,readPolicy,readSealedPolicy};
}

function testV6ScopeAuthority(make){
 const A=make(),out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),prefix="小說/作品/01_章節/GEMINI_120章起",r={id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:true,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"],mimes:["text/plain","text/markdown","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],maxBytes:20*1024*1024};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[r]},seal={revision:1,digest:H};
 const stage={authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:prefix+"/121_正文_Gemini版.txt"};
 const e={liveVerified:true,ancestryVerified:true,sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:stage.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:"text/plain",representation:"RAW",bytes:12},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:2,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path:stage.path}};
 const issue=(p=policy,s=stage,x=e,z=seal)=>A.issue(p,z,s,x);
 test("owner continuing scope issues exact version grant",()=>issue().grant.sourceVersion==="7"&&issue().grant.grantKind==="CONTINUING_SCOPE"&&!issue().grant.contentReviewed);
 test("next chapter automatically eligible under same reviewed scope",()=>{let s={...stage,sourceId:"new",sourceVersion:"1",path:prefix+"/122_正文_Gemini版.txt"};let x={...e,sourceId:s.sourceId,sourceVersion:s.sourceVersion,path:s.path,source:{...e.source,id:s.sourceId,version:s.sourceVersion,name:"122_正文.txt"},route:{...e.route,path:s.path}};return issue(policy,s,x).grant.sourceId==="new";});
 test("new version uses same scope but fresh evidence",()=>issue(policy,{...stage,sourceVersion:"8"},{...e,sourceVersion:"8",source:{...e.source,version:"8"}}).grant.sourceVersion==="8");
 test("route alone cannot authorize",()=>issue({...policy,rules:[]}).grant===null);
 test("scope must expressly authorize future material",()=>fails(()=>issue({...policy,rules:[{...r,futureAuthorContentApproved:false}]})));
 test("explicit deny wins",()=>issue({...policy,rules:[r,{id:"denied",effect:"deny",kind:"file",sourceId:"src",descendants:false}]}).reason==="EXPLICIT_DENY");
 test("revoke stops new grant",()=>issue({...policy,revision:2,rules:[]},stage,e,{revision:2,digest:H}).grant===null);
 test("moved or renamed anchor refused",()=>issue(policy,stage,{...e,ancestors:[{...e.ancestors[0],name:"other"}]}).grant===null);
 test("managed copy not eligible",()=>issue(policy,stage,{...e,managedArtifact:true}).grant===null);
 test("different target line refused",()=>issue(policy,stage,{...e,route:{...e.route,lineId:"other"}}).grant===null);
 test("new version needs fresh bytes evidence",()=>issue(policy,{...stage,sourceVersion:"8"}).grant===null);
 test("private content or unverified rights stays private",()=>issue(policy,stage,{...e,privateData:true}).grant===null&&issue(policy,stage,{...e,thirdPartyOriginal:true}).grant===null);
 test("stale screen cannot authorize changed bytes",()=>issue(policy,{...stage,sha256:"b".repeat(64)},{...e,sha256:"b".repeat(64)}).grant===null);
 test("two matching grants remain ambiguous",()=>issue({...policy,rules:[r,{...r,id:"scope2"}]}).reason==="AMBIGUOUS_SCOPE");
 test("unclassified stage excluded",()=>issue(policy,{...stage,authority:"PRIVATE_UNCLASSIFIED_ONLY"}).grant===null);
 test("root file scope requires exact root evidence",()=>{const x={...e,rootId:"root",source:{...e.source,parentId:"root"},ancestors:[]},p={...policy,rules:[{...r,kind:"file",sourceId:"src",sourceName:e.source.name,parentId:"root",descendants:false}]};return issue(p,stage,x).grant?.sourceId==="src"&&issue(policy,stage,x).grant===null&&issue(p,stage,{...x,rootId:"other"}).grant===null&&issue(p,stage,{...x,rootId:undefined}).grant===null;});
 test("reviewed subtree descendants only",()=>{const x={...e,source:{...e.source,parentId:"sub"},ancestors:[{id:"sub",parentId:"folder",name:"Chapter"},...e.ancestors]};return issue(policy,stage,x).grant!==null&&issue({...policy,rules:[{...r,descendants:false}]},stage,x).grant===null;});
 const str=JSON.stringify(policy),folder={id:"control",version:"1",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false},file={...folder,id:"policy",name:"NOVEL_V6_PUBLIC_SCOPE.json",mimeType:"application/json",parents:["control"],size:String(str.length)};
 const io={meta:k=>k==="control"?folder:file,ownerOnly:()=>true,read:()=>({text:str,bytes:str.length,digest:H}),digestText:()=>H},binding={fileId:"policy",folderId:"control"};
 const read=A.readPolicy(io,binding,null);
 test("private policy seal and version verified",()=>read.seal.digest===H&&read.providerVersion==="1");
 test("rollback and reused revision denied",()=>fails(()=>A.readPolicy(io,binding,{...read.seal,revision:2}))&&fails(()=>A.readPolicy(io,binding,{...read.seal,digest:"b".repeat(64)})));
 test("public scope policy file rejected",()=>fails(()=>A.readPolicy({...io,ownerOnly:()=>false},binding,null)));
 let saved=null,held=true;const store={...io,held:()=>held,getSeal:()=>saved,setSeal:v=>{saved=JSON.parse(JSON.stringify(v));}};
 test("normal scope read fails if seal lost",()=>fails(()=>A.readSealedPolicy(store,binding)));
 test("one explicit initialization then repeated reads",()=>A.readSealedPolicy(store,binding,true).seal.digest===H&&A.readSealedPolicy(store,binding).seal.digest===H&&fails(()=>A.readSealedPolicy(store,binding,true)));
 test("scope write guard requires lock",()=>{held=false;const yes=fails(()=>A.readSealedPolicy(store,binding));held=true;return yes;});
 saved=null;test("failed seal persistence fails closed",()=>fails(()=>A.readSealedPolicy({...store,setSeal:()=>{}},binding,true)));
 const alt=prefix+"/121_正文_Gemini版_Drive異版_v7_aaaaaaaaaaaaaaaaaaaaaaaa.txt",ct={originalPath:stage.path,archivePath:alt,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,sha256:stage.sha256,bytes:stage.bytes,mime:stage.mime,originalBlob:"a".repeat(40)},opt={...policy,rules:[{...r,conflictArchiveApproved:true}]};
 const conflict=(p=opt,x=ct,z=e)=>A.issueConflict(p,seal,stage,z,x,()=>alt,()=>H);
 test("continuing grant alone does not authorize conflict editions",()=>conflict(policy).reason==="CONFLICT_SCOPE_NOT_APPROVED");
 test("opted in scope issues exact separate non Canon conflict grant",()=>{let g=conflict().grant;return g&&g.path===alt&&g.originalPath===stage.path&&g.layer==="PARALLEL_CONFLICT_ONLY"&&g.parentGrantDigest===H&&g.canonWrite===false;});
 test("substituted conflict path denied",()=>conflict(opt,{...ct,archivePath:prefix+"/other.txt"}).grant===null);
 test("revoked or stale source does not get conflict grant",()=>conflict({...opt,rules:[]}).grant===null&&conflict(opt,ct,{...e,sourceVersion:"8"}).grant===null);
 return out;
}

/* V6 live publication control: sealed policies + independent claims + verified stage + conservative text screening. */
function createV6PublicationControl(core,format,authority,placement,env,b){
 const canon=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canon).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canon(x[k])).join(",")+"}";
 const same=(a,z)=>canon(a)===canon(z),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const denied=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 if(!b||!id(b.rootId)||!id(b.folderId)||!id(b.writerId)||!Array.isArray(b.excludedIds)||b.excludedIds.some(x=>!id(x)))throw Error("V6_PUBLIC_CONTROL_BINDING");
 let snapshot=null,index=null,routeSeal=null;
 function locked(){if(env.held()!==true)throw Error("V6_PUBLIC_CONTROL_LOCK");}
 function checkedIndex(){
  locked();const r=env.readRoute();if(!r||!r.table||!r.seal||r.seal.revision!==r.table.revision)throw Error("V6_PUBLIC_ROUTE_REQUIRED");
  if(!snapshot){snapshot=env.readSnapshot();if(!snapshot||!snapshot.binding||snapshot.binding.rootId!==b.rootId||snapshot.binding.writerId!==b.writerId||typeof snapshot.recheck!=="function")throw Error("V6_PUBLIC_SNAPSHOT");}
  const fresh=snapshot.recheck();
  if(!fresh||fresh.sharedRosterEmpty!==true||fresh.inventoryRevision!==snapshot.ledger.revision||fresh.epoch!==snapshot.ledger.epoch)throw Error("V6_PUBLIC_CLAIM_FRESHNESS");
  if(!routeSeal||!same(routeSeal,r.seal)){index=env.buildIndex(core,format,snapshot.ledger,r.table,snapshot.binding,snapshot.artifactView);routeSeal=r.seal;}
  return index;
 }
 function metadataMatch(m,r){
  return m&&r&&m.id===r.id&&m.version===r.version&&m.name===r.name&&m.mime===r.mime&&same(m.parents,r.parents)&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&!denied.test(m.name)&&!b.excludedIds.includes(m.id)&&m.id!==b.folderId;
 }
 function observe(s){
  const ix=checkedIndex(),entry=ix.source(s.sourceId),claim=ix.claim(s.path,s);
  if(!entry||!claim)return null;
  const m=env.meta(s.sourceId),root=env.meta("root");
  if(!metadataMatch(m,entry.meta)||m.canDownload!==true||!root||root.id!==b.rootId||root.trashed!==false)return null;
  const marked=x=>Object.keys(x.appProperties||{}).some(k=>/^novel(?:V5|V6|Rule)/.test(k));
  if(marked(m)||core.managedArtifact(entry.meta,snapshot.artifactView))return null;
  const ancestors=[];
  for(const a of entry.ancestors){
   const v=env.meta(a.id);
   if(!metadataMatch(v,a)||marked(v)||v.id===snapshot.binding.mirrorId||!Array.isArray(v.parents)||v.parents.length!==1)return null;
   ancestors.push({id:v.id,parentId:v.parents[0],name:v.name});
  }
  if(ancestors.length?ancestors[ancestors.length-1].parentId!==b.rootId||m.parents[0]!==ancestors[0].id:!same(m.parents,[b.rootId])||m.id===b.rootId)return null;
  const control=env.privateControl(s.sourceId);
  if(!control||control.privateApproved!==true||!same(control.route,entry.route))return null;
  return {ix,entry,claim,m,ancestors,control};
 }
 function textScreen(s,bytes){
  // Only reviewed text lanes automatically screened. Binary formats and native
  // companion exports need independent content/attachment review; never infer
  // third-party rights or absence of all sensitive material from a regex.
  if(!["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"].includes(s.mime)||!["RAW","NATIVE_TEXT"].includes(s.representation))return false;
  if(!bytes||bytes.length!==s.bytes||env.digestBytes(bytes)!==s.sha256)return false;
  const text=env.decodeUtf8Exact(bytes);
  if(typeof text!=="string"||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))return false;
  return !/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-proj-|ghp_|github_pat_|AIza)[A-Za-z0-9_-]{16,}|(?:api[_ -]?key|access[_ -]?token|client[_ -]?secret|refresh[_ -]?token|password|密碼|密鑰|憑證)\s*[:=]\s*["']?[^\s"']{6,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i.test(text);
 }
 function stageBytes(s){
  const j=env.readReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.mime!==s.mime||j.sha256!==s.sha256||j.bytes!==s.bytes||!env.checkPrivateBinding())return null;
  const o=env.readPrivate(j.objectId),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==s.bytes||env.digestBytes(o.bytes)!==s.sha256)return null;
  return o.bytes;
 }
 function evidence(s){
  const o=observe(s);if(!o)return null;
  const scope=env.readScope(),bytes=stageBytes(s);
  if(!scope||!scope.policy||!scope.seal||!bytes)return null;
  const binary=v6ExactBinaryType59(s.representation,s.mime);
  if(binary?!scope.policy.rules.some(r=>v6ExactBinaryReview59(r,s)):!textScreen(s,bytes))return null;
  // These declarations derive from explicitly approved author-content scope;
  // they are not a claim that automatic screening can establish authorship.
  const e={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:s.sha256,bytes:s.bytes,mime:s.mime,representation:s.representation,path:s.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:o.m.id,version:o.m.version,name:o.m.name,parentId:o.m.parents[0]},rootId:b.rootId,ancestors:o.ancestors,screening:{passed:true,...(binary?{kind:"EXACT_BINARY_REVIEW"}:{}),sha256:s.sha256,mime:s.mime,representation:s.representation,bytes:s.bytes},route:o.entry.route};
  const g=authority.issue(scope.policy,scope.seal,s,e).grant;
  const rule=g&&scope.policy.rules.find(r=>r.id===g.scopeRuleId);
  if(!rule||rule.privateDataScopeApproved!==true||(binary?!v6ExactBinaryReview59(rule,s):rule.automaticTextScreeningApproved!==true))return null;
  const latest=env.meta(s.sourceId);
  if(!metadataMatch(latest,o.entry.meta)||latest.canDownload!==true||!same(latest.appProperties||{},o.m.appProperties||{}))return null;
  return {scope,e,g,rule,o};
 }
 function publicationGrant(s){const x=evidence(s);return x?x.g:null;}
 function claim(path,s){
  const x=evidence(s);
  if(!x||path!==s.path)return null;
  // Use only the exact rule that issued this grant, never another rule with
  // broader update rights. Both claim and grant are regenerated before write.
  return {...x.o.claim,managedUpdateApproved:x.rule.managedUpdateApproved===true,scopeRuleId:x.rule.id,scopeRevision:x.scope.seal.revision,scopeDigest:x.scope.seal.digest};
 }
 function sourceIdentityCurrent(s,m,c){const o=observe(s);return !!(o&&metadataMatch(m,o.entry.meta)&&same(c.route,o.entry.route));}
 function conflictGrant(s,ct){const x=evidence(s);return x?authority.issueConflict(x.scope.policy,x.scope.seal,s,x.e,ct,placement.conflictPath,env.digestText).grant:null;}
 function conflictClaim(s,ct){const o=observe(s);return o?o.ix.alternateClaim(s,ct,placement.conflictPath,env.digestText):null;}
 return {publicationGrant,claim,sourceIdentityCurrent,conflictGrant,conflictClaim};
}

function testV6PublicationControl(make,R,F,A,P,build){
 const out=[],ok=(n,f)=>{if(!f())throw Error(n);out.push(n)};
 const H="a".repeat(64),prefix="小說/Test/01_章節/GEMINI_120章起",path=prefix+"/121_章_Gemini版.txt",key="b".repeat(64),raw=[65,66],s={authority:"PRIVATE_STAGE_ONLY",sourceId:"doc",sourceVersion:"1",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:2,objectId:"stage",destinationVersion:"1",key};
 const b={writerId:"writer",rootId:"root",folderId:"raw",excludedIds:["raw","journal","mirror"]};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",ownedByMe:true,shared:false,trashed:false});
 const m={id:"doc",name:"121_章.txt",mime:"text/plain",version:"1",parents:["src"],epoch:"e",ownedByMe:true,shared:false,trashed:false,canDownload:true};
 const table={schema:1,revision:1,rules:[{key:"route",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 function fixture(atRoot=false){
  const source=atRoot?{...m,parents:["root"]}:m,routeTable=atRoot?{...table,rules:[{...table.rules[0],kind:"file",sourceId:"doc",sourceName:m.name,destination:path,layout:"plain",format:"raw"}].map(({firstChapter,...r})=>r)}:table;
  let f={live:{doc:{...source},src:folder("src","Gemini","root"),root:{id:"root",trashed:false}},text:"AB",receipt:{...s,status:"PRIVATE_VERIFIED",name:"rawstage"},scope:{schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,automaticTextScreeningApproved:true,privateDataScopeApproved:true,managedUpdateApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},fresh:true};
  if(atRoot)f.scope.rules=[{...f.scope.rules[0],kind:"file",sourceId:"doc",sourceName:m.name,parentId:"root",descendants:false}];
  const rows={doc:{...source},src:{...f.live.src},mirror:folder("mirror","小說","root")},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding={rootId:"root",writerId:"writer",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]};
  const route=R.resolve(routeTable,source,rows);
  const env={held:()=>true,readRoute:()=>({table:routeTable,seal:{revision:1,digest:H}}),readScope:()=>({policy:f.scope,seal:{revision:f.scope.revision,digest:H}}),readSnapshot:()=>({ledger,binding,artifactView:null,recheck:()=>f.fresh?{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"}:null}),buildIndex:build,meta:k=>f.live[k],privateControl:()=>({privateApproved:true,route}),readReceipt:()=>f.receipt,checkPrivateBinding:()=>true,readPrivate:()=>({meta:{id:"stage",version:"1",name:"rawstage",mime:"text/plain",ownedByMe:true,shared:false,trashed:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:raw}),digestBytes:()=>H,digestText:()=>H,decodeUtf8Exact:()=>f.text};
  f.control=make(R,F,A,P,env,b);return f;
 }
 ok("actual route and inventory plus exact receipt yield continuing grant",()=>{let f=fixture(),g=f.control.publicationGrant(s);return g&&g.sourceId==="doc"&&g.sha256===H&&f.control.claim(path,s).managedUpdateApproved===true;});
 ok("owner text screening opt-in required",()=>{let f=fixture();f.scope.rules[0].automaticTextScreeningApproved=false;return f.control.publicationGrant(s)===null;});
 ok("actual live source version and moved ancestor rejected",()=>{let f=fixture();f.live.doc.version="2";if(f.control.publicationGrant(s)!==null)return false;f=fixture();f.live.src.parents=["else"];return f.control.publicationGrant(s)===null;});
 ok("actual staged receipt mismatch rejected",()=>{let f=fixture();f.receipt.sha256=key;return f.control.publicationGrant(s)===null;});
 ok("credential-like content never automatically granted",()=>{let f=fixture();f.text="api_key = abcdefghijkl";return f.control.publicationGrant(s)===null;});
 ok("revocation after earlier grant prevents next grant",()=>{let f=fixture();if(!f.control.publicationGrant(s))return false;f.scope.rules=[];return f.control.publicationGrant(s)===null;});
 ok("managed source marker rejected even if not in old ledger",()=>{let f=fixture();f.live.doc.appProperties={novelV6Intent:key};return f.control.publicationGrant(s)===null;});
 ok("explicit conflict scope uses same real evidence and exact derived path",()=>{let f=fixture(),ct={originalPath:path,archivePath:P.conflictPath(s,()=>H),sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:H,bytes:2,mime:s.mime,originalBlob:null};return f.control.conflictGrant(s,ct).path===ct.archivePath&&f.control.conflictClaim(s,ct).conflict===false;});
 ok("root exact file live adapter issues grant only with exact scope",()=>{let f=fixture(true);if(f.control.publicationGrant(s)?.sourceId!=="doc")return false;f.scope.rules[0].kind="folder";return f.control.publicationGrant(s)===null;});
 ok("root exact file moved before publication is rejected",()=>{let f=fixture(true);f.live.doc.parents=["else"];return f.control.publicationGrant(s)===null;});
 ok("other MIME rule cannot lend managed update permission",()=>{let f=fixture(),r=f.scope.rules[0];r.managedUpdateApproved=false;f.scope.rules.push({...r,id:"other",mimes:["text/markdown"],managedUpdateApproved:true});return f.control.publicationGrant(s).scopeRuleId==="scope"&&f.control.claim(path,s).managedUpdateApproved===false;});
 return out;
}


function testV6ExactBinaryPublication59(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const H="a".repeat(64),Z="b".repeat(64),prefix="小說/P/02_設定",docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document",R=createRuleCore(),F=createV6FormatPolicy(),A=createV6ScopeAuthority(),P=createV6Placement();
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",ownedByMe:true,shared:false,trashed:false});
 function fixture(native=false){
  const name=native?"原始設定":"原圖.png",mime=native?"application/vnd.google-apps.document":"image/png",rep=native?"NATIVE_DOCX":"RAW",path=prefix+"/"+(native?name+".docx":name),raw=native?[80,75,3,4]:[137,80,78,71,13,10,26,10],stage={authority:"PRIVATE_STAGE_ONLY",sourceId:"doc",sourceVersion:"7",representation:rep,path,mime:native?docx:mime,sha256:H,bytes:raw.length,objectId:"stage",destinationVersion:"1",key:Z};
  const source={id:"doc",name,mime,version:"7",parents:["root"],epoch:"e",ownedByMe:true,shared:false,trashed:false,canDownload:true,originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{},...(native?{}:{size:String(raw.length)})}};
  const rule={key:"r",kind:"file",sourceId:"doc",parentId:"root",sourceName:name,destination:native?prefix+"/"+name+".txt":path,layout:"plain",format:native?"native_text":"raw",reviewed:true,projectId:"p",lineId:"l",edition:"parallel"},table={schema:1,revision:2,rules:[rule]},review={sourceId:"doc",sourceVersion:"7",path,representation:rep,mime:stage.mime,bytes:raw.length,sha256:H,contentReviewed:true,privateDataReviewed:true,thirdPartyRightsReviewed:true,metadataReviewed:true},grant={id:"g",effect:"allow",kind:"file",sourceId:"doc",parentId:"root",sourceName:name,descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,privateDataScopeApproved:true,automaticTextScreeningApproved:false,managedUpdateApproved:true,conflictArchiveApproved:false,projectId:"p",lineId:"l",routeKey:"r",destinationPrefix:prefix,representations:[rep],mimes:[stage.mime],maxBytes:1024,exactBinaryReviews:[review]};
  const f={source:{...source},policy:{schema:1,repository:"Secileya/Novel",branch:"main",revision:2,scopedRuntimeApproved:true,rules:[grant]},stage,raw,review,grant,table,receipt:{...stage,status:"PRIVATE_VERIFIED",name:"original"},bytes:raw,privateMeta:{id:"stage",version:"1",name:"original",mime:stage.mime,ownedByMe:true,shared:false,trashed:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:Z}}};
  const rows={doc:source,mirror:folder("mirror","小說","root")},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding={rootId:"root",writerId:"writer",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},snapshot={ledger,binding,artifactView:null,observed:{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"},recheck:()=>({sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"})};
  const route=R.resolve(table,source,rows),scope=()=>({policy:f.policy,seal:{revision:f.policy.revision,digest:H}}),env={held:()=>true,readRoute:()=>({table,seal:{revision:2,digest:H}}),readScope:scope,readSnapshot:()=>snapshot,buildIndex:buildV6ClaimIndex,meta:id=>id==="doc"?f.source:id==="root"?{id:"root",trashed:false}:rows[id],privateControl:()=>({privateApproved:true,route}),readReceipt:()=>f.receipt,checkPrivateBinding:()=>true,readPrivate:()=>({meta:f.privateMeta,bytes:f.bytes}),digestBytes:b=>b===raw?H:Z,digestText:()=>H,decodeUtf8Exact:()=>{throw Error("binary must not enter text decoder");}};
  f.control=createV6PublicationControl(R,F,A,P,env,{writerId:"writer",rootId:"root",folderId:"raw",excludedIds:["raw","mirror"]});
  f.jobs=()=>v6ScopedPublicationJobs58(table,scope(),snapshot,v6AutomaticDriveJobs(R,F,snapshot,table,[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:native?["NATIVE_TEXT","NATIVE_DOCX"]:["RAW"]}],[]).jobs);
  f.publish=()=>f.control.publicationGrant(stage);return f;
 }
 let f=fixture();ok("real dispatcher and live grant accept precisely reviewed PNG bytes",f.jobs().length===1&&f.jobs()[0].publicPlacementRequested&&f.publish()?.grantKind==="EXACT_REVIEW"&&f.publish()?.contentReviewed===true&&!f.publish()?.automaticScreeningPassed);
 ok("exact binary grant uses existing claim and update authority",f.control.claim(f.stage.path,f.stage)?.managedUpdateApproved===true);
 f=fixture(true);ok("native DOCX companion is independently reviewed and scheduled without widening text authority",f.jobs().length===2&&f.jobs().find(j=>j.representation==="NATIVE_DOCX").publicPlacementRequested&&!f.jobs().find(j=>j.representation==="NATIVE_TEXT").publicPlacementRequested&&f.publish()?.representation==="NATIVE_DOCX");
 f=fixture();f.grant.exactBinaryReviews=[];ok("folder or file rights alone cannot publish binary",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.sourceVersion="8";ok("new binary source version stays private until reviewed",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.sha256=Z;ok("metadata may schedule but different reviewed hash blocks final write",f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.bytes=f.raw.slice();ok("stage bytes independently reread and checked against exact hash",!f.publish());
 f=fixture();f.policy.rules.push({id:"deny",effect:"deny",kind:"file",sourceId:"doc",descendants:false});ok("deny overrides exact review in both stages",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.privateDataReviewed=false;ok("incomplete review fails closed",fail(f.jobs)&&!f.publish());
 f=fixture();f.grant.exactBinaryReviews.push({...f.review});ok("duplicate exact review rejected",fail(f.jobs));
 f=fixture();f.review.path=prefix+"/different.png";ok("different destination cannot borrow review",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.source.version="8";ok("source change after candidate blocks live grant",!f.publish());
 f=fixture();f.policy.rules=[];ok("revocation prevents queued binary from obtaining grant",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();ok("conflicting binary version cannot publish without separate conflict approval",!f.control.conflictGrant(f.stage,{originalPath:f.stage.path,archivePath:P.conflictPath(f.stage,()=>H),sourceId:"doc",sourceVersion:"7",representation:f.stage.representation,sha256:H,bytes:f.stage.bytes,mime:f.stage.mime,originalBlob:null}));
 return out;
}


/* novel_sync_v5/forward_git.js */
/* Main-branch candidate, exact attested path only. Uses GitHub Contents PUT
 * without update SHA (create-only) rather than exposing loose public blobs.
 * No force push, delete, overwrite, branch creation or Canon path. */
var NovelV5ForwardGit=(function(){
'use strict';
var h40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function build(env,approval){
 if(!approval||!h64(approval.sha256)||!h64(approval.pathSha256)||!Number.isSafeInteger(approval.bytes)||approval.bytes<1||approval.bytes>1048576||!['text/plain','text/markdown','application/json'].includes(approval.mime)||typeof approval.projectPath!=='string'||!approval.projectPath.startsWith('小說/')||approval.projectPath.split('/').length!==2||!approval.sourceId||!/^[A-Za-z0-9_-]{1,160}$/.test(approval.sourceId))throw Error('FORWARD_DESTINATION_APPROVAL');
 var prefix=approval.projectPath+'/來源原件/drive/user/'+approval.sourceId+'/'+approval.sha256+'/raw/';
 function check(p){if(!env.held()||typeof p!=='string'||!p.startsWith(prefix)||p.slice(prefix.length).length<1||p.slice(prefix.length).includes('/')||/[\\\u0000-\u001f\u007f]/.test(p)||p.split('/').some(s=>!s||s==='.'||s==='..')||env.digestText(p)!==approval.pathSha256)throw Error('FORWARD_PATH_NOT_APPROVED');}
 function head(){if(!env.held())throw Error('FORWARD_LOCK_REQUIRED');var h=env.provider.head();if(!h40(h))throw Error('FORWARD_HEAD_INVALID');return h;}
 function read(p){
  check(p);var commit=head(),entry=env.provider.locate(commit,p);if(!entry)return null;
  if(entry.type!=='blob'||entry.mode!=='100644'||!h40(entry.blob)||!Number.isSafeInteger(entry.bytes)||entry.bytes<0||entry.bytes>1048576)throw Error('FORWARD_DESTINATION_NOT_REGULAR_RAW');
  var b=env.provider.raw(entry),sha=env.digestBytes(b);if(b.length!==entry.bytes||env.gitSha(b)!==entry.blob||!h64(sha))throw Error('FORWARD_GIT_READBACK');
  return {bytes:b,sha256:sha,receiptId:'git:'+entry.blob,blob:entry.blob,commit,mode:entry.mode,path:p};
 }
 function createOnly(x,guard){
  check(x.path);
  if(typeof guard!=='function'||x.expectedAbsent!==true||!h40(x.expectedHead)||x.sha256!==approval.sha256||x.mime!==approval.mime||!x.bytes||x.bytes.length!==approval.bytes||env.digestBytes(x.bytes)!==approval.sha256)throw Error('FORWARD_BYTES_NOT_APPROVED');
  if(head()!==x.expectedHead||read(x.path))throw Error('FORWARD_DESTINATION_CHANGED');
  if(env.reserveReadback)env.reserveReadback();
  guard();check(x.path);if(head()!==x.expectedHead)throw Error('FORWARD_HEAD_CHANGED');
  // Contents API requires sha when updating; deliberately omit it. A concurrent
  // unrelated commit may be accepted, but a concurrent existing file must not be
  // overwritten. The provider's actual create-only behavior requires live tests.
  var r=env.gh('/contents/'+x.path.split('/').map(encodeURIComponent).join('/'),'put',{message:'V5 preserve approved source original',content:env.base64(x.bytes),branch:'main'});
  if(!r||!r.content||r.content.path!==x.path||r.content.sha!==env.gitSha(x.bytes)||!r.commit||!h40(r.commit.sha))throw Error('FORWARD_WRITE_RESPONSE_UNVERIFIED');
  var actual=read(x.path);
  if(!actual||actual.sha256!==approval.sha256||actual.bytes.length!==approval.bytes||actual.blob!==r.content.sha)throw Error('FORWARD_DESTINATION_READBACK_FAILED');
  return actual;
 }
 return {head,read,createOnly};
}
return {build};
})();

/* V6 adaptation: atomic expectedHeadOid GraphQL write candidate. Historical V5 writer unchanged. */
function createV6GitWriter(env,b){
 const h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const valid=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!b||b.repository!=="Secileya/Novel"||b.branch!=="main"||b.enabled!==true||b.ownerApproved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_GIT_WRITE_BINDING");
 const held=()=>{if(env.held()!==true)throw Error("V6_GIT_WRITER_LOCK");};
 function head(){held();const c=env.reader.head();if(!h40(c))throw Error("V6_GIT_HEAD");return c;}
 function entry(commit,path){held();if(!h40(commit)||!valid(path))throw Error("V6_GIT_PATH");const e=env.reader.locate(commit,path);if(e===null)return null;if(!e||e.commit!==commit||e.path!==path||e.mode!=="100644"||!h40(e.blob)||!Number.isSafeInteger(e.bytes)||e.bytes<0||e.bytes>b.maxBytes)throw Error("V6_GIT_ENTRY");return e;}
 function at(commit,path){
  const e=entry(commit,path);if(!e)return null;
  const bytes=env.raw(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob)throw Error("V6_GIT_RAW_READBACK");
  const sha256=env.digestBytes(bytes);if(!h64(sha256))throw Error("V6_GIT_SHA256");
  return {...e,bytes,sha256};
 }
 function readGit(path){const c=head(),r=at(c,path);if(head()!==c)throw Error("V6_GIT_READ_RACE");return r;}
 function pathHasHistory(path){if(!valid(path)||typeof env.history!=="function")throw Error("V6_GIT_HISTORY_REQUIRED");const c=head(),r=env.history(c,path);if(typeof r!=="boolean"||head()!==c)throw Error("V6_GIT_HISTORY_UNVERIFIED");return r;}
 function write(x,guard,mode){
  held();
  if(!x||!valid(x.path)||!h40(x.expectedHead)||!h64(x.sha256)||typeof x.mime!=="string"||x.mime.startsWith("application/vnd.google-apps.")||!x.bytes||!Number.isSafeInteger(x.bytes.length)||x.bytes.length>b.maxBytes||env.digestBytes(x.bytes)!==x.sha256||typeof guard!=="function")throw Error("V6_GIT_WRITE_REQUEST");
  const wanted=env.gitBlob(x.bytes);if(!h40(wanted))throw Error("V6_GIT_BLOB");
  if(mode==="CREATE"&&x.expectedAbsent!==true||mode==="UPDATE"&&(!h40(x.expectedBlob)||x.expectedBlob===wanted))throw Error("V6_GIT_WRITE_MODE");
  if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const prior=entry(x.expectedHead,x.path);
  if(mode==="CREATE"?prior!==null:!prior||prior.blob!==x.expectedBlob)throw Error("V6_GIT_DESTINATION_CHANGED");
  env.reserve(x.bytes.length);const contents=env.base64(x.bytes);
  if(typeof contents!=="string"||contents.length!==4*Math.ceil(x.bytes.length/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(contents))throw Error("V6_GIT_BASE64");
  // No loose public objects, no force push, no deletions. FileAddition is
  // replace-capable, so absence/old blob MUST be verified at expectedHead.
  // The provider atomically compares that same expectedHeadOid.
  if(guard(x,mode)!==true)throw Error("V6_GIT_FINAL_AUTHORITY");
  held();if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const input={branch:{repositoryNameWithOwner:b.repository,refName:"refs/heads/"+b.branch},expectedHeadOid:x.expectedHead,message:{headline:mode==="CREATE"?"V6 preserve approved source":"V6 update verified parallel source"},fileChanges:{additions:[{path:x.path,contents}]}};
  const response=env.commit(input);
  const oid=response&&response.oid;if(!h40(oid)||oid===x.expectedHead)throw Error("V6_GIT_WRITE_RESPONSE");
  const r=at(oid,x.path);
  if(!r||r.blob!==wanted||r.sha256!==x.sha256||r.bytes.length!==x.bytes.length)throw Error("V6_GIT_COMMIT_READBACK");
  const current=readGit(x.path);
  if(!current||current.blob!==wanted||current.sha256!==x.sha256)throw Error("V6_GIT_WRITE_HISTORICAL_REVIEW");
  return {...current,writeCommit:oid,previousCommit:x.expectedHead,previousBlob:prior?prior.blob:null};
 }
 return {head,readGit,readAt:at,inspectAt:entry,pathHasHistory,gitBlob:env.gitBlob,createOnly:(x,g)=>write(x,g,"CREATE"),updateOnly:(x,g)=>write(x,g,"UPDATE")};
}

function novelV6GitWriterFromGas_(binding,held,budget,token,reader){
 // Token is supplied by existing private runtime, never returned or logged.
 const digest=(algorithm,bytes)=>Utilities.computeDigest(algorithm,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const gitBlob=bytes=>digest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes)));
 function req(url,method,payload){
  if(held()!==true||typeof token()!=="string"||!token())throw Error("V6_GIT_RUNTIME_AUTH");
  const opts={method,headers:{Authorization:"Bearer "+token(),Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false};
  if(payload!==undefined){opts.contentType="application/json";opts.payload=JSON.stringify(payload);}
  const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,opts)),code=r.getResponseCode();
  budget.http(code,r.getAllHeaders());if(code!==200)throw Error("V6_GIT_HTTP_"+code);
  return JSON.parse(r.getContentText());
 }
 function raw(blob){const r=req("https://api.github.com/repos/Secileya/Novel/git/blobs/"+blob,"get");if(!r||r.sha!==blob||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(r.size!==bytes.length)throw Error("V6_GIT_BLOB_SIZE");return bytes;}
 return createV6GitWriter({held,reader,raw,gitBlob,history:(commit,path)=>{const r=req("https://api.github.com/repos/Secileya/Novel/commits?sha="+encodeURIComponent(commit)+"&path="+encodeURIComponent(path)+"&per_page=1","get");if(!Array.isArray(r)||r.some(x=>!x||!/^[a-f0-9]{40}$/.test(x.sha||"")))throw Error("V6_GIT_HISTORY_RESPONSE");return r.length>0;},digestBytes:b=>digest(Utilities.DigestAlgorithm.SHA_256,b),base64:b=>Utilities.base64Encode(b),reserve:n=>budget.reserve({fetch:12},3000),commit:input=>{
  const r=req("https://api.github.com/graphql","post",{query:"mutation V6Commit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}",variables:{input}});
  if(!r||r.errors&&r.errors.length||!r.data||!r.data.createCommitOnBranch||!r.data.createCommitOnBranch.commit)throw Error("V6_GIT_GRAPHQL_REJECTED");
  return r.data.createCommitOnBranch.commit;
 }},binding);
}

function testV6GitWriter(make){
 const checks=[],ok=(n,f)=>{if(!f())throw Error(n);checks.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),OLDH="b".repeat(64),G="c".repeat(40),OLD="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),OTHER="1".repeat(40),path="小說/作品/01_章節/121_正文.txt",raw=[1,2,3],old=[4,5,6];
 const b={repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:20*1024*1024};
 const x={path,expectedHead:C,expectedAbsent:true,bytes:raw,sha256:H,mime:"text/plain"};
 function fixture(existing=false){
  const f={head:C,tree:new Map([[C,existing?OLD:null]]),calls:0,held:true,grant:true,mode:"100644"};
  const env={held:()=>f.held,reader:{head:()=>f.head,locate:(c,p)=>{const blob=f.tree.get(c);return blob?{commit:c,path:p,mode:f.mode,blob,bytes:3}:null}},raw:sha=>sha===G?raw:old,gitBlob:bytes=>bytes[0]===1?G:OLD,digestBytes:bytes=>bytes[0]===1?H:OLDH,base64:()=>"AQID",reserve:()=>{},commit:i=>{f.calls++;f.input=i;if(i.expectedHeadOid!==f.head)throw Error("atomic conflict");f.tree.set(NEXT,G);f.head=NEXT;return {oid:NEXT}}};
  f.env=env;f.w=make(env,b);f.guard=()=>f.grant;return f;
 }
 ok("create-only exact commit and raw readback",()=>{let f=fixture(),r=f.w.createOnly(x,f.guard);return r.blob===G&&r.writeCommit===NEXT&&r.previousBlob===null&&f.input.expectedHeadOid===C&&f.input.fileChanges.additions[0].contents==="AQID"&&!f.input.fileChanges.deletions;});
 ok("existing path cannot be replaced by create",()=>{let f=fixture(true);return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("update checks exact old blob and expected head",()=>{let f=fixture(true),r=f.w.updateOnly({...x,expectedBlob:OLD},f.guard);return r.previousBlob===OLD&&r.blob===G&&f.tree.get(C)===OLD;});
 ok("wrong update baseline rejected",()=>{let f=fixture(true);return fails(()=>f.w.updateOnly({...x,expectedBlob:"2".repeat(40)},f.guard))&&f.calls===0;});
 ok("update never creates missing file",()=>{let f=fixture();return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("head race blocked at provider CAS",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{f.head=OTHER;return c(i)};return fails(()=>f.w.createOnly(x,f.guard))&&!f.tree.has(NEXT);});
 ok("late revocation no mutation",()=>{let f=fixture();f.grant=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("network lost response not blindly repeated",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{c(i);throw Error("lost")};return fails(()=>f.w.createOnly(x,f.guard))&&f.w.readGit(path).blob===G&&f.calls===1;});
 ok("readback tampering rejected",()=>{let f=fixture();f.env.raw=()=>old;return fails(()=>f.w.createOnly(x,f.guard));});
 ok("nonregular file rejected",()=>{let f=fixture(true);f.mode="120000";return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("path escape rejected",()=>{let f=fixture();return fails(()=>f.w.createOnly({...x,path:"小說/../AGENTS.md"},f.guard))&&f.calls===0;});
 ok("no lock no write",()=>{let f=fixture();f.held=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("20 MiB configured boundary accepts bytes with no normalization",()=>{let f=fixture(),n=20*1024*1024,bytes=new Uint8Array(n);bytes[0]=1;bytes[n-1]=255;f.env.base64=()=>("A".repeat(4*Math.ceil(n/3)-1)+"=");f.env.raw=()=>bytes;const c=f.env.reader.locate;f.env.reader.locate=(k,p)=>{const e=c(k,p);return e?{...e,bytes:n}:null};return f.w.createOnly({...x,bytes},f.guard).bytes.length===n;});
 ok("path history requires trusted pinned provider",()=>{let f=fixture();return fails(()=>f.w.pathHasHistory(path));});
 ok("path history queried at exact head and race rejected",()=>{let f=fixture();f.env.history=(c,p)=>c===C&&p===path;let yes=f.w.pathHasHistory(path);f.env.history=()=>{f.head=OTHER;return false;};return yes&&fails(()=>f.w.pathHasHistory(path));});
 return checks;
}

function createV6GitPlacementIO(env,journal,writer,privateIO,b){
 function held(){if(journal.isHeld()!==true)throw Error("V6_PLACEMENT_ADAPTER_LOCK");}
 function readPrivateStage(s){
  held();
  const j=env.readTransferReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.mime!==s.mime||j.bytes!==s.bytes||!privateIO.checkBinding(b))throw Error("V6_STAGE_JOURNAL_REQUIRED");
  const o=privateIO.readPrivate(j.objectId,b),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==j.bytes||privateIO.digestBytes(o.bytes)!==j.sha256)throw Error("V6_STAGE_READBACK");
  return {objectId:j.objectId,version:j.destinationVersion,key:j.key,privateVerified:true,bytes:o.bytes};
 }
 function verifyBaseline(old){held();const stage=readPrivateStage(old),r=writer.readAt(old.commit,old.path);return !!(r&&r.blob===old.blob&&r.sha256===old.sha256&&r.bytes.length===old.bytes&&env.gitBlob(stage.bytes)===old.blob);}
 function sourceCurrent(s){
  held();
  const m=privateIO.meta(s.sourceId),control=privateIO.control(s.sourceId,b);
  if(!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||m.canDownload!==true||!control||control.privateApproved!==true||!control.route)return false;
  const p=env.format.plan(m,control.route);
  return p.status==="PLANNED"&&p.representations.some(r=>r.key===s.representation&&r.mime===s.mime&&r.path===s.path)&&env.sourceIdentityCurrent(s,m,control)===true;
 }
 return {lock:journal.lock,publicationGrant:s=>{held();return env.publicationGrant(s);},claim:(p,s)=>{held();return env.claim(p,s);},readPrivateStage,sourceCurrent,head:writer.head,readGit:writer.readGit,pathHasHistory:writer.pathHasHistory,digestText:privateIO.digestText,digestBytes:privateIO.digestBytes,gitBlob:env.gitBlob,getIntent:journal.get,putIntent:journal.put,getBaseline:journal.getBaseline,recordBaseline:journal.recordBaseline,recordConflict:journal.recordConflict,conflictClaim:typeof env.conflictClaim==='function'?(s,x)=>{held();return env.conflictClaim(s,x);}:undefined,conflictGrant:typeof env.conflictGrant==='function'?(s,x)=>{held();return env.conflictGrant(s,x);}:undefined,verifyBaseline,reserve:()=>{held();env.reserve();},createGitOnly:writer.createOnly,updateGitOnly:writer.updateOnly};
}

function testV6GitPlacementIO(make,build,placement,journalFactory,S){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const path="小說/作品/章節/原稿.txt",H="a".repeat(64),H2="b".repeat(64),B="c".repeat(40),B2="d".repeat(40),C="e".repeat(40),C2="f".repeat(40),C3="1".repeat(40),raw1=[1,2,3],raw2=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 function fixture(){
  let f={head:C,tree:new Map([[C,null]]),raw:new Map([[B,raw1],[B2,raw2]]),version:"1",granted:true,calls:0,receipts:new Map(),objects:new Map(),heads:new Map(),seq:0,stages:new Map()};
  const storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const dg=b=>b[0]===1?H:H2,gb=b=>b[0]===1?B:B2;
  f.job=(v,b,h)=>{const key=digest(v),s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:v,representation:"RAW",path,mime:"text/plain",sha256:h,bytes:3,objectId:"stage"+v,destinationVersion:"1",key};const j={...s,status:"PRIVATE_VERIFIED",name:"原件"+v};f.receipts.set(key,j);f.stages.set(s.objectId,{meta:{id:s.objectId,version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:b});return s;};
  f.s1=f.job("1",raw1,H);f.s2=f.job("2",raw2,H2);
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init});
   const reader={head:()=>f.head,locate:(c,p)=>{const b=f.tree.get(c);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>f.raw.get(b),gitBlob:gb,digestBytes:dg,base64:b=>b[0]===1?"AQID":"BAUG",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const n=f.head===C?C2:C3;f.tree.set(n,i.fileChanges.additions[0].contents==="AQID"?B:B2);f.head=n;f.calls++;return {oid:n};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true,managedUpdateApproved:true};
   const io=make({readTransferReceipt:k=>f.receipts.get(k),publicationGrant:s=>f.granted?{...s,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1}:null,claim:()=>claim,format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:"text/plain",path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{}},j,writer,{checkBinding:()=>true,readPrivate:id=>f.stages.get(id),meta:id=>({id,version:f.version,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j,writer};
  };
  return f;
 }
 ok("integrated creation then reopened managed update and idempotent retry",()=>{const f=fixture();let x=f.open(true);if(placement.driveToGit(x.io,f.s1).status!=="CORRECT_LOCATION_VERIFIED")return false;f.version="2";x=f.open(false);if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;return f.calls===2&&f.tree.get(C2)===B&&f.tree.get(C3)===B2&&x.j.lock(()=>x.j.getBaseline(f.s2).sourceVersion)==="2";});
 ok("missing historical stage prevents replacement",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.stages.delete(f.s1.objectId);x=f.open(false);return fails(()=>placement.driveToGit(x.io,f.s2))&&f.calls===1;});
 ok("current stage modified prevents any publication",()=>{const f=fixture(),x=f.open(true);f.stages.get(f.s1.objectId).meta.version="9";return fails(()=>placement.driveToGit(x.io,f.s1))&&f.calls===0;});
 ok("source changed after staging blocks write",()=>{const f=fixture(),x=f.open(true);f.version="2";return placement.driveToGit(x.io,f.s1).status==="SOURCE_ADVANCED"&&f.calls===0;});
 ok("missing grant leaves existing file untouched",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.granted=false;x=f.open(false);return placement.driveToGit(x.io,f.s2).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.calls===1;});
 return tests;
}

/* V6 GAS wiring candidate: requires real owner-controlled evidence adapter. */
function novelV6BuildGitPlacementIO_(cfg,journal,privateIO,budget,token){
 // Production candidate uses only sealed control readers and provider evidence.
 // Tests may inject adapters into createV6GitPlacementIO, never this factory.
 if(!cfg||!cfg.git||!cfg.transfer||!cfg.placement)throw Error("V6_GIT_PLACEMENT_CONTROL");
 const control=novelV6PublicationControlFromGas_(cfg,journal,privateIO);
 const held=journal.isHeld;
 const reader=novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget),writer=novelV6GitWriterFromGas_(cfg.git,held,budget,token,reader);
 return createV6GitPlacementIO({
  readTransferReceipt:key=>novelV6ReadTransferReceiptUnderLock_(cfg.transfer,key,held),
  publicationGrant:s=>control.publicationGrant(s),claim:(p,s)=>control.claim(p,s),conflictGrant:typeof control.conflictGrant==='function'?(s,x)=>control.conflictGrant(s,x):undefined,conflictClaim:typeof control.conflictClaim==='function'?(s,x)=>control.conflictClaim(s,x):undefined,sourceIdentityCurrent:(s,m,c)=>control.sourceIdentityCurrent(s,m,c),
  format:createV6FormatPolicy(),gitBlob:writer.gitBlob,reserve:()=>budget.reserve({fetch:12,drive:8},3000)
 },journal,writer,privateIO,cfg.transfer);
}

function testV6ConflictGitPlacement(make,build,placement,journalFactory,S,authority){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const prefix="小說/作品/01_章節/GEMINI_120章起",path=prefix+"/121_正文_Gemini版.txt",H="a".repeat(64),OH="b".repeat(64),B="c".repeat(40),OB="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),raw=[1,2,3],old=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 const s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:3,objectId:"stage",destinationVersion:"1",key:"7".repeat(64)};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},seal={revision:1,digest:H};
 const evidence={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:H,bytes:3,mime:s.mime,representation:s.representation,path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:s.mime,representation:"RAW",bytes:3},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path}};
 function fixture(){
  let f={head:C,trees:new Map([[C,new Map([[path,OB]])]]),objects:new Map(),heads:new Map(),seq:0,calls:0,policy:JSON.parse(JSON.stringify(policy)),occupied:false};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const dg=b=>b[0]===1?H:OH,gb=b=>b[0]===1?B:OB;
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init}),reader={head:()=>f.head,locate:(c,p)=>{const b=f.trees.get(c)?.get(p);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>b===B?raw:old,gitBlob:gb,digestBytes:dg,base64:()=>"AQID",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const next=new Map(f.trees.get(f.head));for(const a of i.fileChanges.additions){if(a.path===path||next.has(a.path))throw Error("overwrite");next.set(a.path,B);}f.trees.set(NEXT,next);f.head=NEXT;f.calls++;if(f.lose)throw Error("lost");return {oid:NEXT};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:s.sourceId,representation:"RAW",path,conflict:false,parallelPathApproved:true},receipt={...s,status:"PRIVATE_VERIFIED",name:"stage"};
   const io=make({readTransferReceipt:k=>k===s.key?receipt:null,publicationGrant:()=>authority.issue(f.policy,seal,s,evidence).grant,claim:()=>claim,conflictGrant:(s,x)=>authority.issueConflict(f.policy,seal,s,evidence,x,placement.conflictPath,digest).grant,conflictClaim:(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:f.occupied,parallelPathApproved:true,conflictArchiveApproved:true}),format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:s.mime,path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{if(f.revoke)f.policy.rules[0].conflictArchiveApproved=false;}},j,writer,{checkBinding:()=>true,readPrivate:()=>({meta:{id:s.objectId,version:"1",name:"stage",mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}},bytes:raw}),meta:()=>({id:s.sourceId,version:s.sourceVersion,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j};
  };return f;
 }
 ok("actual scope writer placement and journal preserve both versions across invocations",()=>{let f=fixture(),x=f.open(true),r=placement.driveToGit(x.io,s);if(r.status!=="CONFLICT_ARCHIVED")return false;x=f.open(false);let q=placement.driveToGit(x.io,s);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.calls===1&&f.trees.get(NEXT).get(path)===OB&&f.trees.get(NEXT).get(r.archivePath)===B&&x.j.lock(()=>x.j.getBaseline(s))===null;});
 ok("scope opt out leaves original unchanged",()=>{let f=fixture();f.policy.rules[0].conflictArchiveApproved=false;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 ok("scope revoked at final boundary stops commit",()=>{let f=fixture();f.revoke=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.calls===0;});
 ok("lost atomic response recovers conflict with same durable intent",()=>{let f=fixture(),x=f.open(true);f.lose=true;let lost=fails(()=>placement.driveToGit(x.io,s));f.lose=false;return lost&&placement.driveToGit(f.open(false).io,s).status==="CONFLICT_ARCHIVED"&&f.calls===1;});
 ok("collision at alternate path claim blocks write",()=>{let f=fixture();f.occupied=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 return tests;
}

/* V6 provider-backed control wiring, not an installed trigger. */
function novelV6PublicationControlFromGas_(cfg,journal,privateIO){
 if(!cfg||!cfg.transfer||!cfg.placement||cfg.transfer.writerId!==cfg.placement.writerId||cfg.transfer.rootId!==cfg.placement.rootId||cfg.transfer.writerId!==ScriptApp.getScriptId())throw Error("V6_PUBLIC_CONTROL_CONFIG");
 const held=journal.isHeld,t=cfg.transfer,p=cfg.placement,props=PropertiesService.getScriptProperties();
 // Only known private control bindings are excluded. No folder-name inference.
 const route=JSON.parse(props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING")||"null"),scope=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null"),inventory=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
 if(!route||!scope||!inventory||[route.writerId,scope.writerId,inventory.writerId].some(x=>x!==t.writerId))throw Error("V6_PUBLIC_CONTROL_PRIVATE_BINDINGS");
 const excludedIds=v6RuntimeExcludedIds(cfg,inventory,props);
 const sameBytes=(a,z)=>a.length===z.length&&a.every((v,i)=>(v&255)===(z[i]&255));
 const decodeUtf8Exact=bytes=>{const s=Utilities.newBlob(bytes,"application/octet-stream").getDataAsString("UTF-8"),round=Utilities.newBlob(s,"text/plain").getBytes();return sameBytes(bytes,round)?s:null;};
 return createV6PublicationControl(createRuleCore(),createV6FormatPolicy(),createV6ScopeAuthority(),createV6Placement(),{
  held,readRoute:()=>novelV6ReadRouteTable_(held,false),readScope:()=>{const x=novelV6ReadScopePolicy_(held,false),live=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
   if(live?.scopedPublication58===true&&(!live.publicWritesEnabled||x.policy.scopedRuntimeApproved!==true))return null;
   return x;},readSnapshot:()=>novelV6ReadClaimSnapshotUnderLock_(held,p),buildIndex:buildV6ClaimIndex,
  meta:k=>privateIO.meta(k),privateControl:k=>privateIO.control(k,t),readReceipt:k=>novelV6ReadTransferReceiptUnderLock_(t,k,held),checkPrivateBinding:()=>privateIO.checkBinding(t),readPrivate:k=>privateIO.readPrivate(k,t),digestBytes:privateIO.digestBytes,digestText:privateIO.digestText,decodeUtf8Exact
 },{rootId:t.rootId,folderId:t.folderId,writerId:t.writerId,excludedIds:[...new Set(excludedIds)]});
}


/* novel_sync_v6/format_policy.js */
/* V6 new format policy. Pure planning and evidence gate; no I/O, no public grant, no production scheduling. Inputs must be trusted adapter observations, not document assertions. */
function createV6FormatPolicy(){
 const DOC="application/vnd.google-apps.document", RAW="RAW", DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document", hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s), version=s=>typeof s==="string"&&/^[0-9]{1,40}$/.test(s);
 const extMimes={txt:["text/plain"],md:["text/markdown","text/plain"],markdown:["text/markdown","text/plain"],json:["application/json","text/plain"],csv:["text/csv","text/plain"],tsv:["text/tab-separated-values","text/plain"],pdf:["application/pdf"],png:["image/png"],jpg:["image/jpeg"],jpeg:["image/jpeg"],webp:["image/webp"],gif:["image/gif"],svg:["image/svg+xml"],docx:[DOCX],xlsx:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],pptx:["application/vnd.openxmlformats-officedocument.presentationml.presentation"],zip:["application/zip","application/x-zip-compressed"]};
 const extension=s=>typeof s==="string"?(s.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase():undefined;
 const knownPath=s=>typeof s==="string"&&s.startsWith("小說/")&&s.split("/").every(p=>p&&p!=="."&&p!==".."&&!/[\\\u0000-\u001f]/.test(p));
 function plan(meta,route){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!meta.id||typeof meta.name!=="string"||typeof meta.mime!=="string"||meta.trashed===true)return hold("SOURCE_METADATA");
  if(!version(meta.version))return hold("SOURCE_VERSION_REQUIRED");
  if(!route||route.status!=="ROUTED"||route.authority!=="ROUTING_ONLY"||!knownPath(route.path))return hold("ROUTE_REQUIRED");
  const isDoc=meta.mime===DOC;
  if(meta.mime.startsWith("application/vnd.google-apps.")&&!isDoc)return hold("NATIVE_TYPE_REQUIRES_MAPPING");
  let reps,reading;
  if(isDoc){
   if(route.representation!=="NATIVE_TEXT"||!route.path.endsWith(".txt"))return hold("NATIVE_ROUTE_REVIEW");
   const stem=route.path.slice(0,-4);
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:route.path,method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:stem+".docx",method:"EXPORT"}];
   reading="NATIVE_DOCS_DERIVATIVE";
  }else{
   const e=extension(meta.name),m=extMimes[e];
   if(!m||!m.includes(meta.mime)&&meta.mime!=="application/octet-stream"||route.representation!==RAW||extension(route.path)!==e)return hold("RAW_FORMAT_REVIEW");
   reps=[{key:RAW,mime:meta.mime,path:route.path,method:"DOWNLOAD"}];
   reading=["txt","md","markdown","json","csv","tsv","docx"].includes(e)?"FORMATTED_DERIVATIVE":"NATIVE_VIEW_OR_INDEX";
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",representations:reps,requiredNativeEvidence:isDoc?["nativeOriginal","textStructure","attachments","revisionCoverage"]:[],reading,readingAuthority:"DERIVED_ONLY",writes:[]};
 }
 function planPrivate(meta){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(meta.id)||!version(meta.version)||meta.trashed!==false||typeof meta.mime!=="string"||typeof meta.name!=="string")return hold("SOURCE_METADATA");
  const base="PRIVATE/"+meta.id+"/"+meta.version+"/";
  let reps,requiredNativeEvidence=[];
  if(meta.mime===DOC){
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:base+"text.txt",method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:base+"document.docx",method:"EXPORT"}];
   requiredNativeEvidence=["nativeOriginal","textStructure","attachments","revisionCoverage"];
  }else{
   if(meta.mime.startsWith("application/vnd.google-apps.")||!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(meta.mime))return hold("PRIVATE_NATIVE_OR_MIME_REVIEW");
   const ext=extension(meta.name),safe=ext&&ext.length<=12?ext:"bin";
   reps=[{key:RAW,mime:meta.mime,path:base+"raw."+safe,method:"DOWNLOAD"}];
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",privateOnly:true,representations:reps,requiredNativeEvidence,reading:"NOT_CLASSIFIED",writes:[]};
 }
 function verify(p,observations,nativeEvidence,claims){
  if(!p||p.status!=="PLANNED"||p.privateOnly===true||!Array.isArray(observations)||!Array.isArray(claims))return {status:"REVIEW_REQUIRED",complete:false};
  const problems=[];
  for(const rep of p.representations){
   const o=observations.filter(x=>x&&x.key===rep.key),c=claims.filter(x=>x&&x.path===rep.path);
   if(c.length!==1||c[0].sourceId!==p.sourceId||c[0].representation!==rep.key||c[0].conflict!==false)problems.push(rep.key+":DESTINATION_CLAIM_REQUIRED");
   if(o.length!==1){problems.push(rep.key+":OBSERVATION_REQUIRED");continue;}
   const x=o[0];
   if(x.sourceId!==p.sourceId||x.sourceVersionBefore!==p.sourceVersion||x.sourceVersionAfter!==p.sourceVersion||x.mime!==rep.mime||x.path!==rep.path||!hash(x.sourceSha256)||x.sourceSha256!==x.destinationSha256||!Number.isSafeInteger(x.sourceBytes)||x.sourceBytes<0||x.sourceBytes!==x.destinationBytes||x.destinationReadbackVerified!==true||x.destinationLocationVerified!==true)problems.push(rep.key+":PROOF_MISMATCH");
  }
  if(p.requiredNativeEvidence.length){
   const n=nativeEvidence||{};
   if(n.sourceId!==p.sourceId||n.sourceVersion!==p.sourceVersion)problems.push("NATIVE_EVIDENCE_IDENTITY");
   for(const k of p.requiredNativeEvidence){
    const e=n[k];
    if(!e||e.verified!==true||!hash(e.evidenceSha256)||!(k==="revisionCoverage"?["AVAILABLE_REVISIONS_CAPTURED","PROVIDER_LIMIT_DOCUMENTED"].includes(e.status):k==="attachments"?["CAPTURED","NONE_VERIFIED"].includes(e.status):e.status==="VERIFIED"))problems.push(k+":EVIDENCE_REQUIRED");
   }
  }
  return {status:problems.length?"PARTIAL":"REPRESENTATIONS_VERIFIED",complete:problems.length===0,problems,overall:"PARTIAL",reading:"NOT_VERIFIED",authority:"NO_PUBLICATION"};
 }
 return {plan,planPrivate,verify};
}

function runV6FormatTests(make){
 const f=make(), tests=[], check=(name,v)=>{if(!v)throw Error(name);tests.push(name);};
 const base={id:"synthetic",name:"121_章名",mime:"application/vnd.google-apps.document",version:"7"},route={status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/01_章節/GEMINI_120章起/121_章名_Gemini版.txt",representation:"NATIVE_TEXT"};
 const p=f.plan(base,route), h="a".repeat(64);
 check("native text and docx, no publication",p.representations.length===2&&p.representations[1].path.endsWith(".docx")&&p.authority==="NO_PUBLICATION"&&p.writes.length===0);
 check("version required",f.plan({...base,version:undefined},route).status==="REVIEW_REQUIRED");
 check("route required",f.plan(base,{...route,authority:"PUBLIC"}).status==="REVIEW_REQUIRED");
 check("native non-doc held",f.plan({...base,mime:"application/vnd.google-apps.spreadsheet"},route).status==="REVIEW_REQUIRED");
 check("native raw mismatch held",f.plan(base,{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 for(const [name,mime] of [["原稿.md","text/markdown"],["原稿.txt","text/plain"],["表格.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],["圖片.png","image/png"],["資料.pdf","application/pdf"],["原件.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]]){
  const r=f.plan({...base,name,mime},{...route,representation:"RAW",path:"小說/作品/"+name});
  check("raw "+name,r.status==="PLANNED"&&r.representations.length===1&&r.representations[0].method==="DOWNLOAD"&&r.representations[0].mime===mime);
 }
 check("mismatched extension held",f.plan({...base,name:"圖片.png",mime:"image/png"},{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 check("unknown type held not discarded",f.plan({...base,name:"資料.bin",mime:"application/octet-stream"},{...route,representation:"RAW",path:"小說/作品/資料.bin"}).retainSource===true);
 const obs=p.representations.map(r=>({key:r.key,sourceId:base.id,sourceVersionBefore:"7",sourceVersionAfter:"7",mime:r.mime,path:r.path,sourceSha256:h,destinationSha256:h,sourceBytes:42,destinationBytes:42,destinationReadbackVerified:true,destinationLocationVerified:true}));
 const claims=p.representations.map(r=>({path:r.path,sourceId:base.id,representation:r.key,conflict:false}));
 const ev={sourceId:base.id,sourceVersion:"7",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:h},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:h},attachments:{verified:true,status:"NONE_VERIFIED",evidenceSha256:h},revisionCoverage:{verified:true,status:"PROVIDER_LIMIT_DOCUMENTED",evidenceSha256:h}};
 check("native text alone fails",!f.verify(p,obs.slice(0,1),ev,claims).complete);
 check("all bytes without structure fails",!f.verify(p,obs,null,claims).complete);
 check("changed source version fails",!f.verify(p,[{...obs[0],sourceVersionAfter:"8"},obs[1]],ev,claims).complete);
 check("wrong path fails",!f.verify(p,[{...obs[0],destinationLocationVerified:false},obs[1]],ev,claims).complete);
 check("collision fails",!f.verify(p,obs,ev,[...claims,{...claims[0],sourceId:"other"}]).complete);
 check("attachment omission fails",!f.verify(p,obs,{...ev,attachments:null},claims).complete);
 check("revision omission fails",!f.verify(p,obs,{...ev,revisionCoverage:null},claims).complete);
 check("same length different text bytes fail",!f.verify(p,[{...obs[0],destinationSha256:"b".repeat(64)},obs[1]],ev,claims).complete);
 check("all representation proofs not global completion",f.verify(p,obs,ev,claims).complete&&f.verify(p,obs,ev,claims).overall==="PARTIAL");
 const pending=f.planPrivate({...base,trashed:false});
 check("unclassified native privately planned without route",pending.privateOnly===true&&pending.representations.length===2&&pending.representations.every(r=>r.path.startsWith("PRIVATE/"))&&pending.authority==="NO_PUBLICATION");
 check("private unknown blob retains original MIME",f.planPrivate({...base,trashed:false,mime:"application/x-custom",name:"奇怪檔.unknown"}).representations[0].mime==="application/x-custom");
 check("private plan cannot become public format completion",!f.verify(pending,obs,ev,claims).complete);
 check("shortcut not copied as raw",f.planPrivate({...base,trashed:false,mime:"application/vnd.google-apps.shortcut"}).status==="REVIEW_REQUIRED");
 check("invalid MIME with spaces or braces never planned",["application/not valid","application/{bad}","application/x,raw","application/x;param","application/x/raw"].every(mime=>f.planPrivate({...base,trashed:false,name:"原件.bin",mime}).status==="REVIEW_REQUIRED"));
 check("legal MIME punctuation is retained literally",f.planPrivate({...base,trashed:false,name:"原件.bin",mime:"application/vnd.x+raw"}).representations[0].mime==="application/vnd.x+raw");
 return tests;
}


/* novel_sync_v6/private_transfer.js */
/* V6 NEW: one representation per step, private durable intent and exact readback. No public write or production scheduler. */
function createV6PrivateTransfer(){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x), id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x), version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const statuses=["WRITE_INTENT","PRIVATE_VERIFIED"];
 function fail(s){throw Error(s);}
 function binding(b){if(!b||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||b.folderId===b.rootId||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)fail("V6_PRIVATE_BINDING");return b;}
 function stable(m){if(!m||!id(m.id)||!version(m.version)||m.trashed!==false||m.canDownload!==true||typeof m.name!=="string"||!m.name||typeof m.mime!=="string"||!Array.isArray(m.parents)||m.parents.length!==1||!id(m.parents[0]))fail("V6_SOURCE_METADATA");return [m.id,m.version,m.name,m.mime,m.parents[0],m.modifiedTime||null,m.size===undefined?null:String(m.size)];}
 function same(a,b){return JSON.stringify(stable(a))===JSON.stringify(stable(b));}
 function assertScope(io,b){if(!io.checkBinding(b))fail("V6_PRIVATE_SCOPE_CHANGED");}
 function readReceipt(io,b,j){
  assertScope(io,b);
  const object=io.readPrivate(j.objectId,b);
  if(object===null)return null;
  const m=object.meta;
  if(!m||m.id!==j.objectId||!version(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.name!==j.name||m.mime!==j.mime||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Intent!==j.key||m.appProperties.novelV6Writer!==b.writerId||!object.bytes||object.bytes.length!==j.bytes||io.digestBytes(object.bytes)!==j.sha256)fail("V6_PRIVATE_OBJECT_MISMATCH");
  if(j.destinationVersion&&j.destinationVersion!==m.version)fail("V6_PRIVATE_OBJECT_VERSION_CHANGED");
  return {status:"PRIVATE_VERIFIED",key:j.key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,mime:j.mime,proposedPath:j.path,objectId:j.objectId,destinationVersion:m.version,sha256:j.sha256,bytes:j.bytes,privateParent:b.folderId,authority:j.path.startsWith("PRIVATE/")?"PRIVATE_UNCLASSIFIED_ONLY":"PRIVATE_STAGE_ONLY",destinationLocationVerified:false,overall:"PARTIAL"};
 }
 function step(policy,io,b,job){
  binding(b);if(!job||!id(job.sourceId)||!version(job.sourceVersion)||typeof job.representation!=="string")fail("V6_JOB");
  return io.lock(()=>{
   assertScope(io,b);
   // Private scope/route is re-evaluated from the owner-controlled adapter, not from the job.
   const ctl=io.control(job.sourceId,b);
   if(!ctl||ctl.privateApproved!==true||!Number.isSafeInteger(ctl.revision)||ctl.revision<1)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const privateOnly=job.privateOnly===true;
   if(privateOnly?ctl.unclassifiedPrivateApproved!==true:!ctl.route)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const before=io.meta(job.sourceId);stable(before);
   if(before.id!==job.sourceId||before.version!==job.sourceVersion||before.id===b.folderId)return {status:"SOURCE_CHANGED",overall:"PARTIAL"};
   const p=privateOnly?policy.planPrivate(before):policy.plan(before,ctl.route);
   if(p.status!=="PLANNED")return {...p,overall:"PARTIAL"};
   const r=p.representations.find(x=>x.key===job.representation);
   if(!r)fail("V6_REPRESENTATION_NOT_PLANNED");
   const key=io.digestText(JSON.stringify([b.writerId,b.folderId,b.rootId,p.sourceId,p.sourceVersion,r.key,r.mime,r.path]));
   if(!hex(key))fail("V6_INTENT_KEY");
   const existing=io.getJournal(key);
   if(existing){
    if(!statuses.includes(existing.status)||existing.key!==key||existing.sourceId!==p.sourceId||existing.sourceVersion!==p.sourceVersion||existing.representation!==r.key||existing.mime!==r.mime||existing.path!==r.path||!id(existing.objectId)||existing.objectId===before.id||!hex(existing.sha256)||!Number.isSafeInteger(existing.bytes)||existing.bytes<0||existing.bytes>b.maxBytes||existing.name!=="V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())||(existing.status==="PRIVATE_VERIFIED"&&!version(existing.destinationVersion)))fail("V6_JOURNAL_MISMATCH");
    const recovered=readReceipt(io,b,existing);
    if(recovered){
     io.putJournal(key,{...existing,status:"PRIVATE_VERIFIED",destinationVersion:recovered.destinationVersion});
     return {...recovered,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:true};
    }
    if(existing.status==="PRIVATE_VERIFIED")fail("V6_VERIFIED_OBJECT_MISSING");
   }
   if(r.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes))return {status:"RAW_SIZE_REVIEW",overall:"PARTIAL"};
   io.reserve("SOURCE_READ");
   const bytes=io.readSource(before,r,b);
   if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>b.maxBytes)return {status:"REPRESENTATION_SIZE_REVIEW",overall:"PARTIAL"};
   if(r.method==="DOWNLOAD"&&bytes.length!==Number(before.size))fail("V6_RAW_SIZE_MISMATCH");
   const after=io.meta(job.sourceId);
   if(!same(before,after))return {status:"SOURCE_CHANGED_DURING_READ",overall:"PARTIAL"};
   const sha256=io.digestBytes(bytes);if(!hex(sha256))fail("V6_HASH");
   if(existing&&(existing.sha256!==sha256||existing.bytes!==bytes.length))return {status:"INTENT_BYTES_CHANGED_REVIEW",overall:"PARTIAL"};
   let j=existing;
   if(!j){
    const objectId=io.allocateId(b);
    if(!id(objectId)||[before.id,b.folderId,b.rootId].includes(objectId))fail("V6_RESERVED_ID");
    j={status:"WRITE_INTENT",key,sourceId:p.sourceId,sourceVersion:p.sourceVersion,representation:r.key,mime:r.mime,path:r.path,objectId,sha256,bytes:bytes.length,name:"V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())};
    io.putJournal(key,j);
   }
   const fresh=io.control(job.sourceId,b);
   if(!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||privateOnly&&fresh.unclassifiedPrivateApproved!==true||JSON.stringify(fresh.route)!==JSON.stringify(ctl.route)||!same(before,io.meta(job.sourceId)))return {status:"WRITE_RECHECK_REQUIRED",overall:"PARTIAL"};
   assertScope(io,b);io.reserve("WRITE_AND_READBACK");
   // Only the durable preallocated ID is ever used. Uncertain responses throw; no second ID is allocated.
   io.createPrivate(j,bytes,b);
   const receipt=readReceipt(io,b,j);
   if(!receipt)return {status:"PRIVATE_READBACK_PENDING",overall:"PARTIAL"};
   io.putJournal(key,{...j,status:"PRIVATE_VERIFIED",destinationVersion:receipt.destinationVersion});
   return {...receipt,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:false};
  });
 }
 return {step};
}

function runV6PrivateTransferTests(make,policy){
 const results=[],test=(n,fn)=>{if(!fn())throw Error(n);results.push(n);},fail=fn=>{try{fn();return false;}catch(e){return true;}};
 // Deterministic mock digest tests the protocol, not the cryptographic implementation.
 const digest=a=>{let x=2166136261;for(const c of a)x=Math.imul(x^c,16777619);return (x>>>0).toString(16).padStart(8,"0").repeat(8);};
 const raw=[0,255,13,10,228,184,173,240,159,152,128], base={id:"source",version:"7",name:"原件.txt",mime:"text/plain",parents:["sourceParent"],trashed:false,canDownload:true,size:String(raw.length)};
 const b={writerId:"writer",folderId:"private",rootId:"root",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024};
 const job={sourceId:"source",sourceVersion:"7",representation:"RAW"};
 function fixture(){
  let f={m:{...base},bytes:raw.slice(),approved:true,scope:true,alloc:0,writes:0,reads:0,journal:new Map(),objects:new Map(),route:{status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/原件.txt",representation:"RAW"},rev:1};
  f.io={lock:fn=>fn(),checkBinding:()=>f.scope,control:()=>({privateApproved:f.approved,revision:f.rev,route:f.route}),meta:()=>({...f.m}),digestBytes:digest,digestText:s=>digest(Array.from(s).map(c=>c.codePointAt(0))),getJournal:k=>f.journal.get(k),putJournal:(k,v)=>f.journal.set(k,JSON.parse(JSON.stringify(v))),reserve:()=>{},readSource:()=>{f.reads++;return f.bytes.slice();},allocateId:()=>"reserved"+(++f.alloc),readPrivate:k=>f.objects.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;if(f.objects.has(j.objectId))throw Error("409");f.objects.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}},bytes:bytes.slice()});}};
  f.step=(j=job)=>make().step(policy,f.io,b,j);return f;
 }
 test("raw exact bytes private stage only",()=>{let f=fixture(),r=f.step();return r.status==="PRIVATE_VERIFIED"&&r.destinationLocationVerified===false&&r.authority==="PRIVATE_STAGE_ONLY"&&r.sha256===digest(raw)&&r.overall==="PARTIAL";});
 test("same job no duplicate or reread source bytes",()=>{let f=fixture();f.step();let r=f.step();return r.recovered&&f.writes===1&&f.alloc===1&&f.reads===1;});
 test("lost response after create recovers reserved ID",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=(...a)=>{c(...a);throw Error("timeout");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().recovered&&f.writes===1&&f.alloc===1;});
 test("crash before create reuses same intent",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().status==="PRIVATE_VERIFIED"&&f.alloc===1;});
 test("different bytes on retry not overwritten",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};fail(()=>f.step());f.bytes[0]=2;f.io.createPrivate=c;return f.step().status==="INTENT_BYTES_CHANGED_REVIEW"&&f.writes===0&&f.alloc===1;});
 test("source changes during read",()=>{let f=fixture();f.io.readSource=()=>{f.m.version="8";return raw;};return f.step().status==="SOURCE_CHANGED_DURING_READ"&&f.writes===0;});
 test("route revoked before create",()=>{let f=fixture();f.io.readSource=()=>{f.approved=false;return raw;};return f.step().status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("source version missing rejected",()=>{let f=fixture();delete f.m.version;return fail(()=>f.step())&&f.writes===0;});
 test("private scope changed rejected",()=>{let f=fixture();f.scope=false;return fail(()=>f.step())&&f.writes===0;});
 test("size precheck",()=>{let f=fixture();f.m.size="999999";return f.step().status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 test("partial raw read rejected",()=>{let f=fixture();f.bytes.pop();return fail(()=>f.step())&&f.writes===0;});
 test("modified private bytes rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).bytes[0]=9;return fail(()=>f.step())&&f.writes===1;});
 test("moved private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.parents=["elsewhere"];return fail(()=>f.step())&&f.writes===1;});
 test("private object changed version rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.version="2";return fail(()=>f.step())&&f.writes===1;});
 test("missing verified object not recreated",()=>{let f=fixture(),r=f.step();f.objects.delete(r.objectId);return fail(()=>f.step())&&f.writes===1;});
 test("shared private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.shared=true;return fail(()=>f.step());});
 test("native text and DOCX separate stage",()=>{let f=fixture();f.m={...f.m,mime:"application/vnd.google-apps.document",name:"原件",size:undefined};f.route={...f.route,representation:"NATIVE_TEXT"};let a=f.step({...job,representation:"NATIVE_TEXT"});f.bytes=[80,75,3,4];let d=f.step({...job,representation:"NATIVE_DOCX"});return a.objectId!==d.objectId&&a.mime==="text/plain"&&d.proposedPath.endsWith(".docx")&&f.writes===2;});
 test("no source approval no write",()=>{let f=fixture();f.approved=false;return f.step().status==="PRIVATE_APPROVAL_REQUIRED"&&f.reads===0;});
 test("budget before write leaves durable intent",()=>{let f=fixture();f.io.reserve=lane=>{if(lane==="WRITE_AND_READBACK")throw Error("budget");};return fail(()=>f.step())&&f.journal.size===1&&f.writes===0;});
 test("failed journal persistence no write",()=>{let f=fixture();f.io.putJournal=()=>{throw Error("storage");};return fail(()=>f.step())&&f.writes===0;});
 test("approved unclassified raw is privately saved and recoverable",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:true,revision:1});let x=f.step({...job,privateOnly:true}),y=f.step({...job,privateOnly:true});return x.authority==="PRIVATE_UNCLASSIFIED_ONLY"&&x.proposedPath.startsWith("PRIVATE/")&&y.recovered&&f.writes===1;});
 test("unclassified mode needs explicit private scope approval",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,revision:1});return f.step({...job,privateOnly:true}).status==="PRIVATE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("unclassified approval withdrawn before write",()=>{let f=fixture(),approved=true;f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:approved,revision:1});f.io.readSource=()=>{approved=false;return raw;};return f.step({...job,privateOnly:true}).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("20 MiB raw fixture passes configured boundary and exact readback",()=>{let f=fixture(),n=20*1024*1024;f.bytes=new Uint8Array(n);f.bytes[0]=23;f.bytes[n-1]=255;f.m.size=String(n);let x=make().step(policy,f.io,{...b,maxBytes:n},job);return x.status==="PRIVATE_VERIFIED"&&x.bytes===n&&f.objects.get(x.objectId).bytes[n-1]===255&&f.writes===1;});
 test("20 MiB plus one defers before reading",()=>{let f=fixture(),n=20*1024*1024;f.m.size=String(n+1);return make().step(policy,f.io,{...b,maxBytes:n},job).status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 return results;
}


/* novel_sync_v6/transfer_journal.js */
/* V6 adapted journal: reuses V5 immutable sharded checkpoint store, dedicated namespace and binding. io must be owner-only and exclusively locked. */
function buildV6TransferJournal(S,io,binding,scope="v6_transfer_journal"){
 if(!["v6_transfer_journal","v6_shared_preservation"].includes(scope))throw Error("V6_JOURNAL_NAMESPACE");
 const sealScope=scope==="v6_transfer_journal"?"v6_transfer_binding":"v6_shared_preservation_binding",hex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s),id=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(s);
 if(!binding||!id(binding.writerId)||!id(binding.folderId)||!id(binding.rootId)||!id(binding.journalFolderId)||new Set([binding.folderId,binding.rootId,binding.journalFolderId]).size!==3)throw Error("V6_JOURNAL_BINDING");
 const seal={writerId:binding.writerId,folderId:binding.folderId,rootId:binding.rootId,journalFolderId:binding.journalFolderId};
 const sealDigest=io.digest(S.canonical(seal));
 if(!hex(sealDigest))throw Error("V6_JOURNAL_DIGEST");
 const store=S.build({...io,lock:fn=>fn()},scope);
 let held=false;
 function guard(){if(!held)throw Error("V6_JOURNAL_LOCK_REQUIRED");}
 function header(){
  guard();
  const h=store.loadHeader();
  if(!h||h.state.binding!==sealDigest||S.canonical(io.head(sealScope))!==S.canonical({digest:sealDigest}))throw Error("V6_JOURNAL_POINTER_OR_BINDING_LOST");
  return h;
 }
 function lock(fn){
  if(held)throw Error("V6_JOURNAL_NESTED_LOCK");
  return io.lock(()=>store.withPinnedManifest(()=>{
   held=true;
   try{
    const h=store.loadHeader(),s=io.head(sealScope);
    if(!h&&!s&&binding.allowInitialize===true){
     store.transaction(null,()=>({schema:1,scope,revision:0,binding:sealDigest,rows:{},receipts:{}}));
     io.setHead(sealScope,{digest:sealDigest});
    }
    header();return fn();
   }finally{held=false;}
  }));
 }
 function get(k){
  guard();if(!hex(k))throw Error("V6_JOURNAL_KEY");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  return x.state.rows[k]||null;
 }
 function put(k,row){
  guard();if(!hex(k)||!row||row.key!==k||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(row.status)||!id(row.objectId)||!hex(row.sha256))throw Error("V6_JOURNAL_ROW");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  const old=x.state.rows[k];
  const immutable=r=>{const v={...r};delete v.status;delete v.destinationVersion;return S.canonical(v);};
  if(!old&&row.status!=="WRITE_INTENT")throw Error("V6_JOURNAL_INTENT_REQUIRED");
  if(old&&(immutable(old)!==immutable(row)||old.status==="PRIVATE_VERIFIED"&&(row.status!=="PRIVATE_VERIFIED"||row.destinationVersion!==old.destinationVersion)))throw Error("V6_JOURNAL_IMMUTABLE");
  if(row.status==="PRIVATE_VERIFIED"&&(typeof row.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(row.destinationVersion)))throw Error("V6_JOURNAL_VERSION");
  if(old&&S.canonical(old)===S.canonical(row))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=row;s.revision++;return s;});
  const checked=get(k);if(S.canonical(checked)!==S.canonical(row))throw Error("V6_JOURNAL_READBACK");
 }
 return {lock,get,put};
}

function runV6JournalTests(make,S){
 const results=[],test=(n,f)=>{if(!f())throw Error(n);results.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 function digest(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);}
 const binding={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"reserved",sha256:"b".repeat(64),path:"小說/作品/原件.txt"};
 function fixture(){
  let f={objects:new Map(),heads:new Map(),seq:0,locked:false};
  f.io={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{const id="o"+(++f.seq);f.objects.set(id,s);return id;},get:id=>f.objects.get(id)};
  f.j=make(S,f.io,binding);return f;
 }
 test("bootstrap intent readback",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return f.j.get(key).objectId==="reserved";});});
 test("resume across invocation",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));let j=make(S,f.io,{...binding,allowInitialize:false});return j.lock(()=>j.get(key).status==="WRITE_INTENT");});
 test("verification transition",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return f.j.get(key).status==="PRIVATE_VERIFIED";});});
 test("immutable id",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return fails(()=>f.j.put(key,{...row,objectId:"other"}));});});
 test("no verified without intent",()=>{let f=fixture();return f.j.lock(()=>fails(()=>f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"})));});
 test("no regression",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return fails(()=>f.j.put(key,row));});});
 test("lost pointer not initialized",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));f.heads.delete("v6_transfer_journal");return fails(()=>f.j.lock(()=>{}));});
 test("lost binding not initialized",()=>{let f=fixture();f.j.lock(()=>{});f.heads.delete("v6_transfer_binding");return fails(()=>f.j.lock(()=>{}));});
 test("different folder not silently reused",()=>{let f=fixture();f.j.lock(()=>{});return fails(()=>make(S,f.io,{...binding,folderId:"other"}).lock(()=>{}));});
 test("no implicit initialization",()=>{let f=fixture();return fails(()=>make(S,f.io,{...binding,allowInitialize:false}).lock(()=>{}));});
 test("lock required",()=>{let f=fixture();return fails(()=>f.j.get(key));});
 return results;
}

/* V6 selective read-only receipt reader for an already-held placement lock. */
function readV6TransferReceiptUnderLock(S,io,b,key,held,verifyPrivateFolders){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(typeof held!=="function"||held()!==true||typeof verifyPrivateFolders!=="function"||!hex(key)||!b||!id(b.writerId)||!id(b.rootId)||!id(b.folderId)||!id(b.journalFolderId)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||verifyPrivateFolders(b)!==true)throw Error("V6_TRANSFER_RECEIPT_BINDING");
 const identity={writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId},seal=io.digest(S.canonical(identity));
 const store=S.build(io,"v6_transfer_journal"),h=store.loadHeader(),p=io.head("v6_transfer_binding");
 if(!hex(seal)||!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_TRANSFER_RECEIPT_SEAL");
 const selected=store.loadKeys([key]);
 if(!selected||selected.state.revision!==h.state.revision||S.canonical(selected.ptr)!==S.canonical(h.ptr)||held()!==true)throw Error("V6_TRANSFER_RECEIPT_RACE");
 const r=selected.state.rows[key];
 if(!r)return null;
 if(r.key!==key||r.status!=="PRIVATE_VERIFIED"||!id(r.objectId)||!hex(r.sha256)||typeof r.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(r.destinationVersion))throw Error("V6_TRANSFER_RECEIPT_UNVERIFIED");
 return r;
}

function novelV6ReadTransferReceiptUnderLock_(b,key,held){
 if(typeof held!=="function"||held()!==true||!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_TRANSFER_RECEIPT_WRITER");
 const verify=x=>{
  function privateFolder(id,parent){
   const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
   if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&(!m.parents||m.parents.length!==1||m.parents[0]!==parent))return false;
   const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
   return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
  }
  const root=novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"}));
  return !!(root&&root.id===x.rootId&&privateFolder(x.folderId,x.rootId)&&privateFolder(x.journalFolderId));
 };
 return readV6TransferReceiptUnderLock(NovelV5Store,novelV5PrivateIO_(b.journalFolderId,b.writerId),b,key,held,verify);
}

function testV6TransferReceiptReader(read,make,S){
 const tests=[],ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"stage",sourceId:"source",sourceVersion:"1",sha256:"b".repeat(64),path:"小說/作品/章節.txt"};
 let f={objects:new Map(),heads:new Map(),seq:0,held:false,gets:0};
 const io={digest,lock:fn=>{if(f.held)throw Error("nested lock");f.held=true;try{return fn();}finally{f.held=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>{f.gets++;return f.objects.get(id);}};
 const j=make(S,io,b);j.lock(()=>j.put(key,row));
 const readIt=(k=key,verify=()=>true)=>read(S,io,b,k,()=>f.held,verify);
 ok("unverified intent not usable",io.lock(()=>fails(()=>readIt())));
 j.lock(()=>j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}));
 f.gets=0;ok("verified receipt selective read under existing lock",io.lock(()=>readIt().objectId==="stage")&&f.gets<6);
 ok("unknown receipt is absent",io.lock(()=>readIt("c".repeat(64))===null));
 ok("private binding must remain verified",io.lock(()=>fails(()=>readIt(key,()=>false))));
 ok("no unlocked read",fails(()=>readIt()));
 f.heads.delete("v6_transfer_binding");ok("lost seal blocks receipt",io.lock(()=>fails(()=>readIt())));
 return tests;
}


/* novel_sync_v6/apps_script_private_transfer.gs */
/* V6 GAS adapter candidate. Actual services bound only by factory. No trigger, no public writes, no standalone execution; requires durable private journal and reviewed control. */
function createV6GasPrivateIO(s,control,journal,budget){
 // GAS services are injected for testing; actual factory below binds the official services.
 const fields="id,name,mimeType,version,size,modifiedTime,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)";
 const folderMime="application/vnd.google-apps.folder", nativeDoc="application/vnd.google-apps.document", docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const asVersion=v=>typeof v==="string"&&/^[0-9]{1,40}$/.test(v)?v:Number.isSafeInteger(v)&&v>=0?String(v):null;
 if(!s||!control||!journal||!budget)throw Error("V6_GAS_DEPENDENCIES");
 function call(lane,fn){return budget.call(lane,fn);}
 function get(url,missing){
  const r=call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}));
  const code=r.getResponseCode();budget.http(code,r.getAllHeaders());
  if(code===404&&missing)return null;
  if(code!==200){const e=Error("V6_DRIVE_HTTP_"+code);e.httpStatus=code;throw e;}
  return r;
 }
 const root="https://www.googleapis.com/drive/v3/files/";
 function metadata(k,missing=false){
  if(!id(k))throw Error("V6_DRIVE_ID");
  const r=get(root+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),missing);
  if(!r)return null;
  const m=JSON.parse(r.getContentText());
  return {id:m.id,name:m.name,mime:m.mimeType,version:asVersion(m.version),size:m.size,modifiedTime:m.modifiedTime,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities&&m.capabilities.canDownload===true,canCopy:m.capabilities&&m.capabilities.canCopy===true};
 }
 function privateFolder(m,b){return m&&m.id===b.folderId&&m.mime===folderMime&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===b.rootId;}
 function checkBinding(b){
  if(s.scriptId()!==b.writerId)return false;
  const r=metadata("root");if(!r||r.id!==b.rootId||r.trashed!==false)return false;
  if(!privateFolder(metadata(b.folderId),b))return false;
  const perms=JSON.parse(get(root+encodeURIComponent(b.folderId)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true",false).getContentText());
  return !perms.nextPageToken&&Array.isArray(perms.permissions)&&perms.permissions.length===1&&perms.permissions[0].type==="user"&&perms.permissions[0].role==="owner";
 }
 function readSource(m,r,b){
  if(m.canDownload!==true||m.trashed!==false)throw Error("V6_DOWNLOAD_DENIED");
  let url=root+encodeURIComponent(m.id);
  if(r.method==="EXPORT"){
   if(m.mime!==nativeDoc||!((r.key==="NATIVE_TEXT"&&r.mime==="text/plain")||(r.key==="NATIVE_DOCX"&&r.mime===docx)))throw Error("V6_EXPORT_MAPPING");
   url+="/export?mimeType="+encodeURIComponent(r.mime);
  }else{
   if(r.method!=="DOWNLOAD"||r.key!=="RAW"||m.mime!==r.mime||m.mime.startsWith("application/vnd.google-apps."))throw Error("V6_RAW_MAPPING");
   if(!/^[0-9]+$/.test(String(m.size))||Number(m.size)>b.maxBytes)throw Error("V6_RAW_BUDGET");
   url+="?alt=media&supportsAllDrives=true";
  }
  return get(url,false).getContent();
 }
 function readPrivate(k,b){
  let before=metadata(k,true);if(!before)return null;
  if(before.id!==k||before.ownedByMe!==true||before.shared!==false||before.trashed!==false||before.driveId||!Array.isArray(before.parents)||before.parents.length!==1||before.parents[0]!==b.folderId||before.canDownload!==true||!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes||before.mime.startsWith("application/vnd.google-apps."))throw Error("V6_PRIVATE_READ_GUARD");
  const bytes=get(root+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true",false).getContent(),after=metadata(k);
  if(JSON.stringify(before)!==JSON.stringify(after)||bytes.length!==Number(before.size))throw Error("V6_PRIVATE_READ_RACE");
  return {meta:after,bytes};
 }
 function createPrivate(j,bytes,b){
  // No conversion. Pre-generated IDs apply to blob files, not native Google Docs.
  if(!id(j.objectId)||j.mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||!checkBinding(b))throw Error("V6_PRIVATE_CREATE_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:j.mime,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}};
  const r=call("drive",()=>s.create(m,s.blob(bytes,j.mime,j.name),{fields:"id"}));
  if(!r||r.id!==j.objectId)throw Error("V6_CREATE_ID_MISMATCH");
 }
 function allocateId(){
  const r=call("drive",()=>s.generate({count:1,space:"drive",type:"files"}));
  if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATED_ID");
  return r.ids[0];
 }
 return {lock:fn=>journal.lock(fn),checkBinding,meta:metadata,control:(sourceId,b)=>{
  const c=control.read(sourceId,b);if(!c||c.privateApproved!==true)return c;
  const m=metadata(sourceId);
  if(m.id!==sourceId||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==c.sourceParentId||m.parents[0]===b.folderId||m.mime===folderMime)return null;
  return c;
 },digestBytes:s.digestBytes,digestText:s.digestText,getJournal:k=>journal.get(k),putJournal:(k,v)=>journal.put(k,v),reserve:lane=>{
  if(lane==="SOURCE_READ")budget.reserve({fetch:2},1000);
  else if(lane==="WRITE_AND_READBACK")budget.reserve({fetch:10,drive:1},3000);
  else throw Error("V6_RESERVE_LANE");
 },readSource,readPrivate,createPrivate,allocateId};
}

function novelV6GasPrivateIO_(control,journal,budget){
 function hex(bytes){return bytes.map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");}
 function digestBytes(bytes){return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));}
 return createV6GasPrivateIO({
  scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(url,opts)=>UrlFetchApp.fetch(url,opts),
  create:(meta,blob,opts)=>Drive.Files.create(meta,blob,opts),generate:opts=>Drive.Files.generateIds(opts),
  blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes,digestText:s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes())
 },control,journal,budget);
}

function runV6GasPrivateIOTests(make){
 const result=[],test=(n,f)=>{if(!f())throw Error(n);result.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const b={writerId:"writer",folderId:"private",rootId:"rootid",maxBytes:1024};
 const base={id:"source",name:"原件",mimeType:"application/vnd.google-apps.document",version:"123",parents:["sourceparent"],trashed:false,shared:false,ownedByMe:true,capabilities:{canDownload:true}};
 function fixture(){
  let f={source:{...base},folder:{...base,id:"private",mimeType:"application/vnd.google-apps.folder",parents:["rootid"]},root:{...base,id:"rootid",mimeType:"application/vnd.google-apps.folder"},calls:[],code:200,objects:{},creates:0};
  const resp=(c,m,bytes=[1,2])=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const digest=()=> "a".repeat(64);
  const svc={scriptId:()=>"writer",token:()=>"synthetic",fetch:(url,opts)=>{
   f.calls.push(url);if(opts.followRedirects!==false||opts.headers.Authorization!=="Bearer synthetic")throw Error("transport auth");
   const k=decodeURIComponent(url.split("/files/")[1].split(/[/?]/)[0]);
   if(f.code!==200)return resp(f.code,{});
   if(url.includes("/permissions?"))return resp(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(url.includes("/export?"))return resp(200,{},[1,2,3]);
   if(url.includes("alt=media"))return resp(200,{},f.objects[k]?.bytes||[1,2]);
   let m=k==="root"?f.root:k==="private"?f.folder:k==="source"?f.source:f.objects[k]?.meta;
   return m?resp(200,m):resp(404,{});
  },generate:()=>({ids:["reserved"]}),create:(m,blob)=>{f.creates++;f.objects[m.id]={meta:{...m,version:"1",size:String(blob.length),trashed:false,ownedByMe:true,shared:false,capabilities:{canDownload:true}},bytes:blob};return {id:m.id};},blob:bytes=>bytes,digestBytes:digest,digestText:digest};
  const ctl={read:()=>({privateApproved:true,sourceParentId:"sourceparent"})}, journal={lock:fn=>fn(),get:()=>null,put:()=>{}},budget={call:(lane,fn)=>fn(),http:()=>{},reserve:()=>{}};
  f.io=make(svc,ctl,journal,budget);return f;
 }
 test("private direct root child verified",()=>fixture().io.checkBinding(b));
 test("shared target refused",()=>{let f=fixture();f.folder.shared=true;return !f.io.checkBinding(b);});
 test("extra permission refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return !f.io.checkBinding(b);});
 test("partial permission roster refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"}],nextPageToken:"more"};return !f.io.checkBinding(b);});
 test("wrong parent refused",()=>{let f=fixture();f.folder.parents=["other"];return !f.io.checkBinding(b);});
 test("source parent approval",()=>{let f=fixture();return f.io.control("source",b).privateApproved===true;});
 test("source moved refused",()=>{let f=fixture();f.source.parents=["else"];return f.io.control("source",b)===null;});
 test("shared source private isolation refused",()=>{let f=fixture();f.source.shared=true;return f.io.control("source",b)===null;});
 test("native TXT endpoint",()=>{let f=fixture();let x=f.io.readSource(f.io.meta("source"),{key:"NATIVE_TEXT",method:"EXPORT",mime:"text/plain"},b);return x.length===3&&f.calls.some(x=>x.includes("/export?mimeType=text%2Fplain"));});
 test("native DOCX endpoint",()=>{let f=fixture();return f.io.readSource(f.io.meta("source"),{key:"NATIVE_DOCX",method:"EXPORT",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},b).length===3;});
 test("native arbitrary export refused",()=>{let f=fixture();return fail(()=>f.io.readSource(f.io.meta("source"),{key:"RAW",method:"EXPORT",mime:"text/plain"},b));});
 test("raw download no conversion",()=>{let f=fixture();f.source.mimeType="image/png";f.source.size="2";return f.io.readSource(f.io.meta("source"),{key:"RAW",method:"DOWNLOAD",mime:"image/png"},b).length===2&&f.calls.some(x=>x.includes("alt=media"));});
 test("HTTP failure not empty bytes",()=>{let f=fixture();f.code=429;return fail(()=>f.io.meta("source"));});
 test("missing object distinguished from error",()=>{let f=fixture();return f.io.readPrivate("missing",b)===null;});
 test("reserved upload and actual readback",()=>{let f=fixture();const j={objectId:f.io.allocateId(b),mime:"text/plain",name:"V6_RAW_synthetic.txt",key:"a".repeat(64),sha256:"a".repeat(64)};f.io.createPrivate(j,[1,2],b);let o=f.io.readPrivate(j.objectId,b);return o.meta.id==="reserved"&&o.bytes.length===2&&f.creates===1;});
 test("unsafe version not rounded",()=>{let f=fixture();f.source.version=9007199254740992;return f.io.meta("source").version===null;});
 return result;
}


/* novel_sync_v6/placement.js */
/* V6 placement executor: create-only by default; verified managed parallel update requires durable baseline and exact CAS. Never delete, force or select Canon. */
function createV6Placement(){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const validPath=x=>typeof x==="string"&&x.length<=1800&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 function result(status,extra){return Object.assign({status,overall:"PARTIAL",deleteAllowed:false,overwriteAllowed:false},extra||{});}
 function source(s){
  if(!s||!validPath(s.path)||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string")throw Error("V6_PLACEMENT_SOURCE");
  if(s.provider==="github"){
   if(s.repository!=="Secileya/Novel"||s.branch!=="main"||!h40(s.commit)||!h40(s.blob)||!["100644","100755"].includes(s.mode))throw Error("V6_PINNED_GIT_SOURCE");
  }else if(s.provider==="drive"){
   if(!id(s.sourceId)||!ver(s.sourceVersion)||!id(s.objectId)||!ver(s.destinationVersion)||!h64(s.key)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||s.authority!=="PRIVATE_STAGE_ONLY")throw Error("V6_PRIVATE_SOURCE");
  }else throw Error("V6_PROVIDER");
  return s;
 }
 function locate(io,b,path){
  if(!b||!id(b.rootId)||!id(b.mirrorId)||b.rootId===b.mirrorId||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.some(x=>!x||!id(x.id)||typeof x.name!=="string"||!x.name)||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說")throw Error("V6_MIRROR_BINDING");
  const folder=(m,k,name,parent)=>!!(m&&m.id===k&&m.name===name&&m.mime==="application/vnd.google-apps.folder"&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent);
  if(!io.rootMatches(b.rootId))return {status:"ROOT_CHANGED"};
  let parent=b.rootId;
  for(const x of b.anchor){
   if(!folder(io.meta(x.id),x.id,x.name,parent))return {status:"ANCHOR_CHANGED"};
   parent=x.id;
  }
  const pieces=path.split("/").slice(1),name=pieces.pop();
  for(const part of pieces){
   const q=io.children(parent,part);
   if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
   if(q.items.length!==1)return {status:q.items.length?"ANCESTOR_COLLISION":"PARENT_MISSING",parentId:parent,segment:part};
   const x=q.items[0];
   if(!folder(x,x.id,part,parent)||!folder(io.meta(x.id),x.id,part,parent))return {status:"ANCESTOR_CHANGED"};
   parent=x.id;
  }
  const q=io.children(parent,name);
  if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
  if(q.items.length>1)return {status:"DESTINATION_COLLISION"};
  if(q.items.length===1){
   const m=q.items[0],live=io.meta(m.id);
   if(!live||live.id!==m.id||live.name!==name||live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||live.mime==="application/vnd.google-apps.folder"||!Array.isArray(live.parents)||live.parents.length!==1||live.parents[0]!==parent||!ver(live.version))return {status:"DESTINATION_IDENTITY_REVIEW"};
   return {status:"EXISTS",parentId:parent,name,meta:live};
  }
  return {status:"ABSENT",parentId:parent,name};
 }
 function verifyBytes(io,s,r){
  if(!r||!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256)throw Error("V6_PLACEMENT_BYTES");
  if(s.provider==="github"&&io.gitBlob(r.bytes)!==s.blob)throw Error("V6_GIT_BLOB_MISMATCH");
 }
 function verifiedDrive(io,b,s,loc){
  const r=io.readDestination(loc.meta.id);
  if(!r||!r.meta||r.meta.id!==loc.meta.id||r.meta.version!==loc.meta.version||r.meta.mime!==s.mime)return null;
  if(!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256||io.gitBlob(r.bytes)!==s.blob)return null;
  const latest=locate(io,b,s.path);
  if(latest.status!=="EXISTS"||latest.meta.id!==loc.meta.id||latest.meta.version!==r.meta.version||latest.parentId!==loc.parentId)return null;
  return {provider:"drive",id:r.meta.id,version:r.meta.version,parentId:loc.parentId,path:s.path,sha256:s.sha256,bytes:s.bytes,blob:s.blob,destinationLocationVerified:true,destinationReadbackVerified:true};
 }
 // Drive v3 media updates have no verified compare-and-swap contract here.
 // Keep both files, with a content-addressed adjacent version, never overwrite.
 function mirrorVersionPath(s){
  if(!s||!validPath(s.path)||!h40(s.blob))return null;
  const at=s.path.lastIndexOf("/"),leaf=s.path.slice(at+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(leaf);
  if(!m||/_GitHub版本_[a-f0-9]{40}$/i.test(m[1]))return null;
  const name=m[1]+"_GitHub版本_"+s.blob+"."+m[2];
  try{if(encodeURIComponent(name).replace(/%[A-F0-9]{2}/g,"x").length>255)return null;}catch(e){return null;}
  const path=s.path.slice(0,at+1)+name;
  return validPath(path)?path:null;
 }
 function preserveMirrorVersion(io,b,s,r,ctrl,original){
  const out=(status,extra)=>result(status,{existingId:original.meta.id,...extra});
  if(ctrl.versionArchiveApproved!==true||typeof io.createVersionOnly!=="function"||typeof io.recordMirrorVersion!=="function"||typeof io.getMirrorVersion!=="function")return out("CONFLICT_KEEP_BOTH");
  const path=mirrorVersionPath(s);if(!path)return out("MIRROR_VERSION_FILENAME_REVIEW");
  const alt={...s,path};
  const key=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
  if(!h64(key))throw Error("V6_MIRROR_VERSION_KEY");
  let j=io.getIntent(key);
  const prior=io.getMirrorVersion(key);
  const base={key,operation:"G2D_VERSION_CREATE",path,originalPath:s.path,parentId:original.parentId,name:path.split("/").pop(),sha256:s.sha256,blob:s.blob,mime:s.mime,bytes:s.bytes};
  if(j&&(!id(j.objectId)||!id(j.originalId)||!ver(j.originalVersion)||Object.keys(base).some(k=>j[k]!==base[k])))throw Error("V6_MIRROR_VERSION_INTENT");
  const authority=()=>canonical(ctrl)===canonical(io.control(s.path))&&io.currentGitBlob(s.path)===s.blob;
  const originalMatches=()=>{const o=locate(io,b,s.path);return o.status==="EXISTS"&&o.meta.id===(j?j.originalId:original.meta.id)&&o.meta.version===(j?j.originalVersion:original.meta.version)&&o.parentId===original.parentId;};
  function finish(loc){
   if(!j||loc.meta.id!==j.objectId||!loc.meta.appProperties||loc.meta.appProperties.novelV6Placement!==j.key||loc.meta.appProperties.novelV6Writer!==b.writerId)return out("MIRROR_VERSION_PATH_OCCUPIED",{archivePath:path});
   const proof=verifiedDrive(io,b,alt,loc);
   if(!proof)return out("MIRROR_VERSION_READBACK_REVIEW",{archivePath:path});
   if(prior&&(prior.id!==proof.id||prior.version!==proof.version||prior.sha256!==proof.sha256||prior.blob!==proof.blob))return out("MIRROR_VERSION_CHANGED",{archivePath:path});
   const receipt={...proof,originalPath:s.path,originalId:j.originalId,originalVersion:j.originalVersion,sourceCommit:s.commit,mime:s.mime,intentKey:key,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false};
   if(io.recordMirrorVersion(s,receipt,j)!==true)return out("MIRROR_VERSION_RECEIPT_PENDING",{archivePath:path});
   return out(authority()&&originalMatches()?"MIRROR_VERSION_PRESERVED":"MIRROR_VERSION_HISTORICAL_REVIEW",{archivePath:path,versionReceipt:receipt});
  }
  let loc=locate(io,b,path);
  if(loc.status==="EXISTS")return finish(loc);
  if(loc.status!=="ABSENT")return out(loc.status,{archivePath:path});
  if(prior)return out("MIRROR_VERSION_MISSING_REVIEW",{archivePath:path});
  if(j&&io.meta(j.objectId))return out("MIRROR_VERSION_INTENT_LOCATION_REVIEW",{archivePath:path});
  if(!originalMatches()||loc.parentId!==original.parentId)return out("MIRROR_VERSION_ORIGINAL_CHANGED",{archivePath:path});
  if(!j){
   j={...base,originalId:original.meta.id,originalVersion:original.meta.version,objectId:io.allocateId()};
   if(!id(j.objectId)||j.objectId===j.originalId)throw Error("V6_MIRROR_VERSION_ID");
   io.putIntent(key,j);
  }
  io.reserve();
  const guard=()=>{const q=locate(io,b,path);return authority()&&originalMatches()&&q.status==="ABSENT"&&q.parentId===j.parentId&&canonical(io.getIntent(key))===canonical(j)&&!io.meta(j.objectId);};
  if(!guard())return out("MIRROR_VERSION_RECHECK_REQUIRED",{archivePath:path});
  io.createVersionOnly(j,r.bytes,s.mime,guard);
  loc=locate(io,b,path);
  if(loc.status!=="EXISTS"||loc.meta.id!==j.objectId)return out("MIRROR_VERSION_READBACK_PENDING",{archivePath:path});
  return finish(loc);
 }
 // Explicit owner grant, only for an imported history hint whose original
 // still exists elsewhere in this same approved mirror. No file mutation.
 function adoptLegacyAlias(io,b,s,ctrl,known,loc){
  const g=ctrl.legacyAdoption;
  if(!g||!v6LegacyAliasGrantValid(g)||g.path!==s.path||g.blob!==s.blob||known.legacyBlob!==s.blob||known.objectId!==g.oldId||loc.meta.id!==g.newId||typeof io.recordLegacyAdoption!=="function"||typeof io.verifyPrivatePath!=="function")return result("LEGACY_IDENTITY_OR_VERSION_REVIEW");
  const hold=()=>result("LEGACY_ALIAS_ADOPTION_REVIEW");
  const authority=()=>io.currentGitBlob(s.path)===s.blob&&io.currentGitBlob(g.oldGitPath)===s.blob&&canonical(io.control(s.path))===canonical(ctrl)&&canonical(io.mirrorPathKnown(s.path))===canonical(known);
  if(!authority()||io.verifyPrivatePath(s.path)!==loc.parentId)return hold();
  const old=locate(io,b,g.oldObservedPath);
  if(old.status!=="EXISTS"||old.meta.id!==g.oldId||old.meta.mime.startsWith("application/vnd.google-apps.")||io.verifyPrivatePath(g.oldObservedPath)!==old.parentId)return hold();
  const read=io.readDestination(g.oldId);
  if(!read||canonical(read.meta)!==canonical(old.meta)||!read.bytes||read.bytes.length!==s.bytes||io.digestBytes(read.bytes)!==s.sha256||io.gitBlob(read.bytes)!==s.blob)return hold();
  const proof=verifiedDrive(io,b,s,loc);
  if(!proof||canonical(locate(io,b,g.oldObservedPath))!==canonical(old)||canonical(locate(io,b,s.path))!==canonical(loc)||io.verifyPrivatePath(g.oldObservedPath)!==old.parentId||io.verifyPrivatePath(s.path)!==loc.parentId||!authority())return hold();
  const prior={id:g.oldId,path:g.oldObservedPath,gitPath:g.oldGitPath,parentId:old.parentId,version:old.meta.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,readbackVerified:true,locationVerified:true};
  if(io.recordLegacyAdoption(s,proof,known,g,prior)!==true)return result("LEGACY_ALIAS_RECEIPT_PENDING");
  return result(io.currentGitBlob(s.path)===s.blob&&io.currentGitBlob(g.oldGitPath)===s.blob&&canonical(io.control(s.path))===canonical(ctrl)?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt:proof,legacyAliasAdopted:true});
 }
 function gitToDrive(io,b,request){
  const s=source(request);if(s.provider!=="github")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const ctrl=io.control(s.path);
   if(!ctrl||ctrl.privateMirrorApproved!==true||ctrl.path!==s.path||ctrl.commit!==s.commit||ctrl.blob!==s.blob||ctrl.sha256!==s.sha256||ctrl.mime!==s.mime||ctrl.bytes!==s.bytes)return result("MIRROR_APPROVAL_REQUIRED");
   const r=io.readPinnedGit(s);verifyBytes(io,s,r);
   if(io.currentGitBlob(s.path)!==s.blob)return result("SOURCE_ADVANCED");
   const remember=r=>typeof io.rememberMirrorPath!=="function"||io.rememberMirrorPath(s,r)===true;
   let loc=locate(io,b,s.path);
   if(loc.status==="EXISTS"){
    const known=typeof io.mirrorPathKnown==="function"?io.mirrorPathKnown(s.path):null;
    if(known?.kind==="LEGACY_PATH_HINT"&&(known.objectId!==loc.meta.id||known.legacyBlob!==s.blob))return adoptLegacyAlias(io,b,s,ctrl,known,loc);
    if(known?.kind==="MIRROR_PATH_OBSERVED"&&known.id!==loc.meta.id)return result("MIRROR_IDENTITY_REVIEW");
    const receipt=loc.meta.mime===s.mime&&!loc.meta.mime.startsWith("application/vnd.google-apps.")?verifiedDrive(io,b,s,loc):null;
    if(known?.kind==="LEGACY_PATH_HINT"){
     if(!receipt)return result("LEGACY_RAW_OR_FORMAT_REVIEW");
     if(io.currentGitBlob(s.path)!==s.blob||JSON.stringify(ctrl)!==JSON.stringify(io.control(s.path))||JSON.stringify(known)!==JSON.stringify(io.mirrorPathKnown(s.path)))return result("LEGACY_ADOPTION_RECHECK_REQUIRED");
    }
    if(receipt&&!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
    return receipt?result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt}):preserveMirrorVersion(io,b,s,r,ctrl,loc);
   }
   if(loc.status!=="ABSENT")return result(loc.status);
   if(typeof io.mirrorPathHistory==="function"&&io.mirrorPathHistory(s.path))return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   if(typeof io.getMirrorVersion==="function"){
    const priorKey=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
    if(!h64(priorKey))throw Error("V6_MIRROR_VERSION_KEY");
    const prior=io.getIntent(priorKey);
    if(prior&&prior.operation==="G2D_VERSION_CREATE"&&prior.originalPath===s.path&&prior.blob===s.blob||io.getMirrorVersion(priorKey))return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   }
   const key=io.digestText(JSON.stringify(["G2D",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,loc.parentId,s.mime]));
   if(!h64(key))throw Error("V6_PLACEMENT_KEY");
   let j=io.getIntent(key);
   if(j){
    if(j.key!==key||j.parentId!==loc.parentId||j.name!==loc.name||j.sha256!==s.sha256||j.path!==s.path||!id(j.objectId))throw Error("V6_PLACEMENT_INTENT_MISMATCH");
    if(io.meta(j.objectId))return result("INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION");
   }else{
    j={key,parentId:loc.parentId,name:loc.name,sha256:s.sha256,path:s.path,objectId:io.allocateId()};
    if(!id(j.objectId))throw Error("V6_PLACEMENT_ID");
    io.putIntent(key,j);
   }
   const fresh=io.control(s.path),again=locate(io,b,s.path);
   if(JSON.stringify(ctrl)!==JSON.stringify(fresh)||io.currentGitBlob(s.path)!==s.blob||again.status!=="ABSENT"||again.parentId!==j.parentId)return result("WRITE_RECHECK_REQUIRED");
   io.reserve();io.createOnly(j,r.bytes,s.mime);
   loc=locate(io,b,s.path);
   if(loc.status!=="EXISTS"||loc.meta.id!==j.objectId)return result("DESTINATION_READBACK_PENDING");
   const receipt=verifiedDrive(io,b,s,loc);
   if(!receipt)return result("DESTINATION_READBACK_PENDING");
   if(!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
   return result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt});
  });
 }

 // Conflict editions are adjacent immutable raw representations, never the
 // original path or an automatically selected Canon. Native TXT/DOCX share
 // a stem for the same source/version; the public name never exposes source ID.
 function conflictPath(s,digestText){
  if(!s||!validPath(s.path)||!id(s.sourceId)||!ver(s.sourceVersion)||typeof digestText!=="function")return null;
  const slash=s.path.lastIndexOf("/"),name=s.path.slice(slash+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(name);
  if(!m||/_Drive異版_v[0-9]+_[a-f0-9]{24}$/i.test(m[1]))return null;
  const prefix=s.path.slice(0,slash+1),stem=prefix+m[1];
  const hash=digestText(canonical(["V6_CONFLICT_EDITION",s.sourceId,s.sourceVersion,stem]));
  if(!h64(hash))return null;
  const leaf=m[1]+"_Drive異版_v"+s.sourceVersion+"_"+hash.slice(0,24)+"."+m[2];
  let bytes;try{bytes=encodeURIComponent(leaf).replace(/%[A-F0-9]{2}/g,"x").length;}catch(e){return null;}
  const p=prefix+leaf;return bytes<=255&&validPath(p)?p:null;
 }
 function archiveConflict(io,s,r,prior,grant,claim,allowed){
  const pending=(status,extra)=>result(status,{source:s,existingBlob:prior?prior.blob:null,...extra});
  if(typeof io.conflictGrant!=="function"||typeof io.conflictClaim!=="function"||typeof io.recordConflict!=="function")return pending("CONFLICT_KEEP_BOTH");
  const path=conflictPath(s,io.digestText);
  if(!path)return pending("CONFLICT_FILENAME_REVIEW");
  const context={originalPath:s.path,archivePath:path,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:s.sha256,bytes:s.bytes,mime:s.mime,originalBlob:prior?prior.blob:null};
  const ac=io.conflictClaim(s,context),g=io.conflictGrant(s,context);
  const claimOK=x=>x&&x.conflict===false&&x.parallelPathApproved===true&&x.conflictArchiveApproved===true&&x.sourceId===s.sourceId&&x.representation===s.representation&&x.originalPath===s.path&&x.path===path;
  const grantOK=x=>x&&x.conflictArchiveApproved===true&&x.originalPath===s.path&&x.originalBlob===context.originalBlob&&x.path===path&&x.sourceId===s.sourceId&&x.sourceVersion===s.sourceVersion&&x.representation===s.representation&&x.sha256===s.sha256&&x.mime===s.mime&&x.bytes===s.bytes&&x.repository==="Secileya/Novel"&&x.branch==="main"&&x.canonWrite===false&&x.layer==="PARALLEL_CONFLICT_ONLY"&&x.explicitOwnerApproval===true&&Number.isSafeInteger(x.revision)&&x.revision>0&&x.parentGrantDigest===io.digestText(canonical(grant));
  if(!claimOK(ac)||!grantOK(g))return pending("CONFLICT_ARCHIVE_APPROVAL_REQUIRED",{archivePath:path});
  const key=io.digestText(canonical(["V6_CONFLICT_WRITE",s.sourceId,s.sourceVersion,s.representation,s.path,path,s.sha256]));
  if(!h64(key))throw Error("V6_CONFLICT_INTENT_KEY");
  const h=io.head();if(!h40(h))throw Error("V6_GIT_HEAD");
  const read=p=>{const o=io.readGit(p);if(o===null)return null;if(!o||o.path!==p||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_CONFLICT_READBACK");return o;};
  const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
  const originalMatches=()=>{const o=read(s.path);return prior?!!(o&&o.blob===prior.blob&&o.bytes.length===prior.bytes.length&&io.digestBytes(o.bytes)===io.digestBytes(prior.bytes)):o===null;};
  const authority=()=>allowed(io.publicationGrant(s))&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(claim)===canonical(io.claim(s.path,s))&&io.sourceCurrent(s)&&canonical(ac)===canonical(io.conflictClaim(s,context))&&canonical(g)===canonical(io.conflictGrant(s,context));
  const next={key,operation:"CONFLICT_CREATE",path,originalPath:s.path,originalBlob:context.originalBlob,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
  let j=io.getIntent(key);
  if(j&&canonical(j)!==canonical(next))return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  function finish(o){
   if(!exact(o))return pending("CONFLICT_ARCHIVE_READBACK_PENDING",{archivePath:path});
   const receipt={path,originalPath:s.path,originalBlob:context.originalBlob,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,destinationReadbackVerified:true,destinationLocationVerified:true,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false};
   if(!authority()||!originalMatches())return pending("CONFLICT_ARCHIVE_HISTORICAL",{archivePath:path,conflictReceipt:receipt});
   if(io.recordConflict(s,receipt,j,ac)!==true)return pending("CONFLICT_ARCHIVE_RECEIPT_PENDING",{archivePath:path,conflictReceipt:receipt});
   return pending("CONFLICT_ARCHIVED",{archivePath:path,conflictReceipt:receipt});
  }
  const existing=read(path);
  if(existing){
   // Never adopt an unrelated same-named file, even if bytes coincide.
   if(!j||!exact(existing))return pending("CONFLICT_ARCHIVE_PATH_OCCUPIED",{archivePath:path});
   return finish(existing);
  }
  if(io.pathHasHistory(path))return pending("CONFLICT_ARCHIVE_HISTORY_REVIEW",{archivePath:path});
  if(!originalMatches())return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  if(!j){io.putIntent(key,next);j=next;}
  io.reserve();
  const guard=()=>authority()&&io.head()===h&&originalMatches()&&read(path)===null&&!io.pathHasHistory(path)&&canonical(io.getIntent(key))===canonical(j);
  if(!guard())return pending("CONFLICT_ARCHIVE_RECHECK_REQUIRED",{archivePath:path});
  io.createGitOnly({path,expectedHead:h,expectedAbsent:true,bytes:r.bytes,sha256:s.sha256,mime:s.mime},guard);
  return finish(read(path));
 }
 function driveToGit(io,request){
  const s=source(request);if(s.provider!=="drive")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const grant=io.publicationGrant(s);
   const allowed=g=>g&&g.explicitOwnerApproval===true&&((!g.grantKind||g.grantKind==="EXACT_REVIEW")&&g.contentReviewed===true||g.grantKind==="CONTINUING_SCOPE"&&g.futureAuthorContentApproved===true&&g.automaticScreeningPassed===true&&h64(g.policyDigest)&&id(g.scopeRuleId)&&id(g.routeKey)&&Number.isSafeInteger(g.routeRevision)&&g.routeRevision>0)&&g.metadataReviewed===true&&g.thirdPartyRightsReviewed===true&&g.sourceId===s.sourceId&&g.sourceVersion===s.sourceVersion&&g.representation===s.representation&&g.path===s.path&&g.sha256===s.sha256&&g.mime===s.mime&&g.bytes===s.bytes&&g.repository==="Secileya/Novel"&&g.branch==="main"&&g.layer==="PARALLEL_SOURCE_ONLY"&&g.canonWrite===false&&Number.isSafeInteger(g.revision)&&g.revision>0;
   if(!allowed(grant))return result("PUBLICATION_APPROVAL_REQUIRED");
   const c=io.claim(s.path,s);
   if(!c||c.sourceId!==s.sourceId||c.representation!==s.representation||c.path!==s.path||c.parallelPathApproved!==true||c.conflict!==false&&!(c.conflict===true&&c.conflictArchiveEligible===true))return result("ROUTE_CLAIM_REVIEW");
   const r=io.readPrivateStage(s);
   if(!r||r.objectId!==s.objectId||r.version!==s.destinationVersion||r.key!==s.key||r.privateVerified!==true)throw Error("V6_STAGE_READBACK");
   verifyBytes(io,s,r);
   if(!io.sourceCurrent(s))return result("SOURCE_ADVANCED");
   const head=io.head();if(!h40(head))throw Error("V6_GIT_HEAD");
   const locate=()=>{const o=io.readGit(s.path);if(o===null)return null;if(!o||o.path!==s.path||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_GIT_DESTINATION_READBACK");return o;};
   const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
   const prior=locate();
   const conflict=()=>archiveConflict(io,s,r,prior,grant,c,allowed);
   if(c.conflict===true)return prior&&exact(prior)?result("CONFLICT_CONTENT_PRESENT_AT_ORIGINAL",{source:s,existingBlob:prior.blob}):conflict();
   const currentAuthority=()=>io.sourceCurrent(s)&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(c)===canonical(io.claim(s.path,s));
   const key=io.digestText(JSON.stringify(["D2G",s.sourceId,s.sourceVersion,s.representation,s.path,s.sha256]));
   if(!h64(key))throw Error("V6_PLACEMENT_KEY");
   const receiptFor=o=>({path:s.path,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,destinationLocationVerified:true,destinationReadbackVerified:true});
   const readBase=()=>typeof io.getBaseline==="function"?io.getBaseline(s):null;
   const previous=readBase();
   const baseValid=b=>!!(b&&b.verified===true&&b.sourceId===s.sourceId&&b.representation===s.representation&&b.path===s.path&&b.mime===s.mime&&ver(b.sourceVersion)&&h40(b.commit)&&h40(b.blob)&&h64(b.sha256)&&h64(b.key)&&id(b.objectId)&&ver(b.destinationVersion)&&Number.isSafeInteger(b.bytes)&&b.bytes>=0);
   const cmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||(a===b?0:a>b?1:-1);};
   const journaled=io.getIntent(key);
   function intentFor(mode,base){return {key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,operation:mode,expectedBlob:base?base.blob:null};}
   function compatibleIntent(j,expected){
    // Preserve recovery for older V6 create-only intents. Never reinterpret
    // an old create intent as permission to update an existing file.
    const legacy={key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
    return canonical(j)===canonical(expected)||expected.operation==="CREATE"&&canonical(j)===canonical(legacy);
   }
   function finish(o,intent){
    const receipt=receiptFor(o);
    if(!currentAuthority())return result("HISTORICAL_VERSION_VERIFIED",{receipt});
    // A trusted durable baseline may only advance after current, exact readback.
    // Existing coincidental matches require explicit adoption or a prior intent.
    if(typeof io.recordBaseline==="function"&&(intent||c.adoptionApproved===true)){
     if(previous&&(!baseValid(previous)||cmp(s.sourceVersion,previous.sourceVersion)<0||cmp(s.sourceVersion,previous.sourceVersion)===0&&(previous.sha256!==s.sha256||previous.blob!==o.blob)))return result("BASELINE_REVIEW",{receipt});
     if(io.recordBaseline(s,receipt,intent,previous,c)!==true)return result("BASELINE_WRITE_PENDING",{receipt});
    }
    return result("CORRECT_LOCATION_VERIFIED",{receipt});
   }
   if(prior&&exact(prior)){
    if(journaled&&!compatibleIntent(journaled,intentFor(journaled.operation==="UPDATE"?"UPDATE":"CREATE",journaled.operation==="UPDATE"?{blob:journaled.expectedBlob}:null)))throw Error("V6_INTENT_MISMATCH");
    return finish(prior,journaled);
   }
   let mode="CREATE",expected=null;
   if(prior){
    // Update only a managed parallel file at its last independently verified
    // version. All other divergent content stays intact.
    if(!baseValid(previous)||c.managedUpdateApproved!==true||typeof io.verifyBaseline!=="function"||typeof io.updateGitOnly!=="function"||typeof io.recordBaseline!=="function")return conflict();
    if(cmp(s.sourceVersion,previous.sourceVersion)<=0||s.sha256===previous.sha256||prior.blob!==previous.blob||prior.bytes.length!==previous.bytes||io.digestBytes(prior.bytes)!==previous.sha256)return conflict();
    if(io.verifyBaseline(previous)!==true)return result("BASELINE_REVIEW",{source:s,existingBlob:prior.blob});
    mode="UPDATE";expected=previous;
   }else if(previous||io.pathHasHistory(s.path))return result("PATH_HISTORY_REVIEW");
   const intent=intentFor(mode,expected);
   if(journaled&&!compatibleIntent(journaled,intent))throw Error("V6_INTENT_MISMATCH");
   if(!journaled)io.putIntent(key,intent);
   io.reserve();
   const guard=()=>{
    if(!allowed(io.publicationGrant(s))||!currentAuthority()||io.head()!==head||canonical(readBase())!==canonical(previous))return false;
    const now=locate();
    return mode==="CREATE"?!now&&!io.pathHasHistory(s.path):!!(now&&now.blob===expected.blob&&now.bytes.length===expected.bytes&&io.digestBytes(now.bytes)===expected.sha256&&io.verifyBaseline(expected)===true);
   };
   if(!guard())return result("WRITE_RECHECK_REQUIRED");
   const request={path:s.path,expectedHead:head,bytes:r.bytes,sha256:s.sha256,mime:s.mime};
   if(mode==="CREATE")io.createGitOnly({...request,expectedAbsent:true},guard);
   else io.updateGitOnly({...request,expectedBlob:expected.blob},guard);
   const o=locate();if(!exact(o))return result("DESTINATION_READBACK_PENDING");
   return finish(o,journaled||intent);
  });
 }
 return {locate,gitToDrive,driveToGit,conflictPath,mirrorVersionPath};
}

/* Exact grants live only in the owner-only runtime jobs table. A path grant
 * is separate from content publication, and never adopts a changed blob. */
function v6LegacyAliasGrantValid(g){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),path=x=>typeof x==="string"&&x.length<=1800&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(y=>y&&y!=="."&&y!==".."&&!y.startsWith(".")&&!/[\\\x00-\x1f\x7f]/.test(y))&&!/(?:credential|secret|password|token|私密|密碼|金鑰|衍生閱讀|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(x);
 return !!(g&&Object.keys(g).sort().join(",")==="approved,blob,newId,oldGitPath,oldId,oldObservedPath,path"&&g.approved===true&&id(g.oldId)&&id(g.newId)&&g.oldId!==g.newId&&path(g.path)&&path(g.oldGitPath)&&path(g.oldObservedPath)&&g.oldObservedPath!==g.path&&g.oldGitPath!==g.path&&/^[a-f0-9]{40}$/.test(g.blob||""));
}
function v6LegacyAliasGrant(table,path){
 const rows=table?.legacyAdoptions;
 if(rows===undefined)return null;
 if(!Array.isArray(rows)||rows.length>1000)throw Error("V6_LEGACY_ALIAS_TABLE");
 const paths=new Set(),ids=new Set();for(const g of rows){if(!v6LegacyAliasGrantValid(g)||paths.has(g.path)||ids.has(g.newId))throw Error("V6_LEGACY_ALIAS_TABLE");paths.add(g.path);ids.add(g.newId);}
 // Do not allow the newly adopted ID to simultaneously be the old ID of
 // another grant: that would let a chain of aliases masquerade as locations.
 if(rows.some(g=>ids.has(g.oldId)))throw Error("V6_LEGACY_ALIAS_CHAIN");
 return rows.find(g=>g.path===path)||null;
}
function runV6PlacementTests(make,scopeAuthority){
 const E=make(),tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const H="a".repeat(64),G="b".repeat(40),C="c".repeat(40),path="小說/作品/01_章節/120_測試.txt",raw=[0,255,13,10];
 const digest=b=>JSON.stringify(b)===JSON.stringify(raw)?H:"f".repeat(64),gitBlob=b=>JSON.stringify(b)===JSON.stringify(raw)?G:"e".repeat(40);
 const s={provider:"github",repository:"Secileya/Novel",branch:"main",commit:C,blob:G,mode:"100644",path,sha256:H,bytes:raw.length,mime:"text/plain"};
 const b={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]};
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false,version:"1"});
 function fixture(){
  let f={items:{mirror:folder("mirror","小說","root"),p:folder("p","作品","mirror"),chap:folder("chap","01_章節","p")},data:{},journal:new Map(),alloc:0,writes:0,head:C,current:G,complete:true,approved:true};
  f.add=(id,parent,bytes=raw)=>{f.items[id]={id,name:"120_測試.txt",parents:[parent],mime:"text/plain",trashed:false,ownedByMe:true,shared:false,version:"1"};f.data[id]=bytes;};
  f.io={lock:fn=>fn(),rootMatches:r=>r==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:f.complete,items:Object.values(f.items).filter(x=>x.name===n&&x.parents[0]===p)}),control:()=>({...s,privateMirrorApproved:f.approved}),readPinnedGit:()=>({bytes:raw}),currentGitBlob:()=>f.current,digestBytes:digest,gitBlob,digestText:()=>H,readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:k=>f.journal.get(k),putIntent:(k,v)=>f.journal.set(k,v),allocateId:()=>"reserved"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes)=>{f.writes++;f.add(j.objectId,j.parentId,bytes);}};
  return f;
 }
 test("exact bytes at wrong parent do not satisfy",()=>{let f=fixture();f.add("old","p");let r=E.gitToDrive(f.io,b,s);return r.status==="CORRECT_LOCATION_VERIFIED"&&r.receipt.parentId==="chap"&&f.items.old&&f.writes===1;});
 test("legacy same ID same blob can adopt without new file",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let n=0;f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&n===1&&f.writes===0;});
 test("legacy different ID cannot adopt or create alternate",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"other",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 function aliasFixture(){
  const f=fixture(),oldPath="小說/作品/120_測試.txt",oldGitPath="小說/作品/原文.md",g={approved:true,path,oldObservedPath:oldPath,oldGitPath,oldId:"old",newId:"new",blob:G},base=f.io.control;
  f.add("old","p");f.add("new","chap");f.g=g;f.known={kind:"LEGACY_PATH_HINT",authority:"HISTORY_ONLY",objectId:"old",legacyBlob:G,path,legacyCommit:C};f.recorded=0;
  f.io.control=()=>({...base(),legacyAdoption:f.g});f.io.mirrorPathKnown=()=>f.known;f.io.verifyPrivatePath=p=>p===path?"chap":"p";f.io.recordLegacyAdoption=(s,r,k,g,prior)=>{f.recorded++;f.known={kind:"MIRROR_PATH_OBSERVED",id:r.id};return prior.id==="old"&&prior.path===oldPath;};
  return f;
 }
 test("explicit alias adopts existing independent exact copy without writes",()=>{let f=aliasFixture(),r=E.gitToDrive(f.io,b,s);return r.status==="CORRECT_LOCATION_VERIFIED"&&r.legacyAliasAdopted&&r.receipt.id==="new"&&f.recorded===1&&f.writes===0&&!!f.items.old;});
 test("alias grant absent or revoked refuses ID rebind",()=>{let f=aliasFixture();f.g=null;return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.recorded===0;});
 test("old alias content changed blocks new copy adoption",()=>{let f=aliasFixture();f.data.old=[2];return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("new copy wrong bytes blocks adoption",()=>{let f=aliasFixture();f.data.new=[2];return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("old alias outside private bound mirror held",()=>{let f=aliasFixture();f.io.verifyPrivatePath=p=>p===path?"chap":null;return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("old Git path changed blocks adoption",()=>{let f=aliasFixture();f.io.currentGitBlob=p=>p===path?G:"f".repeat(40);return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("late old identity change blocks adoption",()=>{let f=aliasFixture(),read=f.io.readDestination;f.io.readDestination=id=>{const r=read(id);if(id==="new")f.items.old={...f.items.old,version:"2"};return r;};return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("duplicate new grant identity and cross-chain rejected",()=>{let f=aliasFixture(),g=f.g,g2={...g,path:"小說/作品/other.txt",newId:"new2",oldId:g.newId};return v6LegacyAliasGrant({legacyAdoptions:[g]},path)===g&&fail(()=>v6LegacyAliasGrant({legacyAdoptions:[g,{...g,path:g2.path}]},path))&&fail(()=>v6LegacyAliasGrant({legacyAdoptions:[g,g2]},path));});
 test("legacy changed blob held before adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:"f".repeat(40)});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 test("legacy wrapper or different raw bytes held",()=>{let f=fixture();f.add("old","chap",[1]);f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_RAW_OR_FORMAT_REVIEW"&&f.writes===0;});
 test("legacy source change during verification cannot record adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let read=f.io.readDestination,n=0;f.io.readDestination=id=>{let x=read(id);f.current="e".repeat(40);return x;};f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="LEGACY_ADOPTION_RECHECK_REQUIRED"&&n===0;});
 test("existing observed ID replacement held",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"MIRROR_PATH_OBSERVED",id:"other"});return E.gitToDrive(f.io,b,s).status==="MIRROR_IDENTITY_REVIEW"&&f.writes===0;});
 test("existing exact location reused",()=>{let f=fixture();f.add("old","chap");return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===0;});
 test("source advanced during existing readback",()=>{let f=fixture();f.add("old","chap");let read=f.io.readDestination;f.io.readDestination=id=>{let r=read(id);f.current="e".repeat(40);return r;};return E.gitToDrive(f.io,b,s).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("conflict never overwritten",()=>{let f=fixture();f.add("old","chap",[1]);return E.gitToDrive(f.io,b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("duplicate name held",()=>{let f=fixture();f.add("old","chap");f.add("two","chap");return E.gitToDrive(f.io,b,s).status==="DESTINATION_COLLISION";});
 test("missing parent held",()=>{let f=fixture();delete f.items.chap;return E.gitToDrive(f.io,b,s).status==="PARENT_MISSING";});
 test("incomplete list never absence",()=>{let f=fixture();f.complete=false;return E.gitToDrive(f.io,b,s).status==="LIST_INCOMPLETE";});
 test("mirror moved",()=>{let f=fixture();f.items.mirror.parents=["other"];return E.gitToDrive(f.io,b,s).status==="ANCHOR_CHANGED";});
 test("pinned Git mismatch",()=>{let f=fixture();f.io.readPinnedGit=()=>({bytes:[0,0,0,0]});return fail(()=>E.gitToDrive(f.io,b,s))&&f.writes===0;});
 test("source advanced before write",()=>{let f=fixture();f.current="e".repeat(40);return E.gitToDrive(f.io,b,s).status==="SOURCE_ADVANCED";});
 test("lost response no duplicate",()=>{let f=fixture(),c=f.io.createOnly;f.io.createOnly=(...x)=>{c(...x);throw Error("lost");};let yes=fail(()=>E.gitToDrive(f.io,b,s));f.io.createOnly=c;return yes&&E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("intent moved cannot recreate",()=>{let f=fixture();f.io.createOnly=(j)=>{f.add(j.objectId,"p");throw Error("lost");};fail(()=>E.gitToDrive(f.io,b,s));return E.gitToDrive(f.io,b,s).status==="INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION";});
 function versions(){
  const f=fixture(),control=f.io.control;f.add("old","chap",[1]);f.v=new Map();f.b={...b,writerId:"writer"};f.versionApproved=true;
  f.io.control=()=>({...control(),versionArchiveApproved:f.versionApproved});
  f.io.getMirrorVersion=k=>f.v.get(k)||null;
  f.io.recordMirrorVersion=(s,r,j)=>{f.v.set(j.key,r);return true;};
  f.io.createVersionOnly=(j,bytes,mime,guard)=>{if(!guard())throw Error("guard");f.writes++;f.add(j.objectId,j.parentId,bytes);f.items[j.objectId].name=j.name;f.items[j.objectId].appProperties={novelV6Placement:j.key,novelV6Writer:"writer"};};
  return f;
 }
 test("Git version saved beside divergent Drive original",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);return r.status==="MIRROR_VERSION_PRESERVED"&&r.archivePath===E.mirrorVersionPath(s)&&f.data.old[0]===1&&f.writes===1&&r.versionReceipt.canonSelected===false;});
 test("Git mirror version idempotent",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("no archive opt in no mutation",()=>{let f=versions();f.versionApproved=false;return E.gitToDrive(f.io,f.b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("original changes just before creation stops",()=>{let f=versions();f.io.reserve=()=>{f.items.old.version="2";};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("source advances before create stops",()=>{let f=versions();f.io.reserve=()=>{f.current="e".repeat(40);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost mirror version response recovered by reserved identity",()=>{let f=versions(),create=f.io.createVersionOnly;f.io.createVersionOnly=(...x)=>{create(...x);throw Error("lost");};let lost=fail(()=>E.gitToDrive(f.io,f.b,s));f.io.createVersionOnly=create;return lost&&E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("deleted verified alternate not recreated",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);delete f.items[r.versionReceipt.id];return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_MISSING_REVIEW"&&f.writes===1;});
 test("unrelated same-name alternate never adopted",()=>{let f=versions();f.add("stranger","chap");f.items.stranger.name=E.mirrorVersionPath(s).split("/").pop();return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PATH_OCCUPIED"&&f.writes===0;});
 test("native original kept without attempting raw download",()=>{let f=versions();f.items.old.mime="application/vnd.google-apps.document";let read=f.io.readDestination;f.io.readDestination=k=>{if(k==="old")throw Error("native");return read(k);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.items.old.mime==="application/vnd.google-apps.document";});
 test("deleted original after adjacent version is not recreated",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);delete f.items.old;return E.gitToDrive(f.io,f.b,s).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;});
 test("later original edit retains version without claiming resolved",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);f.items.old.version="2";return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_HISTORICAL_REVIEW"&&f.writes===1;});
 test("original observed at old blob blocks different blob recreation",()=>{let f=fixture(),known=null;f.io.rememberMirrorPath=(s,r)=>{known=r;return true;};f.io.mirrorPathHistory=()=>known;f.add("old","chap");if(E.gitToDrive(f.io,b,s).status!=="CORRECT_LOCATION_VERIFIED")return false;delete f.items.old;const next={...s,blob:"e".repeat(40),sha256:"f".repeat(64)};f.current=next.blob;f.io.control=()=>({...next,privateMirrorApproved:true});f.io.readPinnedGit=()=>({bytes:[1,2,3,4]});return E.gitToDrive(f.io,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===0;});
 test("path history persistence failure cannot report exact",()=>{let f=fixture();f.add("old","chap");f.io.rememberMirrorPath=()=>false;return E.gitToDrive(f.io,b,s).status==="MIRROR_PATH_HISTORY_PENDING";});
 const d={provider:"drive",sourceId:"src",sourceVersion:"3",objectId:"stage",destinationVersion:"1",key:H,representation:"RAW",authority:"PRIVATE_STAGE_ONLY",path,sha256:H,mime:"text/plain",bytes:4};
 function forward(){
  let f={grant:{...d,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1},current:true,claim:{sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true},j:new Map(),dest:null,writes:0,history:false};
  f.io={lock:fn=>fn(),publicationGrant:()=>f.grant,claim:()=>f.claim,readPrivateStage:()=>({objectId:"stage",version:"1",key:H,privateVerified:true,bytes:raw}),sourceCurrent:()=>f.current,head:()=>C,readGit:()=>f.dest,pathHasHistory:()=>f.history,digestText:()=>H,digestBytes:digest,gitBlob,getIntent:k=>f.j.get(k),putIntent:(k,v)=>f.j.set(k,v),reserve:()=>{},createGitOnly:x=>{if(f.dest)throw Error("exists");f.writes++;f.dest={path:x.path,commit:C,blob:G,mode:"100644",bytes:x.bytes};}};return f;
 }
 test("no grant no public write",()=>{let f=forward();f.grant=null;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 test("route alone no grant",()=>{let f=forward();delete f.grant.contentReviewed;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("companion collision blocks",()=>{let f=forward();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW";});
 test("canonical write denied",()=>{let f=forward();f.grant.canonWrite=true;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("exact approved creation",()=>{let f=forward();return E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("source advanced during Git readback",()=>{let f=forward();f.dest={path,commit:C,blob:G,mode:"100644",bytes:raw};let read=f.io.readGit;f.io.readGit=()=>{f.current=false;return read();};return E.driveToGit(f.io,d).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("existing divergent version preserved",()=>{let f=forward();f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("deleted path history not recreated",()=>{let f=forward();f.history=true;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("revoked just before write",()=>{let f=forward();f.io.reserve=()=>{f.grant=null;};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost Git response recovers exact path",()=>{let f=forward(),c=f.io.createGitOnly;f.io.createGitOnly=x=>{c(x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=c;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("sorted durable Git intent resumes after interrupted create",()=>{let f=forward(),create=f.io.createGitOnly;f.io.putIntent=(k,v)=>f.j.set(k,Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])));f.io.createGitOnly=()=>{throw Error("interrupted");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("stage mismatch blocked",()=>{let f=forward();f.io.readPrivateStage=()=>({objectId:"bad"});return fail(()=>E.driveToGit(f.io,d))&&f.writes===0;});
 function updating(){
  let f=forward();const old="e".repeat(40),oldHash="f".repeat(64),oldBytes=[1];
  f.dest={path,commit:C,blob:old,mode:"100644",bytes:oldBytes};
  f.base={verified:true,sourceId:d.sourceId,sourceVersion:"2",representation:d.representation,path:d.path,mime:d.mime,commit:C,blob:old,sha256:oldHash,key:H,objectId:"oldstage",destinationVersion:"1",bytes:1};
  f.claim.managedUpdateApproved=true;f.io.getBaseline=()=>f.base;f.io.verifyBaseline=()=>true;
  f.io.recordBaseline=(s,r,j,b)=>{f.base={verified:true,...s,...r};return true;};
  f.io.updateGitOnly=(r,guard)=>{if(!guard()||r.expectedBlob!==f.dest.blob)throw Error("CAS");f.writes++;f.dest={path,commit:C,blob:G,mode:"100644",bytes:r.bytes};};
  return f;
 }
 test("single-side change updates only verified managed baseline",()=>{let f=updating();let r=E.driveToGit(f.io,d);return r.status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.sourceVersion===d.sourceVersion&&f.base.blob===G;});
 test("changed destination retains both sides",()=>{let f=updating();f.base={...f.base,blob:"d".repeat(40)};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("no explicit managed update scope no update",()=>{let f=updating();f.claim.managedUpdateApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("unverified historical baseline no update",()=>{let f=updating();f.io.verifyBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_REVIEW"&&f.writes===0;});
 test("source rollback not promoted",()=>{let f=updating();f.base.sourceVersion="4";return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("lost update response recovers from exact readback",()=>{let f=updating(),u=f.io.updateGitOnly;f.io.updateGitOnly=(...x)=>{u(...x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.updateGitOnly=u;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.blob===G;});
 test("destination removed after verified baseline not recreated",()=>{let f=updating();f.dest=null;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("baseline persistence failure not reported complete",()=>{let f=updating();f.io.recordBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_WRITE_PENDING"&&f.writes===1;});
 function conflictFixture(){
  const f=forward(),hash=v=>{let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
  f.io.digestText=hash;f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};
  f.extra=new Map();f.archives=new Map();f.conflictApproved=true;
  f.io.readGit=p=>p===path?f.dest:f.extra.get(p)||null;
  f.io.conflictClaim=(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:false,parallelPathApproved:true,conflictArchiveApproved:true});
  f.io.conflictGrant=(s,x)=>f.conflictApproved?{...s,originalPath:s.path,originalBlob:x.originalBlob,path:x.archivePath,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_CONFLICT_ONLY",canonWrite:false,explicitOwnerApproval:true,conflictArchiveApproved:true,revision:1,parentGrantDigest:hash(canonicalTest(f.grant))}:null;
  function canonicalTest(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonicalTest).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonicalTest(x[k])).join(",")+"}";}
  f.io.createGitOnly=(r,guard)=>{if(!guard()||r.path===path||f.extra.has(r.path))throw Error("CAS");f.writes++;f.extra.set(r.path,{path:r.path,commit:C,blob:G,mode:"100644",bytes:r.bytes});};
  f.io.recordConflict=(s,r,j,claim)=>{if(!j||!f.j.has(j.key))return false;f.archives.set(r.path,r);return true;};
  return f;
 }
 test("approved conflict creates adjacent immutable edition, preserves original",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d);return r.status==="CONFLICT_ARCHIVED"&&r.archivePath.startsWith("小說/作品/01_章節/120_測試_Drive異版_v3_")&&r.archivePath.endsWith(".txt")&&f.dest.blob==="e".repeat(40)&&f.extra.size===1&&f.writes===1&&r.conflictReceipt.canonSelected===false;});
 test("conflict re-run recovers same path without another commit",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d),q=E.driveToGit(f.io,d);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.writes===1;});
 test("regular publication approval not sufficient for conflict path",()=>{let f=conflictFixture();f.conflictApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("late conflict revocation no write",()=>{let f=conflictFixture();f.io.reserve=()=>{f.conflictApproved=false;};return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.writes===0;});
 test("existing unrelated conflict edition never adopted or overwritten",()=>{let f=conflictFixture(),p=E.conflictPath(d,f.io.digestText);f.extra.set(p,{path:p,commit:C,blob:G,mode:"100644",bytes:raw});return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_PATH_OCCUPIED"&&f.writes===0;});
 test("lost archive response recovers same intent",()=>{let f=conflictFixture(),create=f.io.createGitOnly;f.io.createGitOnly=(...a)=>{create(...a);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("deleted archive path not automatically recreated",()=>{let f=conflictFixture();f.io.pathHasHistory=p=>p!==path;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_HISTORY_REVIEW"&&f.writes===0;});
 test("same chapter claim collision archives without selecting an original",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.dest===null&&f.writes===1;});
 test("claim lookup receives exact source and representation for collisions",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;f.io.claim=(p,s)=>p===path&&s&&s.sourceId===d.sourceId&&s.representation===d.representation?f.claim:null;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("unreviewed claim collision cannot archive",()=>{let f=conflictFixture();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW"&&f.writes===0;});
 test("native companion conflict names share stem without source ID",()=>{let f=conflictFixture(),p=E.conflictPath({...d,representation:"NATIVE_TEXT"},f.io.digestText),q=E.conflictPath({...d,path:path.replace(/\.txt$/,".docx"),representation:"NATIVE_DOCX"},f.io.digestText);return p.slice(0,-4)===q.slice(0,-5)&&!p.includes(d.sourceId);});
 test("conflict archive receipt failure not reported complete",()=>{let f=conflictFixture();f.io.recordConflict=()=>false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECEIPT_PENDING"&&f.writes===1;});
 if(scopeAuthority){
  const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"創作",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:"小說/作品/01_章節",representations:["RAW"],mimes:["text/plain"],maxBytes:20*1024*1024}]};
  const evidence={liveVerified:true,ancestryVerified:true,sourceId:d.sourceId,sourceVersion:d.sourceVersion,sha256:H,bytes:d.bytes,mime:d.mime,representation:d.representation,path:d.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:d.sourceId,version:d.sourceVersion,name:"120_測試.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"創作"}],screening:{passed:true,sha256:H,mime:d.mime,representation:d.representation,bytes:d.bytes},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:d.representation,path:d.path}};
  const grant=(p=policy,x=evidence)=>scopeAuthority.issue(p,{revision:p.revision,digest:H},d,x).grant;
  test("actual continuing authority integrates with create-only placement",()=>{let f=forward();f.grant=grant();return f.grant&&f.grant.contentReviewed===undefined&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
  test("continuing grant rechecked on revocation",()=>{let f=forward();f.grant=grant();f.io.reserve=()=>{f.grant=grant({...policy,revision:2,rules:[]});};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
  test("scope grant without current screening denied",()=>{let f=forward();f.grant={...grant(),automaticScreeningPassed:false};return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 }
 return tests;
}


/* novel_sync_v6/placement_journal.js */
/* V6 adapted placement journal: immutable intents, separate scope from private raw transfer, pinned mirror ancestor binding. */
function buildV6PlacementJournal(S,io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 if(!b||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!id(b.journalFolderId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_PLACEMENT_JOURNAL_CONFIG");
 const scope="v6_placement_intents",sealScope="v6_placement_binding",seal=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor}));
 if(!hex(seal))throw Error("V6_PLACEMENT_SEAL");
 const store=S.build({...io,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_PLACEMENT_LOCK");const h=store.loadHeader(),p=io.head(sealScope);if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_PLACEMENT_BINDING_LOST");return h;}
 function lock(fn){if(held)throw Error("V6_PLACEMENT_NESTED_LOCK");return io.lock(()=>store.withPinnedManifest(()=>{held=true;try{const h=store.loadHeader(),p=io.head(sealScope);if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));io.setHead(sealScope,{digest:seal});}header();return fn();}finally{held=false;}}));}
 function get(k){if(!hex(k))throw Error("V6_PLACEMENT_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_PLACEMENT_CAS");return r.state.rows[k]||null;}
 function put(k,j){
  if(!hex(k)||!j||j.key!==k||typeof j.path!=="string"||!j.path.startsWith("小說/")||!j.path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f]/.test(x)))throw Error("V6_PLACEMENT_INTENT");
  const drive=id(j.objectId)&&id(j.parentId)&&typeof j.name==="string"&&j.name===j.path.split("/").pop()&&(j.sha256===undefined||hex(j.sha256));
  const github=id(j.sourceId)&&typeof j.sourceVersion==="string"&&/^[0-9]{1,40}$/.test(j.sourceVersion)&&["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.representation)&&hex(j.sha256)&&j.objectId===undefined;
  if(!drive&&!github)throw Error("V6_PLACEMENT_INTENT_TYPE");
  const h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(j))throw Error("V6_PLACEMENT_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=j;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(j))throw Error("V6_PLACEMENT_INTENT_READBACK");
 }
 // Baseline is a verified current observation, distinct from immutable intents.
 // Its predecessor and per-version receipt stay in the immutable store history.
 const version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 function baselineKey(s){
  if(!s||!id(s.sourceId)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||typeof s.path!=="string"||!s.path.startsWith("小說/"))throw Error("V6_BASELINE_IDENTITY");
  const k=io.digest(S.canonical(["V6_D2G_BASELINE",s.sourceId,s.representation,s.path]));
  if(!hex(k))throw Error("V6_BASELINE_KEY");return k;
 }
 function getBaseline(s){return get(baselineKey(s));}
 function recordBaseline(s,r,intent,previous,claim){
  const k=baselineKey(s);
  if(!claim||claim.sourceId!==s.sourceId||claim.representation!==s.representation||claim.path!==s.path||claim.conflict!==false||claim.parallelPathApproved!==true||(!intent&&claim.adoptionApproved!==true)||!version(s.sourceVersion)||!id(s.objectId)||!version(s.destinationVersion)||!hex(s.key)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string"||!r||r.path!==s.path||r.sha256!==s.sha256||r.bytes!==s.bytes||!blob(r.commit)||!blob(r.blob)||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true)throw Error("V6_BASELINE_WITNESS");
  if(intent){
   if(!hex(intent.key)||intent.key===k||intent.sourceId!==s.sourceId||intent.sourceVersion!==s.sourceVersion||intent.representation!==s.representation||intent.path!==s.path||intent.sha256!==s.sha256||S.canonical(get(intent.key))!==S.canonical(intent))throw Error("V6_BASELINE_INTENT");
  }
  const h=header(),old=get(k);
  if(S.canonical(old)!==S.canonical(previous||null))throw Error("V6_BASELINE_CAS");
  const next={kind:"VERIFIED_D2G_BASELINE",verified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,path:s.path,mime:s.mime,sha256:s.sha256,bytes:s.bytes,objectId:s.objectId,destinationVersion:s.destinationVersion,key:s.key,commit:r.commit,blob:r.blob};
  if(old){
   if(old.kind!=="VERIFIED_D2G_BASELINE"||old.sourceId!==s.sourceId||old.path!==s.path||old.representation!==s.representation)throw Error("V6_BASELINE_COLLISION");
   const a=s.sourceVersion.replace(/^0+(?=\d)/,""),z=old.sourceVersion.replace(/^0+(?=\d)/,"");
   if(a.length<z.length||a.length===z.length&&a<z)throw Error("V6_BASELINE_ROLLBACK");
   if(a===z){if(old.sha256!==next.sha256||old.blob!==next.blob||old.mime!==next.mime||old.bytes!==next.bytes)throw Error("V6_BASELINE_SAME_VERSION_CONFLICT");return true;}
   if(intent&&intent.operation==="UPDATE"&&intent.expectedBlob!==old.blob)throw Error("V6_BASELINE_PREDECESSOR");
  }else if(intent&&intent.operation==="UPDATE")throw Error("V6_BASELINE_PREDECESSOR");
  const rk=io.digest(S.canonical(["V6_D2G_VERSION",s.sourceId,s.representation,s.path,s.sourceVersion,s.sha256]));
  if(!hex(rk)||rk===k)throw Error("V6_BASELINE_VERSION_KEY");
  store.transactionKeys(h.state.revision,[k,rk],state=>{
   const prior=state.receipts[rk];if(prior&&S.canonical(prior)!==S.canonical(next))throw Error("V6_BASELINE_IMMUTABLE_VERSION");
   state.rows[k]=next;state.receipts[rk]=next;state.revision++;return state;
  });
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_BASELINE_READBACK");
  return true;
 }
 function conflictReceiptKey(intentKey){
  if(!hex(intentKey))throw Error("V6_CONFLICT_RECEIPT_KEY");
  const k=io.digest(S.canonical(["V6_CONFLICT_RECEIPT",intentKey]));
  if(!hex(k)||k===intentKey)throw Error("V6_CONFLICT_RECEIPT_COLLISION");
  return k;
 }
 function getConflict(intentKey){return get(conflictReceiptKey(intentKey));}
 function recordConflict(s,r,j,claim){
  if(!s||!j||j.operation!=="CONFLICT_CREATE"||!hex(j.key)||S.canonical(get(j.key))!==S.canonical(j)||!claim||claim.conflict!==false||claim.parallelPathApproved!==true||claim.conflictArchiveApproved!==true||claim.sourceId!==s.sourceId||claim.representation!==s.representation||claim.originalPath!==s.path||claim.path!==j.path||j.originalPath!==s.path||j.path===s.path||j.path.slice(0,j.path.lastIndexOf("/"))!==s.path.slice(0,s.path.lastIndexOf("/"))||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.sha256!==s.sha256||!hex(s.key)||!id(s.objectId)||!version(s.destinationVersion)||!version(s.sourceVersion)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string"||!r||r.originalPath!==s.path||r.path!==j.path||r.originalBlob!==j.originalBlob||j.originalBlob!==null&&!blob(j.originalBlob)||r.sourceId!==s.sourceId||r.sourceVersion!==s.sourceVersion||r.representation!==s.representation||r.sourceStageKey!==s.key||r.sourceStageObjectId!==s.objectId||r.sourceStageVersion!==s.destinationVersion||r.mime!==s.mime||r.sha256!==s.sha256||r.bytes!==s.bytes||!blob(r.commit)||!blob(r.blob)||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true||r.authority!=="PARALLEL_CONFLICT_ONLY"||r.canonSelected!==false)throw Error("V6_CONFLICT_RECEIPT_WITNESS");
  const k=conflictReceiptKey(j.key),h=header(),old=get(k),next={kind:"VERIFIED_CONFLICT_EDITION",intentKey:j.key,...r};
  const stable=x=>{const v={...x};delete v.commit;return S.canonical(v);};
  if(old){if(stable(old)!==stable(next))throw Error("V6_CONFLICT_RECEIPT_IMMUTABLE");return true;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_CONFLICT_RECEIPT_READBACK");
  return true;
 }
 function mirrorReceiptKey(k){if(!hex(k))throw Error("V6_MIRROR_VERSION_KEY");const v=io.digest(S.canonical(["V6_MIRROR_VERSION_RECEIPT",k]));if(!hex(v)||v===k)throw Error("V6_MIRROR_VERSION_RECEIPT_KEY");return v;}
 function getMirrorVersion(k){return get(mirrorReceiptKey(k));}
 function recordMirrorVersion(s,r,j){
  if(!s||s.provider!=="github"||s.repository!=="Secileya/Novel"||s.branch!=="main"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||!j||j.operation!=="G2D_VERSION_CREATE"||!hex(j.key)||S.canonical(get(j.key))!==S.canonical(j)||j.originalPath!==s.path||j.path===s.path||j.path.slice(0,j.path.lastIndexOf("/"))!==s.path.slice(0,s.path.lastIndexOf("/"))||!id(j.originalId)||!version(j.originalVersion)||!id(j.objectId)||j.objectId===j.originalId||!id(j.parentId)||j.blob!==s.blob||j.sha256!==s.sha256||j.mime!==s.mime||j.bytes!==s.bytes||!Number.isSafeInteger(s.bytes)||s.bytes<0||!r||r.provider!=="drive"||r.intentKey!==j.key||r.originalPath!==s.path||r.originalId!==j.originalId||r.originalVersion!==j.originalVersion||r.path!==j.path||r.parentId!==j.parentId||r.id!==j.objectId||!version(r.version)||r.sourceCommit!==s.commit||r.blob!==s.blob||r.sha256!==s.sha256||r.mime!==s.mime||r.bytes!==s.bytes||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true||r.authority!=="PRIVATE_MIRROR_VERSION"||r.canonSelected!==false)throw Error("V6_MIRROR_VERSION_WITNESS");
  const k=mirrorReceiptKey(j.key),h=header(),old=get(k),next={...r,kind:"VERIFIED_MIRROR_VERSION"};
  const stable=x=>{const v={...x};delete v.sourceCommit;return S.canonical(v);};
  if(old){if(stable(old)!==stable(next))throw Error("V6_MIRROR_VERSION_IMMUTABLE");return true;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_MIRROR_VERSION_READBACK");return true;
 }
 // Observations reserve path history, not ownership or authority to overwrite.
 function pathKey(path){
  if(typeof path!=="string"||!path.startsWith("小說/")||!path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f]/.test(x)))throw Error("V6_MIRROR_PATH");
  const k=io.digest(S.canonical(["V6_MIRROR_PATH_OBSERVED",path]));if(!hex(k))throw Error("V6_MIRROR_PATH_KEY");return k;
 }
 function legacyKey(label,x){const k=io.digest(S.canonical([label,x]));if(!hex(k))throw Error("V6_LEGACY_REPAIR_KEY");return k;}
 function saveLegacyCandidate(report,mime){
  const evidence=v6LegacyRepairEvidence(report,mime),key=legacyKey("V6_LEGACY_REPAIR_CANDIDATE",evidence),next={kind:"LEGACY_REPAIR_CANDIDATE",key,evidence},h=header(),old=get(key);
  if(old){if(S.canonical(old)!==S.canonical(next))throw Error("V6_LEGACY_CANDIDATE_COLLISION");return old;}
  store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=next;s.revision++;return s;});
  if(S.canonical(get(key))!==S.canonical(next))throw Error("V6_LEGACY_CANDIDATE_READBACK");return next;
 }
 function putLegacyDispatch(k,d){
  const j=get(d?.intentKey),c=j&&get(j.candidateKey);
  if(!j||j.operation!=="G2D_LEGACY_REPAIR"||!c||c.kind!=="LEGACY_REPAIR_CANDIDATE"||k!==legacyKey("V6_LEGACY_REPAIR_DISPATCH",j.key)||S.canonical(d)!==S.canonical({kind:"LEGACY_REPAIR_DISPATCH",key:k,intentKey:j.key,candidateKey:c.key}))throw Error("V6_LEGACY_DISPATCH");
  const h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(d))throw Error("V6_LEGACY_DISPATCH_COLLISION");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=d;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(d))throw Error("V6_LEGACY_DISPATCH_READBACK");
 }
 function getLegacyRepairReceipt(path){return get(legacyKey("V6_LEGACY_REPAIR_RECEIPT",legacyKey("V6_LEGACY_REPAIR_INTENT",path)));}
 function recordLegacyRepair(j,c,r){
  const e=c?.evidence,k=legacyKey("V6_LEGACY_REPAIR_INTENT",e?.path),rk=legacyKey("V6_LEGACY_REPAIR_RECEIPT",k),pk=pathKey(e.path),dk=legacyKey("V6_LEGACY_REPAIR_DISPATCH",k);
  if(!e||!j||j.key!==k||j.operation!=="G2D_LEGACY_REPAIR"||!id(j.objectId)||j.objectId===e.originalId||j.candidateKey!==c.key||c.kind!=="LEGACY_REPAIR_CANDIDATE"||legacyKey("V6_LEGACY_REPAIR_CANDIDATE",e)!==c.key||S.canonical(get(k))!==S.canonical(j)||S.canonical(get(c.key))!==S.canonical(c)||S.canonical(get(dk))!==S.canonical({kind:"LEGACY_REPAIR_DISPATCH",key:dk,intentKey:k,candidateKey:c.key})||!r||!version(r.version))throw Error("V6_LEGACY_REPAIR_RECEIPT_INPUT");
  const expected={kind:"VERIFIED_LEGACY_REPAIR",intentKey:k,candidateKey:c.key,path:e.path,id:j.objectId,parentId:e.parentId,version:r.version,originalId:e.originalId,originalPath:e.observedPath,originalVersion:e.originalVersion,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,gitCommit:e.gitCommit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};
  const intent={key:k,operation:"G2D_LEGACY_REPAIR",candidateKey:c.key,path:e.path,name:e.path.split("/").pop(),parentId:e.parentId,originalId:e.originalId,originalVersion:e.originalVersion,originalPath:e.observedPath,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,objectId:j.objectId};
  if(S.canonical(j)!==S.canonical(intent)||S.canonical(r)!==S.canonical(expected))throw Error("V6_LEGACY_REPAIR_RECEIPT_WITNESS");
  const h=header(),old=get(pk),prior=get(rk);
  if(prior)return S.canonical(prior)===S.canonical(r)&&old?.kind==="MIRROR_PATH_OBSERVED"&&old.id===r.id&&old.legacyRepairIntent===k;
  if(!old||old.kind!=="LEGACY_PATH_HINT"||old.path!==e.path||old.objectId!==e.originalId||old.legacyBlob!==e.blob||old.legacyCommit!==e.legacyCommit||old.authority!=="HISTORY_ONLY")return false;
  const next={kind:"MIRROR_PATH_OBSERVED",path:e.path,id:r.id,parentId:e.parentId,version:r.version,blob:e.blob,sha256:e.sha256,bytes:e.bytes,sourceCommit:e.gitCommit,legacyOrigin:{legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId},legacyRepairIntent:k};
  store.transactionKeys(h.state.revision,[pk,rk],s=>{s.rows[pk]=next;s.rows[rk]=r;s.revision++;return s;});
  if(S.canonical(get(pk))!==S.canonical(next)||S.canonical(get(rk))!==S.canonical(r))throw Error("V6_LEGACY_REPAIR_RECEIPT_READBACK");return true;
 }
 function recordLegacyAdoption(s,r,old,g,prior){
  if(!v6LegacyAliasGrantValid(g)||!s||s.provider!=="github"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||g.path!==s.path||g.blob!==s.blob||!old||old.kind!=="LEGACY_PATH_HINT"||old.authority!=="HISTORY_ONLY"||old.path!==s.path||old.objectId!==g.oldId||old.legacyBlob!==s.blob||!blob(old.legacyCommit)||!r||r.provider!=="drive"||r.id!==g.newId||r.path!==s.path||!id(r.parentId)||!version(r.version)||r.blob!==s.blob||r.sha256!==s.sha256||r.bytes!==s.bytes||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.destinationReadbackVerified!==true||r.destinationLocationVerified!==true||!prior||prior.id!==g.oldId||prior.path!==g.oldObservedPath||prior.gitPath!==g.oldGitPath||!id(prior.parentId)||!version(prior.version)||prior.blob!==s.blob||prior.sha256!==s.sha256||prior.bytes!==s.bytes||prior.readbackVerified!==true||prior.locationVerified!==true)throw Error("V6_LEGACY_ALIAS_WITNESS");
  const pk=pathKey(s.path),rk=legacyKey("V6_LEGACY_ALIAS_ADOPTION",s.path),h=header(),current=get(pk),saved=get(rk);
  const receipt={kind:"VERIFIED_LEGACY_ALIAS_ADOPTION",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit,legacyOrigin:{legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId},prior,canonSelected:false,originalPreserved:true};
  const next={kind:"MIRROR_PATH_OBSERVED",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit,legacyOrigin:receipt.legacyOrigin,legacyAliasReceipt:rk};
  if(saved)return S.canonical(saved)===S.canonical(receipt)&&S.canonical(current)===S.canonical(next);
  if(S.canonical(current)!==S.canonical(old)||pk===rk)return false;
  store.transactionKeys(h.state.revision,[pk,rk],state=>{state.rows[pk]=next;state.rows[rk]=receipt;state.revision++;return state;});
  if(S.canonical(get(pk))!==S.canonical(next)||S.canonical(get(rk))!==S.canonical(receipt))throw Error("V6_LEGACY_ALIAS_READBACK");
  return true;
 }
 function mirrorPathKnown(path){
  const k=pathKey(path),known=get(k);
  if(known&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path))throw Error("V6_MIRROR_PATH_COLLISION");
  return known||null;
 }
 // Capacity-only historical receipts, never placement or publication authority.
 function mirrorCapacityReceipts(){
  const h=header(),all=store.loadFromHeader(h);
  if(!all||all.state.revision!==h.state.revision)throw Error("V6_CAPACITY_RECEIPT_RACE");
  return Object.entries(all.state.rows).filter(([k,v])=>v?.kind==="MIRROR_PATH_OBSERVED"&&k===pathKey(v.path)).map(([,v])=>v);
 }
 function mirrorPathHistory(path){
  const k=pathKey(path),h=header(),known=get(k);
  if(known){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path)throw Error("V6_MIRROR_PATH_COLLISION");return known;}
  // Compatibility with pre-index V6 intents. Absence is not established by a
  // missing new-format key; scan immutable legacy rows before first creation.
  const all=store.load();if(!all||all.state.revision!==h.state.revision)throw Error("V6_MIRROR_HISTORY_RACE");
  for(const v of Object.values(all.state.rows)){
   if(v&&id(v.objectId)&&id(v.parentId)&&hex(v.sha256)&&(v.path===path||v.operation==="G2D_VERSION_CREATE"&&v.originalPath===path))return {kind:"LEGACY_MIRROR_INTENT",path,objectId:v.originalId||v.objectId,intentKey:v.key};
  }
  return null;
 }
 function rememberMirrorPath(s,r){
  const k=pathKey(s.path);
  if(!s||s.provider!=="github"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||!r||r.provider!=="drive"||r.path!==s.path||!id(r.id)||!id(r.parentId)||!version(r.version)||r.blob!==s.blob||r.sha256!==s.sha256||r.bytes!==s.bytes||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true)throw Error("V6_MIRROR_PATH_WITNESS");
  const h=header(),old=get(k),next={kind:"MIRROR_PATH_OBSERVED",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit};
  if(old){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind)||old.path!==next.path)throw Error("V6_MIRROR_PATH_COLLISION");if(old.kind===next.kind)return old.id===r.id;if(old.objectId!==r.id||old.legacyBlob!==s.blob||old.authority!=="HISTORY_ONLY")return false;next.legacyOrigin={legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId};}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_MIRROR_PATH_READBACK");return true;
 }
 // Import only one legacy historical claim per step. It can block unsafe
 // creation but never proves exact placement or grants publication rights.
 function rememberLegacyHint(plan,row){
  if(freshAuthorization())throw Error("V6_FRESH_LEGACY_ACTIVE_HINT_FORBIDDEN");
  if(!plan||plan.authority!=="READ_ONLY_MIGRATION_PLAN"||!blob(plan.legacyCommit)||!blob(plan.currentCommit)||!row||row.authority!=="MIGRATION_EVIDENCE_ONLY"||!blob(row.legacyBlob)||!id(row.legacyDriveId)||!Array.isArray(plan.rows)||!plan.rows.includes(row)||row.status==="LEGACY_EXCLUDED_REVIEW")throw Error("V6_LEGACY_HINT");
  const k=pathKey(row.path),h=header(),old=get(k);
  if(old){if(old.path!==row.path||!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind))throw Error("V6_MIRROR_PATH_COLLISION");return true;}
  const next={kind:"LEGACY_PATH_HINT",path:row.path,legacyCommit:plan.legacyCommit,legacyBlob:row.legacyBlob,objectId:row.legacyDriveId,authority:"HISTORY_ONLY"};
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_LEGACY_HINT_READBACK");return true;
 }
 // Fixed private V3 index snapshot -> bounded atomic history-only imports.
 // Cursor and imported hints commit together; no public writes, no adoption.
 // The old mirror remains intact. A freshly installed, independently sealed
 // mirror may rebuild from Git instead of adopting foreign Drive IDs.
 // The immutable private snapshot is the detached history; no old ID becomes
 // an active location claim in this target. Authorize only on an empty journal.
 const freshKey=()=>legacyKey("V6_FRESH_MIRROR_MIGRATION",seal);
 function freshBindingOK(x){
  return !!(x&&x.mode==="FRESH_MIRROR_REBUILD"&&x.ownerApproved===true&&x.writerId===b.writerId&&x.rootId===b.rootId&&x.mirrorId===b.mirrorId&&x.journalFolderId===b.journalFolderId&&b.isolated===true&&id(x.fileId)&&id(x.folderId)&&new Set([x.fileId,x.folderId,b.rootId,b.mirrorId,b.journalFolderId]).size===5&&hex(x.digest)&&blob(x.sourceCommit)&&Number.isSafeInteger(x.total)&&x.total>0&&x.total<=50000&&Number.isSafeInteger(x.bytes)&&x.bytes>=2&&x.bytes<=8*1024*1024);
 }
 function freshAuthorization(){return get(freshKey());}
 function authorizeFreshLegacy(binding){
  if(!freshBindingOK(binding))throw Error("V6_FRESH_LEGACY_BINDING");
  const k=freshKey(),h=header(),next={kind:"FRESH_MIRROR_MIGRATION",binding,authority:"DETACHED_HISTORY_ONLY"},prior=get(k);
  if(prior){if(S.canonical(prior)!==S.canonical(next))throw Error("V6_FRESH_LEGACY_CONFLICT");return true;}
  const all=store.load();
  if(!all||all.state.revision!==h.state.revision||h.state.revision!==0||Object.keys(all.state.rows).length||Object.keys(all.state.receipts||{}).length)throw Error("V6_FRESH_LEGACY_NONEMPTY_JOURNAL");
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_FRESH_LEGACY_AUTH_READBACK");return true;
 }
 function legacyMode(binding){
  const auth=freshAuthorization();
  if(!auth){if(binding?.mode!==undefined)throw Error("V6_FRESH_LEGACY_UNAUTHORIZED");return "BOUND_HISTORY";}
  if(!freshBindingOK(binding)||auth.kind!=="FRESH_MIRROR_MIGRATION"||auth.authority!=="DETACHED_HISTORY_ONLY"||S.canonical(auth.binding)!==S.canonical(binding))throw Error("V6_FRESH_LEGACY_UNAUTHORIZED");
  return "FRESH_MIRROR_REBUILD";
 }
 function importLegacyBatch(snapshot,limit=32,binding){
  if(!snapshot||!hex(snapshot.digest)||typeof snapshot.text!=="string"||snapshot.text.length>8000000||io.digest(snapshot.text)!==snapshot.digest||!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_SNAPSHOT");
  const mode=legacyMode(binding),detached=mode==="FRESH_MIRROR_REBUILD";
  const ix=JSON.parse(snapshot.text);
  if(!ix||ix.schema!==1||ix.repository!=="Secileya/Novel"||!blob(ix.source_commit)||!Array.isArray(ix.entries)||ix.entries.length>50000)throw Error("V6_LEGACY_INDEX");
  if(detached&&(binding.digest!==snapshot.digest||binding.sourceCommit!==ix.source_commit||binding.total!==ix.entries.length))throw Error("V6_FRESH_LEGACY_SNAPSHOT_PIN");
  const seen=new Set(),entries=ix.entries;
  for(const e of entries){
   if(!e||typeof e.path!=="string"||!e.path||seen.has(e.path)||!blob(e.git_blob_sha)||!["VERIFIED_DRIVE","DRIVE_MAPPING_PENDING","EXCLUDED_DERIVED_OR_HISTORY"].includes(e.status)||e.drive_id!==null&&!id(e.drive_id)||e.status==="VERIFIED_DRIVE"&&!id(e.drive_id))throw Error("V6_LEGACY_ROW");
   seen.add(e.path);
  }
  const progressKey=io.digest(S.canonical(detached?["V6_DETACHED_LEGACY_IMPORT",seal,snapshot.digest]:["V6_LEGACY_IMPORT",snapshot.digest]));
  if(!hex(progressKey))throw Error("V6_LEGACY_IMPORT_KEY");
  const old=get(progressKey),h=header(),total=entries.length;
  if(old&&(old.kind!=="LEGACY_IMPORT_PROGRESS"||old.digest!==snapshot.digest||old.sourceCommit!==ix.source_commit||old.total!==total||!Number.isSafeInteger(old.next)||old.next<0||old.next>total||!Number.isSafeInteger(old.imported)||!Number.isSafeInteger(old.skipped)||old.imported+old.skipped!==old.next))throw Error("V6_LEGACY_IMPORT_CURSOR");
  if(old&&old.authority!==(detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY"))throw Error("V6_LEGACY_IMPORT_MODE");
  // Detached history validates every row above but never creates per-path
  // hints. Commit its single receipt atomically, without redownloading an
  // entire immutable index for each 128 historical records.
  const start=old?old.next:0,end=detached?total:Math.min(start+limit,total);
  if(old&&start===total)return old;
  const hints=[],keys=[progressKey];let detachedCount=0;
  for(const e of entries.slice(start,end)){
   if(e.status==="EXCLUDED_DERIVED_OR_HISTORY"||!id(e.drive_id)||!e.path.startsWith("小說/"))continue;
   if(detached){detachedCount++;continue;}
   const k=pathKey(e.path);if(keys.includes(k))throw Error("V6_LEGACY_IMPORT_COLLISION");keys.push(k);
   hints.push([k,{kind:"LEGACY_PATH_HINT",path:e.path,legacyCommit:ix.source_commit,legacyBlob:e.git_blob_sha,objectId:e.drive_id,authority:"HISTORY_ONLY"}]);
  }
  const accounted=hints.length+detachedCount;
  const next={kind:"LEGACY_IMPORT_PROGRESS",digest:snapshot.digest,sourceCommit:ix.source_commit,total,next:end,imported:(old?old.imported:0)+accounted,skipped:(old?old.skipped:0)+end-start-accounted,complete:end===total,authority:detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY",...(detached?{historyPreservedInSnapshot:true,activeLocationHints:0}:{})};
  store.transactionKeys(h.state.revision,keys,state=>{
   if(S.canonical(state.rows[progressKey]||null)!==S.canonical(old))throw Error("V6_LEGACY_IMPORT_CAS");
   for(const [k,v] of hints){const prior=state.rows[k];if(prior&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(prior.kind)||prior.path!==v.path))throw Error("V6_LEGACY_IMPORT_PATH_COLLISION");if(!prior)state.rows[k]=v;}
   state.rows[progressKey]=next;state.revision++;return state;
  });
  const read=store.loadKeys(keys);
  if(!read||S.canonical(read.state.rows[progressKey])!==S.canonical(next)||hints.some(([k,v])=>!read.state.rows[k]||read.state.rows[k].path!==v.path))throw Error("V6_LEGACY_IMPORT_READBACK");
  return next;
 }
 function legacyImportReceipt(binding){
  if(!binding||binding.writerId!==b.writerId||binding.ownerApproved!==true||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId||!hex(binding.digest)||!blob(binding.sourceCommit)||!Number.isSafeInteger(binding.total)||binding.total<1||binding.total>50000)return false;
  let mode;try{mode=legacyMode(binding);}catch(e){return false;}
  const detached=mode==="FRESH_MIRROR_REBUILD",k=io.digest(S.canonical(detached?["V6_DETACHED_LEGACY_IMPORT",seal,binding.digest]:["V6_LEGACY_IMPORT",binding.digest])),r=get(k);
  return (r&&r.kind==="LEGACY_IMPORT_PROGRESS"&&r.authority===(detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY")&&(!detached||r.historyPreservedInSnapshot===true&&r.activeLocationHints===0)&&r.digest===binding.digest&&r.sourceCommit===binding.sourceCommit&&r.total===binding.total&&r.next===r.total&&r.complete===true&&Number.isSafeInteger(r.imported)&&r.imported>=0&&Number.isSafeInteger(r.skipped)&&r.skipped>=0&&r.imported+r.skipped===r.total)?r:null;
 }
 function legacyImportComplete(binding){return !!legacyImportReceipt(binding);}
 // Stable GitHub reading paths have a distinct baseline and recoverable intent.
 function readingKey(path){
  if(typeof path!=="string"||!/^小說\/(?:[^/]+\/)+衍生閱讀\/(?:[^/]+\.txt(?:\.vol-[a-f0-9]{64}-[0-9]{3})?\.md|00_閱讀目錄\.md)$/i.test(path)||path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||/[\\\u0000-\u001f\u007f]/.test(x)))throw Error("V6_GIT_READING_PATH");
  const k=io.digest(S.canonical(["V6_GIT_READING_STATE",path]));if(!hex(k))throw Error("V6_GIT_READING_KEY");return k;
 }
 function getGitReading(path){const v=get(readingKey(path));if(v&&(!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(v.kind)||v.path!==path))throw Error("V6_GIT_READING_STATE");return v;}
 function getGitReadingMany(paths){
  if(!Array.isArray(paths)||paths.length>501||new Set(paths).size!==paths.length)throw Error("V6_GIT_READING_BATCH");
  const keys=paths.map(readingKey),h=header(),r=store.loadKeys(keys);
  if(!r||r.state.revision!==h.state.revision)throw Error("V6_GIT_READING_BATCH_CAS");
  return paths.map((p,i)=>{const v=r.state.rows[keys[i]]||null;if(v&&(!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(v.kind)||v.path!==p))throw Error("V6_GIT_READING_STATE");return v;});
 }
 function saveGitReading(next,previous){
  const k=readingKey(next.path),h=header(),old=get(k);
  const R=(typeof createV6GithubReading==="function"?createV6GithubReading:require("./reading.js").createV6GithubReading)(),catalog=next.kind==="GITHUB_READING_INDEX_STATE",entry=!catalog&&R.targetPath(next.sourcePath),volume=!catalog&&next.volume!==undefined;
  if(catalog?next.path!==R.folderIndexPath(next.sourcePath)||next.volume!==undefined||next.volumeRefs!==undefined:!entry||entry===next.sourcePath||next.path!==(volume?R.volumePath(next.sourcePath,next.volume.generation,next.volume.number):entry))throw Error("V6_GIT_READING_WITNESS_PATH");
  if(volume&&(next.previousBlob!==null||next.volumeRefs!==undefined)||next.volumeRefs!==undefined&&(!Array.isArray(next.volumeRefs)||next.volumeRefs.length<1||next.volumeRefs.length>R.MAX_PAGES||next.volumeRefs.some((v,i)=>!v||v.path!==R.volumePath(next.sourcePath,v.generation,i+1)||v.generation!==next.volumeRefs[0].generation||!blob(v.blob)||!hex(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>R.PAGE)))throw Error("V6_GIT_READING_VOLUME_WITNESS");
  if(S.canonical(old)!==S.canonical(previous||null)||!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(next.kind)||next.authority!=="DERIVED_ONLY"||typeof next.sourcePath!=="string"||!blob(next.sourceBlob)||!blob(next.desiredBlob)||!hex(next.sha256)||!blob(next.expectedHead)||!Number.isSafeInteger(next.bytes)||next.bytes<1||next.bytes>400*1024||!["PENDING","VERIFIED"].includes(next.phase)||next.previousBlob!==null&&!blob(next.previousBlob)||next.phase==="VERIFIED"&&!blob(next.commit))throw Error("V6_GIT_READING_WITNESS");
  if(next.phase==="PENDING"){
   if(old&&(volume||old.kind!==next.kind||old.phase!=="VERIFIED"||old.sourcePath!==next.sourcePath||old.desiredBlob!==next.previousBlob)||!old&&next.previousBlob!==null)throw Error("V6_GIT_READING_PREDECESSOR");
  }else{
   const stable=x=>{const z={...x};delete z.phase;delete z.commit;return S.canonical(z);};
   if(!old||old.phase!=="PENDING"||stable(old)!==stable(next))throw Error("V6_GIT_READING_INTENT");
  }
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_GIT_READING_READBACK");return true;
 }
 function binaryKey(s){
  if(!s||s.status!=="PRIVATE_VERIFIED"||!["PRIVATE_STAGE_ONLY","PRIVATE_UNCLASSIFIED_ONLY"].includes(s.authority)||!id(s.sourceId)||!version(s.sourceVersion)||!["RAW","NATIVE_DOCX"].includes(s.representation)||!id(s.objectId)||s.objectId===s.sourceId||!version(s.destinationVersion)||!hex(s.key)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string")throw Error("V6_BINARY_STAGE_IDENTITY");
  const k=io.digest(S.canonical(["V6_BINARY_AUDIT_V1",s.key,s.objectId,s.destinationVersion,s.sha256]));
  if(!hex(k))throw Error("V6_BINARY_AUDIT_KEY");return k;
 }
 function getBinaryAudit(s){
  const k=binaryKey(s),v=get(k);if(v&&(v.kind!=="BINARY_PRIVATE_DIAGNOSTIC"||v.key!==k||v.stageKey!==s.key||v.objectId!==s.objectId||v.destinationVersion!==s.destinationVersion||v.sourceId!==s.sourceId||v.sourceVersion!==s.sourceVersion||v.report?.sha256!==s.sha256||v.report?.bytes!==s.bytes||v.report?.mime!==s.mime))throw Error("V6_BINARY_AUDIT_RECORD");return v;
 }
 function saveBinaryAudit(s,report){
  const k=binaryKey(s),h=header(),old=getBinaryAudit(s);
  if(!report||report.schema!==1||report.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||report.complete!==false||report.sha256!==s.sha256||report.bytes!==s.bytes||report.mime!==s.mime||typeof report.status!=="string"||!/^(OFFICE_PACKAGE_[A-Z_]+|IMAGE_SIGNATURE_[A-Z_]+|BINARY_FORMAT_REVIEW)$/.test(report.status)||S.canonical(report).length>131072)throw Error("V6_BINARY_AUDIT_WITNESS");
  const v={kind:"BINARY_PRIVATE_DIAGNOSTIC",key:k,stageKey:s.key,objectId:s.objectId,destinationVersion:s.destinationVersion,sourceId:s.sourceId,sourceVersion:s.sourceVersion,report};
  if(old){if(S.canonical(old)!==S.canonical(v))throw Error("V6_BINARY_AUDIT_IMMUTABLE");return old;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=v;state.revision++;return state;});
  if(S.canonical(getBinaryAudit(s))!==S.canonical(v))throw Error("V6_BINARY_AUDIT_READBACK");return v;
 }
 return {lock,get,put,getBaseline,recordBaseline,getConflict,recordConflict,getMirrorVersion,recordMirrorVersion,saveLegacyCandidate,putLegacyDispatch,getLegacyRepairReceipt,recordLegacyRepair,recordLegacyAdoption,mirrorPathKnown,mirrorPathHistory,mirrorCapacityReceipts,rememberMirrorPath,rememberLegacyHint,authorizeFreshLegacy,importLegacyBatch,legacyImportReceipt,legacyImportComplete,getGitReading,getGitReadingMany,saveGitReading,getBinaryAudit,saveBinaryAudit,isHeld:()=>held};
}

function runV6PlacementJournalTests(make,S){
 const out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const digest=s=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],isolated:true,allowInitialize:true},key="a".repeat(64),j={key,path:"小說/作品/章節",name:"章節",parentId:"parent",objectId:"reserved"};
 function fixture(){let f={objects:new Map(),heads:new Map(),seq:0};f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>f.objects.get(id)};f.j=make(S,f.io,b);return f;}
 test("folder intent persisted",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return f.j.get(key).objectId==="reserved";});});
 test("blob intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{...j,sha256:key});return f.j.get(key).sha256===key;});});
 test("Git intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{key,path:"小說/作品/原稿.txt",sha256:key,sourceId:"source",sourceVersion:"2",representation:"RAW"});return f.j.get(key).sourceId==="source";});});
 test("cannot change reserved ID",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return fail(()=>f.j.put(key,{...j,objectId:"new"}));});});
 test("resume same durable intent",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));let next=make(S,f.io,{...b,allowInitialize:false});return next.lock(()=>next.get(key).objectId==="reserved");});
 test("missing pointer stops",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));f.heads.delete("v6_placement_intents");return fail(()=>f.j.lock(()=>{}));});
 test("changed anchor stops",()=>{let f=fixture();f.j.lock(()=>{});return fail(()=>make(S,f.io,{...b,anchor:[{id:"other",name:"x"},{id:"mirror",name:"小說"}]}).lock(()=>{}));});
 test("no writes without lock",()=>fail(()=>fixture().j.put(key,j)));
 const s={sourceId:"source",sourceVersion:"2",representation:"RAW",path:"小說/作品/原稿.txt",mime:"text/plain",sha256:key,bytes:3,objectId:"stage",destinationVersion:"1",key:"b".repeat(64)};
 const claim={sourceId:s.sourceId,representation:s.representation,path:s.path,conflict:false,parallelPathApproved:true};
 const receipt={path:s.path,commit:"c".repeat(40),blob:"d".repeat(40),sha256:key,bytes:3,destinationLocationVerified:true,destinationReadbackVerified:true};
 const intent={key:"e".repeat(64),path:s.path,sha256:key,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,operation:"CREATE",expectedBlob:null};
 test("baseline requires verified placement and durable intent",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordBaseline(s,receipt,intent,null,claim)));});
 test("baseline readback and reopen preserve exact previous blob",()=>{let f=fixture();f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);});const reopen=make(S,f.io,{...b,allowInitialize:false});return reopen.lock(()=>reopen.getBaseline(s).blob===receipt.blob&&reopen.getBaseline(s).sourceVersion==="2");});
 test("same version cannot silently change bytes",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);return fail(()=>f.j.recordBaseline({...s,sha256:"f".repeat(64)},{...receipt,sha256:"f".repeat(64)},null,f.j.getBaseline(s),{...claim,adoptionApproved:true}));});});
 test("new version requires exact previous baseline",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);const next={...s,sourceVersion:"3",sha256:"f".repeat(64)},r={...receipt,sha256:next.sha256,blob:"f".repeat(40)},i={...intent,key:"1".repeat(64),sourceVersion:"3",sha256:next.sha256,operation:"UPDATE",expectedBlob:receipt.blob};f.j.put(i.key,i);return fail(()=>f.j.recordBaseline(next,r,i,null,claim))&&f.j.recordBaseline(next,r,i,f.j.getBaseline(s),claim)&&f.j.getBaseline(s).sourceVersion==="3";});});
 test("no coincidental existing file adoption without explicit claim",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordBaseline(s,receipt,null,null,claim))&&f.j.recordBaseline(s,receipt,null,null,{...claim,adoptionApproved:true}));});
 const cp="小說/作品/原稿_Drive異版_v2_aaaaaaaaaaaaaaaaaaaaaaaa.txt",ci={...intent,key:"9".repeat(64),operation:"CONFLICT_CREATE",path:cp,originalPath:s.path,originalBlob:receipt.blob},cc={...claim,path:cp,originalPath:s.path,conflictArchiveApproved:true},cr={...receipt,path:cp,originalPath:s.path,originalBlob:receipt.blob,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false};
 test("conflict receipt requires durable intent",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordConflict(s,cr,ci,cc)));});
 test("conflict receipt survives reopening without changing baseline",()=>{let f=fixture();f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);});const reopen=make(S,f.io,{...b,allowInitialize:false});return reopen.lock(()=>reopen.getConflict(ci.key).path===cp&&reopen.getBaseline(s)===null);});
 test("later unrelated commit does not replace first conflict receipt",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);return f.j.recordConflict(s,{...cr,commit:"f".repeat(40)},ci,cc)&&f.j.getConflict(ci.key).commit===cr.commit;});});
 test("changed conflict bytes or Canon selection rejected",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);return fail(()=>f.j.recordConflict(s,{...cr,blob:"1".repeat(40)},ci,cc))&&fail(()=>f.j.recordConflict(s,{...cr,canonSelected:true},ci,cc));});});
 const gs={provider:"github",repository:"Secileya/Novel",branch:"main",path:s.path,commit:receipt.commit,blob:receipt.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes},gp=s.path.replace(/\.txt$/,"_GitHub版本_"+gs.blob+".txt"),gi={key:"2".repeat(64),operation:"G2D_VERSION_CREATE",path:gp,originalPath:gs.path,originalId:"old",originalVersion:"1",objectId:"new",parentId:"parent",name:gp.split("/").pop(),sha256:gs.sha256,blob:gs.blob,mime:gs.mime,bytes:gs.bytes},gr={provider:"drive",id:"new",version:"1",parentId:"parent",path:gp,originalPath:gs.path,originalId:"old",originalVersion:"1",sourceCommit:gs.commit,blob:gs.blob,sha256:gs.sha256,mime:gs.mime,bytes:gs.bytes,intentKey:gi.key,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false,destinationReadbackVerified:true,destinationLocationVerified:true};
 test("mirror version requires durable intent and survives reopening",()=>{let f=fixture();f.j.lock(()=>{if(!fail(()=>f.j.recordMirrorVersion(gs,gr,gi)))throw Error("intent");f.j.put(gi.key,gi);f.j.recordMirrorVersion(gs,gr,gi);});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.getMirrorVersion(gi.key).id==="new"&&re.getBaseline(s)===null);});
 test("mirror version receipt immutable except later same blob source commit",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);f.j.recordMirrorVersion(gs,gr,gi);let newer={...gs,commit:"9".repeat(40)};return f.j.recordMirrorVersion(newer,{...gr,sourceCommit:newer.commit},gi)&&f.j.getMirrorVersion(gi.key).sourceCommit===gs.commit&&fail(()=>f.j.recordMirrorVersion(gs,{...gr,version:"2"},gi));});});
 const observed={...gr,path:gs.path,id:"old",parentId:"parent"};
 test("alias rebind atomic receipt retains historical ID and survives restart",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]},g={approved:true,path:gs.path,oldObservedPath:"小說/作品/原件.txt",oldGitPath:"小說/作品/原件.md",oldId:"old",newId:"new",blob:gs.blob},r={...observed,id:"new"},prior={id:"old",path:g.oldObservedPath,gitPath:g.oldGitPath,parentId:"other",version:"1",blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,readbackVerified:true,locationVerified:true};f.j.lock(()=>{f.j.rememberLegacyHint(plan,row);const old=f.j.mirrorPathKnown(gs.path);if(!f.j.recordLegacyAdoption(gs,r,old,g,prior)||!f.j.recordLegacyAdoption(gs,r,old,g,prior)||!fail(()=>f.j.recordLegacyAdoption(gs,r,old,g,{...prior,locationVerified:false})))throw Error("alias");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const x=re.mirrorPathKnown(gs.path);return x.id==="new"&&x.legacyOrigin.objectId==="old"&&re.get(x.legacyAliasReceipt).prior.id==="old"&&!re.rememberMirrorPath(gs,observed);});});
 test("exact observation survives new blob and restart",()=>{let f=fixture();f.j.lock(()=>f.j.rememberMirrorPath(gs,observed));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.mirrorPathHistory(gs.path).blob===gs.blob&&re.mirrorPathHistory("小說/作品/新稿.txt")===null);});
 test("legacy adjacent intent protects original path across blob changes",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);return f.j.mirrorPathHistory(gs.path).objectId==="old";});});
 test("unverified observation cannot reserve path",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.rememberMirrorPath(gs,{...observed,destinationReadbackVerified:false})));});
 test("legacy path hint blocks recreation but requires real observation to adopt",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&f.j.mirrorPathHistory(gs.path).kind==="LEGACY_PATH_HINT"&&f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathHistory(gs.path).kind==="MIRROR_PATH_OBSERVED");});
 test("legacy hint cannot be replaced by same bytes at different ID",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&!f.j.rememberMirrorPath(gs,{...observed,id:"other"})&&f.j.mirrorPathKnown(gs.path).kind==="LEGACY_PATH_HINT");});
 test("legacy hint cannot silently adopt changed blob",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:"f".repeat(40),status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&!f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathKnown(gs.path).legacyBlob===row.legacyBlob);});
 test("adoption retains historical origin and rejects subsequent different ID",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathKnown(gs.path).legacyOrigin.objectId==="old"&&!f.j.rememberMirrorPath(gs,{...observed,id:"other"}));});
 test("legacy repair durable candidate dispatch and atomic path receipt",()=>{let f=fixture(),path=gs.path,wrong="小說/別處/原稿.txt",row={path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]},report={authority:"PRIVATE_LEGACY_REVIEW_ONLY",status:"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE",freshByteReadback:true,comparison:"EXACT_RAW_BYTES",adoptionApproved:false,repairApproved:false,path,observedPath:wrong,gitCommit:gs.commit,legacyCommit:gs.commit,legacyBlob:gs.blob,objectId:"old",expectedParentId:"parent",git:{blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes},drive:{id:"old",parentId:"origin",version:"1",sha256:gs.sha256,bytes:gs.bytes}};
  let receipt,candidate;f.j.lock(()=>{f.j.rememberLegacyHint(plan,row);candidate=f.j.saveLegacyCandidate(report,gs.mime);const key=f.io.digest(S.canonical(["V6_LEGACY_REPAIR_INTENT",path])),j={key,operation:"G2D_LEGACY_REPAIR",candidateKey:candidate.key,path,name:path.split("/").pop(),parentId:"parent",originalId:"old",originalVersion:"1",originalPath:wrong,blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,mime:gs.mime,objectId:"repair"};f.j.put(key,j);receipt={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey:candidate.key,path,id:"repair",parentId:"parent",version:"1",originalId:"old",originalPath:wrong,originalVersion:"1",blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,mime:gs.mime,gitCommit:gs.commit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};if(!fail(()=>f.j.recordLegacyRepair(j,candidate,receipt)))throw Error("missing dispatch accepted");const dk=f.io.digest(S.canonical(["V6_LEGACY_REPAIR_DISPATCH",key]));f.j.putLegacyDispatch(dk,{kind:"LEGACY_REPAIR_DISPATCH",key:dk,intentKey:key,candidateKey:candidate.key});if(!f.j.recordLegacyRepair(j,candidate,receipt)||!f.j.recordLegacyRepair(j,candidate,receipt))throw Error("repair receipt");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.getLegacyRepairReceipt(path).id==="repair"&&re.mirrorPathKnown(path).legacyOrigin.objectId==="old"&&re.mirrorPathKnown(path).id==="repair"&&re.get(candidate.key).evidence.originalId==="old");});
 test("unbound legacy hint rejected",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"};return f.j.lock(()=>fail(()=>f.j.rememberLegacyHint({authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[]},row)));});
 const legacyEntries=Array.from({length:5276},(_,i)=>({path:"小說/合成作品/"+String(i).padStart(4,"0")+".txt",git_blob_sha:gs.blob,drive_id:i<5026?"item"+i:null,status:i<5026?"VERIFIED_DRIVE":i<5063?"DRIVE_MAPPING_PENDING":"EXCLUDED_DERIVED_OR_HISTORY"}));
 function snapshot(entries=legacyEntries){const text=JSON.stringify({schema:1,repository:"Secileya/Novel",source_commit:gs.commit,entries});return {text,digest:digest(text)};}
 test("bounded legacy import cursor and history survive reopening",()=>{let f=fixture(),snap=snapshot(),r=f.j.lock(()=>f.j.importLegacyBatch(snap,64));if(r.next!==64||r.complete)return false;const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.importLegacyBatch(snap,64).next===128&&re.mirrorPathHistory(legacyEntries[0].path).kind==="LEGACY_PATH_HINT");});
 test("snapshot digest change and duplicate rows rejected",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>fail(()=>f.j.importLegacyBatch({...snap,text:snap.text+" "}))&&fail(()=>f.j.importLegacyBatch(snapshot([legacyEntries[0],legacyEntries[0]]))));});
 test("import keeps verified observation and skips excluded or pending entries",()=>{let f=fixture(),entry={path:gs.path,git_blob_sha:gs.blob,drive_id:"legacy",status:"VERIFIED_DRIVE"},snap=snapshot([entry,legacyEntries[5275],legacyEntries[5026]]);return f.j.lock(()=>{f.j.rememberMirrorPath(gs,observed);let r=f.j.importLegacyBatch(snap,2);if(r.complete)return false;r=f.j.importLegacyBatch(snap,2);return r.complete&&r.imported===1&&r.skipped===2&&f.j.mirrorPathHistory(gs.path).kind==="MIRROR_PATH_OBSERVED"&&f.j.mirrorPathHistory(legacyEntries[5026].path)===null;});});
 test("completed import is idempotent",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>{let x=f.j.importLegacyBatch(snap,2),y=f.j.importLegacyBatch(snap,2);return x.complete&&S.canonical(x)===S.canonical(y);});});
 test("legacy gate requires entire fixed snapshot",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),binding={writerId:"writer",fileId:"snapshot",folderId:"private",ownerApproved:true,digest:snap.digest,sourceCommit:gs.commit,total:2};return f.j.lock(()=>{if(f.j.legacyImportComplete(binding))return false;f.j.importLegacyBatch(snap,1);if(f.j.legacyImportComplete(binding))return false;f.j.importLegacyBatch(snap,1);return f.j.legacyImportComplete(binding)&&!f.j.legacyImportComplete({...binding,total:3})&&!f.j.legacyImportComplete({...binding,digest:"0".repeat(64)})&&!f.j.legacyImportComplete({...binding,writerId:"other"})});});

 const fresh=(snap,total)=>({mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",fileId:"snapshot",folderId:"private",digest:snap.digest,sourceCommit:gs.commit,total,bytes:snap.text.length});
 test("fresh detached history needs sealed explicit approval and exact target",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,2);return f.j.lock(()=>fail(()=>f.j.importLegacyBatch(snap,2,x))&&fail(()=>f.j.authorizeFreshLegacy({...x,mirrorId:"foreign"}))&&f.j.authorizeFreshLegacy(x));});
 test("fresh migration refuses an already used placement journal",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>{f.j.put(key,j);return fail(()=>f.j.authorizeFreshLegacy(fresh(snap,2)));});});
 test("detached import commits whole history receipt once, no foreign active ID or old mode fallback",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,2);let first;f.j.lock(()=>{f.j.authorizeFreshLegacy(x);if(f.j.legacyImportComplete(x))throw Error("premature receipt");first=f.j.importLegacyBatch(snap,1,x);if(!first.complete||first.activeLocationHints!==0||!f.j.legacyImportComplete(x)||f.j.mirrorPathHistory(legacyEntries[0].path)!==null||!fail(()=>f.j.importLegacyBatch(snap,2)))throw Error("detached atomic");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const r=re.importLegacyBatch(snap,1,x);return S.canonical(first)===S.canonical(r)&&S.canonical(re.legacyImportReceipt(x))===S.canonical(r)&&r.complete&&r.imported===2&&r.historyPreservedInSnapshot===true&&re.legacyImportComplete(x)&&!re.legacyImportComplete({...x,mode:undefined})&&!re.legacyImportComplete({...x,fileId:"different"})&&re.mirrorPathHistory(legacyEntries[1].path)===null&&re.authorizeFreshLegacy(x);});});
 test("fresh migration still protects newly observed target after deletion",()=>{const f=fixture(),entry={path:gs.path,git_blob_sha:gs.blob,drive_id:"oldV3",status:"VERIFIED_DRIVE"},snap=snapshot([entry]),x=fresh(snap,1);return f.j.lock(()=>{f.j.authorizeFreshLegacy(x);f.j.importLegacyBatch(snap,1,x);if(f.j.mirrorPathHistory(gs.path)!==null)return false;return f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathHistory(gs.path).id==="old"&&!f.j.rememberMirrorPath(gs,{...observed,id:"different"});});});
 test("fresh import rejects repin and mismatched total",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,3);return f.j.lock(()=>f.j.authorizeFreshLegacy(x)&&fail(()=>f.j.importLegacyBatch(snap,2,x))&&fail(()=>f.j.authorizeFreshLegacy({...x,total:2})));});
 const rp="小說/作品/對話.txt",rs={kind:"GITHUB_READING_STATE",authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:rp,path:"小說/作品/衍生閱讀/對話.txt.md",sourceBlob:gs.blob,desiredBlob:"d".repeat(40),sha256:gs.sha256,expectedHead:gs.commit,previousBlob:null,bytes:12};
 test("GitHub reading intent survives restart, receipt requires exact pending state",()=>{const f=fixture();f.j.lock(()=>f.j.saveGitReading(rs,null));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const old=re.getGitReading(rs.path);if(!fail(()=>re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit,bytes:13},old)))return false;return re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit},old)&&re.getGitReading(rs.path).phase==="VERIFIED";});});
 test("GitHub reading update requires previous verified derivative blob",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveGitReading(rs,null);const v={...rs,phase:"VERIFIED",commit:gs.commit};f.j.saveGitReading(v,rs);return fail(()=>f.j.saveGitReading({...rs,sourceBlob:"e".repeat(40)},v))&&f.j.saveGitReading({...rs,sourceBlob:"e".repeat(40),previousBlob:v.desiredBlob},v);});});
 const R=(typeof createV6GithubReading==="function"?createV6GithubReading:require("./reading.js").createV6GithubReading)(),sp="小說/Test/長篇.txt",generation="c".repeat(64),vp=R.volumePath(sp,generation,1),ep=R.targetPath(sp),ip=R.folderIndexPath("小說/Test"),rw={kind:"GITHUB_READING_STATE",authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:sp,path:vp,sourceBlob:"a".repeat(40),desiredBlob:"b".repeat(40),sha256:key,bytes:3,expectedHead:"d".repeat(40),previousBlob:null,volume:{generation,number:1}};
 test("immutable volume journal path and batch read",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveGitReading(rw,null);f.j.saveGitReading({...rw,phase:"VERIFIED",commit:"e".repeat(40)},rw);return f.j.getGitReadingMany([vp,ep])[0].desiredBlob===rw.desiredBlob&&f.j.getGitReadingMany([vp,ep])[1]===null;});});
 test("volume cannot redirect or overwrite",()=>{const f=fixture();return f.j.lock(()=>{if(!fail(()=>f.j.saveGitReading({...rw,path:ep},null)))return false;f.j.saveGitReading(rw,null);const verified={...rw,phase:"VERIFIED",commit:"e".repeat(40)};f.j.saveGitReading(verified,rw);return fail(()=>f.j.saveGitReading({...rw,previousBlob:rw.desiredBlob},verified));});});
 test("catalog journal reserved fixed path",()=>{const f=fixture(),v={...rw,kind:"GITHUB_READING_INDEX_STATE",sourcePath:"小說/Test",path:ip};delete v.volume;return f.j.lock(()=>f.j.saveGitReading(v,null)&&f.j.getGitReading(ip).kind===v.kind);});
 test("catalog batch allows 500 sources plus its own entry",()=>{const f=fixture();return f.j.lock(()=>f.j.getGitReadingMany([...Array.from({length:500},(_,i)=>R.targetPath("小說/Test/"+i+".txt")),ip]).length===501);});
 const bs={...s,status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",mime:"image/png"},diag={schema:1,authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:bs.sha256,bytes:bs.bytes,mime:bs.mime,status:"IMAGE_SIGNATURE_VERIFIED"};
 test("binary diagnostic tied to exact immutable stage",()=>{const f=fixture();return f.j.lock(()=>f.j.saveBinaryAudit(bs,diag).report.status===diag.status&&f.j.getBinaryAudit(bs).objectId===bs.objectId&&f.j.getBinaryAudit({...bs,destinationVersion:"2"})===null);});
 test("diagnostic cannot assert completion or substitute hash",()=>{const f=fixture();return f.j.lock(()=>fail(()=>f.j.saveBinaryAudit(bs,{...diag,complete:true}))&&fail(()=>f.j.saveBinaryAudit(bs,{...diag,sha256:"f".repeat(64)})));});
 test("diagnostic result cannot be overwritten",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveBinaryAudit(bs,diag);return fail(()=>f.j.saveBinaryAudit(bs,{...diag,status:"IMAGE_SIGNATURE_REVIEW"}));});});
 return out;
}


/* novel_sync_v6/pinned_git.js */
/* V6 adapted read-only Git adapter: V3 nsGh_/nsGitBytes_/nsSha_ are pinned reuse candidates. No Git writes. */
function createV6PinnedGit(env){
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!env||env.repository!=="Secileya/Novel"||!Number.isSafeInteger(env.maxBytes)||env.maxBytes<1||env.maxBytes>20*1024*1024)throw Error("V6_GIT_BINDING");
 function gh(path){return env.get(path);}
 function head(){const r=gh("/git/ref/heads/main");if(!r||r.ref!=="refs/heads/main"||!r.object||r.object.type!=="commit"||!h40(r.object.sha))throw Error("V6_GIT_REF");return r.object.sha;}
 function locate(commit,path){
  if(!h40(commit)||!safe(path))throw Error("V6_GIT_PATH");
  const c=gh("/git/commits/"+commit);if(!c||c.sha!==commit||!c.tree||!h40(c.tree.sha))throw Error("V6_GIT_COMMIT");
  let tree=c.tree.sha;const parts=path.split("/");
  for(let i=0;i<parts.length;i++){
   const t=gh("/git/trees/"+tree);
   if(!t||t.sha!==tree||t.truncated!==false||!Array.isArray(t.tree))throw Error("V6_GIT_TREE_INCOMPLETE");
   const rows=t.tree.filter(e=>e.path===parts[i]);
   if(rows.length>1)throw Error("V6_GIT_TREE_DUPLICATE");
   if(!rows.length)return null;
   const e=rows[0];
   if(!h40(e.sha))throw Error("V6_GIT_ENTRY");
   if(i<parts.length-1){if(e.type!=="tree"||e.mode!=="040000")throw Error("V6_GIT_ANCESTOR");tree=e.sha;}
   else{if(e.type!=="blob"||!["100644","100755"].includes(e.mode)||!Number.isSafeInteger(e.size)||e.size<0)throw Error("V6_GIT_FILE_TYPE");return {commit,path,blob:e.sha,mode:e.mode,bytes:e.size};}
  }
  throw Error("V6_GIT_UNREACHABLE");
 }
 function readPinnedGit(s){
  if(!s||s.repository!==env.repository||s.branch!=="main"||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>env.maxBytes)throw Error("V6_GIT_SOURCE_LIMIT");
  const e=locate(s.commit,s.path);
  if(!e||e.blob!==s.blob||e.mode!==s.mode||e.bytes!==s.bytes)throw Error("V6_GIT_PIN_MISMATCH");
  env.reserve();
  const bytes=env.gitBytes(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob||env.digestBytes(bytes)!==s.sha256)throw Error("V6_GIT_READBACK");
  return {bytes,entry:e};
 }
 function currentGitBlob(path){const c=head(),e=locate(c,path);if(head()!==c)throw Error("V6_GIT_HEAD_CHANGED_DURING_READ");return e?e.blob:null;}
 return {head,locate,readPinnedGit,currentGitBlob,gitBlob:env.gitBlob};
}

function novelV6PinnedGitFromV3_(maxBytes,budget){
 // Only the original read primitives are reused; no V3 write or schedule entrypoint.
 const get=v6ImmutableGitReadCache(nsGh_);
 return createV6PinnedGit({repository:NS.repo,maxBytes,
  get,gitBytes:sha=>nsGitBytes_(sha),gitBlob:bytes=>nsSha_(bytes),
  digestBytes:bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),
  reserve:()=>budget.reserve({fetch:1},1000)});
}

function runV6PinnedGitTests(make){
 const out=[],check=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 const C="a".repeat(40),T="b".repeat(40),U="c".repeat(40),V="d".repeat(40),B="e".repeat(40),H="f".repeat(64),raw=[0,255,13,10],path="小說/作品/原稿.txt",s={repository:"Secileya/Novel",branch:"main",commit:C,path,blob:B,mode:"100644",bytes:4,sha256:H};
 function fixture(){
  let f={calls:[],read:0,head:C,raw:raw.slice(),data:{[T]:{sha:T,truncated:false,tree:[{path:"小說",type:"tree",mode:"040000",sha:U}]},[U]:{sha:U,truncated:false,tree:[{path:"作品",type:"tree",mode:"040000",sha:V}]},[V]:{sha:V,truncated:false,tree:[{path:"原稿.txt",type:"blob",mode:"100644",sha:B,size:4}]}}};
  f.env={repository:"Secileya/Novel",maxBytes:1024,get:p=>{f.calls.push(p);if(p==="/git/ref/heads/main")return {ref:"refs/heads/main",object:{type:"commit",sha:f.head}};if(p.startsWith("/git/commits/"))return {sha:p.split("/").pop(),tree:{sha:T}};return f.data[p.split("/").pop()];},gitBytes:()=>{f.read++;return f.raw;},gitBlob:()=>B,digestBytes:()=>H,reserve:()=>{}};
  f.r=make(f.env);return f;
 }
 check("placement adapter can verify Git blob",()=>fixture().r.gitBlob(raw)===B);
 check("exact pinned tree and bytes",()=>{let f=fixture();return f.r.readPinnedGit(s).bytes.length===4&&f.read===1;});
 check("current ref independently checked",()=>{let f=fixture();return f.r.currentGitBlob(path)===B&&f.calls.filter(x=>x.includes("/ref/")).length===2;});
 check("truncated tree rejected",()=>{let f=fixture();f.data[U].truncated=true;return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong blob no read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,blob:C}))&&f.read===0;});
 check("large file deferred before read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,bytes:1025}))&&f.calls.length===0;});
 check("symlink rejected",()=>{let f=fixture();f.data[V].tree[0].mode="120000";return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong byte length rejected",()=>{let f=fixture();f.raw=[1];return fails(()=>f.r.readPinnedGit(s));});
 check("unknown path returns absent",()=>{let f=fixture();return f.r.currentGitBlob("小說/作品/缺件.txt")===null;});
 check("head race rejected",()=>{let f=fixture(),g=f.env.get;f.env.get=p=>{const r=g(p);if(p.includes("/trees/"))f.head=U;return r;};return fails(()=>f.r.currentGitBlob(path));});
 check("20 MiB configured Git read accepts exact fixture",()=>{let f=fixture(),n=20*1024*1024;f.env.maxBytes=n;f.raw=new Uint8Array(n);f.raw[n-1]=255;f.data[V].tree[0].size=n;let r=make(f.env).readPinnedGit({...s,bytes:n});return r.bytes.length===n&&r.bytes[n-1]===255&&f.read===1;});
 check("above 20 MiB configured cap rejected",()=>{let f=fixture();f.env.maxBytes=20*1024*1024+1;return fails(()=>make(f.env));});
 return out;
}

/* Commit and nonrecursive tree objects are content-addressed. Never cache
 * mutable refs, blob payloads or truncated tree responses. Invocation only. */
function v6ImmutableGitReadCache(get){
 const cache=new Map();
 return path=>{
  const m=/^\/git\/(commits|trees)\/([a-f0-9]{40})$/.exec(path);
  if(!m)return get(path);
  if(cache.has(path))return cache.get(path);
  const value=get(path);
  if(value?.sha===m[2]&&(m[1]==="commits"||value.truncated===false&&Array.isArray(value.tree))&&cache.size<128)cache.set(path,value);
  return value;
 };
}
function testV6ImmutableGitReadCache(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},h="a".repeat(40),calls=[],get=p=>{calls.push(p);return {sha:h,truncated:p.includes("trees")?false:undefined,tree:[]};},r=v6ImmutableGitReadCache(get);
 r("/git/commits/"+h);r("/git/commits/"+h);r("/git/trees/"+h);r("/git/trees/"+h);
 ok("pinned immutable metadata reused within invocation",calls.length===2);
 r("/git/ref/heads/main");r("/git/ref/heads/main");ok("live branch head never cached",calls.length===4);
 let n=0;const t=v6ImmutableGitReadCache(()=>{n++;return {sha:h,truncated:true,tree:[]};});t("/git/trees/"+h);t("/git/trees/"+h);ok("truncated tree never cached",n===2);
 return out;
}


/* novel_sync_v6/apps_script_mirror_placement.gs */
/* V6 new GAS mirror placement adapter. Isolated owner-only scope; complete path queries and one-directory create-only steps. */
function createV6DrivePlacementIO(s,b,control,journal,budget,git){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const F="application/vnd.google-apps.folder",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\/\\\u0000-\u001f\u007f]/.test(x);
 if(!b||b.isolated!==true||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.length>24||b.anchor.some(x=>!id(x.id)||!seg(x.name))||new Set([b.rootId,...b.anchor.map(x=>x.id)]).size!==b.anchor.length+1||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說"||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_MIRROR_CONFIG");
 const fields="id,name,mimeType,version,size,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canAddChildren)";
 const api="https://www.googleapis.com/drive/v3/files",norm=m=>({id:m.id,name:m.name,mime:m.mimeType,version:typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)?m.version:Number.isSafeInteger(m.version)&&m.version>=0?String(m.version):null,size:m.size,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities?.canDownload===true,canAddChildren:m.capabilities?.canAddChildren===true});
 function get(url,missing=false){const r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}));const code=r.getResponseCode();budget.http(code,r.getAllHeaders());if(code===404&&missing)return null;if(code!==200)throw Error("V6_DRIVE_HTTP_"+code);return r;}
 const json=url=>JSON.parse(get(url).getContentText());
 function meta(k){if(!id(k))throw Error("V6_DRIVE_ID");const r=get(api+"/"+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),true);if(!r)return null;const m=norm(JSON.parse(r.getContentText()));if(k!=="root"&&m.id!==k)throw Error("V6_METADATA_ID");return m;}
 function owner(m){return m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;}
 function ownerPermission(k){const p=json(api+"/"+encodeURIComponent(k)+"/permissions?fields="+encodeURIComponent("nextPageToken,permissions(type,role)")+"&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
 function rootMatches(k){const m=meta("root");return s.scriptId()===b.writerId&&k===b.rootId&&m&&m.id===k&&m.mime===F&&owner(m);}
 function folder(m,parent,name){return owner(m)&&m.mime===F&&m.name===name&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent;}
 function quote(x){return "'"+x.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";}
 function children(parent,name){
  if(!id(parent)||!seg(name))throw Error("V6_LIST_SCOPE");
  let token=null,seen=new Set(),ids=new Set(),items=[];
  for(let i=0;i<32;i++){
   const q=quote(parent)+" in parents and trashed = false and name = "+quote(name);
   const p=json(api+"?corpora=user&spaces=drive&includeItemsFromAllDrives=false&supportsAllDrives=true&pageSize=100&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files("+fields+")")+"&q="+encodeURIComponent(q)+(token?"&pageToken="+encodeURIComponent(token):""));
   if(!Array.isArray(p.files)||p.incompleteSearch===true)return {complete:false,items};
   for(const r of p.files){const m=norm(r);if(!id(m.id)||ids.has(m.id)||m.name!==name||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==parent||m.trashed!==false)return {complete:false,items};ids.add(m.id);items.push(m);}
   if(!p.nextPageToken)return {complete:true,items};
   if(typeof p.nextPageToken!=="string"||seen.has(p.nextPageToken))return {complete:false,items};
   token=p.nextPageToken;seen.add(token);
  }
  return {complete:false,items};
 }
 // Verify every ancestor by ID, name, parent and owner-only permissions. Only an
 // existing unique descendant under the configured mirror may be a write parent.
 function anchor(){if(!rootMatches(b.rootId))throw Error("V6_ROOT_CHANGED");let parent=b.rootId;for(const x of b.anchor){if(!folder(meta(x.id),parent,x.name)||!ownerPermission(x.id))throw Error("V6_ANCHOR_CHANGED");parent=x.id;}return parent;}
 function parentFor(path){
  if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_PATH");
  let parent=anchor();const parts=path.split("/").slice(1);parts.pop();
  for(const n of parts){const q=children(parent,n);if(!q.complete||q.items.length!==1||!folder(q.items[0],parent,n)||!folder(meta(q.items[0].id),parent,n)||!ownerPermission(q.items[0].id))throw Error("V6_PARENT_NOT_UNIQUE");parent=q.items[0].id;}
  const m=meta(parent);if(!owner(m)||m.mime!==F||m.canAddChildren!==true)throw Error("V6_PARENT_WRITE_DENIED");
  return parent;
 }
 function allocateId(){const r=budget.call("drive",()=>s.generate({count:1,space:"drive",type:"files"}));if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATE_ID");return r.ids[0];}
 function readDestination(k){const a=meta(k);if(!owner(a)||!ownerPermission(k)||!a.version||a.mime.startsWith("application/vnd.google-apps.")||a.canDownload!==true||!/^[0-9]+$/.test(String(a.size))||Number(a.size)>b.maxBytes)throw Error("V6_DESTINATION_READ");const bytes=get(api+"/"+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true").getContent(),z=meta(k);if(JSON.stringify(a)!==JSON.stringify(z)||bytes.length!==Number(a.size))throw Error("V6_DESTINATION_RACE");return {meta:z,bytes};}
 function createOnly(j,bytes,mime,guard){
  if(!j||!id(j.objectId)||!hash(j.key)||!hash(j.sha256)||!seg(j.name)||j.name!==j.path.split("/").pop()||typeof mime!=="string"||mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||parentFor(j.path)!==j.parentId)throw Error("V6_MIRROR_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const q=children(j.parentId,j.name);if(!q.complete||q.items.length||meta(j.objectId))throw Error("V6_DESTINATION_CHANGED");
  const approved=control.read(j.path);if(!approved||approved.privateMirrorApproved!==true||approved.path!==j.path||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.path)!==approved.blob)throw Error("V6_MIRROR_CONTROL_CHANGED");
  if(j.operation==="G2D_LEGACY_REPAIR"&&(typeof guard!=="function"||guard()!==true))throw Error("V6_LEGACY_REPAIR_CREATE_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 function createVersionOnly(j,bytes,mime,guard){
  if(!j||j.operation!=="G2D_VERSION_CREATE"||typeof guard!=="function"||!id(j.objectId)||!id(j.originalId)||j.objectId===j.originalId||!hash(j.key)||!hash(j.sha256)||!/^[a-f0-9]{40}$/.test(j.blob||"")||!seg(j.name)||typeof j.originalPath!=="string"||typeof git.mirrorVersionPath!=="function"||j.path!==git.mirrorVersionPath({path:j.originalPath,blob:j.blob})||j.name!==j.path.split("/").pop()||j.mime!==mime||mime.startsWith("application/vnd.google-apps.")||j.bytes!==bytes.length||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||git.gitBlob(bytes)!==j.blob||parentFor(j.path)!==j.parentId||parentFor(j.originalPath)!==j.parentId)throw Error("V6_MIRROR_VERSION_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const approved=control.read(j.originalPath);
  if(!approved||approved.privateMirrorApproved!==true||approved.versionArchiveApproved!==true||approved.path!==j.originalPath||approved.blob!==j.blob||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.originalPath)!==j.blob)throw Error("V6_MIRROR_VERSION_CONTROL");
  const original=meta(j.originalId),q=children(j.parentId,j.name),o=children(j.parentId,j.originalPath.split("/").pop());
  if(!owner(original)||!ownerPermission(j.originalId)||original.version!==j.originalVersion||original.name!==j.originalPath.split("/").pop()||canonical(original.parents)!==canonical([j.parentId])||!o.complete||o.items.length!==1||o.items[0].id!==j.originalId||!q.complete||q.items.length||meta(j.objectId)||guard()!==true)throw Error("V6_MIRROR_VERSION_RECHECK");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 // Implement bounded one-directory creation using the verified existing
 // parent path. A lost response recovers by exact name and parent on next run.
 function ensureOneFolder(path,expectedControl,sourceCurrent){
  return journal.lock(()=>{
   if(!expectedControl||expectedControl.privateMirrorApproved!==true||expectedControl.path!==path||typeof sourceCurrent!=="function"||JSON.stringify(control.read(path))!==JSON.stringify(expectedControl)||!sourceCurrent())return {status:"FOLDER_APPROVAL_REQUIRED"};
   if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_FOLDER_PATH");
   let parent=anchor();const parts=path.split("/").slice(1);parts.pop();let prefix="小說";
   for(const n of parts){
    prefix+="/"+n;const q=children(parent,n);if(!q.complete)return {status:"LIST_INCOMPLETE"};if(q.items.length>1)return {status:"ANCESTOR_COLLISION"};
    if(q.items.length){const m=q.items[0];if(!folder(m,parent,n)||!folder(meta(m.id),parent,n)||!ownerPermission(m.id))return {status:"ANCESTOR_CHANGED"};parent=m.id;continue;}
    if(parentFor(prefix)!==parent)return {status:"PARENT_CHANGED"};
    const key=s.digestText(JSON.stringify(["FOLDER",b.writerId,b.mirrorId,parent,n]));if(!hash(key))throw Error("V6_FOLDER_KEY");
    let j=journal.get(key);
    if(j){if(j.key!==key||j.parentId!==parent||j.name!==n||j.path!==prefix||!id(j.objectId))throw Error("V6_FOLDER_INTENT");if(meta(j.objectId))return {status:"FOLDER_INTENT_LOCATION_REVIEW"};}
    else{j={key,parentId:parent,name:n,path:prefix,objectId:allocateId()};journal.put(key,j);}
    budget.reserve({fetch:8,drive:1},3000);
    if(canonical(journal.get(key))!==canonical(j)||JSON.stringify(control.read(path))!==JSON.stringify(expectedControl)||!sourceCurrent()||parentFor(prefix)!==parent)return {status:"FOLDER_RECHECK_REQUIRED"};
    const latest=children(parent,n);if(!latest.complete||latest.items.length||meta(j.objectId))return {status:"FOLDER_RECHECK_REQUIRED"};
    const r=budget.call("drive",()=>s.createFolder({id:j.objectId,name:n,mimeType:F,parents:[parent],appProperties:{novelV6Placement:key,novelV6Writer:b.writerId}}));
    if(!r||r.id!==j.objectId)throw Error("V6_FOLDER_ID");
    const read=children(parent,n),m=meta(j.objectId);
    return {status:read.complete&&read.items.length===1&&read.items[0].id===j.objectId&&folder(m,parent,n)&&ownerPermission(j.objectId)?"FOLDER_CREATED_VERIFIED":"FOLDER_READBACK_PENDING"};
   }
   return {status:"PARENTS_READY"};
  });
 }
 return {lock:fn=>journal.lock(fn),rootMatches,meta,children,control:p=>control.read(p),digestText:s.digestText,digestBytes:s.digestBytes,gitBlob:git.gitBlob,readPinnedGit:git.readPinnedGit,currentGitBlob:git.currentGitBlob,readDestination,allocateId,getIntent:k=>journal.get(k),putIntent:(k,j)=>journal.put(k,j),reserve:()=>budget.reserve({fetch:10,drive:1},3000),createOnly,createVersionOnly,mirrorPathKnown:p=>journal.mirrorPathKnown(p),mirrorPathHistory:p=>journal.mirrorPathHistory(p),rememberMirrorPath:(s,r)=>journal.rememberMirrorPath(s,r),verifyPrivatePath:parentFor,recordLegacyAdoption:(s,r,k,g,p)=>journal.recordLegacyAdoption(s,r,k,g,p),getMirrorVersion:k=>journal.getMirrorVersion(k),recordMirrorVersion:(s,r,j)=>journal.recordMirrorVersion(s,r,j),ensureOneFolder};
}

function novelV6DrivePlacementIO_(b,control,journal,budget,git){
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return createV6DrivePlacementIO({scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),generate:o=>Drive.Files.generateIds(o),create:(m,blob)=>Drive.Files.create(m,blob,{fields:"id"}),createFolder:m=>Drive.Files.create(m,null,{fields:"id"}),blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes:digest,digestText:s=>digest(Utilities.newBlob(s,"text/plain").getBytes())},b,guardV6LegacyMirrorControl(control,journal,()=>JSON.parse(PropertiesService.getScriptProperties().getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")||"null"),binding=>verifyV6FreshLegacyLive({meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");}},binding)),journal,budget,{...git,mirrorVersionPath:createV6Placement().mirrorVersionPath});
}

function runV6DrivePlacementIOTests(make,placement,journalFactory,S){
 const tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},F="application/vnd.google-apps.folder",H="a".repeat(64),b={isolated:true,writerId:"writer",rootId:"rootid",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}],maxBytes:1024},path="小說/作品/章節/原稿.txt",ctrl={privateMirrorApproved:true,path,sha256:H,mime:"text/plain",bytes:2,blob:"b".repeat(40)};
 const folder=(id,name,parent)=>({id,name,mimeType:F,version:"1",parents:parent?[parent]:[],trashed:false,shared:false,ownedByMe:true,capabilities:{canAddChildren:true,canDownload:true}});
 function fixture(){
  let f={m:{rootid:folder("rootid","My Drive"),mirror:folder("mirror","小說","rootid"),p:folder("p","作品","mirror")},bytes:{},j:new Map(),seq:0,writes:0,pages:null,ctrl,permissions:null,urls:[]};
  const response=(c,m,bytes)=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const service={scriptId:()=>"writer",token:()=>"mock",fetch:(u,o)=>{
   f.urls.push(u);if(o.followRedirects!==false)throw Error("redirect");let tail=u.split("/files")[1],k=decodeURIComponent(tail.split("?")[0].slice(1));
   if(tail.startsWith("?")){if(f.pages){let p=tail.includes("pageToken=")?1:0;return response(200,f.pages[p]);}let q=decodeURIComponent(tail.split("&q=")[1].split("&")[0]);let m=q.match(/^'([^']+)' in parents and trashed = false and name = '(.+)'$/);if(!m)throw Error("query");return response(200,{files:Object.values(f.m).filter(x=>x.parents[0]===m[1]&&x.name===m[2]),incompleteSearch:false});}
   if(k.endsWith("/permissions"))return response(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(k==="root")k="rootid";if(!f.m[k])return response(404,{});
   return response(200,f.m[k],f.bytes[k]);
  },generate:()=>({ids:["reserved"+(++f.seq)]}),create:(m,bytes)=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m,size:String(bytes.length)};f.bytes[m.id]=bytes;return {id:m.id};},createFolder:m=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m};return {id:m.id};},blob:b=>b,digestBytes:()=>H,digestText:()=>H};
  f.service=service;const j={lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}};
  f.io=make(service,b,{read:()=>f.ctrl},j,budget,{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});return f;
 }
 test("actual query escaped and complete listing",()=>{let f=fixture(),r=f.io.children("mirror","作品");return r.complete&&r.items.length===1&&f.urls.some(x=>x.includes("corpora=user"));});
 test("pagination including empty first page",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"next"},{files:[f.m.p]}];return f.io.children("mirror","作品").items.length===1;});
 test("incomplete search refused",()=>{let f=fixture();f.pages=[{files:[],incompleteSearch:true}];return !f.io.children("mirror","作品").complete;});
 test("repeated cursor refused",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"n"},{files:[],nextPageToken:"n"}];return !f.io.children("mirror","作品").complete;});
 test("one missing directory created and verified",()=>{let f=fixture();return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY";});
 test("missing two folders only one per step",()=>{let f=fixture();let p="小說/作品/分支/章節/原稿.txt";f.ctrl={...ctrl,path:p};return f.io.ensureOneFolder(p,f.ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1;});
 test("revoked control no writes",()=>{let f=fixture();f.ctrl=null;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_APPROVAL_REQUIRED"&&f.writes===0;});
 test("shared anchor denied",()=>{let f=fixture();f.m.mirror.shared=true;return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("extra permission denied",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("wrong parent denied",()=>{let f=fixture();f.m.mirror.parents=["other"];return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));});
 test("lost folder response no duplicate",()=>{let f=fixture(),c=f.service.createFolder;f.service.createFolder=m=>{c(m);throw Error("lost");};let ok=fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));f.service.createFolder=c;return ok&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY"&&f.writes===1;});
 test("blob create requires durable intent",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("late revoked permission no blob write",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.ctrl=null;return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("blob exact parent and readback",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.io.createOnly(j,[1,2],"text/plain");return f.io.readDestination("reserved").bytes.length===2&&f.writes===1;});

 test("configurable 20 MiB mirror creation and exact sized readback",()=>{let f=fixture(),n=20*1024*1024;f.m.ch=folder("ch","章節","p");const bytes=new Uint8Array(n);bytes[n-1]=255;f.ctrl={...ctrl,bytes:n};const j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);
 const io=make(f.service,{...b,maxBytes:n},{read:()=>f.ctrl},{lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},{call:(l,fn)=>fn(),http:()=>{},reserve:()=>{}},{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});
 io.createOnly(j,bytes,"text/plain");const r=io.readDestination("reserved");return r.bytes.length===n&&r.bytes[n-1]===255&&f.writes===1;});
 if(placement&&journalFactory&&S){
  test("integrated divergent Drive file preserved through actual adapter and reopened journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;f.service.digestBytes=bytes=>bytes[0]===1?H:"f".repeat(64);
   f.m.ch=folder("ch","章節","p");f.m.old={...folder("old","原稿.txt","ch"),mimeType:"text/plain",size:"2"};f.bytes.old=[9,9];
   const storage={digest:d,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true,versionArchiveApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:bytes=>bytes[0]===1?source.blob:"e".repeat(40),readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob,mirrorVersionPath:placement.mirrorVersionPath},build=init=>make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:init}),budget,git);
   const first=placement.gitToDrive(build(true),b,source);if(first.status!=="MIRROR_VERSION_PRESERVED"||f.bytes.old[0]!==9||f.writes!==1)throw Error("version:"+first.status);
   const again=placement.gitToDrive(build(false),b,source);
   if(again.status!=="MIRROR_VERSION_PRESERVED"||again.versionReceipt.id!==first.versionReceipt.id||f.writes!==1||f.m.old.name!=="原稿.txt")return false;
   delete f.m.old;
   const next={...source,blob:"e".repeat(40),sha256:"f".repeat(64)};
   f.ctrl={...next,privateMirrorApproved:true,versionArchiveApproved:true};
   const nextIO=make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:false}),budget,{...git,gitBlob:()=>next.blob,readPinnedGit:()=>({bytes:[9,9]}),currentGitBlob:()=>next.blob});
   return placement.gitToDrive(nextIO,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;
  });
  test("integrated G2D actual placement core and durable journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0,held=false;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;
   const storage={digest:d,lock:fn=>{if(held)throw Error("nested");held=true;try{return fn();}finally{held=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},j=journalFactory(S,storage,jc),source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:()=>source.blob,readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob},build=j=>make(f.service,b,{read:()=>f.ctrl},j,budget,git);
   const io=build(j);let first=placement.gitToDrive(io,b,source);
   if(first.status!=="PARENT_MISSING"||f.writes!==0)throw Error("first:"+first.status);
   let folder=io.ensureOneFolder(path,f.ctrl,()=>true);
   if(folder.status!=="FOLDER_CREATED_VERIFIED"||f.writes!==1)throw Error("folder:"+folder.status);
   const reopened=build(journalFactory(S,storage,{...jc,allowInitialize:false}));
   let p=placement.gitToDrive(reopened,b,source);
   if(p.status!=="CORRECT_LOCATION_VERIFIED"||p.receipt.path!==path||p.receipt.destinationReadbackVerified!==true||f.writes!==2)throw Error("placement:"+p.status);
   return placement.gitToDrive(reopened,b,source).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===2;
  });
 }
 test("actual mirror control gated by complete legacy import",()=>{let done=false,held=true,calls=0,binding={digest:H},j={isHeld:()=>held,legacyImportComplete:b=>!!b&&b.digest===H&&done},g=guardV6LegacyMirrorControl({read:()=>{calls++;return ctrl;}},j,()=>binding);if(g.read(path)!==null||calls!==0)return false;done=true;if(g.read(path)!==ctrl||calls!==1)return false;held=false;return g.read(path)===null;});
 test("changed legacy snapshot during control read blocks grant",()=>{let binding={digest:H};const g=guardV6LegacyMirrorControl({read:()=>{binding={digest:"f".repeat(64)};return ctrl;}},{isHeld:()=>true,legacyImportComplete:()=>true},()=>binding);return g.read(path)===null;});
 test("fresh grant needs current detached snapshot witness",()=>{const binding={mode:"FRESH_MIRROR_REBUILD",digest:H},j={isHeld:()=>true,legacyImportComplete:()=>true},c={read:()=>ctrl};return guardV6LegacyMirrorControl(c,j,()=>binding).read(path)===null&&guardV6LegacyMirrorControl(c,j,()=>binding,()=>false).read(path)===null&&guardV6LegacyMirrorControl(c,j,()=>binding,()=>true).read(path)===ctrl;});
 test("fresh snapshot digest, exact parent, private permissions and unchanged provider version",()=>{const binding={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId:"file",folderId:"folder",bytes:2,digest:H},folder={id:"folder",version:"1",mimeType:F,ownedByMe:true,shared:false,trashed:false},file={id:"file",version:"1",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["folder"],size:"2",sha256Checksum:H},io={meta:k=>k==="folder"?folder:file,ownerOnly:()=>true};return verifyV6FreshLegacyLive(io,binding)&&!verifyV6FreshLegacyLive({...io,ownerOnly:()=>false},binding)&&!verifyV6FreshLegacyLive({...io,meta:k=>k==="folder"?folder:{...file,parents:["outside"]}},binding)&&!verifyV6FreshLegacyLive({...io,meta:k=>k==="folder"?folder:{...file,sha256Checksum:"f".repeat(64)}},binding);});
 test("fresh snapshot changes during owner permission checks block grant",()=>{let rev=0;const binding={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId:"file",folderId:"folder",bytes:2,digest:H},base={ownedByMe:true,shared:false,trashed:false,version:"1"},io={meta:k=>k==="folder"?{...base,id:k,mimeType:F}:{...base,id:k,mimeType:"application/json",version:String(++rev),parents:["folder"],size:"2",sha256Checksum:H},ownerOnly:()=>true};return !verifyV6FreshLegacyLive(io,binding);});

 return tests;
}

/* V6 private legacy index snapshot reader and bounded import entry. */
function readV6LegacySnapshot(io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||!id(b.fileId)||!id(b.folderId)||b.fileId===b.folderId||!id(b.writerId)||io.writerId()!==b.writerId||b.ownerApproved!==true||!hex(b.digest)||!Number.isSafeInteger(b.bytes)||b.bytes<2||b.bytes>8*1024*1024||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_BINDING");
 const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&io.ownerOnly(k)===true;
 function observe(){
  const folder=io.meta(b.folderId),file=io.meta(b.fileId);
  if(!owner(folder,b.folderId)||folder.mimeType!=="application/vnd.google-apps.folder"||!owner(file,b.fileId)||file.mimeType!=="application/json"||!Array.isArray(file.parents)||file.parents.length!==1||file.parents[0]!==b.folderId||String(file.size)!==String(b.bytes))throw Error("V6_LEGACY_SNAPSHOT_LOCATION");
  return [folder.version,file.version,file.name];
 }
 const first=observe(),raw=io.read(b.fileId);
 if(!raw||typeof raw.text!=="string"||raw.bytes!==b.bytes||raw.digest!==b.digest||io.digestText(raw.text)!==b.digest||JSON.stringify(first)!==JSON.stringify(observe())||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_CHANGED");
 return {text:raw.text,digest:b.digest};
}

function novelV6ImportLegacyBatch_(journal,limit){
 // Uses a privately bound, owner-approved immutable index snapshot, never
 // follows the changing V3 live index as if it were a single fixed snapshot.
 return journal.lock(()=>{
  const held=journal.isHeld,props=PropertiesService.getScriptProperties(),name="NOVEL_V6_LEGACY_INDEX_BINDING",bindingText=props.getProperty(name),b=JSON.parse(bindingText||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_LEGACY_WRITER");
  const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
  const snapshotIO={
   held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const raw=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=raw.getBytes();if(bytes.length>8*1024*1024)throw Error("V6_LEGACY_SIZE");return {text:raw.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())
  };
  // The sealed full detached receipt makes repeat full raw downloads needless.
  // Current provider checksum and privacy are still verified on every revisit.
  const prior=b.mode==="FRESH_MIRROR_REBUILD"?journal.legacyImportReceipt(b):null;
  if(prior){if(!verifyV6FreshLegacyLive(snapshotIO,b)||props.getProperty(name)!==bindingText||!held())throw Error("V6_LEGACY_BINDING_CHANGED");return prior;}
  const snap=readV6LegacySnapshot(snapshotIO,b);
  if(props.getProperty(name)!==bindingText||!held())throw Error("V6_LEGACY_BINDING_CHANGED");
  return journal.importLegacyBatch(snap,limit,b);
 });
}

function testV6LegacySnapshot(read){
 const H="a".repeat(64),text="{}",b={fileId:"file",folderId:"folder",writerId:"writer",ownerApproved:true,digest:H,bytes:2},out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const base={held:()=>true,writerId:()=>"writer",meta:k=>({id:k,name:k,ownedByMe:true,shared:false,trashed:false,version:"1",mimeType:k==="file"?"application/json":"application/vnd.google-apps.folder",parents:k==="file"?["folder"]:["root"],size:"2"}),ownerOnly:()=>true,read:()=>({text,bytes:2,digest:H}),digestText:()=>H};
 ok("fixed private snapshot read under writer lock",read(base,b).digest===H);
 ok("owner opt-in and lock required",fails(()=>read(base,{...b,ownerApproved:false}))&&fails(()=>read({...base,held:()=>false},b)));
 ok("snapshot digest not equal to binding rejected",fails(()=>read({...base,read:()=>({text,bytes:2,digest:"b".repeat(64)})},b)));
 ok("permissions and parent position rechecked",fails(()=>read({...base,ownerOnly:()=>false},b))&&fails(()=>read({...base,meta:k=>({...base.meta(k),parents:["other"]})},b)));
 let changed=false;ok("source changes during read rejected",fails(()=>read({...base,meta:k=>({...base.meta(k),version:changed?"2":"1"}),read:()=>{changed=true;return base.read();}},b)));
 return out;
}

// Fresh rebuilds retain a separately pinned history file. Recheck its
// current provider checksum and privacy before accepting a mirror grant.
// No read or placement uses an old Drive ID as a target.
function verifyV6FreshLegacyLive(io,b){
 const folder="application/vnd.google-apps.folder",owner=(m,id)=>m&&m.id===id&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 if(!b||b.mode!=="FRESH_MIRROR_REBUILD"||b.ownerApproved!==true||b.fileId===b.folderId||!/^[a-f0-9]{64}$/.test(b.digest||"")||!Number.isSafeInteger(b.bytes)||b.bytes<2)return false;
 const f=io.meta(b.folderId),m=io.meta(b.fileId);
 if(!owner(f,b.folderId)||f.mimeType!==folder||!owner(m,b.fileId)||m.mimeType!=="application/json"||m.parents?.length!==1||m.parents[0]!==b.folderId||String(m.size)!==String(b.bytes)||m.sha256Checksum!==b.digest||!io.ownerOnly(b.folderId)||!io.ownerOnly(b.fileId))return false;
 const f2=io.meta(b.folderId),m2=io.meta(b.fileId);
 return JSON.stringify(f)===JSON.stringify(f2)&&JSON.stringify(m)===JSON.stringify(m2);
}
function guardV6LegacyMirrorControl(control,journal,readBinding,verifyFresh){
 return {read(path){
  const b=readBinding();
  if(!journal.isHeld()||!journal.legacyImportComplete(b))return null;
  const grant=control.read(path);
  if(grant&&b.mode==="FRESH_MIRROR_REBUILD"&&(typeof verifyFresh!=="function"||verifyFresh(b)!==true))return null;
  if(JSON.stringify(b)!==JSON.stringify(readBinding())||!journal.legacyImportComplete(b))return null;
  return grant;
 }};
}


/* novel_sync_v6/pipeline.js */
/* V6 integration: actual format, private transfer, placement and audit contracts. One representation per step, no global completion claim. */
function createV6Pipeline(format,transfer,placement){
 const h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x),h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),id=x=>typeof x==="string"&&x.length>0,version=x=>typeof x==="string"&&/^\d+$/.test(x),size=x=>Number.isSafeInteger(x)&&x>=0;
 const out=(status,extra)=>Object.assign({status,overall:"PARTIAL",reading:"NOT_VERIFIED"},extra||{});
 function driveStep(env,job){
  // Transfer and placement each own their lock. The placement adapter must
  // revalidate stage identity, source and current publication grant under lock.
  const stage=transfer.step(format,env.privateIO,env.privateBinding,job);
  if(stage.status!=="PRIVATE_VERIFIED")return out(stage.status,{stage});
  if(stage.currentSourceVerified!==true)return out("PRIVATE_HISTORY_ONLY",{stage});
  if(stage.authority==="PRIVATE_UNCLASSIFIED_ONLY"){
   if(job.privateOnly!==true||stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.representation!==job.representation||!h64(stage.sha256)||!stage.proposedPath.startsWith("PRIVATE/")||stage.destinationLocationVerified!==false)throw Error("V6_UNCLASSIFIED_RECEIPT");
   return out("UNCLASSIFIED_PRIVATE_PRESERVED",{stage});
  }
  if(stage.authority!=="PRIVATE_STAGE_ONLY"||stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.representation!==job.representation||!h64(stage.sha256)||stage.destinationLocationVerified!==false)throw Error("V6_STAGE_RECEIPT");
  const s={provider:"drive",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,objectId:stage.objectId,destinationVersion:stage.destinationVersion,key:stage.key,representation:stage.representation,authority:stage.authority,path:stage.proposedPath,sha256:stage.sha256,mime:stage.mime,bytes:stage.bytes};
  if(!env.placementIO)return out("PRIVATE_VERIFIED_PLACEMENT_PENDING",{stage});
  const placed=placement.driveToGit(env.placementIO,s);
  if(placed.status==="CONFLICT_ARCHIVED"){
   const q=placed.conflictReceipt;
   if(!q||q.originalPath!==s.path||q.path!==placed.archivePath||q.path===s.path||q.sourceId!==s.sourceId||q.sourceVersion!==s.sourceVersion||q.representation!==s.representation||q.sourceStageKey!==s.key||q.sourceStageObjectId!==s.objectId||q.sourceStageVersion!==s.destinationVersion||q.mime!==s.mime||q.sha256!==s.sha256||q.bytes!==s.bytes||q.destinationReadbackVerified!==true||q.destinationLocationVerified!==true||q.authority!=="PARALLEL_CONFLICT_ONLY"||q.canonSelected!==false)throw Error("V6_CONFLICT_PIPELINE_RECEIPT");
   // Deliberately no ordinary auditProof: this is not exact at the old route.
   return out("CONFLICT_EDITION_AT_ADJACENT_PATH",{stage,placement:placed,conflictProof:q});
  }
  if(placed.status!=="CORRECT_LOCATION_VERIFIED")return out(placed.status,{stage,placement:placed});
  const p=placed.receipt;
  if(!p||p.path!==s.path||p.sha256!==s.sha256||p.bytes!==s.bytes||!h40(p.commit)||!h40(p.blob)||!size(p.bytes)||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_PLACEMENT_RECEIPT");
  // Only evidence for the one transferred representation. Native completeness
  // and current end-to-end status need fresh multi-representation audit.
  return out("REPRESENTATION_AT_ROUTE",{stage,placement:placed,observation:{key:s.representation,sourceId:s.sourceId,sourceVersionBefore:s.sourceVersion,sourceVersionAfter:s.sourceVersion,mime:s.mime,path:s.path,sourceSha256:s.sha256,destinationSha256:p.sha256,sourceBytes:s.bytes,destinationBytes:p.bytes,destinationReadbackVerified:true,destinationLocationVerified:true},auditProof:{sourceId:s.sourceId,version:s.sourceVersion,representation:s.representation,blob:p.blob,bytes:p.bytes,readbackVerified:true,gitCommit:p.commit,path:p.path,mime:s.mime,sha256:s.sha256}});
 }
 function githubStep(env,job){
  const placed=placement.gitToDrive(env.placementIO,env.mirrorBinding,job);
  if(placed.status==="MIRROR_VERSION_PRESERVED"){
   const p=placed.versionReceipt;
   if(!p||p.originalPath!==job.path||p.path!==placement.mirrorVersionPath(job)||p.path!==placed.archivePath||p.blob!==job.blob||p.sha256!==job.sha256||p.bytes!==job.bytes||p.mime!==job.mime||p.sourceCommit!==job.commit||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true||p.authority!=="PRIVATE_MIRROR_VERSION"||p.canonSelected!==false)throw Error("V6_MIRROR_VERSION_RECEIPT");
   return out("GIT_VERSION_AT_ADJACENT_DRIVE_PATH",{placement:placed,mirrorVersionProof:p});
  }
  if(placed.status!=="CORRECT_LOCATION_VERIFIED")return out(placed.status,{placement:placed});
  const p=placed.receipt;
  if(!p||p.provider!=="drive"||!id(p.id)||!id(p.parentId)||!version(p.version)||!h40(job.commit)||!h40(p.blob)||!h64(p.sha256)||!size(p.bytes)||p.path!==job.path||p.blob!==job.blob||p.sha256!==job.sha256||p.bytes!==job.bytes||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_MIRROR_RECEIPT");
  return out("REPRESENTATION_AT_ROUTE",{placement:placed,auditProof:{sourceId:p.id,version:p.version,representation:"DIRECT",blob:p.blob,bytes:p.bytes,readbackVerified:true,path:p.path,sha256:p.sha256,gitCommit:job.commit,mime:job.mime}});
 }
 function nativeStep(env,job){
  if(!env.nativePreserve)return out("NATIVE_COPY_RUNNER_REQUIRED");
  const r=env.nativePreserve(job);
  if(!r||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.authority!=="PRIVATE_ONLY"||r.overall!=="PARTIAL")throw Error("V6_NATIVE_PIPELINE_RECEIPT");
  return out(r.status,{nativeCopy:r});
 }
 function nativeEvidenceStep(env,job){
  if(!env.nativeEvidence)return out("NATIVE_EVIDENCE_RUNNER_REQUIRED");
  const r=env.nativeEvidence(job);
  if(!r||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.kind!==job.kind||r.authority!=="PRIVATE_EVIDENCE_ONLY"||r.overall!=="PARTIAL")throw Error("V6_NATIVE_EVIDENCE_PIPELINE_RECEIPT");
  return out(r.status,{nativeEvidence:r});
 }
 function readingStep(env,stage,profile){
  if(!env.reader||typeof env.reader.fromStage!=="function"||!env.privateIO||!env.privateBinding||!env.readingCodec)return out("READING_RUNNER_REQUIRED");
  const r=env.reader.fromStage(env.privateIO,env.privateBinding,stage,profile,env.readingCodec);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL")throw Error("V6_READING_PIPELINE_RECEIPT");
  if(r.status==="READING_CANDIDATE_FROM_VERIFIED_STAGE"&&(r.sourceId!==stage.sourceId||r.sourceVersion!==stage.sourceVersion||r.sourceStageId!==stage.objectId||r.sourceSha256!==stage.sha256||r.persisted!==false||!r.rendered||r.rendered.renderVerified!==false||r.rendered.authority!=="DERIVED_ONLY"))throw Error("V6_READING_CANDIDATE_IDENTITY");
  return out(r.status,{readingCandidate:r});
 }
 function readingSaveStep(env,job){
  if(!env.readingSave||!job||!["EDITION","INDEX"].includes(job.kind))return out("READING_STORE_RUNNER_REQUIRED");
  const r=env.readingSave(job);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL")throw Error("V6_READING_STORE_RECEIPT");
  if(r.receipt){
   const x=r.receipt;
   if(x.kind!==job.kind||x.authority!=="DERIVED_ONLY"||x.phase!=="VERIFIED"||!x.objectId||r.renderVerified!==false||job.kind==="EDITION"&&(!job.stage||x.sourceId!==job.stage.sourceId||x.sourceVersion!==job.stage.sourceVersion||x.sourceSha256!==job.stage.sha256||x.sourceStageId!==job.stage.objectId||!version(job.stage.destinationVersion)||x.sourceStageVersion!==job.stage.destinationVersion||x.representation!==job.stage.representation)||job.kind==="INDEX"&&(!job.scope||x.projectId!==job.scope.projectId||x.lineId!==job.scope.lineId||x.editionId!==job.scope.editionId))throw Error("V6_READING_STORE_IDENTITY");
  }
  return out(r.status,{readingSaved:r});
 }
 function githubReadingStep(env,job){
  if(!job||((typeof job.sourcePath==="string")===(typeof job.indexFolder==="string"))||typeof env.githubReading!=="function")return out("GIT_READING_RUNNER_REQUIRED");
  const r=env.githubReading(job);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL"||r.renderVerified!==false)throw Error("V6_GIT_READING_PIPELINE_RECEIPT");
  if(["GIT_READING_BYTES_VERIFIED","GIT_READING_CURRENT","GIT_READING_RECOVERED"].includes(r.status)){
   const p=job.sourcePath,folder=job.indexFolder,index=typeof folder==="string",at=index?0:p.lastIndexOf("/"),expected=index?folder+"/衍生閱讀/00_閱讀目錄.md":p.slice(0,at)+"/衍生閱讀/"+p.slice(at+1)+".md";
   if(!(index?folder:p).startsWith("小說/")||!r.path||r.path!==expected||!/^[a-f0-9]{40}$/.test(r.blob||"")||(index?r.index!==true||!Number.isSafeInteger(r.entries)||r.entries<0:!Array.isArray(r.outline)))throw Error("V6_GIT_READING_PIPELINE_IDENTITY");
  }
  return out(r.status,{githubReading:r});
 }
 return {driveStep,githubStep,nativeStep,nativeEvidenceStep,readingStep,readingSaveStep,githubReadingStep};
}

function runV6PipelineTests(make,format,transfer,placement,S,journalFactory,R,audit,mirror){
 const tests=[],check=(n,x)=>{if(!x)throw Error(n);tests.push(n);};
 const H="a".repeat(64),B="b".repeat(40),C="c".repeat(40),bytes=[0,255,13,10,228,184,173],path="小說/作品/01_章節/GEMINI_120章起/120_測試_Gemini版.txt",mime="text/plain";
 const digest=a=>JSON.stringify(a)===JSON.stringify(bytes)?H:"d".repeat(64);
 const digestText=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const cfg={writerId:"writer",folderId:"private",rootId:"root",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true};
 const m={id:"src",version:"7",name:"120_測試.txt",mime,parents:["srcfolder"],trashed:false,canDownload:true,size:String(bytes.length)};
 const job={sourceId:"src",sourceVersion:"7",representation:"RAW"};
 const rules={schema:1,revision:1,rules:[{key:"rule",kind:"folder",sourceId:"srcfolder",parentId:"root",sourceName:"Gemini",destination:"小說/作品/01_章節/GEMINI_120章起",layout:"chapter",format:"raw",reviewed:true,projectId:"p1",lineId:"l1",edition:"parallel",firstChapter:120}]};
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",version:"1",epoch:"e",status:"DISCOVERED_UNCLASSIFIED",trashed:false,ownedByMe:true,shared:false});
 const srcFolder=folder("srcfolder","Gemini","root");
 const route=R.resolve(rules,m,{srcfolder:srcFolder});
 check("actual rule core routes correct chapter",route.status==="ROUTED"&&route.path===path);
 function fixture(){
  let f={obj:new Map(),heads:new Map(),state:new Map(),seq:0,locked:false,git:null,rawWrites:0,gitWrites:0,approved:false,current:true};
  const io={digest:digestText,lock:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{let id="checkpoint"+(++f.seq);f.state.set(id,s);return id;},get:id=>f.state.get(id)};
  const j=journalFactory(S,io,cfg);
  f.privateIO={lock:j.lock,getJournal:j.get,putJournal:j.put,checkBinding:()=>true,control:()=>({privateApproved:true,revision:1,route}),meta:()=>({...m}),digestBytes:digest,digestText,reserve:()=>{},readSource:()=>bytes,allocateId:()=>"raw"+(++f.seq),readPrivate:id=>f.obj.get(id)||null,createPrivate:(j,b)=>{f.rawWrites++;f.obj.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[cfg.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:cfg.writerId}},bytes:b});}};
  f.placementIO={lock:io.lock,publicationGrant:s=>f.approved?{...s,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1}:null,claim:p=>({sourceId:"src",representation:"RAW",path:p,conflict:false,parallelPathApproved:true}),readPrivateStage:s=>{let o=f.obj.get(s.objectId);return o&&{objectId:o.meta.id,version:o.meta.version,key:o.meta.appProperties.novelV6Intent,privateVerified:true,bytes:o.bytes};},sourceCurrent:()=>f.current,head:()=>C,readGit:()=>f.git,pathHasHistory:()=>false,digestText,digestBytes:digest,gitBlob:b=>digest(b)===H?B:"e".repeat(40),getIntent:k=>f.state.get(k),putIntent:(k,v)=>f.state.set(k,v),reserve:()=>{},createGitOnly:r=>{if(f.git)throw Error("exists");f.gitWrites++;f.git={path:r.path,commit:C,blob:B,mode:"100644",bytes:r.bytes};}};
  f.env={privateIO:f.privateIO,privateBinding:cfg,placementIO:f.placementIO};f.run=()=>make(format,transfer,placement).driveStep(f.env,job);return f;
 }
 let f=fixture(),r=f.run();check("private pipeline no grant no public write",r.status==="PUBLICATION_APPROVAL_REQUIRED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f.approved=true;r=f.run();check("resume from durable stage into correct route",r.status==="REPRESENTATION_AT_ROUTE"&&f.rawWrites===1&&f.gitWrites===1&&r.auditProof.blob===B&&r.auditProof.sha256===H&&r.auditProof.mime===mime&&r.auditProof.gitCommit===C);
 let z=f.run();check("pipeline rerun idempotent",z.status==="REPRESENTATION_AT_ROUTE"&&f.rawWrites===1&&f.gitWrites===1);
 const p=format.plan(m,route),v=format.verify(p,[r.observation],null,[{path,sourceId:"src",representation:"RAW",conflict:false}]);
 check("format proof generated from stage and placement",v.complete===true&&v.overall==="PARTIAL");
 const rows={mirror:folder("mirror","小說","root"),srcfolder:srcFolder,src:{...m,epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}};
 const report=audit(R,mirror,{ledger:{rows,epoch:"e",revision:1,phase:"LIVE",complete:true},rootId:"root",mirrorRootId:"mirror",mirrorPrefix:"小說/",routeTable:rules,git:[{path,sha:B,size:bytes.length}],proofs:{src:r.auditProof},scope:{gitCommit:C,gitTreeComplete:true,scopeMatched:true,sharedDriveCoverageVerified:true}});
 check("real existing audit consumes exact proof",report.driveToGit.rows.find(x=>x.id==="src").status==="EXACT_AT_ROUTE"&&report.gitToDrive.rows[0].status==="MISSING_OBSERVED"&&report.overall==="PARTIAL");
 f=fixture();f.approved=true;f.current=false;r=f.run();check("stale source prevents public write",r.status==="SOURCE_ADVANCED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f=fixture();f.approved=true;f.git={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};r=f.run();check("existing different revision retained and no audit proof",r.status==="CONFLICT_KEEP_BOTH"&&f.gitWrites===0&&f.rawWrites===1&&!r.auditProof);
 f=fixture();f.approved=true;f.privateIO.control=()=>({privateApproved:true,unclassifiedPrivateApproved:true,revision:1});r=make(format,transfer,placement).driveStep(f.env,{...job,privateOnly:true});check("unclassified private copy cannot reach public placement even with grant",r.status==="UNCLASSIFIED_PRIVATE_PRESERVED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f=fixture();f.approved=true;
 const archive=path.replace(/\.txt$/,"_Drive異版_v7_aaaaaaaaaaaaaaaaaaaaaaaa.txt");
 const stub={...placement,driveToGit:(io,s)=>({status:"CONFLICT_ARCHIVED",archivePath:archive,conflictReceipt:{path:archive,originalPath:s.path,originalBlob:"e".repeat(40),commit:C,blob:B,sha256:s.sha256,bytes:s.bytes,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,destinationReadbackVerified:true,destinationLocationVerified:true,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false}})};
 r=make(format,transfer,stub).driveStep(f.env,job);
 check("adjacent conflict receipt never becomes original route proof",r.status==="CONFLICT_EDITION_AT_ADJACENT_PATH"&&r.conflictProof.path===archive&&!r.auditProof&&r.overall==="PARTIAL");
 const gj={provider:"github",repository:"Secileya/Novel",branch:"main",commit:C,blob:B,path,sha256:H,bytes:bytes.length,mime,mode:"100644"},gp=placement.mirrorVersionPath(gj);
 const reverseStub={...placement,gitToDrive:()=>({status:"MIRROR_VERSION_PRESERVED",archivePath:gp,versionReceipt:{originalPath:path,path:gp,blob:B,sha256:H,bytes:bytes.length,mime,sourceCommit:C,destinationLocationVerified:true,destinationReadbackVerified:true,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false}})};
 r=make(format,transfer,reverseStub).githubStep({},gj);
 check("adjacent Drive version has independent receipt not exact route proof",r.status==="GIT_VERSION_AT_ADJACENT_DRIVE_PATH"&&r.mirrorVersionProof.path===gp&&!r.auditProof&&r.overall==="PARTIAL");
 const rejects=(fn,msg)=>{try{fn();return false;}catch(e){return e.message===msg;}};
 const mirrorReceipt={provider:"drive",id:"mirrorfile",parentId:"folder",version:"2",path,blob:B,sha256:H,bytes:bytes.length,destinationLocationVerified:true,destinationReadbackVerified:true};
 const mirrorRun=p=>make(format,transfer,{...placement,gitToDrive:()=>({status:"CORRECT_LOCATION_VERIFIED",receipt:p})}).githubStep({},gj);
 const exactMirror=mirrorRun(mirrorReceipt);check("reverse proof binds pinned commit and hash without promoting reading",exactMirror.auditProof.gitCommit===C&&exactMirror.auditProof.sha256===H&&exactMirror.auditProof.mime===mime&&exactMirror.reading==="NOT_VERIFIED");
 for(const [k,v] of [["provider","github"],["id",""],["parentId",""],["version","bad"],["blob","e".repeat(40)],["sha256","e".repeat(64)],["path",path+"x"],["bytes",0],["destinationLocationVerified",false],["destinationReadbackVerified",false]])check("mirror pipeline rejects "+k,rejects(()=>mirrorRun({...mirrorReceipt,[k]:v}),"V6_MIRROR_RECEIPT"));
 const driveReceipt={path,commit:C,blob:B,sha256:H,bytes:bytes.length,destinationLocationVerified:true,destinationReadbackVerified:true};
 for(const [k,v] of [["commit","bad"],["blob","bad"],["path",path+"x"],["sha256","e".repeat(64)],["bytes",0]]){const ff=fixture();ff.approved=true;const pp=make(format,transfer,{...placement,driveToGit:()=>({status:"CORRECT_LOCATION_VERIFIED",receipt:{...driveReceipt,[k]:v}})});check("forward pipeline rejects "+k,rejects(()=>pp.driveStep(ff.env,job),"V6_PLACEMENT_RECEIPT"));}
 const nativeJob={sourceId:"src",sourceVersion:"7",kind:"STRUCTURE"},nativePipe=make(format,transfer,placement),nativeCopy={sourceId:"src",sourceVersion:"7",status:"NATIVE_COPY_STRUCTURE_VERIFIED",authority:"PRIVATE_ONLY",overall:"PARTIAL",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:H},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:H},sourceStructure:{sha256:H}};
 const ev=(kind,item,summary)=>({sourceId:"src",sourceVersion:"7",kind,status:"EVIDENCE_VERIFIED",authority:"PRIVATE_EVIDENCE_ONLY",overall:"PARTIAL",receipt:{sourceId:"src",sourceVersion:"7",kind,item,summary,sha256:H,objectId:"artifact"+kind,copyVersion:"1",phase:"VERIFIED",bytes:10}});
 const struct=ev("STRUCTURE","",{structureSha256:H,docsRevision:"rev",imageLocators:["a"],unresolved:[]}),image=ev("IMAGE","a",{locator:"a",structureSha256:H,docsRevision:"rev"}),index=ev("REVISION_INDEX","",{apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionIds:["r1","r2"]}),revision=ev("REVISION_DOCX","r1",{revisionId:"r1"});
 check("native copy and evidence flow through private pipeline without publication proof",nativePipe.nativeStep({nativePreserve:()=>nativeCopy},nativeJob).nativeCopy===nativeCopy&&nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).nativeEvidence===struct&&!nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).auditProof);
 const e=evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision],"src","7");
 check("native bundle enumerates missing historical exports",e.textStructure.verified&&e.revisionCoverage.status==="REVISION_EXPORTS_PENDING"&&e.revisionCoverage.items[1].captured===false);
 check("same source version and Docs revision required",evaluateV6NativeEvidence(nativeCopy,[struct,{...image,sourceVersion:"8"},index],"src","7").attachments.status==="IMAGE_BYTES_PENDING");
 check("all listed exports never claim all history",evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision,ev("REVISION_DOCX","r2",{revisionId:"r2"})],"src","7").revisionCoverage.status==="EXPOSED_EXPORTS_CAPTURED_PACKAGE_REVIEW"&&!e.revisionCoverage.verified);
 check("duplicate structure evidence blocks aggregate",!evaluateV6NativeEvidence(nativeCopy,[struct,struct,image,index],"src","7").textStructure.verified);
 const st={sourceId:"src",sourceVersion:"7",objectId:"stage",destinationVersion:"2",representation:"RAW",sha256:H},candidate={status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",authority:"DERIVED_ONLY",overall:"PARTIAL",sourceId:"src",sourceVersion:"7",sourceStageId:"stage",sourceSha256:H,persisted:false,rendered:{authority:"DERIVED_ONLY",renderVerified:false}};
 const renv={reader:{fromStage:()=>candidate},privateIO:{},privateBinding:{},readingCodec:{}};
 const rd=make(format,transfer,placement).readingStep(renv,st,{kind:"conversation"});
 check("reading candidate pipeline never claims publication or persistence",rd.readingCandidate===candidate&&!rd.auditProof&&rd.reading==="NOT_VERIFIED"&&rd.overall==="PARTIAL");
 check("no reading engine holds",make(format,transfer,placement).readingStep({},st,{}).status==="READING_RUNNER_REQUIRED");
 const saved={status:"READING_EDITION_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,receipt:{kind:"EDITION",phase:"VERIFIED",authority:"DERIVED_ONLY",objectId:"edition",sourceId:st.sourceId,sourceVersion:st.sourceVersion,sourceSha256:st.sha256,sourceStageId:st.objectId,sourceStageVersion:st.destinationVersion,representation:st.representation}};
 const sv=make(format,transfer,placement).readingSaveStep({readingSave:()=>saved},{kind:"EDITION",stage:st});
 check("reading durable bytes never imply full reading verification",sv.readingSaved===saved&&sv.reading==="NOT_VERIFIED"&&!sv.auditProof);
 for(const [k,v] of [["sourceStageVersion","3"],["sourceStageId","another"],["representation","NATIVE_TEXT"]])check("saved reading rejects "+k,rejects(()=>make(format,transfer,placement).readingSaveStep({readingSave:()=>({...saved,receipt:{...saved.receipt,[k]:v}})},{kind:"EDITION",stage:st}),"V6_READING_STORE_IDENTITY"));
 check("reading store absent holds",make(format,transfer,placement).readingSaveStep({},{kind:"EDITION",stage:st}).status==="READING_STORE_RUNNER_REQUIRED");
 const gpath="小說/作品/原稿.txt",gview={status:"GIT_READING_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,path:"小說/作品/衍生閱讀/原稿.txt.md",blob:B,outline:[{number:37,id:"v6-turn-37"}]};
 const gr=make(format,transfer,placement).githubReadingStep({githubReading:()=>gview},{sourcePath:gpath});
 check("GitHub reading bytes receipt is not source sync or render proof",gr.githubReading===gview&&gr.reading==="NOT_VERIFIED"&&!gr.auditProof);
 check("missing GitHub reading runner holds",make(format,transfer,placement).githubReadingStep({},{sourcePath:gpath}).status==="GIT_READING_RUNNER_REQUIRED");
 return tests;
}

function evaluateV6NativeEvidence(copy,results,sourceId,version){
 const good=x=>x&&x.status==="EVIDENCE_VERIFIED"&&x.authority==="PRIVATE_EVIDENCE_ONLY"&&x.sourceId===sourceId&&x.sourceVersion===version&&x.receipt&&x.receipt.sourceId===sourceId&&x.receipt.sourceVersion===version&&x.receipt.kind===x.kind&&x.receipt.phase==="VERIFIED"&&/^[a-f0-9]{64}$/.test(x.receipt.sha256)&&typeof x.receipt.objectId==="string"&&/^[0-9]+$/.test(x.receipt.copyVersion)&&Number.isSafeInteger(x.receipt.bytes)&&x.receipt.bytes>0;
 const eligible=(Array.isArray(results)?results:[]).filter(good).map(x=>x.receipt),sameCopy=copy&&copy.sourceId===sourceId&&copy.sourceVersion===version&&copy.status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&copy.nativeOriginal?.verified===true&&copy.textStructure?.verified===true;
 const unique=k=>{const a=eligible.filter(x=>x.kind===k);return a.length===1?a[0]:null;};
 const structure=unique("STRUCTURE"),index=unique("REVISION_INDEX"),summary=structure&&structure.summary,ri=index&&index.summary;
 const coherent=!!(sameCopy&&summary&&summary.structureSha256===copy.sourceStructure?.sha256&&Array.isArray(summary.imageLocators)&&new Set(summary.imageLocators).size===summary.imageLocators.length&&Array.isArray(summary.unresolved));
 const images=coherent?summary.imageLocators.map(locator=>({locator,captured:eligible.filter(x=>x.kind==="IMAGE"&&x.item===locator&&x.summary?.locator===locator&&x.summary.structureSha256===summary.structureSha256&&x.summary.docsRevision===summary.docsRevision).length===1})):null;
 const revisions=ri&&ri.apiPagesComplete===true&&ri.providerHistoryMayBeIncomplete===true&&Array.isArray(ri.revisionIds)&&new Set(ri.revisionIds).size===ri.revisionIds.length?ri.revisionIds.map(id=>({id,captured:eligible.filter(x=>x.kind==="REVISION_DOCX"&&x.item===id&&x.summary?.revisionId===id).length===1})):null;
 return {sourceId,sourceVersion:version,overall:"PARTIAL",authority:"NO_PUBLICATION",nativeOriginal:sameCopy?copy.nativeOriginal:{verified:false,status:"NATIVE_COPY_REQUIRED"},textStructure:coherent?copy.textStructure:{verified:false,status:"STRUCTURE_ARTIFACT_REQUIRED"},attachments:{verified:false,status:!images?"STRUCTURE_REQUIRED":summary.unresolved.length?"UNRESOLVED_OBJECTS":images.some(x=>!x.captured)?"IMAGE_BYTES_PENDING":"RENDERED_IMAGE_SET_CAPTURED_OR_EMPTY_REVIEW",items:images,unresolved:coherent?summary.unresolved:null},revisionCoverage:{verified:false,status:!revisions?"REVISION_INDEX_REQUIRED":revisions.some(x=>!x.captured)?"REVISION_EXPORTS_PENDING":"EXPOSED_EXPORTS_CAPTURED_PACKAGE_REVIEW",items:revisions,providerHistoryMayBeIncomplete:true}};
}


/* novel_sync_v6/native_preservation.gs */
/* V6 native Docs private copy and conservative all-tab structural evidence. Not installed; no publication. */
function v6NativeCanonical(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(v6NativeCanonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+v6NativeCanonical(x[k])).join(",")+"}";}

// Docs tab identifiers are not Drive file identifiers. Real first tab: t.0.
function v6NativeDocsTabId(x){return typeof x==="string"&&x.length>0&&x.length<=180&&/^[A-Za-z0-9_.-]+$/.test(x);}
function inspectV6NativeDocument(doc,digest){
 if(!doc||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_ALL_TABS_REQUIRED");
 let tabs=0,objects=0,linked=0,textUnits=0,nodes=0;const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!v6NativeDocsTabId(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!t.documentTab.body||!Array.isArray(t.documentTab.body.content))throw Error("V6_NATIVE_TAB_STRUCTURE");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CHILD_TABS");
  for(const x of t.childTabs||[])tab(x,depth+1);
 }
 function walk(x,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_STRUCTURE_BUDGET");
  if(x===null||typeof x!=="object")return x;
  if(Array.isArray(x))return x.map(v=>walk(v,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(x).sort()){
   const v=x[k];
   if((k==="contentUri"||k==="contentUrl")&&typeof v==="string"){out[k]="TEMPORARY_URI_OMITTED";objects++;continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&v&&typeof v==="object")objects+=Object.keys(v).length;
   if(["link","richLink","person","embeddedObject","inlineObjectElement","equation","drawingProperties","linkedContentReference"].includes(k))linked++;
   if(k==="textRun"&&v&&typeof v.content==="string")textUnits+=v.content.length;
   out[k]=walk(v,depth+1);
  }return out;
 }
 for(const t of doc.tabs)tab(t,0);
 const c={...doc};delete c.documentId;delete c.revisionId;delete c.title;
 const sha256=digest(v6NativeCanonical(walk(c,0)));
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_NATIVE_DIGEST");
 return {sha256,tabs,objects,linked,textUnits,attachmentReviewRequired:objects>0||linked>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_DOCUMENT_ID_TITLE_REVISION_TEMPORARY_CONTENT_URI"};
}

function createV6NativePreservation(inspect){
 const DOC="application/vnd.google-apps.document",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>v6NativeCanonical(x)===v6NativeCanonical(y);
 function step(io,b,job){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||!job||!id(job.sourceId)||!ver(job.sourceVersion)||job.sourceId===b.folderId)throw Error("V6_NATIVE_BINDING");
  return io.lock(()=>{
   const out=(status,extra={})=>({status,sourceId:job.sourceId,sourceVersion:job.sourceVersion,authority:"PRIVATE_ONLY",overall:"PARTIAL",...extra});
   const key=io.digestText(JSON.stringify(["V6_NATIVE_COPY",b.writerId,b.rootId,b.folderId,job.sourceId,job.sourceVersion]));
   if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_NATIVE_KEY");
   const name="V6_NATIVE_"+key;
   function source(){
    if(!io.checkBinding(b))throw Error("V6_NATIVE_PRIVATE_BINDING");
    const g=io.control(job.sourceId,b),m=io.meta(job.sourceId);
    if(!g||g.privateApproved!==true||!Number.isSafeInteger(g.revision)||!m||m.id!==job.sourceId||m.version!==job.sourceVersion||m.mime!==DOC||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==g.sourceParentId||m.parents[0]===b.folderId||!io.ownerOnly(m.id)||!io.canCopy(m.id))return null;
    return {version:m.version,parent:m.parents[0],name:m.name,grantRevision:g.revision};
   }
   const initial=source();if(!initial)return out("NATIVE_SOURCE_REVIEW");
   const src=io.document(job.sourceId);if(src.documentId!==job.sourceId)throw Error("V6_NATIVE_DOC_ID");
   const evidence=inspect(src,io.digestText),prior=io.get(key);
   if(!same(initial,source()))return out("NATIVE_SOURCE_CHANGED");
   if(prior&&(prior.key!==key||prior.sourceId!==job.sourceId||prior.sourceVersion!==job.sourceVersion||prior.sha256!==evidence.sha256||prior.name!==name||!["DISPATCHED","COPY_OBSERVED"].includes(prior.phase)))return out("NATIVE_INTENT_REVIEW");
   function candidates(){const q=io.find(key,b);return q&&q.complete===true&&Array.isArray(q.items)&&q.items.length<=1?q.items:null;}
   let list=candidates();
   if(!list)return out("NATIVE_COPY_COLLISION_OR_INCOMPLETE");
   if(!prior&&list.length)return out("NATIVE_UNBOUND_COPY_REVIEW");
   if(prior&&!list.length)return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
   let record=prior;
   if(!record){
    io.reserve();list=candidates();
    if(!same(initial,source())||!list||list.length)return out("NATIVE_COPY_RECHECK");
    record={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,sha256:evidence.sha256,name,phase:"DISPATCHED"};
    io.put(key,record);
    if(!same(record,io.get(key))||!same(initial,source()))return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
    io.copy(job.sourceId,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Native:key}});
    list=candidates();if(!list||list.length!==1)return out("NATIVE_COPY_READBACK_PENDING");
   }
   const k=list[0].id,m=io.meta(k);
   if(!id(k)||k===job.sourceId||!m||m.id!==k||m.name!==name||m.mime!==DOC||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Native!==key||!io.ownerOnly(k))return out("NATIVE_COPY_LOCATION_REVIEW");
   if(record.phase==="COPY_OBSERVED"&&(record.objectId!==k||record.copyVersion!==m.version))return out("NATIVE_COPY_CHANGED_REVIEW");
   const copied=io.document(k);if(copied.documentId!==k)throw Error("V6_NATIVE_COPY_DOC_ID");
   const copy=inspect(copied,io.digestText);
   if(!same(m,io.meta(k))||!io.ownerOnly(k)||!same(initial,source()))return out("NATIVE_COPY_OR_SOURCE_CHANGED");
   const next={...record,phase:"COPY_OBSERVED",objectId:k,copyVersion:m.version};
   io.put(key,next);if(!same(next,io.get(key)))throw Error("V6_NATIVE_RECEIPT_READBACK");
   const match=copy.sha256===evidence.sha256,proof={verified:match,status:match?"VERIFIED":"STRUCTURE_DIFFERENCE_REVIEW",evidenceSha256:evidence.sha256};
   return out(match?"NATIVE_COPY_STRUCTURE_VERIFIED":"NATIVE_COPY_STRUCTURE_REVIEW",{objectId:k,copyVersion:m.version,nativeOriginal:proof,textStructure:proof,attachments:{verified:false,status:evidence.attachmentReviewRequired?"ATTACHMENT_BYTES_REQUIRED":"NO_OBJECTS_OBSERVED_NOT_FULL_ATTACHMENT_PROOF"},revisionCoverage:{verified:false,status:"REVISION_CONTENT_NOT_CAPTURED"},sourceStructure:evidence,copyStructure:copy});
  });
 }
 return {step};
}

function buildV6NativeJournal(S,storage,b){
 const scope="v6_native_copy",seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_LOCK");const h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_NATIVE_JOURNAL_BINDING");return h;}
 function lock(fn){if(held)throw Error("V6_NATIVE_NESTED");return storage.lock(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return fn();}finally{held=false;}});}
 function get(k){const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_NATIVE_JOURNAL_RACE");return r.state.rows[k]||null;}
 function put(k,v){
  if(!/^[a-f0-9]{64}$/.test(k)||!v||v.key!==k||!["DISPATCHED","COPY_OBSERVED"].includes(v.phase))throw Error("V6_NATIVE_JOURNAL_ROW");
  const h=header(),old=get(k),base=x=>{const y={...x};delete y.phase;delete y.objectId;delete y.copyVersion;return S.canonical(y);};
  if(!old&&v.phase!=="DISPATCHED"||old&&base(old)!==base(v)||old&&old.phase==="COPY_OBSERVED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_IMMUTABLE");
  if(old&&S.canonical(old)===S.canonical(v))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}

function novelV6NativePreserve_(b,privateIO,journal,budget,job){
 const root="https://www.googleapis.com/drive/v3/files",id=x=>{if(!/^[A-Za-z0-9_-]{1,180}$/.test(x))throw Error("V6_NATIVE_ID");return encodeURIComponent(x);};
 function get(u){const r=budget.call("fetch",()=>UrlFetchApp.fetch(u,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_NATIVE_HTTP_"+r.getResponseCode());if(r.getContent().length>8*1024*1024)throw Error("V6_NATIVE_RESPONSE_BUDGET");return JSON.parse(r.getContentText());}
 const ownerOnly=k=>{const p=get(root+"/"+id(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
 const io={lock:journal.lock,get:journal.get,put:journal.put,checkBinding:privateIO.checkBinding,control:privateIO.control,meta:privateIO.meta,digestText:privateIO.digestText,ownerOnly,
 canCopy:k=>{const m=get(root+"/"+id(k)+"?fields=id%2Ccapabilities(canCopy)&supportsAllDrives=true");return m.id===k&&m.capabilities&&m.capabilities.canCopy===true;},
 document:k=>get("https://docs.googleapis.com/v1/documents/"+id(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),
 find:(key,b)=>{const q="'"+b.folderId+"' in parents and trashed=false and appProperties has { key='novelV6Native' and value='"+key+"' }",r=get(root+"?q="+encodeURIComponent(q)+"&corpora=user&spaces=drive&fields=nextPageToken%2CincompleteSearch%2Cfiles(id)&pageSize=100");return {complete:r.incompleteSearch!==true&&!r.nextPageToken,items:r.files};},
 reserve:()=>budget.reserve({fetch:35,drive:1},5000),
 copy:(k,m)=>budget.call("drive",()=>Drive.Files.copy(m,k,{fields:"id",supportsAllDrives:true}))};
 return createV6NativePreservation(inspectV6NativeDocument).step(io,b,job);
}

function testV6NativePreservation(inspect,make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const doc={documentId:"source",revisionId:"r1",title:"原件",tabs:[{...tab("a","第一分頁\n"),childTabs:[tab("b","第二分頁\n")]}]};
 const inspectDoc=d=>inspect(d,digest);
 ok("nested tabs are included",inspectDoc(doc).tabs===2&&inspectDoc(doc).textUnits===10);
 ok("missing tabs cannot pass",fail(()=>inspectDoc({...doc,tabs:undefined})));
 const changed=JSON.parse(JSON.stringify(doc));changed.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="不同\n";
 ok("second tab change detected",inspectDoc(doc).sha256!==inspectDoc(changed).sha256);
 const withImage=JSON.parse(JSON.stringify(doc));withImage.tabs[0].documentTab.inlineObjects={img:{contentUri:"temporary"}};
 ok("image URI never counts as attachment bytes",inspectDoc(withImage).attachmentReviewRequired);
 const b={writerId:"writer",folderId:"private",rootId:"root",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:true},job={sourceId:"source",sourceVersion:"7"},DOC="application/vnd.google-apps.document";
 function fixture(){
  const f={docs:{source:doc},meta:{source:{id:"source",name:"原件",version:"7",mime:DOC,parents:["src"],ownedByMe:true,shared:false,trashed:false}},writes:0,heads:new Map(),data:new Map(),approved:true,seq:0};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="j"+(++f.seq);f.data.set(k,v);return k;},get:k=>f.data.get(k)};
  f.io=init=>{const j=build(S,f.storage,{...b,allowInitialize:init});return {lock:j.lock,get:j.get,put:j.put,checkBinding:()=>true,control:()=>({privateApproved:f.approved,revision:1,sourceParentId:"src"}),meta:k=>f.meta[k],digestText:digest,ownerOnly:()=>true,canCopy:()=>true,document:k=>f.docs[k],find:()=>({complete:true,items:f.meta.copy?[{id:"copy"}]:[]}),reserve:()=>{},copy:(k,m)=>{f.writes++;f.meta.copy={...m,id:"copy",version:"1",mime:DOC,ownedByMe:true,shared:false,trashed:false};f.docs.copy={...doc,documentId:"copy",title:m.name,revisionId:"r2"};}};};return f;
 }
 const engine=make(inspect);let f=fixture(),r=engine.step(f.io(true),b,job);
 ok("native copy all-tab structure verified but attachments and revisions incomplete: "+r.status,r.status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&r.nativeOriginal.verified&&!r.attachments.verified&&!r.revisionCoverage.verified&&r.overall==="PARTIAL");
 ok("reopened journal prevents duplicate native copy",engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f.meta.copy.version="2";ok("edited native copy not adopted",engine.step(f.io(false),b,job).status==="NATIVE_COPY_CHANGED_REVIEW");
 f=fixture();let io=f.io(true),copy=io.copy;io.copy=(...x)=>{copy(...x);throw Error("lost response");};ok("lost copy response recovered without second write",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f=fixture();io=f.io(true);io.copy=()=>{throw Error("unknown");};ok("ambiguous missing native copy never retried",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.writes===0);
 f=fixture();f.approved=false;ok("unapproved source no write",engine.step(f.io(true),b,job).status==="NATIVE_SOURCE_REVIEW"&&f.writes===0);
 f=fixture();io=f.io(true);copy=io.copy;io.copy=(...x)=>{copy(...x);f.docs.copy={...changed,documentId:"copy",revisionId:"r2"};};ok("different nested tab copy remains review",engine.step(io,b,job).status==="NATIVE_COPY_STRUCTURE_REVIEW");
 return out;
}
