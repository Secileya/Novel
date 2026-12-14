/* Root changes are explicit owner actions in the disabled/private runtime.
 * Immutable checkpoint predecessors preserve the old catalog and queue.
 * Never transfer a common baseline, write grant, or publication permission.
 */
function v6WorkspaceRootReplacementReceipt(S,io,prior,plan,now){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),valid=x=>x&&H(x.binding)&&x.workspaceRoot&&x.binding===io.digest(C(["WORKSPACE_PAIR_SCOPE_V1",x.workspaceRoot.myDriveId,x.workspaceRoot.workspaceId,x.workspaceRoot.writeRootId]));
 if(!valid(prior?.state)||!valid(plan)||prior.state.binding===plan.binding||prior.state.workspaceRoot.myDriveId!==plan.workspaceRoot.myDriveId||!Number.isSafeInteger(now)||now<0||!prior.ptr)throw Error("WORKSPACE_ROOT_REPLACEMENT_IDENTITY");
 const r={schema:1,mode:"PRIVATE_ROOT_REBUILD_ONLY",previousBinding:prior.state.binding,previousRoot:prior.state.workspaceRoot,previousPairPointer:prior.ptr,binding:plan.binding,workspaceRoot:plan.workspaceRoot,approvedAt:now,publicationAuthorized:false,productionWritesAuthorized:false};
 return {...r,seal:io.digest(C(r))};
}
function v6WorkspaceRootReplacementValid(S,io,catalog,previousBinding){
 const C=S.canonical,r=catalog?.rootReplacement;
 if(!r||r.schema!==1||r.mode!=="PRIVATE_ROOT_REBUILD_ONLY"||r.previousBinding!==previousBinding||r.binding!==catalog.binding||C(r.workspaceRoot)!==C(catalog.workspaceRoot)||r.previousRoot?.myDriveId!==catalog.workspaceRoot?.myDriveId||r.publicationAuthorized!==false||r.productionWritesAuthorized!==false||!r.previousPairPointer)return false;
 const {seal,...body}=r;
 return seal===io.digest(C(body))&&r.previousBinding===io.digest(C(["WORKSPACE_PAIR_SCOPE_V1",r.previousRoot.myDriveId,r.previousRoot.workspaceId,r.previousRoot.writeRootId]))&&r.binding===io.digest(C(["WORKSPACE_PAIR_SCOPE_V1",r.workspaceRoot.myDriveId,r.workspaceRoot.workspaceId,r.workspaceRoot.writeRootId]));
}
function rebuildV6WorkspaceQueueRoot(S,io){
 const C=S.canonical,scope="v6_workspace_decision_queue",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,...extra});
 return io.lock(()=>{
  const catalog=io.catalog(),current=()=>!!catalog&&io.current(catalog)&&io.readApproved(catalog);
  if(!current())return out("WORKSPACE_QUEUE_ROOT_PRIVATE_GRANT_REQUIRED");
  const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("WORKSPACE_QUEUE_ROOT_PIN_CHANGED");io.setHead(k,v);}},scope),loaded=store.load(),old=loaded?.state;
  if(!old)return out("WORKSPACE_QUEUE_ROOT_INITIAL_RECONCILE_REQUIRED");
  if(old.binding===catalog.binding)return out("WORKSPACE_QUEUE_ROOT_ALREADY_CURRENT");
  if(!v6WorkspaceRootReplacementValid(S,io,catalog,old.binding))return out("WORKSPACE_QUEUE_ROOT_APPROVAL_REQUIRED");
  const now=io.now(),rows=v6WorkspaceQueueReconcile(S,io,catalog,null,now).rows,ids=new Set();
  // A historical Drive identity remains a review latch even when it has
  // disappeared in the new catalog or reappears under a different path.
  const history=r=>[...new Set([r?.baseline?.driveId,r?.candidate?.drive?.id,...(r?.historicalDriveIds||[])].filter(Boolean))].sort();
  for(const r of Object.values(old.rows))for(const id of history(r))ids.add(id);
  let held=0,tombstones=0;
  for(const [k,r] of Object.entries(rows)){
   const p=old.rows[k],identity=p&&(p.identityReviewRequired||p.baseline||p.candidate?.drive)||ids.has(r.candidate?.drive?.id);
   if(identity){rows[k]={...r,identityReviewRequired:true,status:"IDENTITY_REVIEW",reason:"ROOT_REPLACEMENT_IDENTITY_REVIEW",historicalDriveIds:[...new Set([...history(p),...(ids.has(r.candidate?.drive?.id)?[r.candidate.drive.id]:[])])].sort(),identityPriorProfile:p?.baseline?.profile||p?.candidate?.profile||p?.identityPriorProfile||null,nextAt:0};held++;}
  }
  for(const [k,r] of Object.entries(old.rows))if(!rows[k]&&(r.baseline||r.candidate?.drive||r.identityReviewRequired)){
   rows[k]={...r,status:"WITHDRAWN_KEEP_HISTORY",identityReviewRequired:true,scopeReviewRequired:false,baseline:null,lastObservation:null,reason:"ROOT_REPLACEMENT_HISTORY_ONLY",historicalDriveIds:history(r),nextAt:0};tombstones++;
  }
  const receipt={schema:1,mode:"PRIVATE_ROOT_REBUILD_ONLY",previousBinding:old.binding,previousQueuePointer:loaded.ptr,pairSeal:catalog.rootReplacement.seal,rebuiltAt:now,identityHeld:held,tombstones,productionWritesAuthorized:false};
  if(!current())return out("WORKSPACE_QUEUE_ROOT_PIN_CHANGED");
  store.transaction(old.revision,s=>{if(C(s)!==C(old))throw Error("WORKSPACE_QUEUE_ROOT_STATE_CHANGED");return {schema:1,scope,binding:catalog.binding,policyPin:catalog.policyPin,catalogRevision:catalog.revision,catalogCommit:catalog.gitCommit,catalogRoot:catalog.gitRoot,revision:s.revision+1,rows,receipts:{},rootReplacement:receipt};});
  return out("WORKSPACE_QUEUE_ROOT_REBUILT_PRIVATE_ONLY",{identityHeld:held,tombstones,activeRows:Object.keys(rows).length-tombstones});
 });
}

