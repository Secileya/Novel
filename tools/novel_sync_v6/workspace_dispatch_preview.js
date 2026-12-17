/* Author queue dispatch preparation, private and disabled. This module has
 * no mutation transport. It does not reinterpret a synthetic validation
 * grant as publication authority. Future runtime must additionally prove
 * the transition/legacy drain gates and use a main-bound writer, not a
 * validation branch. A receipt is a plan, never a prepared provider write.
 */
function v6WorkspaceDispatchScopeGrant(S,io,c,g){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),safe=p=>typeof p==="string"&&p.startsWith("小說/")&&p.split("/").length>=2&&p.split("/").length<=64&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\x00-\x1f\x7f]/.test(x));
 if(!g||g.schema!==1||g.mode!=="WORKSPACE_SOURCE_WRITE_SCOPE_V1"||g.ownerApproved!==true||g.repository!=="Secileya/Novel"||g.ref!=="main"||g.binding!==c.binding||g.policyPin!==c.policyPin||!g.workspaceRoot||!c.workspaceRoot||C(g.workspaceRoot)!==C(c.workspaceRoot)||typeof g.writerId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(g.writerId)||!Array.isArray(g.prefixes)||!g.prefixes.length||g.prefixes.length>128||g.prefixes.some(p=>!safe(p)||p.split("/").includes("衍生閱讀"))||new Set(g.prefixes.map(p=>p.normalize("NFC").toLowerCase())).size!==g.prefixes.length||![g.allowPublic,g.allowDriveCreate,g.allowDriveNativeUpdate].every(x=>typeof x==="boolean")||g.logicalWriteIndexPin!==undefined&&!H(g.logicalWriteIndexPin))return false;
 const {seal,...body}=g;return H(seal)&&seal===io.digest(C(body))&&io.scopeCurrent?.(g)===true;
}
// An index is read-only by default. An explicit, sealed opt-in for the
// exact current index is required in addition to ordinary source scope.
// Only an existing two-sided common baseline may be updated in place.
// Never create a replacement original, publish an unpaired legacy file,
// move its parent, or treat an unresolved reservation as authority.
function v6WorkspaceLogicalWriteIntentValid(S,c,row,grant){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),r=row?.candidate,o=row?.lastObservation,d=o?.drive,g=o?.git,l=r?.logicalOriginal,b=row?.baseline;
 return !!l&&H(l.indexPin)&&H(l.previewRowSha256)&&l.originalIdMustRemain===true&&l.privateReadOnly===true&&typeof l.destinationParentId==="string"&&l.destinationParentId!==d?.parentId&&l.indexPin===c?.logicalIndexPin&&grant?.logicalWriteIndexPin===l.indexPin&&C(d?.logicalOriginal||null)===C(l)&&!r.legacyReservation&&["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(r.profile)&&["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"].includes(o?.action)&&d?.state==="PRESENT"&&d.verified===true&&g?.state==="PRESENT"&&g.verified===true&&g.mode==="100644"&&d.path===row.path&&g.path===row.path&&d.profile===r.profile&&g.profile===r.profile&&b?.verified===true&&b.driveId===d.id&&b.path===row.path&&b.profile===r.profile&&H(b.contentSha256);
}
function v6WorkspaceDispatchRoute(S,io,c,row,grant){
 const p=row.path,action=row.lastObservation?.action,profile=row.candidate?.profile,parts=p.split("/"),out=(route,requires,scopeMatched=false)=>({route,requires,scopeMatched,dispatchAllowed:false});
 const reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","Drive回補與圖像核驗","衍生閱讀"]);
 if(parts.length<3||parts[0]!=="小說"||parts.some(x=>!x||x==="."||x===".."||reserved.has(x)||/[\\\x00-\x1f\x7f]/.test(x))||!["RAW_BYTES","DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(profile))return out("ROUTE_OR_PROFILE_REVIEW",[]);
 if(row.candidate?.legacyReservation)return action==="CONFLICT_KEEP_BOTH"?out("LEGACY_ORIGINAL_CONFLICT_KEEP_BOTH",["DUAL_PRIVATE_SNAPSHOTS","NATIVE_ORIGINAL_WITNESS","AUDITED_ORIGINAL_RESERVATION_RESOLUTION"]):out("LEGACY_ORIGINAL_RESERVATION_HOLD",["AUDITED_ORIGINAL_RESERVATION_RESOLUTION"]);
 if(row.candidate?.logicalOriginal||row.lastObservation?.drive?.logicalOriginal){
  if(action==="CONFLICT_KEEP_BOTH")return out("LOGICAL_ORIGINAL_CONFLICT_KEEP_BOTH",["DUAL_PRIVATE_SNAPSHOTS","NATIVE_ORIGINAL_WITNESS","SEPARATE_ORIGINAL_WRITE_AUTHORITY"]);
  if(!v6WorkspaceLogicalWriteIntentValid(S,c,row,grant))return out("LOGICAL_ORIGINAL_PRIVATE_READ_HOLD",["SEPARATE_ORIGINAL_WRITE_AUTHORITY","W5_MIGRATION_READBACK"]);
 }
 if(parts[1]==="家庭總檔")return out("FAMILY_FULL_MERGE_AND_READING_GATE_REQUIRED",["FAMILY_FULL_MERGE_GATE","SYNC_READING_QUALITY_GATE"]);
 if(action==="CONFLICT_KEEP_BOTH")return out("PRIVATE_CONFLICT_KEEP_BOTH",["DUAL_PRIVATE_SNAPSHOTS",...(profile==="RAW_BYTES"?[]:["NATIVE_ORIGINAL_WITNESS"])]);
 if(action==="G2D_UPDATE_CANDIDATE"&&profile==="RAW_BYTES")return out("RAW_REVERSE_HOLD",["DUAL_PRIVATE_SNAPSHOTS","RAW_MEDIA_CAS_UNVERIFIED"]);
 if(!/^(D2G|G2D)_(CREATE|UPDATE)_CANDIDATE$/.test(action||""))return out("ACTION_REVIEW",[]);
 const valid=v6WorkspaceDispatchScopeGrant(S,io,c,grant),within=valid&&grant.prefixes.some(prefix=>p.startsWith(prefix+"/")),publicWrite=action.startsWith("D2G"),create=action==="G2D_CREATE_CANDIDATE",scopeMatched=!!within&&(publicWrite?grant.allowPublic:create?grant.allowDriveCreate:grant.allowDriveNativeUpdate);
 const requires=["CURRENT_QUEUE_AND_BOTH_BYTES","LEGACY_STOP_AND_DRAIN","W4_ACCEPTANCE_AND_RELEASE","DUAL_PRIVATE_SNAPSHOTS"];
 if(publicWrite){requires.push("MAIN_BOUND_PUBLICATION_SCOPE","GIT_REF_CAS");if(profile!=="RAW_BYTES")requires.push("NATIVE_ORIGINAL_WITNESS");}
 else if(create)requires.push(profile==="RAW_BYTES"?"RESERVED_ID_RAW_CREATE":"NATIVE_IMPORT_READBACK","LIVE_PARENT_AND_NAME_ABSENCE");
 else requires.push("NATIVE_ORIGINAL_WITNESS","DOC_REQUIRED_REVISION_CAS","EXACT_STRUCTURE_READBACK");
 return out(publicWrite?"MAIN_GIT_WRITE_CANDIDATE":create?(profile==="RAW_BYTES"?"RAW_CREATE_CANDIDATE":"NATIVE_CREATE_CANDIDATE"):"NATIVE_UPDATE_CANDIDATE",requires,scopeMatched);
}
// Use verified per-shard status counts only to find candidates. The
// selected shard and exact row must still pass all original fences.
function v6WorkspaceQueueStatusSnapshot(S,io,statuses,keys=[]){
 const store=S.build(io,"v6_workspace_decision_queue"),h=store.loadHeader();
 if(!h)return null;
 const hints=store.rowHints(h);
 return hints?store.loadBucketsFromHeader(h,hints.flatMap((x,j)=>statuses.some(k=>x.counts[k]>0)?[j]:[]),keys):store.loadFromHeader(h);
}
// Representation bytes or provider availability can change after planning.
// Return only that exact row to the existing private observation queue;
// never clear baselines, scope/identity latches or an unresolved transaction.
// The old queue manifest and dispatch plans remain immutable history.
function v6WorkspaceRequeueStaleAction(S,io,q,r,guard,now){
 const C=S.canonical,Q="v6_workspace_decision_queue";
 if(!guard()||!Number.isSafeInteger(now)||now<0||!["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status)||r.scopeReviewRequired||r.identityReviewRequired||r.candidate?.missingFolders?.length||v6WorkspaceAuthorOutstanding(S,io,[r.key]).has(r.key)||!guard())return false;
 const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_QUEUE_PIN_CHANGED");io.setHead(k,v);}},Q);
 const next={...r,status:"QUEUED",reason:"DISPATCH_REOBSERVATION_REQUIRED",attempts:0,nextAt:now};
 store.transactionKeys(q.state.revision,[r.key],s=>{if(C(s.rows[r.key])!==C(r))throw Error("WORKSPACE_QUEUE_ROW_CAS");s.rows[r.key]=next;s.revision++;return s;});
 if(C(store.loadKeys([r.key]).state.rows[r.key])!==C(next))throw Error("WORKSPACE_QUEUE_REOBSERVATION_READBACK");
 return true;
}
function runV6WorkspaceDispatchPreview(S,io,limit=1){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),hash=x=>io.digest(C(x)),H=x=>/^[a-f0-9]{64}$/.test(x||""),Q="v6_workspace_decision_queue",W="v6_workspace_dispatch_preview",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("WORKSPACE_DISPATCH_PREVIEW_LIMIT");
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c);
  if(!current())return out("WORKSPACE_DISPATCH_PREVIEW_PRIVATE_GRANT_REQUIRED");
  const q=v6WorkspaceQueueStatusSnapshot(S,io,["ACTION_CANDIDATE","CONFLICT_REVIEW"]),s=q?.state;
  if(!s||s.binding!==c.binding||s.policyPin!==c.policyPin||s.catalogRevision!==c.revision||s.catalogCommit!==c.gitCommit||s.catalogRoot!==c.gitRoot)return out("WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED");
  const guard=()=>current()&&eq(io.head(Q),q.ptr),store=S.build({...io,lock:fn=>fn(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED");io.setHead(k,v);}},W),loaded=store.loadHeader(),prior=loaded?.state;
  const header={schema:1,scope:W,binding:c.binding,policyPin:c.policyPin};
  if(prior&&(prior.binding!==c.binding||prior.policyPin!==c.policyPin)){
   store.transaction(prior.revision,()=>({...header,revision:prior.revision+1,rows:{},receipts:{}}));return out("WORKSPACE_DISPATCH_PREVIEW_SCOPE_REBASED");
  }
  const grant=io.scopeGrant?.()||null,grantPin=v6WorkspaceDispatchScopeGrant(S,io,c,grant)?grant.seal:null,now=io.now(),candidate=r=>["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status)&&!r.scopeReviewRequired&&!r.identityReviewRequired&&!r.candidate?.missingFolders?.length&&H(r.lastObservation?.digest),pin=r=>hash([c.binding,c.policyPin,r.fingerprint,r.lastObservation.digest,r.baseline||null,grantPin]);
  // Only current actionable rows can consult historical dispatch plans.
  // Read the corresponding immutable shards; never cache their contents.
  const candidates=Object.values(s.rows).filter(candidate);
  if(!candidates.length)return out("WORKSPACE_DISPATCH_PREVIEW_IDLE");
  const selected=loaded?store.loadKeys(candidates.map(r=>r.key)):null;
  if(loaded&&(!selected||!eq(selected.ptr,loaded.ptr)))throw Error("WORKSPACE_DISPATCH_PREVIEW_STORE_CHANGED");
  const rows=selected?.state.rows||{};
  // Existing stale receipts from before the recovery fix may otherwise
  // never become due. Recheck each once; unresolved/unknown remains review.
  const jobs=candidates.filter(r=>rows[r.key]?.planPin!==pin(r)||rows[r.key]?.retryAt>0&&rows[r.key].retryAt<=now||rows[r.key]?.route==="OBSERVATION_CHANGED_REVIEW"&&rows[r.key]?.reobserveChecked!==true).sort((a,b)=>a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key)).slice(0,limit);
  if(!jobs.length)return out("WORKSPACE_DISPATCH_PREVIEW_IDLE");
  let rev=prior?.revision??null,processed=0,stale=0,plans={};
  for(const r of jobs){
   if(!guard())return out("WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED",{processed,stale,plans});
   if(!c.rows[r.key]||!eq(c.rows[r.key],r.candidate)||r.fingerprint!==hash([c.policyPin,r.candidate]))throw Error("WORKSPACE_DISPATCH_PREVIEW_CANDIDATE");
   let route,observation=null,retryAt=0,attempts=0;
   try{
    const o=io.observe(c,r.candidate),n=v6WorkspaceQueueObservation(S,io,c,{...r,lastObservation:null},o);
    // The full queue observation contains its catalog revision. A new
    // catalog can reuse the same row, but never an old Git head or changed
    // representation. Require exact both sides and the same action.
    const old=r.lastObservation,z=n.lastObservation;
    if(!z||!eq(z.drive,old.drive)||!eq(z.git,old.git)||z.action!==old.action||n.status!==r.status){
     stale++;
     if(z&&v6WorkspaceRequeueStaleAction(S,io,q,r,guard,now))return out("WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED",{processed,stale,plans,requeued:true});
     route={route:"OBSERVATION_CHANGED_REVIEW",requires:["QUEUE_REOBSERVATION"],scopeMatched:false,dispatchAllowed:false};
    }
    else {observation={drive:z.drive,git:z.git,digest:z.digest,action:z.action,catalogRevision:c.revision};route=v6WorkspaceDispatchRoute(S,io,c,r,grant);}
   }catch(e){if(e?.v5Deferred)return out("WORKSPACE_DISPATCH_PREVIEW_DEFERRED",{processed,stale,plans});const x=io.classify(e);if(!x||!/^[A-Z0-9_]{1,100}$/.test(x.code||""))throw Error("WORKSPACE_DISPATCH_PREVIEW_ERROR_CLASS");attempts=(rows[r.key]?.planPin===pin(r)?rows[r.key].attempts||0:0)+1;retryAt=x.retry===true&&attempts<4?now+Math.min(3600000,60000*2**attempts):0;route={route:retryAt?"PROVIDER_RETRY":"PROVIDER_REVIEW",requires:[x.code],scopeMatched:false,dispatchAllowed:false};}
   if(!guard()||grantPin&&(!v6WorkspaceDispatchScopeGrant(S,io,c,grant)||grant.seal!==grantPin))return out("WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED",{processed,stale,plans});
   const receipt={...route,...(route.route==="OBSERVATION_CHANGED_REVIEW"?{reobserveChecked:true}:{}),kind:"PRIVATE_DISPATCH_PLAN_ONLY",path:r.path,profile:r.candidate.profile,planPin:pin(r),fingerprint:r.fingerprint,queueObservationDigest:r.lastObservation.digest,baseline:r.baseline||null,observation,grantPin,checkedAt:now,retryAt,attempts,publicationAuthorized:false,productionWritesAuthorized:false};
   if(!H(receipt.planPin))throw Error("WORKSPACE_DISPATCH_PREVIEW_RECEIPT");
   if(rev===null){store.transaction(null,()=>({...header,revision:0,rows:{[r.key]:receipt},receipts:{}}));rev=0;}
   else {store.transactionKeys(rev,[r.key],x=>{x.rows[r.key]=receipt;x.revision++;return x;});rev++;}
   processed++;plans[route.route]=(plans[route.route]||0)+1;
  }
  return out("WORKSPACE_DISPATCH_PREVIEW_RECORDED",{processed,stale,plans});
 });
}
function testV6WorkspaceDispatchPreview(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},db=x=>digest(JSON.stringify(x)),key=p=>digest(C(["PATH",p,null,null])),sha=x=>x.repeat(40);
 function fixture(path="小說/P/a.md",profile="DOC_MARKDOWN_V1",action="D2G",origin=null){
  const f={now:1,seq:0,reads:0,active:true,approved:true,grantActive:true,change:false,race:false,heads:new Map(),objects:new Map(),grant:null},root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},d={id:"doc",version:"2",parentId:"p",name:"a"},g={blob:sha("c"),mode:"100644",bytes:1},r={kind:"COMPARE_PINNED_BYTES",path,profile,mime:profile==="RAW_BYTES"?"image/png":"text/markdown",drive:d,git:g,existingParentId:"p"};
  if(origin==="LOGICAL"){d.parentId="legacyParent";r.logicalOriginal={indexPin:digest("index"),previewRowSha256:digest("preview"),destinationParentId:"p",privateReadOnly:true,originalIdMustRemain:true};}else if(origin==="RESERVED")r.legacyReservation={pin:digest("reservation"),privateReadOnly:true,originalIdMustRemain:true};
  f.c={binding:digest("binding"),policyPin:digest("policy"),workspaceRoot:root,gitCommit:sha("a"),gitRoot:sha("b"),inventoryRevision:1,revision:1,rows:{[key(path)]:r}};
  f.io={digest,digestBytes:db,now:()=>f.now,catalog:()=>f.c,current:()=>f.active,readApproved:()=>f.approved,scopeGrant:()=>f.grant,scopeCurrent:()=>f.grantActive,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),classify:()=>({code:"PROVIDER_REVIEW",retry:false}),observe:(c,r)=>{f.reads++;if(f.race)f.active=false;const dv=f.change?9:action==="G2D"?1:2,gv=action==="D2G"?1:3;return {d:{...d,path,profile,state:"PRESENT",verified:true,bytes:[dv],contentSha256:db([dv]),...(r.logicalOriginal?{logicalOriginal:r.logicalOriginal}:{})},g:{path,profile,state:"PRESENT",verified:true,commit:c.gitCommit,blob:g.blob,mode:g.mode,bytes:[gv],contentSha256:db([gv])}};}};
  runV6WorkspaceQueue(S,f.io);f.q=S.build(f.io,"v6_workspace_decision_queue");let s=f.q.load().state;f.q.transaction(s.revision,x=>({...x,revision:x.revision+1,rows:{...x.rows,[key(path)]:{...x.rows[key(path)],baseline:{verified:true,driveId:"doc",driveVersion:"1",path,profile,contentSha256:db([1]),gitBlob:sha("d")}}}}));runV6WorkspaceQueue(S,f.io);f.step=()=>runV6WorkspaceDispatchPreview(S,f.io);f.row=()=>S.build(f.io,"v6_workspace_dispatch_preview").load()?.state.rows[key(path)];f.scope=(patch={})=>{const body={schema:1,mode:"WORKSPACE_SOURCE_WRITE_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",binding:f.c.binding,policyPin:f.c.policyPin,workspaceRoot:root,writerId:"writer",prefixes:["小說/P"],allowPublic:true,allowDriveCreate:true,allowDriveNativeUpdate:true,...patch};f.grant={...body,seal:digest(C(body))};};return f;
 }
 let f=fixture();const q0=f.q.load().ptr;ok("real private queue produces main publication candidate, no grant",f.step().plans.MAIN_GIT_WRITE_CANDIDATE===1&&!f.row().scopeMatched&&!f.row().dispatchAllowed&&f.row().requires.includes("NATIVE_ORIGINAL_WITNESS")&&C(q0)===C(f.q.load().ptr));
 const reads=f.reads;ok("unchanged candidate not repeatedly read",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&f.reads===reads);
 // Real store, synthetic provider: only the actionable key's shard is read
 // from a plan journal with thousands of unrelated historical rows.
 const capacity=fixture();capacity.scope();capacity.step();
 const ps=S.build(capacity.io,"v6_workspace_dispatch_preview"),ph=ps.load();
 ps.transaction(ph.state.revision,x=>{for(let i=0;i<4096;i++)x.rows["historical"+i]={planPin:digest("old"+i),retryAt:0};x.revision++;return x;});
 const full=ps.load(),refs=new Set(full.manifest.shards.map(x=>x.id)),get=capacity.io.get,seen=[];
 capacity.io.get=k=>{if(refs.has(k))seen.push(k);return get(k);};
 ok("dispatch preview reads one of sixteen historical plan shards",capacity.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&seen.length===1);
 seen.length=0;
 ok("admission reads one plan shard and still admits exact current bytes",runV6WorkspaceAuthorAdmission(S,capacity.io).admitted===1&&seen.length===1);
 seen.length=0;const readCount=capacity.reads;
 ok("admission idempotence with large plan history",runV6WorkspaceAuthorAdmission(S,capacity.io).status==="WORKSPACE_AUTHOR_ADMISSION_IDLE"&&seen.length===1&&capacity.reads===readCount);
 const qh=capacity.q.load();capacity.q.transaction(qh.state.revision,x=>{x.rows[key("小說/P/a.md")].status="REPRESENTATION_EQUAL";x.revision++;return x;});
 seen.length=0;
 ok("idle preview and admission do not fetch historical plan shards",capacity.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&runV6WorkspaceAuthorAdmission(S,capacity.io).status==="WORKSPACE_AUTHOR_ADMISSION_IDLE"&&seen.length===0);

 f.scope();ok("separate main-only scope changes plan, never activates",f.step().processed===1&&f.row().scopeMatched&&!f.row().productionWritesAuthorized&&!f.row().publicationAuthorized);
 f.scope({ref:"validation/novel-v6-workspace-test"});ok("validation ref cannot authorize author publication",f.step().processed===1&&!f.row().scopeMatched);
 f=fixture();f.scope();const logical={indexPin:digest("logical"),previewRowSha256:digest("row"),destinationParentId:"p",originalIdMustRemain:true,privateReadOnly:true},logicalRow={path:"小說/P/a.md",candidate:{profile:"DOC_MARKDOWN_V1",logicalOriginal:logical},lastObservation:{action:"D2G_UPDATE_CANDIDATE",drive:{logicalOriginal:logical}}};
 ok("logical original never inherits ordinary author publication or reverse mutation scope",v6WorkspaceDispatchRoute(S,f.io,f.c,logicalRow,f.grant).route==="LOGICAL_ORIGINAL_PRIVATE_READ_HOLD"&&!v6WorkspaceDispatchRoute(S,f.io,f.c,logicalRow,f.grant).scopeMatched&&!v6WorkspaceAuthorIntent(S,f.io,f.c,logicalRow,{},f.grant));
 ok("physical original with unresolved legacy reservation is not admitted to author writer",v6WorkspaceDispatchRoute(S,f.io,f.c,{...logicalRow,candidate:{profile:"DOC_MARKDOWN_V1",legacyReservation:{privateReadOnly:true}}},f.grant).route==="LEGACY_ORIGINAL_RESERVATION_HOLD");
 for(const direction of ["D2G","G2D"]){
  f=fixture("小說/P/a.md","DOC_MARKDOWN_V1",direction,"LOGICAL");
  f.c.logicalIndexPin=digest("index");f.scope({logicalWriteIndexPin:f.c.logicalIndexPin});f.step();
  ok("explicit current index opt-in permits existing "+direction+" candidate only",f.row().scopeMatched&&f.row().route===(direction==="D2G"?"MAIN_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE")&&!f.row().dispatchAllowed);
  ok("logical original admitted only with exact index opt-in "+direction,runV6WorkspaceAuthorAdmission(S,f.io).admitted===1&&S.build(f.io,"v6_workspace_author_writer").load().state.rows[key("小說/P/a.md")].intent.logicalWriteIndexPin===f.c.logicalIndexPin);
  const writer=S.build(f.io,"v6_workspace_author_writer"),ix=writer.load().state.rows[key("小說/P/a.md")].intent,cp=x=>JSON.parse(JSON.stringify(x)),from=direction==="D2G"?ix.drive:ix.git,cap=direction==="D2G"?"GIT_EXPECTED_HEAD_CAS":"DOC_REQUIRED_REVISION_CAS",dest=direction==="D2G"?ix.git:ix.drive;
  const save={verified:true,operationKey:ix.key,driveSha256:ix.drive.contentSha256,gitSha256:ix.git.contentSha256,receiptSha256:digest("snapshot"),nativeEvidenceSha256:digest("native witness")},preflight={operationKey:ix.key,capability:cap,expectedDestination:dest,sha256:digest("plan")};
  let scope=true,release=false,logicalCurrent=true,dispatches=0,proof=null,observed={drive:ix.drive,git:ix.git};
  const transaction=()=>advanceV6WorkspaceAuthorTransaction(S,{...buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>scope},f.c.binding,f.c.policyPin),digest,scopeCurrent:()=>scope,releaseCurrent:()=>release,logicalOriginalCurrent:()=>logicalCurrent,observe:()=>cp(observed),preserve:()=>save,verifyPreserved:()=>save,provider:{repository:"Secileya/Novel",ref:"main",capability:cap,preflight:()=>preflight,dispatch:()=>{dispatches++;},verify:()=>proof}},ix.rowKey);
  ok("logical scope alone cannot dispatch "+direction,transaction().status==="AUTHOR_TRANSACTION_HELD"&&!dispatches);
  release=true;ok("logical operation prepares preserved representations "+direction,transaction().status==="AUTHOR_TRANSACTION_PREPARED");
  logicalCurrent=false;ok("withdrawn logical index blocks prepared mutation "+direction,transaction().status==="AUTHOR_TRANSACTION_HELD"&&!dispatches);logicalCurrent=true;
  ok("logical mutation retains durable pending "+direction,transaction().status==="AUTHOR_TRANSACTION_PENDING_RECORDED"&&dispatches===1);
  const to=direction==="D2G"?{...dest,commit:sha("e"),blob:sha("f"),contentSha256:from.contentSha256}:{...dest,version:"3",contentSha256:from.contentSha256};
  observed=direction==="D2G"?{drive:ix.drive,git:to}:{drive:to,git:ix.git};
  const body={verified:true,operationKey:ix.key,capability:cap,destination:to};proof={...body,receiptSha256:digest(C(body))};
  const good=observed;observed={...good,drive:{...good.drive,parentId:"other"}};
  ok("same bytes at changed physical parent cannot settle "+direction,transaction().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&dispatches===1);observed=good;
  ok("exact original identity readback settles "+direction,transaction().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&dispatches===1);
  f.scope({logicalWriteIndexPin:digest("different")});f.step();ok("index grant mismatch holds "+direction,f.row().route==="LOGICAL_ORIGINAL_PRIVATE_READ_HOLD"&&!f.row().scopeMatched);
 }
 f=fixture();f.scope();ok("stale derived source intent cannot pass author routing",v6WorkspaceDispatchRoute(S,f.io,f.c,{path:"小說/P/衍生閱讀/a.txt.md",candidate:{profile:"DOC_MARKDOWN_V1"},lastObservation:{action:"D2G_UPDATE_CANDIDATE"}},f.grant).route==="ROUTE_OR_PROFILE_REVIEW");f.scope({prefixes:["小說/P/衍生閱讀"]});ok("derivative folder cannot be granted author scope",!v6WorkspaceDispatchScopeGrant(S,f.io,f.c,f.grant));
 f=fixture("小說/P2/a.md");f.scope();f.step();ok("path prefix uses component boundary",!f.row().scopeMatched);
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.scope();ok("raw update is explicitly held despite matching grant",f.step().plans.RAW_REVERSE_HOLD===1&&f.row().requires.includes("RAW_MEDIA_CAS_UNVERIFIED"));
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","G2D");f.scope();ok("native update requires revision and structural proof",f.step().plans.NATIVE_UPDATE_CANDIDATE===1&&f.row().requires.includes("DOC_REQUIRED_REVISION_CAS")&&f.row().scopeMatched);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH");ok("conflict remains private and does not select a winner",f.step().plans.PRIVATE_CONFLICT_KEEP_BOTH===1&&!f.row().scopeMatched);
 f=fixture("小說/家庭總檔/a.md");f.scope({prefixes:["小說/家庭總檔"]});ok("family source cannot bypass merge and reading gates",f.step().plans.FAMILY_FULL_MERGE_AND_READING_GATE_REQUIRED===1&&!f.row().dispatchAllowed);
 f=fixture();f.scope();f.change=true;
 const staleKey=key("小說/P/a.md"),staleBefore=f.q.load().state.rows[staleKey];
 ok("verified changed bytes requeue existing action instead of permanently caching a stale plan",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED"&&f.q.load().state.rows[staleKey].status==="QUEUED"&&C(f.q.load().state.rows[staleKey].baseline)===C(staleBefore.baseline)&&!f.row());
 ok("ordinary queue reobserves same metadata and admits new exact bytes",runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.step().plans.MAIN_GIT_WRITE_CANDIDATE===1&&runV6WorkspaceAuthorAdmission(S,f.io).admitted===1&&S.build(f.io,"v6_workspace_author_writer").loadKeys([staleKey]).state.rows[staleKey].intent.drive.contentSha256===db([9]));
 // Unknown or already-dispatched work must remain untouched.
 f=fixture();f.scope();f.change=true;
 const ws="v6_workspace_author_writer",heldWriter=S.build(f.io,ws);
 heldWriter.transaction(null,()=>({schema:1,scope:ws,binding:f.c.binding,policyPin:f.c.policyPin,revision:0,rows:{[staleKey]:{phase:"PENDING"}},receipts:{}}));
 const pendingHead=heldWriter.load().ptr,heldQueue=f.q.load().ptr;
 ok("unresolved dispatch protects original queue and author pointers",f.step().stale===1&&f.row().route==="OBSERVATION_CHANGED_REVIEW"&&C(f.q.load().ptr)===C(heldQueue)&&C(heldWriter.load().ptr)===C(pendingHead));
 f=fixture();f.scope();const readUnverified=f.io.observe;f.io.observe=(...args)=>{const x=readUnverified(...args);return {...x,d:{...x.d,verified:false}};};
 const unverifiedHead=f.q.load().ptr;
 ok("unverified bytes remain review without requeue or author dispatch",f.step().stale===1&&f.row().route==="OBSERVATION_CHANGED_REVIEW"&&C(f.q.load().ptr)===C(unverifiedHead)&&!S.build(f.io,ws).load());
 const readsAfterHold=f.reads;
 ok("new unverified stale receipt does not repeatedly read unknown bytes",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&f.reads===readsAfterHold);
 // A persisted pre-fix stale receipt has no reobserveChecked marker.
 const oldPlan=S.build(f.io,"v6_workspace_dispatch_preview"),oldPlanHead=oldPlan.loadHeader();
 oldPlan.transactionKeys(oldPlanHead.state.revision,[staleKey],s=>{delete s.rows[staleKey].reobserveChecked;s.revision++;return s;});
 f.io.observe=readUnverified;f.change=true;
 ok("existing pre-fix stale receipt recovers after deployment without clearing journal",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED"&&f.q.load().state.rows[staleKey].status==="QUEUED"&&f.row().route==="OBSERVATION_CHANGED_REVIEW");


 f=fixture();f.race=true;ok("revocation during re-read does not persist plan",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED"&&!f.row());
 f=fixture();f.io.observe=()=>{throw Error("temporary");};f.io.classify=()=>({code:"TEMP_PROVIDER",retry:true});ok("provider failure records bounded private retry",f.step().plans.PROVIDER_RETRY===1&&f.row().retryAt>f.now);ok("provider retry does not repeat before due",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE");
 f=fixture();f.approved=false;ok("private read grant independent",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_PRIVATE_GRANT_REQUIRED");
 f=fixture();f.c.revision++;ok("stale queue catalog blocked",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED");
 f=fixture();f.scope();f.step();const author=()=>runV6WorkspaceAuthorAdmission(S,f.io),ar=()=>S.build(f.io,"v6_workspace_author_writer").load()?.state.rows[key("小說/P/a.md")];
 ok("author admission uses real queue and private plan, does not dispatch",author().status==="WORKSPACE_AUTHOR_ADMISSION_RECORDED"&&ar().phase==="ADMITTED"&&ar().intent.ref==="main"&&!ar().publicationAuthorized);
 ok("same admission does not re-read or rewrite",author().status==="WORKSPACE_AUTHOR_ADMISSION_IDLE");
 {
 const ast=S.build(f.io,"v6_workspace_author_writer"),qs=S.build(f.io,"v6_workspace_decision_queue");
 for(const st of [ast,qs]){const h=st.load();st.transaction(h.state.revision,x=>{for(let n=0;n<4096;n++)x.rows[digest("history capacity "+n)]=st===ast?{phase:"PROMOTED"}:{status:"WITHDRAWN_KEEP_HISTORY"};x.revision++;return x;});}
 const ar=new Set(ast.load().manifest.shards.map(x=>x.id)),qr=new Set(qs.load().manifest.shards.map(x=>x.id)),get=f.io.get,aseen=new Set(),qseen=new Set();
 f.io.get=k=>{if(ar.has(k))aseen.add(k);if(qr.has(k))qseen.add(k);return get(k);};
 ok("4096 inactive rows each: admission only reads action and corresponding author shard",author().status==="WORKSPACE_AUTHOR_ADMISSION_IDLE"&&aseen.size===1&&qseen.size===1);
 aseen.clear();qseen.clear();
 ok("no readback rows: promotion loads no history shards",runV6WorkspaceAuthorPromotion(S,f.io).promoted===0&&aseen.size===0&&qseen.size===0);
 aseen.clear();qseen.clear();
 ok("dispatch preview uses action shards without scanning withdrawn history",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&qseen.size===1);
 f.io.get=get;
 // Restore clean fixture rows without altering its live operation.
 for(const st of [ast,qs]){const h=st.load();st.transaction(h.state.revision,x=>{for(let n=0;n<4096;n++)delete x.rows[digest("history capacity "+n)];x.revision++;return x;});}
 }
 const before=ar();f.grantActive=false;ok("revoked main grant does not erase admission",author().status==="WORKSPACE_AUTHOR_ADMISSION_SCOPE_REQUIRED"&&C(ar())===C(before));f.grantActive=true;
 const ix=ar().intent,cp=x=>JSON.parse(JSON.stringify(x));let row=cp(ar()),release=false,scope=true,dispatches=0,observed={drive:ix.drive,git:ix.git},proof=null,lose=false;
 const durable=()=>buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>scope},f.c.binding,f.c.policyPin);
 const w={verified:true,operationKey:ix.key,driveSha256:ix.drive.contentSha256,gitSha256:ix.git.contentSha256,receiptSha256:digest("private snapshots"),nativeEvidenceSha256:digest("native")},plan={operationKey:ix.key,capability:"GIT_EXPECTED_HEAD_CAS",sha256:digest("preflight"),expectedDestination:ix.git};
 const tx={digest,scopeCurrent:()=>scope,releaseCurrent:()=>release,observe:()=>cp(observed),preserve:()=>w,verifyPreserved:()=>w,provider:{repository:"Secileya/Novel",ref:"main",capability:plan.capability,preflight:()=>plan,verify:()=>proof,dispatch:()=>{if(ar().phase!=="PENDING")throw Error("pending first");dispatches++;if(lose)throw Error("lost response");}}};
 const step=()=>{if(!scope)return {status:"AUTHOR_TRANSACTION_HELD"};const result=advanceV6WorkspaceAuthorTransaction(S,{...tx,...durable()},ix.rowKey);row=ar();return result;};
 ok("scope grant is never release authority",step().status==="AUTHOR_TRANSACTION_HELD"&&row.phase==="ADMITTED"&&!dispatches);
 release=true;tx.provider.ref="validation/novel-v6-workspace-test";ok("author bytes cannot target validation ref",step().status==="AUTHOR_TRANSACTION_HELD"&&!dispatches);tx.provider.ref="main";
 tx.provider.capability="NON_FORCE_FAST_FORWARD";ok("fast forward is not exact expected-head CAS",step().status==="AUTHOR_TRANSACTION_HELD");tx.provider.capability=plan.capability;
 ok("private preservation and preflight precede pending",step().status==="AUTHOR_TRANSACTION_PREPARED"&&row.phase==="PREPARED"&&!dispatches);
 scope=false;ok("revocation after preparation blocks dispatch",step().status==="AUTHOR_TRANSACTION_HELD"&&!dispatches);scope=true;
 lose=true;try{step();}catch(e){if(e.message!=="lost response")throw e;}
 ok("lost response leaves durable pending and never blindly retries",ar().phase==="PENDING"&&dispatches===1&&step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&dispatches===1);
 const dst={...ix.git,blob:sha("e"),commit:sha("f"),contentSha256:ix.drive.contentSha256};observed={drive:ix.drive,git:dst};ok("matching destination bytes alone are not proof",step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW");
 proof={verified:true,operationKey:ix.key,capability:plan.capability,destination:dst};proof.receiptSha256=digest(C(proof));
 ok("exact operation proof records baseline candidate",step().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&row.phase==="READBACK"&&row.baselineCandidate.gitBlob===dst.blob&&dispatches===1);
 ok("readback is idempotent",step().status==="AUTHOR_TRANSACTION_ALREADY_READBACK"&&dispatches===1);
 const stored=S.build(f.io,"v6_workspace_author_writer").load().state;
 ok("all three transaction phases retain private immutable receipts",Object.values(stored.receipts).filter(x=>["PREPARED","PENDING","READBACK"].includes(x.phase)).length===3);
 const promote=()=>runV6WorkspaceAuthorPromotion(S,f.io),qrow=()=>f.q.load().state.rows[ix.rowKey];
 ok("readback remains held until refreshed catalog",promote().held===1&&ar().phase==="READBACK");
 f.c.gitCommit=dst.commit;f.c.revision++;f.c.rows[ix.rowKey]={...f.c.rows[ix.rowKey],git:{...f.c.rows[ix.rowKey].git,blob:dst.blob}};
 f.io.observe=()=>({d:{...ix.drive,bytes:[2]},g:{...dst,bytes:[2]}});
 runV6WorkspaceQueue(S,f.io);
 ok("pending readback latches ordinary observation",runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_IDLE"&&qrow().baseline.contentSha256===ix.baseline.contentSha256);
 const beforePromotion=qrow();f.io.observe=()=>({d:{...ix.drive,bytes:[9],contentSha256:db([9])},g:{...dst,bytes:[2]}});
 ok("changed bytes under same Drive version block baseline promotion",promote().held===1&&C(qrow())===C(beforePromotion));
 f.c.revision++;f.c.rows[ix.rowKey]={...f.c.rows[ix.rowKey],drive:{...f.c.rows[ix.rowKey].drive,version:"3"}};
 f.io.observe=()=>({d:{...ix.drive,version:"3",bytes:[9],contentSha256:db([9])},g:{...dst,bytes:[2]}});
 runV6WorkspaceQueue(S,f.io);
 const originalHead=f.io.setHead;let crash=true;
 f.io.setHead=(k,v)=>{if(crash&&k==="v6_workspace_author_writer")throw Error("promotion crash");originalHead(k,v);};
 try{promote();}catch(e){if(e.message!=="promotion crash")throw e;}
 ok("historical baseline and later edit requeue survive crash before author settlement",qrow().authorPromotion?.operationKey===ix.key&&qrow().status==="QUEUED"&&qrow().baseline.contentSha256===db([2])&&ar().phase==="READBACK");
 crash=false;f.io.setHead=originalHead;
 ok("restart settles previously written promotion once",promote().promoted===1&&ar().phase==="PROMOTED"&&qrow().baseline.gitBlob===dst.blob);
 ok("promoted operation no longer latches queue",!v6WorkspaceAuthorOutstanding(S,f.io).has(ix.rowKey)&&promote().promoted===0);
 runV6WorkspaceQueue(S,f.io);ok("later author edit compared against verified historical baseline",qrow().status==="ACTION_CANDIDATE"&&qrow().lastObservation.action==="D2G_UPDATE_CANDIDATE"&&qrow().baseline.contentSha256===db([2]));
 f.c.revision++;f.c.rows[ix.rowKey]={...f.c.rows[ix.rowKey],drive:{...f.c.rows[ix.rowKey].drive,version:"4"}};
 runV6WorkspaceQueue(S,f.io);ok("new census retains promotion lineage",qrow().authorPromotion.operationKey===ix.key);
 f=fixture();f.scope();f.step();f.c.revision++;runV6WorkspaceQueue(S,f.io);
 ok("unrelated catalog revision can admit only after live reobservation",runV6WorkspaceAuthorAdmission(S,f.io).status==="WORKSPACE_AUTHOR_ADMISSION_RECORDED");
 f=fixture();f.scope();f.step();f.change=true;ok("admission requeues verified changed live bytes without author journal",runV6WorkspaceAuthorAdmission(S,f.io).status==="WORKSPACE_AUTHOR_ADMISSION_REOBSERVE_REQUIRED"&&f.q.load().state.rows[staleKey].status==="QUEUED"&&!ar());
 ok("ordinary queue recovers stale admission and author intent uses new bytes",runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.step().plans.MAIN_GIT_WRITE_CANDIDATE===1&&author().admitted===1&&ar().intent.drive.contentSha256===db([9]));
 // Admission must not leave an unusable first plan permanently ahead of
 // the other candidates. Queue review is private, not a write decision.
 f=fixture();f.scope();f.step();
 const second=fixture("小說/P/b.md"),secondKey=key("小說/P/b.md"),firstObserve=f.io.observe,secondObserve=second.io.observe;
 const secondCandidate=JSON.parse(JSON.stringify(second.c.rows[secondKey]));secondCandidate.drive.id="doc2";
 f.c.rows[secondKey]=secondCandidate;f.c.revision++;
 f.io.observe=(c,r)=>r.path===secondCandidate.path?(()=>{const x=secondObserve(c,r);return {...x,d:{...x.d,id:"doc2"}};})():firstObserve(c,r);
 runV6WorkspaceQueue(S,f.io);runV6WorkspaceQueue(S,f.io);
 // The fixture's second file needs a common baseline to be actionable.
 let secondQ=f.q.load();f.q.transactionKeys(secondQ.state.revision,[secondKey],x=>{x.rows[secondKey]={...x.rows[secondKey],baseline:{verified:true,driveId:"doc2",driveVersion:"1",path:secondCandidate.path,profile:secondCandidate.profile,contentSha256:db([1]),gitBlob:sha("d")},status:"QUEUED",nextAt:f.now};x.revision++;return x;});
 runV6WorkspaceQueue(S,f.io);runV6WorkspaceDispatchPreview(S,f.io,4);
 const goodObserve=f.io.observe;
 const oldFirst=f.q.loadKeys([staleKey]).state.rows[staleKey];
 // Force the first item to be earlier even if hash order differs.
 const bothQ=f.q.load();f.q.transactionKeys(bothQ.state.revision,[secondKey],x=>{x.rows[secondKey].firstSeenAt=oldFirst.firstSeenAt+1;x.revision++;return x;});
 f.io.observe=(c,r)=>{const x=goodObserve(c,r);return r.path===oldFirst.path?{...x,d:{...x.d,verified:false}}:x;};
 ok("unverified admission requeues only the old first plan",author().requeued===true&&f.q.loadKeys([staleKey]).state.rows[staleKey].status==="QUEUED"&&!ar());
 ok("ordinary queue reviews unverified bytes while retaining the baseline",runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.q.loadKeys([staleKey]).state.rows[staleKey].status==="REVIEW"&&C(f.q.loadKeys([staleKey]).state.rows[staleKey].baseline)===C(oldFirst.baseline));
 ok("second verified file can be admitted after first file loses verification",author().admitted===1&&S.build(f.io,ws).loadKeys([secondKey]).state.rows[secondKey].phase==="ADMITTED"&&!ar());
 f=fixture();f.scope();f.step();f.io.observe=()=>{throw Error("provider unavailable");};f.io.classify=()=>({code:"TEMP_PROVIDER",retry:true});
 ok("admission provider failure uses ordinary queue backoff",author().requeued===true&&runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.q.loadKeys([staleKey]).state.rows[staleKey].status==="RETRY"&&!ar());
 f=fixture();f.scope();f.step();author();const ci=ar().intent,cj=buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>true},f.c.binding,f.c.policyPin);
 const cw={verified:true,operationKey:ci.key,driveSha256:ci.drive.contentSha256,gitSha256:ci.git.contentSha256,receiptSha256:digest("versions"),nativeEvidenceSha256:digest("native")},pl={...plan,operationKey:ci.key,expectedDestination:ci.git};
 let currentObs={drive:ci.drive,git:ci.git},sends=0;
 const ct={...cj,digest,scopeCurrent:()=>true,releaseCurrent:()=>true,observe:()=>cp(currentObs),preserve:()=>cw,verifyPreserved:()=>cw,provider:{...tx.provider,preflight:()=>pl,dispatch:()=>{sends++;}}};
 ok("prepared cancellation fixture is durably prepared",advanceV6WorkspaceAuthorTransaction(S,ct,ci.rowKey).status==="AUTHOR_TRANSACTION_PREPARED");
 currentObs={drive:{...ci.drive,verified:false},git:ci.git};
 ok("unverified change cannot cancel",advanceV6WorkspaceAuthorTransaction(S,ct,ci.rowKey).status==="AUTHOR_TRANSACTION_REOBSERVE_REQUIRED"&&ar().phase==="PREPARED");
 currentObs={drive:{...ci.drive,version:"3",contentSha256:db([9])},git:ci.git};
 ok("verified unsent preparation cancels without mutation",advanceV6WorkspaceAuthorTransaction(S,ct,ci.rowKey).status==="AUTHOR_TRANSACTION_CANCELLED_UNSENT"&&ar().phase==="CANCELLED_UNSENT"&&!sends);
 ok("cancelled unsent releases queue latch",!v6WorkspaceAuthorOutstanding(S,f.io).has(ci.rowKey));
 ok("cancel receipt retains prior preservation and no send claim",ar().preservation.receiptSha256===cw.receiptSha256&&ar().cancellation.sourceWriteAttempted===false);
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.step();
 const snapshots=new Map(),binding={scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",folderId:"archive",rootId:"root",maxBytes:100};
 function attach(x){x.io.privateVersions={binding,io:{held:()=>true,checkBinding:()=>x.active,digestText:digest,digestBytes:db,allocateId:()=>"private"+(++x.seq),privateOwnerOnly:()=>true,readPrivate:k=>snapshots.get(k)||null,createPrivate:(j,b,bnd)=>{snapshots.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[bnd.folderId],appProperties:{novelV6Writer:bnd.writerId,novelV6Intent:j.key}},bytes:b.slice()});}}};}
 attach(f);const qBefore=f.q.load().ptr;
 ok("RAW reverse hold saves both versions without public grant",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2&&C(f.q.load().ptr)===C(qBefore));
 ok("unchanged private hold never duplicates saved versions",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&snapshots.size===2);
 {
 // Long histories must not force reads of unrelated receipt/plan shards.
 const capHold=S.build(f.io,"v6_workspace_private_holds"),capPlan=S.build(f.io,"v6_workspace_dispatch_preview"),capQueue=S.build(f.io,"v6_workspace_decision_queue");
 for(const st of [capHold,capPlan]){
  const h=st.load();st.transaction(h.state.revision,x=>{for(let n=0;n<4096;n++){const k=digest("historical hold/plan "+n);x.rows[k]={historical:true,n};}x.revision++;return x;});
 }
 const holdFull=capHold.load(),planFull=capPlan.load(),holdRefs=new Set(holdFull.manifest.shards.map(x=>x.id)),planRefs=new Set(planFull.manifest.shards.map(x=>x.id)),capGet=f.io.get,holdReads=new Set(),planReads=new Set();
 f.io.get=k=>{if(holdRefs.has(k))holdReads.add(k);if(planRefs.has(k))planReads.add(k);return capGet(k);};
 ok("4096 historical holds and plans: unchanged single hold reads one shard each",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&snapshots.size===2&&holdReads.size===1&&planReads.size===1);
 const used=[...holdReads][0];f.io.get=k=>k===used?"damaged archive":capGet(k);let damaged=false;
 try{runV6WorkspacePrivateHoldPreservation(S,f.io);}catch(_){damaged=true;}
 ok("selected archive shard corruption fails closed without duplicate copies",damaged&&snapshots.size===2);
 f.io.get=capGet;const qh=capQueue.load();capQueue.transaction(qh.state.revision,x=>{for(const row of Object.values(x.rows))row.status="REPRESENTATION_EQUAL";x.revision++;return x;});
 holdReads.clear();planReads.clear();f.io.get=k=>{if(holdRefs.has(k))holdReads.add(k);if(planRefs.has(k))planReads.add(k);return capGet(k);};
 ok("idle hold reads zero historic plan and hold shards",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&holdReads.size===0&&planReads.size===0);
 f.io.get=capGet;
 const histAuthor=S.build(f.io,"v6_workspace_author_writer"),qh2=capQueue.load();
 histAuthor.transaction(null,()=>({schema:1,scope:"v6_workspace_author_writer",binding:f.c.binding,policyPin:f.c.policyPin,revision:0,rows:Object.fromEntries(Array.from({length:4096},(_,n)=>[digest("old author "+n),{phase:"PROMOTED"}])),receipts:{}}));
 capQueue.transaction(qh2.state.revision,x=>{for(let n=0;n<4096;n++)x.rows[digest("old queue "+n)]={status:"WITHDRAWN_KEEP_HISTORY"};x.revision++;return x;});
 const historicRefs=new Set([...histAuthor.load().manifest.shards,...capQueue.load().manifest.shards].map(x=>x.id)),historyReads=new Set();
 f.io.get=k=>{if(historicRefs.has(k))historyReads.add(k);return capGet(k);};
 ok("idle private hold with 8192 history rows reads no author or queue shards",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&historyReads.size===0);
 f.io.get=capGet;
 }
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.step();snapshots.clear();attach(f);
 const rawKey=key("小說/P/a.png"),rawBaseline=f.q.loadKeys([rawKey]).state.rows[rawKey].baseline;
 f.change=true;
 ok("stale RAW hold requeues rather than preserving old bytes or starving the next hold",runV6WorkspacePrivateHoldPreservation(S,f.io).requeued===true&&f.q.loadKeys([rawKey]).state.rows[rawKey].status==="QUEUED"&&!snapshots.size&&C(f.q.loadKeys([rawKey]).state.rows[rawKey].baseline)===C(rawBaseline));
 ok("same queue observes new RAW conflict and then preserves exact two fresh representations",runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.q.loadKeys([rawKey]).state.rows[rawKey].status==="CONFLICT_REVIEW"&&f.step().plans.PRIVATE_CONFLICT_KEEP_BOTH===1&&runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2&&[...snapshots.values()].some(x=>C(x.bytes)===C([9])));
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.step();snapshots.clear();attach(f);
 const rawObserve=f.io.observe;f.io.observe=(...args)=>{const x=rawObserve(...args);return {...x,d:{...x.d,verified:false}};};
 ok("unverified RAW hold returns to queue review without copying either version",runV6WorkspacePrivateHoldPreservation(S,f.io).requeued===true&&runV6WorkspaceQueue(S,f.io).status==="WORKSPACE_QUEUE_OBSERVED"&&f.q.loadKeys([rawKey]).state.rows[rawKey].status==="REVIEW"&&!snapshots.size);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH");f.step();snapshots.clear();attach(f);
 ok("native conflict preserves both representations",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2);
 const hold=Object.values(S.build(f.io,"v6_workspace_private_holds").load().state.rows)[0];
 ok("native conflict explicitly does not claim original fidelity",hold.nativeOriginalEvidenceRequired&&!hold.nativeOriginalVerified&&hold.readingReviewRequired&&!hold.publicationAuthorized);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH","LOGICAL");snapshots.clear();attach(f);f.scope();f.step();
 const logicalBefore=f.q.load().ptr;
 ok("in-place logical native conflict has private preservation route, never author admission",f.row().route==="LOGICAL_ORIGINAL_CONFLICT_KEEP_BOTH"&&!f.row().scopeMatched&&!f.row().dispatchAllowed);
 ok("same original logical conflict preserves exact both private representations",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2&&C(logicalBefore)===C(f.q.load().ptr));
 const originalHold=Object.values(S.build(f.io,"v6_workspace_private_holds").load().state.rows)[0];
 ok("in-place hold retains original ID, physical parent, index pin, baseline and explicit fidelity limit",originalHold.drive.id==="doc"&&originalHold.drive.parentId==="legacyParent"&&originalHold.drive.logicalOriginal.indexPin===digest("index")&&originalHold.baseline.driveVersion==="1"&&originalHold.reason==="IN_PLACE_ORIGINAL_CONCURRENT_EDITS"&&!originalHold.nativeOriginalVerified&&!originalHold.productionWritesAuthorized);
 ok("in-place conflict rerun does not create duplicate copies",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&snapshots.size===2);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH","RESERVED");snapshots.clear();attach(f);f.step();
 ok("unresolved direct reservation permits dual private preservation without releasing hold",f.row().route==="LEGACY_ORIGINAL_CONFLICT_KEEP_BOTH"&&runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2&&Object.values(S.build(f.io,"v6_workspace_private_holds").load().state.rows)[0].legacyReservation.pin===digest("reservation"));
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH","LOGICAL");snapshots.clear();attach(f);f.step();f.change=true;
 ok("in-place conflict with changed source bytes does not preserve a mislabeled pair",runV6WorkspacePrivateHoldPreservation(S,f.io).requeued===true&&snapshots.size===0);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH","LOGICAL");snapshots.clear();attach(f);f.step();f.approved=false;
 ok("revoked in-place private read grant prevents dual preservation",runV6WorkspacePrivateHoldPreservation(S,f.io).status==="WORKSPACE_PRIVATE_HOLD_SCOPE_REQUIRED"&&snapshots.size===0);
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.step();attach(f);snapshots.clear();f.change=true;
 ok("changed hold bytes require refreshed observation",runV6WorkspacePrivateHoldPreservation(S,f.io).requeued===true&&!snapshots.size);
 f.approved=false;ok("revoked private read prevents preservation",runV6WorkspacePrivateHoldPreservation(S,f.io).status==="WORKSPACE_PRIVATE_HOLD_SCOPE_REQUIRED");
 f=fixture();f.scope();f.step();author();snapshots.clear();attach(f);
 const pi=ar().intent,pj=buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>true},f.c.binding,f.c.policyPin);
 pj.lock(()=>{const x=pj.read(pi.rowKey),prepared={...x,phase:"PREPARED",preflight:{...pl,operationKey:pi.key},preservation:{...cw,operationKey:pi.key}};pj.write(pi.rowKey,x,prepared);pj.write(pi.rowKey,prepared,{...prepared,phase:"PENDING"});});
 const pq=f.q.load().ptr;f.grantActive=false;
 ok("unknown pending preserves current representations without release or scope grant",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===1&&snapshots.size===2&&ar().phase==="PENDING"&&C(pq)===C(f.q.load().ptr));
 const pendingHold=Object.values(S.build(f.io,"v6_workspace_private_holds").load().state.rows)[0];
 ok("unknown result explicitly links pending operation and never claims completion",pendingHold.pendingOperationKey===pi.key&&pendingHold.reason==="PENDING_OPERATION_RESULT_UNKNOWN"&&!pendingHold.publicationAuthorized);
 ok("unknown pending hold deduplicates and retains latch",runV6WorkspacePrivateHoldPreservation(S,f.io).preserved===0&&v6WorkspaceAuthorOutstanding(S,f.io).has(pi.rowKey)&&snapshots.size===2);
 f=fixture();f.scope();f.step();author();
 const hi=ar().intent,hj=buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>true},f.c.binding,f.c.policyPin),hw={...cw,operationKey:hi.key,driveSha256:hi.drive.contentSha256,gitSha256:hi.git.contentSha256};
 const hp={operationKey:hi.key,capability:"GIT_EXPECTED_HEAD_CAS",expectedDestination:hi.git,expectedBlob:sha("e"),byteLength:1,sourceSha256:hi.drive.contentSha256};hp.sha256=digest(C(hp));
 hj.lock(()=>{const x=hj.read(hi.rowKey),prepared={...x,phase:"PREPARED",preflight:hp,preservation:hw};hj.write(hi.rowKey,x,prepared);hj.write(hi.rowKey,prepared,{...prepared,phase:"PENDING"});});
 const historical={...hi.git,commit:sha("f"),blob:hp.expectedBlob,contentSha256:hi.drive.contentSha256},later={...historical,commit:sha("9"),blob:sha("8"),contentSha256:db([8])};
 let currentDrive={...hi.drive,version:"3",contentSha256:db([9])},currentGit=later,hsends=0;
 const makeProof=(h= later)=>{const body={verified:true,operationKey:hi.key,capability:hp.capability,destination:historical,history:{kind:"EXACT_FIRST_PARENT_OPERATION",observedGit:h}};return {...body,receiptSha256:digest(C(body))};};
 let histProof=makeProof({...later,commit:sha("7")});
 const ht={...hj,digest,scopeCurrent:()=>true,releaseCurrent:()=>true,observe:()=>({drive:currentDrive,git:currentGit}),verifyPreserved:()=>hw,provider:{repository:"Secileya/Novel",ref:"main",capability:hp.capability,verify:()=>histProof,dispatch:()=>{hsends++;}}};
 const hstep=()=>advanceV6WorkspaceAuthorTransaction(S,ht,hi.rowKey);
 ok("historical pending proof must match current head observation",hstep().status==="AUTHOR_TRANSACTION_PENDING_REVIEW");
 histProof=makeProof();currentDrive={...currentDrive,version:hi.drive.version};
 ok("same-version source drift cannot recover historical transaction",hstep().status==="AUTHOR_TRANSACTION_PENDING_REVIEW");
 currentDrive={...currentDrive,version:"3",id:"other"};
 ok("source identity replacement cannot settle historical transaction",hstep().status==="AUTHOR_TRANSACTION_PENDING_REVIEW");
 currentDrive={...currentDrive,id:hi.drive.id};
 ok("historical git proof settles old common baseline while preserving later edits",hstep().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&ar().baselineCandidate.driveVersion===hi.drive.version&&ar().baselineCandidate.gitBlob===historical.blob&&ar().baselineCandidate.contentSha256===hi.drive.contentSha256&&hsends===0);
 // Restore a separate pending fixture for notification census.
 f=fixture();f.scope();f.step();author();const ni=ar().intent,nj=buildV6WorkspaceAuthorTransactionJournal(S,{...f.io,current:()=>true},f.c.binding,f.c.policyPin);nj.lock(()=>{const x=nj.read(ni.rowKey),z={...x,phase:"PREPARED",preflight:{...hp,operationKey:ni.key},preservation:{...hw,operationKey:ni.key}};nj.write(ni.rowKey,x,z);nj.write(ni.rowKey,z,{...z,phase:"PENDING"});});
 const counts=v6WorkspaceNoticeCounts(S,f.io,f.c);
 ok("current journal reports unresolved pending even after private versions saved",counts.pending===1&&counts.admitted===0&&!JSON.stringify(counts).includes(pi.path));
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.step();
 ok("actual RAW reverse hold contributes conflict signal",v6WorkspaceNoticeCounts(S,f.io,f.c).rawReverse===1);
 f.c.revision++;ok("stale census cannot produce notice evidence",v6WorkspaceNoticeCounts(S,f.io,f.c)===null);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH");f.step();
 ok("actual conflict review is counted without exposing the manuscript",v6WorkspaceNoticeCounts(S,f.io,f.c).conflict===1);
 f.approved=false;ok("revoked private read blocks notification census",v6WorkspaceNoticeCounts(S,f.io,f.c)===null);
 a.push(...testV6WorkspaceNotices(S));
 a.push(...testV6WorkspaceAuthorReleaseCurrent(S));
 return a;
}

