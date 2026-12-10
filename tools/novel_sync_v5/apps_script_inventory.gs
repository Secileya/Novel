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
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5InventoryRuntime;
