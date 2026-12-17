/* Disabled workspace orchestration. Existing durable child journals remain
 * authoritative. The small lease/cursor contains no source IDs or payloads.
 * No legacy route refresh, writer, trigger, publication or automatic grant.
 */
function v6WorkspaceCoordinatorNeedsInventory(r){return ["V6_CLAIM_SNAPSHOT_CHANGED","V6_CLAIM_LEDGER_MISSING","V6_CLAIM_FRESHNESS_INPUT","V6_CLAIM_INVENTORY_ADVANCED","V6_CLAIM_CHANGES_DEFERRED","V6_CLAIM_CHANGES_UNVERIFIED","V6_CLAIM_CHANGE_CURSOR","V6_CLAIM_CHANGE_TERMINAL"].includes(r?.reason);}
// A missing/stale pair can be returned by the common queue provider BEFORE
// any stage-specific child runs. Recover it identically at every queue-backed
// stage, but never turn permission, root, or policy review into a retry loop.
function v6WorkspaceQueueNeedsPairRefresh(r){
 return ["WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED","WORKSPACE_QUEUE_PAIR_PLAN_REQUIRED","WORKSPACE_QUEUE_CATALOG_STALE","WORKSPACE_QUEUE_SCOPE_CHANGED"].includes(r?.status)||r?.status==="WORKSPACE_QUEUE_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r);
}
function v6WorkspaceAdmissionRecoveryStage(r){
 if(v6WorkspaceQueueNeedsPairRefresh(r))return "USER";
 if(r?.status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED")return "QUEUE";
 return null;
}
function v6WorkspaceCoordinatorTransition(s,r,independentMaintenance=false){
 const stage=s.stage,status=r?.status,stay={stage,sharedPhase:s.sharedPhase,folderReturn:s.folderReturn||"USER"},go=stage=>({stage,sharedPhase:"DRAIN",folderReturn:"USER"});
 if(typeof status!=="string"||!/^[A-Z][A-Z0-9_]{0,99}$/.test(status))throw Error("WORKSPACE_COORDINATOR_RESULT");
 if(stage==="USER"&&r.metadataCoverage==="USER_SCOPE_LIST_AND_REPLAY_COMPLETE"&&r.phase==="LIVE"&&["INVENTORY_PAGE_COMMITTED","NO_CHANGE","EMPTY_CURSOR_ADVANCED"].includes(status))return go(independentMaintenance?"PAIR":"SHARED");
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
  if(["WORKSPACE_PAIR_PLAN_CURRENT","WORKSPACE_PAIR_PLAN_SAVED"].includes(status))return go(independentMaintenance?"QUEUE":"EXCEPTION");
  if(status==="WORKSPACE_PAIR_INPUT_CHANGED"||status==="HOLD"&&r.reason==="FRESH_INVENTORY_AND_GIT_PIN_REQUIRED"||status==="WORKSPACE_PAIR_REVIEW_REQUIRED"&&v6WorkspaceCoordinatorNeedsInventory(r))return go("USER");
 }
 if(stage==="EXCEPTION"){
  if(["WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE","WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL"].includes(status))return r.directPairMetadataCurrent===true?go("QUEUE"):go("USER");
  if(status==="WORKSPACE_EXCEPTION_PIN_CHANGED")return go("USER");
 }
 if(["QUEUE","IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW"].includes(stage)&&v6WorkspaceQueueNeedsPairRefresh(r))return go("USER");
 if(stage==="QUEUE"){
  if(status==="WORKSPACE_QUEUE_RECONCILED")return {...go("FOLDER"),folderReturn:"QUEUE"};
  if(status==="WORKSPACE_QUEUE_IDLE")return go("IDENTITY");
 }
 if(stage==="IDENTITY"){
  if(status==="WORKSPACE_IDENTITY_IDLE")return go("FOLDER");
  if(["WORKSPACE_IDENTITY_QUEUE_REFRESH_REQUIRED","WORKSPACE_IDENTITY_PIN_CHANGED"].includes(status))return go("USER");
 }
 if(stage==="FOLDER"){
  if(["WORKSPACE_FOLDER_PREVIEW_SAVED","WORKSPACE_FOLDER_PREVIEW_CURRENT"].includes(status)){
   // After reconciliation let ready parent folders make progress without
   // waiting for all unrelated queued file observations or hourly slot.
   if(independentMaintenance&&s.folderReturn==="QUEUE"&&Number.isSafeInteger(r.summary?.READY_PARENT_RECHECK)&&r.summary.READY_PARENT_RECHECK>0)return {...go("FOLDER_PROBE"),folderReturn:"QUEUE"};
   return go(s.folderReturn==="QUEUE"?"QUEUE":"FOLDER_PROBE");
  }
  if(["WORKSPACE_FOLDER_PREVIEW_QUEUE_REFRESH_REQUIRED","WORKSPACE_FOLDER_PREVIEW_PIN_CHANGED"].includes(status))return go("USER");
 }
 if(stage==="FOLDER_PROBE"){
  const resume=s.folderReturn==="QUEUE"?"QUEUE":"DISPATCH_PREVIEW";
  if(status==="WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED"||status==="WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED"&&r.refreshRequired===true)return go("USER");
  if(status==="WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED"&&r.refreshRequired===false)return go(resume);
  if(["WORKSPACE_FOLDER_WRITER_ABSENCE_PREVIEW_SAVED","WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW","WORKSPACE_FOLDER_WRITER_IDLE","WORKSPACE_FOLDER_WRITER_SCOPE_REBASED"].includes(status))return go(resume);
  // A held folder or pending intent is not permission to mutate it; keep
  // its journal, but allow unrelated file work in the production cycle.
  if(independentMaintenance&&["WORKSPACE_FOLDER_WRITER_AUTHORITY_REQUIRED","WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED","WORKSPACE_FOLDER_WRITER_INTENT_STALE_REVIEW","WORKSPACE_FOLDER_WRITER_PREVIOUS_INTENT_REVIEW"].includes(status))return go(resume);
  if(["WORKSPACE_FOLDER_WRITER_QUEUE_REFRESH_REQUIRED","WORKSPACE_FOLDER_WRITER_PARENT_CHANGED_REVIEW"].includes(status))return go("USER");
 }
 if(stage==="DISPATCH_PREVIEW"){
  if(independentMaintenance&&status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED"&&r.requeued===true)return go("QUEUE");
  if(["WORKSPACE_DISPATCH_PREVIEW_RECORDED","WORKSPACE_DISPATCH_PREVIEW_IDLE","WORKSPACE_DISPATCH_PREVIEW_SCOPE_REBASED","WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED","WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED"].includes(status))return go("USER");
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
  // Production separates direct pair/queue from global metadata diagnostics.
  // Existing child journals remain untouched when a prior cursor is parked
  // in a stage now serviced by the independent maintenance wheel.
  if(io.independentMaintenance===true&&["SHARED","VISIBLE","EXCEPTION"].includes(s.stage))s={...s,stage:"PAIR",sharedPhase:"DRAIN",folderReturn:"USER"};
  // Only a live admission response can request recovery. Preserve USER/PAIR
  // progress, existing cooldown and lease, and all immutable child journals.
  // A current pair with a stale queue can resume directly at QUEUE.
  if(io.independentMaintenance===true){
   const recover=io.admissionRecoveryStage;
   if((recover==="USER"&&!["USER","PAIR"].includes(s.stage))||(recover==="QUEUE"&&["IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW"].includes(s.stage)))s={...s,stage:recover,sharedPhase:"DRAIN",folderReturn:"USER"};
  }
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
  transition=v6WorkspaceCoordinatorTransition(claim,result,io.independentMaintenance===true);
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
function novelV6WorkspaceMetadataStep_(stage,runtime=null){
 const p=PropertiesService.getScriptProperties(),C="NOVEL_V6_RUNTIME_CONFIG",I="NOVEL_RULE_INVENTORY_CONFIG",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",raw=p.getProperty(C),ir=p.getProperty(I),gr=p.getProperty(G),writer=ScriptApp.getScriptId();
 const out=status=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false});
 if(!["USER","SHARED","VISIBLE"].includes(stage)||!raw||!ir||!novelV6WorkspaceContextEntry_(runtime,gr))return out("WORKSPACE_METADATA_SETUP_REQUIRED");
 const retry="NOVEL_V6_WORKSPACE_METADATA_RETRY",budget=runtime?.budget||NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:150000,fetch:0,drive:200,blob:100});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,cfg=JSON.parse(raw),g=JSON.parse(gr),c=nsRuleInventoryConfig_(),b=c.cfg,t=cfg.bindings?.transfer,z=cfg.bindings?.placement,eq=(a,b)=>S.canonical(a)===S.canonical(b);
  if(!v6WorkspaceContextMode(cfg,writer,runtime)||runtime===null&&cfg.scheduleApproved!==false||!t||!z||b.rootId!==t.rootId||!eq(b.v6TransferBinding,t)||!eq(b.v6PlacementBinding,z)||b.ownerApproved!==true||cfg.sharedMetadataApproved!==true||b.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||b.sharedVisibilityApproved!==true)return out("WORKSPACE_METADATA_SETUP_REQUIRED");
  const {f,scope}=novelV6WorkspaceContextFence_(budget,p,gr,raw,cfg,runtime),current=()=>f.current()&&p.getProperty(I)===ir;
  if(!current()||!scope.privateFolder(b.folderId))return out("WORKSPACE_METADATA_PRIVATE_SETUP_REQUIRED");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(k,o)=>novelV5Call_("drive",()=>Drive.Changes.list(k,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  const storage=nsRuleInventoryIO_(c),guard=()=>{budget.check();if(!current())throw Error("WORKSPACE_METADATA_CONTROL_CHANGED");},io={...storage,lock:fn=>storage.lock(()=>{guard();return fn();}),setHead:(k,v)=>{guard();storage.setHead(k,v);}},env={current,epoch:()=>Utilities.getUuid()};
  if(stage==="SHARED")return v6SharedInventoryStep(S,NovelV5Ledger,NovelV5Drive,io,v6SharedProvider(api,c.core,b),env);
  if(stage==="VISIBLE")return v6VisibleInventoryStep(S,NovelV5Ledger,c.core,io,v6VisibleMetadataProvider(api,c.core,b),env);
  return NovelV5InventoryRuntime.step(NovelV5Ledger,S,{tick:c.core.tick},io,c.core.provider(api,b),env.epoch());
 }finally{novelV5ActiveBudget_=null;}
}
function novelV6WorkspaceCoordinatorStep(){
 const p=PropertiesService.getScriptProperties(),key="NOVEL_V6_WORKSPACE_COORDINATOR",keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER","NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST","NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE","NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE"],raw=v6WorkspaceControlValues(p,keys),writer=ScriptApp.getScriptId(),cfg=JSON.parse(raw[0]||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 const pin=digest(JSON.stringify([writer,raw])),current=x=>x===pin&&cfg?.writerId===writer&&cfg.enabled===false&&cfg.isolated===true&&cfg.publicWritesEnabled===false&&cfg.scheduleApproved===false&&raw.slice(0,6).every(Boolean)&&!!raw[8]&&!novelV5ActiveBudget_&&!ScriptApp.getProjectTriggers().length&&v6WorkspaceControlsCurrent(p,keys,raw);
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
 f=fixture();f.io.independentMaintenance=true;
 ok("unified direct census advances to pair independently of shared and visible backlog",f.run().nextStage==="PAIR"&&f.run().nextStage==="QUEUE");
 ok("unified queue can progress without a completed exception generation",f.run({status:"WORKSPACE_QUEUE_OBSERVED"}).nextStage==="QUEUE"&&f.events.join(",")==="USER,PAIR,QUEUE");
 for(const stage of ["SHARED","VISIBLE","EXCEPTION"]){f=fixture();f.run();f.state.stage=stage;f.io.independentMaintenance=true;ok("existing unified "+stage+" cursor resumes at direct pair",f.run().stage==="PAIR"&&f.state.stage==="QUEUE");}
 // The same queue provider can return a stale or missing catalog before
 // IDENTITY/FOLDER/DISPATCH child execution. Every dependent stage recovers.
 for(const stage of ["QUEUE","IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW"]){
  for(const r of [{status:"WORKSPACE_QUEUE_PAIR_PLAN_REQUIRED"},{status:"WORKSPACE_QUEUE_CATALOG_STALE"},{status:"WORKSPACE_QUEUE_SCOPE_CHANGED"},{status:"WORKSPACE_QUEUE_REVIEW_REQUIRED",reason:"V6_CLAIM_INVENTORY_ADVANCED"}]){
   f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage=stage;
   ok(stage+" recovers "+(r.reason||r.status),f.run(r).nextStage==="USER");
  }
  f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage=stage;
  ok(stage+" still holds runtime scope mismatch",f.run({status:"WORKSPACE_QUEUE_RUNTIME_SCOPE_CHANGED"}).nextStage===stage);
 }
 // Exercise the actual admission entry helper + bounded batch + durable
 // coordinator together (not three unrelated simulated return values).
 function admission(f,first){
  let hint=null;
  return runV6UnifiedAdmissionTurn({current:()=>f.active,preview:()=>first,recover:stage=>{hint=stage;
   return runV6UnifiedMetadataBatch({current:()=>f.active,reserve:()=>true,step:()=>{f.io.admissionRecoveryStage=hint;hint=null;return f.run();}});
  }});
 }
 f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage="FOLDER";f.events=[];
 let recovered=admission(f,{status:"WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"});
 ok("stale admission resumes durable USER then PAIR instead of old folder",recovered.admissionRecoveryStage==="USER"&&recovered.metadataBatch.steps===4&&f.events.join(",")==="USER,PAIR,QUEUE,IDENTITY"&&f.state.stage==="FOLDER");
 f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage="DISPATCH_PREVIEW";f.events=[];
 recovered=admission(f,{status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED"});
 ok("current pair with stale queue resumes at QUEUE without redundant USER or PAIR",recovered.admissionRecoveryStage==="QUEUE"&&f.events.join(",")==="QUEUE,IDENTITY,FOLDER,FOLDER_PROBE"&&f.state.stage==="DISPATCH_PREVIEW");
 f=fixture();f.io.independentMaintenance=true;f.run();f.events=[];
 recovered=admission(f,{status:"WORKSPACE_QUEUE_PAIR_PLAN_REQUIRED"});
 ok("ongoing pair progress not repeatedly reset by admission",recovered.metadataBatch.steps===4&&f.events[0]==="PAIR");
 f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage="FOLDER";f.state.retryAt=1000;f.events=[];
 ok("admission recovery honors existing durable cooldown",admission(f,{status:"WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"}).status==="WORKSPACE_COORDINATOR_COOLDOWN"&&f.events.length===0&&f.state.stage==="FOLDER");
 f.state.retryAt=0;f.state.lease={id:"inflight",until:1000};
 ok("admission recovery never steals an active lease",admission(f,{status:"WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"}).status==="WORKSPACE_COORDINATOR_BUSY"&&f.events.length===0&&f.state.lease.id==="inflight");
 const noRecovery={status:"WORKSPACE_QUEUE_RUNTIME_SCOPE_CHANGED"};
 ok("scope review does not activate repair",admission(f,noRecovery)===noRecovery&&f.events.length===0);
 const fast={status:"WORKSPACE_DISPATCH_PREVIEW_RECORDED",authorAdmission:{status:"WORKSPACE_AUTHOR_ADMITTED"}};
 ok("ordinary direct admission keeps its original result and avoids census",admission(f,fast)===fast&&f.events.length===0);
 let called=0;
 ok("revocation after stale preview blocks recovery",runV6UnifiedAdmissionTurn({current:()=>++called===1,preview:()=>({status:"WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED"}),recover:()=>{throw Error("unexpected");}}).status==="UNIFIED_ADMISSION_CONTROL_CHANGED");
 f=fixture();f.io.independentMaintenance=true;f.run();f.run();
 ok("new folder backlog discovered at reconciliation",f.run({status:"WORKSPACE_QUEUE_RECONCILED"}).nextStage==="FOLDER");
 ok("ready parent goes to the actual provider immediately",f.run({status:"WORKSPACE_FOLDER_PREVIEW_SAVED",summary:{READY_PARENT_RECHECK:1}}).nextStage==="FOLDER_PROBE"&&f.state.folderReturn==="QUEUE");
 let proceeds=0;
 const batch=runV6UnifiedMetadataBatch({current:()=>f.active,reserve:()=>true,step:()=>f.run(++proceeds===1?{status:"WORKSPACE_FOLDER_WRITER_RESERVED"}:{status:"WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED",refreshRequired:true})});
 ok("reservation and provider readback in one bounded turn then fresh USER",batch.metadataBatch.steps===2&&f.state.stage==="USER"&&proceeds===2);
 f=fixture();f.io.independentMaintenance=true;f.run();f.state.stage="FOLDER_PROBE";f.state.folderReturn="QUEUE";
 ok("already witnessed receipt returns to queue without artificial census",f.run({status:"WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED",refreshRequired:false}).nextStage==="QUEUE");
 f.state.stage="FOLDER_PROBE";f.state.folderReturn="QUEUE";
 ok("existing pending authority hold leaves journal for review and unrelated queue proceeds",f.run({status:"WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"}).nextStage==="QUEUE");
 f.state.stage="FOLDER_PROBE";f.state.retryAt=0;
 ok("unwitnessed created folder requests actual inventory refresh",f.run({status:"WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED"}).nextStage==="USER");
 return checks;
}

/* The paused synthetic fixture and the unified author runtime have different
 * authority. Production metadata never uses synthetic IDs or validation ref.
 * Only the internal release-verified runtime supplies this context. */
function v6WorkspaceContextMode(cfg,writer,runtime){
 if(!cfg||cfg.writerId!==writer||cfg.isolated!==true||cfg.publicWritesEnabled!==false)return false;
 if(runtime===null)return cfg.enabled===false&&cfg.workspaceUnifiedMode===undefined;
 if(runtime?.mode==="UNIFIED_WORKSPACE_PREACTIVATION_READ_V1")return cfg.enabled===false&&cfg.scheduleApproved===false&&(cfg.workspaceUnifiedMode===undefined||cfg.workspaceUnifiedMode==="UNIFIED_WORKSPACE_V1")&&cfg.bindings?.git?.enabled===false&&cfg.bindings.git.ownerApproved===false&&cfg.privateDiscovery02===undefined&&cfg.scopedPublication58!==true&&runtime.writerId===writer&&runtime.current()===true;
 return cfg.workspaceUnifiedMode==="UNIFIED_WORKSPACE_V1"&&cfg.enabled===true&&cfg.scheduleApproved===true&&cfg.bindings?.git?.enabled===false&&cfg.bindings.git.ownerApproved===false&&cfg.privateDiscovery02===undefined&&cfg.scopedPublication58!==true&&runtime.mode==="UNIFIED_WORKSPACE_V1"&&runtime.writerId===writer&&runtime.current()===true;
}
function novelV6WorkspaceContextEntry_(runtime,fixtureRaw){
 if(novelV5ActiveBudget_)return false;
 return runtime===null?!!fixtureRaw&&ScriptApp.getProjectTriggers().length===0:runtime.current()===true;
}
function createV6WorkspaceRuntimeMetadataFence(S,io,cfg,runtime){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),F="application/vnd.google-apps.folder",r=runtime.workspaceRoot,b=cfg.bindings?.transfer,z=cfg.bindings?.placement,live=()=>v6WorkspaceContextMode(cfg,runtime.writerId,runtime)&&io.current()===true;
 if(!live()||!r||![r.myDriveId,r.workspaceId,r.writeRootId].every(id)||new Set([r.myDriveId,r.workspaceId,r.writeRootId]).size!==3||r.myDriveId!==b?.rootId||r.myDriveId!==z?.rootId||[r.workspaceId,r.writeRootId].includes(z.mirrorId)||!Array.isArray(runtime.privateFolderIds)||!v6WorkspaceQueueReadGrant(S,io.digestText,runtime.writerId,{binding:runtime.binding,workspaceRoot:r},runtime.readGrant))throw Error("WORKSPACE_RUNTIME_METADATA_SCOPE");
 const owner=m=>m?.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 function meta(k){if(!live()||!id(k))throw Error("WORKSPACE_RUNTIME_METADATA_SCOPE");return io.meta(k);}
 function ownerOnly(k){return live()&&id(k)&&io.ownerOnly(k)===true;}
 function list(k){if(!live()||!id(k))throw Error("WORKSPACE_RUNTIME_METADATA_SCOPE");const v=io.list(k);if(!live())throw Error("WORKSPACE_RUNTIME_METADATA_SCOPE");return v;}
 function privateFolder(k){
  if(!live()||!id(k)||[r.myDriveId,r.workspaceId,r.writeRootId].includes(k)||!runtime.privateFolderIds.includes(k))return false;
  const m=meta(k),root=meta("root");
  return owner(root)&&root.id===r.myDriveId&&root.mime===F&&owner(m)&&m.id===k&&m.mime===F&&eq(m.parents,[r.myDriveId])&&ownerOnly(k)&&live();
 }
 return {f:{current:live,meta,ownerOnly,list,digestBytes:io.digestBytes,digestText:io.digestText},scope:{privateFolder}};
}
function novelV6WorkspaceContextFence_(budget,p,gr,raw,cfg,runtime){
 if(runtime===null){
  const g=JSON.parse(gr),f=novelV6WorkspaceFixtureDriveIO_(budget,p,gr,raw,g.binding),scope=createV6WorkspaceFixtureFence(f,g.binding,g,cfg);
  return {f:{...f,current:()=>f.current()&&f.noTriggers()},scope};
 }
 const S=NovelV5Store,privateIO=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget),current=()=>runtime.current()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw;
 const fields="id,name,mimeType,version,size,sha256Checksum,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)";
 function list(parent){
  let token=null,items=[],seen=new Set();
  for(let k=0;k<20;k++){
   if(!current())throw Error("WORKSPACE_RUNTIME_METADATA_SCOPE");
   const x=budget.call("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false",corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));
   if(!current()||x.incompleteSearch||!Array.isArray(x.files))return {complete:false,items};
   items.push(...x.files.map(m=>({...m,mime:m.mimeType,version:typeof m.version==="string"?m.version:Number.isSafeInteger(m.version)?String(m.version):null,canDownload:m.capabilities?.canDownload===true})));
   if(!x.nextPageToken)return {complete:true,items};if(seen.has(x.nextPageToken))return {complete:false,items};token=x.nextPageToken;seen.add(token);
  }return {complete:false,items};
 }
 return createV6WorkspaceRuntimeMetadataFence(S,{current,meta:privateIO.meta,ownerOnly:privateIO.privateOwnerOnly,list,digestBytes:privateIO.digestBytes,digestText:privateIO.digestText},cfg,runtime);
}
// Explicit private owner authorization for the REAL workspace. Bootstrap
// directly from verified live ancestry, not the W4 fixture or a pair plan
// which itself requires this grant. Never replace a prior root or publish.
function v6WorkspaceAuthorizeRealRead(S,io,cfg,writer){
 const C=S.canonical,F="application/vnd.google-apps.folder",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),same=(a,b)=>C(a)===C(b),out=status=>({status,sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false});
 const rt={mode:"UNIFIED_WORKSPACE_PREACTIVATION_READ_V1",writerId:writer,current:io.current},t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement;
 if(!io.current()||!v6WorkspaceContextMode(cfg,writer,rt)||cfg.bindings.git.repository!=="Secileya/Novel"||cfg.bindings.git.branch!=="main"||!t||!z||t.writerId!==writer||z.writerId!==writer||t.rootId!==z.rootId||![t.rootId,t.folderId,t.journalFolderId,z.mirrorId].every(id))return out("WORKSPACE_PREACTIVATION_READ_SETUP_REQUIRED");
 const prior=io.readGrant(),policy=io.policy(),excluded=io.excluded(),norm=x=>x.normalize("NFC").toLowerCase(),owner=m=>m?.mime===F&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 if(!Array.isArray(excluded)||excluded.some(x=>!id(x)))return out("WORKSPACE_PREACTIVATION_READ_SCOPE_REVIEW");
 function unique(parent,name){
  if(!io.current())return null;const q=io.list(parent);
  if(q?.complete!==true||!Array.isArray(q.items)||q.items.some(x=>!id(x.id)||typeof x.name!=="string")||new Set(q.items.map(x=>x.id)).size!==q.items.length)return null;
  const rows=q.items.filter(x=>norm(x.name)===norm(name));if(rows.length!==1||rows[0].name!==name)return null;
  const x=io.meta(rows[0].id);return owner(x)&&x.id===rows[0].id&&x.name===name&&same(x.parents,[parent])&&io.ownerOnly(x.id)===true&&!io.derived(x)&&io.current()?x.id:null;
 }
 function root(){
  if(!io.current())return null;const r=io.meta("root");if(!owner(r)||r.id!==t.rootId)return null;
  const workspaceId=unique(r.id,"Novel_小說工作區"),writeRootId=workspaceId&&unique(workspaceId,"小說");
  if(!workspaceId||!writeRootId||new Set([r.id,workspaceId,writeRootId]).size!==3||[workspaceId,writeRootId].some(x=>excluded.includes(x)||[t.folderId,t.journalFolderId,z.mirrorId].includes(x)))return null;
  if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==workspaceId||policy.writeRootId&&policy.writeRootId!==writeRootId))return null;
  return {myDriveId:r.id,workspaceId,writeRootId};
 }
 const r=root();if(!r)return out("WORKSPACE_PREACTIVATION_READ_ROOT_REVIEW");
 const binding=io.digest(C(["WORKSPACE_PAIR_SCOPE_V1",r.myDriveId,r.workspaceId,r.writeRootId])),g={schema:1,writerId:writer,ownerApproved:true,mode:"PRIVATE_WORKSPACE_REPRESENTATION_READ_ONLY",publicationAuthorized:false,binding,workspaceRoot:r};
 g.seal=io.digest(C([writer,g.mode,binding,r]));
 if(!v6WorkspaceQueueReadGrant(S,io.digest,writer,{binding,workspaceRoot:r},g))return out("WORKSPACE_PREACTIVATION_READ_SCOPE_REVIEW");
 if(prior&&!same(prior,g))return out("WORKSPACE_PREACTIVATION_READ_EXISTING_GRANT_REVIEW");
 if(!io.privateReady(g))return out("WORKSPACE_PREACTIVATION_READ_PRIVATE_SETUP_REQUIRED");
 const catalog=io.catalogRoot();if(catalog&&(catalog.binding!==binding||!same(catalog.workspaceRoot,r)))return out("WORKSPACE_PREACTIVATION_READ_PREVIOUS_ROOT_REVIEW");
 if(!io.current()||!same(io.readGrant(),prior)||!same(io.policy(),policy)||!same(io.excluded(),excluded)||!same(root(),r)||!io.privateReady(g)||!same(io.catalogRoot(),catalog)||!io.current())return out("WORKSPACE_PREACTIVATION_READ_CONTROL_CHANGED");
 if(prior)return out("WORKSPACE_PREACTIVATION_READ_ALREADY_APPROVED");
 io.saveGrant(g);if(!same(io.readGrant(),g))throw Error("WORKSPACE_PREACTIVATION_READ_GRANT_READBACK");
 return out("WORKSPACE_PREACTIVATION_READ_APPROVED");
}
// Local pause fence shared by owner/read/phase entrypoints. No clock is
// not proof of drain: a previously claimed invocation may still be writing.
// Even expired or malformed leases require review, never automatic clearing.
// This is a local fence, not independent all-principal/legacy-writer proof.
function v6WorkspaceLocalPauseCurrent(read,triggerCount,writer,allowFresh=false){
 try{
  if(triggerCount()!==0)return false;
  const raw=read("NOVEL_V6_RUNTIME_CONFIG"),legacy=read("NOVEL_V6_RUNTIME_HEALTH"),wheel=read("NOVEL_V6_UNIFIED_RUNTIME_WHEEL");
  if(raw===null){return allowFresh&&legacy===null&&wheel===null;}
  const cfg=JSON.parse(raw);
  if(!cfg||cfg.writerId!==writer||cfg.isolated!==true||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false)return false;
  // W4 bootstrap previously required no legacy health. Preserve that
  // stricter initialization restriction; also hold any unfinished wheel.
  if(allowFresh&&legacy!==null)return false;
  const settled=(r,schema)=>{if(r===null)return true;const x=JSON.parse(r);return !!x&&x.schema===schema&&Object.hasOwn(x,"lease")&&x.lease===null;};
  return settled(legacy,1)&&settled(wheel,2);
 }catch(_){return false;}
}
function novelV6WorkspaceLocalPauseCurrent_(p,allowFresh=false){
 return v6WorkspaceLocalPauseCurrent(k=>p.getProperty(k),()=>ScriptApp.getProjectTriggers().length,ScriptApp.getScriptId(),allowFresh);
}
function novelV6WorkspaceAuthorizeRealRead_(){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT",keys=["NOVEL_V6_INSTALL_STATE","NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_PRIVATE_CONTROL_ACTIVE","NOVEL_V6_PRIVATE_CONTROL_PENDING"],raw=v6WorkspaceControlValues(p,keys),writer=ScriptApp.getScriptId(),out=status=>({status,sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false});
 const idle=()=>novelV6WorkspaceLocalPauseCurrent_(p)&&v6WorkspaceControlsCurrent(p,keys,raw);
 if(novelV5ActiveBudget_||!idle())return out("WORKSPACE_PREACTIVATION_READ_SETUP_REQUIRED");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("WORKSPACE_PREACTIVATION_READ_BUSY");
 let held=true;
 try{
  const [st,cfg,inv]=raw.slice(0,3).map(x=>JSON.parse(x||"null")),t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement;
  if(st?.writer!==writer||st.schema!==1||st.phase!=="READY"||!cfg||!inv||!t||!z||!raw[4]||raw[5]||raw[6]||cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||inv.ownerApproved!==true||inv.sharedMetadataApproved!==true||inv.sharedVisibilityApproved!==true)return out("WORKSPACE_PREACTIVATION_READ_SETUP_REQUIRED");
  const retry="NOVEL_V6_WORKSPACE_PREACTIVATION_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:150000,fetch:120,drive:160,blob:60},v6SharedBudget64(p));
  // Metadata and ACL use UrlFetch, not the Drive advanced-service counter.
  novelV5ActiveBudget_=budget;
  const priv=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget),current=()=>held&&idle(),digest=priv.digestText,readGrant=()=>JSON.parse(p.getProperty(K)||"null"),excluded=()=>[...v6RuntimeExcludedIds(cfg.bindings,inv,p)].sort();
  function list(parent){
   if(!/^[-_A-Za-z0-9]{1,180}$/.test(parent))throw Error("WORKSPACE_PREACTIVATION_READ_ROOT_REVIEW");
   let token=null,items=[],seen=new Set();
   for(let i=0;i<20;i++){
    if(!current())return {complete:false,items:[]};
    const q=budget.call("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false",corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:1000,fields:"nextPageToken,incompleteSearch,files(id,name)",...(token?{pageToken:token}:{})}));
    if(q?.incompleteSearch||!Array.isArray(q?.files))return {complete:false,items:[]};items.push(...q.files);token=q.nextPageToken;
    if(!token)return {complete:current(),items};if(typeof token!=="string"||seen.has(token))break;seen.add(token);
   }return {complete:false,items:[]};
  }
  return v6WorkspaceAuthorizeRealRead(S,{current,digest,readGrant,policy:()=>JSON.parse(p.getProperty(keys[3])||"null"),excluded,meta:priv.meta,ownerOnly:priv.privateOwnerOnly,list,derived:m=>Object.keys(m.appProperties||{}).some(k=>/^novelV[56]/.test(k)),privateReady:g=>{
   const runtime={mode:"UNIFIED_WORKSPACE_PREACTIVATION_READ_V1",writerId:writer,current,workspaceRoot:g.workspaceRoot,binding:g.binding,readGrant:g,privateFolderIds:[t.folderId,t.journalFolderId,inv.folderId]};
   if(new Set(runtime.privateFolderIds).size!==3||!runtime.privateFolderIds.every(x=>excluded().includes(x)))return false;
   const {scope}=createV6WorkspaceRuntimeMetadataFence(S,{current,meta:priv.meta,ownerOnly:priv.privateOwnerOnly,list,digestText:digest,digestBytes:priv.digestBytes},cfg,runtime);
   return runtime.privateFolderIds.every(k=>scope.privateFolder(k));
  },catalogRoot:()=>S.build({...novelV5PrivateIO_(t.journalFolderId,writer),lock:fn=>fn()},"v6_workspace_pair_plan").loadHeader()?.state||null,saveGrant:g=>{if(!current()||p.getProperty(K)!==null)throw Error("WORKSPACE_PREACTIVATION_READ_CONTROL_CHANGED");p.setProperty(K,JSON.stringify(g));}},cfg,writer);
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_PREACTIVATION_READ_DEFERRED":"WORKSPACE_PREACTIVATION_READ_REVIEW");}
 finally{held=false;novelV5ActiveBudget_=null;l.releaseLock();}
}
// No arbitrary parameters. Shared UserLock prevents overlap with W4.
// Only status words and safe counters leave the private execution.
function v6WorkspaceOwnerReadOperation(io,authorize){
 const out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,publicationAuthorized:false,productionWritesAuthorized:false,releaseAuthorized:false,liveW4Passed:false,activated:false,...extra}),word=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,99}$/.test(x)?x:null;
 if(!io.idle())return out("WORKSPACE_OWNER_READ_PAUSE_REQUIRED");
 const r=authorize?io.authorize():io.step();
 if(!io.idle()||r?.sourceWrites!==0||r.productionWritesAuthorized!==false||r.publicationAuthorized===true||r.releaseAuthorized===true||r.activated===true||!word(r.status))return out("WORKSPACE_OWNER_READ_REVIEW_REQUIRED");
 const extra={operation:r.status};for(const k of ["stage","nextStage","childStatus","reason"])if(word(r[k]))extra[k]=r[k];
 for(const k of ["cycles","retryAt"])if(Number.isSafeInteger(r[k])&&r[k]>=0)extra[k]=r[k];
 return out(authorize?"WORKSPACE_OWNER_READ_AUTHORIZATION":"WORKSPACE_OWNER_READ_STEP",extra);
}
function novelV6WorkspaceOwnerReadOperation_(authorize){
 let result;const lock=LockService.getUserLock(),hold=status=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,releaseAuthorized:false,liveW4Passed:false,activated:false});
 if(!lock.tryLock(5000))result=hold("WORKSPACE_OWNER_READ_BUSY");
 else try{result=v6WorkspaceOwnerReadOperation({idle:()=>!novelV5ActiveBudget_&&novelV6WorkspaceLocalPauseCurrent_(PropertiesService.getScriptProperties()),authorize:novelV6WorkspaceAuthorizeRealRead_,step:()=>novelV6WorkspacePreactivationReadStep()},authorize);}
 catch(_){result=hold("WORKSPACE_OWNER_READ_REVIEW_REQUIRED");}
 finally{lock.releaseLock();}
 console.log(JSON.stringify(result));return result;
}
function novelV6WorkspaceOwnerAuthorizeRead(){return novelV6WorkspaceOwnerReadOperation_(true);}
function novelV6WorkspaceOwnerReadStep(){return novelV6WorkspaceOwnerReadOperation_(false);}
function testV6WorkspaceRealReadBootstrap(S){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},F="application/vnd.google-apps.folder",writer="writer";
 function fixture(){
  let grant=null,policy=null;const f={live:true,complete:true,acl:true,ready:true,prior:null,writes:0,reads:0},folder=(id,name,parent)=>({id,name,mime:F,ownedByMe:true,shared:false,trashed:false,parents:parent?[parent]:[]});
  f.rows={root:folder("root","My Drive"),ws:folder("ws","Novel_小說工作區","root"),novels:folder("novels","小說","ws")};
  const cfg={writerId:writer,isolated:true,enabled:false,scheduleApproved:false,publicWritesEnabled:false,bindings:{git:{repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false},transfer:{writerId:writer,rootId:"root",folderId:"transfer",journalFolderId:"journal"},placement:{writerId:writer,rootId:"root",mirrorId:"mirror"}}};
  const io={current:()=>f.live,digest,readGrant:()=>grant,policy:()=>policy,excluded:()=>["transfer","journal","mirror"],list:k=>{f.reads++;return {complete:f.complete,items:Object.values(f.rows).filter(x=>x.parents.includes(k))};},meta:k=>f.rows[k],ownerOnly:()=>f.acl,derived:x=>!!x.derived,privateReady:()=>f.ready,catalogRoot:()=>f.prior,saveGrant:g=>{f.writes++;grant=g;}};
  return Object.assign(f,{cfg,io,grant:()=>grant,replaceGrant:x=>grant=x,setPolicy:x=>policy=x,step:()=>v6WorkspaceAuthorizeRealRead(S,io,cfg,writer)});
 }
 let f=fixture();ok("real private read grant without a fixture pair catalog",f.step().status==="WORKSPACE_PREACTIVATION_READ_APPROVED"&&f.writes===1&&f.grant().workspaceRoot.writeRootId==="novels"&&!f.grant().publicationAuthorized);
 ok("read authorization is idempotent",f.step().status==="WORKSPACE_PREACTIVATION_READ_ALREADY_APPROVED"&&f.writes===1);
 for(const change of [x=>x.complete=false,x=>x.acl=false,x=>x.ready=false,x=>x.rows.novels.shared=true,x=>x.rows.novels.parents=["root"],x=>x.rows.ws.derived=true,x=>x.rows.dup={...x.rows.ws,id:"dup"},x=>x.setPolicy({writerId:writer,routingOnly:true,writeRootId:"other"}),x=>x.prior={binding:"different",workspaceRoot:{}},x=>x.replaceGrant({schema:1,ownerApproved:false}),x=>x.cfg.enabled=true,x=>x.cfg.scheduleApproved=true,x=>x.cfg.privateDiscovery02={},x=>x.cfg.bindings.git.ownerApproved=true]){
  f=fixture();change(f);ok("real read rejects unsafe setup "+tests.length,f.step().status!=="WORKSPACE_PREACTIVATION_READ_APPROVED"&&f.writes===0);
 }
 f=fixture();const list=f.io.list;f.io.list=k=>{const r=list(k);if(f.reads===3)f.live=false;return r;};ok("revocation during second root observation leaves no grant",f.step().status!=="WORKSPACE_PREACTIVATION_READ_APPROVED"&&f.writes===0);
 let runs=0,idle=true,child={status:"WORKSPACE_COORDINATOR_STEP_RECORDED",sourceWrites:0,productionWritesAuthorized:false,stage:"USER",nextStage:"PAIR",childStatus:"INVENTORY_PAGE_COMMITTED",cycles:1,private:"secret"},io={idle:()=>idle,authorize:()=>{runs++;return child;},step:()=>{runs++;return child;}};
 const v=v6WorkspaceOwnerReadOperation(io,false);ok("owner scan returns safe actual coordinator progress",v.stage==="USER"&&v.nextStage==="PAIR"&&v.cycles===1&&!JSON.stringify(v).includes("secret")&&v.releaseAuthorized===false);
 child={...child,productionWritesAuthorized:true};ok("owner rejects unexpected publication",v6WorkspaceOwnerReadOperation(io,false).status==="WORKSPACE_OWNER_READ_REVIEW_REQUIRED");
 idle=false;ok("active owner cannot run read",v6WorkspaceOwnerReadOperation(io,true).status==="WORKSPACE_OWNER_READ_PAUSE_REQUIRED"&&runs===2);
 const rk="NOVEL_V6_RUNTIME_CONFIG",lk="NOVEL_V6_RUNTIME_HEALTH",wk="NOVEL_V6_UNIFIED_RUNTIME_WHEEL",data={},cfg={writerId:writer,isolated:true,enabled:false,scheduleApproved:false,publicWritesEnabled:false};let clocks=0;
 const pause=(fresh=false)=>v6WorkspaceLocalPauseCurrent(k=>data[k]??null,()=>clocks,writer,fresh),put=(k,x)=>data[k]=JSON.stringify(x);
 ok("fresh W4 initialization only with no runtime or retained state",pause(true)&&!pause());put(wk,{schema:2,lease:null});ok("orphaned wheel cannot masquerade as fresh setup",!pause(true));delete data[wk];put(rk,cfg);
 ok("disabled real configuration allows paused read",pause()&&pause(true));
 put(wk,{schema:2,lease:{id:"old",until:0}});ok("expired unified lease still requires review",!pause()&&!pause(true));
 put(wk,{schema:2,lease:{id:"live",until:9999999999999}});ok("live unified lease blocks both owner paths without a trigger",!pause()&&!pause(true));
 put(wk,{schema:2,lease:null,turn:7});put(lk,{schema:1,lease:null});ok("settled history remains readable; fresh W4 legacy restriction preserved",pause()&&!pause(true));
 put(lk,{schema:1,lease:{id:"old",until:0}});ok("legacy lease not bypassed by unified configuration",!pause());
 delete data[lk];put(wk,{schema:2});ok("missing lease field is not drain evidence",!pause());
 data[wk]="{broken";ok("corrupt wheel is not treated as empty",!pause());delete data[wk];put(rk,{...cfg,enabled:true});ok("enabled config denied even with zero clocks",!pause());put(rk,cfg);
 clocks=1;ok("remaining local clock blocks paused operations",!pause());clocks=0;put(rk,{...cfg,writerId:"foreign"});ok("wrong writer denied",!pause());
 return tests;
}

