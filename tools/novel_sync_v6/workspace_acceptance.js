/* A real executable isolated acceptance scenario. Only the synthetic bootstrap
 * grant may reach this path. Test actor changes never take content or IDs from
 * the caller; every edit has a distinct durable operation key. No production
 * writes, trigger, migration, deletion, or W4 completion claim.
 */
function v6WorkspaceCleanObservation(x){const r={...x};delete r.bytes;return r;}
function createV6WorkspaceAcceptanceActor(io){
 const C=v6NativeCanonical,clean=v6WorkspaceCleanObservation,same=(a,b)=>C(a)===C(b),writer=createV6WorkspaceGitWriter(io.gitWriter,io.binding),sp=io.spec;
 function plan(side,obs,text,key){
  const bytes=io.encode(text),sha256=io.digestBytes(bytes);
  if(!io.valid()||!v6WorkspaceFixtureTexts().includes(text)||!["DRIVE","GIT"].includes(side)||!/^[a-f0-9]{64}$/.test(key))throw Error("WORKSPACE_ACCEPTANCE_ACTOR_SCOPE");
  if(side==="GIT"){
   if(obs.g.state!=="PRESENT"||obs.g.contentSha256===sha256)throw Error("WORKSPACE_ACCEPTANCE_GIT_EDIT");
   return {side,key,sha256,intent:{key,path:sp.path,direction:"D2G",action:"D2G_UPDATE_CANDIDATE",source:{path:sp.path,state:"PRESENT",contentSha256:sha256},destination:clean(obs.g)}};
  }
  const d=obs.d,doc=io.document(d.id),p=v6WorkspacePlainDocPlan(doc,d.bytes,bytes,sp.profile);
  if(p.status!=="DOC_LITERAL_PATCH"||doc.documentId!==d.id)throw Error("WORKSPACE_ACCEPTANCE_DOC_EDIT");
  return {side,key,sha256,documentId:d.id,revisionId:doc.revisionId,patchSha256:io.digestText(C(p.body))};
 }
 function dispatch(p,expected,text){
  const now=io.observe();if(!io.valid()||!same(clean(now.d),expected.d)||!same(clean(now.g),expected.g)||io.digestText(C(now.row||null))!==expected.rowHash)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_RACE");
  if(io.digestBytes(io.encode(text))!==p.sha256)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_BYTES");
  if(p.side==="GIT")return writer.dispatch(p.intent,io.encode(text));
  const q=io.document(p.documentId),v=v6WorkspacePlainDocPlan(q,now.d.bytes,io.encode(text),sp.profile);
  if(v.status!=="DOC_LITERAL_PATCH"||q.documentId!==p.documentId||q.revisionId!==p.revisionId||io.digestText(C(v.body))!==p.patchSha256)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_REVISION");
  const a=io.batchUpdate(p.documentId,v.body),revisionId=a?.writeControl?.requiredRevisionId;
  if(a?.documentId!==p.documentId||typeof revisionId!=="string"||!revisionId||revisionId===p.revisionId)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_RESPONSE");
  return {documentId:a.documentId,revisionId};
 }
 function verify(p,obs,response){
  if(!io.valid())return false;
  if(p.side==="GIT")return writer.verifyDispatch(p.intent,clean(obs.g))?.operationKey===p.key;
  if(!response||response.documentId!==p.documentId||obs.d.id!==p.documentId||obs.d.contentSha256!==p.sha256)return false;
  const d=io.document(p.documentId);return d.documentId===p.documentId&&d.revisionId===response.revisionId;
 }
 return {plan,dispatch,verify,reserve:io.reserve};
}
function createV6WorkspaceAcceptance(io){
 const C=v6NativeCanonical,clean=v6WorkspaceCleanObservation,same=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sp=io.spec,b=io.binding,hash=x=>io.digestText(C(x));
 const phases=[["SYNC","D2G","CREATE"],["NOOP"],["EDIT","GIT",1],["SYNC","G2D","UPDATE"],["NOOP"],["EDIT","DRIVE",0],["SYNC","D2G","UPDATE"],["NOOP"],["EDIT","DRIVE",1],["EDIT","GIT",2],["CONFLICT"],["REPLAY_CONFLICT"]];
 const pin=hash(["WORKSPACE_LITERAL_ACCEPTANCE_V1",b,sp,io.documentId,io.initial,io.baseCommit]),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 let s=io.readState();
 function save(next){if(!io.valid()||!same(io.readState(),s))throw Error("WORKSPACE_ACCEPTANCE_STATE_CHANGED");io.writeState(next);if(!same(io.readState(),next))throw Error("WORKSPACE_ACCEPTANCE_STATE_READBACK");s=next;}
 function snapshot(o){return {d:clean(o.d),g:clean(o.g),rowHash:hash(o.row||null)};}
 function observe(){
  const o=io.observe();if(!io.valid()||o.d?.id!==io.documentId||o.d.state!=="PRESENT"||o.d.verified!==true||o.g?.verified!==true||!["PRESENT","ABSENT"].includes(o.g.state)||[o.d,o.g].some(x=>x.path!==sp.path||x.profile!==sp.profile||x.state==="PRESENT"&&(!x.bytes||io.digestBytes(x.bytes)!==x.contentSha256||!v6WorkspaceFixtureTexts().some(t=>io.digestText(t)===x.contentSha256))))throw Error("WORKSPACE_ACCEPTANCE_OBSERVATION");
  return o;
 }
 const progress=(status,extra={})=>out(status,{stage:s.stage,total:phases.length,...extra});
 function advance(o,kind){const phase=s.stage;save({...s,stage:phase+1,expect:snapshot(o),pending:null,completed:[...s.completed,{stage:phase,kind,proof:hash(snapshot(o))}]});return progress("WORKSPACE_ACCEPTANCE_PROGRESS",{completed:kind});}
 function hold(reason){return progress("WORKSPACE_ACCEPTANCE_REVIEW_REQUIRED",{reason});}
 function step(){
  if(!io.valid()||b?.productionTarget!==false||b.mode!=="ISOLATED_VALIDATION_ONLY"||sp.profile!=="DOC_TEXT_V1"||!H(pin))return out("WORKSPACE_ACCEPTANCE_SCOPE_REQUIRED");
  const o=observe(),now=snapshot(o);
  if(!s){
   const alpha=v6WorkspaceFixtureTexts()[0],t=v6StrictUtf8(o.d.bytes);
   if(o.row||o.g.state!=="ABSENT"||o.g.commit!==io.baseCommit||o.d.version!==io.initial.initialVersion||o.d.contentSha256!==io.initial.initialSha256||t!==alpha&&t!==alpha+"\n")return out("WORKSPACE_ACCEPTANCE_PRISTINE_FIXTURE_REQUIRED");
   save({schema:1,pin,stage:0,terminal:t.endsWith("\n"),expect:now,pending:null,completed:[]});return progress("WORKSPACE_ACCEPTANCE_PINNED");
  }
  if(s.schema!==1||s.pin!==pin||!Number.isSafeInteger(s.stage)||s.stage<0||s.stage>phases.length||!Array.isArray(s.completed)||s.completed.length!==s.stage||s.completed.some((x,i)=>x.stage!==i||!H(x.proof))||typeof s.terminal!=="boolean"||!s.expect||s.expect.d?.id!==io.documentId||!H(s.expect.rowHash))throw Error("WORKSPACE_ACCEPTANCE_STATE");
  if(s.stage===phases.length)return !s.pending&&same(now,s.expect)?progress("WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED",{sameDocument:true,conflictPreserved:true,liveW4Passed:false}):hold("COMPLETED_SCENARIO_CHANGED");
  const [kind,side,n]=phases[s.stage],expected=s.expect,pairSame=same(now.d,expected.d)&&same(now.g,expected.g);
  if(kind==="EDIT"){
   const text=v6WorkspaceFixtureTexts()[n*2]+(s.terminal?"\n":""),target=io.digestText(text),k=hash(["SYNTHETIC_ACTOR",pin,s.stage,expected,target]);
   if(now.rowHash!==expected.rowHash)return hold("ACTOR_JOURNAL_CHANGED");
   if(!s.pending){
    if(!pairSame||o.row?.pending||o.row?.prepared)return hold("ACTOR_PRECONDITION");
    const p=io.actor.plan(side,o,text,k);if(p.key!==k||p.sha256!==target||p.side!==side)return hold("ACTOR_PLAN");
    io.actor.reserve(side);save({...s,pending:{plan:p,response:null}});
    // The response may be lost. Do not repeat a mutation on the next run.
    const response=io.actor.dispatch(p,expected,text);save({...s,pending:{plan:p,response}});return progress("WORKSPACE_ACCEPTANCE_ACTOR_DISPATCHED",{side});
   }
   const p=s.pending.plan;
   if(p?.key!==k||p.side!==side||p.sha256!==target)return hold("ACTOR_INTENT_CHANGED");
   const changed=side==="DRIVE"?now.d:now.g,prior=side==="DRIVE"?expected.d:expected.g,unchanged=side==="DRIVE"?same(now.g,expected.g):same(now.d,expected.d);
   if(!unchanged||changed.contentSha256!==target||side==="DRIVE"&&(changed.id!==prior.id||changed.version===prior.version)||side==="GIT"&&changed.commit===prior.commit||!io.actor.verify(p,o,s.pending.response))return hold("ACTOR_DISPATCH_UNCERTAIN_NO_RETRY");
   return advance(o,"EDIT_"+side);
  }
  if(s.pending)return hold("UNEXPECTED_ACTOR_INTENT");
  if(kind==="SYNC"){
   const d2g=side==="D2G",source=d2g?expected.d:expected.g,dest=d2g?expected.g:expected.d,from=d2g?now.d:now.g,to=d2g?now.g:now.d,r=o.row?.lastExchange;
   if(!same(from,source))return hold("SYNC_SOURCE_CHANGED");
   if(r&&r.kind==="EXCHANGE_READBACK"&&r.direction===side&&r.action===side+"_"+n+"_CANDIDATE"&&same(r.source,source)&&same(r.previousDestination,dest)&&same(r.destination,to)&&to.state==="PRESENT"&&to.contentSha256===source.contentSha256&&!o.row.pending&&!o.row.prepared&&same(r.baseline,o.row.baseline)&&o.row.baseline?.driveId===io.documentId&&o.row.baseline.driveVersion===now.d.version&&o.row.baseline.gitBlob===now.g.blob&&o.row.baseline.contentSha256===now.d.contentSha256&&io.receipt(r))return advance(o,"SYNC_"+side+"_"+n);
   const pending=o.row?.pending||o.row?.prepared;
   if(pending&&(pending.direction!==side||pending.action!==side+"_"+n+"_CANDIDATE"||!same(pending.source,source)||!same(pending.destination,dest)))return hold("SYNC_INTENT_CHANGED");
   if(!pending&&(!pairSame||now.rowHash!==expected.rowHash)||pending&&(!pairSame&&(!o.row.pending||to.contentSha256!==source.contentSha256)))return hold("SYNC_DESTINATION_CHANGED");
   const result=io.run(o);return progress("WORKSPACE_ACCEPTANCE_SYNC_STEP",{step:result.status,reason:result.reason||null,task:result.task||null,providerStatus:result.providerStatus||null});
  }
  if(!pairSame)return hold("SCENARIO_OBSERVATION_CHANGED");
  if(kind==="CONFLICT"){
   const r=o.row?.lastConflictReceipt;
   if(r?.kind==="CONFLICT_PRESERVED"&&r.key===o.row.lastConflict&&same(r.drive,now.d)&&same(r.git,now.g)&&H(r.nativeEvidenceSha256)&&io.receipt(r)){
    const v=io.verifyConflict(r.key,o.d,o.g);
    if(!v?.verified||v.key!==r.key||v.driveSha256!==now.d.contentSha256||v.gitSha256!==now.g.contentSha256)return hold("CONFLICT_BYTES_UNVERIFIED");
    return advance(o,"CONFLICT_PRESERVED");
   }
   if(now.rowHash!==expected.rowHash)return hold("CONFLICT_JOURNAL_CHANGED");
   const result=io.run(o);return progress("WORKSPACE_ACCEPTANCE_CONFLICT_STEP",{step:result.status,reason:result.reason||null,task:result.task||null,providerStatus:result.providerStatus||null});
  }
  if(now.rowHash!==expected.rowHash)return hold("REPLAY_JOURNAL_CHANGED");
  const r=io.run(o),want=kind==="NOOP"?"NOOP":"CONFLICT_ALREADY_PRESERVED";
  if(r.status!==want)return hold("REPLAY_NOT_IDEMPOTENT");
  const after=observe();if(!same(snapshot(after),now))return hold("REPLAY_MUTATED");
  return advance(after,kind);
 }
 return {step};
}
function novelV6WorkspaceAcceptanceStep(){return novelV6WorkspaceFixtureRun_(undefined,true);}
function novelV6WorkspaceAcceptance(){
 const start=Date.now();let r,n=0;do{r=novelV6WorkspaceAcceptanceStep();n++;if(!["WORKSPACE_ACCEPTANCE_PINNED","WORKSPACE_ACCEPTANCE_PROGRESS","WORKSPACE_ACCEPTANCE_ACTOR_DISPATCHED","WORKSPACE_ACCEPTANCE_SYNC_STEP","WORKSPACE_ACCEPTANCE_CONFLICT_STEP"].includes(r.status)||r.step==="HOLD"||r.step?.includes("REVIEW")||r.providerStatus?.includes("REVIEW"))break;}while(n<3&&Date.now()-start<90000);
 return {...r,stepsThisRun:n};
}
