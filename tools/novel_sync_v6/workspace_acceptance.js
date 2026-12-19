// Fixed rich scenario content. This is never a caller-selected allowlist.
function v6WorkspaceRichAcceptanceTexts(){return ["# V6 heading\n\nHello **alpha** and *beta*\n","# V6 headings\n\nHello **alpine** and *better*\n","# V6 heading\n\nHello **alphabet** and *betas*\n"];}
function v6WorkspaceStructuredAcceptanceTexts(){return ["A [chapter](https://example.invalid/a) here\n\n- First item\n- Second item\n","A [chaptor](https://example.invalid/a) here\n\n- First text item\n- Second item\n","A [chapter](https://example.invalid/a) here\n\n- First next item\n- Second item\n"];}
function v6WorkspaceListAcceptanceTexts(){return ["- First item\n  - Nested item\n    - Third item\n- Second item\n\n1. Numbered item\n2. Next item\n","- First text item\n  - Nested text item\n    - Third item\n- Second item\n\n1. Numbered text item\n2. Next item\n","- First next item\n  - Nested next item\n    - Third item\n- Second item\n\n1. Numbered next item\n2. Next item\n"];}
function v6WorkspaceTableAcceptanceTexts(){const a="| Name | Status |\n| --- | --- |\n| **First item** | ready now |\n| Second item | ready later |\n";return [a,a.replace("First item","First text item").replace("ready later","ready much later"),a.replace("First item","First next item").replace("ready later","ready still later")];}
function v6WorkspaceAcceptanceRichTexts(mode){return mode==="table"?v6WorkspaceTableAcceptanceTexts():mode==="lists"?v6WorkspaceListAcceptanceTexts():mode===true?v6WorkspaceStructuredAcceptanceTexts():v6WorkspaceRichAcceptanceTexts();}
function v6WorkspaceAcceptanceStructure(mode){return mode==="table"?"TABLE_MARKDOWN":mode?"STRUCTURED_MARKDOWN":"RICH_MARKDOWN";}
function v6WorkspaceAcceptanceProjection(mode,doc,bytes){return mode==="table"?v6WorkspaceTableProjection(doc,bytes):mode?v6WorkspaceStructuredProjection(doc,bytes):v6WorkspaceRichDocProjection(doc,bytes);}
function v6WorkspaceAcceptancePatch(mode,doc,before,after,digest){return mode==="table"?v6WorkspaceTablePatch(doc,before,after,digest):mode?v6WorkspaceStructuredPatch(doc,before,after,digest):v6WorkspaceRichMarkdownPlan(doc,before,after,digest);}
/* A real executable isolated acceptance scenario. Only the synthetic bootstrap
 * grant may reach this path. Test actor changes never take content or IDs from
 * the caller; every edit has a distinct durable operation key. No production
 * writes, trigger, migration, deletion, or W4 completion claim.
 */
function v6WorkspaceCleanObservation(x){const r={...x};delete r.bytes;return r;}
function createV6WorkspaceAcceptanceActor(io){
 const C=v6NativeCanonical,clean=v6WorkspaceCleanObservation,same=(a,b)=>C(a)===C(b),writer=createV6WorkspaceGitWriter(io.gitWriter,io.binding),sp=io.spec,rich=io.rich===true&&sp.profile==="DOC_MARKDOWN_V1",texts=rich?v6WorkspaceAcceptanceRichTexts(io.structured):v6WorkspaceFixtureTexts(),patch=(doc,before,after)=>rich?v6WorkspaceAcceptancePatch(io.structured,doc,before,after,io.digestText):v6WorkspacePlainDocPlan(doc,before,after,sp.profile);
 function plan(side,obs,text,key){
  const bytes=io.encode(text),sha256=io.digestBytes(bytes);
  if(!io.valid()||!texts.includes(text)||!["DRIVE","GIT"].includes(side)||!/^[a-f0-9]{64}$/.test(key))throw Error("WORKSPACE_ACCEPTANCE_ACTOR_SCOPE");
  if(side==="GIT"){
   if(obs.g.state!=="PRESENT"||obs.g.contentSha256===sha256)throw Error("WORKSPACE_ACCEPTANCE_GIT_EDIT");
   return {side,key,sha256,intent:{key,path:sp.path,direction:"D2G",action:"D2G_UPDATE_CANDIDATE",source:{path:sp.path,state:"PRESENT",contentSha256:sha256},destination:clean(obs.g)}};
  }
  const d=obs.d,doc=io.document(d.id),p=patch(doc,d.bytes,bytes);
  if(!v6WorkspaceDocPatchAdmitted(p)||doc.documentId!==d.id)throw Error("WORKSPACE_ACCEPTANCE_DOC_EDIT");
  return {side,key,sha256,documentId:d.id,revisionId:doc.revisionId,patchSha256:io.digestText(C(p.body)),...(rich?{targetStructureSha256:p.targetStructureSha256}: {})};
 }
 function prepareDispatch(p,expected,text){
  const now=io.observe();if(!io.valid()||!same(clean(now.d),expected.d)||!same(clean(now.g),expected.g)||io.digestText(C(now.row||null))!==expected.rowHash)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_RACE");
  if(io.digestBytes(io.encode(text))!==p.sha256)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_BYTES");
  if(p.side==="GIT")return writer.prepareDispatch(p.intent,io.encode(text));
  const q=io.document(p.documentId),v=patch(q,now.d.bytes,io.encode(text));
  if(!v6WorkspaceDocPatchAdmitted(v)||q.documentId!==p.documentId||q.revisionId!==p.revisionId||io.digestText(C(v.body))!==p.patchSha256||rich&&v.targetStructureSha256!==p.targetStructureSha256)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_REVISION");
  const send=typeof io.prepareBatchUpdate==="function"?io.prepareBatchUpdate(p.documentId,v.body):()=>io.batchUpdate(p.documentId,v.body);
  return ()=>{const a=send(),revisionId=a?.writeControl?.requiredRevisionId;
   if(a?.documentId!==p.documentId||typeof revisionId!=="string"||!revisionId||revisionId===p.revisionId)throw Error("WORKSPACE_ACCEPTANCE_ACTOR_RESPONSE");
   return {documentId:a.documentId,revisionId};};
 }
 function verify(p,obs,response){
  if(!io.valid())return false;
  if(p.side==="GIT")return writer.verifyDispatch(p.intent,clean(obs.g))?.operationKey===p.key;
  if(!response||response.documentId!==p.documentId||obs.d.id!==p.documentId||obs.d.contentSha256!==p.sha256)return false;
  const d=io.document(p.documentId);return d.documentId===p.documentId&&d.revisionId===response.revisionId&&(!rich||v6WorkspaceRichPatchReadback(d,obs.d.bytes,p.targetStructureSha256,io.digestText));
 }
 return {plan,prepareDispatch,verify,reserve:io.reserve};
}
/* Independent private queue witness for the literal cloud fixture. This
 * uses the exact unified decision queue implementation, not a simulated
 * action list or the legacy exchange result as the decision. The legacy
 * actor remains the isolated mutation transport. Never mint production
 * scope/release, never write main, never use this witness as a W4 receipt.
 */