// Paused real-workspace read-only planning. Reuse the private read grant
// without requiring evidence from a migration or an activation not yet run.
function v6WorkspacePreactivationQueueOperation(operation){
 return [runV6WorkspaceQueue,reviewV6WorkspaceIdentities,previewV6WorkspaceFolders,runV6WorkspaceFolderWriter,runV6WorkspaceDispatchPreview,v6WorkspacePrivateReadingRequest].includes(operation);
}
function v6WorkspacePreactivationReadDispatch(stage,io){
 if(["USER","SHARED","VISIBLE"].includes(stage))return io.metadata(stage);
 if(stage==="PAIR")return io.pair();
 if(stage==="EXCEPTION")return io.exception();
 const op={QUEUE:runV6WorkspaceQueue,IDENTITY:reviewV6WorkspaceIdentities,FOLDER:previewV6WorkspaceFolders,FOLDER_PROBE:runV6WorkspaceFolderWriter,DISPATCH_PREVIEW:runV6WorkspaceDispatchPreview}[stage];
 if(!op||!v6WorkspacePreactivationQueueOperation(op))throw Error("WORKSPACE_PREACTIVATION_READ_STAGE");
 return io.queue(op);
}
function novelV6WorkspacePreactivationReadStep(readingRequest=null){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE","NOVEL_V6_WORKSPACE_FOLDER_CREATE_GRANT"],raw=v6WorkspaceControlValues(p,keys),writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false});
 try{
 const cfg=JSON.parse(raw[0]||"null"),inv=JSON.parse(raw[1]||"null"),readGrant=JSON.parse(raw[2]||"null"),policy=JSON.parse(raw[3]||"null");
 if(!cfg||!inv||!readGrant||!raw[4]||novelV5ActiveBudget_||!novelV6WorkspaceLocalPauseCurrent_(p))return out("WORKSPACE_PREACTIVATION_READ_SETUP_REQUIRED");
 const C=S.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),root=readGrant.workspaceRoot,t=cfg.bindings?.transfer,z=cfg.bindings?.placement;
 if(!root||!t||!z||!inv.folderId||!v6WorkspaceQueueReadGrant(S,digest,writer,{binding:readGrant.binding,workspaceRoot:root},readGrant))return out("WORKSPACE_PREACTIVATION_PRIVATE_READ_REQUIRED");
 if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==root.workspaceId||policy.writeRootId&&policy.writeRootId!==root.writeRootId))return out("WORKSPACE_PREACTIVATION_POLICY_REVIEW");
 const excluded=()=>v6RuntimeExcludedIds(cfg.bindings,inv,p),initial=excluded(),policyPin=digest(C(["WORKSPACE_PAIR_POLICY_V1",readGrant.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},[...new Set(initial)].sort()]));
 const pin=digest(C([writer,raw,policyPin])),control=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&novelV6WorkspaceLocalPauseCurrent_(p)&&C(excluded())===C(initial),runtime={mode:"UNIFIED_WORKSPACE_PREACTIVATION_READ_V1",writerId:writer,binding:readGrant.binding,policyPin,workspaceRoot:root,readGrant,privateFolderIds:[t.folderId,t.journalFolderId,inv.folderId],current:control,excludedIds:initial};
 if(!v6WorkspaceContextMode(cfg,writer,runtime))return out("WORKSPACE_PREACTIVATION_PAUSED_REQUIRED");
 const retry="NOVEL_V6_WORKSPACE_PREACTIVATION_READ_RETRY",key="NOVEL_V6_WORKSPACE_PREACTIVATION_READ_COORDINATOR",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),readingRequest?.kind==="FAMILY"?{ms:180000,fetch:280,drive:260,blob:180}:{ms:150000,fetch:120,drive:260,blob:180},v6SharedBudget64(p));
 runtime.budget=budget;
 if(readingRequest!==null){if(!readingRequest||!["NAVIGATION","RESOLVE","BATCH","FAMILY"].includes(readingRequest.kind)||!readingRequest.args)return out("WORKSPACE_READING_REQUEST_REQUIRED");runtime.readingRequest=readingRequest;return novelV6WorkspaceQueueContext_(v6WorkspacePrivateReadingRequest,false,runtime);}
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("WORKSPACE_PREACTIVATION_BUSY");try{return fn();}finally{l.releaseLock();}},read=()=>JSON.parse(p.getProperty(key)||"null"),write=s=>{const v=JSON.stringify(s);p.setProperty(key,v);if(p.getProperty(key)!==v)throw Error("WORKSPACE_PREACTIVATION_READBACK");};
 let token=null;
 return runV6WorkspaceCoordinator({pin:()=>pin,now:()=>Date.now(),uuid:()=>{token=Utilities.getUuid();return token;},current:x=>x===pin&&control(),atomic,read,write,step:stage=>{
  runtime.current=()=>control()&&read()?.lease?.id===token;
  if(!runtime.current())return out("WORKSPACE_PREACTIVATION_LEASE_CHANGED");
  return v6WorkspacePreactivationReadDispatch(stage,{metadata:k=>novelV6WorkspaceMetadataStep_(k,runtime),pair:()=>novelV6WorkspacePairDiscovery_(false,runtime),exception:()=>novelV6WorkspaceExceptionCatalogStep_(runtime),queue:op=>novelV6WorkspaceQueueContext_(op,false,runtime)});
 }});
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_PREACTIVATION_DEFERRED":"WORKSPACE_PREACTIVATION_REVIEW");}
}

