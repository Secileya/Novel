/* Disabled workspace orchestration. Existing durable child journals remain
 * authoritative. The small lease/cursor contains no source IDs or payloads.
 * No legacy route refresh, writer, trigger, publication or automatic grant.
 */
function v6WorkspaceCoordinatorNeedsInventory(r){return ["V6_CLAIM_SNAPSHOT_CHANGED","V6_CLAIM_LEDGER_MISSING","V6_CLAIM_FRESHNESS_INPUT","V6_CLAIM_INVENTORY_ADVANCED","V6_CLAIM_CHANGES_DEFERRED","V6_CLAIM_CHANGES_UNVERIFIED","V6_CLAIM_CHANGE_CURSOR","V6_CLAIM_CHANGE_TERMINAL"].includes(r?.reason);}
function v6WorkspaceCoordinatorTransition(s,r){
 const stage=s.stage,status=r?.status,stay={stage,sharedPhase:s.sharedPhase,folderReturn:s.folderReturn||"USER"},go=stage=>({stage,sharedPhase:"DRAIN",folderReturn:"USER"});
 if(typeof status!=="string"||!/^[A-Z][A-Z0-9_]{0,99}$/.test(status))throw Error("WORKSPACE_COORDINATOR_RESULT");
 if(stage==="USER"&&r.metadataCoverage==="USER_SCOPE_LIST_AND_REPLAY_COMPLETE"&&r.phase==="LIVE"&&["INVENTORY_PAGE_COMMITTED","NO_CHANGE","EMPTY_CURSOR_ADVANCED"].includes(status))return go("SHARED");
 if(stage==="SHARED"){
  if(status==="SHARED_ROUND_RECORDED")return {...stay,sharedPhase:"ROSTER"};
  if(status==="SHARED_ROSTER_OBSERVED"&&s.sharedPhase==="ROSTER"){
   const p=r.sharedProgress;
   if(p?.rosterComplete===true&&[p.observed,p.live,p.review].every(x=>Number.isSafeInteger(x)&&x>=0)&&p.live+p.review===p.observed)return go("VISIBLE");
   return {...stay,sharedPhase:"DRAIN"};
  }
  if(status==="SHARED_ROSTER_REFRESH_REQUIRED")return {...stay,sharedPhase:"DRAIN"};
 }
 if(stage==="VISIBLE"&&["VISIBLE_PAGE_RECORDED","VISIBLE_CURSOR_OBSERVED"].includes(status)&&r.visibleProgress?.snapshotObserved===true)return go("PAIR");
 if(stage==="PAIR"){
  if(["WORKSPACE_PAIR_PLAN_CURRENT","WORKSPACE_PAIR_PLAN_SAVED"].includes(status))return go("EXCEPTION");
  if(status==="WORKSPACE_PAIR_INPUT_CHANGED"||status==="HOLD"&&r.reason==="FRESH_INVENTORY_AND_GIT_PIN_REQUIRED"||status==="WORKSPACE_PAIR_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 if(stage==="EXCEPTION"){
  if(["WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE","WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL"].includes(status))return r.directPairMetadataCurrent===true?go("QUEUE"):go("USER");
  if(status==="WORKSPACE_EXCEPTION_PIN_CHANGED")return go("USER");
 }
 if(stage==="QUEUE"){
  if(status==="WORKSPACE_QUEUE_RECONCILED")return {...go("FOLDER"),folderReturn:"QUEUE"};
  if(status==="WORKSPACE_QUEUE_IDLE")return go("IDENTITY");
  if(["WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED","WORKSPACE_QUEUE_CATALOG_STALE","WORKSPACE_QUEUE_SCOPE_CHANGED","WORKSPACE_QUEUE_PAIR_PLAN_REQUIRED"].includes(status))return go("USER");
  if(status==="WORKSPACE_QUEUE_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 if(stage==="IDENTITY"){
  if(status==="WORKSPACE_IDENTITY_IDLE")return go("FOLDER");
  if(["WORKSPACE_IDENTITY_QUEUE_REFRESH_REQUIRED","WORKSPACE_IDENTITY_PIN_CHANGED","WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"].includes(status))return go("USER");
  if(status==="WORKSPACE_QUEUE_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 if(stage==="FOLDER"){
  if(["WORKSPACE_FOLDER_PREVIEW_SAVED","WORKSPACE_FOLDER_PREVIEW_CURRENT"].includes(status))return go(s.folderReturn==="QUEUE"?"QUEUE":"FOLDER_PROBE");
  if(["WORKSPACE_FOLDER_PREVIEW_QUEUE_REFRESH_REQUIRED","WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED","WORKSPACE_FOLDER_PREVIEW_PIN_CHANGED"].includes(status))return go("USER");
 }
 if(stage==="FOLDER_PROBE"){
  if(["WORKSPACE_FOLDER_WRITER_ABSENCE_PREVIEW_SAVED","WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW","WORKSPACE_FOLDER_WRITER_IDLE","WORKSPACE_FOLDER_WRITER_SCOPE_REBASED"].includes(status))return go("DISPATCH_PREVIEW");
  if(["WORKSPACE_FOLDER_WRITER_QUEUE_REFRESH_REQUIRED","WORKSPACE_FOLDER_WRITER_PARENT_CHANGED_REVIEW","WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"].includes(status))return go("USER");
  if(status==="WORKSPACE_QUEUE_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 if(stage==="DISPATCH_PREVIEW"){
  if(["WORKSPACE_DISPATCH_PREVIEW_RECORDED","WORKSPACE_DISPATCH_PREVIEW_IDLE","WORKSPACE_DISPATCH_PREVIEW_SCOPE_REBASED","WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED","WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED","WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"].includes(status))return go("USER");
  if(status==="WORKSPACE_QUEUE_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 return stay;
}
function runV6WorkspaceCoordinator(io){
 const stages=["USER","SHARED","VISIBLE","PAIR","EXCEPTION","QUEUE","IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW"],H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(x),out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,freshWholeScope:false,...extra});
 const pin=io.pin(),now=io.now(),nonce=io.uuid();
 if(!H(pin)||!Number.isSafeInteger(now)||now<0||!id(nonce))throw Error("WORKSPACE_COORDINATOR_ENV");
 const valid=s=>s?.schema===1&&H(s.pin)&&Number.isSafeInteger(s.revision)&&s.revision>=0&&stages.includes(s.stage)&&["DRAIN","ROSTER"].includes(s.sharedPhase)&&(s.folderReturn===undefined||["USER","QUEUE"].includes(s.folderReturn))&&Number.isSafeInteger(s.cycles)&&s.cycles>=0&&Number.isSafeInteger(s.retryAt)&&s.retryAt>=0&&(s.lease===null||id(s.lease?.id)&&Number.isSafeInteger(s.lease.until)&&s.lease.until>=0);
 const selected=io.atomic(()=>{
  if(!io.current(pin))return out("WORKSPACE_COORDINATOR_DISABLED_SETUP_REQUIRED");
  let s=io.read();
  if(s&&!valid(s))return out("WORKSPACE_COORDINATOR_STATE_REVIEW");
  if(s?.lease&&s.lease.until>now)return out("WORKSPACE_COORDINATOR_BUSY");
  if(s&&s.pin===pin&&s.retryAt>now)return out("WORKSPACE_COORDINATOR_COOLDOWN",{retryAt:s.retryAt,stage:s.stage});
  const reset=!s||s.pin!==pin;
  s=reset?{schema:1,pin,revision:s?s.revision+1:0,stage:"USER",sharedPhase:"DRAIN",folderReturn:"USER",cycles:s?.cycles||0,retryAt:0,lease:null}:s;
  const n={...s,revision:s.revision+1,retryAt:0,lease:{id:nonce,until:now+600000}};
  io.write(n);return {claim:n};
 });
 if(!selected.claim)return selected;
 const claim=selected.claim,stage=claim.stage;
 let result,transition,failed=false;
 try{
  // No outer lock during a child: every child owns its own ScriptLock.
  // Even a pre-dispatch revocation goes through lease settlement.
  result=io.current(pin)?io.step(stage):{status:"WORKSPACE_COORDINATOR_CONTROL_CHANGED"};
  transition=v6WorkspaceCoordinatorTransition(claim,result);
 }catch(e){failed=true;result={status:e?.v5Deferred?"WORKSPACE_COORDINATOR_CHILD_DEFERRED":"WORKSPACE_COORDINATOR_CHILD_REVIEW",retryAt:Number(e?.retryAt)||0};transition={stage,sharedPhase:claim.sharedPhase};}
 return io.atomic(()=>{
  const s=io.read();if(!valid(s)||s.revision!==claim.revision||s.lease?.id!==nonce||s.pin!==pin)return out("WORKSPACE_COORDINATOR_LEASE_CHANGED");
  if(!io.current(pin)){io.write({...s,revision:s.revision+1,lease:null});return out("WORKSPACE_COORDINATOR_CONTROL_CHANGED");}
  const t=io.now(),retry=Number(result.retryAt)||0,wait=retry>t?retry:/DEFERRED|BUSY|REVIEW_REQUIRED|COOLDOWN/.test(result.status)?t+60000:0;
  const n={...s,...transition,revision:s.revision+1,cycles:s.cycles+(stage==="DISPATCH_PREVIEW"&&transition.stage==="USER"?1:0),retryAt:wait,lease:null};
  io.write(n);
  return out(failed?"WORKSPACE_COORDINATOR_CHILD_HELD":"WORKSPACE_COORDINATOR_STEP_RECORDED",{stage,nextStage:n.stage,cycles:n.cycles,childStatus:result.status,retryAt:n.retryAt});
 });
}
// Only existing private metadata checkpoints can be changed here. Unlike the
// old INVENTORY runtime lane this path never refreshes auto02 controls.
function novelV6WorkspaceMetadataStep_(stage){
 const p=PropertiesService.getScriptProperties(),C="NOVEL_V6_RUNTIME_CONFIG",I="NOVEL_RULE_INVENTORY_CONFIG",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",raw=p.getProperty(C),ir=p.getProperty(I),gr=p.getProperty(G),writer=ScriptApp.getScriptId();
 const out=status=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false});
 if(!["USER","SHARED","VISIBLE"].includes(stage)||!raw||!ir||!gr||novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length)return out("WORKSPACE_METADATA_SETUP_REQUIRED");
 const retry="NOVEL_V6_WORKSPACE_METADATA_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:150000,fetch:0,drive:200,blob:100});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,cfg=JSON.parse(raw),g=JSON.parse(gr),c=nsRuleInventoryConfig_(),b=c.cfg,t=cfg.bindings?.transfer,z=cfg.bindings?.placement,eq=(a,b)=>S.canonical(a)===S.canonical(b);
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.isolated!==true||cfg.publicWritesEnabled!==false||cfg.scheduleApproved!==false||!t||!z||b.rootId!==t.rootId||!eq(b.v6TransferBinding,t)||!eq(b.v6PlacementBinding,z)||b.ownerApproved!==true||cfg.sharedMetadataApproved!==true||b.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||b.sharedVisibilityApproved!==true)return out("WORKSPACE_METADATA_SETUP_REQUIRED");
  const f=novelV6WorkspaceFixtureDriveIO_(budget,p,gr,raw,g.binding),scope=createV6WorkspaceFixtureFence(f,g.binding,g,cfg),current=()=>f.current()&&f.noTriggers()&&p.getProperty(I)===ir;
  if(!current()||!scope.privateFolder(b.folderId))return out("WORKSPACE_METADATA_PRIVATE_SETUP_REQUIRED");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(k,o)=>novelV5Call_("drive",()=>Drive.Changes.list(k,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  const storage=nsRuleInventoryIO_(c),guard=()=>{budget.check();if(!current())throw Error("WORKSPACE_METADATA_CONTROL_CHANGED");},io={...storage,lock:fn=>storage.lock(()=>{guard();return fn();}),setHead:(k,v)=>{guard();storage.setHead(k,v);}},env={current,epoch:()=>Utilities.getUuid()};
  if(stage==="SHARED")return v6SharedInventoryStep(S,NovelV5Ledger,NovelV5Drive,io,v6SharedProvider(api,c.core,b),env);
  if(stage==="VISIBLE")return v6VisibleInventoryStep(S,NovelV5Ledger,c.core,io,v6VisibleMetadataProvider(api,c.core,b),env);
  return NovelV5InventoryRuntime.step(NovelV5Ledger,S,{tick:c.core.tick},io,c.core.provider(api,b),env.epoch());
 }finally{novelV5ActiveBudget_=null;}
}
function novelV6WorkspaceCoordinatorStep(){
 const p=PropertiesService.getScriptProperties(),key="NOVEL_V6_WORKSPACE_COORDINATOR",keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER","NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST","NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE","NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE"],raw=keys.map(k=>p.getProperty(k)),writer=ScriptApp.getScriptId(),cfg=JSON.parse(raw[0]||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 const pin=digest(JSON.stringify([writer,raw])),current=x=>x===pin&&cfg?.writerId===writer&&cfg.enabled===false&&cfg.isolated===true&&cfg.publicWritesEnabled===false&&cfg.scheduleApproved===false&&raw.slice(0,6).every(Boolean)&&!!raw[8]&&!novelV5ActiveBudget_&&!ScriptApp.getProjectTriggers().length&&keys.every((k,i)=>p.getProperty(k)===raw[i]);
 const atomic=fn=>{const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("WORKSPACE_COORDINATOR_BUSY");try{return fn();}finally{lock.releaseLock();}};
 const read=()=>JSON.parse(p.getProperty(key)||"null"),write=s=>{const v=JSON.stringify(s);p.setProperty(key,v);if(p.getProperty(key)!==v)throw Error("WORKSPACE_COORDINATOR_READBACK");};
 try{return runV6WorkspaceCoordinator({pin:()=>pin,now:()=>Date.now(),uuid:()=>Utilities.getUuid(),current,atomic,read,write,step:stage=>({USER:()=>novelV6WorkspaceMetadataStep_("USER"),SHARED:()=>novelV6WorkspaceMetadataStep_("SHARED"),VISIBLE:()=>novelV6WorkspaceMetadataStep_("VISIBLE"),PAIR:novelV6WorkspacePairDiscoveryStep,EXCEPTION:novelV6WorkspaceExceptionCatalogStep,QUEUE:novelV6WorkspaceDecisionQueueStep,IDENTITY:novelV6WorkspaceIdentityReviewStep,FOLDER:novelV6WorkspaceFolderPreviewStep,FOLDER_PROBE:novelV6WorkspaceFolderWriterPreviewStep,DISPATCH_PREVIEW:novelV6WorkspaceDispatchPreviewStep})[stage]()});}
 catch(e){return {status:e?.message==="WORKSPACE_COORDINATOR_BUSY"?"WORKSPACE_COORDINATOR_BUSY":"WORKSPACE_COORDINATOR_REVIEW",overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,freshWholeScope:false};}
}
function testV6WorkspaceCoordinator(){
 const checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);},clone=x=>JSON.parse(JSON.stringify(x));
 const responses={USER:{status:"INVENTORY_PAGE_COMMITTED",phase:"LIVE",metadataCoverage:"USER_SCOPE_LIST_AND_REPLAY_COMPLETE"},SHARED:{status:"SHARED_ROSTER_OBSERVED",sharedProgress:{rosterComplete:true,observed:2,live:1,review:1}},VISIBLE:{status:"VISIBLE_PAGE_RECORDED",visibleProgress:{snapshotObserved:true}},PAIR:{status:"WORKSPACE_PAIR_PLAN_SAVED"},EXCEPTION:{status:"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE",directPairMetadataCurrent:true},QUEUE:{status:"WORKSPACE_QUEUE_IDLE"},IDENTITY:{status:"WORKSPACE_IDENTITY_IDLE"},FOLDER:{status:"WORKSPACE_FOLDER_PREVIEW_CURRENT"},FOLDER_PROBE:{status:"WORKSPACE_FOLDER_WRITER_IDLE"},DISPATCH_PREVIEW:{status:"WORKSPACE_DISPATCH_PREVIEW_IDLE"}};
 function fixture(){
  const f={state:null,pin:"a".repeat(64),now:100,seq:0,active:true,locked:false,events:[],response:null,hook:null};
  f.io={pin:()=>f.pin,now:()=>f.now,uuid:()=>"run"+(++f.seq),current:p=>f.active&&p===f.pin,atomic:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},read:()=>clone(f.state),write:s=>{if(!f.locked)throw Error("outside lock");f.state=clone(s);},step:stage=>{if(f.locked)throw Error("child lock overlap");f.events.push(stage);if(f.hook)f.hook();return f.response||responses[stage];}};
  f.run=r=>{f.response=r||null;return runV6WorkspaceCoordinator(f.io);};return f;
 }
 let f=fixture();
 ok("incomplete list retains user cursor",f.run({status:"INVENTORY_PAGE_COMMITTED",phase:"LIST",metadataCoverage:"INCOMPLETE"}).nextStage==="USER");
 ok("user terminal replay advances only to shared",f.run().nextStage==="SHARED");
 ok("old roster alone does not skip member dispatch",f.run().nextStage==="SHARED");
 ok("round completion repolls roster",f.run({status:"SHARED_ROUND_RECORDED"}).nextStage==="SHARED"&&f.state.sharedPhase==="ROSTER");
 ok("incomplete membership drains another round",f.run({status:"SHARED_ROSTER_OBSERVED",sharedProgress:{rosterComplete:true,observed:2,live:1,review:0}}).nextStage==="SHARED"&&f.state.sharedPhase==="DRAIN");
 f.run({status:"SHARED_ROUND_RECORDED"});
 ok("review member is explicitly partial, no global acceptance",f.run().nextStage==="VISIBLE");
 ok("partial visible stays",f.run({status:"VISIBLE_PAGE_RECORDED",visibleProgress:{snapshotObserved:false}}).nextStage==="VISIBLE");
 ok("visible observed then pair",f.run().nextStage==="PAIR");
 ok("pair pin before exception",f.run().nextStage==="EXCEPTION");
 ok("exception paging persists stage",f.run({status:"WORKSPACE_EXCEPTION_PAGE_SAVED"}).nextStage==="EXCEPTION");
 ok("partial exception with current direct metadata can proceed without global claim",f.run({status:"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL",directPairMetadataCurrent:true}).nextStage==="QUEUE");
 ok("missing private approval cannot be granted by coordinator",f.run({status:"WORKSPACE_QUEUE_PRIVATE_READ_APPROVAL_REQUIRED"}).nextStage==="QUEUE");
 ok("reconciled queue immediately previews folder backlog before draining files",f.run({status:"WORKSPACE_QUEUE_RECONCILED"}).nextStage==="FOLDER"&&f.state.folderReturn==="QUEUE");
 ok("early preview returns to queue, no starvation",f.run().nextStage==="QUEUE"&&f.run({status:"WORKSPACE_QUEUE_OBSERVED"}).nextStage==="QUEUE");
 const identity=f.run();ok("idle queue advances to bounded private identity review",identity.nextStage==="IDENTITY"&&identity.cycles===0);
 ok("identity batch stays until drained",f.run({status:"WORKSPACE_IDENTITY_REVIEW_RECORDED",processed:1}).nextStage==="IDENTITY");
 const folder=f.run();ok("idle identity review advances to private folder backlog preview",folder.nextStage==="FOLDER"&&folder.cycles===0);
 const probe=f.run();ok("folder preview advances to bounded live absence probe",probe.nextStage==="FOLDER_PROBE"&&probe.cycles===0);
 const dispatch=f.run();ok("folder probe advances to bounded private dispatch plan",dispatch.nextStage==="DISPATCH_PREVIEW"&&dispatch.cycles===0);
 const end=f.run();ok("dispatch preview cycles to incremental census, no publication",end.nextStage==="USER"&&end.cycles===1&&end.sourceWrites===0&&end.productionWritesAuthorized===false&&!end.freshWholeScope);
 f=fixture();f.active=false;ok("disabled control no lease or provider",f.run().status==="WORKSPACE_COORDINATOR_DISABLED_SETUP_REQUIRED"&&!f.state&&!f.events.length);
 f=fixture();f.hook=()=>{f.hook=null;ok("overlapping invocation held by durable lease",f.run().status==="WORKSPACE_COORDINATOR_BUSY");};f.run();
 f=fixture();f.run();f.state.lease={id:"crashed",until:200};ok("unexpired crash cannot dispatch",f.run().status==="WORKSPACE_COORDINATOR_BUSY");f.now=201;ok("expired lease replays same child stage",f.run().stage==="SHARED");
 f=fixture();f.hook=()=>{f.active=false;};ok("revoked control cannot advance stage",f.run().status==="WORKSPACE_COORDINATOR_CONTROL_CHANGED"&&f.state.stage==="USER"&&!f.state.lease);
 f=fixture();f.run();f.pin="b".repeat(64);ok("changed controls restart at user without clearing child stores",f.run().stage==="USER"&&f.state.pin===f.pin);
 f=fixture();f.hook=()=>{f.state.revision++;f.state.lease={id:"replacement",until:1000};};ok("stale lease cannot settle replacement",f.run().status==="WORKSPACE_COORDINATOR_LEASE_CHANGED"&&f.state.lease.id==="replacement");
 f=fixture();f.hook=()=>{throw Object.assign(Error("private"),{v5Deferred:true,retryAt:1000});};ok("deferred child no advance and durable cooldown",f.run().retryAt===1000&&f.state.stage==="USER"&&f.run().status==="WORKSPACE_COORDINATOR_COOLDOWN");
 f=fixture();f.run();f.state.stage="EXCEPTION";ok("stale pair snapshot returns to user",f.run({status:"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE",directPairMetadataCurrent:false}).nextStage==="USER");
 f=fixture();f.run();f.state.stage="QUEUE";ok("changed main or inventory returns to census",f.run({status:"WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"}).nextStage==="USER");
 f=fixture();f.run();f.state.stage="PAIR";ok("actual claim freshness error re-enters metadata",f.run({status:"WORKSPACE_PAIR_REVIEW_REQUIRED",reason:"V6_CLAIM_INVENTORY_ADVANCED"}).nextStage==="USER");
 f=fixture();f.run();f.state.stage="QUEUE";ok("claim permission error does not endlessly restart inventory",f.run({status:"WORKSPACE_QUEUE_REVIEW_REQUIRED",reason:"V6_CLAIM_PRIVATE_INVENTORY"}).nextStage==="QUEUE");
 f=fixture();const write=f.io.write;f.io.write=s=>{write(s);if(s.lease)f.active=false;};ok("revocation before dispatch releases lease without provider",f.run().status==="WORKSPACE_COORDINATOR_CONTROL_CHANGED"&&!f.state.lease&&!f.events.length);
 f=fixture();f.run();f.state.stage="IDENTITY";ok("identity stale pin returns to census",f.run({status:"WORKSPACE_IDENTITY_PIN_CHANGED"}).nextStage==="USER");
 f=fixture();f.run();f.state.stage="PAIR";ok("unknown hold not treated as progress",f.run({status:"HOLD",reason:"WORKSPACE_ROOT_UNPROVEN"}).nextStage==="PAIR");
 return checks;
}