function v6WorkspaceLiteralQueueBucket(k){let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%16;}
function v6WorkspaceLiteralReceiptSeal(hash,pin,r){return hash([pin,r.stage,r.action,r.snapshot,r.rowSha256,r.queueHeadSha256,r.telemetry,r.queueHead,r.rowKey,...(Object.prototype.hasOwnProperty.call(r,"preview")?[r.preview]:[])]);}
function v6WorkspaceLiteralPreviewRoute(action){return action==="CONFLICT_KEEP_BOTH"?"PRIVATE_CONFLICT_KEEP_BOTH":action==="G2D_UPDATE_CANDIDATE"?"NATIVE_UPDATE_CANDIDATE":action.startsWith("D2G_")?"MAIN_GIT_WRITE_CANDIDATE":null;}
function v6WorkspaceLiteralQueueStages(){return [[0,"D2G_CREATE_CANDIDATE"],[1,"ESTABLISH_BASELINE"],[3,"G2D_UPDATE_CANDIDATE"],[4,"REFRESH_BASELINE"],[6,"D2G_UPDATE_CANDIDATE"],[7,"REFRESH_BASELINE"],[10,"CONFLICT_KEEP_BOTH"],[11,"CONFLICT_KEEP_BOTH"]];}
function v6WorkspaceLiteralQueueWitness(S,io,stage,o){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hash=x=>io.digest(C(x)),stages=v6WorkspaceLiteralQueueStages(),Q="v6_workspace_decision_queue",A="v6_workspace_author_writer",out=(status,extra={})=>({status,productionWritesAuthorized:false,publicationAuthorized:false,liveW4Passed:false,...extra});
 const b=io.binding,sp=io.spec,d=o?.d,g=o?.g,root=io.root;
 if(!io.current()||b?.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||b.repository!=="Secileya/Novel"||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(b.ref||"")||!H(b.fixtureSeal)||!/^小說\/測試\/V6-fixture-[a-z0-9-]{1,40}\.txt$/.test(sp?.path||"")||sp.profile!=="DOC_TEXT_V1"||root?.workspaceId!==b.rootId||new Set(Object.values(root||{})).size!==3)return out("WORKSPACE_UNIFIED_LITERAL_SCOPE_REQUIRED");
 if(!d||!g||d.id!==io.documentId||d.parentId!==io.parentId||d.state!=="PRESENT"||d.verified!==true||g.verified!==true||!["ABSENT","PRESENT"].includes(g.state)||!sha(g.commit)||[d,g].some(x=>x.path!==sp.path||x.profile!==sp.profile||x.state==="PRESENT"&&(!x.bytes||!io.allowedDigest(x.contentSha256)||io.digestBytes(x.bytes)!==x.contentSha256)))return out("WORKSPACE_UNIFIED_LITERAL_OBSERVATION_REVIEW");
 const pin=hash(["UNIFIED_LITERAL_QUEUE_V1",b,sp,root,io.documentId,io.parentId]),state=io.read();
 const index=stages.findIndex(x=>x[0]===stage);
 if(index<0)return out("WORKSPACE_UNIFIED_LITERAL_STAGE_REVIEW");
 const validState=x=>x?.schema===1&&x.pin===pin&&Array.isArray(x.receipts)&&x.receipts.length<=stages.length&&x.receipts.every((r,i)=>r.stage===stages[i][0]&&r.action===stages[i][1]&&H(r.snapshot)&&H(r.rowSha256)&&H(r.queueHeadSha256)&&H(r.seal)&&r.seal===v6WorkspaceLiteralReceiptSeal(hash,pin,r)&&v6UnifiedTelemetryRows(r.telemetry));
 if(state&&!validState(state))return out("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW");
 // An old installation can have already performed earlier legacy phases.
 // Do not reconstruct fictional live observations or clear its history.
 const receipts=state?.receipts||[];
 if(index>receipts.length)return out("WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP",{completed:receipts.length});
 const snapshot=hash([v6WorkspaceCleanObservation(d),v6WorkspaceCleanObservation(g)]);
 if(index<receipts.length)return receipts[index].snapshot===snapshot?out("WORKSPACE_UNIFIED_LITERAL_WITNESS_RECORDED",{completed:receipts.length}):out("WORKSPACE_UNIFIED_LITERAL_SNAPSHOT_CHANGED");
 const expected=stages[index][1],binding=hash(["W4_LITERAL_QUEUE_BINDING",pin]),policyPin=hash(["W4_LITERAL_QUEUE_POLICY",pin]),key=hash(["PATH",sp.path,null,null]),gitRoot=io.gitRoot(g.commit);
 if(!sha(gitRoot)||!io.current())return out("WORKSPACE_UNIFIED_LITERAL_GIT_PIN_REVIEW");
 const candidate={kind:g.state==="PRESENT"?"COMPARE_PINNED_BYTES":"DRIVE_NEW_CANDIDATE",path:sp.path,profile:sp.profile,mime:sp.mime,drive:{id:d.id,version:d.version,parentId:d.parentId,name:d.name},git:g.state==="PRESENT"?{blob:g.blob,mode:g.mode,bytes:g.bytes.length}:null,existingParentId:d.parentId};
 const revision=stage===11?11:stage+1,catalog={binding,policyPin,workspaceRoot:root,gitCommit:g.commit,gitRoot,inventoryRevision:revision,revision,rows:{[key]:candidate}},catalogPin=hash(catalog);
 // Translate ONLY the queue's private storage namespace. The outstanding
 // author latch is deliberately empty here because no author journal or
 // transport is attached to this isolated decision-only witness.
 const ns="v6_w4_literal_"+pin,P="v6_workspace_dispatch_preview",storage=io.storage,gate=()=>{if(!io.current())throw Error("WORKSPACE_UNIFIED_LITERAL_FENCE");};
 const namespace=k=>k===Q?ns:k===P?ns+"_preview":null;
 const scoped={digest:io.digest,lock:fn=>{gate();return fn();},head:k=>{gate();if(k===A)return null;const n=namespace(k);if(!n)throw Error("WORKSPACE_UNIFIED_LITERAL_NAMESPACE");return storage.head(n);},setHead:(k,v)=>{gate();const n=namespace(k);if(!n)throw Error("WORKSPACE_UNIFIED_LITERAL_NAMESPACE");storage.setHead(n,v);},put:(k,v)=>{gate();const n=namespace(k);if(!n)throw Error("WORKSPACE_UNIFIED_LITERAL_NAMESPACE");return storage.put(n,v);},get:k=>{gate();return storage.get(k);},now:io.now,catalog:()=>catalog,catalogManifestPin:x=>x===catalog?catalogPin:null,current:x=>x===catalog&&io.current(),readApproved:x=>x===catalog&&io.current(),observe:(x,r)=>{gate();if(x!==catalog||!eq(r,candidate))throw Error("WORKSPACE_UNIFIED_LITERAL_CANDIDATE");return {d,g};},digestBytes:io.digestBytes,classify:()=>({code:"WORKSPACE_UNIFIED_LITERAL_REVIEW",retry:false})};
 const meter=io.meter,run=()=>runV6WorkspaceQueue(S,scoped,1),result=meter.measure("QUEUE",run);
 if(!["WORKSPACE_QUEUE_OBSERVED","WORKSPACE_QUEUE_IDLE","WORKSPACE_QUEUE_RECONCILED"].includes(result.status))return out("WORKSPACE_UNIFIED_LITERAL_QUEUE_REVIEW",{detail:result.status});
 if(result.status==="WORKSPACE_QUEUE_RECONCILED")return out("WORKSPACE_UNIFIED_LITERAL_QUEUE_PROGRESS",{completed:receipts.length});
 const q=S.build(scoped,Q).loadKeys([key]),row=q?.state.rows[key],actual=row?.lastObservation?.action,expectedStatus=expected==="CONFLICT_KEEP_BOTH"?"CONFLICT_REVIEW":expected.includes("BASELINE")?"REPRESENTATION_EQUAL":"ACTION_CANDIDATE";
 if(!row||row.status!==expectedStatus||actual!==expected||!eq(row.candidate,candidate)||!eq(row.lastObservation.drive,v6WorkspaceCleanObservation(d))||!eq(row.lastObservation.git,v6WorkspaceCleanObservation(g))||!eq(row.baseline||null,o.row?.baseline||null)&&stage!==1&&stage!==4&&stage!==7)return out("WORKSPACE_UNIFIED_LITERAL_DECISION_REVIEW");
 if([1,4,7].includes(stage)&&!eq(row.baseline,o.row?.baseline))return out("WORKSPACE_UNIFIED_LITERAL_BASELINE_REVIEW");
 // The real private preview is exercised on each actionable/conflict phase.
 // It has no source grant, and independently rereads both provider sides.
 const want=v6WorkspaceLiteralPreviewRoute(actual);let preview=null;
 if(want){
  const r=meter.measure("PREVIEW",()=>runV6WorkspaceDispatchPreview(S,{...scoped,scopeGrant:()=>null,scopeCurrent:()=>false,observe:(c,x)=>{gate();if(c!==catalog||!eq(x,candidate))throw Error("WORKSPACE_UNIFIED_LITERAL_CANDIDATE");return io.observePreview();}},1));
  if(!["WORKSPACE_DISPATCH_PREVIEW_RECORDED","WORKSPACE_DISPATCH_PREVIEW_IDLE"].includes(r.status))return out("WORKSPACE_UNIFIED_LITERAL_PREVIEW_PROGRESS",{detail:r.status});
  const z=S.build(scoped,P).loadKeys([key]),p=z?.state.rows[key];
  if(!p||p.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||p.route!==want||p.scopeMatched!==false||p.dispatchAllowed!==false||p.productionWritesAuthorized!==false||p.publicationAuthorized!==false||p.grantPin!==null||p.observation?.action!==actual||p.queueObservationDigest!==row.lastObservation.digest||hash([p.observation.drive,p.observation.git])!==snapshot)return out("WORKSPACE_UNIFIED_LITERAL_PREVIEW_REVIEW");
  preview={head:z.ptr,rowSha256:hash(p),route:p.route};
 }
 // No source mutation has occurred here. Require a fresh live identity
 // check after the private queue write before allowing the old fixture to
 // continue, and record only hashes/counters in the private cursor.
 if(!io.recheck(o)||!io.current()||!eq(io.read(),state))return out("WORKSPACE_UNIFIED_LITERAL_SCOPE_CHANGED");
 const telemetry=meter.snapshot();
 if(!v6UnifiedTelemetryRows(telemetry)||!telemetry.some(r=>V6_UNIFIED_TELEMETRY_STAGES[r[0]]==="QUEUE"))return out("WORKSPACE_UNIFIED_LITERAL_TELEMETRY_REVIEW");
 const body={stage,action:actual,snapshot,rowSha256:hash(row),queueHeadSha256:q.ptr.sha256,telemetry,queueHead:q.ptr,rowKey:key,preview},receipt={...body,seal:v6WorkspaceLiteralReceiptSeal(hash,pin,body)},next={schema:1,pin,receipts:[...receipts,receipt]};
 io.save(next);if(!eq(io.read(),next))throw Error("WORKSPACE_UNIFIED_LITERAL_RECEIPT_READBACK");
 return out("WORKSPACE_UNIFIED_LITERAL_WITNESS_RECORDED",{completed:next.receipts.length});
}
function v6WorkspaceLiteralWitnessSummary(S,io){
 const C=S.canonical,hash=x=>io.digest(C(x)),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),stages=v6WorkspaceLiteralQueueStages(),s=io.read(),out=(status,extra={})=>({status,overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,activated:false,...extra});
 if(!io.current())return out("WORKSPACE_UNIFIED_LITERAL_SCOPE_REQUIRED");
 if(!s)return out("WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP",{completed:0,total:stages.length});
 if(s.schema!==1||s.pin!==io.pin||!Array.isArray(s.receipts)||s.receipts.length>stages.length||s.receipts.some((r,i)=>r.stage!==stages[i][0]||r.action!==stages[i][1]||![r.snapshot,r.rowSha256,r.queueHeadSha256,r.seal].every(H)||!v6UnifiedTelemetryRows(r.telemetry)||r.seal!==v6WorkspaceLiteralReceiptSeal(hash,s.pin,r)))return out("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW");
 // Reopen the original immutable queue manifest and exact historical row
 // shard. A self-consistent cursor alone is not proof of an actual queue.
 const read=ref=>{if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,160}$/.test(ref.id)||!H(ref.sha256))throw Error("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REF");const raw=io.storage.get(ref.id);if(typeof raw!=="string"||io.digest(raw)!==ref.sha256)throw Error("WORKSPACE_UNIFIED_LITERAL_RECEIPT_DIGEST");return JSON.parse(raw);};
 for(const r of s.receipts){
  if(!io.current()||!H(r.rowKey)||r.rowKey!==io.rowKey||r.queueHead?.sha256!==r.queueHeadSha256)return out("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW");
  const m=read(r.queueHead),i=v6WorkspaceLiteralQueueBucket(r.rowKey);
  if(m.schema!==1||m.scope!=="v6_workspace_decision_queue"||m.header?.binding!==hash(["W4_LITERAL_QUEUE_BINDING",s.pin])||m.header?.policyPin!==hash(["W4_LITERAL_QUEUE_POLICY",s.pin])||m.shards?.length!==16)return out("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW");
  const z=read(m.shards[i]),row=z.rows?.[r.rowKey];
  if(z.scope!==m.scope||z.bucket!==i||!row||hash(row)!==r.rowSha256||row.lastObservation?.action!==r.action||hash([row.lastObservation.drive,row.lastObservation.git])!==r.snapshot)return out("WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW");
  if(r.preview){const p=r.preview,want=v6WorkspaceLiteralPreviewRoute(r.action),pm=read(p.head);if(!want||p.route!==want||!H(p.rowSha256)||pm.schema!==1||pm.scope!=="v6_workspace_dispatch_preview"||pm.header?.binding!==m.header.binding||pm.header?.policyPin!==m.header.policyPin||pm.shards?.length!==16)return out("WORKSPACE_UNIFIED_LITERAL_PREVIEW_RECEIPT_REVIEW");const ps=read(pm.shards[i]),pr=ps.rows?.[r.rowKey];if(ps.scope!==pm.scope||ps.bucket!==i||!pr||hash(pr)!==p.rowSha256||pr.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||pr.route!==want||pr.dispatchAllowed!==false||pr.scopeMatched!==false||pr.grantPin!==null||pr.productionWritesAuthorized!==false||pr.publicationAuthorized!==false||pr.queueObservationDigest!==row.lastObservation.digest||pr.observation?.action!==r.action||hash([pr.observation.drive,pr.observation.git])!==r.snapshot)return out("WORKSPACE_UNIFIED_LITERAL_PREVIEW_RECEIPT_REVIEW");}
  else if(Object.prototype.hasOwnProperty.call(r,"preview")&&v6WorkspaceLiteralPreviewRoute(r.action))return out("WORKSPACE_UNIFIED_LITERAL_PREVIEW_RECEIPT_REVIEW");
 }
 if(!io.current())return out("WORKSPACE_UNIFIED_LITERAL_SCOPE_REQUIRED");
 const coverage=s.receipts.map(r=>({stage:r.stage,action:r.action,telemetry:r.telemetry,previewRoute:r.preview?.route||null})),measured=[...new Set(coverage.flatMap(r=>r.telemetry.map(x=>V6_UNIFIED_TELEMETRY_STAGES[x[0]])))];
 return out(s.receipts.length===stages.length?"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED":"WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP",{completed:s.receipts.length,total:stages.length,previewCompleted:s.receipts.filter(r=>r.preview).length,previewTotal:5,measuredPhases:measured,coverage,unifiedProductionTransportVerified:false,unifiedWheelVerified:false});
}
// Terminal inspection is separate from the scenario runner. Read adapters
// are supplied by the existing scoped provider; all mutation capabilities
// are replaced before entry, even if a corrupt cursor takes a wrong branch.
function v6WorkspaceW4ReadOnlyIO(io){
 const denied=()=>{throw Error("WORKSPACE_W4_REVIEW_WRITE_DENIED");};
 const copy={...io};for(const k of ["writeState","save","setHead","put","allocateId","allocateFolders","create","createFolder","createRef","importDoc","prepare","prepareSeed","run","richStep","batchUpdate","prepareBatchUpdate","post","patch","createPrivate","createMedia","recordResponse","recordDispatch","recordCreateResponse"])if(typeof copy[k]==="function")copy[k]=denied;return {...copy,writeApproved:()=>false};
}
function v6WorkspaceW4TerminalReview(S,io,kind,ready,run,want){
 const C=S.canonical,out=(status,extra={})=>({status,scenario:kind,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false,...extra}),current=io.current||io.valid,digest=io.digest||io.digestText;
 try{
  if(typeof current!=="function"||typeof digest!=="function"||current()!==true)return out("WORKSPACE_W4_ARTIFACT_SCOPE_REQUIRED");
  const before=io.readState(),pin=C(before);if(!ready(before))return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
  const r=run(v6WorkspaceW4ReadOnlyIO(io));
  if(r?.status!==want||r.productionWritesAuthorized!==false||r.liveW4Passed===true||r.activated===true||current()!==true||C(io.readState())!==pin)return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  const stateSha256=digest(pin),observationSha256=digest(C(r)),body={schema:1,kind:"WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1",scenario:kind,stateSha256,observationSha256,terminalStatus:want,sourceWrites:0,gatePassed:false,releaseAuthorized:false};
  return out("WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED",{component:{...body,seal:digest(C(body))}});
 }catch(e){if(e?.v5Deferred)throw e;return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");}
}
function createV6WorkspaceAcceptance(io){
 const C=v6NativeCanonical,clean=v6WorkspaceCleanObservation,same=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sp=io.spec,b=io.binding,hash=x=>io.digestText(C(x));
 const rich=io.rich===true&&sp.profile==="DOC_MARKDOWN_V1",texts=rich?v6WorkspaceAcceptanceRichTexts(io.structured):v6WorkspaceFixtureTexts();
 const phases=rich?[["EDIT","GIT",1],["SYNC","G2D","UPDATE"],["NOOP"],["EDIT","DRIVE",2],["SYNC","D2G","UPDATE"],["NOOP"]]:[["SYNC","D2G","CREATE"],["NOOP"],["EDIT","GIT",1],["SYNC","G2D","UPDATE"],["NOOP"],["EDIT","DRIVE",0],["SYNC","D2G","UPDATE"],["NOOP"],["EDIT","DRIVE",1],["EDIT","GIT",2],["CONFLICT"],["REPLAY_CONFLICT"]];
 const pin=hash([rich?(io.structured==="table"?"WORKSPACE_TABLE_ACCEPTANCE_V1":io.structured==="lists"?"WORKSPACE_LIST_ACCEPTANCE_V1":io.structured===true?"WORKSPACE_STRUCTURED_ACCEPTANCE_V1":"WORKSPACE_RICH_ACCEPTANCE_V1"):"WORKSPACE_LITERAL_ACCEPTANCE_V1",b,sp,io.documentId,io.initial,io.baseCommit]),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 let s=io.readState();
 function save(next){if(!io.valid()||!same(io.readState(),s))throw Error("WORKSPACE_ACCEPTANCE_STATE_CHANGED");io.writeState(next);if(!same(io.readState(),next))throw Error("WORKSPACE_ACCEPTANCE_STATE_READBACK");s=next;}
 function snapshot(o){return {d:clean(o.d),g:clean(o.g),rowHash:hash(o.row||null)};}
 function observe(){
  const o=io.observe();if(!io.valid()||o.d?.id!==io.documentId||o.d.state!=="PRESENT"||o.d.verified!==true||o.g?.verified!==true||!["PRESENT","ABSENT"].includes(o.g.state)||[o.d,o.g].some(x=>x.path!==sp.path||x.profile!==sp.profile||x.state==="PRESENT"&&(!x.bytes||io.digestBytes(x.bytes)!==x.contentSha256||!texts.some(t=>io.digestBytes(io.encode(t))===x.contentSha256))))throw Error("WORKSPACE_ACCEPTANCE_OBSERVATION");
  return o;
 }
 const progress=(status,extra={})=>out(status,{stage:s.stage,total:phases.length,...extra});
 function advance(o,kind){const phase=s.stage,evidence=rich&&kind.startsWith("SYNC_")?{receipt:o.row.lastExchange}:rich&&kind==="EDIT_DRIVE"?{nativeEvidenceSha256:s.pending.plan.nativeEvidenceSha256,targetStructureSha256:s.pending.plan.targetStructureSha256}:{};save({...s,stage:phase+1,expect:snapshot(o),pending:null,completed:[...s.completed,{stage:phase,kind,proof:hash(snapshot(o)),...evidence}]});return progress("WORKSPACE_ACCEPTANCE_PROGRESS",{completed:kind});}
 function hold(reason){return progress("WORKSPACE_ACCEPTANCE_REVIEW_REQUIRED",{reason});}
 function queueWitness(o){
  if(rich||typeof io.queueWitness!=="function")return null;
  const x=io.queueWitness(s.stage,o);
  // Historical cursor gaps remain explicitly unverified; never block or
  // rewrite a legacy scenario merely to fabricate missing earlier samples.
  if(["WORKSPACE_UNIFIED_LITERAL_WITNESS_RECORDED","WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP"].includes(x.status))return null;
  return progress("WORKSPACE_ACCEPTANCE_QUEUE_WITNESS_STEP",{step:x.status,reason:x.detail||null});
 }
 function step(){
  if(!io.valid()||b?.productionTarget!==false||b.mode!=="ISOLATED_VALIDATION_ONLY"||(!rich&&sp.profile!=="DOC_TEXT_V1")||!H(pin))return out("WORKSPACE_ACCEPTANCE_SCOPE_REQUIRED");
  const o=observe(),now=snapshot(o);
  if(!s){
   const alpha=rich?texts[0]:v6WorkspaceFixtureTextAt(io.initial.initialSha256,t=>io.digestBytes(io.encode(t)),0),t=v6StrictUtf8(o.d.bytes);
   if(rich){
    const r=o.row?.lastExchange;
    if(!r||r.kind!=="EXCHANGE_READBACK"||r.action!=="G2D_CREATE_CANDIDATE"||r.key!==io.initial.createKey||r.creationProof?.createdObjectId!==io.documentId||r.creationProof?.structure?.kind!==v6WorkspaceAcceptanceStructure(io.structured)||!io.receipt(r)||o.row.pending||o.row.prepared||!same(r.destination,now.d)||o.g.state!=="PRESENT"||o.g.commit!==io.baseCommit||o.g.contentSha256!==o.d.contentSha256||o.g.blob!==o.row.baseline?.gitBlob||t!==alpha)return out("WORKSPACE_ACCEPTANCE_PRISTINE_FIXTURE_REQUIRED");
    save({schema:1,pin,stage:0,terminal:true,expect:now,pending:null,completed:[],creationReceipt:r});
   }else{
    if(o.row||o.g.state!=="ABSENT"||o.g.commit!==io.baseCommit||o.d.version!==io.initial.initialVersion||o.d.contentSha256!==io.initial.initialSha256||alpha===null||t!==alpha)return out("WORKSPACE_ACCEPTANCE_PRISTINE_FIXTURE_REQUIRED");
    save({schema:1,pin,stage:0,terminal:t.endsWith("\n"),expect:now,pending:null,completed:[]});
   }return progress("WORKSPACE_ACCEPTANCE_PINNED");
  }
  if(s.schema!==1||s.pin!==pin||!Number.isSafeInteger(s.stage)||s.stage<0||s.stage>phases.length||!Array.isArray(s.completed)||s.completed.length!==s.stage||s.completed.some((x,i)=>x.stage!==i||!H(x.proof))||typeof s.terminal!=="boolean"||!s.expect||s.expect.d?.id!==io.documentId||!H(s.expect.rowHash))throw Error("WORKSPACE_ACCEPTANCE_STATE");
  if(rich&&(!s.creationReceipt||s.creationReceipt.key!==io.initial.createKey||!io.receipt(s.creationReceipt)))return hold("RICH_CREATE_RECEIPT_CHANGED");
  if(rich&&s.stage===phases.length&&(!s.completed[1]?.receipt||!io.receipt(s.completed[1].receipt)||!s.completed[4]?.receipt||!io.receipt(s.completed[4].receipt)||!H(s.completed[3]?.nativeEvidenceSha256)||!H(s.completed[3]?.targetStructureSha256)))return hold("RICH_COMPLETED_EVIDENCE_CHANGED");
  if(s.stage===phases.length)return !s.pending&&same(now,s.expect)?progress(rich?"WORKSPACE_ACCEPTANCE_RICH_SCENARIO_VERIFIED":"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED",{sameDocument:true,conflictPreserved:!rich,liveW4Passed:false}):hold("COMPLETED_SCENARIO_CHANGED");
  const [kind,side,n]=phases[s.stage],expected=s.expect,pairSame=same(now.d,expected.d)&&same(now.g,expected.g);
  if(kind==="EDIT"){
   const text=rich?texts[n]:v6WorkspaceFixtureTextAt(io.initial.initialSha256,t=>io.digestBytes(io.encode(t)),n);if(text===null)return hold("FIXTURE_EXPORT_ENVELOPE_REVIEW");const target=io.digestBytes(io.encode(text)),k=hash(["SYNTHETIC_ACTOR",pin,s.stage,expected,target]);
   if(now.rowHash!==expected.rowHash)return hold("ACTOR_JOURNAL_CHANGED");
   if(!s.pending){
    if(!pairSame||o.row?.pending||o.row?.prepared)return hold("ACTOR_PRECONDITION");
    let evidence=null;
    if(rich&&side==="DRIVE"){const prep=io.beforeDriveEdit?.(o);if(prep?.status!=="WORKSPACE_FIXTURE_READY_TO_EXCHANGE"||!H(prep.evidenceSha256))return progress("WORKSPACE_ACCEPTANCE_ACTOR_PREPARATION",{step:prep?.status||"HOLD",task:prep?.task||null,reason:prep?.reason||null,providerStatus:prep?.providerStatus||null});evidence=prep.evidenceSha256;}
    const p=io.actor.plan(side,o,text,k);if(evidence)p.nativeEvidenceSha256=evidence;if(p.key!==k||p.sha256!==target||p.side!==side)return hold("ACTOR_PLAN");
    const dispatch=io.actor.prepareDispatch(p,expected,text);io.actor.reserve(side);save({...s,pending:{plan:p,response:null}});
    // The response may be lost. Do not repeat a mutation on the next run.
    const response=dispatch();save({...s,pending:{plan:p,response}});return progress("WORKSPACE_ACCEPTANCE_ACTOR_DISPATCHED",{side});
   }
   const p=s.pending.plan;
   if(p?.key!==k||p.side!==side||p.sha256!==target||rich&&side==="DRIVE"&&!H(p.nativeEvidenceSha256))return hold("ACTOR_INTENT_CHANGED");
   const changed=side==="DRIVE"?now.d:now.g,prior=side==="DRIVE"?expected.d:expected.g,unchanged=side==="DRIVE"?same(now.g,expected.g):same(now.d,expected.d);
   if(!unchanged||changed.contentSha256!==target||side==="DRIVE"&&(changed.id!==prior.id||changed.version===prior.version)||side==="GIT"&&changed.commit===prior.commit||!io.actor.verify(p,o,s.pending.response))return hold("ACTOR_DISPATCH_UNCERTAIN_NO_RETRY");
   return advance(o,"EDIT_"+side);
  }
  if(s.pending)return hold("UNEXPECTED_ACTOR_INTENT");
  if(kind==="SYNC"){
   const d2g=side==="D2G",source=d2g?expected.d:expected.g,dest=d2g?expected.g:expected.d,from=d2g?now.d:now.g,to=d2g?now.g:now.d,r=o.row?.lastExchange;
   if(!same(from,source))return hold("SYNC_SOURCE_CHANGED");
   if(r&&r.kind==="EXCHANGE_READBACK"&&(!rich||r.nativeEvidenceSha256&&H(r.nativeEvidenceSha256)&&(!d2g?H(r.nativeStructureSha256):true))&&r.direction===side&&r.action===side+"_"+n+"_CANDIDATE"&&same(r.source,source)&&same(r.previousDestination,dest)&&same(r.destination,to)&&to.state==="PRESENT"&&to.contentSha256===source.contentSha256&&!o.row.pending&&!o.row.prepared&&same(r.baseline,o.row.baseline)&&o.row.baseline?.driveId===io.documentId&&o.row.baseline.driveVersion===now.d.version&&o.row.baseline.gitBlob===now.g.blob&&o.row.baseline.contentSha256===now.d.contentSha256&&io.receipt(r))return advance(o,"SYNC_"+side+"_"+n);
   const pending=o.row?.pending||o.row?.prepared;
   if(pending&&(pending.direction!==side||pending.action!==side+"_"+n+"_CANDIDATE"||!same(pending.source,source)||!same(pending.destination,dest)))return hold("SYNC_INTENT_CHANGED");
   if(!pending&&(!pairSame||now.rowHash!==expected.rowHash)||pending&&(!pairSame&&(!o.row.pending||to.contentSha256!==source.contentSha256)))return hold("SYNC_DESTINATION_CHANGED");
   if(!pending){const w=queueWitness(o);if(w)return w;}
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
   const w=queueWitness(o);if(w)return w;
   const result=io.run(o);return progress("WORKSPACE_ACCEPTANCE_CONFLICT_STEP",{step:result.status,reason:result.reason||null,task:result.task||null,providerStatus:result.providerStatus||null});
  }
  if(now.rowHash!==expected.rowHash)return hold("REPLAY_JOURNAL_CHANGED");
  const w=queueWitness(o);if(w)return w;
  const r=io.run(o),want=kind==="NOOP"?"NOOP":"CONFLICT_ALREADY_PRESERVED";
  if(r.status!==want)return hold("REPLAY_NOT_IDEMPOTENT");
  const after=observe();if(!same(snapshot(after),now))return hold("REPLAY_MUTATED");
  return advance(after,kind);
 }
 // Do not use step() for this review: its incomplete branches mutate.
 function review(){
  const want=rich?"WORKSPACE_ACCEPTANCE_RICH_SCENARIO_VERIFIED":"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED";
  if(!s||!io.valid()||b?.productionTarget!==false||b.mode!=="ISOLATED_VALIDATION_ONLY"||s.schema!==1||s.pin!==pin||s.stage!==phases.length||s.pending!==null||!Array.isArray(s.completed)||s.completed.length!==phases.length||typeof s.terminal!=="boolean"||!s.expect)return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
  const expectedKinds=phases.map(([k,side,n])=>k==="EDIT"?"EDIT_"+side:k==="SYNC"?"SYNC_"+side+"_"+n:k==="CONFLICT"?"CONFLICT_PRESERVED":k);
  if(s.completed.some((x,i)=>x.stage!==i||x.kind!==expectedKinds[i]||!H(x.proof)))return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  const o=observe(),now=snapshot(o);
  if(!same(now,s.expect)||s.completed.at(-1).proof!==hash(now)||o.row?.pending||o.row?.prepared||!o.row||o.g.state!=="PRESENT")return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  let evidence;
  if(rich){
   const last=o.row.lastExchange;
   if(last?.kind!=="EXCHANGE_READBACK"||last.direction!=="D2G"||last.action!=="D2G_UPDATE_CANDIDATE"||!H(last.nativeEvidenceSha256)||!io.receipt(last))return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
   const create=s.creationReceipt,update=s.completed[1]?.receipt,final=s.completed[4]?.receipt,actor=s.completed[3];
   if(create?.key!==io.initial.createKey||create?.creationProof?.createdObjectId!==io.documentId||update?.action!=="G2D_UPDATE_CANDIDATE"||!same(final,last)||![create,update,final].every(r=>r&&io.receipt(r))||!H(actor.nativeEvidenceSha256)||!H(actor.targetStructureSha256)||now.d.contentSha256!==now.g.contentSha256)return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
   evidence=[create,update,final,actor.nativeEvidenceSha256,actor.targetStructureSha256];
  }else{
   const r=o.row.lastConflictReceipt;
   if(r?.kind!=="CONFLICT_PRESERVED"||r.key!==o.row.lastConflict||!same(r.drive,now.d)||!same(r.git,now.g)||!H(r.nativeEvidenceSha256)||!io.receipt(r)||now.d.contentSha256===now.g.contentSha256)return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
   const v=io.verifyConflict(r.key,o.d,o.g);
   if(v?.verified!==true||v.key!==r.key||v.driveSha256!==now.d.contentSha256||v.gitSha256!==now.g.contentSha256)return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
   // Conflict settlement deliberately replaces the lastExchange field.
   // Do not invent a historical receipt from the final conflict row.
   evidence=[r,v];
  }
  if(!same(snapshot(observe()),now)||!same(io.readState(),s)||!io.valid())return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  return out(want,{sameDocument:true,stage:s.stage,total:phases.length,terminalSnapshotSha256:hash(now),receiptEvidenceSha256:hash(evidence),historicalPhaseProofsComplete:false,liveW4Passed:false});
 }
 return {step,review};
}
function novelV6WorkspaceAcceptanceStep(){return novelV6WorkspaceFixtureRun_(undefined,true);}
function novelV6WorkspaceAcceptance(){
 const start=Date.now();let r,n=0;do{r=novelV6WorkspaceAcceptanceStep();n++;if(!["WORKSPACE_ACCEPTANCE_PINNED","WORKSPACE_ACCEPTANCE_PROGRESS","WORKSPACE_ACCEPTANCE_ACTOR_DISPATCHED","WORKSPACE_ACCEPTANCE_SYNC_STEP","WORKSPACE_ACCEPTANCE_CONFLICT_STEP"].includes(r.status)||r.step==="HOLD"||r.step?.includes("REVIEW")||r.providerStatus?.includes("REVIEW"))break;}while(n<2&&Date.now()-start<90000);
 return {...r,stepsThisRun:n};
}


// The actual fence, read bridge, pinned Git, Git/Docs writer protocols,
// checkpoint store, private versions and runner stage are exercised together.
// Provider service responses and native evidence witnesses are simulated.
function testV6WorkspaceAcceptance(S,localFixtureFactory=null){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},C=S.canonical,clone=x=>JSON.parse(JSON.stringify(x));
 const digest=localFixtureFactory?.digest||(s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);}),bytes=s=>Array.from(unescape(encodeURIComponent(s)),c=>c.charCodeAt(0)),db=b=>digest(v6StrictUtf8(b)),sha=x=>digest(C(x)).slice(0,40);
 function fixture(withQueue=false,withAuthor=false,withWheel=false,googleEnvelope=false,local=false){
  const run=withAuthor?"w4a-acceptance":"acceptance",F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",alpha=v6WorkspaceFixtureTexts()[googleEnvelope?6:1],sp={path:"小說/測試/V6-fixture-"+run+".txt",profile:"DOC_TEXT_V1",mime:"text/plain"},layout=[{id:"fixture",name:"V6_WORKSPACE_FIXTURE_"+run},{id:"novels",name:"小說"},{id:"tests",name:"測試"}],fixtures=[{documentId:"doc",name:"V6-fixture-"+run,...sp,origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],b={repository:"Secileya/Novel",writerId:"writer",rootId:"fixture",ref:"validation/novel-v6-workspace-"+run,mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,fixtureSeal:digest(C({layout,fixtures}))},g={schema:2,ownerApproved:true,writerId:"writer",mode:b.mode,productionTarget:false,binding:b,layout,fixtures,fixtureDocumentIds:["doc"]},privateB={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:privateB}};
  const base={ownedByMe:true,shared:false,trashed:false,version:"1"},f={state:null,allowed:true,head:null,text:alpha,version:"1",revision:"r1",objects:new Map,heads:new Map,private:new Map,seq:0,held:false,gitWrites:0,docWrites:0,prep:new Map,loseGit:false,loseDoc:false,reserveFail:false,counts:{fetch:0,drive:0,blob:0},maxCounts:{fetch:0,drive:0,blob:0}};
  const disk=local?localFixtureFactory({f,b,sp,alpha}):null;if(disk)f.localReadback=disk.readback;
  const meta={root:{...base,id:"root",name:"root",mime:F},fixture:{...base,...layout[0],parents:["root"],mime:F},novels:{...base,...layout[1],parents:["fixture"],mime:F},tests:{...base,...layout[2],parents:["novels"],mime:F},doc:{...base,id:"doc",name:fixtures[0].name,parents:["tests"],mime:DOC,canDownload:true,appProperties:{novelV6Writer:b.writerId,novelV6WorkspaceFixture:b.fixtureSeal}}};
  const count=(lane,fn)=>{f.counts[lane]++;return fn();},m=k=>count("drive",()=>k==="doc"?{...meta.doc,version:f.version}:clone(meta[k])),list=p=>count("drive",()=>({complete:true,items:Object.keys(meta).filter(k=>meta[k].parents?.[0]===p).map(k=>k==="doc"?{...meta.doc,version:f.version}:clone(meta[k]))}));
  const fence=createV6WorkspaceFixtureFence({current:()=>f.allowed,noTriggers:()=>true,meta:m,ownerOnly:()=>count("drive",()=>true),list,digestText:digest,digestBytes:db,bootstrapProof:()=>true},b,g,cfg);
  const trees=new Map(),commits=new Map(),blobs=new Map(),entry=(path,type,sha,size)=>({path,type,mode:type==="tree"?"040000":"100644",sha,...(size===undefined?{}:{size})}),tree=rows=>{const a=rows.slice().sort((x,y)=>x.path.localeCompare(y.path)),k=sha(["TREE",a]);trees.set(k,{sha:k,truncated:false,tree:a});return k;},commit=(t,parent,msg)=>{const a={tree:{sha:t},parents:parent?[{sha:parent}]:[],message:msg},k=sha(["COMMIT",a]);commits.set(k,{...a,sha:k});return k;};
  const baseCommit=disk?disk.baseCommit:commit(tree([entry("unchanged.txt","blob",sha(["FIXED"]),1),...(withWheel?[entry("小說","tree",tree([]))]:[])]),null,"base");f.head=baseCommit;
  const get=p=>count("fetch",()=>{if(disk)return disk.get(p);if(p==="/git/ref/heads/"+b.ref)return {ref:"refs/heads/"+b.ref,object:{type:"commit",sha:f.head}};const k=p.split("/").pop();if(p.startsWith("/git/commits/"))return clone(commits.get(k));if(p.startsWith("/git/trees/"))return clone(trees.get(k));throw Error("mock GET");});
  const git=createV6PinnedGit({repository:b.repository,branch:b.ref,maxBytes:4096,get:v6ImmutableGitReadCache(get),gitBytes:k=>count("fetch",()=>disk?disk.gitBytes(k):blobs.get(k).slice()),gitBlob:bs=>disk?disk.gitBlob(bs):sha(["BLOB",Array.from(bs)]),digestBytes:db,reserve:()=>{}});
  const gitWriter={git,get,checkIsolation:()=>f.allowed,maxBytes:4096,digestBytes:db,base64:bs=>disk?disk.base64(bs):v6StrictUtf8(bs),post:(p,v)=>count("fetch",()=>{
   if(disk)return disk.post(p,v);
   if(p==="/git/blobs"){const bs=bytes(v.content),k=git.gitBlob(bs);blobs.set(k,bs);return {sha:k};}
   if(p==="/git/trees"){const e=v.tree[0],name=e.path.split("/").pop(),leaf=tree([entry(name,"blob",e.sha,blobs.get(e.sha).length)]),middle=tree([entry("測試","tree",leaf)]),prev=trees.get(v.base_tree).tree.filter(x=>x.path!=="小說");return {sha:tree([...prev,entry("小說","tree",middle)])};}
   if(p==="/git/commits"){const k=commit(v.tree,v.parents[0],v.message);if(f.changeBeforeRef){f.changeBeforeRef=false;f.text=v6WorkspaceFixtureTexts()[3];f.version="2";}return clone(commits.get(k));}throw Error("mock POST");
  }),patch:(p,v)=>count("fetch",()=>{if(disk)return disk.patch(p,v);if(p!=="/git/refs/heads/"+b.ref||v.force!==false||commits.get(v.sha).parents[0].sha!==f.head)throw Error("CAS");if(f.loseBeforeGit){f.loseBeforeGit=false;throw Error("lost before Git ref mutation");}f.head=v.sha;f.gitWrites++;if(f.loseGit){f.loseGit=false;throw Error("lost Git response");}return {ref:"refs/heads/"+b.ref,object:{sha:f.head}};})};
  const nativeText=()=>googleEnvelope?f.text.slice(1).replace(/\r\n/g,"\n")+"\n":f.text;
   const doc=()=>count("fetch",()=>({documentId:"doc",revisionId:f.revision,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+nativeText().length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT"},elements:[{startIndex:1,endIndex:1+nativeText().length,textRun:{content:nativeText(),textStyle:{}}}]}}]}}}]}));
  const batchUpdate=(id,p)=>count("fetch",()=>{if(id!=="doc"||p.writeControl.requiredRevisionId!==f.revision)throw Error("DOC_CAS");let t=nativeText();for(const r of p.requests){if(r.deleteContentRange){const {startIndex,endIndex}=r.deleteContentRange.range;t=t.slice(0,startIndex-1)+t.slice(endIndex-1);}else{const {index}=r.insertText.location;t=t.slice(0,index-1)+r.insertText.text+t.slice(index-1);}}f.text=googleEnvelope?"\uFEFF"+t.slice(0,-1).replace(/\n/g,"\r\n"):t;f.version=String(Number(f.version)+1);f.revision="r"+f.version;f.docWrites++;if(f.loseDoc){f.loseDoc=false;throw Error("lost Docs response");}return {documentId:id,writeControl:{requiredRevisionId:f.revision}};});
  const reader=createV6WorkspaceReadBridge({git,placement:{verifyReadParent:()=>fence.verify(sp).parentId,childrenByNames:(p,names)=>{const r=list(p);return {...r,items:r.items.filter(x=>names.includes(x.name))};}},privateIO:{meta:m,privateOwnerOnly:()=>count("fetch",()=>true),readSource:()=>count("fetch",()=>bytes(f.text))},digestBytes:db,maxBytes:4096,isDerived:()=>false});
  const readDrive=()=>fence.observation(sp,reader.drive(sp),"DRIVE"),readGit=()=>fence.observation(sp,reader.git(sp),"GIT"),key=digest(C([b.writerId,b.rootId,b.ref,sp.path,sp.profile]));
  const storage={digest,lock:fn=>{if(f.held)throw Error("nested");f.held=true;try{return fn();}finally{f.held=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{const k="j"+(++f.seq);f.objects.set(k,s);return k;},get:k=>f.objects.get(k)};
  const initial={documentId:"doc",initialVersion:"1",initialRevisionId:"r1",initialSha256:digest(alpha)},root={myDriveId:"root",workspaceId:"fixture",writeRootId:"novels"},pin=digest(C(["UNIFIED_LITERAL_QUEUE_V1",b,sp,root,"doc","tests"])),wio={binding:b,spec:sp,root,documentId:"doc",parentId:"tests",pin,rowKey:digest(C(["PATH",sp.path,null,null])),storage,digest,digestBytes:db,allowedDigest:fence.allowedDigest,current:()=>f.allowed,read:()=>clone(f.queueWitness||null),save:x=>{f.queueWitness=clone(x);},now:()=>1000,gitRoot:k=>disk?disk.get("/git/commits/"+k)?.tree.sha:commits.get(k)?.tree.sha,recheck:o=>f.allowed&&f.version===o.d.version&&f.head===o.g.commit};
  f.queueSummary=()=>v6WorkspaceLiteralWitnessSummary(S,wio);
  function step(){
   f.counts={fetch:0,drive:0,blob:0};
   const journal=buildV6WorkspaceExchangeJournal(S,storage,b),observe=()=>({d:readDrive(),g:readGit(),row:journal.lock(()=>journal.get(key))}),scope=()=>f.allowed&&fence.verifySource(sp).documentId==="doc",currentDrive=o=>scope()&&o.id==="doc"&&o.version===f.version;
   const priv={held:()=>f.held,checkBinding:()=>true,digestText:digest,digestBytes:db,allocateId:()=>"p"+(++f.seq),privateOwnerOnly:()=>true,readPrivate:k=>f.private.get(k)||null,createPrivate:(j,bs,b)=>{if(f.private.has(j.objectId))throw Error("duplicate");f.private.set(j.objectId,{meta:{...base,id:j.objectId,name:j.name,mime:j.mime,parents:[b.folderId],version:"1",appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:bs.slice()});}};
   const preserve=createV6WorkspacePrivateVersions(S,priv,privateB,journal),witness=(sp,o)=>({verified:!f.nativeUnavailable,coverage:{renderedImages:0,originalUploadDisposition:"NO_IMAGE_LOCATORS_OBSERVED"},sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:digest("synthetic native witness "+o.version),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true,fresh:()=>currentDrive(o)});
   if(withAuthor){const meter=createV6UnifiedTelemetry(()=>withWheel?f.wheelNow:1000,()=>({...f.counts}));const authorIO={binding:b,spec:sp,initial:{...initial,parentId:"tests"},baseCommit,storage,current:()=>f.allowed,root,digest,digestBytes:db,allowedDigest:fence.allowedDigest,observe:()=>({d:readDrive(),g:readGit()}),gitRoot:k=>disk?disk.get("/git/commits/"+k)?.tree.sha:commits.get(k)?.tree.sha,gitWriter,privateIO:priv,privateBinding:privateB,nativeWitness:witness,archivedNativeWitness:(sp,o,h)=>{const w=witness(sp,o);return w.evidenceSha256===h?w:null;},docsWriter:{document:doc,batchUpdate,currentDrive},prepareNative:()=>({status:f.nativeUnavailable?"WORKSPACE_FIXTURE_PREPARATION_STEP":"WORKSPACE_FIXTURE_READY_TO_EXCHANGE"}),reserve:()=>{if(f.reserveFail)throw Error("budget");},now:()=>withWheel?f.wheelNow:1000,meter};
    if(!withWheel)return runV6WorkspaceIsolatedLiteralAuthor(S,authorIO);
    f.wheelNow=(f.wheelNow||43200000)+60000;
    // Separate synthetic folder provider, never touches author fixture IDs.
    if(!f.folder){const fd={state:null,seq:0,alloc:0,writes:0,heads:new Map,objects:new Map,drive:new Map([["root",{id:"root",...base,mime:F}]])};f.folder=fd;}
    const folder=f.folder;
    function folderStep(current){
     const meta=k=>clone(folder.drive.get(k)||null),children=p=>({complete:true,items:[...folder.drive.values()].filter(m=>m.parents?.[0]===p).map(clone)}),io={digest,current,writeApproved:current,now:()=>f.wheelNow,lock:fn=>fn(),head:k=>folder.heads.get(k)||null,setHead:(k,v)=>folder.heads.set(k,clone(v)),put:(k,v)=>{const id="fj"+(++folder.seq);folder.objects.set(id,v);return id;},get:k=>folder.objects.get(k),readState:()=>clone(folder.state),writeState:s=>{folder.state=clone(s);},meta,findId:meta,children,ownerOnly:()=>true,protectedId:k=>["root","fixture","novels","tests","doc"].includes(k),allocateId:()=>"folder"+(++folder.alloc),reserve:()=>{},create:m=>{if(!current()||folder.drive.has(m.id))throw Error("folder scope");folder.drive.set(m.id,{...base,mime:F,...m});folder.writes++;return {id:m.id};}};
     const c=v6WorkspaceGeneralFolderContract(S,io,b,"root",b.writerId,run);
     return runV6WorkspaceGeneralFolderFixture(S,io,c);
    }
    return runV6WorkspaceIsolatedAuthorWheel(S,{pin:digest("isolated wheel"),current:()=>f.allowed,now:()=>f.wheelNow,day:()=>"2026-12-15",dayElapsedMs:()=>f.wheelNow,uuid:()=>"w"+(++f.seq),atomic:fn=>fn(),read:()=>clone(f.wheel||null),write:x=>{f.wheel=clone(x);},reserve:()=>!f.wheelReserveFail,meter,step:(lane,current)=>{if(lane==="FOLDER")return folderStep(current);if(["METADATA","DISCOVERY","READING","EXCEPTION"].includes(lane))return v6WorkspaceLiteralPairEvidence(S,{current,root:"root",verify:fence.verify,meta:m,list,ownerOnly:()=>count("drive",()=>true),head:git.head,get,digest,storage,git,encode:t=>Array.from(unescape(encodeURIComponent(t)),c=>c.charCodeAt(0)),digestBytes:db,texts:fence.texts,allowedDigest:fence.allowedDigest},b,g,sp,lane);const x={...authorIO,lane,current};if(!f.updateMode)return runV6WorkspaceIsolatedLiteralAuthor(S,x);const actor=createV6WorkspaceAcceptanceActor({spec:sp,binding:b,digestText:digest,digestBytes:db,encode:bytes,gitWriter,document:doc,batchUpdate,observe:()=>({...authorIO.observe(),row:null}),valid:current,reserve:()=>{if(f.reserveFail)throw Error("budget");}});return runV6WorkspaceIsolatedAuthorUpdates(S,{...x,actor,readProgress:()=>clone(f.updateProgress||null),writeProgress:v=>{f.updateProgress=clone(v);}});}});
   }
   const queue=createV6WorkspaceSyntheticQueue(S,{...storage,current:()=>f.allowed,allowed:(spec,h)=>fence.allowedDigest(h),digestBytes:db},b,sp);
   const engine=createV6WorkspaceProviderExchange(S,{admit:queue.admit,staged:true,verifyPreserved:preserve.verify,reserveDispatch:()=>{if(f.reserveFail)throw Error("budget");},gitWriter,docsWriter:{document:doc,batchUpdate,digestText:digest,digestBytes:db,currentDrive,checkIsolation:scope},journal,readDrive,readGit,nativePreservationWitness:witness,checkIsolation:scope,digestBytes:db,digestText:digest,preserveBoth:preserve.preserve},b);
   const runner=o=>v6WorkspaceFixtureExecutionStep({exchange:()=>engine.run(sp,b),counts:()=>f.counts,prepare:d=>{const k=d.version,i=f.prep.get(k)||0;if(i<3){f.prep.set(k,i+1);return {status:"WORKSPACE_FIXTURE_PREPARATION_STEP",task:["COPY","STRUCTURE","DOCX"][i]};}return {status:"WORKSPACE_FIXTURE_READY_TO_EXCHANGE"};}},o);
   const actor=createV6WorkspaceAcceptanceActor({spec:sp,binding:b,digestText:digest,digestBytes:db,encode:bytes,gitWriter,document:doc,batchUpdate,observe,valid:()=>f.allowed,reserve:()=>{if(f.reserveFail)throw Error("budget");}});
   const meter=createV6UnifiedTelemetry(()=>1000,()=>({...f.counts}));wio.meter=meter;wio.observePreview=observe;
   const a=createV6WorkspaceAcceptance({spec:sp,binding:b,documentId:"doc",initial,baseCommit,digestText:digest,digestBytes:db,encode:bytes,observe:withQueue?()=>meter.measure("OTHER",observe):observe,...(withQueue?{queueWitness:(stage,o)=>v6WorkspaceLiteralQueueWitness(S,wio,stage,o)}:{}),valid:()=>f.allowed,readState:()=>clone(f.state),writeState:s=>{f.state=clone(s);},run:runner,actor,receipt:r=>journal.lock(()=>journal.readReceipt(r)),verifyConflict:(k,d,g)=>journal.lock(()=>preserve.verify(k,d,g))});
   try{return f.reviewOnly?a.review():a.step();}finally{for(const k of Object.keys(f.counts))f.maxCounts[k]=Math.max(f.maxCounts[k],f.counts[k]);}
  }
  f.step=step;f.advanceTo=n=>{for(let i=0;i<100&&(!f.state||f.state.stage<n);i++){const r=step();if(r.status.includes("REVIEW")||r.step==="HOLD"||r.step?.includes("REVIEW"))throw Error("stage "+f.state?.stage+" "+C(r));}if(f.state.stage!==n)throw Error("advance incomplete");};f.finish=()=>{f.advanceTo(12);return step();};return f;
 }
 const f=fixture(),r=f.finish();ok("automated staged acceptance completes all twelve phases",r.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&f.state.completed.length===12&&r.liveW4Passed===false);
 const bom=fixture(false,false,false,true),br=bom.finish();ok("Google BOM export fixture executes all twelve phases",br.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&bom.text===v6WorkspaceFixtureTexts()[8]&&bom.gitWrites===4&&bom.docWrites===3);
 ok("two actual adapter directions plus initial and later Drive edits",f.gitWrites===4&&f.docWrites===3&&f.text===v6WorkspaceFixtureTexts()[3]);
 ok("three idempotent replays and preserved conflict",f.state.completed.filter(x=>x.kind==="NOOP").length===3&&f.state.completed.at(-2).kind==="CONFLICT_PRESERVED"&&f.state.completed.at(-1).kind==="REPLAY_CONFLICT"&&f.private.size>=7);
 const count=f.gitWrites+f.docWrites;ok("completed restart read-only",f.step().status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&f.gitWrites+f.docWrites===count);
 ok("mock logical service calls measured per step",f.maxCounts.fetch>0&&f.maxCounts.drive>0&&f.maxCounts.fetch<260&&f.maxCounts.drive<260);
 const a=fixture();a.advanceTo(2);a.loseGit=true;ok("lost Git actor response does not advance checkpoint",fails(a.step)&&a.state.stage===2&&a.state.pending!==null);const writes=a.gitWrites;ok("Git actor exact commit reconciles without replay",a.step().status==="WORKSPACE_ACCEPTANCE_PROGRESS"&&a.state.stage===3&&a.gitWrites===writes);
 const d=fixture();d.advanceTo(5);d.loseDoc=true;ok("lost native actor response retained",fails(d.step)&&d.state.pending!==null);const dw=d.docWrites;ok("same content without response does not prove actor",d.step().reason==="ACTOR_DISPATCH_UNCERTAIN_NO_RETRY"&&d.docWrites===dw);
 const e=fixture();e.advanceTo(2);e.reserveFail=true;ok("reserve failure before actor intent safe",fails(e.step)&&!e.state.pending&&e.gitWrites===1);e.reserveFail=false;ok("budget retry proceeds",e.step().status==="WORKSPACE_ACCEPTANCE_ACTOR_DISPATCHED");
 const z=fixture();z.advanceTo(3);z.text=v6WorkspaceFixtureTexts()[5];z.version="20";ok("unexpected author edit not overwritten",z.step().reason==="SYNC_DESTINATION_CHANGED"&&z.docWrites===0);
 const q=fixture();q.advanceTo(1);q.allowed=false;ok("revoked owner blocks scenario",fails(q.step)&&q.gitWrites===1);
 const c=fixture();c.advanceTo(11);let p;for(const x of c.private.values())p=x;p.bytes.push(65);ok("conflict replay rechecks preserved bytes",fails(c.step));
 const u=fixture(true),ur=u.finish(),summary=u.queueSummary();
 ok("unified queue actual core integrated into all eight isolated phase witnesses",ur.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&summary.status==="WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"&&summary.completed===8&&summary.coverage.map(x=>x.action).join(",")===v6WorkspaceLiteralQueueStages().map(x=>x[1]).join(","));
 ok("witness has no additional source mutation or author/main head",u.gitWrites===4&&u.docWrites===3&&!u.heads.has("v6_workspace_decision_queue")&&!u.heads.has("v6_workspace_author_writer")&&[...u.heads.keys()].some(k=>k.startsWith("v6_w4_literal_")));
 ok("real queue and observation counters captured but production wheel and W4 unverified",summary.measuredPhases.includes("OTHER")&&summary.measuredPhases.includes("QUEUE")&&summary.liveW4Passed===false&&summary.unifiedWheelVerified===false&&summary.unifiedProductionTransportVerified===false&&!C(summary).includes("fixture-acceptance"));
 ok("actual preview independently reads both sides with no grant, five private plans verified",summary.previewCompleted===5&&summary.previewTotal===5&&summary.measuredPhases.includes("PREVIEW")&&summary.coverage.filter(x=>x.previewRoute).length===5&&!u.heads.has("v6_workspace_dispatch_preview"));
 const pfirst=u.queueWitness.receipts[0].preview.head.id,praw=u.objects.get(pfirst);u.objects.set(pfirst,"tampered");ok("historical preview manifest corruption fails review",fails(u.queueSummary));u.objects.set(pfirst,praw);
 const first=u.queueWitness.receipts[0].queueHead.id,raw=u.objects.get(first);u.objects.set(first,"tampered");ok("historical immutable queue manifest corruption fails review",fails(u.queueSummary));u.objects.set(first,raw);
 const saved=u.queueWitness;u.queueWitness={...saved,receipts:saved.receipts.slice(0,2)};ok("partial historical receipt prefix reports gap",u.queueSummary().status==="WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP");u.queueWitness=saved;
 u.allowed=false;ok("revocation cannot review historical evidence",u.queueSummary().status==="WORKSPACE_UNIFIED_LITERAL_SCOPE_REQUIRED");
 const old=fixture();old.finish();ok("old completed eight-scenario fixture has no fabricated queue evidence",old.queueSummary().status==="WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP"&&old.queueSummary().completed===0);
 const reviewed=fixture();reviewed.reviewOnly=true;ok("terminal-only literal review refuses pristine scenario without creating cursor",reviewed.step().status==="WORKSPACE_W4_ARTIFACT_INCOMPLETE"&&reviewed.state===null&&reviewed.gitWrites===0);
 reviewed.reviewOnly=false;reviewed.finish();reviewed.reviewOnly=true;
 const beforeReview=C([reviewed.state,[...reviewed.heads],reviewed.seq,reviewed.gitWrites,reviewed.docWrites]),proof=reviewed.step();
 ok("terminal literal review independently verifies exact conflict bytes and receipt with no writes",proof.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&proof.historicalPhaseProofsComplete===false&&proof.receiptEvidenceSha256&&C([reviewed.state,[...reviewed.heads],reviewed.seq,reviewed.gitWrites,reviewed.docWrites])===beforeReview);
 const savedState=clone(reviewed.state);reviewed.state.completed[0].kind="NOOP";ok("terminal review rejects altered phase label",reviewed.step().status==="WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");reviewed.state=savedState;
 const priv=Array.from(reviewed.private.values()).at(-1);priv.bytes.push(7);ok("completed literal cursor cannot hide changed private conflict bytes",fails(reviewed.step)||reviewed.step().status==="WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
 const author=()=>fixture(false,true),advance=(x,phase)=>{for(let j=0;j<24;j++){const r=x.step();if(r.phase===phase||r.status===phase)return r;if(/REVIEW|HELD/.test(r.status))throw Error("isolated author "+C(r));}throw Error("isolated author progress exhausted");};
 const wa=author();advance(wa,"ADMITTED");ok("isolated author admission does not create public objects",wa.gitWrites===0&&wa.private.size===0);
 wa.nativeUnavailable=true;ok("missing native witness retains bounded preparation stage",wa.step().status==="W4_LITERAL_AUTHOR_NATIVE_PREPARATION"&&wa.gitWrites===0);wa.nativeUnavailable=false;
 advance(wa,"PREPARED");ok("shared author state machine preserves representation before source mutation",wa.gitWrites===0&&wa.private.size===1);
 wa.reserveFail=true;ok("budget reserve failure before PENDING leaves dispatch unsent",fails(wa.step)&&wa.gitWrites===0);wa.reserveFail=false;
 wa.loseGit=true;ok("actual isolated Git provider lost response after dispatch",fails(wa.step)&&wa.gitWrites===1);
 ok("shared PENDING state independently recovers exact Git commit without resend",advance(wa,"READBACK").phase==="READBACK"&&wa.gitWrites===1);
 advance(wa,"PROMOTED");const waDone=wa.step();ok("real queue baseline and shared author journal promotion verified",waDone.status==="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"&&waDone.productionCASVerified===false&&waDone.productionPromotionVerified===false&&wa.gitWrites===1&&wa.docWrites===0&&waDone.liveW4Passed===false&&!wa.heads.has("v6_workspace_author_writer")&&!wa.heads.has("v6_workspace_decision_queue"));
 ok("isolated author terminal rerun read only",wa.step().status===waDone.status&&wa.gitWrites===1);
 const wp=author();advance(wp,"PREPARED");wp.loseBeforeGit=true;ok("lost before validation ref mutation retains PENDING",fails(wp.step)&&wp.gitWrites===0);ok("unknown PENDING never retries isolated Git mutation",wp.step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&wp.gitWrites===0);
 const wc=author();advance(wc,"PREPARED");wc.text=v6WorkspaceFixtureTexts()[3];wc.version="2";ok("verified new source before dispatch cancels shared PREPARED state",wc.step().status==="AUTHOR_TRANSACTION_CANCELLED_UNSENT"&&wc.gitWrites===0);
 const wf=author();advance(wf,"PREPARED");wf.changeBeforeRef=true;ok("source drift during isolated Git object creation prevents ref publication",fails(wf.step)&&wf.gitWrites===0);ok("ref precondition failure leaves durable PENDING without resend",wf.step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&wf.gitWrites===0);
 const wr=author();advance(wr,"PREPARED");wr.allowed=false;ok("revoked isolated scope cannot send",wr.step().status==="W4_LITERAL_AUTHOR_SCOPE_REQUIRED"&&wr.gitWrites===0);
 const ww=fixture(false,true,true);ww.wheelReserveFail=true;
 ok("isolated wheel budget refusal leaves no lease or author mutation",ww.step().wheelStatus==="UNIFIED_RUNTIME_BUDGET_DEFERRED"&&!ww.wheel&&ww.gitWrites===0);
 ww.wheelReserveFail=false;let wrun=ww.step();
 ok("author lane cannot admit before independent admission",wrun.status==="W4_LITERAL_AUTHOR_WAITING_ADMISSION"&&ww.gitWrites===0);
 wrun=ww.step();ok("metadata lane settles private receipt without author writes",wrun.status==="W4_LITERAL_METADATA_WITNESS_VERIFIED"&&wrun.wheelLane==="METADATA"&&wrun.partialReadLanes.includes("METADATA")&&wrun.notCoveredLanes.length===0&&wrun.unifiedWheelVerified===false&&ww.gitWrites===0&&ww.docWrites===0);
 let terminal=null,admitted=false,phases=new Set();
 for(let j=0;j<110;j++){const r=ww.step();if(r.status==="W4_LITERAL_AUTHOR_ADMITTED"){admitted=true;if(r.wheelLane!=="ADMISSION")throw Error("wrong admission lane");}if(r.phase)phases.add(r.phase);if(r.status==="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"){terminal=r;break;}if(r.wheelStatus!=="UNIFIED_RUNTIME_STEP_RECORDED")throw Error("isolated wheel "+C(r));}
 ok("actual isolated author transaction through shared wheel settles once",admitted&&terminal?.wheelLane==="AUTHOR"&&terminal.isolatedWheelStepRecorded===true&&ww.gitWrites===1&&ww.docWrites===0&&["ADMITTED","PREPARED","READBACK","PROMOTED"].every(p=>phases.has(p)));
 ok("isolated wheel measured real supported lanes without claiming production",terminal.unifiedWheelVerified===false&&terminal.liveW4Passed===false&&terminal.logicalTelemetry.totals.some(r=>r[0]===V6_UNIFIED_TELEMETRY_STAGES.indexOf("AUTHOR"))&&terminal.logicalTelemetry.totals.some(r=>r[0]===V6_UNIFIED_TELEMETRY_STAGES.indexOf("ADMISSION"))&&!ww.wheel.lease);
 let discovery=false;for(let j=0;j<12;j++){const r=ww.step();if(r.status==="W4_LITERAL_DISCOVERY_WITNESS_VERIFIED"){discovery=true;break;}}ok("discovery lane reads exact metadata and validation Git tree through shared wheel",discovery&&ww.gitWrites===1&&ww.docWrites===0);
 let readVerified=false,exceptionVerified=false;for(let j=0;j<24;j++){const r=ww.step();if(r.status==="W4_LITERAL_READING_WITNESS_VERIFIED")readVerified=true;if(r.status==="W4_LITERAL_EXCEPTION_WITNESS_VERIFIED")exceptionVerified=true;if(readVerified&&exceptionVerified&&ww.folder.writes>0)break;}ok("reading and exception receipts through wheel with separate synthetic folder provider",readVerified&&exceptionVerified&&ww.folder.writes>0&&ww.gitWrites===1&&ww.docWrites===0);
 ww.allowed=false;ok("isolated wheel revoked cannot advance",ww.step().wheelStatus==="UNIFIED_RUNTIME_RELEASE_REQUIRED"&&ww.gitWrites===1);
 const wl=fixture(false,true,true);let lost=false,recovered=false,final=null;
 for(let j=0;j<110;j++){const r=wl.step();if(r.phase==="PREPARED"&&!lost&&!wl.gitWrites)wl.loseGit=true;if(r.wheelLane==="AUTHOR"&&r.wheelChildStatus==="UNIFIED_RUNTIME_CHILD_REVIEW"&&wl.gitWrites===1)lost=true;if(lost&&r.phase==="READBACK")recovered=true;if(r.status==="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"){final=r;break;}}
 ok("actual wheel lost write response recovers PENDING on a later author slot",lost&&recovered&&final?.isolatedWheelStepRecorded===true&&wl.gitWrites===1&&!wl.wheel.lease);
 const wu=fixture(false,true,true);let unknown=false,heldUnknown=false;
 for(let j=0;j<110;j++){const r=wu.step();if(r.phase==="PREPARED"&&!unknown)wu.loseBeforeGit=true;if(r.wheelLane==="AUTHOR"&&r.wheelChildStatus==="UNIFIED_RUNTIME_CHILD_REVIEW")unknown=true;if(unknown&&r.status==="AUTHOR_TRANSACTION_PENDING_REVIEW"){heldUnknown=true;break;}}
 ok("wheel preserves unknown PENDING rather than resending",unknown&&heldUnknown&&wu.gitWrites===0);
 const wb=fixture(false,true,true);wb.step();wb.wheel.lease={id:"interrupted",lane:"AUTHOR",until:wb.wheelNow+300000};wb.wheel.allowance.chargedMs+=V6_UNIFIED_RESERVE_MS;
 const savedTurn=wb.wheel.turn;ok("live wheel lease holds without touching transaction",wb.step().wheelStatus==="UNIFIED_RUNTIME_BUSY"&&wb.wheel.turn===savedTurn&&wb.gitWrites===0&&wb.counts.drive===0&&wb.counts.fetch===0);
 wb.wheelNow+=300000;const afterLease=wb.step();ok("expired wheel lease advances without refunding prior reservation",afterLease.wheelStatus==="UNIFIED_RUNTIME_STEP_RECORDED"&&wb.wheel.allowance.chargedMs>=V6_UNIFIED_RESERVE_MS&&!wb.wheel.lease);

 const updated=fixture(false,true,true);
 function finishCreate(x){for(let j=0;j<110;j++){const r=x.step();if(r.status==="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"){x.updateMode=true;return;}if(r.wheelStatus!=="UNIFIED_RUNTIME_STEP_RECORDED")throw Error("create "+C(r));}throw Error("create timeout");}
 function finishUpdates(x,hook=()=>{}){let r;for(let j=0;j<250;j++){r=x.step();hook(r);if(r.status==="W4_LITERAL_AUTHOR_UPDATES_VERIFIED")return r;}throw Error("update timeout "+C(r)+" stage "+x.updateProgress?.stage);}
 finishCreate(updated);const done=finishUpdates(updated);
 ok("existing same-ID D2G and G2D share durable author wheel and baseline",done.sameDocument&&done.updates.length===2&&updated.gitWrites===3&&updated.docWrites===2&&updated.text===v6WorkspaceFixtureTexts()[5]&&updated.updateProgress.completed.length===2);
 const before=updated.gitWrites+updated.docWrites;ok("completed update sequence retains old receipts and reruns read-only",finishUpdates(updated).status===done.status&&updated.gitWrites+updated.docWrites===before);
 const bomAuthor=fixture(false,true,true,true);finishCreate(bomAuthor);const bomDone=finishUpdates(bomAuthor);
 ok("BOM envelope author wheel completes both updates with same document identity",bomDone.sameDocument&&bomAuthor.text===v6WorkspaceFixtureTexts()[10]&&bomAuthor.gitWrites===3&&bomAuthor.docWrites===2);
 if(localFixtureFactory){
  const real=fixture(false,true,true,true,true);finishCreate(real);const complete=finishUpdates(real),writes=real.gitWrites+real.docWrites,readback=real.localReadback();
  ok("shared isolated author wheel uses real Git objects and disk Docs through all three operations",complete.sameDocument&&real.text===v6WorkspaceFixtureTexts()[10]&&real.gitWrites===3&&real.docWrites===2&&real.updateProgress.completed.length===2&&readback.gitText===real.text&&readback.driveText===real.text&&readback.privateObjects>=5&&readback.commitCount===4&&readback.checkpointObjects>0);
  ok("persistent local provider readback, read-only replay and unchanged Git head",finishUpdates(real).status===complete.status&&real.gitWrites+real.docWrites===writes&&real.wheel.lease===null&&C(real.localReadback())===C(readback));
  real.allowed=false;ok("revoked persistent fixture cannot dispatch",real.step().wheelStatus==="UNIFIED_RUNTIME_RELEASE_REQUIRED"&&real.gitWrites+real.docWrites===writes);
 }
 const lostUpdate=fixture(false,true,true);finishCreate(lostUpdate);let armed=false,held=false;
 for(let j=0;j<250;j++){const r=lostUpdate.step();if(lostUpdate.updateProgress?.stage===3&&r.phase==="PREPARED"&&!armed){lostUpdate.loseDoc=true;armed=true;}if(armed&&r.status==="AUTHOR_TRANSACTION_PENDING_REVIEW"){held=true;break;}}
 ok("lost Docs update response preserves PENDING and never promotes equal bytes",armed&&held&&lostUpdate.docWrites===2&&lostUpdate.updateProgress.stage===3);
 for(let j=0;j<14;j++)lostUpdate.step();ok("unknown Docs response is never resent",lostUpdate.docWrites===2&&lostUpdate.updateProgress.stage===3);
 return tests.concat(testV6WorkspaceOwnerW4());
}


// Owner editor entrypoint: a resumable dispatcher for existing synthetic
// scenarios, NOT a new acceptance gate, writer, schedule, or release grant.
// Cursor entries are navigation only; authoritative evidence stays in each
// scenario's existing private journals. No production data or arbitrary args.
function v6WorkspaceOwnerW4Stages(){
 return [
  ["LITERAL","WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"],
  ["NEW_PROJECT","WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"],
  ["STRUCTURED","WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"],
  ["LISTS","WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"],
  ["TABLE","WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"],
  ["IMAGE","WORKSPACE_IMAGE_FIXTURE_VERIFIED"],
  ["FOLDER_DAG","WORKSPACE_FOLDER_DAG_VERIFIED"],
  ["GENERAL_FOLDER","WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED"],
  ["UNIFIED_LITERAL_QUEUE","WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"],
  ["UNIFIED_LITERAL_PREVIEW","WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"],
  ["UNIFIED_LITERAL_PAIR","W4_LITERAL_PAIR_WITNESS_VERIFIED"],
  ["UNIFIED_LITERAL_AUTHOR","W4_LITERAL_AUTHOR_WITNESS_VERIFIED"],
  ["UNIFIED_LITERAL_AUTHOR_UPDATES","W4_LITERAL_AUTHOR_UPDATES_VERIFIED"],
  ["UNIFIED_LITERAL_WHEEL_REVIEW","W4_LITERAL_WHEEL_SCOPED_REVIEW_VERIFIED"]
 ];
}
function v6WorkspaceOwnerW4Step(io){
 const stages=v6WorkspaceOwnerW4Stages(),safe=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,100}$/.test(x)?x:null;
 const out=(status,extra={})=>({status,totalScenarios:stages.length,overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,activated:false,...extra});
 if(!io.idle())return out("WORKSPACE_OWNER_W4_PAUSE_REQUIRED");
 let s=io.read();
 if(s===null){
  // Do not create any cursor property until the existing fresh installer is
  // finished: its allowlist intentionally rejects unknown initial properties.
  const r=io.initialize();
  if(r?.status!=="WORKSPACE_INITIALIZE_READY_DISABLED"){
   const step=r?.step,info={operation:safe(r?.status),detail:safe(step?.status),reason:safe(step?.reason)};
   if(step?.status==="WORKSPACE_BOOTSTRAP_REVIEW_REQUIRED"&&info.reason?.startsWith("WORKSPACE_BOOTSTRAP_HTTP_"))info.providerStatus=safe(step.providerStatus);
   if(step?.status==="WORKSPACE_BOOTSTRAP_DEFERRED"){
    info.providerStatus=safe(step.providerStatus);
    info.retryAt=Number.isSafeInteger(step.retryAt)&&step.retryAt>0?step.retryAt:0;
   }
   return out("WORKSPACE_OWNER_W4_INITIALIZING",info);
  }
  const pin=io.pin();
  if(!pin||!io.idle()||io.read()!==null)return out("WORKSPACE_OWNER_W4_SCOPE_REVIEW");
  s={schema:1,pin,next:0,completed:[]};
  io.save(s);return out("WORKSPACE_OWNER_W4_INITIALIZED",{completedScenarios:0});
 }
 const pin=io.pin();
 if(!pin||s.schema!==1||s.pin!==pin||!Number.isSafeInteger(s.next)||s.next<0||s.next>stages.length||!Array.isArray(s.completed)||s.completed.length!==s.next||s.completed.some((x,i)=>x!==stages[i][0])||!io.idle())return out("WORKSPACE_OWNER_W4_SCOPE_REVIEW");
 if(s.next===stages.length)return out("WORKSPACE_OWNER_W4_SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED",{completedScenarios:s.next});
 const [stage,terminal]=stages[s.next],unified=stage==="UNIFIED_LITERAL_QUEUE"||stage==="UNIFIED_LITERAL_PREVIEW",previewComplete=r=>r?.previewCompleted===5&&r.previewTotal===5&&Array.isArray(r.measuredPhases)&&r.measuredPhases.includes("PREVIEW");
 // Each invoked function independently checks its sealed fixture, uses its
 // own ScriptLock/budget, and recovers pending mutations via its own journal.
 const r=io.run(stage),details={scenario:stage,completedScenarios:s.next,...(stage==="UNIFIED_LITERAL_WHEEL_REVIEW"?{completedLanes:Number.isSafeInteger(r?.completedLanes)&&r.completedLanes>=0&&r.completedLanes<=7?r.completedLanes:null,totalLanes:7,wheelStatus:safe(r?.wheelStatus),wheelLane:safe(r?.wheelLane),wheelChildStatus:safe(r?.wheelChildStatus)}:{}),...(stage.startsWith("UNIFIED_LITERAL_AUTHOR")?{wheelStatus:safe(r?.wheelStatus),wheelLane:safe(r?.wheelLane),wheelChildStatus:safe(r?.wheelChildStatus),isolatedWheelStepRecorded:r?.isolatedWheelStepRecorded===true}:{}),operation:safe(r?.status),detail:safe(r?.step?.status||r?.step),reason:safe(r?.reason),providerStatus:safe(r?.providerStatus),...(unified&&Number.isSafeInteger(r?.completed)&&r.completed>=0&&r.completed<=8?{unifiedQueueWitnesses:r.completed}: {}),...(unified&&Number.isSafeInteger(r?.previewCompleted)&&r.previewCompleted>=0&&r.previewCompleted<=5?{unifiedPreviewWitnesses:r.previewCompleted}:{})};
 if(!io.idle()||io.pin()!==pin||JSON.stringify(io.read())!==JSON.stringify(s))return out("WORKSPACE_OWNER_W4_SCOPE_REVIEW",details);
 if(r?.status!==terminal||r.productionWritesAuthorized===true||r.liveW4Passed===true||r.activated===true||stage.startsWith("UNIFIED_LITERAL_AUTHOR")&&(r.phase!=="PROMOTED"||r.productionCASVerified!==false||r.unifiedProductionTransportVerified!==false||r.unifiedWheelVerified!==false||r.isolatedWheelStepRecorded!==true||r.wheelLane!=="AUTHOR"||r.wheelStatus!=="UNIFIED_RUNTIME_STEP_RECORDED")||stage==="UNIFIED_LITERAL_AUTHOR_UPDATES"&&(r.sameDocument!==true||JSON.stringify(r.updates)!==JSON.stringify(["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"]))||stage==="UNIFIED_LITERAL_WHEEL_REVIEW"&&(r.scopedReviewOnly!==true||r.completedLanes!==7||r.totalLanes!==7||r.unifiedWheelVerified!==false||r.unifiedProductionTransportVerified!==false||r.liveW4Passed!==false||r.productionWritesAuthorized!==false||r.activated!==false)||stage==="UNIFIED_LITERAL_PAIR"&&(r.paired!==1||r.driveRows!==4||r.fullInventoryVerified!==false||r.unifiedProductionTransportVerified!==false)||stage==="UNIFIED_LITERAL_PREVIEW"&&!previewComplete(r)||unified&&(r.completed!==8||r.total!==8||r.unifiedProductionTransportVerified!==false||r.unifiedWheelVerified!==false||!Array.isArray(r.measuredPhases)||!r.measuredPhases.includes("QUEUE")||r.measuredPhases.some(x=>!V6_UNIFIED_TELEMETRY_STAGES.includes(x))))return out("WORKSPACE_OWNER_W4_SCENARIO_STEP",details);
 const both=stage==="UNIFIED_LITERAL_QUEUE"&&previewComplete(r),next={...s,next:s.next+(both?2:1),completed:[...s.completed,stage,...(both?["UNIFIED_LITERAL_PREVIEW"]:[])]};
 io.save(next);
 return out(next.next===stages.length?"WORKSPACE_OWNER_W4_SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED":"WORKSPACE_OWNER_W4_SCENARIO_RECORDED",{...details,completedScenarios:next.next,...(unified?{unifiedQueueWitnesses:r.completed,unifiedPreviewWitnesses:Number.isSafeInteger(r.previewCompleted)&&r.previewCompleted>=0&&r.previewCompleted<=5?r.previewCompleted:0,measuredPhases:r.measuredPhases,unifiedProductionTransportVerified:false,unifiedWheelVerified:false}:{})});
}
// Only a verified coverage gap can enter the independent replay. A
// corrupted receipt or unknown pending old mutation never becomes a reset.
function v6WorkspaceW4LiteralRecoveryStep(io,requirePreview=false){
 const prior=io.reviewOriginal();
 if(prior?.status!=="WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP"&&!(requirePreview&&prior?.status==="WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"&&prior.previewCompleted<5))return prior;
 const out=(status,step,reason)=>({status,step,reason,completed:prior.completed,liveW4Passed:false,productionWritesAuthorized:false,activated:false});
 const nav=io.recoveryNavigation();
 // Navigation is not authority. The selected runner independently verifies
 // the complete derived grant, provider state and its own durable journal.
 if(nav==="BOOTSTRAP"){const r=io.bootstrap();return out("WORKSPACE_UNIFIED_LITERAL_RECOVERY_SETUP",r?.status,r?.reason);}
 if(nav==="RUN"){const r=io.run();return out("WORKSPACE_UNIFIED_LITERAL_RECOVERY_STEP",r?.status,r?.reason||r?.step);}
 if(nav==="REVIEW")return io.reviewRecovery();
 return out("WORKSPACE_UNIFIED_LITERAL_RECOVERY_REVIEW",null,null);
}
function novelV6WorkspaceOwnerW4Step(){
 const p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_OWNER_W4_CURSOR",writer=ScriptApp.getScriptId(),keys=["NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST","NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE","NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER","NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE"],S=NovelV5Store;
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,"0")).join("");
 const idle=()=>!novelV5ActiveBudget_&&novelV6WorkspaceLocalPauseCurrent_(p,true);
 function pin(){
  try{
   const raw=keys.map(k=>p.getProperty(k));if(raw.some(x=>!x)||!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return null;
   const [request,cfg,state,grant,evidence]=raw.map(JSON.parse);
   if(cfg.writerId!==writer||cfg.scheduleApproved!==false||!v6WorkspaceBootstrapGrantValid(digest,request,cfg,state,grant,evidence))return null;
   return digest(S.canonical([writer,...raw]));
  }catch(_){return null;}
 }
 const unifiedRun=requirePreview=>v6WorkspaceW4LiteralRecoveryStep({reviewOriginal:()=>novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_REVIEW"),recoveryNavigation:()=>{const c=v6WorkspaceFixtureContext(k=>p.getProperty(k),digest,writer,true),b=JSON.parse(p.getProperty(c.keys.state)||"null"),a=JSON.parse(p.getProperty(c.keys.acceptance)||"null");return b?.ready!==true?"BOOTSTRAP":a?.stage===12&&!a.pending?"REVIEW":"RUN";},bootstrap:()=>novelV6WorkspaceBootstrapRun_(true),run:()=>novelV6WorkspaceFixtureRun_(undefined,true,true),reviewRecovery:()=>novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_REVIEW",true)},requirePreview);
 const run={
  LITERAL:novelV6WorkspaceAcceptanceStep,NEW_PROJECT:novelV6WorkspaceNewProjectStep,
  STRUCTURED:novelV6WorkspaceStructuredProjectStep,LISTS:novelV6WorkspaceListProjectStep,
  TABLE:novelV6WorkspaceTableProjectStep,IMAGE:novelV6WorkspaceImageFixtureStep,
  FOLDER_DAG:novelV6WorkspaceFolderDAGStep,GENERAL_FOLDER:novelV6WorkspaceGeneralFolderStep,UNIFIED_LITERAL_QUEUE:()=>unifiedRun(false),UNIFIED_LITERAL_PREVIEW:()=>unifiedRun(true),UNIFIED_LITERAL_PAIR:()=>novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_PAIR"),UNIFIED_LITERAL_AUTHOR:()=>{const c=v6WorkspaceFixtureContext(k=>p.getProperty(k),digest,writer,"AUTHOR"),b=JSON.parse(p.getProperty(c.keys.state)||"null");return b?.ready!==true?novelV6WorkspaceBootstrapRun_("AUTHOR"):novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_AUTHOR","AUTHOR");},UNIFIED_LITERAL_AUTHOR_UPDATES:()=>novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_AUTHOR_UPDATES","AUTHOR"),UNIFIED_LITERAL_WHEEL_REVIEW:()=>novelV6WorkspaceFixtureRun_(undefined,"UNIFIED_W4_WHEEL_REVIEW","AUTHOR")
 };
 // UserLock serializes this owner-only dispatcher without nesting ScriptLock
 // around engines that acquire it themselves. No trigger is ever installed.
 const lock=LockService.getUserLock();let result;
 if(!lock.tryLock(5000))result={status:"WORKSPACE_OWNER_W4_BUSY",overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,activated:false};
 else try{
  result=v6WorkspaceOwnerW4Step({idle,pin,read:()=>JSON.parse(p.getProperty(K)||"null"),save:s=>{const raw=JSON.stringify(s);p.setProperty(K,raw);if(p.getProperty(K)!==raw)throw Error("WORKSPACE_OWNER_W4_CURSOR_READBACK");},initialize:novelV6AuthorizeAndInitializeWorkspace,run:k=>run[k]()});
 }catch(e){result={status:"WORKSPACE_OWNER_W4_REVIEW_REQUIRED",reason:/^WORKSPACE_[A-Z0-9_]{1,90}$/.test(e.message||"")?e.message:"CHECK_PRIVATE_EXECUTION",overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,activated:false};}
 finally{lock.releaseLock();}
 // Apps Script editor does not display return values; only a small safe
 // status record is logged. Never log private IDs, content, tokens or raw errors.
 console.log(JSON.stringify(result));return result;
}
// Fixed read-only owner artifact probes. A terminal scenario is never
// allowed to run forward. Missing evidence is an explicit HOLD. The two
// author lanes still require their own independently observed history.
function v6WorkspaceW4ArtifactKinds(){
 return ["LITERAL","NEW_PROJECT","STRUCTURED","LISTS","TABLE","IMAGE","FOLDER_DAG","GENERAL_FOLDER","UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW","UNIFIED_LITERAL_PAIR","WHEEL_METADATA","WHEEL_DISCOVERY","WHEEL_READING","WHEEL_EXCEPTION","WHEEL_FOLDER","AUTHOR_HISTORY_CREATE","AUTHOR_HISTORY_D2G","AUTHOR_HISTORY_G2D","WHEEL_ADMISSION"];
}
function v6WorkspaceW4ArtifactProbe(S,io,kind,challenge){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,extra={})=>({status,scenario:kind,gatePassed:false,liveW4Passed:false,releaseAuthorized:false,sourceWrites:0,...extra}),start=io.now(),kinds=v6WorkspaceW4ArtifactKinds(),stages=v6WorkspaceOwnerW4Stages().map(x=>x[0]),stage=typeof kind==="string"&&(kind.startsWith("WHEEL_")||kind.startsWith("AUTHOR_HISTORY_"))?"UNIFIED_LITERAL_WHEEL_REVIEW":kind;
 if(!kinds.includes(kind)||!H(challenge)||!Number.isSafeInteger(start)||start<0||!io.current())return out("WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED");
 const pin=io.pin(),cursor=io.cursor(),writer=io.writer(),principal=io.principal();
 if(!H(pin)||typeof writer!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(writer)||!H(principal)||!cursor||cursor.schema!==1||cursor.pin!==pin||!Number.isSafeInteger(cursor.next)||cursor.next<0||cursor.next>stages.length||!Array.isArray(cursor.completed)||cursor.completed.length!==cursor.next||cursor.completed.some((x,i)=>x!==stages[i])||!cursor.completed.includes(stage))return out("WORKSPACE_OWNER_W4_ARTIFACT_INCOMPLETE");
 const raw=C(cursor),current=()=>io.current()&&io.pin()===pin&&C(io.cursor())===raw&&io.writer()===writer&&io.principal()===principal;
 if(!current())return out("WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED");
 const result=io.inspect(kind),c=result?.component,end=io.now();
 if(!current()||!Number.isSafeInteger(end)||end<start||end-start>120000)return out("WORKSPACE_OWNER_W4_ARTIFACT_CHANGED");
 if(result?.status!=="WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED"||result.sourceWrites!==0||result.productionWritesAuthorized!==false||result.liveW4Passed!==false||result.releaseAuthorized!==false||!c||c.schema!==1||c.kind!=="WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1"||c.scenario!==(kind==="WHEEL_FOLDER"?"GENERAL_FOLDER":kind)||!H(c.stateSha256)||!H(c.observationSha256)||!H(c.seal)||c.sourceWrites!==0||c.gatePassed!==false||c.releaseAuthorized!==false)return out("WORKSPACE_OWNER_W4_ARTIFACT_REVIEW_REQUIRED");
 const {seal,...cb}=c;if(seal!==io.digest(C(cb)))return out("WORKSPACE_OWNER_W4_ARTIFACT_REVIEW_REQUIRED");
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_ARTIFACT_OBSERVATION_V1",scenario:kind,writerId:writer,principalSha256:principal,challenge,bootstrapPin:pin,cursorSha256:io.digest(raw),startedAt:start,observedAt:end,component:c,sourceWrites:0,gatePassed:false,releaseAuthorized:false};
 return out("WORKSPACE_OWNER_W4_ARTIFACT_COMPONENT",{observation:{...body,seal:io.digest(C(body))}});
}
// Private input transport is a fixed, read-only companion to the
// terminal probe. Return state only when its hash matches a previously
// observed terminal component; all private IDs stay in owner transport.
function v6WorkspaceW4QueueHistoryInputProbe(S,io,kind,challenge,expected){return v6WorkspaceW4HistoryInputProbe(S,io,kind,challenge,expected,false);}
function v6WorkspaceW4AuthorHistoryInputProbe(S,io,kind,challenge,expected){return v6WorkspaceW4HistoryInputProbe(S,io,kind,challenge,expected,true);}
function v6WorkspaceW4HistoryInputProbe(S,io,kind,challenge,expected,author){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,extra={})=>({status,scenario:kind,sourceWrites:0,gatePassed:false,releaseAuthorized:false,...extra}),start=io.now(),stages=v6WorkspaceOwnerW4Stages().map(x=>x[0]);
 const stage=author?"UNIFIED_LITERAL_WHEEL_REVIEW":kind,tag=author?"WORKSPACE_W4_AUTHOR_HISTORY_INPUT":"WORKSPACE_W4_QUEUE_HISTORY_INPUT";
 if(!(author?kind==="WHEEL_ADMISSION":["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(kind))||!H(challenge)||!H(expected)||!Number.isSafeInteger(start)||start<0||!io.current())return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
 const pin=io.pin(),cursor=io.cursor(),writer=io.writer(),principal=io.principal(),raw=C(cursor);
 if(!H(pin)||!id(writer)||!H(principal)||cursor?.schema!==1||cursor.pin!==pin||!Number.isSafeInteger(cursor.next)||cursor.next<0||cursor.next>stages.length||!Array.isArray(cursor.completed)||cursor.completed.length!==cursor.next||cursor.completed.some((x,i)=>x!==stages[i])||!cursor.completed.includes(stage))return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
 const current=()=>io.current()===true&&io.pin()===pin&&C(io.cursor())===raw&&io.writer()===writer&&io.principal()===principal;
 if(!current())return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
 const r=io.inspect(expected),end=io.now(),state=r?.state;
 if(!current()||!Number.isSafeInteger(end)||end<start||end-start>120000||r?.status!=="WORKSPACE_W4_HISTORY_INPUT_OBSERVED"||r.stateSha256!==expected||r.sourceWrites!==0||r.gatePassed!==false||r.releaseAuthorized!==false||r.productionWritesAuthorized!==false||!id(r.myDriveId)||!id(r.journalFolderId)||r.myDriveId===r.journalFolderId||!state||C(state).length>48000||io.digest(C(state))!==expected)return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
 if(author&&(state.context?.binding?.writerId!==writer||state.context?.root?.myDriveId!==r.myDriveId||state.context?.journalFolderId!==r.journalFolderId||state.context.binding.mode!=="ISOLATED_VALIDATION_ONLY"||state.context.binding.productionTarget!==false||!state.author||!state.queue))return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
 const b={schema:1,kind:tag+"_V1",scenario:kind,writerId:writer,principalSha256:principal,challenge,bootstrapPin:pin,cursorSha256:io.digest(raw),stateSha256:expected,state,journalFolderId:r.journalFolderId,myDriveId:r.myDriveId,startedAt:start,observedAt:end,sourceWrites:0,gatePassed:false,releaseAuthorized:false};
 return out(tag+"_COMPONENT",{observation:{...b,seal:io.digest(C(b))}});
}
function novelV6WorkspaceOwnerW4ArtifactProbe(kind,challenge){return novelV6WorkspaceOwnerW4Read_(kind,challenge,null);}
function novelV6WorkspaceOwnerW4QueueHistoryInput(kind,challenge,expectedStateSha256){
 if(!["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(kind)||typeof expectedStateSha256!=="string"||!/^[a-f0-9]{64}$/.test(expectedStateSha256))return {status:"WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED",sourceWrites:0,gatePassed:false,releaseAuthorized:false};
 return novelV6WorkspaceOwnerW4Read_(kind,challenge,expectedStateSha256);
}
function novelV6WorkspaceOwnerW4AuthorHistoryInput(kind,challenge,expectedStateSha256){
 if(kind!=="WHEEL_ADMISSION"||typeof expectedStateSha256!=="string"||!/^[a-f0-9]{64}$/.test(expectedStateSha256))return {status:"WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED",sourceWrites:0,gatePassed:false,releaseAuthorized:false};
 return novelV6WorkspaceOwnerW4Read_(kind,challenge,expectedStateSha256);
}
function novelV6WorkspaceOwnerW4Read_(kind,challenge,expectedStateSha256){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),writer=()=>ScriptApp.getScriptId(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,"0")).join(""),keys=["NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST","NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE","NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER","NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE"],out=status=>({status,scenario:v6WorkspaceW4ArtifactKinds().includes(kind)?kind:null,gatePassed:false,liveW4Passed:false,releaseAuthorized:false,sourceWrites:0});
 if(!v6WorkspaceW4ArtifactKinds().includes(kind)||typeof challenge!=="string"||!/^[a-f0-9]{64}$/.test(challenge))return out("WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED");
 const lock=LockService.getUserLock();if(!lock.tryLock(5000))return out("WORKSPACE_OWNER_W4_ARTIFACT_BUSY");
 const current=()=>!novelV5ActiveBudget_&&novelV6WorkspaceLocalPauseCurrent_(p,true),pin=()=>{const raw=keys.map(k=>p.getProperty(k));if(raw.some(x=>!x)||!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return null;const [r,c,s,g,e]=raw.map(JSON.parse);return c.writerId===writer()&&c.scheduleApproved===false&&v6WorkspaceBootstrapGrantValid(digest,r,c,s,g,e)?digest(S.canonical([writer(),...raw])):null;};
 const principal=()=>{const email=Session.getEffectiveUser().getEmail();return typeof email==="string"&&email.includes("@")?digest(S.canonical(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email.trim().toLowerCase()])):null;};
 function inspect(k){
  if(k==="LITERAL")return novelV6WorkspaceFixtureRun_(undefined,"W4_LITERAL_TERMINAL");
  if(["NEW_PROJECT","STRUCTURED","LISTS","TABLE"].includes(k))return novelV6WorkspaceNewProjectRun_(k==="TABLE"?"table":k==="LISTS"?"lists":k==="STRUCTURED",true);
  if(k==="IMAGE")return novelV6WorkspaceImageFixtureRun_(true);
  if(k==="FOLDER_DAG")return novelV6WorkspaceFolderDAGRun_(true);
  if(k==="GENERAL_FOLDER")return novelV6WorkspaceGeneralFolderRun_(true);
  if(k==="UNIFIED_LITERAL_PAIR")return novelV6WorkspaceFixtureRun_(undefined,"W4_PAIR_TERMINAL");
  if(k==="UNIFIED_LITERAL_QUEUE"||k==="UNIFIED_LITERAL_PREVIEW"){
   const mode=k==="UNIFIED_LITERAL_QUEUE"?"W4_QUEUE_TERMINAL":"W4_PREVIEW_TERMINAL",first=novelV6WorkspaceFixtureRun_(undefined,mode);
   // Existing separately sealed recovery artifacts may be used only when
   // the original has an explicit coverage gap, not corruption/drift.
   return first.status==="WORKSPACE_W4_ARTIFACT_INCOMPLETE"?novelV6WorkspaceFixtureRun_(undefined,mode,true):first;
  }
  if(k==="WHEEL_ADMISSION")return novelV6WorkspaceFixtureRun_(undefined,"W4_HISTORY_ADMISSION","AUTHOR");
  if(k.startsWith("AUTHOR_HISTORY_"))return novelV6WorkspaceFixtureRun_(undefined,"W4_HISTORY_"+k.slice(15),"AUTHOR");
  if(k.startsWith("WHEEL_"))return novelV6WorkspaceFixtureRun_(undefined,"W4_REVIEW_"+k.slice(6),"AUTHOR");
  return out("WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED");
 }
 try{
  const io={now:()=>Date.now(),current,pin,cursor:()=>JSON.parse(p.getProperty("NOVEL_V6_WORKSPACE_OWNER_W4_CURSOR")||"null"),writer,principal,digest,inspect};
  if(expectedStateSha256!==null&&kind==="WHEEL_ADMISSION")return v6WorkspaceW4AuthorHistoryInputProbe(S,{...io,inspect:expected=>novelV6WorkspaceFixtureRun_(undefined,"W4_HISTORY_INPUT","AUTHOR",expected)},kind,challenge,expectedStateSha256);
  if(expectedStateSha256!==null)return v6WorkspaceW4QueueHistoryInputProbe(S,{...io,inspect:expected=>{
   const first=novelV6WorkspaceFixtureRun_(undefined,"W4_QUEUE_HISTORY_INPUT",false,expected);
   return first.status==="WORKSPACE_W4_HISTORY_INPUT_NOT_MATCHED"?novelV6WorkspaceFixtureRun_(undefined,"W4_QUEUE_HISTORY_INPUT",true,expected):first;
  }},kind,challenge,expectedStateSha256);
  return v6WorkspaceW4ArtifactProbe(S,io,kind,challenge);
 }
 catch(_){return out("WORKSPACE_OWNER_W4_ARTIFACT_REVIEW_REQUIRED");}finally{lock.releaseLock();}
}
function testV6WorkspaceW4ArtifactProbe(S){
 const C=S.canonical,digest=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},H="a".repeat(64),stages=v6WorkspaceOwnerW4Stages().map(x=>x[0]);
 let cursor={schema:1,pin:H,next:14,completed:stages.slice()},live=true,now=1000,calls=0,mode="";
 const io={now:()=>now,current:()=>live,pin:()=>H,cursor:()=>cursor,writer:()=>"writer",principal:()=>H,digest,inspect:k=>{calls++;const body={schema:1,kind:"WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1",scenario:k==="WHEEL_FOLDER"?"GENERAL_FOLDER":k,stateSha256:H,observationSha256:H,terminalStatus:"TERMINAL",sourceWrites:0,gatePassed:false,releaseAuthorized:false},component={...body,seal:digest(C(body))};if(mode==="drift")cursor={...cursor,next:13};if(mode==="expired")now+=120001;if(mode==="tamper")component.observationSha256="b".repeat(64);return {status:"WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED",component,sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false};}};
 const run=k=>v6WorkspaceW4ArtifactProbe(S,io,k,H);
 ok("fixed read-only probes cover 11 scenarios, five final lanes and four author components without claiming W4",v6WorkspaceW4ArtifactKinds().length===20&&v6WorkspaceW4ArtifactKinds().every(k=>run(k).status==="WORKSPACE_OWNER_W4_ARTIFACT_COMPONENT"&&run(k).gatePassed===false));
 const n=calls;ok("unknown stage and unsupported author lanes are not dispatched",run("AUTHOR").status==="WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED"&&run("UNIFIED_LITERAL_AUTHOR").status==="WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED"&&calls===n);
 cursor={...cursor,next:8,completed:stages.slice(0,8)};ok("missing completed stage never invokes observer",run("UNIFIED_LITERAL_QUEUE").status==="WORKSPACE_OWNER_W4_ARTIFACT_INCOMPLETE"&&calls===n);cursor={...cursor,next:14,completed:stages.slice()};
 mode="tamper";ok("tampered artifact commitment denied",run("LITERAL").status==="WORKSPACE_OWNER_W4_ARTIFACT_REVIEW_REQUIRED");mode="drift";ok("cursor drift during actual inspection denies component",run("LITERAL").status==="WORKSPACE_OWNER_W4_ARTIFACT_CHANGED");cursor={...cursor,next:14,completed:stages.slice()};
 mode="expired";ok("elapsed bound prevents stale result",run("LITERAL").status==="WORKSPACE_OWNER_W4_ARTIFACT_CHANGED");mode="";live=false;ok("revocation denies inspection",run("LITERAL").status==="WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_REQUIRED");
 live=true;now=1000;cursor={schema:1,pin:H,next:stages.length,completed:stages.slice()};
 const state={acceptance:{stage:12,pending:null},witness:{schema:1,pin:H,receipts:[]}},expected=digest(C(state));let privateCalls=0,mutate=false;
 const hi={...io,inspect:()=>{privateCalls++;if(mutate)cursor={...cursor,next:1};return {status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state,stateSha256:expected,journalFolderId:"journal",myDriveId:"root",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false};}};
 const r=v6WorkspaceW4QueueHistoryInputProbe(S,hi,"UNIFIED_LITERAL_QUEUE",H,expected);
 ok("fixed private history input matches observed digest and binds challenge without write authority",r.status==="WORKSPACE_W4_QUEUE_HISTORY_INPUT_COMPONENT"&&C(r.observation.state)===C(state)&&r.observation.stateSha256===expected&&r.gatePassed===false&&privateCalls===1);
 ok("foreign scenario cannot read private history input",v6WorkspaceW4QueueHistoryInputProbe(S,hi,"IMAGE",H,expected).status==="WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED"&&privateCalls===1);
 ok("different expected digest cannot export state",!v6WorkspaceW4QueueHistoryInputProbe(S,hi,"UNIFIED_LITERAL_QUEUE",H,"b".repeat(64)).observation);
 mutate=true;ok("cursor drift denies private input export",!v6WorkspaceW4QueueHistoryInputProbe(S,hi,"UNIFIED_LITERAL_QUEUE",H,expected).observation);
 cursor={schema:1,pin:H,next:stages.length,completed:stages.slice()};mutate=false;
 const authorState={context:{binding:{writerId:"writer",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false},root:{myDriveId:"root"},journalFolderId:"journal"},author:{id:"author",sha256:H},queue:{id:"queue",sha256:H}},ah=digest(C(authorState)),ai={...io,inspect:()=>({status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state:authorState,stateSha256:ah,journalFolderId:"journal",myDriveId:"root",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false})};
 ok("fixed author admission input bound to synthetic scope and exact state commitment",v6WorkspaceW4AuthorHistoryInputProbe(S,ai,"WHEEL_ADMISSION",H,ah).status==="WORKSPACE_W4_AUTHOR_HISTORY_INPUT_COMPONENT");
 ok("author input cannot export other terminal scenarios or use queue endpoint",!v6WorkspaceW4AuthorHistoryInputProbe(S,ai,"AUTHOR_HISTORY_CREATE",H,ah).observation&&!v6WorkspaceW4QueueHistoryInputProbe(S,ai,"WHEEL_ADMISSION",H,ah).observation);
 authorState.context.binding.productionTarget=true;
 ok("author input denies production context even with matching digest",!v6WorkspaceW4AuthorHistoryInputProbe(S,{...ai,inspect:()=>({...ai.inspect(),stateSha256:digest(C(authorState))})},"WHEEL_ADMISSION",H,digest(C(authorState))).observation);
 return out;
}

function testV6WorkspaceOwnerW4(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},stages=v6WorkspaceOwnerW4Stages();
 let s=null,enabled=true,pin="pin",ready=false,results=[],calls=0;
 const io={idle:()=>enabled,pin:()=>pin,read:()=>s&&JSON.parse(JSON.stringify(s)),save:x=>{s=JSON.parse(JSON.stringify(x));},initialize:()=>({status:ready?"WORKSPACE_INITIALIZE_READY_DISABLED":"WORKSPACE_INITIALIZE_PRIVATE_STEP",step:{status:"INSTALL_LAYOUT_PROGRESS"}}),run:k=>{calls++;return results.shift()||{status:stages.find(x=>x[0]===k)[1],...(k.startsWith("UNIFIED_LITERAL_AUTHOR")?{sameDocument:true,updates:["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"],phase:"PROMOTED",productionCASVerified:false,unifiedProductionTransportVerified:false,unifiedWheelVerified:false,isolatedWheelStepRecorded:true,wheelLane:"AUTHOR",wheelStatus:"UNIFIED_RUNTIME_STEP_RECORDED"}:k==="UNIFIED_LITERAL_WHEEL_REVIEW"?{scopedReviewOnly:true,completedLanes:7,totalLanes:7,unifiedProductionTransportVerified:false,unifiedWheelVerified:false,liveW4Passed:false,productionWritesAuthorized:false,activated:false}:k==="UNIFIED_LITERAL_PAIR"?{paired:1,driveRows:4,fullInventoryVerified:false,unifiedProductionTransportVerified:false}:k.startsWith("UNIFIED_LITERAL_")?{completed:8,total:8,unifiedProductionTransportVerified:false,unifiedWheelVerified:false,measuredPhases:k==="UNIFIED_LITERAL_PREVIEW"?["QUEUE","PREVIEW"]:["QUEUE"],previewCompleted:k==="UNIFIED_LITERAL_PREVIEW"?5:0,previewTotal:5}:{})};}};
 const step=()=>v6WorkspaceOwnerW4Step(io);
 ok("fresh setup never writes cursor",step().status==="WORKSPACE_OWNER_W4_INITIALIZING"&&s===null&&calls===0);
 io.initialize=()=>({status:"WORKSPACE_INITIALIZE_FIXTURE_STEP",step:{status:"WORKSPACE_BOOTSTRAP_DEFERRED",reason:"WORKSPACE_BOOTSTRAP_DEFERRED_DAILY_RATE",providerStatus:"FETCH_DOCS_READ",retryAt:3601000,message:"private details"}});
 const paused=step();
 ok("owner sees retry deadline and stage without raw response or cursor writes",paused.retryAt===3601000&&paused.providerStatus==="FETCH_DOCS_READ"&&!JSON.stringify(paused).includes("private")&&s===null&&calls===0);
 io.initialize=()=>({status:"WORKSPACE_INITIALIZE_FIXTURE_STEP",step:{status:"WORKSPACE_BOOTSTRAP_DEFERRED",providerStatus:"private details",retryAt:"private details"}});
 const badPause=step();
 ok("owner strips invalid provider and deadline",badPause.retryAt===0&&badPause.providerStatus===null&&s===null);
 io.initialize=()=>({status:"WORKSPACE_INITIALIZE_FIXTURE_STEP",step:{status:"WORKSPACE_BOOTSTRAP_REVIEW_REQUIRED",reason:"WORKSPACE_BOOTSTRAP_HTTP_403"}});ok("initialization exposes bounded provider reason",step().reason==="WORKSPACE_BOOTSTRAP_HTTP_403"&&s===null);
 io.initialize=()=>({status:"WORKSPACE_INITIALIZE_FIXTURE_STEP",step:{status:"WORKSPACE_BOOTSTRAP_REVIEW_REQUIRED",reason:"WORKSPACE_BOOTSTRAP_HTTP_403_PAT_DENIED",providerStatus:"FETCH_GIT_CREATE_REF",message:"private details"}});
 const denied=step();ok("HTTP review keeps the operation without raw data or a retry timer",denied.providerStatus==="FETCH_GIT_CREATE_REF"&&denied.reason==="WORKSPACE_BOOTSTRAP_HTTP_403_PAT_DENIED"&&!Object.hasOwn(denied,"retryAt")&&!JSON.stringify(denied).includes("private")&&s===null&&calls===0);
 io.initialize=()=>({status:"WORKSPACE_INITIALIZE_FIXTURE_STEP",step:{status:"WORKSPACE_BOOTSTRAP_REVIEW_REQUIRED",reason:"unexpected secret data"}});ok("initialization redacts raw provider reason",step().reason===null&&s===null);
 io.initialize=()=>({status:ready?"WORKSPACE_INITIALIZE_READY_DISABLED":"WORKSPACE_INITIALIZE_PRIVATE_STEP",step:{status:"INSTALL_LAYOUT_PROGRESS"}});
 ready=true;ok("single editor entry initializes paused cursor",step().status==="WORKSPACE_OWNER_W4_INITIALIZED"&&s.next===0&&calls===0);
 results.push({status:"WORKSPACE_ACCEPTANCE_PROGRESS",reason:"private text should not be logged"});const a=step();ok("partial scenario never advances and redacts raw detail",a.status==="WORKSPACE_OWNER_W4_SCENARIO_STEP"&&a.reason===null&&s.next===0);
 results.push({status:stages[0][1],productionWritesAuthorized:true});ok("unexpected authorization never advances",step().status==="WORKSPACE_OWNER_W4_SCENARIO_STEP"&&s.next===0);
 const c=calls;enabled=false;ok("active schedule blocks all scenario execution",step().status==="WORKSPACE_OWNER_W4_PAUSE_REQUIRED"&&calls===c);enabled=true;
 pin="changed";ok("changed request or config stops resumed cursor",step().status==="WORKSPACE_OWNER_W4_SCOPE_REVIEW"&&calls===c);pin="pin";
 for(let i=0;i<stages.length;i++){const r=step();ok("exact terminal advances "+stages[i][0],s.next===i+1&&r.liveW4Passed===false&&r.productionWritesAuthorized===false);}
 const end=calls;ok("completion is not W4 gate and rerun no writes",step().status==="WORKSPACE_OWNER_W4_SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED"&&calls===end);
 s={schema:1,pin,next:8,completed:stages.slice(0,8).map(x=>x[0])};results.push({status:"WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP",completed:0});ok("old eight-stage cursor is retained and cannot claim unified coverage",step().unifiedQueueWitnesses===0&&s.next===8);
 results.push({status:stages[8][1],completed:8,total:8,unifiedProductionTransportVerified:true,unifiedWheelVerified:false,measuredPhases:["QUEUE"]});ok("unexpected production claim cannot complete ninth scenario",step().status==="WORKSPACE_OWNER_W4_SCENARIO_STEP"&&s.next===8);
 step();ok("old nine-stage cursor resumes preview only",s.next===9&&step().unifiedPreviewWitnesses===5&&s.next===10);
 s={schema:1,pin,next:8,completed:stages.slice(0,8).map(x=>x[0])};results.push({status:stages[8][1],completed:8,total:8,previewCompleted:5,previewTotal:5,unifiedProductionTransportVerified:false,unifiedWheelVerified:false,measuredPhases:["QUEUE","PREVIEW"]});ok("same verified review records both completed coverage entries without repeating scenario",step().completedScenarios===10&&s.next===10);ok("old ten-stage cursor runs new independent scoped pair",step().completedScenarios===11&&s.next===11);results.push({status:stages[11][1],phase:"PROMOTED",productionCASVerified:false,unifiedProductionTransportVerified:false});ok("old direct author witness cannot stand in for settled wheel",step().status==="WORKSPACE_OWNER_W4_SCENARIO_STEP"&&s.next===11);ok("new isolated author scenario requires independently settled promoted author lane",step().completedScenarios===12&&s.next===12);ok("old twelve-stage cursor continues existing updates without resetting",step().completedScenarios===13&&s.next===13);results.push({status:stages[13][1],scopedReviewOnly:true,completedLanes:6,totalLanes:7,unifiedWheelVerified:false,unifiedProductionTransportVerified:false,liveW4Passed:false,productionWritesAuthorized:false,activated:false});ok("old thirteen-stage cursor waits for all seven final scoped lanes",step().status==="WORKSPACE_OWNER_W4_SCENARIO_STEP"&&s.next===13);ok("all seven final scoped lanes advance existing owner cursor without a live W4 claim",step().completedScenarios===14&&s.next===14);const end2=calls;
 s.completed[0]="tampered";ok("damaged cursor held",step().status==="WORKSPACE_OWNER_W4_SCOPE_REVIEW"&&calls===end2);
 return tests.concat(testV6WorkspaceOwnerStatus(),testV6WorkspaceW4LiteralRecovery(),testV6WorkspaceW4ArtifactProbe(NovelV5Store));
}


 // Read-only replacement for the manually installed OwnerConsole diagnostic.
 // No configuration changes, provider calls, token reads or private IDs.