/* Manual paused W6 candidate. Only the separately approved Git derivative
 * worker is callable. No author or folder dispatcher, no trigger install,
 * and no final release grant. Observer must be independently provisioned. */
function novelV6WorkspacePreactivationReadingStep_(observer){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_W6_GRANT","NOVEL_V6_WORKSPACE_W6_EVIDENCE","NOVEL_V6_WORKSPACE_W6_GITHUB_READING_GRANT","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_PREACTIVATION_PHASE"],raw=v6WorkspaceControlValues(p,keys),writer=ScriptApp.getScriptId(),phase="PRODUCTION_READING",out=status=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,authority:"DERIVED_ONLY",renderVerified:false});
 if(!v6WorkspaceObserverContractPresent(observer,true)||novelV5ActiveBudget_)return out("WORKSPACE_W6_OBSERVER_REQUIRED");
 try{
 const [cfg,inv,readGrant,policy]=raw.slice(0,4).map(x=>JSON.parse(x||"null")),grant=JSON.parse(raw[5]||"null"),evidence=JSON.parse(raw[6]||"null"),derived=JSON.parse(raw[7]||"null"),t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement,g=cfg?.bindings?.git,root=readGrant?.workspaceRoot;
 if(!cfg||!inv||!root||!t||!z||!g||!grant||!evidence||!derived||!raw[4]||!raw[8]||!raw[9]||!raw[10]||raw[11]!==phase||!novelV6WorkspaceLocalPauseCurrent_(p))return out("WORKSPACE_W6_SETUP_REQUIRED");
 const C=S.canonical,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 if(!v6WorkspaceQueueReadGrant(S,digest,writer,{binding:grant.binding,workspaceRoot:root},readGrant)||grant.workspaceRootId!==root.writeRootId||grant.binding!==digest(C(["WORKSPACE_PAIR_SCOPE_V1",root.myDriveId,root.workspaceId,root.writeRootId]))||t.rootId!==root.myDriveId||z.rootId!==root.myDriveId||t.writerId!==writer||z.writerId!==writer||![t.maxBytes,z.maxBytes,g.maxBytes].every(x=>Number.isSafeInteger(x)&&x>0))return out("WORKSPACE_W6_SCOPE_REQUIRED");
 if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==root.workspaceId||policy.writeRootId&&policy.writeRootId!==root.writeRootId))return out("WORKSPACE_W6_SCOPE_REQUIRED");
 const excluded=()=>v6RuntimeExcludedIds(cfg.bindings,inv,p),policyPin=()=>digest(C(["WORKSPACE_PAIR_POLICY_V1",readGrant.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},[...new Set(excluded())].sort()]));
 const control=()=>observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw)&&novelV6WorkspaceLocalPauseCurrent_(p)&&policyPin()===grant.policyPin;
 const runtime={mode:"UNIFIED_WORKSPACE_PREACTIVATION_READING_V1",writerId:writer,binding:grant.binding,policyPin:grant.policyPin,workspaceRoot:root,readGrant,current:control};
 const retry="NOVEL_V6_WORKSPACE_W6_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:280,drive:180,blob:120},v6SharedBudget64(p));
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("WORKSPACE_W6_BUSY");let held=true;try{return fn(()=>held);}finally{held=false;l.releaseLock();}};
 const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,journalFolderId:t.journalFolderId,maxBytes:Math.min(4*1024*1024,t.maxBytes,z.maxBytes,g.maxBytes)};
 const head=()=>{const x=nsGh_("/git/ref/heads/main");if(x?.ref!=="refs/heads/main"||x.object?.type!=="commit"||!/^[a-f0-9]{40}$/.test(x.object.sha||""))throw Error("WORKSPACE_W6_HEAD");return x.object.sha;};
 let beforeTree=null;
 const check=(held,expectedHead)=>{
  if(!held()||!control()||!v6WorkspaceGithubReadingGrantValid(S,digest,cfg,runtime,derived)||grant.operationSeal!==derived.seal||head()!==expectedHead)return false;
  const privateIO=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget);
  if(!privateIO.checkBinding({...b,folderId:z.journalFolderId}))return false;
  const snap=novelV6ReadingSnapshot_(()=>held()&&control()),baseline=evidence.transition?.baseline?.gitHead;
  if(!/^[a-f0-9]{40}$/.test(baseline||"")||!snap)return false;
  if(!beforeTree)beforeTree=novelV6ReadingTreeAt_(baseline);
  if(!v6WorkspaceReadingTreeBaseline(S,createV6GithubReading(),snap,derived.readingPin,beforeTree,novelV6ReadingTreeAt_(expectedHead))||head()!==expectedHead)return false;
  const authority=novelV6WorkspacePhaseAuthority_(b,budget,{...observer,held,runtimeCurrent:control,head},phase);
  return v6WorkspacePhaseCurrent(S,authority,phase,{writerId:writer,binding:grant.binding,policyPin:grant.policyPin,scopeSeal:grant.scopeSeal,operationSeal:derived.seal,workspaceRootId:root.writeRootId,head:expectedHead})&&control()&&head()===expectedHead;
 };
 runtime.releaseForReading=(held,req,d)=>!!req&&C(d)===C(derived)&&check(held,req.expectedHead);
 if(!v6WorkspacePreactivationReadingConfig(cfg,runtime)||!v6WorkspaceGithubReadingGrantValid(S,digest,cfg,runtime,derived))return out("WORKSPACE_W6_DERIVED_GRANT_REQUIRED");
 novelV5ActiveBudget_=budget;
 try{
  if(!atomic(held=>check(held,head())))return out("WORKSPACE_W6_PHASE_REQUIRED");
  return novelV6WorkspaceGithubReadingLane_(cfg,budget,runtime,atomic);
 }finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_W6_DEFERRED":"WORKSPACE_W6_REVIEW");}
}