/* Author transaction journal. Main is the only possible source target.
 * Admission is NOT preparation or authority. The live adapter below only
 * records private admission; no production transport is provided.
 * Never recycle an isolated exchange grant/journal for author bytes.
 */
function v6WorkspaceAuthorIntent(S,io,c,r,plan,grant){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),eq=(a,b)=>C(a)===C(b);
 if(!r||r.candidate?.legacyReservation||!plan||!c.rows[r.key]||!eq(c.rows[r.key],r.candidate)||r.fingerprint!==io.digest(C([c.policyPin,r.candidate]))||r.scopeReviewRequired||r.identityReviewRequired||r.candidate.missingFolders?.length||r.status!=="ACTION_CANDIDATE"||!v6WorkspaceDispatchScopeGrant(S,io,c,grant))return null;
 const o=r.lastObservation,z=plan.observation,route=v6WorkspaceDispatchRoute(S,io,c,r,grant);
 if(!o||!z||!route.scopeMatched||!["MAIN_GIT_WRITE_CANDIDATE","RAW_CREATE_CANDIDATE","NATIVE_CREATE_CANDIDATE","NATIVE_UPDATE_CANDIDATE"].includes(route.route)||plan.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||plan.dispatchAllowed!==false||plan.productionWritesAuthorized!==false||plan.publicationAuthorized!==false||plan.grantPin!==grant.seal||plan.fingerprint!==r.fingerprint||plan.queueObservationDigest!==o.digest||plan.route!==route.route||plan.path!==r.path||plan.profile!==r.candidate.profile||!eq(plan.baseline,r.baseline||null)||!eq(z.drive,o.drive)||!eq(z.git,o.git)||z.action!==o.action||(!Number.isSafeInteger(z.catalogRevision)||z.catalogRevision>c.revision)||o.git.commit!==c.gitCommit||plan.planPin!==io.digest(C([c.binding,c.policyPin,r.fingerprint,o.digest,r.baseline||null,grant.seal])))return null;
 const clean=x=>{if(!x||Object.prototype.hasOwnProperty.call(x,"bytes")||!["PRESENT","ABSENT"].includes(x.state)||x.verified!==true||x.path!==r.path||x.profile!==r.candidate.profile||x.state==="PRESENT"&&!H(x.contentSha256))return false;return true;};
 if(!clean(o.drive)||!clean(o.git))return null;
 const body={schema:1,repository:"Secileya/Novel",ref:"main",binding:c.binding,policyPin:c.policyPin,writerId:grant.writerId,scopeSeal:grant.seal,...(o.drive.logicalOriginal?{logicalWriteIndexPin:grant.logicalWriteIndexPin}:{}),rowKey:r.key,path:r.path,profile:r.candidate.profile,mime:r.candidate.mime,route:route.route,action:o.action,queueFingerprint:r.fingerprint,observationDigest:o.digest,planPin:plan.planPin,drive:o.drive,git:o.git,baseline:r.baseline||null};
 return {...body,key:io.digest(C(body))};
}
function runV6WorkspaceAuthorAdmission(S,io,limit=1){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),Q="v6_workspace_decision_queue",P="v6_workspace_dispatch_preview",W="v6_workspace_author_writer",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("WORKSPACE_AUTHOR_LIMIT");
 return io.lock(()=>{
  const c=io.catalog(),grant=io.scopeGrant?.(),current=()=>!!c&&io.current(c)&&io.readApproved(c)&&v6WorkspaceDispatchScopeGrant(S,io,c,grant);
  if(!current())return out("WORKSPACE_AUTHOR_ADMISSION_SCOPE_REQUIRED");
  const q=v6WorkspaceQueueStatusSnapshot(S,io,["ACTION_CANDIDATE"]),plans=S.build(io,P),p=plans.loadHeader();
  if(!q||!p||q.state.binding!==c.binding||q.state.policyPin!==c.policyPin||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.catalogRoot!==c.gitRoot||p.state.binding!==c.binding||p.state.policyPin!==c.policyPin)return out("WORKSPACE_AUTHOR_ADMISSION_REFRESH_REQUIRED");
  const guard=()=>current()&&eq(io.head(Q),q.ptr)&&eq(io.head(P),p.ptr),store=S.build({...io,lock:fn=>fn(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_AUTHOR_ADMISSION_PIN_CHANGED");io.setHead(k,v);}},W),authorHeader=store.loadHeader(),prior=authorHeader?.state;
  // A scope replacement must not erase a pending author operation. Keep the
  // original journal until a separately audited recovery/rebinding exists.
  if(prior&&(prior.binding!==c.binding||prior.policyPin!==c.policyPin))return out("WORKSPACE_AUTHOR_JOURNAL_SCOPE_REVIEW");
  const jobs=Object.values(q.state.rows).filter(r=>r.status==="ACTION_CANDIDATE").sort((a,b)=>a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key)),selectedAuthor=authorHeader&&jobs.length?store.loadBucketsFromHeader(authorHeader,[],jobs.map(r=>r.key)):null;
  if(selectedAuthor&&!eq(selectedAuthor.ptr,authorHeader.ptr))throw Error("WORKSPACE_AUTHOR_ADMISSION_JOURNAL_CHANGED");
  const rows=selectedAuthor?.state.rows||{};let rev=prior?.revision??null,admitted=0,held=0;
  const eligible=jobs.filter(r=>r.status==="ACTION_CANDIDATE"&&!r.scopeReviewRequired&&!r.identityReviewRequired&&!r.candidate?.missingFolders?.length&&!r.candidate?.legacyReservation&&(!rows[r.key]||["ADMITTED","PROMOTED","CANCELLED_UNSENT"].includes(rows[r.key].phase)));
  const selected=eligible.length?plans.loadKeys(eligible.map(r=>r.key)):null;
  if(eligible.length&&(!selected||!eq(selected.ptr,p.ptr)))throw Error("WORKSPACE_AUTHOR_ADMISSION_PLAN_CHANGED");
  const planRows=selected?.state.rows||{};
  for(const r of jobs){
   if(admitted>=limit)break;
   const old=rows[r.key];if(old&&!["ADMITTED","PROMOTED","CANCELLED_UNSENT"].includes(old.phase)){held++;continue;}
   if(!planRows[r.key])continue;
   const intent=v6WorkspaceAuthorIntent(S,io,c,r,planRows[r.key],grant);
   if(!intent||old?.intent.key===intent.key)continue;
   if(!guard())return out("WORKSPACE_AUTHOR_ADMISSION_PIN_CHANGED",{admitted,held});
   // Exact bytes are reread, not reconstructed from a previous hash.
   let observed;
   try{observed=v6WorkspaceQueueObservation(S,io,c,{...r,lastObservation:null},io.observe(c,r.candidate));}
   catch(e){if(e?.v5Deferred)return out("WORKSPACE_AUTHOR_ADMISSION_DEFERRED",{admitted,held});
    const requeued=v6WorkspaceRequeueStaleAction(S,io,q,r,guard,io.now());
    return out("WORKSPACE_AUTHOR_ADMISSION_REOBSERVE_REQUIRED",{admitted,held,requeued});
   }
   if(observed.status!==r.status||!observed.lastObservation||!eq(observed.lastObservation.drive,r.lastObservation.drive)||!eq(observed.lastObservation.git,r.lastObservation.git)||observed.lastObservation.action!==r.lastObservation.action||!guard()){
    // Only revoke this private candidate, never promote an unverified
    // observation. Queue owns provider retry and terminal review.
    const requeued=v6WorkspaceRequeueStaleAction(S,io,q,r,guard,io.now());
    return out("WORKSPACE_AUTHOR_ADMISSION_REOBSERVE_REQUIRED",{admitted,held,requeued});
   }
   const row={phase:"ADMITTED",intent,productionWritesAuthorized:false,publicationAuthorized:false};
   if(rev===null){store.transaction(null,()=>({schema:1,scope:W,binding:c.binding,policyPin:c.policyPin,revision:0,rows:{[r.key]:row},receipts:{}}));rev=0;}
   else {const archive=old?io.digest(C(["AUTHOR_ADMISSION_HISTORY",old.intent.key])):r.key;store.transactionKeys(rev,[...new Set([r.key,archive])],s=>{if(!eq(s.rows[r.key]||null,old||null))throw Error("WORKSPACE_AUTHOR_ADMISSION_CAS");if(old){if(s.receipts[archive]&&!eq(s.receipts[archive],old))throw Error("WORKSPACE_AUTHOR_ADMISSION_HISTORY");s.receipts[archive]=old;}s.rows[r.key]=row;s.revision++;return s;});rev++;}
   if(!eq(store.loadKeys([r.key]).state.rows[r.key],row))throw Error("WORKSPACE_AUTHOR_ADMISSION_READBACK");
   admitted++;
  }
  return out(admitted?"WORKSPACE_AUTHOR_ADMISSION_RECORDED":"WORKSPACE_AUTHOR_ADMISSION_IDLE",{admitted,held});
 });
}
// The durable transaction adapter uses the same private admission journal.
// Its current() fence is independently supplied by the future runtime. Do
// not bind it to the isolated journal or expose it to a trigger. No state
// reset on policy/root change; explicit audited recovery must resolve it.
function buildV6WorkspaceAuthorTransactionJournal(S,io,binding,policyPin){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),scope="v6_workspace_author_writer",store=S.build({...io,lock:fn=>fn(),setHead:(k,v)=>{if(!held||io.current()!==true)throw Error("WORKSPACE_AUTHOR_JOURNAL_CONTROL_CHANGED");io.setHead(k,v);}},scope);
 let held=false;
 function header(){
  if(!held||!H(binding)||!H(policyPin)||io.current()!==true)throw Error("WORKSPACE_AUTHOR_JOURNAL_FENCE");
  const x=store.loadHeader();if(!x||x.state.binding!==binding||x.state.policyPin!==policyPin)throw Error("WORKSPACE_AUTHOR_JOURNAL_SCOPE_REVIEW");return x;
 }
 function lock(fn){
  if(held)throw Error("WORKSPACE_AUTHOR_JOURNAL_NESTED");
  return io.lock(()=>store.withPinnedManifest(()=>{held=true;try{header();return fn();}finally{held=false;}}));
 }
 function read(k){
  const h=header();if(!H(k))throw Error("WORKSPACE_AUTHOR_JOURNAL_KEY");const x=store.loadKeys([k]);if(x.state.revision!==h.state.revision)throw Error("WORKSPACE_AUTHOR_JOURNAL_CAS");return x.state.rows[k]||null;
 }
 function write(k,old,next){
  const h=header(),edges={ADMITTED:["PREPARED"],PREPARED:["PENDING","CANCELLED_UNSENT"],PENDING:["READBACK"],READBACK:["PROMOTED"]};
  if(!old||!next||!edges[old.phase]?.includes(next.phase)||C(read(k))!==C(old)||C(old.intent)!==C(next.intent)||old.intent.rowKey!==k||next.productionWritesAuthorized!==false||next.publicationAuthorized!==false)throw Error("WORKSPACE_AUTHOR_JOURNAL_TRANSITION");
  // A receipt key is separate from the path row; retain every transition
  // even when the row later advances. The receipt includes no source bytes.
  if(next.phase==="CANCELLED_UNSENT"){
   const x=next.cancellation,{seal,...body}=x||{};
   if(!x||x.operationKey!==old.intent.key||x.reason!=="SOURCE_CHANGED_BEFORE_DISPATCH"||x.sourceWriteAttempted!==false||!H(seal)||seal!==io.digest(C(body))||C(next)!==C({...old,phase:"CANCELLED_UNSENT",cancellation:x}))throw Error("WORKSPACE_AUTHOR_CANCEL_RECEIPT");
   const pending=io.digest(C(["AUTHOR_TRANSACTION_PHASE",old.intent.key,"PENDING"]));
   if(store.loadKeys([pending]).state.receipts[pending])throw Error("WORKSPACE_AUTHOR_CANCEL_PENDING");
  }
  const receipt=io.digest(C(["AUTHOR_TRANSACTION_PHASE",old.intent.key,next.phase]));
  if(!H(receipt)||receipt===k)throw Error("WORKSPACE_AUTHOR_JOURNAL_RECEIPT_KEY");
  store.transactionKeys(h.state.revision,[k,receipt],s=>{if(C(s.rows[k])!==C(old)||s.receipts[receipt]&&C(s.receipts[receipt])!==C(next))throw Error("WORKSPACE_AUTHOR_JOURNAL_CAS");s.rows[k]=next;s.receipts[receipt]=next;s.revision++;return s;});
  const z=store.loadKeys([k,receipt]);if(C(z.state.rows[k])!==C(next)||C(z.state.receipts[receipt])!==C(next))throw Error("WORKSPACE_AUTHOR_JOURNAL_READBACK");
 }
 function operationReceipts(i){
  const k=i.rowKey,types=["DOCS_RESPONSE","DOCS_DISPATCH","CREATE_RESPONSE"];
  function receiptKey(t){if(!types.includes(t)||!H(i.key))throw Error("WORKSPACE_AUTHOR_RECEIPT_TYPE");return io.digest(C(["AUTHOR_PROVIDER_RESPONSE",i.key,t]));}
  function active(){const row=read(k);if(!row||C(row.intent)!==C(i)||!["PENDING","READBACK"].includes(row.phase))throw Error("WORKSPACE_AUTHOR_RESPONSE_PENDING_REQUIRED");return row;}
  function readRecord(t){active();const x=store.loadKeys([receiptKey(t)]).state.receipts[receiptKey(t)];return x||null;}
  function record(t,v){
   const row=active(),h=header(),rk=receiptKey(t),old=readRecord(t);
   if(!v||v.key!==i.key||v.sha256!==((i.route==="MAIN_GIT_WRITE_CANDIDATE"?i.drive:i.git).contentSha256)||!H(v.sha256))throw Error("WORKSPACE_AUTHOR_RESPONSE_IDENTITY");
   if(t==="CREATE_RESPONSE"){if(!/^[A-Za-z0-9_-]{1,180}$/.test(v.objectId||"")||!["RAW_CREATE_CANDIDATE","NATIVE_CREATE_CANDIDATE"].includes(i.route))throw Error("WORKSPACE_AUTHOR_CREATE_RESPONSE");}
   else if(i.route!=="NATIVE_UPDATE_CANDIDATE"||v.documentId!==i.drive.id||!H(v.patchSha256)||v.patchSha256!==row.preflight?.nativePatch?.patchSha256||typeof v.revisionId!=="string"||!v.revisionId||v.revisionId===row.preflight?.nativePatch?.revisionId||t==="DOCS_RESPONSE"&&v.previousRevisionId!==row.preflight?.nativePatch?.revisionId||t==="DOCS_DISPATCH"&&!/^[0-9]{1,40}$/.test(v.version||""))throw Error("WORKSPACE_AUTHOR_DOCS_RESPONSE");
   if(old){if(C(old)!==C(v))throw Error("WORKSPACE_AUTHOR_RESPONSE_IMMUTABLE");return;}
   store.transactionKeys(h.state.revision,[rk],s=>{if(s.receipts[rk])throw Error("WORKSPACE_AUTHOR_RESPONSE_CAS");s.receipts[rk]=v;s.revision++;return s;});
   if(C(readRecord(t))!==C(v))throw Error("WORKSPACE_AUTHOR_RESPONSE_READBACK");
  }
  return {recordResponse:v=>record("DOCS_RESPONSE",v),readResponse:key=>key===i.key?readRecord("DOCS_RESPONSE"):null,recordDispatch:v=>record("DOCS_DISPATCH",v),readDispatch:key=>key===i.key?readRecord("DOCS_DISPATCH"):null,recordCreateResponse:v=>record("CREATE_RESPONSE",v),readCreateResponse:key=>key===i.key?readRecord("CREATE_RESPONSE"):null};
 }
 function versionReceipts(i){
  function active(){const row=read(i.rowKey);if(!row||C(row.intent)!==C(i)||!["ADMITTED","PREPARED","PENDING","READBACK"].includes(row.phase))throw Error("WORKSPACE_AUTHOR_VERSION_PHASE");return row;}
  function get(k){active();if(!H(k))throw Error("WORKSPACE_AUTHOR_VERSION_KEY");return store.loadKeys([k]).state.receipts[k]||null;}
  function put(k,old,next){
   const row=active(),h=header(),o=next?.side==="DRIVE"?i.drive:next?.side==="GIT"?i.git:null;
   if(row.phase!=="ADMITTED"||!o||o.state!=="PRESENT"||!H(k)||k!==io.digest(C(["WORKSPACE_PREWRITE_VERSION",i.key,next.side,i.path,i.profile,o.contentSha256]))||next.key!==k||next.operationKey!==i.key||next.path!==i.path||next.profile!==i.profile||next.sha256!==o.contentSha256||C(get(k))!==C(old)||!next.objectId||!Number.isSafeInteger(next.bytes)||next.bytes<0||(!old?next.status!=="WRITE_INTENT":old.status!=="WRITE_INTENT"||next.status!=="PRIVATE_VERIFIED"||!/^[0-9]{1,40}$/.test(next.version||"")||C({...old,status:"PRIVATE_VERIFIED",version:next.version})!==C(next)))throw Error("WORKSPACE_AUTHOR_VERSION_CAS");
   store.transactionKeys(h.state.revision,[k],s=>{if(C(s.receipts[k]||null)!==C(old))throw Error("WORKSPACE_AUTHOR_VERSION_CAS");s.receipts[k]=next;s.revision++;return s;});
   if(C(get(k))!==C(next))throw Error("WORKSPACE_AUTHOR_VERSION_READBACK");
  }
  return {get,put};
 }
 return {lock,read,write,operationReceipts,versionReceipts};
}
// Provider-neutral state machine for future main-bound adapters. The gate
// check is external, independent of the scope grant; no GAS callsite supplies
// it. Provider preflight must be read-only, including on public Git objects.
// Persistence is CAS + exact readback; PENDING never blindly resends.
function advanceV6WorkspaceAuthorTransaction(S,io,rowKey){return advanceV6WorkspaceAuthorTransactionInternal(S,io,rowKey,null);}
// The isolated capability is deliberately distinct from main CAS. No
// production release or scope grant is minted or consumed here.
function advanceV6WorkspaceIsolatedLiteralTransaction(S,io,rowKey,b){
 if(!b||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||b.repository!=="Secileya/Novel"||!/^validation\/novel-v6-workspace-w4a-[a-z0-9-]+$/.test(b.ref)||! /^[a-f0-9]{64}$/.test(b.fixtureSeal||"")||typeof io.isolationCurrent!=="function")return {status:"AUTHOR_TRANSACTION_HELD",productionWritesAuthorized:false};
 return advanceV6WorkspaceAuthorTransactionInternal(S,io,rowKey,b);
}
function advanceV6WorkspaceAuthorTransactionInternal(S,io,rowKey,isolated){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),eq=(a,b)=>C(a)===C(b),out=status=>({status,productionWritesAuthorized:false}),hold=()=>out("AUTHOR_TRANSACTION_HELD");
 return io.lock(()=>{
  const row=io.read(rowKey),i=row?.intent;
  if(!i||i.drive?.logicalOriginal&&(i.logicalWriteIndexPin!==i.drive.logicalOriginal.indexPin||!H(i.logicalWriteIndexPin)||!["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"].includes(i.action)||io.logicalOriginalCurrent?.(i)!==true)||typeof i.path!=="string"||i.path.split("/").includes("衍生閱讀")||i.repository!=="Secileya/Novel"||i.ref!==(isolated?isolated.ref:"main")||i.rowKey!==rowKey||!H(i.key)||!["ADMITTED","PREPARED","PENDING","READBACK"].includes(row.phase))return hold();
  const {key,...body}=i;if(key!==io.digest(C(body)))return hold();
  const route=i.route,cap=isolated?({ISOLATED_GIT_WRITE_CANDIDATE:"ISOLATED_GIT_FAST_FORWARD",NATIVE_UPDATE_CANDIDATE:"DOC_REQUIRED_REVISION_CAS"}[route]):{MAIN_GIT_WRITE_CANDIDATE:"GIT_EXPECTED_HEAD_CAS",RAW_CREATE_CANDIDATE:"DRIVE_RESERVED_ID_CREATE",NATIVE_CREATE_CANDIDATE:"DRIVE_NATIVE_IMPORT_READBACK",NATIVE_UPDATE_CANDIDATE:"DOC_REQUIRED_REVISION_CAS"}[route];
  const live=()=>isolated?i.isolatedFixtureSeal===isolated.fixtureSeal&&i.writerId===isolated.writerId&&i.path==="小說/測試/V6-fixture-"+isolated.ref.split("validation/novel-v6-workspace-")[1]+".txt"&&i.profile==="DOC_TEXT_V1"&&i.drive.state==="PRESENT"&&!i.drive.logicalOriginal&&((i.action==="D2G_CREATE_CANDIDATE"&&route==="ISOLATED_GIT_WRITE_CANDIDATE"&&i.git.state==="ABSENT"&&i.baseline===null)||(["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"].includes(i.action)&&i.git.state==="PRESENT"&&i.baseline?.verified===true&&route===(i.action==="D2G_UPDATE_CANDIDATE"?"ISOLATED_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE")&&createV6WorkspaceCore().decide({drive:i.drive,git:i.git,baseline:i.baseline}).action===i.action))&&io.isolationCurrent(i)===true:io.scopeCurrent(i)===true&&io.releaseCurrent(i)===true&&(!i.drive.logicalOriginal||io.logicalOriginalCurrent?.(i)===true);
  if(!cap||io.provider?.repository!=="Secileya/Novel"||io.provider?.ref!==(isolated?isolated.ref:"main")||io.provider.capability!==cap||!live())return hold();
  const gitWrite=route==="ISOLATED_GIT_WRITE_CANDIDATE"||route==="MAIN_GIT_WRITE_CANDIDATE",from=gitWrite?i.drive:i.git,to=gitWrite?i.git:i.drive;
  const same=o=>o&&eq(o.drive,i.drive)&&eq(o.git,i.git);
  const saved=w=>w?.verified===true&&w.operationKey===key&&w.driveSha256===(i.drive.contentSha256||null)&&w.gitSha256===(i.git.contentSha256||null)&&H(w.receiptSha256)&&((i.profile==="RAW_BYTES"||i.drive.state==="ABSENT")||H(w.nativeEvidenceSha256));
  const persist=n=>{if(!live()||!eq(io.read(rowKey),row))throw Error("WORKSPACE_AUTHOR_TRANSACTION_PIN_CHANGED");io.write(rowKey,row,n);if(!eq(io.read(rowKey),n))throw Error("WORKSPACE_AUTHOR_TRANSACTION_READBACK");};
  if(row.phase==="READBACK")return out("AUTHOR_TRANSACTION_ALREADY_READBACK");
  if(row.phase==="PENDING"){
   // Read-only recovery even after a lost response; no resend, no baseline
   // promotion from matching bytes alone. Adapter verifies exact operation.
   const proof=io.provider.verify(i,row.preflight),o=io.observe(i);
   const src=gitWrite?o?.drive:o?.git,dst=gitWrite?o?.git:o?.drive;
   const {receiptSha256,...proofBody}=proof||{},w=io.verifyPreserved(i),present=x=>x?.state==="PRESENT"&&x.verified===true&&x.path===i.path&&x.profile===i.profile&&H(x.contentSha256);
   if(!live()||!proof||proof.verified!==true||proof.operationKey!==key||proof.capability!==cap||!H(receiptSha256)||receiptSha256!==io.digest(C(proofBody))||!present(dst)||!saved(w)||!eq(w,row.preservation))return out("AUTHOR_TRANSACTION_PENDING_REVIEW");
   if(i.drive.logicalOriginal){
    const d=o?.drive;
    if(!present(d)||d.id!==i.drive.id||d.parentId!==i.drive.parentId||d.name!==i.drive.name||!eq(d.logicalOriginal,i.drive.logicalOriginal))return out("AUTHOR_TRANSACTION_PENDING_REVIEW");
   }
   let commonDrive=o.drive,commonGit=o.git;
   if(proof.history||!eq(src,from)){
    // Historical completion is restricted to the immutable Git operation.
    // The provider has independently pinned its commit and current ancestry.
    // Later same-ID Drive revisions may be retained and requeued; never
    // infer a new source identity or accept same-version changed bytes.
    const p=row.preflight,g=proof.destination,h=proof.history,sha=x=>/^[a-f0-9]{40}$/.test(x||""),ver=x=>/^(0|[1-9][0-9]{0,39})$/.test(x||""),newer=(x,y)=>ver(x)&&ver(y)&&(x.length>y.length||x.length===y.length&&x>y),{sha256:planSeal,...planBody}=p||{};
    const sourceSafe=eq(src,from)||present(src)&&src.id===from.id&&src.parentId===from.parentId&&src.name===from.name&&newer(src.version,from.version);
    const historySafe=h?h.kind==="EXACT_FIRST_PARENT_OPERATION"&&eq(h.observedGit,dst)&&g?.commit!==dst.commit:eq(g,dst);
    if(route!=="MAIN_GIT_WRITE_CANDIDATE"||!H(planSeal)||planSeal!==io.digest(C(planBody))||p.operationKey!==key||p.capability!==cap||!eq(p.expectedDestination,to)||p.sourceSha256!==from.contentSha256||!present(g)||g.mode!=="100644"||!sha(g.commit)||!sha(g.blob)||g.blob!==p.expectedBlob||g.contentSha256!==from.contentSha256||dst.mode!=="100644"||!sha(dst.commit)||!sha(dst.blob)||!sourceSafe||!historySafe)return out("AUTHOR_TRANSACTION_PENDING_REVIEW");
    commonDrive=i.drive;commonGit=g;
   }else if(dst.contentSha256!==from.contentSha256||!eq(proof.destination,dst))return out("AUTHOR_TRANSACTION_PENDING_REVIEW");
   persist({...row,phase:"READBACK",proof,baselineCandidate:{verified:true,driveId:commonDrive.id,driveVersion:commonDrive.version,path:i.path,profile:i.profile,contentSha256:commonGit.contentSha256,gitBlob:commonGit.blob}});
   return out("AUTHOR_TRANSACTION_READBACK_RECORDED");
  }
  const initial=io.observe(i);
  if(!same(initial)){
   // PREPARED is durably before PENDING. The only safe automatic terminal
   // cancellation is an observed, verified change before any dispatch.
   // A provider failure or absence of evidence is not a cancellation.
   if(row.phase==="PREPARED"&&initial?.drive?.verified===true&&initial?.git?.verified===true&&[initial.drive,initial.git].every(x=>x.path===i.path&&x.profile===i.profile&&["PRESENT","ABSENT"].includes(x.state)&&(x.state==="ABSENT"||H(x.contentSha256)))&&live()){
    const again=io.observe(i);if(!eq(initial,again))return out("AUTHOR_TRANSACTION_REOBSERVE_REQUIRED");
    const body={operationKey:key,reason:"SOURCE_CHANGED_BEFORE_DISPATCH",sourceWriteAttempted:false,observationSha256:io.digest(C(initial))};
    persist({...row,phase:"CANCELLED_UNSENT",cancellation:{...body,seal:io.digest(C(body))}});return out("AUTHOR_TRANSACTION_CANCELLED_UNSENT");
   }
   return out("AUTHOR_TRANSACTION_REOBSERVE_REQUIRED");
  }
  if(row.phase==="ADMITTED"){
   const w=io.preserve(i);if(!saved(w)||!live()||!same(io.observe(i)))return hold();
   const plan=io.provider.preflight(i);if(!plan||plan.operationKey!==key||plan.capability!==cap||!H(plan.sha256)||!eq(plan.expectedDestination,to)||!live()||!same(io.observe(i)))return hold();
   persist({...row,phase:"PREPARED",preservation:w,preflight:plan});return out("AUTHOR_TRANSACTION_PREPARED");
  }
  const w=io.verifyPreserved(i),plan=io.provider.preflight(i,row.preflight);
  if(!saved(w)||!eq(w,row.preservation)||!eq(plan,row.preflight)||!live()||!same(io.observe(i)))return hold();
  // In production, Git CAS must be real expected-head CAS, not merely a
  // non-force fast-forward; no public blob creation in preflight.
  const pending={...row,phase:"PENDING"};persist(pending);
  if(!live()||!eq(io.read(rowKey),pending))return out("AUTHOR_TRANSACTION_PENDING_REVIEW");
  io.provider.dispatch(i,plan);
  return out("AUTHOR_TRANSACTION_PENDING_RECORDED");
 });
}

