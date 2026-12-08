/* Selected synthetic B publication runner. It consumes a real B private
 * receipt but never marks the real inventory as published. Separate control
 * and queue namespaces are used for this one fixture/version. No trigger.
 */
var NovelV5PublicationRuntime=(function(){
'use strict';
var cp=x=>JSON.parse(JSON.stringify(x));
function mapped(S,io,physical,logical){
 var s=S.build(Object.assign({},io,{lock:f=>f()}),physical);
 function view(o){return o&&Object.assign({},o,{state:Object.assign({},o.state,{scope:logical})});}
 function adapt(f){return old=>Object.assign({},f(old&&Object.assign({},old,{scope:logical})),{scope:physical});}
 return {load:()=>view(s.load()),loadHeader:()=>view(s.loadHeader()),loadKeys:k=>view(s.loadKeys(k)),shardCount:s.shardCount,
  scan:f=>s.scan((st,read)=>f(st&&Object.assign({},st,{scope:logical}),read?i=>Object.assign({},read(i),{scope:logical}):null)),
  transaction:(rev,f)=>view(s.transaction(rev,adapt(f))),transactionKeys:(rev,k,f)=>view(s.transactionKeys(rev,k,adapt(f)))};
}
function step(V,A,C,E,P,M,B,S,W,G,io,inventory,env,cfg){
 if(!env.held())throw Error('publication fixture lock required');
 G.config(cfg,env.writerId,'Secileya/Novel');
 if(typeof cfg.sourceVersion!=='string'||!cfg.sourceVersion||cfg.sourceVersion.length>100)throw Error('exact fixture version required');
 var configuration=S.canonical(cfg);
 function liveConfig(){return S.canonical(env.currentFixtureConfig())===configuration;}
 function safe(status){return {status,scope:'SYNTHETIC_FIXTURE_ONLY',overall:'PARTIAL'};}
 if(!liveConfig())return safe('FIXTURE_CONFIG_CHANGED');
 var readCfg;try{readCfg=P.config(env.currentConfig(),env.writerId);}catch(e){if(e&&e.v5Deferred)throw e;return safe('PRIVATE_READ_CONFIG_REQUIRED');}
 if(readCfg.folderId!==cfg.folderId||readCfg.controlIds.includes(cfg.sourceFolderId)||readCfg.controlIds.includes(cfg.sourceId))return safe('FIXTURE_SCOPE_MISMATCH');
 var h=inventory.loadHeader();
 if(!h||h.state.phase!=='LIVE'||h.state.complete!==true)return safe('B_INVENTORY_PENDING');
 var row=inventory.scan((st,read)=>{if(!st||st.revision!==h.state.revision)return null;for(var i=0;i<inventory.shardCount;i++){var r=read(i).rows[cfg.sourceId];if(r)return r;}return null;});
 if(!row||row.epoch!==h.state.epoch||row.version!==cfg.sourceVersion||row.name!==G.name||row.mime!=='text/plain'||row.parents.length!==1||row.parents[0]!==cfg.sourceFolderId||!row.work||row.work.status!=='PRIVATE_PENDING'||row.work.identity!==W.identity(h.state,row))return safe('FIXTURE_PRIVATE_RECEIPT_PENDING');
 var proof=row.privateReceipts&&row.privateReceipts[row.work.privateKey],body=G.payload(),sha=env.digestBytes(body);
 if(!proof||proof.key!==row.work.privateKey||proof.objectId!==row.work.privateReceipt||proof.sourceId!==row.id||proof.version!==row.version||proof.sha256!==sha||proof.mime!=='text/plain'||proof.representation!=='raw'||proof.bytes!==body.length||proof.readbackVerified!==true)return safe('FIXTURE_PRIVATE_PROOF_MISMATCH');
 var identity=io.digest(S.canonical([row.id,row.version,proof.key,proof.objectId,sha,cfg.sourceFolderId,cfg.branch]));
 var queue=mapped(S,io,'publication_fixture_queue','user'),control=mapped(S,io,'publication_fixture_control','control');
 var q=queue.loadHeader();
 if(!q){
  if(!liveConfig())return safe('FIXTURE_CONFIG_CHANGED');
  var copy=cp(row);copy.privateReceipts={[proof.key]:cp(proof)};delete copy.workReceipts;delete copy.work.publicationRevision;delete copy.work.publicationRecheckAt;delete copy.work.lane;
  queue.transaction(null,()=>({schema:1,scope:'user',revision:0,phase:'LIVE',complete:true,epoch:row.epoch,fixtureOnly:true,fixtureIdentity:identity,rows:{[row.id]:copy},receipts:{}}));
  return safe('FIXTURE_QUEUE_PREPARED');
 }
 if(q.state.fixtureOnly!==true||q.state.fixtureIdentity!==identity)return safe('FIXTURE_IDENTITY_CHANGED');
 var registry={schema:1,revision:1,nextId:2,projects:[{id:'p00001',title:'V5_合成驗收',path:G.root,aliases:[],worldlines:[],kind:'creative_project'}]};
 var ch=control.loadHeader();
 if(!ch){if(!liveConfig())return safe('FIXTURE_CONFIG_CHANGED');C.bootstrap(V,control,registry);return safe('FIXTURE_CONTROL_PREPARED');}
 if(S.canonical(ch.state.registry)!==S.canonical(registry))return safe('FIXTURE_CONTROL_MISMATCH');
 if(ch.state.revision===0&&ch.state.policy.revision===1&&ch.state.policy.rules.length===0){
  if(!liveConfig())return safe('FIXTURE_CONFIG_CHANGED');
  C.replacePolicy(control,0,[{id:'synthetic-fixture-only',effect:'allow',ownerApproved:true,provider:'drive',scope:'user',sourceId:cfg.sourceId,targets:['project:p00001'],mimes:['text/plain'],maxBytes:body.length}],{ownerAuthorized:true,receipt:'synthetic-fixture-config-revision-'+cfg.revision});
  return safe('FIXTURE_POLICY_PREPARED');
 }
 // Never regrant a revoked policy on retry. Readback evidence is restricted to
 // the built-in payload and current configuration, not arbitrary user data.
 var git=env.git(cfg),audit=env.audit,now=env.now,nonce=env.nonce(),heldJob=null,attestation=null,attestationKey=null;
 var revision=[readCfg.revision,ch.state.registry.revision,ch.state.policy.revision,cfg.revision,'fixture-screen-v1'].join(':');
 function exact(bytes){return bytes&&bytes.length===body.length&&body.every((v,i)=>v===((bytes[i]+256)%256));}
 function screen(source,rep,bytes,st){
  if(!liveConfig()||source.id!==cfg.sourceId||source.version!==cfg.sourceVersion||source.name!==G.name||rep.sha256!==sha||rep.mime!=='text/plain'||rep.label!=='raw'||!exact(bytes))return null;
  var k=JSON.stringify([source.version,rep.sha256,st.registry.revision,st.policy.revision,cfg.revision]);
  if(attestationKey!==k){
   attestation=audit.getEvidence(source,rep,st,cfg.revision);
   if(!attestation){
    audit.putEvidence(source,rep,st,cfg.revision,{screen:{passed:true,scope:'creative',privateData:false,credentials:false,thirdPartyOriginal:false,derived:false},project:{folderBindings:[{folderId:cfg.sourceFolderId,projectId:'p00001'}],kind:'chapter'}},{ownerAuthorized:true,receipt:'builtin-synthetic-fixture-revision-'+cfg.revision});
    attestation=audit.getEvidence(source,rep,st,cfg.revision);
   }
   attestationKey=k;
  }
  return attestation&&attestation.screen;
 }
 var workerEnv={writerId:env.writerId,now,currentConfig:env.currentConfig,rootId:env.rootId,meta:env.meta,
  leaseValid:j=>env.held()&&heldJob===j&&j.leaseNonce===nonce&&j.metadata.work.nonce===nonce&&j.metadata.work.expires>now(),
  digestText:env.digestText,digestBytes:env.digestBytes,readPrivate:env.readPrivate,controlStore:control,decodeText:env.decodeText,
  screen,projectEvidence:()=>attestation&&attestation.project,
  getJournal:audit.getJournal,putJournal:audit.putJournal,destination:git.read,destinationHead:git.head,
  createOnly:git.createOnly,readDestination:git.read,recordDifference:r=>audit.event('difference',r),refreshIndex:r=>audit.event('index',r)};
 var r=W.next(queue,'fixture_publication',nonce,now,240000,j=>{heldJob=j;try{return B.process(V,A,C,E,P,M,workerEnv,j);}finally{heldJob=null;}},null,{lane:'publication',policyRevision:revision});
 // This private audit index is not the public project index.
 if(r.status==='REPRESENTATION_VERIFIED')return safe('FIXTURE_REPRESENTATION_VERIFIED');
 if(r.status==='IDLE'||r.status==='IDLE_CACHED'){
  var actual=queue.loadKeys([row.id]).state.rows[row.id];
  return safe(actual.work.status==='REPRESENTATION_VERIFIED'?'FIXTURE_ALREADY_VERIFIED':'FIXTURE_HELD');
 }
 return safe(r.status);
}
return {step};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5PublicationRuntime;

/* Actual B fixture entrypoint. Requires a verified installed candidate, real
 * inventory and private worker result. Never modifies A, V3 or main. */
function novelV5RunPublicationFixtureIsolated(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 if(props.getProperty('NOVEL_V5_PUBLICATION_FIXTURE_ENABLED')!=='true')throw Error('publication fixture disabled');
 var getFixture=()=>props.getProperty('NOVEL_V5_PUBLICATION_FIXTURE_ENABLED')==='true'?JSON.parse(props.getProperty('NOVEL_V5_PUBLICATION_FIXTURE_CONFIG')||'null'):null;
 var cfg=NovelV5PublicationGit.config(getFixture(),writer,NS.repo);
 var getRead=()=>props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')==='true'?JSON.parse(props.getProperty('NOVEL_V5_PRIVATE_SOURCE_CONFIG')||'null'):null;
 var ic=NovelV5InventoryRuntime.config(JSON.parse(props.getProperty('NOVEL_V5_INVENTORY_CONFIG')||'null'),writer);
 if(cfg.folderId!==ic.folderId)throw Error('fixture inventory folder mismatch');
 if(novelV5ActiveBudget_)throw Error('nested publication budget');
 var k='NOVEL_V5_PUBLICATION_FIXTURE_RETRY_AT';
 var budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:40,drive:200,blob:100});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();
  var io=novelV5PrivateIO_(cfg.folderId,writer),held=false;
  var r=NovelV5InventoryRuntime.withStore(NovelV5Store,io,inventory=>{
   held=true;
   try{
    var isHeld=()=>held,services=novelV5PublicationServices_(cfg.folderId,writer,isHeld,io),root=null;
    var env={writerId:writer,held:isHeld,currentFixtureConfig:getFixture,currentConfig:getRead,now:()=>Date.now(),nonce:()=>Utilities.getUuid(),meta:services.meta,rootId:()=>{if(!root)root=services.meta('root').id;return root;},
     readPrivate:services.readPrivate,digestBytes:services.digestBytes,digestText:services.digestText,audit:services.audit,decodeText:b=>Utilities.newBlob(b).getDataAsString('UTF-8'),
     git:c=>{nsIdentity_();return novelV5PublicationGit_(c,isHeld);}};
    return NovelV5PublicationRuntime.step(NovelV5,NovelV5Authority,NovelV5Control,NovelV5Executor,NovelV5Source,NovelV5Semantic,NovelV5Publication,NovelV5Store,NovelV5Work,NovelV5PublicationGit,io,inventory,env,cfg);
   }finally{held=false;}
  });
  var safe=Object.assign({},r,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred){var safe={status:'PUBLICATION_FIXTURE_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};console.log(JSON.stringify(safe));return safe;}throw e;}
 finally{novelV5ActiveBudget_=null;}
}
