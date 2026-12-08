/* Candidate metadata-only Git runner. NOT in pinned B bundle.
 * Owner-only private checkpoint, GET-only, no blob reads, no trigger.
 */
function novelV5RunGitInventoryIsolated(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true')throw Error('Git inventory disabled');
 var getCfg=()=>JSON.parse(props.getProperty('NOVEL_V5_GIT_INVENTORY_CONFIG')||'null'),cfg=NovelV5GitInventory.config(getCfg(),writer);
 if(novelV5ActiveBudget_)throw Error('nested Git inventory budget');
 var k='NOVEL_V5_GIT_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:12,drive:140,blob:90});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(cfg.folderId,writer);
  var result=io.lock(()=>{
   nsIdentity_();
   var scoped=Object.assign({},io,{lock:f=>f()}),control=NovelV5Store.build(scoped,'control'),header=control.loadHeader();
   if(!header||!header.state.registry)throw Error('owner registry required');
   var provider=NovelV5GitInventory.create(p=>nsGh_(p,'get')),store=NovelV5Store.build(scoped,NovelV5GitInventory.SCOPE),view=NovelV5Provenance.build(NovelV5Store,NovelV5Store.build(scoped,NovelV5Provenance.SCOPE),io.digest,()=>true).gitView();
   return NovelV5GitInventory.tick(NovelV5,NovelV5Store,store,provider,header.state.registry,{digestText:io.digest,provenanceRevision:view.revision,lookupProvenance:view.lookup,now:()=>Date.now(),
    beforeCommit:()=>{if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true'||JSON.stringify(getCfg())!==JSON.stringify(cfg))throw Error('Git metadata scope changed');budget.reserve({drive:60,blob:38,fetch:0},30000);}});
  });
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'GITHUB_INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
