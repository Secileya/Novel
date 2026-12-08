/* Single manual synthetic cloud acceptance entrypoint. Do not install triggers. */
function novelV5RunUnifiedCloudAcceptanceStep(){
 var props=novelV5UnifiedSeparate_(),S=NovelV5Store,writer=ScriptApp.getScriptId(),ck='NOVEL_V5_CLOUD_FIXTURE_CONFIG',sk='NOVEL_V5_CLOUD_FLOW_STATE',fk='NOVEL_V5_CLOUD_FIXTURE_STATE',current=()=>JSON.parse(props.getProperty(ck)||'null'),c=NovelV5CloudFlow.config(current(),NovelV5CloudFixture,writer),seal=S.canonical(c),held=false;
 function setup(){return JSON.parse(props.getProperty(fk)||'null');}
 var forbidden=['NOVEL_V5_FORWARD_CONFIG','NOVEL_V5_FORWARD_ENABLED','NOVEL_V5_FORWARD_RECOVERY_CONFIG','NOVEL_V5_PUBLICATION_FIXTURE_CONFIG','NOVEL_V5_PUBLICATION_FIXTURE_ENABLED','NOVEL_V5_B_SETUP_CONFIG','NOVEL_V5_GIT_PRIVATE_CONFIG','NOVEL_V5_GIT_INVENTORY_CONFIG','NOVEL_V5_UNIFIED_REGISTRY_APPROVAL'];
 var keys=['NOVEL_V5_INVENTORY_CONFIG','NOVEL_V5_PRIVATE_SOURCE_CONFIG','NOVEL_V5_LOCAL_RESOLUTION_CONFIG','NOVEL_V5_PRIVATE_REGISTRATION_CONFIG','NOVEL_V5_PRIVATE_ARCHIVE_CONFIG','NOVEL_V5_PRIVATE_READING_CONFIG','NOVEL_V5_UNIFIED_CONFIG','NOVEL_V5_INVENTORY_ENABLED','NOVEL_V5_PRIVATE_SOURCE_ENABLED'];
 function digest(t){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,t,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 function prepared(){var x=setup();return !!(x&&x.complete===true&&x.tag===digest(S.canonical(['unified-cloud-fixture-v1',writer,c.runId]))&&x.configurationSha256===digest(S.canonical(keys.slice().sort().map(k=>[k,props.getProperty(k)]))));}
 function allowed(){var x=setup();return S.canonical(current())===seal&&!forbidden.some(k=>props.getProperty(k)!==null)&&(!x||!x.complete||prepared());}
 function lock(f){var l=LockService.getScriptLock();if(!l.tryLock(5000))return {status:'CLOUD_FLOW_BUSY'};held=true;try{return f();}finally{held=false;l.releaseLock();}}
 var env={writerId:writer,held:()=>held,allowed,prepared,now:()=>Date.now(),digest,nonce:()=>Utilities.getUuid(),get:()=>JSON.parse(props.getProperty(sk)||'null'),set:v=>props.setProperty(sk,JSON.stringify(v)),cooldown:()=>novelV5UnifiedCooldown_(props)};
 var ticket=lock(()=>NovelV5CloudFlow.claim(S,env,c,NovelV5CloudFixture));if(ticket.status!=='CLOUD_FLOW_CLAIMED'){console.log(JSON.stringify(ticket));return ticket;}
 var t=ticket.ticket,r;
 try{
  if(!allowed())throw Error('CLOUD_FLOW_SCOPE_CHANGED');
  if(t.task==='setup')r=novelV5PrepareUnifiedCloudFixture();
  else if(t.task==='inventory')r=novelV5RunInventoryIsolated();
  else if(t.task==='mutate')r=novelV5UpdateUnifiedCloudFixture();
  else if(t.task==='verify')r=t.phase==='v1'?novelV5VerifyUnifiedCloudV1():novelV5VerifyUnifiedCloudV2();
  else if(t.task==='reading')r=novelV5RunPrivateReadingIsolated();
  else{var a=t.task.split(':'),id=setup().roles[a[1]].id;
   if(a[0]==='raw')r=novelV5RunPrivateSourceIsolated(id);
   else r=novelV5RunPrivateResolutionIsolated('drive',a[0],id);
  }
 }catch(e){r={status:e&&e.v5Deferred?'CLOUD_FLOW_DEFERRED':'CLOUD_FLOW_REVIEW_REQUIRED',retryAt:e&&e.retryAt||null};}
 var result=lock(()=>NovelV5CloudFlow.finish(S,env,ticket,r||{}));console.log(JSON.stringify(result));return result;
}
