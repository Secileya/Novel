/* Author queue dispatch preparation, private and disabled. This module has
 * no mutation transport. It does not reinterpret a synthetic validation
 * grant as publication authority. Future runtime must additionally prove
 * the transition/legacy drain gates and use a main-bound writer, not a
 * validation branch. A receipt is a plan, never a prepared provider write.
 */
function v6WorkspaceDispatchScopeGrant(S,io,c,g){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),safe=p=>typeof p==="string"&&p.startsWith("小說/")&&p.split("/").length>=2&&p.split("/").length<=64&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\x00-\x1f\x7f]/.test(x));
 if(!g||g.schema!==1||g.mode!=="WORKSPACE_SOURCE_WRITE_SCOPE_V1"||g.ownerApproved!==true||g.repository!=="Secileya/Novel"||g.ref!=="main"||g.binding!==c.binding||g.policyPin!==c.policyPin||!g.workspaceRoot||!c.workspaceRoot||C(g.workspaceRoot)!==C(c.workspaceRoot)||typeof g.writerId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(g.writerId)||!Array.isArray(g.prefixes)||!g.prefixes.length||g.prefixes.length>128||g.prefixes.some(p=>!safe(p))||new Set(g.prefixes.map(p=>p.normalize("NFC").toLowerCase())).size!==g.prefixes.length||![g.allowPublic,g.allowDriveCreate,g.allowDriveNativeUpdate].every(x=>typeof x==="boolean"))return false;
 const {seal,...body}=g;return H(seal)&&seal===io.digest(C(body))&&io.scopeCurrent?.(g)===true;
}
function v6WorkspaceDispatchRoute(S,io,c,row,grant){
 const p=row.path,action=row.lastObservation?.action,profile=row.candidate?.profile,parts=p.split("/"),out=(route,requires,scopeMatched=false)=>({route,requires,scopeMatched,dispatchAllowed:false});
 const reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","Drive回補與圖像核驗"]);
 if(parts.length<3||parts[0]!=="小說"||parts.some(x=>!x||x==="."||x===".."||reserved.has(x)||/[\\\x00-\x1f\x7f]/.test(x))||!["RAW_BYTES","DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(profile))return out("ROUTE_OR_PROFILE_REVIEW",[]);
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
function runV6WorkspaceDispatchPreview(S,io,limit=1){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),hash=x=>io.digest(C(x)),H=x=>/^[a-f0-9]{64}$/.test(x||""),Q="v6_workspace_decision_queue",W="v6_workspace_dispatch_preview",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("WORKSPACE_DISPATCH_PREVIEW_LIMIT");
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c);
  if(!current())return out("WORKSPACE_DISPATCH_PREVIEW_PRIVATE_GRANT_REQUIRED");
  const q=S.build(io,Q).load(),s=q?.state;
  if(!s||s.binding!==c.binding||s.policyPin!==c.policyPin||s.catalogRevision!==c.revision||s.catalogCommit!==c.gitCommit||s.catalogRoot!==c.gitRoot)return out("WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED");
  const guard=()=>current()&&eq(io.head(Q),q.ptr),store=S.build({...io,lock:fn=>fn(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED");io.setHead(k,v);}},W),loaded=store.load(),prior=loaded?.state;
  const header={schema:1,scope:W,binding:c.binding,policyPin:c.policyPin};
  if(prior&&(prior.binding!==c.binding||prior.policyPin!==c.policyPin)){
   store.transaction(prior.revision,()=>({...header,revision:prior.revision+1,rows:{},receipts:{}}));return out("WORKSPACE_DISPATCH_PREVIEW_SCOPE_REBASED");
  }
  const grant=io.scopeGrant?.()||null,grantPin=v6WorkspaceDispatchScopeGrant(S,io,c,grant)?grant.seal:null,now=io.now(),rows=prior?.rows||{},candidate=r=>["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(r.status)&&!r.scopeReviewRequired&&!r.identityReviewRequired&&!r.candidate?.missingFolders?.length&&H(r.lastObservation?.digest),pin=r=>hash([c.binding,c.policyPin,r.fingerprint,r.lastObservation.digest,r.baseline||null,grantPin]);
  const jobs=Object.values(s.rows).filter(r=>candidate(r)&&(rows[r.key]?.planPin!==pin(r)||rows[r.key]?.retryAt>0&&rows[r.key].retryAt<=now)).sort((a,b)=>a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key)).slice(0,limit);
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
    if(!z||!eq(z.drive,old.drive)||!eq(z.git,old.git)||z.action!==old.action||n.status!==r.status){route={route:"OBSERVATION_CHANGED_REVIEW",requires:["QUEUE_REOBSERVATION"],scopeMatched:false,dispatchAllowed:false};stale++;}
    else {observation={drive:z.drive,git:z.git,digest:z.digest,action:z.action,catalogRevision:c.revision};route=v6WorkspaceDispatchRoute(S,io,c,r,grant);}
   }catch(e){if(e?.v5Deferred)return out("WORKSPACE_DISPATCH_PREVIEW_DEFERRED",{processed,stale,plans});const x=io.classify(e);if(!x||!/^[A-Z0-9_]{1,100}$/.test(x.code||""))throw Error("WORKSPACE_DISPATCH_PREVIEW_ERROR_CLASS");attempts=(rows[r.key]?.planPin===pin(r)?rows[r.key].attempts||0:0)+1;retryAt=x.retry===true&&attempts<4?now+Math.min(3600000,60000*2**attempts):0;route={route:retryAt?"PROVIDER_RETRY":"PROVIDER_REVIEW",requires:[x.code],scopeMatched:false,dispatchAllowed:false};}
   if(!guard()||grantPin&&(!v6WorkspaceDispatchScopeGrant(S,io,c,grant)||grant.seal!==grantPin))return out("WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED",{processed,stale,plans});
   const receipt={...route,kind:"PRIVATE_DISPATCH_PLAN_ONLY",path:r.path,profile:r.candidate.profile,planPin:pin(r),fingerprint:r.fingerprint,queueObservationDigest:r.lastObservation.digest,baseline:r.baseline||null,observation,grantPin,checkedAt:now,retryAt,attempts,publicationAuthorized:false,productionWritesAuthorized:false};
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
 function fixture(path="小說/P/a.md",profile="DOC_MARKDOWN_V1",action="D2G"){
  const f={now:1,seq:0,reads:0,active:true,approved:true,grantActive:true,change:false,race:false,heads:new Map(),objects:new Map(),grant:null},root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},d={id:"doc",version:"2",parentId:"p",name:"a"},g={blob:sha("c"),mode:"100644",bytes:1},r={kind:"COMPARE_PINNED_BYTES",path,profile,mime:profile==="RAW_BYTES"?"image/png":"text/markdown",drive:d,git:g,existingParentId:"p"};
  f.c={binding:digest("binding"),policyPin:digest("policy"),workspaceRoot:root,gitCommit:sha("a"),gitRoot:sha("b"),inventoryRevision:1,revision:1,rows:{[key(path)]:r}};
  f.io={digest,digestBytes:db,now:()=>f.now,catalog:()=>f.c,current:()=>f.active,readApproved:()=>f.approved,scopeGrant:()=>f.grant,scopeCurrent:()=>f.grantActive,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),classify:()=>({code:"PROVIDER_REVIEW",retry:false}),observe:(c,r)=>{f.reads++;if(f.race)f.active=false;const dv=f.change?9:action==="G2D"?1:2,gv=action==="D2G"?1:3;return {d:{...d,path,profile,state:"PRESENT",verified:true,bytes:[dv],contentSha256:db([dv])},g:{path,profile,state:"PRESENT",verified:true,commit:c.gitCommit,blob:g.blob,mode:g.mode,bytes:[gv],contentSha256:db([gv])}};}};
  runV6WorkspaceQueue(S,f.io);f.q=S.build(f.io,"v6_workspace_decision_queue");let s=f.q.load().state;f.q.transaction(s.revision,x=>({...x,revision:x.revision+1,rows:{...x.rows,[key(path)]:{...x.rows[key(path)],baseline:{verified:true,driveId:"doc",driveVersion:"1",path,profile,contentSha256:db([1]),gitBlob:sha("d")}}}}));runV6WorkspaceQueue(S,f.io);f.step=()=>runV6WorkspaceDispatchPreview(S,f.io);f.row=()=>S.build(f.io,"v6_workspace_dispatch_preview").load()?.state.rows[key(path)];f.scope=(patch={})=>{const body={schema:1,mode:"WORKSPACE_SOURCE_WRITE_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",binding:f.c.binding,policyPin:f.c.policyPin,workspaceRoot:root,writerId:"writer",prefixes:["小說/P"],allowPublic:true,allowDriveCreate:true,allowDriveNativeUpdate:true,...patch};f.grant={...body,seal:digest(C(body))};};return f;
 }
 let f=fixture();const q0=f.q.load().ptr;ok("real private queue produces main publication candidate, no grant",f.step().plans.MAIN_GIT_WRITE_CANDIDATE===1&&!f.row().scopeMatched&&!f.row().dispatchAllowed&&f.row().requires.includes("NATIVE_ORIGINAL_WITNESS")&&C(q0)===C(f.q.load().ptr));
 const reads=f.reads;ok("unchanged candidate not repeatedly read",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE"&&f.reads===reads);
 f.scope();ok("separate main-only scope changes plan, never activates",f.step().processed===1&&f.row().scopeMatched&&!f.row().productionWritesAuthorized&&!f.row().publicationAuthorized);
 f.scope({ref:"validation/novel-v6-workspace-test"});ok("validation ref cannot authorize author publication",f.step().processed===1&&!f.row().scopeMatched);
 f=fixture("小說/P2/a.md");f.scope();f.step();ok("path prefix uses component boundary",!f.row().scopeMatched);
 f=fixture("小說/P/a.png","RAW_BYTES","G2D");f.scope();ok("raw update is explicitly held despite matching grant",f.step().plans.RAW_REVERSE_HOLD===1&&f.row().requires.includes("RAW_MEDIA_CAS_UNVERIFIED"));
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","G2D");f.scope();ok("native update requires revision and structural proof",f.step().plans.NATIVE_UPDATE_CANDIDATE===1&&f.row().requires.includes("DOC_REQUIRED_REVISION_CAS")&&f.row().scopeMatched);
 f=fixture("小說/P/a.md","DOC_MARKDOWN_V1","BOTH");ok("conflict remains private and does not select a winner",f.step().plans.PRIVATE_CONFLICT_KEEP_BOTH===1&&!f.row().scopeMatched);
 f=fixture("小說/家庭總檔/a.md");f.scope({prefixes:["小說/家庭總檔"]});ok("family source cannot bypass merge and reading gates",f.step().plans.FAMILY_FULL_MERGE_AND_READING_GATE_REQUIRED===1&&!f.row().dispatchAllowed);
 f=fixture();f.change=true;ok("changed exact bytes invalidate queued action",f.step().stale===1&&f.row().route==="OBSERVATION_CHANGED_REVIEW"&&!f.row().observation);
 f=fixture();f.race=true;ok("revocation during re-read does not persist plan",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_PIN_CHANGED"&&!f.row());
 f=fixture();f.io.observe=()=>{throw Error("temporary");};f.io.classify=()=>({code:"TEMP_PROVIDER",retry:true});ok("provider failure records bounded private retry",f.step().plans.PROVIDER_RETRY===1&&f.row().retryAt>f.now);ok("provider retry does not repeat before due",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_IDLE");
 f=fixture();f.approved=false;ok("private read grant independent",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_PRIVATE_GRANT_REQUIRED");
 f=fixture();f.c.revision++;ok("stale queue catalog blocked",f.step().status==="WORKSPACE_DISPATCH_PREVIEW_QUEUE_REFRESH_REQUIRED");
 return a;
}