// Read only the existing install and isolated fixture timers. A stored
// deadline is a local hold, never a claim that the provider has reset.
function v6WorkspaceOwnerPause(read,now){
 const timers=[["INSTALL","NOVEL_V6_INSTALL_RETRY"]];
 for(const suffix of ["","_W4R","_W4A"])for(const kind of ["BOOTSTRAP","FIXTURE"])
  timers.push(["W4_"+kind+suffix,"NOVEL_V6_WORKSPACE_"+kind+"_RETRY"+suffix]);
 let retryAt=0,stage=null;
 for(const [label,key] of timers){
  const raw=read(key);
  if(raw==null)continue;
  if(typeof raw!=="string"||!/^\d{1,16}$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw Error("WORKSPACE_OWNER_TIMER_REVIEW");
  const value=Number(raw);
  if(value>now&&value>retryAt){retryAt=value;stage=label;}
 }
 return {cooldownActive:retryAt>0,retryAt,stage};
}
function v6WorkspaceOwnerStatus(read,now,triggers){
 const stages=v6WorkspaceOwnerW4Stages(),number=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:null,readJSON=k=>{const raw=read(k);return raw?JSON.parse(raw):null;};
 try{
  const state=readJSON("NOVEL_V6_INSTALL_STATE"),cursor=readJSON("NOVEL_V6_WORKSPACE_OWNER_W4_CURSOR"),cfg=readJSON("NOVEL_V6_RUNTIME_CONFIG"),pause=v6WorkspaceOwnerPause(read,now);
  const phase=state===null?"NOT_STARTED":["LAYOUT","BASE","NATIVE","READING","READY"].includes(state.phase)?state.phase:"REVIEW_REQUIRED";
  const layout=state&&Array.isArray(state.ids)&&state.ids.length===16?number(state.next,16):null;
  const cursorValid=cursor&&cursor.schema===1&&number(cursor.next,stages.length)!==null&&Array.isArray(cursor.completed)&&cursor.completed.length===cursor.next&&cursor.completed.every((x,i)=>x===stages[i][0]);
  const progress=(k,max)=>{const x=readJSON(k);return x?number(x.next,max):0;};
  return {status:"WORKSPACE_OWNER_STATUS_READ_ONLY",installPhase:phase,layoutCompleted:layout,layoutTotal:16,baseCompleted:progress("NOVEL_V6_BOOTSTRAP_PROGRESS",8),nativeCompleted:progress("NOVEL_V6_NATIVE_SETUP_PROGRESS",4),readingCompleted:progress("NOVEL_V6_READING_SETUP_PROGRESS",3),...pause,triggerCount:number(triggers,10000),runtimeEnabled:cfg?.enabled===true,scheduleApproved:cfg?.scheduleApproved===true,publicWritesEnabled:cfg?.publicWritesEnabled===true,scenarioCursor:cursor===null?"NOT_STARTED":cursorValid?"RECORDED":"REVIEW_REQUIRED",completedScenarios:cursorValid?cursor.next:cursor===null?0:null,totalScenarios:stages.length,activeScenario:cursorValid&&cursor.next<stages.length?stages[cursor.next][0]:null,liveW4Passed:false,releaseAuthorized:false};
 }catch(_){return {status:"WORKSPACE_OWNER_STATUS_REVIEW_REQUIRED",liveW4Passed:false,releaseAuthorized:false};}
}
function novelV6WorkspaceOwnerStatus(){
 let result;
 try{const p=PropertiesService.getScriptProperties();result=v6WorkspaceOwnerStatus(k=>p.getProperty(k),Date.now(),ScriptApp.getProjectTriggers().length);}
 catch(_){result={status:"WORKSPACE_OWNER_STATUS_REVIEW_REQUIRED",liveW4Passed:false,releaseAuthorized:false};}
 console.log(JSON.stringify(result));return result;
}
function testV6WorkspaceOwnerStatus(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},data={},read=k=>data[k]||null,check=()=>v6WorkspaceOwnerStatus(read,1000,0);
 ok("fresh read-only status",check().installPhase==="NOT_STARTED"&&check().completedScenarios===0);
 data.NOVEL_V6_INSTALL_STATE=JSON.stringify({phase:"LAYOUT",next:0,ids:Array(16).fill("private-id"),writer:"private-script"});data.NOVEL_V6_INSTALL_RETRY="2000";
 const x=check();ok("legacy layout zero and cooldown preserved",x.layoutCompleted===0&&x.cooldownActive&&x.installPhase==="LAYOUT"&&!JSON.stringify(x).includes("private-"));
 const retry="NOVEL_V6_WORKSPACE_BOOTSTRAP_RETRY",fixture="NOVEL_V6_WORKSPACE_FIXTURE_RETRY";
 data[retry]="3601000";data[fixture]="3000";
 const held=check();ok("bootstrap hold outlasts install and fixture",held.cooldownActive&&held.retryAt===3601000&&held.stage==="W4_BOOTSTRAP");
 delete data.NOVEL_V6_INSTALL_RETRY;
 ok("stored W4 pause remains visible after installer completes",check().retryAt===3601000);
 const clear=v6WorkspaceOwnerStatus(read,3601000,0);
 ok("expiry reports no local cooldown without deleting anything",!clear.cooldownActive&&clear.retryAt===0&&clear.stage===null&&data[retry]==="3601000");
 delete data[retry];ok("fixture-only hold visible",check().stage==="W4_FIXTURE");
 for(const suffix of ["_W4R","_W4A"]){
  data[fixture+suffix]="9000";data[retry+suffix]="6000";
  ok("separate fixture deadline "+suffix,check().stage==="W4_FIXTURE"+suffix&&check().retryAt===9000);
  delete data[fixture+suffix];ok("separate bootstrap deadline "+suffix,check().stage==="W4_BOOTSTRAP"+suffix);
  delete data[retry+suffix];
 }
 data[fixture]="private-data";const bad=check();
 ok("invalid timers require review without private data",bad.status==="WORKSPACE_OWNER_STATUS_REVIEW_REQUIRED"&&!JSON.stringify(bad).includes("private"));
 delete data[fixture];
 data.NOVEL_V6_RUNTIME_CONFIG=JSON.stringify({enabled:false,publicWritesEnabled:false,scheduleApproved:false,bindings:{secret:"private"}});data.NOVEL_V6_WORKSPACE_OWNER_W4_CURSOR=JSON.stringify({schema:1,next:1,completed:["LITERAL"],pin:"private"});
 ok("scenario navigation only",check().activeScenario==="NEW_PROJECT"&&check().completedScenarios===1&&!check().liveW4Passed&&!JSON.stringify(check()).includes("private"));
 data.NOVEL_V6_WORKSPACE_OWNER_W4_CURSOR=JSON.stringify({schema:1,next:8,completed:[]});ok("damaged cursor never reports complete",check().scenarioCursor==="REVIEW_REQUIRED"&&check().completedScenarios===null);
 data.NOVEL_V6_INSTALL_STATE="{private";ok("malformed private state safely redacted",check().status==="WORKSPACE_OWNER_STATUS_REVIEW_REQUIRED"&&!JSON.stringify(check()).includes("private"));
 return tests;
}