function testV6WorkspaceRuntimeMetadataFence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},root={myDriveId:"root",workspaceId:"workspace",writeRootId:"novels"},H=digest(S.canonical(["WORKSPACE_PAIR_SCOPE_V1",root.myDriveId,root.workspaceId,root.writeRootId])),cfg={workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",writerId:"writer",isolated:true,enabled:true,scheduleApproved:true,publicWritesEnabled:false,bindings:{git:{enabled:false,ownerApproved:false},transfer:{rootId:"root"},placement:{rootId:"root",mirrorId:"mirror"}}};
 let active=true,acl=true,folderParent="root";const readGrant={schema:1,writerId:"writer",ownerApproved:true,mode:"PRIVATE_WORKSPACE_REPRESENTATION_READ_ONLY",publicationAuthorized:false,binding:H,workspaceRoot:root};readGrant.seal=digest(S.canonical(["writer",readGrant.mode,H,root]));
 const runtime={mode:cfg.workspaceUnifiedMode,writerId:"writer",current:()=>active,workspaceRoot:root,binding:H,readGrant,privateFolderIds:["journal"]};
 const io={current:()=>active,digestText:digest,meta:k=>({id:k,mime:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false,parents:k==="root"?[]:[folderParent]}),ownerOnly:()=>acl,list:()=>({complete:true,items:[]})};
 const f=createV6WorkspaceRuntimeMetadataFence(S,io,cfg,runtime);
 ok("production metadata uses no synthetic fixture or validation ref",f.scope.privateFolder("journal")&&f.f.list("novels").complete);
 ok("workspace not a private evidence folder",!f.scope.privateFolder("workspace")&&!f.scope.privateFolder("novels"));
 ok("unregistered private folder refused",!f.scope.privateFolder("unregistered"));
 acl=false;ok("ACL drift held",!f.scope.privateFolder("journal"));acl=true;
 folderParent="other";ok("moved folder held",!f.scope.privateFolder("journal"));folderParent="root";
 ok("legacy publication mode cannot coexist",!v6WorkspaceContextMode({...cfg,scopedPublication58:true},"writer",runtime));
 ok("legacy auto discovery cannot coexist",!v6WorkspaceContextMode({...cfg,privateDiscovery02:{}},"writer",runtime));
 ok("old runtime private flags cannot enter production mode",!v6WorkspaceContextMode({...cfg,workspaceUnifiedMode:undefined},"writer",runtime));
 ok("paused mode cannot borrow production grant",!v6WorkspaceContextMode({...cfg,enabled:false},"writer",runtime));
 const paused={...cfg,enabled:false,scheduleApproved:false},pr={...runtime,mode:"UNIFIED_WORKSPACE_PREACTIVATION_READ_V1"};
 ok("paused preactivation read uses real workspace with no final release",v6WorkspaceContextMode(paused,"writer",pr)&&createV6WorkspaceRuntimeMetadataFence(S,io,paused,pr).scope.privateFolder("journal"));
 ok("preactivation cannot coexist with active scheduler",!v6WorkspaceContextMode(cfg,"writer",pr)&&!v6WorkspaceContextMode({...paused,scheduleApproved:true},"writer",pr));
 ok("preactivation refuses legacy source lanes",!v6WorkspaceContextMode({...paused,scopedPublication58:true},"writer",pr)&&!v6WorkspaceContextMode({...paused,privateDiscovery02:{}},"writer",pr));
 const events=[],dispatch={metadata:k=>events.push(k),pair:()=>events.push("PAIR"),exception:()=>events.push("EXCEPTION"),queue:op=>events.push(op.name)};
 for(const k of ["USER","SHARED","VISIBLE","PAIR","EXCEPTION","QUEUE","IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW"])v6WorkspacePreactivationReadDispatch(k,dispatch);
 ok("read-only dispatcher uses only actual safe child operations",events.join(",")==="USER,SHARED,VISIBLE,PAIR,EXCEPTION,runV6WorkspaceQueue,reviewV6WorkspaceIdentities,previewV6WorkspaceFolders,runV6WorkspaceFolderWriter,runV6WorkspaceDispatchPreview");
 ok("preactivation rejects author and arbitrary operation dispatch",fails(()=>v6WorkspacePreactivationReadDispatch("AUTHOR",dispatch))&&!v6WorkspacePreactivationQueueOperation(runV6WorkspaceAuthorAdmission)&&!v6WorkspacePreactivationQueueOperation(runV6WorkspacePrivateHoldPreservation)&&!v6WorkspacePreactivationQueueOperation(()=>true));
 ok("missing read grant blocks production metadata",fails(()=>createV6WorkspaceRuntimeMetadataFence(S,io,cfg,{...runtime,readGrant:null})));
 active=false;ok("revocation blocks metadata calls",fails(()=>f.f.meta("journal")));
 return out;
}

/* Top-level unified work wheel. Each tick has one durable lease and runs
 * exactly one lane. The metadata coordinator retains its own substage
 * checkpoint; author recovery and derived work cannot be starved by a
 * stalled metadata substage. No legacy MIRROR/DRIVE/auto02 lane is present.
 */
// Logical local allowance, not a claim about Google's rolling quotas.
 // Reserve the entire six-minute Apps Script execution ceiling plus overhead
 // before any external observation. Interrupted attempts remain charged.
 const V6_UNIFIED_RESERVE_MS=365000,V6_UNIFIED_DAILY_MS=3600000;
 // The admission lane normally bypasses the metadata full-census cursor.
 // When it proves the pair/queue stale, it shares that durable cursor to
 // recover instead of waiting for another metadata wheel turn.
 // An observed candidate does not wait for every other queued file.
 // Two evenly spaced slots per hot lane; maintenance gets one per hour.
 // USER changes polling is not blocked by QUEUE/IDENTITY drainage. It
 // updates the existing inventory store only; ordinary catalog fences
 // then detect changed revision and hold stale author/dispatch work.
 const V6_UNIFIED_WHEEL=["AUTHOR","METADATA","ADMISSION","DISCOVERY","READING","FOLDER","AUTHOR","METADATA","ADMISSION","DISCOVERY","READING","EXCEPTION"];
 // The existing two reading slots are split only when family replication
 // is explicitly enabled. Both retain independent mutation authority.
 function v6UnifiedReadingMode(cfg,turn){return cfg?.familyGenerationApproved04===true&&Number.isSafeInteger(turn)&&turn>0&&(turn-1)%V6_UNIFIED_WHEEL.length===10?"FAMILY":"GITHUB";}
 function runV6UnifiedMetadataBatch(io,limit=4){
  if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("UNIFIED_METADATA_BATCH_LIMIT");
  let last=null,steps=0;
  const finish=(status,retryAt=0)=>({...last,status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,metadataBatch:{steps,limit,completeScopeVerified:false},retryAt});
  const pageProgress=new Set(["INVENTORY_PAGE_COMMITTED","SHARED_ROUND_RECORDED","VISIBLE_PAGE_RECORDED","WORKSPACE_EXCEPTION_PAGE_SAVED","WORKSPACE_QUEUE_OBSERVED","WORKSPACE_IDENTITY_REVIEW_RECORDED","WORKSPACE_FOLDER_WRITER_RESERVED"]);
  for(let i=0;i<limit;i++){
   if(!io.current())return finish("UNIFIED_METADATA_BATCH_CONTROL_CHANGED");
   try{
    if(io.reserve()!==true)return finish("UNIFIED_METADATA_BATCH_DEFERRED");
    last=io.step();
   }catch(e){if(e?.v5Deferred)return finish("UNIFIED_METADATA_BATCH_DEFERRED",Number(e.retryAt)||0);throw e;}
   if(last?.status!=="WORKSPACE_COORDINATOR_STEP_RECORDED")return finish(last?.status||"UNIFIED_METADATA_BATCH_REVIEW",Number(last?.retryAt)||0);
   steps++;
   if(!io.current())return finish("UNIFIED_METADATA_BATCH_CONTROL_CHANGED");
   // Each child is independently committed. Never loop on a held stage,
   // a completed full cycle, a stale-pin restart or a retry/cooldown.
   if(last.retryAt>0||last.nextStage==="USER"||last.stage==="DISPATCH_PREVIEW"||last.nextStage===last.stage&&!pageProgress.has(last.childStatus)||/REVIEW_REQUIRED|DEFERRED|COOLDOWN|PIN_CHANGED|SCOPE_CHANGED/.test(last.childStatus))break;
  }
  return finish(last.status,Number(last.retryAt)||0);
 }
 // Direct admission stays fast when the current queue is usable. A known
 // stale snapshot drives the SAME bounded metadata pipeline, not a second
 // queue, independent writer, or unbounded retry. The next lane can reuse
 // every committed checkpoint even if recovery is deferred.
 function runV6UnifiedAdmissionTurn(io){
  if(!io.current())return {status:"UNIFIED_ADMISSION_CONTROL_CHANGED",overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false};
  const first=io.preview(),recovery=v6WorkspaceAdmissionRecoveryStage(first);
  if(!recovery)return first;
  if(!io.current())return {status:"UNIFIED_ADMISSION_CONTROL_CHANGED",overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false};
  const result=io.recover(recovery);
  return {...result,admissionInitialStatus:first.status,admissionRecoveryStage:recovery};
 }
 // A separate durable subwheel shares the existing hourly maintenance slot.
 // No additional hot-lane slot is consumed. Each child owns its checkpoint
 // and lock. Claim the next child before provider work, so a timeout cannot
 // permanently prevent either of the other scopes from being visited.
 const V6_UNIFIED_MAINTENANCE=["SHARED","VISIBLE","EXCEPTION"],V6_UNIFIED_MAINTENANCE_MAX_BATCH_MS=20000;
 function runV6UnifiedMaintenanceBatch(S,io,limit=3){
  const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),stages=V6_UNIFIED_MAINTENANCE,out=(status,x={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,freshWholeScope:false,...x}),pin=io.pin();
  if(!H(pin)||!Number.isSafeInteger(limit)||limit<1||limit>3)throw Error("UNIFIED_MAINTENANCE_INPUT");
  const valid=s=>s?.schema===1&&s.pin===pin&&Number.isSafeInteger(s.turn)&&s.turn>=0&&s.turn<Number.MAX_SAFE_INTEGER&&s.retry&&Object.keys(s.retry).every(k=>stages.includes(k)&&Number.isSafeInteger(s.retry[k])&&s.retry[k]>=0);
  const visited=new Set(),results={},started=io.now();let attempted=0;
  if(!Number.isSafeInteger(started)||started<0)throw Error("UNIFIED_MAINTENANCE_CLOCK");
  for(let i=0;i<limit;i++){
   const selected=io.atomic(()=>{
    if(!io.current())return out("UNIFIED_MAINTENANCE_CONTROL_CHANGED");
    const now=io.now();if(!Number.isSafeInteger(now)||now<started)throw Error("UNIFIED_MAINTENANCE_CLOCK");
    // A single slow child may exceed the soft slice. Never start another
    // after that slice; the next hourly slot resumes the durable rotation.
    if(attempted&&now-started>=V6_UNIFIED_MAINTENANCE_MAX_BATCH_MS)return out("UNIFIED_MAINTENANCE_BATCH_RECORDED");
    const s=io.read()||{schema:1,pin,turn:0,retry:{}};
    if(!valid(s))return out("UNIFIED_MAINTENANCE_STATE_REVIEW");
    const due=Array.from({length:stages.length},(_,n)=>({stage:stages[(s.turn+n)%stages.length],skip:n})).find(x=>!visited.has(x.stage)&&(s.retry[x.stage]||0)<=now);
    if(!due)return out("UNIFIED_MAINTENANCE_IDLE");
    if(s.turn+due.skip+1>=Number.MAX_SAFE_INTEGER)return out("UNIFIED_MAINTENANCE_STATE_REVIEW");
    if(io.reserve(due.stage)!==true)return out("UNIFIED_MAINTENANCE_DEFERRED");
    if(!io.current())return out("UNIFIED_MAINTENANCE_CONTROL_CHANGED");
    const claim={...s,turn:s.turn+due.skip+1};io.write(claim);
    if(C(io.read())!==C(claim))throw Error("UNIFIED_MAINTENANCE_CLAIM_READBACK");
    return {claim,stage:due.stage};
   });
   if(!selected.claim)return out(selected.status,{attempted,results});
   const {claim,stage}=selected;visited.add(stage);attempted++;
   let r;
   try{r=io.current()?io.step(stage):{status:"UNIFIED_MAINTENANCE_CONTROL_CHANGED"};}
   catch(e){r={status:e?.v5Deferred?"UNIFIED_MAINTENANCE_CHILD_DEFERRED":"UNIFIED_MAINTENANCE_CHILD_REVIEW",retryAt:Number(e?.retryAt)||0};}
   const status=typeof r?.status==="string"&&/^[A-Z][A-Z0-9_]{0,99}$/.test(r.status)?r.status:"UNIFIED_MAINTENANCE_CHILD_REVIEW";
   results[stage]=status;
   const settled=io.atomic(()=>{
    if(!io.current()||C(io.read())!==C(claim))return false;
    const t=io.now(),retry=Number(r?.retryAt)||0;
    if(!Number.isSafeInteger(t)||t<0)throw Error("UNIFIED_MAINTENANCE_CLOCK");
    const wait=Number.isSafeInteger(retry)&&retry>t?retry:/DEFERRED|BUSY|REVIEW|REQUIRED|COOLDOWN/.test(status)?t+60000:0;
    const next={...claim,retry:{...claim.retry,[stage]:wait}};io.write(next);
    return C(io.read())===C(next);
   });
   if(!settled)return out("UNIFIED_MAINTENANCE_CONTROL_CHANGED",{attempted,results});
   // Respect the invocation-wide provider cooldown; next slot starts at
   // the subsequent scope. A local review does not block other scopes.
   if(/DEFERRED/.test(status))return out("UNIFIED_MAINTENANCE_DEFERRED",{attempted,results});
  }
  return out("UNIFIED_MAINTENANCE_BATCH_RECORDED",{attempted,results});
 }
 function testV6UnifiedMaintenanceBatch(S){
  const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},clone=x=>JSON.parse(JSON.stringify(x)),pin="a".repeat(64);
  let state=null,now=100,active=true,locked=false,capacity=true,events=[],answer={};
  const io={pin:()=>pin,now:()=>now,current:()=>active,atomic:fn=>{if(locked)throw Error("nested");locked=true;try{return fn();}finally{locked=false;}},read:()=>clone(state),write:x=>{if(!locked)throw Error("outside lock");state=clone(x);},reserve:()=>capacity,step:k=>{if(locked)throw Error("child under outer lock");events.push(k);return answer[k]||{status:"STEP_OK"};}};
  const run=(n=3)=>runV6UnifiedMaintenanceBatch(S,io,n);
  active=false;ok("maintenance requires live control",run().status==="UNIFIED_MAINTENANCE_CONTROL_CHANGED"&&!state&&!events.length);active=true;
  capacity=false;ok("budget refusal does not consume first turn",run().status==="UNIFIED_MAINTENANCE_DEFERRED"&&!state);capacity=true;
  ok("three independent bounded children per cheap slot",run().attempted===3&&events.join(",")==="SHARED,VISIBLE,EXCEPTION"&&state.turn===3);
  events=[];answer.SHARED={status:"SHARED_SCOPE_ACCESS_REVIEW",retryAt:10000};
  ok("one held corpus does not prevent remaining metadata work",run().attempted===3&&events.join(",")==="SHARED,VISIBLE,EXCEPTION"&&state.retry.SHARED===10000);
  events=[];ok("durable per-scope cooldown not global starvation",run().attempted===2&&events.join(",")==="VISIBLE,EXCEPTION");
  now=10001;events=[];answer.SHARED={status:"SHARED_PROVIDER_DEFERRED"};
  ok("provider deferral leaves next scope scheduled",run().status==="UNIFIED_MAINTENANCE_DEFERRED"&&events.join(",")==="SHARED");
  now+=1;events=[];ok("next slot advances past deferred corpus",run(1).attempted===1&&events[0]==="VISIBLE");
  const before=state.turn;io.step=()=>{active=false;return {status:"STEP_OK"};};
  ok("revocation cannot settle child but keeps durable attempted turn",run().status==="UNIFIED_MAINTENANCE_CONTROL_CHANGED"&&state.turn===before+1);
  active=true;io.step=k=>{events.push(k);return {status:"STEP_OK"};};state.pin="b".repeat(64);
  ok("changed control pin requires explicit review, no silent reset",run().status==="UNIFIED_MAINTENANCE_STATE_REVIEW");
  state=null;events=[];now=100;io.step=k=>{events.push(k);now+=30000;return {status:"STEP_OK"};};
  ok("slow first child consumes the soft slice but never prevents its next peers",run().attempted===1&&run().attempted===1&&run().attempted===1&&events.join(",")==="SHARED,VISIBLE,EXCEPTION");
  return a;
 }
 function v6UnifiedPacedAllowance(elapsed){
  if(!Number.isSafeInteger(elapsed)||elapsed<0||elapsed>=86400000)throw Error("UNIFIED_RUNTIME_DAY_CLOCK");
  return Math.min(V6_UNIFIED_DAILY_MS,V6_UNIFIED_RESERVE_MS+Math.floor(elapsed*(V6_UNIFIED_DAILY_MS-V6_UNIFIED_RESERVE_MS)/86400000));
 }