/* Reconcile the verified transaction into the original private decision
 * queue only after its catalog catches up. The queue marker is committed
 * first; a crash between the two stores can settle without a second write.
 * New author edits, root/policy drift and identity ambiguity are held.
 */
function runV6WorkspaceAuthorPromotion(S,io,limit=1){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>/^[a-f0-9]{64}$/.test(x||""),Q="v6_workspace_decision_queue",W="v6_workspace_author_writer",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("WORKSPACE_AUTHOR_PROMOTION_LIMIT");
 return io.lock(()=>{
  const c=io.catalog(),grant=io.scopeGrant?.(),current=()=>!!c&&io.current(c)&&io.readApproved(c)&&v6WorkspaceDispatchScopeGrant(S,io,c,grant);
  if(!current())return out("WORKSPACE_AUTHOR_PROMOTION_SCOPE_REQUIRED");
  const authors=S.build(io,W),ah=authors.loadHeader(),q=S.build(io,Q).loadHeader();
  if(!ah)return out("WORKSPACE_AUTHOR_PROMOTION_IDLE");
  const hints=authors.rowHints(ah),a=hints?authors.loadBucketsFromHeader(ah,hints.flatMap((h,j)=>h.readback?[j]:[])):authors.loadFromHeader(ah);
  if(!q||a.state.binding!==c.binding||a.state.policyPin!==c.policyPin||q.state.binding!==c.binding||q.state.policyPin!==c.policyPin||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.catalogRoot!==c.gitRoot)return out("WORKSPACE_AUTHOR_PROMOTION_REFRESH_REQUIRED");
  let qptr=q.ptr,aptr=a.ptr,promoted=0,held=0;
  const guard=()=>current()&&eq(io.head(Q),qptr)&&eq(io.head(W),aptr);
  const qs=S.build({...io,lock:fn=>fn(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_AUTHOR_PROMOTION_PIN_CHANGED");io.setHead(k,v);}},Q);
  for(const [k,row] of Object.entries(a.state.rows)){
   if(promoted>=limit)break;
   if(row.phase!=="READBACK")continue;
   const i=row.intent,b=row.baselineCandidate,p=row.proof,r=qs.loadKeys([k])?.state.rows[k],candidate=c.rows[k],rc=io.digest(C(["AUTHOR_TRANSACTION_PHASE",i?.key||null,"READBACK"]));
   const {key,...body}=i||{},receipt=authors.loadKeys([k,rc]);
   if(!receipt||!eq(receipt.ptr,aptr)||!eq(receipt.state.rows[k],row))throw Error("WORKSPACE_AUTHOR_PROMOTION_RECEIPT_PIN_CHANGED");
   if(!i||!H(key)||key!==io.digest(C(body))||i.rowKey!==k||i.binding!==c.binding||i.policyPin!==c.policyPin||i.scopeSeal!==grant.seal||i.writerId!==grant.writerId||i.repository!=="Secileya/Novel"||i.ref!=="main"||!r||r.path!==i.path||r.scopeReviewRequired||r.identityReviewRequired||!candidate||!eq(candidate,r.candidate)||candidate.profile!==i.profile||candidate.kind!=="COMPARE_PINNED_BYTES"||r.fingerprint!==io.digest(C([c.policyPin,candidate]))||!receipt.state.receipts[rc]||!eq(receipt.state.receipts[rc],row)||!p?.verified||p.operationKey!==key||!H(p.receiptSha256)||!b?.verified||b.path!==i.path||b.profile!==i.profile){held++;continue;}
   const {receiptSha256,...proofBody}=p;
   if(receiptSha256!==io.digest(C(proofBody))){held++;continue;}
   const scope=v6WorkspaceDispatchRoute(S,io,c,{...r,candidate:{...candidate,profile:i.profile},lastObservation:{action:i.action,drive:i.drive,git:i.git},baseline:i.baseline},grant);
   if(!scope.scopeMatched||scope.route!==i.route){held++;continue;}
   const d=i.route==="MAIN_GIT_WRITE_CANDIDATE"?i.drive:p.destination,g=i.route==="MAIN_GIT_WRITE_CANDIDATE"?p.destination:i.git;
   if(d?.state!=="PRESENT"||g?.state!=="PRESENT"||d.verified!==true||g.verified!==true||d.path!==i.path||g.path!==i.path||d.profile!==i.profile||g.profile!==i.profile||!H(d.contentSha256)||d.contentSha256!==g.contentSha256||!eq(b,{verified:true,driveId:d.id,driveVersion:d.version,path:i.path,profile:i.profile,contentSha256:d.contentSha256,gitBlob:g.blob})){held++;continue;}
   // The commit may advance for an unrelated path. The exact current leaf
   // still has to match the witnessed blob and both full representations.
   const leaf=x=>{const {commit,...z}=x;return z;};
   const marker={operationKey:key,readbackReceiptKey:rc,baseline:b,mode:"PRIVATE_AUTHOR_READBACK_PROMOTION"};
   if(r.authorPromotion?.operationKey===key){
    if(!eq(r.authorPromotion,marker)||!eq(r.baseline,b)){held++;continue;}
   }else{
    if(!eq(r.baseline||null,i.baseline||null)||!guard()){held++;continue;}
    let n;try{n=v6WorkspaceQueueObservation(S,io,c,{...r,baseline:b},io.observe(c,candidate));}catch(e){if(e?.v5Deferred)return out("WORKSPACE_AUTHOR_PROMOTION_DEFERRED",{promoted,held});held++;continue;}
    const ld=n.lastObservation?.drive,lg=n.lastObservation?.git;
    if(!ld||!lg||ld.state!=="PRESENT"||lg.state!=="PRESENT"||ld.id!==d.id||ld.parentId!==d.parentId||ld.name!==d.name||lg.mode!==g.mode||lg.mode!=="100644"||ld.profile!==d.profile||lg.profile!==g.profile||!guard()){held++;continue;}
    if(!eq(ld.logicalOriginal||null,d.logicalOriginal||null)){held++;continue;}
    const sameDrive=eq(ld,d),sameGit=eq(leaf(lg),leaf(g));
    // A verified READBACK is the historical common ancestor even when a
    // legitimate edit arrives before promotion. A stale/rewritten Git
    // census or inconsistent bytes under the same Drive version is held.
    const newer=(x,y)=>/^[0-9]{1,40}$/.test(x||"")&&/^[0-9]{1,40}$/.test(y||"")&&(x.length>y.length||x.length===y.length&&x>y);
    if(!sameDrive&&!newer(ld.version,d.version)||!sameGit&&(lg.commit===g.commit||lg.blob===g.blob&&lg.contentSha256!==g.contentSha256||io.gitDescendsFrom?.(lg.commit,g.commit)!==true)){held++;continue;}
    const exact=sameDrive&&sameGit;
    if(exact&&(n.status!=="REPRESENTATION_EQUAL"||!eq(n.baseline,b))){held++;continue;}
    if(!exact&&!["REPRESENTATION_EQUAL","ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(n.status)){held++;continue;}
    const next=exact?{...n,authorPromotion:marker}:{...r,baseline:b,lastObservation:null,status:"QUEUED",reason:"AUTHOR_POST_READBACK_REOBSERVATION_REQUIRED",attempts:0,nextAt:io.now(),authorPromotion:marker};
    const h=qs.loadHeader();
    qs.transactionKeys(h.state.revision,[k],x=>{if(!eq(x.rows[k],r))throw Error("WORKSPACE_AUTHOR_PROMOTION_QUEUE_CAS");x.rows[k]=next;x.revision++;return x;});
    qptr=io.head(Q);
    if(!eq(qs.loadKeys([k]).state.rows[k],next))throw Error("WORKSPACE_AUTHOR_PROMOTION_QUEUE_READBACK");
   }
   if(!guard())return out("WORKSPACE_AUTHOR_PROMOTION_PIN_CHANGED",{promoted,held});
   // No nested lock: this function already owns the private store lock.
   const journal=buildV6WorkspaceAuthorTransactionJournal(S,{...io,lock:fn=>fn(),current:()=>current()&&eq(io.head(Q),qptr)},c.binding,c.policyPin);
   journal.lock(()=>journal.write(k,row,{...row,phase:"PROMOTED",promotion:marker}));
   aptr=io.head(W);promoted++;
  }
  return out(promoted?"WORKSPACE_AUTHOR_PROMOTION_RECORDED":"WORKSPACE_AUTHOR_PROMOTION_IDLE",{promoted,held});
 });
}
// Read-only latch used by the ordinary equality and identity passes. Never
// let a fresh census erase the baseline while a dispatched operation is open.
function v6WorkspaceAuthorOutstandingRows(rows,keys=null){
 return new Set(Object.entries(rows||{}).filter(([k,r])=>(keys===null||keys.has(k))&&!["ADMITTED","PROMOTED","CANCELLED_UNSENT"].includes(r.phase)).map(([k])=>k));
}
// The ordinary and identity queue can only act on their due row keys.
// Read all relevant author shards, including unknown phases, but not
// unrelated historical receipts. Caller holds the same writer lock.
function v6WorkspaceAuthorOutstanding(S,io,keys=null){
 const store=S.build(io,"v6_workspace_author_writer");
 if(keys===null)return v6WorkspaceAuthorOutstandingRows(store.load()?.state.rows);
 if(!Array.isArray(keys)||keys.some(k=>typeof k!=="string"||!/^[a-f0-9]{64}$/.test(k)))throw Error("WORKSPACE_AUTHOR_LATCH_KEYS");
 const wanted=new Set(keys);
 if(!wanted.size)return new Set();
 return store.withPinnedManifest(()=>v6WorkspaceAuthorOutstandingRows(store.loadKeys([...wanted])?.state.rows,wanted));
}
function testV6WorkspaceOutstandingCapacity(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},heads=new Map(),objects=new Map(),seen=[];
 let seq=0;const io={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="j"+(++seq);objects.set(id,v);return id;},get:k=>{seen.push(k);return objects.get(k);}};
 const scope="v6_workspace_author_writer",store=S.build(io,scope),keys=["a","b","c","d","e","f"].map(x=>x.repeat(64)),rows={};
 for(let j=0;j<4096;j++)rows["history"+j]={phase:"PROMOTED"};
 const phases=["PENDING","PREPARED","READBACK","ADMITTED","CANCELLED_UNSENT","FUTURE_UNKNOWN_PHASE"];
 keys.forEach((k,j)=>rows[k]={phase:phases[j]});
 store.transaction(null,()=>({schema:1,scope,revision:0,rows,receipts:{}}));
 const original=store.load(),full=v6WorkspaceAuthorOutstanding(S,io);
 seen.length=0;
 ok("empty due queue reads no author history",v6WorkspaceAuthorOutstanding(S,io,[]).size===0&&seen.length===0);
 ok("one due key reads only manifest and one shard, preserving pending latch",v6WorkspaceAuthorOutstanding(S,io,[keys[0]]).has(keys[0])&&seen.length===2);
 ok("selected latch matches full journal for all phases including unknown",keys.every(k=>v6WorkspaceAuthorOutstanding(S,io,[k]).has(k)===full.has(k)));
 ok("irrelevant selected-shard rows do not escape requested latch set",v6WorkspaceAuthorOutstanding(S,io,[keys[0]]).size===1);
 const ref=original.manifest.shards.find(r=>JSON.parse(objects.get(r.id)).rows[keys[0]]);
 const saved=objects.get(ref.id);objects.set(ref.id,"tampered");
 ok("corrupt relevant pending shard fails closed",fails(()=>v6WorkspaceAuthorOutstanding(S,io,[keys[0]])));objects.set(ref.id,saved);
 ok("malformed key cannot create an unlatched queue",fails(()=>v6WorkspaceAuthorOutstanding(S,io,["bad"])));
 return a;
}

/* Separate owner release evidence; a scope grant is never enough. This
 * validator does not mint evidence or enable production. Activation receipts
 * are historical; the live stopped-writer/runtime fence must be rechecked
 * against the same release seal on every invocation, including recovery.
 */
// The disabled clock-staging phase uses the identical seven gate proofs,
// but requires the independent zero-writer observation. Never use this
// preparatory check as mutation authority.
function v6WorkspaceAuthorReleaseCurrent(S,io,i){return v6WorkspaceAuthorReleaseReadiness(S,io,i,false);}
function v6WorkspaceAuthorReleaseReadiness(S,io,i,preactivation){
 if(typeof preactivation!=="boolean")return false;
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),g=io.releaseGrant?.(),e=io.releaseEvidence?.();
 if(!i||!g||!e||g.schema!==1||g.mode!=="WORKSPACE_AUTHOR_RELEASE_V1"||g.ownerApproved!==true||g.repository!=="Secileya/Novel"||g.ref!=="main"||g.writerId!==i.writerId||g.binding!==i.binding||g.policyPin!==i.policyPin||g.scopeSeal!==i.scopeSeal||!H(g.sourceSha256)||!H(g.evidenceSha256)||!H(g.seal)||io.releaseGrantCurrent?.(g)!==true)return false;
 const {seal,...body}=g;
 if(seal!==io.digest(C(body))||g.evidenceSha256!==io.digest(C(e)))return false;
 const t=e.activation;
 if(!t||t.phase!=="PRODUCTION_ACTIVATE"||t.authorization?.ownerApproved!==true||t.workspace?.rootId!==g.workspaceRootId||createV6WorkspaceTransition().inspect(t).status!=="ELIGIBLE_FOR_SEPARATE_EXECUTION_AUTHORITY")return false;
 // The receipt validators must inspect actual evidence, not merely trust
 // the flags in this document. A missing receipt or adapter holds.
 const gates=["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK","W6_AI_READING","W7_MAIN_SOURCE_AND_DEPLOYMENT","SYNC_FULL_GOAL_GATE","SYNC_READING_QUALITY_GATE","FAMILY_FULL_MERGE_GATE"];
 if(!e.receipts||C(Object.keys(e.receipts).sort())!==C(gates.slice().sort())||gates.some(k=>!H(e.receipts[k])))return false;
 if(typeof io.verifyReleaseReceipts==="function"){if(io.verifyReleaseReceipts(e.receipts,g)!==true)return false;}else if(gates.some(k=>io.verifyReleaseReceipt?.(k,e.receipts[k],g)!==true))return false;
 const live=preactivation?io.preactivationState?.(g):io.liveReleaseState?.(g);
 return !!live&&live.releaseSeal===g.seal&&live.writerId===i.writerId&&live.sourceSha256===g.sourceSha256&&live.workspaceRootId===g.workspaceRootId&&live.activeWorkspaceWriters===(preactivation?0:1)&&live.legacyStillStopped===true&&live.legacyAllWritersEnumerated===true&&live.legacyInflight===0&&live.legacyPendingUnpreserved===0&&live.legacyAutoResume===false&&live.triggerStateReadbackVerified===true&&live.fresh===true&&io.releaseGrantCurrent(g)===true;
}
function testV6WorkspaceAuthorReleaseCurrent(S){
 const C=S.canonical,a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),G="b".repeat(40);
 const i={writerId:"writer",binding:H,policyPin:H,scopeSeal:H},w={rootId:"new",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:G,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:G,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,migrationReadbackVerified:true,fullAcceptanceVerified:true,activeWriters:0};
 const e={activation:{phase:"PRODUCTION_ACTIVATE",legacy,workspace:w,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_ACTIVATE",rootId:"new"}},receipts:Object.fromEntries(["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK","W6_AI_READING","W7_MAIN_SOURCE_AND_DEPLOYMENT","SYNC_FULL_GOAL_GATE","SYNC_READING_QUALITY_GATE","FAMILY_FULL_MERGE_GATE"].map(k=>[k,H]))};
 let g,denied="",revoked=false,live={writerId:"writer",sourceSha256:H,workspaceRootId:"new",activeWorkspaceWriters:1,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true};
 const grant=()=>{const b={schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:i.writerId,binding:i.binding,policyPin:i.policyPin,scopeSeal:i.scopeSeal,sourceSha256:H,workspaceRootId:"new",evidenceSha256:digest(C(e))};g={...b,seal:digest(C(b))};live.releaseSeal=g.seal;};grant();
 const io={digest,releaseGrant:()=>g,releaseEvidence:()=>e,releaseGrantCurrent:()=>!revoked,verifyReleaseReceipt:k=>k!==denied,liveReleaseState:()=>live},check=()=>v6WorkspaceAuthorReleaseCurrent(S,io,i);
 ok("complete independent release evidence required",check());
 for(const k of Object.keys(e.receipts)){denied=k;ok("unverified "+k+" blocks release",!check());}denied="";
 revoked=true;ok("revoked release blocks despite valid scope",!check());revoked=false;
 live.legacyStillStopped=false;ok("legacy restarted blocks runtime",!check());live.legacyStillStopped=true;
 live.activeWorkspaceWriters=2;ok("second active writer blocks runtime",!check());live.activeWorkspaceWriters=1;
 live.sourceSha256="c".repeat(64);ok("deployed source drift blocks runtime",!check());live.sourceSha256=H;
 e.activation.legacy.inflight=1;grant();ok("sealed but undrained activation cannot authorize",!check());e.activation.legacy.inflight=0;grant();
 let now=1000,checks=0;
 const base=io.verifyReleaseReceipt;io.verifyReleaseReceipt=k=>{checks++;return base(k);};io.now=()=>now;
 const session=createV6WorkspaceOperationReleaseSession(S,io,i,"new");
 ok("session must first independently verify",!session.current(i)&&session.verify(i)&&checks===7);
 ok("bounded reads reuse only exact current authority",Array.from({length:40},()=>session.current(i)).every(Boolean)&&checks===7);
 revoked=true;ok("read session immediately observes grant revocation",!session.current(i));revoked=false;
 now+=60001;ok("read session expires",!session.current(i));
 ok("mutation rechecks every gate",session.verify(i)&&checks===14);
 denied="W6_AI_READING";ok("failed fresh mutation release invalidates session",!session.verify(i)&&!session.current(i));denied="";
 ok("wrong operation cannot inherit release session",!session.verify({...i,writerId:"other"}));
 // The wheel already paid for one full probe. Reuse only its original
 // bounded read fence, not a new receipt, and never skip the send proof.
 now=100000;checks=0;let claim=true,proofAt=now-1000;
 io.selectionReleaseCurrent=(j,x)=>claim&&j.scopeSeal===x.scopeSeal;
 io.claimReleaseStartedAt=(j,x,y)=>claim&&x.evidenceSha256===digest(C(y))?proofAt:null;
 const borrowed=createV6WorkspaceOperationReleaseSession(S,io,i,"new");
 ok("same claim initial read skips duplicate seven-gate provider probe",borrowed.begin(i)&&borrowed.current(i)&&checks===0);
 ok("borrowed read remains bound to original operation",!borrowed.current({...i,writerId:"other"}));
 claim=false;ok("claim revocation immediately invalidates borrowed fence",!borrowed.current(i));claim=true;
 proofAt=now-2000;ok("changed proof timestamp cannot extend borrowed fence",!borrowed.current(i));proofAt=now-1000;
 now=proofAt+60001;ok("age is original probe start, not row selection time",!borrowed.current(i)&&checks===0);
 ok("expired claim reuse falls back to real complete probe",borrowed.begin(i)&&checks===7);
 proofAt=now-1000;checks=0;ok("fresh claim can start another bounded read",borrowed.begin(i)&&checks===0);
 denied="W5_MIGRATION_READBACK";ok("actual mutation verifier still rechecks gate and invalidates borrowed fence",!borrowed.verify(i)&&!borrowed.current(i)&&checks===2);denied="";
 delete io.selectionReleaseCurrent;delete io.claimReleaseStartedAt;checks=0;
 ok("standalone operation never borrows release",borrowed.begin(i)&&checks===7);
 e.receipts.W4_ISOLATED_CLOUD="c".repeat(64);ok("changed receipt invalidates seal and cached read",!check()&&!borrowed.current(i));
 return a;
}

/* Private conflict/unsupported reverse-update preservation. It requires
 * private read authority, not publication authority. A native export is a
 * representation, not proof of the original native document/attachments.
 * No provider mutation, baseline change or conflict winner selection.
 */
function runV6WorkspacePrivateHoldPreservation(S,io,limit=1){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),H=x=>/^[a-f0-9]{64}$/.test(x||""),Q="v6_workspace_decision_queue",P="v6_workspace_dispatch_preview",W="v6_workspace_private_holds",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,publicationAuthorized:false,productionWritesAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("WORKSPACE_PRIVATE_HOLD_LIMIT");
 if(!io.privateVersions?.binding||!io.privateVersions?.io)return out("WORKSPACE_PRIVATE_HOLD_BACKING_REQUIRED");
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c),v=io.privateVersions.binding;
  if(!current()||v.rootId!==c.workspaceRoot.myDriveId||[c.workspaceRoot.myDriveId,c.workspaceRoot.workspaceId,c.workspaceRoot.writeRootId].includes(v.folderId)||!io.privateVersions.io.checkBinding(v))return out("WORKSPACE_PRIVATE_HOLD_SCOPE_REQUIRED");
  const authors=S.build(io,"v6_workspace_author_writer"),ah=authors.loadHeader(),authorPtr=ah?.ptr||null,hints=ah?authors.rowHints(ah):null;
  // Unknown PENDING may require preservation even if the queue row is
  // not actionable. Discover those keys from the exact pending shards.
  const pendingSnapshot=ah?(hints?authors.loadBucketsFromHeader(ah,hints.flatMap((h,j)=>h.pending?[j]:[])):authors.loadFromHeader(ah)):null;
  const pendingKeys=Object.entries(pendingSnapshot?.state.rows||{}).filter(([k,r])=>r.phase==="PENDING").map(([k])=>k),pendingSet=new Set(pendingKeys);
  const q=v6WorkspaceQueueStatusSnapshot(S,io,["ACTION_CANDIDATE","CONFLICT_REVIEW"],pendingKeys),planStore=S.build(io,P),p=planStore.loadHeader();
  if(!q||!p||q.state.binding!==c.binding||q.state.policyPin!==c.policyPin||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.catalogRoot!==c.gitRoot||p.state.binding!==c.binding||p.state.policyPin!==c.policyPin)return out("WORKSPACE_PRIVATE_HOLD_REFRESH_REQUIRED");
  const guard=()=>current()&&eq(io.head(Q),q.ptr)&&eq(io.head(P),p.ptr)&&eq(io.head("v6_workspace_author_writer"),authorPtr)&&io.privateVersions.io.checkBinding(v);
  const store=S.build({...io,lock:fn=>fn(),setHead:(k,z)=>{if(!guard())throw Error("WORKSPACE_PRIVATE_HOLD_PIN_CHANGED");io.setHead(k,z);}},W);
  let st=store.loadHeader();
  // Bind the archive to the same root and private folder. Never silently
  // reset the history if root/owner/folder changes.
  const backingPin=io.digest(C([v.writerId,v.rootId,v.folderId]));
  if(st&&(st.state.binding!==c.binding||st.state.backingPin!==backingPin))return out("WORKSPACE_PRIVATE_HOLD_ARCHIVE_REVIEW");
  const rows=Object.values(q.state.rows).filter(r=>pendingSet.has(r.key)||["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status));
  const keys=rows.map(r=>r.key),receiptKeys=pendingKeys.flatMap(k=>{const i=pendingSnapshot.state.rows[k]?.intent;return H(i?.key)?[io.digest(C(["AUTHOR_TRANSACTION_PHASE",i.key,"PENDING"]))]:[];});
  const author=ah&&keys.length?(hints?authors.loadBucketsFromHeader(ah,[],[...keys,...receiptKeys]):pendingSnapshot):null,outstanding=v6WorkspaceAuthorOutstandingRows(author?.state.rows);
  if(!eq(io.head("v6_workspace_author_writer"),authorPtr)||author&&!eq(author.ptr,authorPtr))return out("WORKSPACE_PRIVATE_HOLD_PIN_CHANGED");
  let preserved=0,held=0,scanned=0;
  for(const r of rows.sort((a,b)=>a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key))){
   if(scanned>=limit)break;
   if(r.scopeReviewRequired||r.identityReviewRequired||r.candidate?.missingFolders?.length||!eq(c.rows[r.key],r.candidate)||r.fingerprint!==io.digest(C([c.policyPin,r.candidate])))continue;
   const pending=author?.state.rows[r.key],i=pending?.intent;
   const unknown=pending?.phase==="PENDING"&&author.state.binding===c.binding&&author.state.policyPin===c.policyPin&&i?.rowKey===r.key&&i.path===r.path&&i.profile===r.candidate.profile&&i.binding===c.binding&&i.policyPin===c.policyPin&&i.repository==="Secileya/Novel"&&i.ref==="main"&&H(i.key)&&(()=>{const {key,...body}=i;return key===io.digest(C(body))&&eq(author.state.receipts[io.digest(C(["AUTHOR_TRANSACTION_PHASE",key,"PENDING"]))],pending);})();
   if(outstanding.has(r.key)&&!unknown||!unknown&&!["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status))continue;
   const route=unknown?{route:"AUTHOR_PENDING_UNKNOWN_KEEP_BOTH"}:v6WorkspaceDispatchRoute(S,io,c,r,null);
   // Only potential private holds need the corresponding immutable plan
   // row. Unknown PENDING uses the verified transaction receipt instead.
   let z=null;
   if(!unknown){
    if(!["PRIVATE_CONFLICT_KEEP_BOTH","RAW_REVERSE_HOLD","LOGICAL_ORIGINAL_CONFLICT_KEEP_BOTH","LEGACY_ORIGINAL_CONFLICT_KEEP_BOTH"].includes(route.route))continue;
    const hit=planStore.loadKeys([r.key]);if(!hit||!eq(hit.ptr,p.ptr))throw Error("WORKSPACE_PRIVATE_HOLD_PLAN_CHANGED");
    z=hit.state.rows[r.key];
   }
   let o=r.lastObservation,obs,n;
   if(unknown){
    // The ordinary queue is latched and its old observation may be stale.
    // Read the current pinned catalog directly, never infer a write result.
    try{obs=io.observe(c,r.candidate);n=v6WorkspaceQueueObservation(S,io,c,{...r,lastObservation:null},obs);}catch(e){if(e?.v5Deferred)return out("WORKSPACE_PRIVATE_HOLD_DEFERRED",{preserved,held});held++;continue;}
    o=n.lastObservation;if(!o||!guard()){held++;continue;}
   }
   if(!unknown&&(!["PRIVATE_CONFLICT_KEEP_BOTH","RAW_REVERSE_HOLD","LOGICAL_ORIGINAL_CONFLICT_KEEP_BOTH","LEGACY_ORIGINAL_CONFLICT_KEEP_BOTH"].includes(route.route)||!z||z.route!==route.route||z.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||z.dispatchAllowed!==false||z.productionWritesAuthorized!==false||z.publicationAuthorized!==false||!o||!z.observation||!eq(c.rows[r.key],r.candidate)||r.fingerprint!==io.digest(C([c.policyPin,r.candidate]))||z.fingerprint!==r.fingerprint||z.queueObservationDigest!==o.digest||!eq(z.observation.drive,o.drive)||!eq(z.observation.git,o.git)||z.observation.action!==o.action||o.git.commit!==c.gitCommit||!eq(z.baseline,r.baseline||null)||o.drive.state!=="PRESENT"||o.git.state!=="PRESENT"))continue;
   if(unknown&&o.drive.state==="ABSENT"&&o.git.state==="ABSENT"){held++;continue;}
   // Independent of grant changes and unrelated HEAD advances; version and
   // blob are still recorded, and content bytes are always rechecked.
   const {commit,...gitLeaf}=o.git,body={schema:1,binding:c.binding,policyPin:c.policyPin,path:r.path,profile:r.candidate.profile,route:route.route,rowKey:r.key,drive:o.drive,git:gitLeaf,baseline:r.baseline||null,...(r.candidate.legacyReservation?{legacyReservation:r.candidate.legacyReservation}:{}),...(unknown?{pendingOperationKey:i.key,pendingPreflightSha256:pending.preflight?.sha256,pendingPreservationSha256:pending.preservation?.receiptSha256}: {})},key=io.digest(C(body));
   if(!H(key))throw Error("WORKSPACE_PRIVATE_HOLD_KEY");
   const hit=st?store.loadKeys([key]):null;
   if(st&&(!hit||!eq(hit.ptr,st.ptr)))throw Error("WORKSPACE_PRIVATE_HOLD_ARCHIVE_CHANGED");
   const old=hit?.state.rows[key];
   if(old?.status==="PRIVATE_REPRESENTATIONS_PRESERVED")continue;
   scanned++;
   if(!guard())return out("WORKSPACE_PRIVATE_HOLD_PIN_CHANGED",{preserved,held});
   try{if(!unknown){obs=io.observe(c,r.candidate);n=v6WorkspaceQueueObservation(S,io,c,{...r,lastObservation:null},obs);}}catch(e){
    if(e?.v5Deferred)return out("WORKSPACE_PRIVATE_HOLD_DEFERRED",{preserved,held});
    if(!unknown&&v6WorkspaceRequeueStaleAction(S,io,q,r,guard,io.now()))return out("WORKSPACE_PRIVATE_HOLD_REOBSERVE_REQUIRED",{preserved,held,requeued:true});
    held++;continue;
   }
   if((!unknown&&n.status!==r.status)||!n.lastObservation||!eq(n.lastObservation.drive,o.drive)||!eq(n.lastObservation.git,o.git)||n.lastObservation.action!==o.action||!guard()){
    if(!unknown&&v6WorkspaceRequeueStaleAction(S,io,q,r,guard,io.now()))return out("WORKSPACE_PRIVATE_HOLD_REOBSERVE_REQUIRED",{preserved,held,requeued:true});
    held++;continue;
   }
   if(!st){store.transaction(null,()=>({schema:1,scope:W,binding:c.binding,backingPin,revision:0,rows:{},receipts:{}}));st=store.loadHeader();}
   function get(k){return store.loadKeys([k]).state.receipts[k]||null;}
   function put(k,prior,next){
    const side=next?.side==="DRIVE"?o.drive:next?.side==="GIT"?o.git:null;
    if(!side||k!==io.digest(C(["WORKSPACE_PREWRITE_VERSION",key,next.side,r.path,r.candidate.profile,side.contentSha256]))||next.operationKey!==key||next.sha256!==side.contentSha256||!eq(get(k),prior))throw Error("WORKSPACE_PRIVATE_HOLD_VERSION_CAS");
    const rev=store.loadHeader().state.revision;
    store.transactionKeys(rev,[k],s=>{if(!eq(s.receipts[k]||null,prior))throw Error("WORKSPACE_PRIVATE_HOLD_VERSION_CAS");s.receipts[k]=next;s.revision++;return s;});
    if(!eq(get(k),next))throw Error("WORKSPACE_PRIVATE_HOLD_VERSION_READBACK");
   }
   const versions=createV6WorkspacePrivateVersions(S,io.privateVersions.io,v,{get,put}),proof=versions.preserve(key,obs.d,obs.g);
   if(!proof?.verified||proof.key!==key||proof.refs?.length!==[o.drive,o.git].filter(x=>x.state==="PRESENT").length||proof.driveSha256!==(o.drive.contentSha256||null)||proof.gitSha256!==(o.git.contentSha256||null)||!guard()){held++;continue;}
   const native=r.candidate.profile!=="RAW_BYTES",receipt={...body,key,status:"PRIVATE_REPRESENTATIONS_PRESERVED",refs:proof.refs,gitCommitAtPreservation:commit,nativeOriginalVerified:false,nativeOriginalEvidenceRequired:native,readingReviewRequired:true,reason:unknown?"PENDING_OPERATION_RESULT_UNKNOWN":route.route==="RAW_REVERSE_HOLD"?"RAW_MEDIA_CAS_UNVERIFIED":route.route==="LOGICAL_ORIGINAL_CONFLICT_KEEP_BOTH"?"IN_PLACE_ORIGINAL_CONCURRENT_EDITS":route.route==="LEGACY_ORIGINAL_CONFLICT_KEEP_BOTH"?"RESERVED_ORIGINAL_CONCURRENT_EDITS":"CONCURRENT_OR_UNRELATED_CONTENT",publicationAuthorized:false,productionWritesAuthorized:false};
   receipt.seal=io.digest(C(receipt));
   store.transactionKeys(store.loadHeader().state.revision,[key],s=>{if(s.rows[key])throw Error("WORKSPACE_PRIVATE_HOLD_DUPLICATE");s.rows[key]=receipt;s.revision++;return s;});
   st=store.loadHeader();const saved=store.loadKeys([key]);if(!eq(saved.ptr,st.ptr)||!eq(saved.state.rows[key],receipt))throw Error("WORKSPACE_PRIVATE_HOLD_READBACK");preserved++;
  }
  return out(preserved?"WORKSPACE_PRIVATE_HOLD_PRESERVED":"WORKSPACE_PRIVATE_HOLD_IDLE",{preserved,held,scanned});
 });
}