/* Metadata-only DAG and backlog. Never allocate a Drive ID or infer absence
 * from an unfinished inventory. Existing physical parents are still subject
 * to live ancestry/ACL/absence proof before a future writer may act.
 */
function v6WorkspaceFolderSchedule(S,io,catalog,queue,now){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),norm=x=>x.normalize("NFC").toLowerCase(),path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.split("/").length<=64&&x.split("/").every(s=>s&&s!=="."&&s!==".."&&!/[\\\x00-\x1f\x7f]/.test(s)),parent=x=>x.slice(0,x.lastIndexOf("/")),hash=x=>io.digest(C(x));
 if(!catalog||!queue||queue.binding!==catalog.binding||queue.policyPin!==catalog.policyPin||queue.catalogRevision!==catalog.revision||queue.catalogCommit!==catalog.gitCommit||queue.catalogRoot!==catalog.gitRoot||!Number.isSafeInteger(now)||now<0||!id(catalog.workspaceRoot?.writeRootId))throw Error("WORKSPACE_FOLDER_SCHEDULE_PIN");
 const rows=Object.create(null),nodes=new Map(),normalized=new Map(),backlog={};
 for(const r of Object.values(queue.rows)){
  backlog[r.status]=(backlog[r.status]||0)+1;
  if(r.status==="RETRY")backlog[r.nextAt<=now?"RETRY_DUE":"RETRY_WAITING"]=(backlog[r.nextAt<=now?"RETRY_DUE":"RETRY_WAITING"]||0)+1;
 }
 for(const [k,r] of Object.entries(catalog.rows)){
  if(r.kind!=="FOLDER_CREATE_CANDIDATE")continue;
  if(!H(k)||k!==hash(["PATH",r.path,null,null])||!path(r.path)||parent(r.path)!==r.parentPath)throw Error("WORKSPACE_FOLDER_SCHEDULE_PATH");
  const q=queue.rows[k];if(!q||C(q.candidate)!==C(r)||q.fingerprint!==hash([catalog.policyPin,r]))throw Error("WORKSPACE_FOLDER_SCHEDULE_ROW");
  const n=norm(r.path);if(!normalized.has(n))normalized.set(n,[]);normalized.get(n).push(k);
  nodes.set(r.path,{key:k,path:r.path,parentPath:r.parentPath,existingParentId:r.existingParentId||null,status:q.status,latched:q.scopeReviewRequired===true||q.identityReviewRequired===true});
 }
 const files=Object.values(catalog.rows).filter(r=>r.kind==="GIT_NEW_CANDIDATE"&&r.missingFolders?.length);
 const dependents=new Map(),actionable=new Map();
 for(const r of files){
  if(!path(r.path)||!Array.isArray(r.missingFolders)||r.missingFolders.some((p,i)=>!nodes.has(p)||!r.path.startsWith(p+"/")||i&&parent(p)!==r.missingFolders[i-1])||parent(r.path)!==r.missingFolders.at(-1))throw Error("WORKSPACE_FOLDER_SCHEDULE_DEPENDENCY");
  const qr=queue.rows[hash(["PATH",r.path,null,null])];if(!qr||C(qr.candidate)!==C(r))throw Error("WORKSPACE_FOLDER_SCHEDULE_FILE");
  for(const p of r.missingFolders){dependents.set(p,(dependents.get(p)||0)+1);if(qr.status==="WAIT_PARENT"&&!qr.identityReviewRequired&&!qr.scopeReviewRequired)actionable.set(p,(actionable.get(p)||0)+1);}
 }
 const ordered=[...nodes.values()].sort((a,b)=>a.path.split("/").length-b.path.split("/").length||a.path.localeCompare(b.path)),summary={READY_PARENT_RECHECK:0,WAIT_PARENT:0,REVIEW:0};
 for(const n of ordered){
  const ancestor=nodes.get(n.parentPath),p=ancestor?rows[ancestor.key]:null,collision=normalized.get(norm(n.path)).length!==1;
  let status="READY_PARENT_RECHECK",reason=null;
  if(n.latched||n.status!=="FOLDER_CANDIDATE"||collision||!actionable.get(n.path)){status="REVIEW";reason="FOLDER_SCOPE_IDENTITY_OR_COLLISION";}
  else if(ancestor){if(n.existingParentId||p.status==="REVIEW"){status="REVIEW";reason="PARENT_REVIEW";}else{status="WAIT_PARENT";reason="PARENT_NOT_CREATED";}}
  else if(!id(n.existingParentId)||n.parentPath==="小說"&&n.existingParentId!==catalog.workspaceRoot.writeRootId){status="REVIEW";reason="PARENT_ID_UNPROVEN";}
  rows[n.key]={path:n.path,parentPath:n.parentPath,parentId:n.existingParentId,parentKey:ancestor?.key||null,status,reason,dependentFiles:dependents.get(n.path)||0,actionableFiles:actionable.get(n.path)||0};summary[status]++;
 }
 return {rows,summary,backlog,blockedFiles:files.length,productionWritesAuthorized:false,sourceWrites:0};
}
// Private project-level index/reading review signals. No generated index or
// publication is claimed. A project digest excludes unrelated Git-head churn.
function v6WorkspaceProjectReviewSignals(S,io,queue){
 const C=S.canonical,groups=new Map(),rows=Object.create(null);
 for(const [k,r] of Object.entries(queue.rows)){
  if(r.candidate?.kind==="FOLDER_CREATE_CANDIDATE")continue;
  const parts=r.path?.split("/");if(!parts||parts.length<3||parts[0]!=="小說")throw Error("WORKSPACE_PROJECT_SIGNAL_PATH");
  const project=parts.slice(0,2).join("/"),a=groups.get(project)||[];
  a.push({key:k,path:r.path,status:r.status,fingerprint:r.fingerprint,baseline:r.baseline||null,action:r.lastObservation?.action||null});groups.set(project,a);
 }
 for(const [project,a] of groups){
  a.sort((x,y)=>x.key.localeCompare(y.key));const counts={};for(const x of a)counts[x.status]=(counts[x.status]||0)+1;
  const key=io.digest(C(["PROJECT_READING_REVIEW",project])),pin=io.digest(C(a));
  if(!/^[a-f0-9]{64}$/.test(key)||!/^[a-f0-9]{64}$/.test(pin)||rows[key])throw Error("WORKSPACE_PROJECT_SIGNAL_HASH");
  rows[key]={kind:"PROJECT_READING_REVIEW",path:project,pin,counts,sourceRows:a.length,status:"INDEX_AND_READING_REVIEW_ONLY",indexUpdated:false,readingVerified:false};
 }
 return rows;
}
function previewV6WorkspaceFolders(S,io){
 const C=S.canonical,scope="v6_workspace_folder_preview",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,...extra});
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c);
  if(!current())return out("WORKSPACE_FOLDER_PREVIEW_PRIVATE_GRANT_REQUIRED");
  const q=S.build(io,"v6_workspace_decision_queue").load();
  if(!q||q.state.binding!==c.binding||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.policyPin!==c.policyPin||q.state.catalogRoot!==c.gitRoot)return out("WORKSPACE_FOLDER_PREVIEW_QUEUE_REFRESH_REQUIRED");
  const plan=v6WorkspaceFolderSchedule(S,io,c,q.state,io.now()),guard=()=>current()&&C(io.head("v6_workspace_decision_queue"))===C(q.ptr),store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_FOLDER_PREVIEW_PIN_CHANGED");io.setHead(k,v);}},scope),prior=store.load();
  const projects=v6WorkspaceProjectReviewSignals(S,io,q.state),changedProjects=Object.entries(projects).filter(([k,v])=>prior?.state.rows[k]?.pin!==v.pin).length,rows={...plan.rows,...projects};
  const header={schema:1,scope,binding:c.binding,policyPin:c.policyPin,catalogRevision:c.revision,queueRevision:q.state.revision,summary:plan.summary,backlog:plan.backlog,blockedFiles:plan.blockedFiles,projectCount:Object.keys(projects).length};
  if(!guard())return out("WORKSPACE_FOLDER_PREVIEW_PIN_CHANGED");
  const same=prior&&Object.entries(header).every(([k,v])=>prior.state[k]!==undefined&&C(prior.state[k])===C(v))&&C(prior.state.rows)===C(rows);
  if(!same)store.transaction(prior?.state.revision??null,()=>({...header,revision:prior?prior.state.revision+1:0,rows,receipts:{}}));
  return out(same?"WORKSPACE_FOLDER_PREVIEW_CURRENT":"WORKSPACE_FOLDER_PREVIEW_SAVED",{summary:plan.summary,backlog:plan.backlog,blockedFiles:plan.blockedFiles,projectCount:header.projectCount,changedProjects,indexUpdated:false,readingVerified:false});
 });
}
function testV6WorkspaceRootAndFolderReview(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n);},fails=f=>{try{f();return false;}catch(_){return true;}},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},sha=x=>x.repeat(40),key=p=>hash(C(["PATH",p,null,null])),root=(w,n)=>({myDriveId:"root",workspaceId:w,writeRootId:n}),binding=r=>hash(C(["WORKSPACE_PAIR_SCOPE_V1",r.myDriveId,r.workspaceId,r.writeRootId])),path="小說/Old/a.md",folder="小說/New",sub=folder+"/正文",file=sub+"/a.md",drive={id:"doc",version:"1",parentId:"old",name:"a"};
 const f={seq:0,active:true,approved:true,heads:new Map(),objects:new Map(),now:1},io={digest:hash,now:()=>f.now,current:()=>f.active,readApproved:()=>f.approved,catalog:()=>f.cat,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
 function cat(r,revision,rows){return {status:"WORKSPACE_PAIR_PLAN_PRIVATE_ONLY",publicationAuthorized:false,writes:[],binding:binding(r),policyPin:hash("p"+revision),workspaceRoot:r,gitCommit:sha("a"),gitRoot:sha("b"),inventoryRevision:revision,inventoryEpoch:"epoch",revision,rows,summary:{},outsideOrUntraversedInventoryFiles:0};}
 const old=cat(root("ws","novels"),1,{[key(path)]:{kind:"COMPARE_PINNED_BYTES",path,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive,git:{blob:sha("c"),mode:"100644",bytes:1}}}),nr=root("ws2","novels2"),r1={kind:"FOLDER_CREATE_CANDIDATE",path:folder,parentPath:"小說",existingParentId:"novels2"},r2={kind:"FOLDER_CREATE_CANDIDATE",path:sub,parentPath:folder,existingParentId:null},r3={kind:"GIT_NEW_CANDIDATE",path:file,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive:null,git:{blob:sha("c"),mode:"100644",bytes:1},parentPath:sub,existingParentId:null,missingFolders:[folder,sub]},next=cat(nr,2,{[key(folder)]:r1,[key(sub)]:r2,[key(file)]:r3,[key(path)]:{...old.rows[key(path)],drive:{...drive,id:"newdoc"}}});
 const ps=S.build(io,"v6_workspace_pair_plan"),qs=S.build(io,"v6_workspace_decision_queue");
 publishV6WorkspacePairPlan(S,io,old,()=>true);const previous=ps.load();f.cat=old;runV6WorkspaceQueue(S,io);const prior=qs.load(),oldBase={verified:true,driveId:"doc",driveVersion:"1",path,profile:"DOC_MARKDOWN_V1",contentSha256:hash("old"),gitBlob:sha("c")};qs.transaction(prior.state.revision,s=>({...s,revision:s.revision+1,rows:{...s.rows,[key(path)]:{...s.rows[key(path)],baseline:oldBase}}}));const saved=qs.load();
 ok("ordinary discovery refuses root switch",publishV6WorkspacePairPlan(S,io,next,()=>true).status==="WORKSPACE_PAIR_ROOT_CHANGED");
 ok("different My Drive cannot be implicitly replaced",fails(()=>v6WorkspaceRootReplacementReceipt(S,io,previous,{...next,workspaceRoot:{...nr,myDriveId:"other"}},1)));
 ok("explicit root rebuild archives prior pair",publishV6WorkspacePairPlan(S,io,next,()=>true,{approved:true,now:1}).status==="WORKSPACE_PAIR_ROOT_REPLACEMENT_SAVED"&&C(ps.load().manifest.previous)===C(previous.ptr));
 f.cat=ps.load().state;ok("root receipt seals both identities and predecessor",v6WorkspaceRootReplacementValid(S,io,f.cat,old.binding));
 ok("ordinary queue still refuses root switch",runV6WorkspaceQueue(S,io).status==="WORKSPACE_QUEUE_ROOT_CHANGED");
 f.approved=false;ok("new private grant is separately required",rebuildV6WorkspaceQueueRoot(S,io).status==="WORKSPACE_QUEUE_ROOT_PRIVATE_GRANT_REQUIRED");f.approved=true;
 ok("root replacement read-only rebuild holds old identity",rebuildV6WorkspaceQueueRoot(S,io).identityHeld===1&&qs.load().state.rows[key(path)].status==="IDENTITY_REVIEW");
 ok("never carries old baseline to new identity",qs.load().state.rows[key(path)].baseline===null&&C(qs.load().manifest.previous)===C(saved.ptr));
 ok("root rebuild replay safe",rebuildV6WorkspaceQueueRoot(S,io).status==="WORKSPACE_QUEUE_ROOT_ALREADY_CURRENT");
 const s=qs.load().state,p=v6WorkspaceFolderSchedule(S,io,f.cat,s,1);
 ok("replaced same path retains historical Drive identity",s.rows[key(path)].historicalDriveIds.includes("doc"));
 const moved="小說/Other/a.md",newCat={...f.cat,rows:{...f.cat.rows,[key(moved)]:{...old.rows[key(path)],path:moved}}};
 ok("old identity cannot reappear at new path after replacement",v6WorkspaceQueueReconcile(S,io,newCat,s,2).rows[key(moved)].status==="IDENTITY_REVIEW");
 ok("shared folder DAG schedules parent first",p.summary.READY_PARENT_RECHECK===1&&p.summary.WAIT_PARENT===1&&p.rows[key(sub)].parentKey===key(folder)&&p.blockedFiles===1);
 ok("folder preview persists only metadata",previewV6WorkspaceFolders(S,io).status==="WORKSPACE_FOLDER_PREVIEW_SAVED"&&previewV6WorkspaceFolders(S,io).status==="WORKSPACE_FOLDER_PREVIEW_CURRENT");
 const blocked={...s,rows:{...s.rows,[key(folder)]:{...s.rows[key(folder)],identityReviewRequired:true}}};ok("parent latch blocks child",v6WorkspaceFolderSchedule(S,io,f.cat,blocked,1).summary.REVIEW===2);
 const heldFile={...s,rows:{...s.rows,[key(file)]:{...s.rows[key(file)],status:"IDENTITY_REVIEW",identityReviewRequired:true}}};ok("held file alone cannot schedule any parent creation",v6WorkspaceFolderSchedule(S,io,f.cat,heldFile,1).summary.REVIEW===2);
 const sig=v6WorkspaceProjectReviewSignals(S,io,s),sig2=v6WorkspaceProjectReviewSignals(S,io,{...s,catalogCommit:sha("d")});ok("project review signals exclude unrelated Git head churn",C(sig)===C(sig2)&&Object.keys(sig).length===2);
 ok("changed file status changes only affected project signal",Object.entries(v6WorkspaceProjectReviewSignals(S,io,heldFile)).filter(([k,v])=>sig[k].pin!==v.pin).length===1);
 ok("stale queue cannot plan",fails(()=>v6WorkspaceFolderSchedule(S,io,f.cat,{...s,catalogRevision:99},1)));
 f.active=false;ok("revoked grant cannot refresh preview",previewV6WorkspaceFolders(S,io).status==="WORKSPACE_FOLDER_PREVIEW_PRIVATE_GRANT_REQUIRED");
 return a;
}