/* Bounded numeric diagnostics only, no provider text, IDs, paths, tokens
 * or caller-selected labels. Exclusive phase wall time and budget deltas
 * avoid double counting nested proofs. Logical calls, not quota counters. */
const V6_UNIFIED_TELEMETRY_STAGES=["OTHER","RELEASE_PROBE","RELEASE_RECEIPTS","RELEASE_LIVE","AUTHOR","ADMISSION","USER","SHARED","VISIBLE","PAIR","EXCEPTION","QUEUE","IDENTITY","FOLDER","FOLDER_PROBE","DISPATCH_PREVIEW","READING","PREVIEW","PROMOTION","PRIVATE_HOLD","ADMIT","NOTICE","MUTATION_FOLDER","MUTATION_READING","METADATA","DISCOVERY"];
function createV6UnifiedTelemetry(now,counts){
 const stages=V6_UNIFIED_TELEMETRY_STAGES,rows={},stack=[];let invalid=false;
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 function sample(){
  try{const t=now(),c=counts(),v=[t,c.fetch,c.drive,c.blob];if(v.every(valid))return v;}catch(_){}
  invalid=true;return null;
 }
 function measure(stage,fn){
  const i=stages.indexOf(stage);
  if(i<0){invalid=true;return fn();}
  const start=sample(),frame={child:[0,0,0,0]};stack.push(frame);let failed=1;
  try{const r=fn();failed=0;return r;}
  finally{
   const end=sample();stack.pop();
   if(start&&end){
    const total=end.map((v,k)=>v-start[k]),own=total.map((v,k)=>v-frame.child[k]);
    if(!total.every(valid)||!own.every(valid))invalid=true;
    else{
     const r=rows[i]||[0,0,0,0,0,0],next=[r[0]+1,r[1]+failed,...own.map((v,k)=>r[k+2]+v)];
     if(next.every(valid))rows[i]=next;else invalid=true;
     const parent=stack[stack.length-1];if(parent)parent.child=parent.child.map((v,k)=>v+total[k]);
    }
   }else invalid=true;
  }
 }
 return {measure,snapshot:()=>invalid||stack.length?null:Object.entries(rows).map(([i,v])=>[Number(i),...v])};
}
// [phase index, attempts, throws, exclusive ms, fetch, drive, blob].
function v6UnifiedTelemetryRows(rows){
 return Array.isArray(rows)&&rows.length<=V6_UNIFIED_TELEMETRY_STAGES.length&&new Set(rows.map(x=>x?.[0])).size===rows.length&&rows.every(x=>Array.isArray(x)&&x.length===7&&x.every(n=>Number.isSafeInteger(n)&&n>=0)&&x[0]<V6_UNIFIED_TELEMETRY_STAGES.length&&x[1]>0&&x[2]<=x[1]);
}
function v6UnifiedTelemetrySettle(old,day,lane,rows,durationMs){
 const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 const previous=old?.schema===1&&old.day===day&&v6UnifiedTelemetryRows(old.totals)&&validCount(old.settled)&&validCount(old.missing)&&old.missing<=old.settled?old:null;
 const map=new Map((previous?.totals||[]).map(x=>[x[0],x.slice()]));
 const good=v6UnifiedTelemetryRows(rows)&&rows.length>0&&rows.reduce((n,x)=>n+x[3],0)<=durationMs&&rows.reduce((n,x)=>n+x[4],0)<=280&&rows.reduce((n,x)=>n+x[5],0)<=260&&rows.reduce((n,x)=>n+x[6],0)<=180;
 if(good)for(const x of rows){const prev=map.get(x[0])||[x[0],0,0,0,0,0,0];map.set(x[0],prev.map((n,k)=>k===0?n:n+x[k]));}
 const totals=[...map.values()].sort((a,b)=>a[0]-b[0]),settled=(previous?.settled||0)+1,missing=(previous?.missing||0)+(good?0:1);
 if(!v6UnifiedTelemetryRows(totals)||!validCount(settled)||!validCount(missing))return {schema:1,day,settled:1,missing:1,totals:[],last:null};
 return {schema:1,day,settled,missing,totals,last:good?{lane,rows,durationMs}:null};
}
function testV6UnifiedTelemetry(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical;
 let t=0,c={fetch:0,drive:0,blob:0},meter=createV6UnifiedTelemetry(()=>t,()=>({...c})),add=(ms,f,d,b)=>{t+=ms;c.fetch+=f;c.drive+=d;c.blob+=b;};
 const x=meter.measure("OTHER",()=>{add(2,0,0,0);return meter.measure("RELEASE_PROBE",()=>{add(3,0,1,0);meter.measure("RELEASE_RECEIPTS",()=>add(11,2,5,7));meter.measure("RELEASE_LIVE",()=>add(13,3,0,0));add(5,0,1,0);return "secret-not-telemetry";});});
 const rows=meter.snapshot(),by=Object.fromEntries(rows.map(r=>[V6_UNIFIED_TELEMETRY_STAGES[r[0]],r.slice(1)]));
 ok("exclusive nested phase timing and calls reconcile",x==="secret-not-telemetry"&&C(by.OTHER)===C([1,0,2,0,0,0])&&C(by.RELEASE_PROBE)===C([1,0,8,0,2,0])&&C(by.RELEASE_RECEIPTS)===C([1,0,11,2,5,7])&&C(by.RELEASE_LIVE)===C([1,0,13,3,0,0])&&rows.reduce((n,r)=>n+r[3],0)===t);
 try{meter.measure("QUEUE",()=>{add(7,0,1,0);throw Error("private path or token");});}catch(_){}
 ok("exception retains counted work not provider text",meter.snapshot().some(r=>r[0]===V6_UNIFIED_TELEMETRY_STAGES.indexOf("QUEUE")&&r[2]===1)&&!C(meter.snapshot()).includes("private"));
 const day="2026-12-15",d=v6UnifiedTelemetrySettle(null,day,"AUTHOR",meter.snapshot(),t),d2=v6UnifiedTelemetrySettle(d,day,"READING",meter.snapshot(),t);
 ok("same-day aggregates and last observation bounded",d2.settled===2&&d2.missing===0&&d2.totals.every((r,i)=>r[1]===d.totals[i][1]*2)&&d2.last.lane==="READING");
 const next=v6UnifiedTelemetrySettle(d2,"2026-12-16","AUTHOR",null,0);
 ok("day rollover and missing sample explicit",next.settled===1&&next.missing===1&&next.last===null&&!next.totals.length);
 ok("malformed or excessive counts excluded",v6UnifiedTelemetrySettle(d,day,"AUTHOR",[[0,1,0,0,281,0,0]],0).missing===1&&v6UnifiedTelemetrySettle(d,day,"AUTHOR",[[0,1,0,0,0,0,"private"]],0).last===null);
 ok("unknown phase does not leak or change result",meter.measure("private/path",()=>42)===42&&meter.snapshot()===null);
 meter=createV6UnifiedTelemetry(()=>t,()=>({...c}));meter.measure("QUEUE",()=>{t--;});ok("clock regression invalidates diagnostics only",meter.snapshot()===null);
 const full=V6_UNIFIED_TELEMETRY_STAGES.map((_,i)=>[i,288,288,3600000,80640,74880,51840]),size=C(v6UnifiedTelemetrySettle({schema:1,day,settled:288,missing:0,totals:full},day,"AUTHOR",V6_UNIFIED_TELEMETRY_STAGES.map((_,i)=>[i,1,0,1,1,1,1]),100)).length;
 ok("full fixed phase diagnostic fits script property",size<4000);
 return a;
}
// One immediate, bounded work pass through the existing provider lanes.
 // No second queue or checkpoint, and no claim that a partial pass drained
 // all changes. Every step uses the same active runtime claim and budget.
function runV6UnifiedSyncNow(io){
 const stages=[],valid=s=>typeof s==="string"&&/^[A-Z][A-Z0-9_]{0,99}$/.test(s),statusOf=r=>valid(r?.status)?r.status:"UNIFIED_SYNC_NOW_REVIEW",count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const finish=(status,retryAt=0)=>({status,overall:"PARTIAL",publicationAuthorized:false,productionWritesAuthorized:false,retryAt,syncNow:{stages,completeScopeVerified:false,continuationMayBeRequired:true}});
 const steps=[
  ["DISCOVERY",io.discovery,r=>r.phase==="LIVE"&&r.metadataCoverage==="USER_SCOPE_LIST_AND_REPLAY_COMPLETE"&&["NO_CHANGE","EMPTY_CURSOR_ADVANCED","INVENTORY_PAGE_COMMITTED"].includes(r.status)],
  ["METADATA",io.metadata,r=>r.status==="WORKSPACE_COORDINATOR_STEP_RECORDED"],
  ["ADMISSION",io.admission,r=>["WORKSPACE_DISPATCH_PREVIEW_IDLE","WORKSPACE_DISPATCH_PREVIEW_RECORDED"].includes(r.status)],
  ["AUTHOR",io.author,r=>["AUTHOR_WORK_STEP_RECORDED","AUTHOR_WORK_IDLE"].includes(r.status)],
  ["PROMOTION",io.admission,r=>["WORKSPACE_DISPATCH_PREVIEW_IDLE","WORKSPACE_DISPATCH_PREVIEW_RECORDED"].includes(r.status)]
 ];
 for(let index=0;index<steps.length;index++){
  const [stage,fn,proceed,recoveryStage]=steps[index];
  if(!io.current())return finish("UNIFIED_SYNC_NOW_CONTROL_CHANGED");
  let r;
  try{if(io.reserve(stage)!==true)return finish("UNIFIED_SYNC_NOW_DEFERRED");r=fn();}
  catch(e){if(e?.v5Deferred)return finish("UNIFIED_SYNC_NOW_DEFERRED",Number(e.retryAt)||0);throw e;}
  const status=statusOf(r),retryAt=Number.isSafeInteger(r?.retryAt)&&r.retryAt>0?r.retryAt:0;
  const row={stage,status};
  if(stage==="METADATA"||stage==="RECOVERY")row.steps=count(r?.metadataBatch?.steps);
  if(stage==="RECOVERY")row.recoveryStage=recoveryStage;
  if(stage==="ADMISSION"||stage==="ADMISSION_RETRY"||stage==="PROMOTION"){row.admitted=count(r?.authorAdmission?.admitted);row.promoted=count(r?.authorPromotion?.promoted);row.preserved=count(r?.privateHold?.preserved);}
  if(stage==="AUTHOR"){row.steps=count(r?.authorBatch?.steps);row.phases=(r?.authorBatch?.phases||[]).filter(valid).slice(0,3);}
  stages.push(row);
  if(!io.current())return finish("UNIFIED_SYNC_NOW_CONTROL_CHANGED");
  if(retryAt||/DEFERRED|COOLDOWN|BUSY/.test(status))return finish("UNIFIED_SYNC_NOW_DEFERRED",retryAt);
  if(!proceed(r||{})){
   // Only the first admission may request the existing bounded metadata
   // repair. Recheck its candidate once, under the same claim/budget.
   const recover=stage==="ADMISSION"&&typeof io.recover==="function"?v6WorkspaceAdmissionRecoveryStage(r):null;
   if(!recover)return finish("UNIFIED_SYNC_NOW_CONTINUATION_REQUIRED");
   steps.splice(index+1,0,["RECOVERY",()=>io.recover(recover),x=>x.status==="WORKSPACE_COORDINATOR_STEP_RECORDED",recover],["ADMISSION_RETRY",io.admission,proceed]);
  }
 }
 return finish("UNIFIED_SYNC_NOW_PROGRESS_RECORDED");
}
function runV6UnifiedWorkspaceWheel(S,io){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),wheel=V6_UNIFIED_WHEEL,out=(status,x={})=>({status,overall:"PARTIAL",publicationAuthorized:false,productionWritesAuthorized:false,...x}),pin=io.pin(),now=io.now();
 if(!H(pin)||!Number.isSafeInteger(now)||now<0||typeof io.day!=="function"||typeof io.dayElapsedMs!=="function")return out("UNIFIED_RUNTIME_INPUT_REVIEW");
 const day=io.day(now),elapsed=io.dayElapsedMs(now);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isSafeInteger(elapsed)||elapsed<0||elapsed>=86400000)return out("UNIFIED_RUNTIME_DAY_CLOCK_REVIEW");
 const selected=io.atomic(()=>{
  if(!io.current(pin))return out("UNIFIED_RUNTIME_RELEASE_REQUIRED");
  let s=io.read();
  if(s&&(s.schema!==2||s.pin!==pin||!Number.isSafeInteger(s.turn)||s.turn<0||s.turn>=Number.MAX_SAFE_INTEGER||!s.retry||Object.keys(s.retry).some(k=>!wheel.includes(k)||!Number.isSafeInteger(s.retry[k])||s.retry[k]<0)||s.lease&&(!id(s.lease.id)||!wheel.includes(s.lease.lane)||!Number.isSafeInteger(s.lease.until)||s.lease.until<0)))return out("UNIFIED_RUNTIME_STATE_REVIEW");
  if(s?.lease&&s.lease.until>now)return out("UNIFIED_RUNTIME_BUSY");
  if(s&&(!s.allowance||!/^\d{4}-\d{2}-\d{2}$/.test(s.allowance.day)||!Number.isSafeInteger(s.allowance.chargedMs)||s.allowance.chargedMs<(s.lease?V6_UNIFIED_RESERVE_MS:0)||!Number.isSafeInteger(s.allowance.lastAt)||s.allowance.lastAt>now||s.allowance.day>day||typeof s.allowance.overrun!=="boolean"))return out("UNIFIED_RUNTIME_ALLOWANCE_REVIEW");
  if(!s)s={schema:2,pin,turn:0,retry:{},lease:null,allowance:{day,chargedMs:0,lastAt:now,overrun:false}};
  if(s.allowance.overrun)return out("UNIFIED_RUNTIME_ALLOWANCE_OVERRUN_REVIEW");
  const allowance=s.allowance.day===day?s.allowance:{day,chargedMs:s.lease?V6_UNIFIED_RESERVE_MS:0,lastAt:now,overrun:false};
  if(allowance.chargedMs+V6_UNIFIED_RESERVE_MS>V6_UNIFIED_DAILY_MS)return out("UNIFIED_RUNTIME_DAILY_ALLOWANCE",{chargedMs:allowance.chargedMs});
  if(allowance.chargedMs+V6_UNIFIED_RESERVE_MS>v6UnifiedPacedAllowance(elapsed))return out("UNIFIED_RUNTIME_PACED_ALLOWANCE",{chargedMs:allowance.chargedMs});
  // Never discard an interrupted operation or its journal; move the wheel
  // past its previous claim, and let that lane reconcile on its next turn.
  const manual=io.onDemand===true;
  // Manual work borrows the existing ADMISSION lease without advancing
  // the scheduled rotation. Respect cooldowns for all lanes it may use.
  const due=manual?(["DISCOVERY","METADATA","ADMISSION","AUTHOR"].every(k=>(s.retry[k]||0)<=now)?{lane:"ADMISSION",skip:0}:null):Array.from({length:wheel.length},(_,n)=>({lane:wheel[(s.turn+n)%wheel.length],skip:n})).find(x=>(s.retry[x.lane]||0)<=now);
  if(!due)return out("UNIFIED_RUNTIME_COOLDOWN");
  if(io.reserve(due.lane)!==true)return out("UNIFIED_RUNTIME_BUDGET_DEFERRED");
  const token=io.uuid();if(!id(token))throw Error("UNIFIED_RUNTIME_LEASE");
  if(!io.current(pin))return out("UNIFIED_RUNTIME_RELEASE_REQUIRED");
  if(s.turn+due.skip+1>=Number.MAX_SAFE_INTEGER)return out("UNIFIED_RUNTIME_STATE_REVIEW");
  const next={...s,allowance:{...allowance,chargedMs:allowance.chargedMs+V6_UNIFIED_RESERVE_MS,lastAt:now},turn:manual?s.turn:s.turn+due.skip+1,lease:{id:token,lane:due.lane,until:now+600000}};
  io.write(next);if(C(io.read())!==C(next))throw Error("UNIFIED_RUNTIME_CLAIM_READBACK");
  return {claim:next};
 });
 if(!selected.claim)return selected;
 const claim=selected.claim,lane=claim.lease.lane;
 let result;
 try{result=io.current(pin)?io.step(lane,claim):{status:"UNIFIED_RUNTIME_RELEASE_CHANGED"};}
 catch(e){result={status:e?.v5Deferred?"UNIFIED_RUNTIME_CHILD_DEFERRED":"UNIFIED_RUNTIME_CHILD_REVIEW",retryAt:Number(e?.retryAt)||0};}
 const status=typeof result?.status==="string"&&/^[A-Z][A-Z0-9_]{0,99}$/.test(result.status)?result.status:"UNIFIED_RUNTIME_CHILD_REVIEW";
 return io.atomic(()=>{
  const s=io.read();if(C(s)!==C(claim))return out("UNIFIED_RUNTIME_LEASE_CHANGED");
  const ended=io.now(),endDay=io.day(ended),retry=Number(result?.retryAt)||0;
  if(!Number.isSafeInteger(ended)||ended<now||!/^\d{4}-\d{2}-\d{2}$/.test(endDay)||endDay<day)return out("UNIFIED_RUNTIME_DAY_CLOCK_REVIEW"); // retain full claim
  const wait=Number.isSafeInteger(retry)&&retry>ended?retry:/DEFERRED|BUSY|REVIEW|REQUIRED|COOLDOWN/.test(status)?ended+60000:0;
  const durationMs=ended-now,charged=Math.max(10000,durationMs+5000),overrun=charged>V6_UNIFIED_RESERVE_MS;
  // If a run crosses midnight charge the entire completed cost to the new
  // day conservatively. Previous-day reservation was already enforced.
  const cost=endDay===day?s.allowance.chargedMs-V6_UNIFIED_RESERVE_MS+charged:charged;
  // Diagnostic is not authority. Atomically settle with existing wheel.
  let diagnostic=null;
  if(typeof io.telemetry==="function"){
   let rows=null;try{rows=io.telemetry();}catch(_){}
   diagnostic=v6UnifiedTelemetrySettle(s.telemetry,endDay,lane,rows,durationMs);
  }
  const next={...s,allowance:{day:endDay,chargedMs:cost,lastAt:ended,overrun},retry:{...s.retry,[lane]:wait},lease:null,...(diagnostic?{telemetry:diagnostic}:{})};io.write(next);if(C(io.read())!==C(next))throw Error("UNIFIED_RUNTIME_SETTLE_READBACK");
  return out(overrun?"UNIFIED_RUNTIME_ALLOWANCE_OVERRUN_REVIEW":io.current(pin)?"UNIFIED_RUNTIME_STEP_RECORDED":"UNIFIED_RUNTIME_RELEASE_CHANGED",{lane,childStatus:status,retryAt:wait,durationMs,chargedMs:cost,allowanceMs:V6_UNIFIED_DAILY_MS,...(io.onDemand===true&&result?.syncNow?{syncNow:result.syncNow}:{}),...(diagnostic?{logicalTelemetry:{schema:1,stageNames:V6_UNIFIED_TELEMETRY_STAGES,day:diagnostic.day,settled:diagnostic.settled,missing:diagnostic.missing,last:diagnostic.last,totals:diagnostic.totals,liveLatencyVerified:false}}:{})});
 });
}
/* Checkpoint identity and invocation authority are deliberately separate.
 * Lifecycle revisions, schedule stop/start, replacement clock IDs and
 * credential rotation must not discard a same-scope journal or restart
 * the elapsed allowance. All exact raw control bytes remain fenced by
 * controlCurrent throughout every invocation. A new scope, source,
 * policy, grant, receipt index or legacy roster still requires review. */
