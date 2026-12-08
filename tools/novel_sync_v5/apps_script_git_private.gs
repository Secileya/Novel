/* Candidate Git reverse private worker, not in previously staged B.
 * Explicit owner read scope, same private writer/lock, no Git writes,
 * no public content processing, no trigger, no project publication.
 */
function novelV5RunGitPrivateIsolated(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 var cfg=()=>props.getProperty('NOVEL_V5_GIT_PRIVATE_ENABLED')==='true'?JSON.parse(props.getProperty('NOVEL_V5_GIT_PRIVATE_CONFIG')||'null'):null;
 var c=NovelV5GitPrivate.config(cfg(),writer),ic=NovelV5GitInventory.config(JSON.parse(props.getProperty('NOVEL_V5_GIT_INVENTORY_CONFIG')||'null'),writer);
 if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true'||ic.folderId!==c.folderId||NS.repo!==c.repository)throw Error('Git private scope mismatch');
 if(novelV5ActiveBudget_)throw Error('nested Git private budget');
 var k='NOVEL_V5_GIT_PRIVATE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:70,drive:160,blob:100});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(c.folderId,writer),held=false;
  var result=io.lock(()=>{
   held=true;
   try{
    nsIdentity_();var scoped=Object.assign({},io,{lock:f=>f()}),inventory=NovelV5Store.build(scoped,NovelV5GitInventory.SCOPE),work=NovelV5Store.build(scoped,NovelV5GitPrivate.SCOPE);
    var services=novelV5PublicationServices_(c.folderId,writer,()=>held,io),git=NovelV5GitPrivate.provider(p=>nsGh_(p,'get'),nsGitBytes_,nsSha_);
    var rawWriter=novelV5RawIntentServices_(NovelV5Store,io,c.folderId,writer,()=>held,services,budget),provenance=NovelV5Provenance.build(NovelV5Store,NovelV5Store.build(scoped,NovelV5Provenance.SCOPE),io.digest,()=>held);
    var env={writerId:writer,held:()=>held,currentConfig:()=>{
      if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true'||NovelV5Store.canonical(JSON.parse(props.getProperty('NOVEL_V5_GIT_INVENTORY_CONFIG')||'null'))!==NovelV5Store.canonical(ic))return null;
      return cfg();
     },digestText:io.digest,digestBytes:services.digestBytes,now:()=>Date.now(),git,
     reserve:()=>budget.reserve({drive:60,blob:30,fetch:6},30000),
     preserve:rawWriter.preserve,recordReplica:provenance.record};
    return NovelV5GitPrivate.step(NovelV5GitInventory,NovelV5Store,inventory,work,env,c);
   }finally{held=false;}
  });
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'GIT_PRIVATE_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