function testV6WorkspaceW4LiteralRecovery(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n);};let status="WORKSPACE_UNIFIED_LITERAL_COVERAGE_GAP",nav="BOOTSTRAP",calls=[];
 const io={reviewOriginal:()=>({status,completed:2}),recoveryNavigation:()=>nav,bootstrap:()=>{calls.push("BOOTSTRAP");return {status:"WORKSPACE_BOOTSTRAP_READY"};},run:()=>{calls.push("RUN");return {status:"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"};},reviewRecovery:()=>{calls.push("REVIEW");return {status:"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED",completed:8,liveW4Passed:false};}};
 const step=()=>v6WorkspaceW4LiteralRecoveryStep(io);
 ok("coverage gap selects only one bounded bootstrap step",step().status==="WORKSPACE_UNIFIED_LITERAL_RECOVERY_SETUP"&&calls.join()==="BOOTSTRAP");
 nav="RUN";ok("ready recovery resumes independent literal state, no setup or second step",step().status==="WORKSPACE_UNIFIED_LITERAL_RECOVERY_STEP"&&calls.join()==="BOOTSTRAP,RUN");
 nav="REVIEW";ok("completed independent scenario reopens receipts",step().completed===8&&calls.join()==="BOOTSTRAP,RUN,REVIEW");
 status="WORKSPACE_UNIFIED_LITERAL_RECEIPT_REVIEW";ok("corrupted old evidence not reset or replaced",step().status===status&&calls.length===3);
 status="WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED";ok("old complete coverage needs no new fixture",step().status===status&&calls.length===3);
 return a;
}