/* Historical acceptance is verified once per bounded invocation window.
 * Current authorization and live writer/source fences still run on every
 * mutation. No persisted cache, no preactivation reuse, no lease renewal
 * on a hit. A remote historical archive drift is detected by the next
 * full receipt read, at most 60s of reuse within this invocation. */
function createV6UnifiedHistoricalReceiptMemo(S,now){
 let memo=null;
 return (daily,a,receipts,g)=>{
  if(daily!==true)return a.verifyReleaseReceipts(receipts,g);
  const start=now(),pin=S.canonical([g,receipts]),current=()=>a.held()===true&&a.runtimeCurrent()===true&&a.releaseGrantCurrent(g)===true&&a.historicalAcceptanceCurrent?.(g)===true;
  if(!Number.isSafeInteger(start)||start<0||!current()||memo&&start<memo.startedAt){memo=null;return false;}
  if(memo?.pin===pin&&start-memo.startedAt<=60000){if(current())return true;memo=null;return false;}
  memo=null;
  if(a.verifyReleaseReceipts(receipts,g)!==true||!current())return false;
  const end=now();if(!Number.isSafeInteger(end)||end<start)return false;
  if(end-start<=60000)memo={pin,startedAt:start};
  return true;
 };
}
function v6UnifiedProofFresh(start,verified,now){
 return [start,verified,now].every(Number.isSafeInteger)&&start>=0&&start<=verified&&verified<=now&&now-start<=120000;
}
function v6WorkspaceControlValues(p,keys){
 const values=p.getProperties();
 return keys.map(k=>Object.hasOwn(values,k)?values[k]:null);
}
function v6WorkspaceControlsCurrent(p,keys,raw){
 const values=v6WorkspaceControlValues(p,keys);
 return values.length===raw.length&&values.every((v,i)=>v===raw[i]);
}
function v6UnifiedCheckpointPin(S,digest,writer,keys,raw){
 const C=S.canonical,required=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_GITHUB_TOKEN"];
 if(typeof writer!=="string"||!writer||!Array.isArray(keys)||!Array.isArray(raw)||keys.length!==raw.length||new Set(keys).size!==keys.length||required.some(k=>!keys.includes(k)))throw Error("UNIFIED_RUNTIME_CHECKPOINT_INPUT");
 // Release receipts can be independently refreshed without changing the
 // work identity. Keep the exact raw grant/evidence/index in controlCurrent
 // for every invocation and every mutation. Only scheduling checkpoints
 // omit the changing receipt commitments, never source or scope identity.
 const rk=["NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"],has=rk.map(k=>keys.includes(k)),releaseSet=has.every(Boolean);
 let releaseIdentity=null,indexIdentity=null;
 if(releaseSet){
  const [g,e,idx]=rk.map(k=>JSON.parse(raw[keys.indexOf(k)]||"null")),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
  const cfg=JSON.parse(raw[keys.indexOf("NOVEL_V6_RUNTIME_CONFIG")]||"null"),folder=cfg?.bindings?.transfer?.folderId;
  if(!g||!e||!idx||g.schema!==1||g.mode!=="WORKSPACE_AUTHOR_RELEASE_V1"||g.ownerApproved!==true||g.writerId!==writer||g.repository!=="Secileya/Novel"||g.ref!=="main"||!H(g.evidenceSha256)||g.evidenceSha256!==digest(C(e)))throw Error("UNIFIED_RUNTIME_CHECKPOINT_RELEASE");
  const {seal,evidenceSha256,...identity}=g;
  if(!H(seal)||seal!==digest(C({...identity,evidenceSha256}))||!v6WorkspaceReleaseReceiptIndexValid(S,digest,idx,g,folder)||!e.receipts||C(Object.keys(e.receipts).sort())!==C(v6WorkspaceReleaseGates().slice().sort())||v6WorkspaceReleaseGates().some(k=>e.receipts[k]!==idx.entries[k].sha256))throw Error("UNIFIED_RUNTIME_CHECKPOINT_RELEASE");
  const {seal:indexSeal,entries,...indexBody}=idx;
  releaseIdentity=identity;indexIdentity=indexBody;
 }
 const items=keys.map((k,i)=>{
  const v=raw[i];
  if(releaseSet&&k===rk[0])return [k,releaseIdentity];
  if(releaseSet&&k===rk[1])return [k,"BOUND_BY_CURRENT_RELEASE_GRANT"];
  if(releaseSet&&k===rk[2])return [k,indexIdentity];
  if(k==="NOVEL_V6_RUNTIME_CONFIG"){
   const c=JSON.parse(v||"null");
   if(!c||c.writerId!==writer||c.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.publicWritesEnabled!==false||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<1||typeof c.enabled!=="boolean"||c.scheduleApproved!==c.enabled)throw Error("UNIFIED_RUNTIME_CHECKPOINT_CONFIG");
   const {revision,enabled,scheduleApproved,unifiedAcceptance,...identity}=c;return [k,identity];
  }
  if(k==="NOVEL_V6_WORKSPACE_WRITER_ROSTER"){
   const r=JSON.parse(v||"null");
   if(!r||r.writerId!==writer||r.schema!==1||r.mode!=="WORKSPACE_WRITER_ROSTER_V1"||r.ownerApproved!==true||typeof r.seal!=="string"||!Array.isArray(r.legacy)||r.triggerId!==null&&(typeof r.triggerId!=="string"||!r.triggerId))throw Error("UNIFIED_RUNTIME_CHECKPOINT_ROSTER");
   const {seal,triggerId,...identity}=r;if(seal!==digest(C({...identity,triggerId})))throw Error("UNIFIED_RUNTIME_CHECKPOINT_ROSTER_SEAL");
   return [k,identity];
  }
  if(k==="NOVEL_V6_GITHUB_TOKEN"){
   if(typeof v!=="string"||!v)throw Error("UNIFIED_RUNTIME_CHECKPOINT_AUTH");
   return [k,"PRESENT"]; // token never grants authority or changes identity
  }
  return [k,v];
 });
 return digest(C(["UNIFIED_CHECKPOINT_IDENTITY_V1",writer,items]));
}
// A successful durable author phase need not wait another complete
// wheel rotation. Reuse the actual fair author selector and shared
// budget; each invocation still rechecks current scope and each mutation
// still obtains the independent full release proof at its boundary.
function runV6UnifiedAuthorBatch(io,limit=3){
 if(!Number.isSafeInteger(limit)||limit<1||limit>3)throw Error("UNIFIED_AUTHOR_BATCH_LIMIT");
 const progress=new Set(["AUTHOR_TRANSACTION_PREPARED","AUTHOR_TRANSACTION_PENDING_RECORDED","AUTHOR_TRANSACTION_READBACK_RECORDED"]),results=[];
 let last=null;
 const finish=(status,retryAt=0)=>({...last,status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,authorBatch:{steps:results.length,limit,phases:results},retryAt});
 for(let i=0;i<limit;i++){
  if(!io.current())return finish("UNIFIED_AUTHOR_BATCH_CONTROL_CHANGED");
  try{
   if(io.reserve()!==true)return finish("UNIFIED_AUTHOR_BATCH_DEFERRED");
   last=io.step();
  }catch(e){if(e?.v5Deferred)return finish("UNIFIED_AUTHOR_BATCH_DEFERRED",Number(e.retryAt)||0);throw e;}
  if(last?.status!=="AUTHOR_WORK_STEP_RECORDED")return finish(last?.status||"UNIFIED_AUTHOR_BATCH_REVIEW",Number(last?.retryAt)||0);
  if(!progress.has(last.childStatus))return finish(last.status,Number(last.retryAt)||0);
  results.push(last.childStatus);
  if(!io.current())return finish("UNIFIED_AUTHOR_BATCH_CONTROL_CHANGED");
  if(last.retryAt>0)break;
 }
 return finish(last?.status||"UNIFIED_AUTHOR_BATCH_REVIEW",Number(last?.retryAt)||0);
}
function testV6UnifiedCheckpointAndAuthorBatch(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical,digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},writer="writer",keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE"],cfg={writerId:writer,workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",revision:4,enabled:true,scheduleApproved:true,publicWritesEnabled:false,isolated:true,bindings:{git:{repository:"Secileya/Novel",branch:"main"}}},rb={schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:writer,legacy:[{writerId:"old",stoppedStateSha256:"state"}],triggerId:"t1"},roster=b=>({...b,seal:digest(C(b))}),raw=[JSON.stringify(cfg),JSON.stringify(roster(rb)),"token1","sealed evidence"],pin=x=>v6UnifiedCheckpointPin(S,digest,writer,keys,x),base=pin(raw),fails=f=>{try{f();return false}catch(_){return true}};
 let propCalls=0,propsData={a:"old",b:""},prop={getProperties:()=>{propCalls++;return {...propsData};}},propKeys=["a","b","missing"],propPin=v6WorkspaceControlValues(prop,propKeys);
 ok("one fresh property snapshot pins all controls including absent and empty",propCalls===1&&C(propPin)===C(["old","",null]));
 ok("one fresh snapshot per live check",v6WorkspaceControlsCurrent(prop,propKeys,propPin)&&propCalls===2);
 propsData.missing="";ok("new empty property differs from absent",!v6WorkspaceControlsCurrent(prop,propKeys,propPin)&&propCalls===3);
 delete propsData.missing;propsData.a="revoked";ok("changed control detected without cached authorization",!v6WorkspaceControlsCurrent(prop,propKeys,propPin)&&propCalls===4);
 ok("proof lease ages from start not completion",v6UnifiedProofFresh(1000,110000,121000)&&!v6UnifiedProofFresh(1000,110000,121001)&&!v6UnifiedProofFresh(1000,999,1000)&&!v6UnifiedProofFresh(1000,110000,109999));
 const paused=[JSON.stringify({...cfg,revision:5,enabled:false,scheduleApproved:false}),JSON.stringify(roster({...rb,triggerId:null})),"token2",raw[3]];
 const resumed=[JSON.stringify({...cfg,revision:6}),JSON.stringify(roster({...rb,triggerId:"t2"})),"token3",raw[3]];
 ok("same scope pause and new exact clock preserve checkpoint identity",pin(paused)===base&&pin(resumed)===base);
 ok("exact raw control still changes across pause",C(paused)!==C(raw));
 ok("different grant evidence or legacy stopped state changes pin",pin([...raw.slice(0,3),"different evidence"])!==base&&pin([raw[0],JSON.stringify(roster({...rb,legacy:[{writerId:"old",stoppedStateSha256:"other"}]})),...raw.slice(2)])!==base);
 ok("public write mode and unsealed roster never normalize",fails(()=>pin([JSON.stringify({...cfg,publicWritesEnabled:true}),...raw.slice(1)]))&&fails(()=>pin([raw[0],JSON.stringify({...roster(rb),triggerId:"unsealed"}),...raw.slice(2)])));
 // Actual complete release identity: new independent receipt set keeps
 // work cursor, while changed source/scope or inconsistent proof holds.
 const H=x=>x.repeat(64),releaseKeys=keys.slice(0,3).concat("NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"),cfg2={...cfg,bindings:{...cfg.bindings,transfer:{folderId:"private"}}},signed=b=>({...b,seal:digest(C(b))});
 function releaseRaw(ch,source=H("a"),scope=H("b")){
  const entries=Object.fromEntries(v6WorkspaceReleaseGates().map((k,i)=>[k,{objectId:"receipt"+i+ch,version:"1",bytes:100,sha256:digest(k+ch)}])),e={activation:{phase:"PRODUCTION_ACTIVATE"},receipts:Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,v.sha256]))},g=signed({schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:writer,workspaceRootId:"root",binding:H("c"),policyPin:H("d"),scopeSeal:scope,sourceSha256:source,evidenceSha256:digest(C(e))}),idx=signed({schema:1,mode:"WORKSPACE_RELEASE_RECEIPT_INDEX_V1",ownerApproved:true,writerId:writer,folderId:"private",workspaceRootId:"root",binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,sourceSha256:g.sourceSha256,entries});
  return [JSON.stringify(cfg2),raw[1],raw[2],JSON.stringify(g),JSON.stringify(e),JSON.stringify(idx)];
 }
 const completePin=x=>v6UnifiedCheckpointPin(S,digest,writer,releaseKeys,x),a1=releaseRaw("1"),a2=releaseRaw("2");
 ok("same scope independently refreshed seven receipts preserve work checkpoint",completePin(a1)===completePin(a2)&&C(a1)!==C(a2));
 ok("new source or write scope remains a new work identity",completePin(releaseRaw("2",H("f")))!==completePin(a1)&&completePin(releaseRaw("2",H("a"),H("f")))!==completePin(a1));
 ok("mixed grant and receipt index cannot normalize",fails(()=>completePin([...a1.slice(0,5),a2[5]]))&&fails(()=>completePin([...a1.slice(0,4),a2[4],a1[5]])));
 let live=true,budget=true,events=[],answers=[],calls=0;
 const io={current:()=>live,reserve:()=>budget,step:()=>{calls++;const q=answers.shift()||"AUTHOR_TRANSACTION_READBACK_RECORDED";events.push(q);return {status:"AUTHOR_WORK_STEP_RECORDED",childStatus:q};}};
 answers=["AUTHOR_TRANSACTION_PREPARED","AUTHOR_TRANSACTION_PENDING_RECORDED","AUTHOR_TRANSACTION_READBACK_RECORDED"];
 const result=runV6UnifiedAuthorBatch(io);ok("three durable stages share one bounded author turn",result.authorBatch.steps===3&&calls===3&&result.authorBatch.phases.join(",")===events.join(","));
 calls=0;answers=["AUTHOR_TRANSACTION_PENDING_REVIEW"];ok("unknown pending result never loops or resends",runV6UnifiedAuthorBatch(io).authorBatch.steps===0&&calls===1);
 calls=0;answers=["AUTHOR_TRANSACTION_PREPARED"];io.step=()=>{calls++;budget=false;return {status:"AUTHOR_WORK_STEP_RECORDED",childStatus:"AUTHOR_TRANSACTION_PREPARED"};};ok("second stage budget held without undoing first",runV6UnifiedAuthorBatch(io).status==="UNIFIED_AUTHOR_BATCH_DEFERRED"&&calls===1);
 budget=true;calls=0;io.step=()=>{calls++;live=false;return {status:"AUTHOR_WORK_STEP_RECORDED",childStatus:"AUTHOR_TRANSACTION_PENDING_RECORDED"};};ok("revocation after durable pending blocks next stage",runV6UnifiedAuthorBatch(io).status==="UNIFIED_AUTHOR_BATCH_CONTROL_CHANGED"&&calls===1);
 live=true;calls=0;io.step=()=>{calls++;throw Object.assign(Error("private"),{v5Deferred:true,retryAt:7000});};ok("provider cooldown preserved",runV6UnifiedAuthorBatch(io).retryAt===7000&&calls===1);
 return a;
}

/* Internal candidate: requires an externally established release observer.
 * The public scheduled handler still fails closed for unified mode until
 * the actual observer, cloud acceptance and final release are installed.
 * No code here mints or installs grants/triggers or resumes legacy jobs.
 */
function novelV6UnifiedWorkspaceRuntimeStep_(observer,onDemand=false){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_FOLDER_CREATE_GRANT","NOVEL_V6_WORKSPACE_GITHUB_READING_GRANT","NOVEL_V6_GITHUB_READING_BINDING"],raw=v6WorkspaceControlValues(p,keys),cfg=JSON.parse(raw[0]||"null"),inv=JSON.parse(raw[1]||"null"),readGrant=JSON.parse(raw[2]||"null"),grant=JSON.parse(raw[3]||"null"),release=JSON.parse(raw[6]||"null"),writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false});
 if(!v6WorkspaceObserverContractPresent(observer)||!cfg||!inv||!readGrant||!grant||!release||novelV5ActiveBudget_)return out("UNIFIED_RUNTIME_OBSERVER_REQUIRED");
 const C=S.canonical,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),root=readGrant.workspaceRoot,t=cfg.bindings?.transfer,z=cfg.bindings?.placement,g=cfg.bindings?.git;
 if(!root||!t||!z||!g||![t.maxBytes,z.maxBytes,g.maxBytes].every(x=>Number.isSafeInteger(x)&&x>0))return out("UNIFIED_RUNTIME_BINDINGS_REQUIRED");
 const pin=v6UnifiedCheckpointPin(S,digest,writer,keys,raw),controlCurrent=()=>observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw),runtime={mode:"UNIFIED_WORKSPACE_V1",writerId:writer,binding:release.binding,policyPin:release.policyPin,workspaceRoot:root,readGrant,privateFolderIds:[t.folderId,t.journalFolderId,inv.folderId],current:controlCurrent};
 if(!v6WorkspaceContextMode(cfg,writer,runtime)||!v6WorkspaceQueueReadGrant(S,digest,writer,{binding:release.binding,workspaceRoot:root},readGrant)||!v6WorkspaceDispatchScopeGrant(S,{digest,scopeCurrent:x=>controlCurrent()&&x.writerId===writer},{binding:release.binding,policyPin:release.policyPin,workspaceRoot:root},grant)||release.scopeSeal!==grant.seal||release.workspaceRootId!==root.writeRootId)return out("UNIFIED_RUNTIME_SCOPE_REQUIRED");
 const retry="NOVEL_V6_UNIFIED_RUNTIME_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:280,drive:260,blob:180},v6SharedBudget64(p));
 runtime.budget=budget;
 const telemetry=createV6UnifiedTelemetry(()=>Date.now(),()=>budget.counts()),measure=(stage,fn)=>telemetry.measure(stage,fn);
 let held=false,claimActive=false,claimCurrent=()=>true;
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("UNIFIED_RUNTIME_BUSY");held=true;try{return fn();}finally{held=false;l.releaseLock();}};
 const b={mode:"AUTHOR_MAIN_CANDIDATE",productionTarget:true,repository:"Secileya/Novel",ref:"main",writerId:writer,binding:release.binding,policyPin:release.policyPin,rootId:root.writeRootId,workspaceRoot:root,journalFolderId:t.journalFolderId,versions:{scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,maxBytes:Math.min(4*1024*1024,t.maxBytes,z.maxBytes,g.maxBytes)},excludedIds:v6RuntimeExcludedIds(cfg.bindings,inv,p)};
 const verifyHistoricalReceipts=createV6UnifiedHistoricalReceiptMemo(S,()=>Date.now());
 const authority=(isHeld=()=>held)=>{
  const a=novelV6WorkspaceReleaseAuthority_({...b.versions,journalFolderId:t.journalFolderId},budget,{...observer,held:isHeld,runtimeCurrent:()=>controlCurrent()&&claimCurrent()&&(!claimActive||runtime.current())},observer.dailyActivated===true);
  return {...a,verifyReleaseReceipts:(receipts,g)=>measure("RELEASE_RECEIPTS",()=>verifyHistoricalReceipts(observer.dailyActivated===true,a,receipts,g)),liveReleaseState:(...args)=>measure("RELEASE_LIVE",()=>a.liveReleaseState(...args))};
 };
 runtime.excludedIds=b.excludedIds;runtime.controlPin=pin;
 // Activated runtime revalidates the pinned historical receipts and the
 // current writer/source state before work. First activation still needs
 // independent history replay; each mutation retains its live fence.
 const probe={writerId:writer,binding:b.binding,policyPin:b.policyPin,scopeSeal:grant.seal};
 let verifiedAt=null,proofStartedAt=null,probeAuthority=null;runtime.releaseLeaseCurrent=()=>verifiedAt!==null&&controlCurrent()&&claimCurrent()&&v6UnifiedProofFresh(proofStartedAt,verifiedAt,Date.now());
 runtime.releaseForFolder=isHeld=>measure("MUTATION_FOLDER",()=>runtime.releaseLeaseCurrent()&&v6WorkspaceAuthorReleaseCurrent(S,authority(isHeld),probe));
 runtime.releaseForReading=isHeld=>measure("MUTATION_READING",()=>runtime.current()&&v6WorkspaceAuthorReleaseCurrent(S,authority(isHeld),probe)&&runtime.current());
 runtime.current=runtime.releaseLeaseCurrent;
 const key="NOVEL_V6_UNIFIED_RUNTIME_WHEEL",metadataKey="NOVEL_V6_WORKSPACE_COORDINATOR",maintenanceKey="NOVEL_V6_UNIFIED_MAINTENANCE",read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,s)=>{const v=JSON.stringify(s);p.setProperty(k,v);if(p.getProperty(k)!==v)throw Error("UNIFIED_RUNTIME_STATE_READBACK");};
 function dispatchPreview(withNotice=true){return novelV6WorkspaceQueueContext_((S,io)=>{
  const preview=measure("PREVIEW",()=>runV6WorkspaceDispatchPreview(S,io,1));
  if(!["WORKSPACE_DISPATCH_PREVIEW_RECORDED","WORKSPACE_DISPATCH_PREVIEW_IDLE"].includes(preview.status))return preview;
  const authorPromotion=measure("PROMOTION",()=>runV6WorkspaceAuthorPromotion(S,io,1)),privateHold=measure("PRIVATE_HOLD",()=>runV6WorkspacePrivateHoldPreservation(S,io,1));
  if(privateHold.requeued===true)return {...preview,status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED",requeued:true,authorPromotion,privateHold};
  const authorAdmission=measure("ADMIT",()=>runV6WorkspaceAuthorAdmission(S,io,1));
  if(authorAdmission.requeued===true)return {...preview,status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED",requeued:true,authorPromotion,privateHold,authorAdmission};
  let notice={status:"WORKSPACE_NOTICE_NOT_SCHEDULED"};if(withNotice)try{notice=measure("NOTICE",()=>io.recordNotice(v6WorkspaceNoticeCounts(S,io,io.catalog())));}catch(e){notice={status:"WORKSPACE_NOTICE_REVIEW"};}
  return {...preview,authorPromotion,privateHold,authorAdmission,notice};
 },false,runtime);}
 function metaStep(stage){return measure(stage,()=>metaChild(stage));}
 function metaChild(stage){
  if(["USER","SHARED","VISIBLE"].includes(stage))return novelV6WorkspaceMetadataStep_(stage,runtime);
  if(stage==="PAIR")return novelV6WorkspacePairDiscovery_(false,runtime);
  if(stage==="EXCEPTION")return novelV6WorkspaceExceptionCatalogStep_(runtime);
  if(stage==="QUEUE")return novelV6WorkspaceQueueContext_((S,io)=>runV6WorkspaceQueue(S,io,1),false,runtime);
  if(stage==="IDENTITY")return novelV6WorkspaceQueueContext_((S,io)=>reviewV6WorkspaceIdentities(S,io,1),false,runtime);
  if(stage==="FOLDER")return novelV6WorkspaceQueueContext_(previewV6WorkspaceFolders,false,runtime);
  if(stage==="FOLDER_PROBE")return novelV6WorkspaceQueueContext_(runV6WorkspaceFolderWriter,false,runtime);
  if(stage==="DISPATCH_PREVIEW")return dispatchPreview();
  throw Error("UNIFIED_RUNTIME_METADATA_STAGE");
 }
 function metadataBatch(recovery=null){
  let hint=recovery;
  return runV6UnifiedMetadataBatch({current:runtime.current,reserve:()=>{budget.reserve({fetch:16,drive:16,blob:8},10000);return true;},step:()=>{
   const requested=hint;hint=null;
   return runV6WorkspaceCoordinator({pin:()=>pin,now:()=>Date.now(),uuid:()=>Utilities.getUuid(),current:x=>x===pin&&runtime.current(),atomic,read:()=>read(metadataKey),write:s=>write(metadataKey,s),step:metaStep,independentMaintenance:true,admissionRecoveryStage:requested});
  }});
 }
 function authorBatch(){return measure("AUTHOR",()=>runV6UnifiedAuthorBatch({current:runtime.releaseLeaseCurrent,reserve:()=>{budget.reserve({fetch:80,drive:24,blob:12},12000);return true;},step:()=>atomic(()=>{
   const selected=(i,g)=>held&&runtime.releaseLeaseCurrent()&&probeAuthority?.runtimeCurrent()===true&&probeAuthority.releaseGrantCurrent(g)===true&&i.writerId===probe.writerId&&i.binding===probe.binding&&i.policyPin===probe.policyPin&&i.scopeSeal===probe.scopeSeal&&g.seal===release.seal;
   novelV5ActiveBudget_=budget;try{return novelV6WorkspaceAuthorWorkStep_(b,budget,authority(),selected,(i,g,e)=>selected(i,g)&&Number.isSafeInteger(proofStartedAt)&&C(e)===C(probeAuthority.releaseEvidence())?proofStartedAt:null);}finally{novelV5ActiveBudget_=null;}
  })}));}
 function step(lane,claim){
  claimCurrent=()=>C(read(key))===C(claim);
  if(!controlCurrent()||!claimCurrent())return out("UNIFIED_RUNTIME_RELEASE_CHANGED");
  // The independent seven-gate probe is itself provider work. Perform it
  // only after durable elapsed reservation and include it in the same budget.
  novelV5ActiveBudget_=budget;
  let approved=false;
  try{approved=measure("RELEASE_PROBE",()=>atomic(()=>{proofStartedAt=Date.now();probeAuthority=authority();return v6WorkspaceAuthorReleaseCurrent(S,probeAuthority,probe);}));}finally{novelV5ActiveBudget_=null;}
  if(!approved||!controlCurrent()||!claimCurrent())return out("UNIFIED_RUNTIME_RELEASE_REQUIRED");
  verifiedAt=Date.now();if(!v6UnifiedProofFresh(proofStartedAt,verifiedAt,verifiedAt))return out("UNIFIED_RUNTIME_RELEASE_REQUIRED");runtime.current=runtime.releaseLeaseCurrent;claimActive=true;
  if(onDemand===true)return runV6UnifiedSyncNow({current:runtime.current,reserve:()=>{budget.reserve({fetch:16,drive:16,blob:8},10000);return true;},discovery:()=>metaStep("USER"),metadata:()=>metadataBatch(),admission:()=>measure("ADMISSION",()=>dispatchPreview(false)),recover:metadataBatch,author:authorBatch});
  if(lane==="METADATA")return metadataBatch();
  if(lane==="ADMISSION")return measure("ADMISSION",()=>runV6UnifiedAdmissionTurn({current:runtime.current,preview:()=>dispatchPreview(false),recover:metadataBatch}));
  if(lane==="DISCOVERY")return metaStep("USER");
  if(lane==="EXCEPTION")return runV6UnifiedMaintenanceBatch(S,{pin:()=>pin,current:runtime.current,now:()=>Date.now(),atomic,read:()=>read(maintenanceKey),write:s=>write(maintenanceKey,s),reserve:()=>{budget.reserve({fetch:16,drive:16,blob:8},10000);return true;},step:metaStep});
  if(lane==="AUTHOR")return authorBatch();
  // Folder mutation needs separate grant and fresh release at its provider boundary.
  if(lane==="FOLDER")return metaStep("FOLDER_PROBE");
  if(lane==="READING")return measure("READING",()=>{
   novelV5ActiveBudget_=budget;try{return v6UnifiedReadingMode(cfg,claim.turn)==="FAMILY"?novelV6WorkspaceActiveFamilyGenerationStep_(cfg,budget,runtime):novelV6WorkspaceGithubReadingLane_(cfg,budget,runtime,atomic);}finally{novelV5ActiveBudget_=null;}
  });
  return out("UNIFIED_RUNTIME_UNKNOWN_LANE");
 }
 try{return runV6UnifiedWorkspaceWheel(S,{onDemand:onDemand===true,pin:()=>pin,now:()=>Date.now(),uuid:()=>Utilities.getUuid(),current:x=>x===pin&&controlCurrent(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),dayElapsedMs:t=>v6LocalDayElapsed08(Utilities.formatDate(new Date(t),"Asia/Taipei","HH:mm:ss.SSS")),atomic,read:()=>read(key),write:s=>write(key,s),reserve:()=>{budget.reserve({fetch:32,drive:24,blob:10},12000);return true;},step:(lane,claim)=>measure("OTHER",()=>step(lane,claim)),telemetry:telemetry.snapshot});}
 catch(e){return out(e?.v5Deferred?"UNIFIED_RUNTIME_BUDGET_DEFERRED":"UNIFIED_RUNTIME_REVIEW");}
}
function testV6UnifiedWorkspaceWheel(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},H="a".repeat(64),clone=x=>JSON.parse(JSON.stringify(x));
 // The production authority closure uses this exact memo. Count actual full
 // reader calls while the current live fence is deliberately NOT memoized.
 {let t=1000,calls=0,active=true,held=true,history=true,pass=true;const g={seal:H},r={W4:H},a={held:()=>held,runtimeCurrent:()=>active,releaseGrantCurrent:()=>active,historicalAcceptanceCurrent:()=>history,verifyReleaseReceipts:()=>{calls++;return pass;}},memo=createV6UnifiedHistoricalReceiptMemo(S,()=>t);
  ok("daily receipt memo first checks actual historical reader",memo(true,a,r,g)&&calls===1);
  ok("same tick four mutations reuse history without new downloads",Array.from({length:4},()=>memo(true,a,r,g)).every(Boolean)&&calls===1);
  active=false;ok("revoked current controls cannot inherit history",!memo(true,a,r,g)&&calls===1);active=true;
  ok("after revoked controls full history must revalidate",memo(true,a,r,g)&&calls===2);
  held=false;ok("lost lock cannot inherit history",!memo(true,a,r,g)&&calls===2);held=true;
  history=false;ok("changed acceptance pin cannot inherit history",!memo(true,a,r,g)&&calls===2);history=true;
  ok("restored current acceptance starts with full read",memo(true,a,r,g)&&calls===3);
  t+=60001;pass=false;ok("expired historical proof detects archive drift and fails closed",!memo(true,a,r,g)&&calls===4);pass=true;
  ok("failed reader never memoized",memo(true,a,r,g)&&calls===5);
  ok("changed receipt set does not use old proof",memo(true,a,{W4:"b".repeat(64)},g)&&calls===6);
  t--;ok("clock regression invalidates receipt reuse",!memo(true,a,{W4:"b".repeat(64)},g)&&calls===6);t++;
  ok("preactivation and standalone calls never reuse history",memo(false,a,r,g)&&memo(false,a,r,g)&&calls===8);
  const newTick=createV6UnifiedHistoricalReceiptMemo(S,()=>t);ok("new invocation always reads actual history",newTick(true,a,r,g)&&calls===9);
 }
 let disk=null,now=1000,seq=0,active=true,locked=false,capacity=true,events=[],result=null;
 const io={pin:()=>H,now:()=>now,day:()=>"2026-12-15",dayElapsedMs:()=>43200000,uuid:()=>"lease"+(++seq),current:k=>active&&k===H,atomic:fn=>{if(locked)throw Error("nested");locked=true;try{return fn();}finally{locked=false;}},read:()=>clone(disk),write:x=>{if(!locked)throw Error("outside lock");disk=clone(x);},reserve:()=>capacity,step:k=>{if(locked)throw Error("outer lock held");events.push(k);return result||{status:"STEP_OK"};}},step=()=>runV6UnifiedWorkspaceWheel(S,io);
 // Exercise the actual public owner entry without pretending a deployed
 // API executable or remote AI access exists.
 {
  let cfg=null,authorized=false,calls=0,requested=null;const props={getScriptProperties:()=>({getProperty:()=>JSON.stringify(cfg)})};
  const manual=new Function("PropertiesService","novelV6WorkspaceScheduledObserver_","novelV6UnifiedWorkspaceRuntimeStep_",novelV6SyncNow.toString()+"\nreturn novelV6SyncNow;")(props,()=>authorized?{dailyActivated:true}:null,(observer,x)=>{calls++;requested=x;return {status:"ENGINE_SPY"};});
  ok("manual entry cannot run legacy or unconfigured runtime",manual().status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED"&&calls===0);
  cfg={workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",enabled:false,scheduleApproved:true,unifiedAcceptance:{}};authorized=true;
  ok("manual entry cannot resume a paused writer",manual().status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED"&&calls===0);
  cfg.enabled=true;authorized=false;ok("manual entry needs same real owner observer",manual().status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED"&&calls===0);
  authorized=true;ok("manual public entry routes into same runtime with explicit request",manual().status==="ENGINE_SPY"&&calls===1&&requested===true);
 }
 // One manual request shares the actual claim, state, allowance and
 // current provider lanes. It cannot skip a live lease or scheduled cooldown.
 {
  let state=null,t=1000,serial=0,live=true,budget=true,turns=[],phase=[],mode="OK";
  const discovery=()=>{phase.push("DISCOVERY");return {status:"NO_CHANGE",phase:"LIVE",metadataCoverage:"USER_SCOPE_LIST_AND_REPLAY_COMPLETE"};};
  const metadata=()=>{phase.push("METADATA");if(mode==="REVOKED")live=false;return {status:"WORKSPACE_COORDINATOR_STEP_RECORDED",metadataBatch:{steps:4}};};
  const admission=()=>{phase.push("ADMISSION");return {status:mode==="STALE"?"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED":"WORKSPACE_DISPATCH_PREVIEW_RECORDED",authorAdmission:{admitted:1},authorPromotion:{promoted:phase.length===5?1:0}};};
  const author=()=>{phase.push("AUTHOR");return {status:"AUTHOR_WORK_STEP_RECORDED",authorBatch:{steps:3,phases:["AUTHOR_TRANSACTION_PREPARED","AUTHOR_TRANSACTION_PENDING_RECORDED","AUTHOR_TRANSACTION_READBACK_RECORDED"]}};};
  const m={pin:()=>H,now:()=>t,day:()=>"2026-12-15",dayElapsedMs:()=>43200000,uuid:()=>"manual"+(++serial),current:()=>live,atomic:f=>f(),read:()=>clone(state),write:x=>{state=clone(x);},reserve:()=>budget,onDemand:true,step:(lane,claim)=>{turns.push(lane);return runV6UnifiedSyncNow({current:()=>live&&C(state)===C(claim),reserve:x=>budget&&!(mode==="BUDGET"&&x==="AUTHOR"),discovery,metadata,admission,author});}},run=()=>runV6UnifiedWorkspaceWheel(S,m);
  const first=run();ok("one owner request executes discovery metadata admission author and promotion in same lease",first.childStatus==="UNIFIED_SYNC_NOW_PROGRESS_RECORDED"&&phase.join(",")==="DISCOVERY,METADATA,ADMISSION,AUTHOR,ADMISSION"&&first.syncNow.stages[3].steps===3&&first.syncNow.stages[4].promoted===1&&!first.syncNow.completeScopeVerified);
  ok("manual request preserves scheduled turn and charges actual shared allowance",state.turn===0&&state.allowance.chargedMs===10000&&!state.lease&&turns[0]==="ADMISSION");
  m.onDemand=false;m.step=k=>{turns.push(k);return {status:"STEP_OK"};};ok("same wheel immediately resumes next ordinary lane",run().lane==="AUTHOR"&&state.turn===1);m.onDemand=true;
  m.step=(lane,claim)=>runV6UnifiedSyncNow({current:()=>live&&C(state)===C(claim),reserve:x=>budget&&!(mode==="BUDGET"&&x==="AUTHOR"),discovery,metadata,admission,author});
  state.lease={id:"active",lane:"AUTHOR",until:t+100};state.allowance.chargedMs+=V6_UNIFIED_RESERVE_MS;phase=[];ok("manual cannot overlap active scheduled writer",run().status==="UNIFIED_RUNTIME_BUSY"&&!phase.length);
  state.lease=null;state.allowance.chargedMs-=V6_UNIFIED_RESERVE_MS;state.retry.AUTHOR=t+100;ok("manual cannot bypass existing author cooldown",run().status==="UNIFIED_RUNTIME_COOLDOWN"&&!phase.length);delete state.retry.AUTHOR;
  mode="STALE";const stale=run();ok("stale admission ends manual pass before author writes",stale.childStatus==="UNIFIED_SYNC_NOW_CONTINUATION_REQUIRED"&&phase.join(",")==="DISCOVERY,METADATA,ADMISSION");
  // A stale candidate must not require waiting for the scheduled admission
  // lane: request the same bounded recovery, then recheck exactly once.
  {
   let events=[],attempts=0,revoked=false,kind="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED";
   const x={current:()=>!revoked,reserve:()=>true,discovery,metadata,admission:()=>{events.push("ADMISSION");attempts++;return {status:attempts===1?kind:"WORKSPACE_DISPATCH_PREVIEW_IDLE"};},author:()=>{events.push("AUTHOR");return {status:"AUTHOR_WORK_IDLE"};},recover:stage=>{events.push(stage);return {status:"WORKSPACE_COORDINATOR_STEP_RECORDED",metadataBatch:{steps:2}};}};
   const good=runV6UnifiedSyncNow(x);ok("manual stale queue recovers and admits in the same bounded pass",good.status==="UNIFIED_SYNC_NOW_PROGRESS_RECORDED"&&events.join(",")==="ADMISSION,QUEUE,ADMISSION,AUTHOR,ADMISSION"&&good.syncNow.stages.some(r=>r.stage==="RECOVERY"&&r.recoveryStage==="QUEUE"));
   attempts=0;events=[];kind="WORKSPACE_QUEUE_CATALOG_STALE";x.admission=()=>{attempts++;return {status:kind};};ok("manual still-stale recovery stops after one retry before author",runV6UnifiedSyncNow(x).status==="UNIFIED_SYNC_NOW_CONTINUATION_REQUIRED"&&attempts===2&&events.join(",")==="USER");
   attempts=0;events=[];x.recover=()=>{revoked=true;return {status:"WORKSPACE_COORDINATOR_STEP_RECORDED"};};ok("manual revoke in recovery prevents retry and author",runV6UnifiedSyncNow(x).status==="UNIFIED_SYNC_NOW_CONTROL_CHANGED"&&attempts===1);
   revoked=false;attempts=0;x.reserve=stage=>stage!=="RECOVERY";ok("manual recovery uses same budget",runV6UnifiedSyncNow(x).status==="UNIFIED_SYNC_NOW_DEFERRED"&&attempts===1);
  }
  t+=60001;phase=[];mode="BUDGET";const def=run();ok("manual budget refusal retains prior checkpoints and no author dispatch",def.childStatus==="UNIFIED_SYNC_NOW_DEFERRED"&&def.syncNow.stages.length===3&&!phase.includes("AUTHOR"));
  t+=60001;phase=[];mode="REVOKED";const rev=run();ok("revocation after metadata stops manual entry before writes",rev.status==="UNIFIED_RUNTIME_RELEASE_CHANGED"&&!phase.includes("AUTHOR")&&!state.lease);
 }
 active=false;ok("no release means no work claim",step().status==="UNIFIED_RUNTIME_RELEASE_REQUIRED"&&!disk);active=true;
 capacity=false;ok("budget refusal not charged as work",step().status==="UNIFIED_RUNTIME_BUDGET_DEFERRED"&&!disk);capacity=true;
 ok("approved family and Git reading retain one slot each per full wheel",v6UnifiedReadingMode({familyGenerationApproved04:true},5)==="GITHUB"&&v6UnifiedReadingMode({familyGenerationApproved04:true},11)==="FAMILY"&&v6UnifiedReadingMode({familyGenerationApproved04:true},23)==="FAMILY");
 ok("unapproved family never displaces Git reading",v6UnifiedReadingMode({},11)==="GITHUB"&&v6UnifiedReadingMode({familyGenerationApproved04:false},23)==="GITHUB");
 ok("first tick processes author lane",step().lane==="AUTHOR"&&events.length===1&&!disk.lease);
 result={status:"WORKSPACE_METADATA_REVIEW_REQUIRED"};ok("stalled metadata lane does not lock wheel",step().lane==="METADATA"&&disk.retry.METADATA>now);
 result=null;ok("admission gets independent turn despite metadata hold",step().lane==="ADMISSION");
 ok("user change discovery does not wait for full metadata census",step().lane==="DISCOVERY");
 ok("reading not starved by metadata hold",step().lane==="READING");
 ok("folder has its own turn",step().lane==="FOLDER");
 ok("author proceeds despite metadata hold",step().lane==="AUTHOR");
 ok("only new lanes are dispatched",events.every(x=>V6_UNIFIED_WHEEL.includes(x)));
 for(const lane of ["AUTHOR","METADATA","ADMISSION","DISCOVERY","READING"]){const idx=V6_UNIFIED_WHEEL.flatMap((v,i)=>v===lane?[i]:[]);ok(lane+" cheap-path slots evenly spaced",idx.length===2&&idx[1]-idx[0]===6);}
 disk.allowance.chargedMs+=V6_UNIFIED_RESERVE_MS;disk.lease={id:"interrupted",lane:"AUTHOR",until:now+1};const before=events.length;ok("live lease blocks overlap",step().status==="UNIFIED_RUNTIME_BUSY"&&events.length===before);
 now+=2;ok("expired lease advances without repeating old claim",step().status==="UNIFIED_RUNTIME_STEP_RECORDED"&&!disk.lease&&events.length===before+1);
 const p=disk.pin;disk.pin="b".repeat(64);ok("changed release requires explicit cursor review",step().status==="UNIFIED_RUNTIME_STATE_REVIEW");disk.pin=p;
 io.step=k=>{active=false;return {status:"STEP_OK"};};ok("revocation settles lease but cannot claim success",step().status==="UNIFIED_RUNTIME_RELEASE_CHANGED"&&!disk.lease);
 active=true;io.step=()=>{events.push("charged");now+=20000;return {status:"STEP_OK"};};
 const beforeCost=disk.allowance.chargedMs;ok("elapsed cost includes whole child and settles reserve",step().durationMs===20000&&disk.allowance.chargedMs===beforeCost+25000);
 io.telemetry=()=>[[0,1,0,20000,3,4,5]];
 const recorded=step();ok("diagnostic settles under same wheel lease with unchanged elapsed accounting",recorded.logicalTelemetry.last.rows[0][4]===3&&disk.telemetry.settled===1&&!disk.lease);
 io.telemetry=()=>{throw Error("private diagnostics unavailable");};ok("diagnostic failure cannot prevent ordinary settlement",step().status==="UNIFIED_RUNTIME_STEP_RECORDED"&&disk.telemetry.missing===1&&!disk.lease);
 delete io.telemetry;
 disk.allowance.chargedMs=V6_UNIFIED_DAILY_MS-V6_UNIFIED_RESERVE_MS+1;
 const visits=events.length;ok("daily cap stops before provider observation",step().status==="UNIFIED_RUNTIME_DAILY_ALLOWANCE"&&events.length===visits);
 disk.allowance.chargedMs=20000;io.dayElapsedMs=()=>0;
 ok("paced cap stops before provider observation",step().status==="UNIFIED_RUNTIME_PACED_ALLOWANCE"&&events.length===visits);
 io.dayElapsedMs=()=>43200000;io.day=()=>"2026-12-16";
 ok("new day resets completed previous allowance",step().status==="UNIFIED_RUNTIME_STEP_RECORDED"&&disk.allowance.day==="2026-12-16"&&disk.allowance.chargedMs===25000);
 disk.allowance.chargedMs+=V6_UNIFIED_RESERVE_MS;disk.lease={id:"crashed",lane:"AUTHOR",until:now-1};io.day=()=>"2026-12-17";
 ok("cross-day interrupted lease conservatively retained",step().status==="UNIFIED_RUNTIME_STEP_RECORDED"&&disk.allowance.chargedMs===V6_UNIFIED_RESERVE_MS+25000);
 io.day=()=>"2026-12-16";ok("clock day regression held",step().status==="UNIFIED_RUNTIME_ALLOWANCE_REVIEW");
 io.day=()=>"2026-12-17";disk.schema=1;ok("old unaccounted wheel not silently reset",step().status==="UNIFIED_RUNTIME_STATE_REVIEW");disk.schema=2;
 io.step=()=>{now+=V6_UNIFIED_RESERVE_MS;return {status:"STEP_OK"};};ok("overrun persists review rather than undercharging",step().status==="UNIFIED_RUNTIME_ALLOWANCE_OVERRUN_REVIEW"&&disk.allowance.overrun&&step().status==="UNIFIED_RUNTIME_ALLOWANCE_OVERRUN_REVIEW");
 return out.concat(testV6UnifiedCheckpointAndAuthorBatch(S));
}

function testV6UnifiedMetadataBatch(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 const stage={stage:"DISPATCH_PREVIEW",sharedPhase:"DRAIN",folderReturn:"USER"};
 ok("production stale representation immediately revisits existing queue",v6WorkspaceCoordinatorTransition(stage,{status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED",requeued:true},true).stage==="QUEUE");
 ok("ordinary stale catalog still requires inventory recovery",v6WorkspaceCoordinatorTransition(stage,{status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED"},true).stage==="USER");
 let recovery=null;const requeued=runV6UnifiedAdmissionTurn({current:()=>true,preview:()=>({status:"WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED",requeued:true}),recover:s=>{recovery=s;return {status:"WORKSPACE_COORDINATOR_STEP_RECORDED"};}});
 ok("admission reuses same metadata recovery without new writer",recovery==="QUEUE"&&requeued.admissionRecoveryStage==="QUEUE");
 let active=true,capacity=true,events=[],rows=[];
 const r=(stage,nextStage,childStatus,retryAt=0)=>({status:"WORKSPACE_COORDINATOR_STEP_RECORDED",stage,nextStage,childStatus,retryAt});
 const io={current:()=>active,reserve:()=>capacity,step:()=>{events.push("step");return rows.shift();}};
 const run=()=>runV6UnifiedMetadataBatch(io);
 rows=[r("USER","USER","INVENTORY_PAGE_COMMITTED"),r("USER","SHARED","INVENTORY_PAGE_COMMITTED")];
 // Same USER stage is a deliberately conservative stop: no census loop.
 ok("user cursor checkpoint remains bounded",run().metadataBatch.steps===1&&rows.length===1);
 events=[];rows=[r("PAIR","EXCEPTION","WORKSPACE_PAIR_PLAN_SAVED"),r("EXCEPTION","QUEUE","WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE"),r("QUEUE","QUEUE","WORKSPACE_QUEUE_OBSERVED"),r("QUEUE","QUEUE","WORKSPACE_QUEUE_OBSERVED"),r("QUEUE","QUEUE","WORKSPACE_QUEUE_OBSERVED")];
 ok("four independently committed forward/page steps and no fifth",run().metadataBatch.steps===4&&events.length===4&&rows.length===1);
 events=[];rows=[r("QUEUE","QUEUE","WORKSPACE_QUEUE_PRIVATE_READ_APPROVAL_REQUIRED"),r("QUEUE","QUEUE","WORKSPACE_QUEUE_OBSERVED")];
 ok("blocked stage not hammered",run().metadataBatch.steps===1&&rows.length===1);
 rows=[r("PAIR","USER","WORKSPACE_PAIR_INPUT_CHANGED"),r("USER","SHARED","INVENTORY_PAGE_COMMITTED")];
 ok("stale pin restart stops batch",run().metadataBatch.steps===1&&rows.length===1);
 rows=[r("DISPATCH_PREVIEW","USER","WORKSPACE_DISPATCH_PREVIEW_RECORDED"),r("USER","SHARED","INVENTORY_PAGE_COMMITTED")];
 ok("full cycle stops without repeated dispatch",run().metadataBatch.steps===1&&rows.length===1);
 active=false;const before=events.length;ok("revoked control no provider",run().status==="UNIFIED_METADATA_BATCH_CONTROL_CHANGED"&&events.length===before);active=true;
 capacity=false;ok("capacity refusal no provider",run().status==="UNIFIED_METADATA_BATCH_DEFERRED"&&events.length===before);capacity=true;
 let calls=0;io.reserve=()=>{if(++calls>1)throw Object.assign(Error("quota"),{v5Deferred:true,retryAt:12345});return true;};
 rows=[r("QUEUE","QUEUE","WORKSPACE_QUEUE_OBSERVED")];
 const deferred=run();ok("deferred after prior commit retains count and retry",deferred.status==="UNIFIED_METADATA_BATCH_DEFERRED"&&deferred.metadataBatch.steps===1&&deferred.retryAt===12345&&!deferred.metadataBatch.completeScopeVerified);
 return out;
}
