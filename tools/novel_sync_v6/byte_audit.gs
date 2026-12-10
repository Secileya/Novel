/* Fresh byte verification. A separate diagnostic, never a write/adoption grant.
 * No original bytes in the report; no transfer or placement mutations. */
function v6ByteAuditCandidates(core,format,snap,routes,tree,plan,table,bindings,excluded){
 const l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),key=(...x)=>JSON.stringify(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000||!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY")throw Error("V6_BYTE_AUDIT_POLICY");
 const rows=new Map(),git=new Map(tree.tree.map(e=>[e.path,e])),exact=new Map(),mirror=new Map(),jobs=[],seen=new Set(),deny=new Set(excluded),folders=Object.create(null),stageMap=new Map();
 for(const [k,r] of Object.entries(l.rows))if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 for(const r of plan.rows)if(r.kind==="DRIVE_REPRESENTATION")rows.set(key(r.sourceId,r.representation),r);
 const gitRows=new Map(plan.rows.filter(r=>r.kind==="GIT_PATH").map(r=>[r.path,r]));
 for(const j of table.jobs){
  if(!j||!["DRIVE","MIRROR"].includes(j.lane))continue;
  const m=j.lane==="DRIVE"?exact:mirror,k=j.lane==="DRIVE"?key(j.sourceId,j.representation):j.path;
  if(m.has(k)||j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined)throw Error("V6_BYTE_AUDIT_EXPLICIT_COLLISION");
  m.set(k,j);
 }
 for(const j of Object.values(snap.artifactView?.receipts||{})){
  const k=key(j.sourceId,j.sourceVersion,j.representation,j.path);
  if(!stageMap.has(k))stageMap.set(k,[]);stageMap.get(k).push(j);
 }
 function add(j){if(seen.has(j.key))throw Error("V6_BYTE_AUDIT_JOB_COLLISION");seen.add(j.key);jobs.push(j);}
 function routeJob(g){
  const k=key(g.sourceId,g.representation),r=l.rows[g.sourceId],report=rows.get(k);
  if(g.privateApproved!==true||g.privateOnly===true||!id(g.sourceId)||!live(r)||!report||report.status==="ROUTE_CLAIM_REVIEW"||!safe(report.path)||deny.has(r.id)||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||r.driveId||r.name!==g.sourceName||r.parents.length!==1||r.parents[0]!==g.sourceParentId)return;
  let parent=r.parents[0],visited=new Set([r.id]);
  while(parent!==snap.binding.rootId){const f=folders[parent];if(deny.has(parent)||visited.has(parent)||visited.size>32||!f||f.originMeta?.ownedByMe!==true||f.originMeta?.shared!==false||f.originMeta?.trashed!==false||f.driveId||f.parents.length!==1)return;visited.add(parent);parent=f.parents[0];}
  if(core.managedArtifact(r,snap.artifactView))return;
  const route=core.resolve(routes,r,folders),p=format.plan(r,route),rep=p.status==="PLANNED"&&p.representations.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  if(!rep||g.autoRouteKey!==undefined&&(g.sourceVersion!==r.version||g.autoPath!==rep.path||g.autoRouteKey!==route.routeKey||g.autoRouteRevision!==routes.revision))return;
  const st=stageMap.get(key(r.id,r.version,rep.key,rep.path))||[],stage=st.length===1&&st[0].status==="PRIVATE_VERIFIED"?st[0]:null;
  add({kind:"ROUTE",key:key("ROUTE",r.id,rep.key),source:{id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null},rep,stage,gitEntry:git.get(rep.path)||null,priority:report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0});
 }
 for(const g of exact.values())routeJob(g);
 if(table.autoDrive!==undefined)for(const g of v6AutomaticDriveJobs(core,format,snap,routes,table.autoDrive,excluded).jobs)if(!exact.has(key(g.sourceId,g.representation)))routeJob(g);
 function mirrorJob(g){
  const e=git.get(g.path),report=gitRows.get(g.path);
  if(g.privateMirrorApproved!==true||!safe(g.path)||typeof g.mime!=="string"||g.mime.startsWith("application/vnd.google-apps.")||!e||e.type!=="blob"||!["100644","100755"].includes(e.mode)||!report)return;
  add({kind:"MIRROR",key:key("MIRROR",g.path),path:g.path,mime:g.mime,gitEntry:e,priority:report.status==="MIRROR_RECEIPT_METADATA_MATCH"?1:0});
 }
 for(const g of mirror.values())mirrorJob(g);
 if(table.autoMirror!==undefined)for(const g of v6AutomaticMirrorJobs(tree,table.autoMirror,bindings.git.maxBytes).jobs)if(!mirror.has(g.path))mirrorJob(g);
 if(jobs.length>100000)throw Error("V6_BYTE_AUDIT_JOB_LIMIT");
 return jobs;
}
function v6ByteAuditSelect(jobs,prior,pin){
 if(!Array.isArray(jobs)||jobs.length>100000||typeof pin!=="string"||!/^[a-f0-9]{64}$/.test(pin))throw Error("V6_BYTE_AUDIT_SELECTION");
 const by=new Map();for(const j of jobs){if(!j||typeof j.key!=="string"||by.has(j.key)||![0,1].includes(j.priority))throw Error("V6_BYTE_AUDIT_JOB");by.set(j.key,j);}
 if(!jobs.length)return null;
 const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null};
 if(!Number.isSafeInteger(state.dispatches)||state.dispatches<0||![state.all,state.review].every(x=>x===null||typeof x==="string"))throw Error("V6_BYTE_AUDIT_CURSOR");
 const keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0),lane=state.dispatches%4===3||!review.length?"all":"review",pool=lane==="all"?keys:review,k=pool.find(k=>state[lane]===null||k>state[lane])||pool[0];
 if(!Number.isSafeInteger(state.dispatches+1))throw Error("V6_BYTE_AUDIT_CURSOR");
 return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
}
function verifyV6FreshBytes(env,job,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>env.canonical(JSON.parse(JSON.stringify(x)))===env.canonical(JSON.parse(JSON.stringify(y))),path=job.kind==="ROUTE"?job.rep.path:job.path;
 if(!blob(head)||!["ROUTE","MIRROR"].includes(job.kind)||typeof path!=="string")throw Error("V6_BYTE_AUDIT_INPUT");
 const base={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false},out=(status,extra={})=>({...base,status,...extra}),invalid=status=>out(status,{source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,observed:false});
 const validBytes=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes;
 const measure=bytes=>{if(!validBytes(bytes))throw Error("V6_BYTE_AUDIT_LIMIT");const sha256=env.digestBytes(bytes);if(!hex(sha256))throw Error("V6_BYTE_AUDIT_HASH");return {sha256,bytes:bytes.length};};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>(x&255)===(b[i]&255));
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&ver(m.version);
 const sourceMatches=m=>owner(m)&&m.id===job.source.id&&m.version===job.source.version&&m.name===job.source.name&&m.mime===job.source.mime&&same(m.parents,job.source.parents)&&(job.rep.method!=="DOWNLOAD"||String(m.size)===job.source.size);
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 let raw=null,gitBytes=null,stageBytes=null,mirrorBytes=null,sourceBefore=null,stageBefore=null,mirrorBefore=null,stageStatus="STAGE_RECEIPT_REQUIRED",gitStatus="GIT_DESTINATION_NOT_OBSERVED",mirrorStatus=null;
 if(job.kind==="ROUTE"){
  sourceBefore=env.sourceMeta(job.source.id);
  if(!sourceMatches(sourceBefore)||!env.ownerOnly(sourceBefore.id))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  if(job.rep.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(sourceBefore.size))||Number(sourceBefore.size)>env.maxBytes))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  raw=env.readSource(sourceBefore,job.rep);
  if(!validBytes(raw))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&raw.length!==Number(sourceBefore.size))throw Error("V6_BYTE_AUDIT_SOURCE_SIZE");
  if(!same(sourceBefore,env.sourceMeta(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  base.source=measure(raw);
  const st=job.stage;
  if(st){
   if(st.bytes>env.maxBytes)stageStatus="STAGE_SIZE_REVIEW";
   else if(!env.privateBindingValid())stageStatus="STAGE_BINDING_REVIEW";
   else {
    const m=env.sourceMeta(st.objectId),eligible=m&&owner(m)&&m.id===st.objectId&&m.version===st.destinationVersion&&m.name===st.name&&m.mime===st.mime&&same(m.parents,[env.privateFolderId])&&m.appProperties?.novelV6Intent===st.key&&m.appProperties?.novelV6Writer===env.writerId&&/^[0-9]+$/.test(String(m.size))&&Number(m.size)<=env.maxBytes&&env.ownerOnly(m.id);
    const r=eligible?env.readStage(st.objectId):null;
    if(!r)stageStatus=m?"STAGE_IDENTITY_REVIEW":"STAGE_NOT_OBSERVED";
    else if(!same(m,r.meta)||!owner(r.meta)||!env.ownerOnly(r.meta.id)||r.meta.id!==st.objectId||r.meta.version!==st.destinationVersion||r.meta.name!==st.name||r.meta.mime!==st.mime||!same(r.meta.parents,[env.privateFolderId])||r.meta.appProperties?.novelV6Intent!==st.key||r.meta.appProperties?.novelV6Writer!==env.writerId||!validBytes(r.bytes))stageStatus="STAGE_IDENTITY_REVIEW";
    else{stageBytes=r.bytes;stageBefore=r.meta;base.stage={objectId:st.objectId,version:r.meta.version,...measure(stageBytes),receiptSha256:st.sha256,receiptMatches:stageBytes.length===st.bytes&&env.digestBytes(stageBytes)===st.sha256};stageStatus=base.stage.receiptMatches?"STAGE_RECEIPT_BYTES_MATCH":"STAGE_RECEIPT_BYTES_DIFFER";}
   }
  }
 }
 const e=job.gitEntry;
 if(e&&e.type==="blob"&&["100644","100755"].includes(e.mode)&&blob(e.sha)&&Number.isSafeInteger(e.size)&&e.size>=0){
  if(e.size>env.maxBytes)gitStatus="GIT_SIZE_REVIEW";
  else {
   const p=env.locateGit(head,path);
   if(!p||p.commit!==head||p.path!==path||p.blob!==e.sha||p.mode!==e.mode||p.bytes!==e.size)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
   gitBytes=env.readGit(p);
   if(!validBytes(gitBytes)||gitBytes.length!==p.bytes||env.gitBlob(gitBytes)!==p.blob)throw Error("V6_BYTE_AUDIT_GIT_READBACK");
   base.git={blob:p.blob,mode:p.mode,...measure(gitBytes)};gitStatus="GIT_BYTES_READ";
  }
 }else if(e)gitStatus="GIT_TYPE_REVIEW";
 else if(env.locateGit(head,path)!==null)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
 if(job.kind==="MIRROR"){
  const loc=env.locateMirror(path);mirrorStatus=loc.status;
  if(loc.status==="EXISTS"){
   const m=loc.meta;
   if(!owner(m)||m.mime!==job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)mirrorStatus="MIRROR_IDENTITY_OR_SIZE_REVIEW";
   else{
    const r=env.readMirror(m.id);
    if(!r||!same(m,r.meta)||!validBytes(r.bytes)||r.bytes.length!==Number(m.size))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
    mirrorBefore=loc;mirrorBytes=r.bytes;base.mirror={objectId:m.id,version:m.version,parentId:loc.parentId,...measure(mirrorBytes)};mirrorStatus="MIRROR_BYTES_READ";
   }
  }
 }
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 if(sourceBefore&&(!same(sourceBefore,env.sourceMeta(job.source.id))||!env.ownerOnly(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
 if(stageBefore&&(!same(stageBefore,env.sourceMeta(stageBefore.id))||!env.ownerOnly(stageBefore.id)||!env.privateBindingValid()))return invalid("BYTE_AUDIT_STAGE_CHANGED");
 if(mirrorBefore){const now=env.locateMirror(path);if(!same(now,mirrorBefore)||!env.ownerOnly(mirrorBefore.meta.id))return invalid("BYTE_AUDIT_MIRROR_CHANGED");}
 else if(job.kind==="MIRROR"&&env.locateMirror(path).status!==mirrorStatus&&mirrorStatus!=="MIRROR_IDENTITY_OR_SIZE_REVIEW")return invalid("BYTE_AUDIT_MIRROR_CHANGED");
 if(env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 const native=job.rep?.method==="EXPORT",cmp=(a,b,match,diff)=>a&&b?(equal(a,b)?match:diff):null;
 base.routeComparison=cmp(raw,gitBytes,"ROUTE_BYTES_EQUAL",native?"NATIVE_EXPORT_BYTES_DIFFER":"ROUTE_BYTES_DIFFER");
 base.stageComparison=cmp(raw,stageBytes,"STAGE_SOURCE_BYTES_EQUAL",native?"NATIVE_STAGE_EXPORT_BYTES_DIFFER":"STAGE_SOURCE_BYTES_DIFFER");
 base.mirrorComparison=cmp(gitBytes,mirrorBytes,"MIRROR_BYTES_EQUAL","MIRROR_BYTES_DIFFER");
 base.freshByteReadback=!!(base.routeComparison||base.stageComparison||base.mirrorComparison);
 return out(base.routeComparison||base.mirrorComparison||(job.kind==="ROUTE"?gitStatus:mirrorStatus)||"BYTE_AUDIT_REVIEW",{gitStatus,stageStatus:job.kind==="ROUTE"?stageStatus:null,mirrorStatus,observed:true});
}

function v6ByteAuditSeal(S,io,b){
 if(!b||![b.writerId,b.rootId,b.journalFolderId].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x))||b.rootId===b.journalFolderId)throw Error("V6_BYTE_AUDIT_BINDING");
 const h=io.digest(S.canonical(["V6_BYTE_AUDIT_V1",b.writerId,b.rootId,b.journalFolderId]));if(!/^[a-f0-9]{64}$/.test(h||""))throw Error("V6_BYTE_AUDIT_SEAL");return h;
}
function v6ByteAuditHead(S,io,b){
 const scope="v6_byte_audit",h=io.head(scope),s=io.head(scope+"_binding"),binding=v6ByteAuditSeal(S,io,b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!h&&!s)return null;
 if(!h||!s||S.canonical(s)!==S.canonical({digest:binding})||h.schema!==1||h.binding!==binding||!Number.isSafeInteger(h.sequence)||h.sequence<0)throw Error("V6_BYTE_AUDIT_POINTER");
 if(h.sequence===0){if(S.canonical(h)!==S.canonical({schema:1,binding,sequence:0,cursor:null,ref:null}))throw Error("V6_BYTE_AUDIT_EMPTY");return h;}
 if(!ref(h.ref)||!h.cursor||!hex(h.cursor.pin)||!Number.isSafeInteger(h.cursor.dispatches)||h.cursor.dispatches<1||![h.cursor.all,h.cursor.review].every(x=>x===null||hex(x)))throw Error("V6_BYTE_AUDIT_CURSOR_POINTER");
 return h;
}
function buildV6ByteAuditJournal(S,io,b){
 const scope="v6_byte_audit",binding=v6ByteAuditSeal(S,io,b),same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!hex(ref.sha256))throw Error("V6_BYTE_AUDIT_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>24000||io.digest(raw)!==ref.sha256)throw Error("V6_BYTE_AUDIT_RECORD_DIGEST");
  const r=JSON.parse(raw);
  if(r.schema!==1||r.binding!==binding||!Number.isSafeInteger(r.sequence)||r.sequence<1||!hex(r.jobKey)||!hex(r.policyPin)||!Number.isSafeInteger(r.observedAt)||r.observedAt<0||r.result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.result.overall!=="PARTIAL"||r.result.publicationAuthority!=="NOT_ASSESSED"||r.result.nativeBundleComplete!==false||typeof r.result.freshByteReadback!=="boolean")throw Error("V6_BYTE_AUDIT_RECORD");
  return r;
 }
 function head(){const h=v6ByteAuditHead(S,io,b);if(h?.ref){const r=load(h.ref);if(r.sequence!==h.sequence||r.policyPin!==h.cursor.pin||![h.cursor.all,h.cursor.review].includes(r.jobKey))throw Error("V6_BYTE_AUDIT_HEAD_RECORD");}return h;}
 function init(allow,guard){
  const h=head();if(h)return false;
  if(allow!==true||guard()!==true)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");
  const n={schema:1,binding,sequence:0,cursor:null,ref:null};io.setHead(scope+"_binding",{digest:binding});io.setHead(scope,n);
  if(!same(head(),n))throw Error("V6_BYTE_AUDIT_INIT_READBACK");return true;
 }
 function select(jobs,pin){const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");const chosen=v6ByteAuditSelect(jobs,h.cursor,pin);return chosen?{...chosen,previous:h}:null;}
 function record(selected,result,observedAt,guard){
  const h=head();
  if(!selected||!same(h,selected.previous)||!h||!hex(selected.job.key)||!hex(selected.cursor.pin)||![selected.cursor.all,selected.cursor.review].includes(selected.job.key)||result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||result.overall!=="PARTIAL"||result.publicationAuthority!=="NOT_ASSESSED"||result.nativeBundleComplete!==false||!Number.isSafeInteger(observedAt)||observedAt<0)throw Error("V6_BYTE_AUDIT_COMMIT_INPUT");
  if(guard()!==true)return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const r={schema:1,binding,sequence:h.sequence+1,jobKey:selected.job.key,policyPin:selected.cursor.pin,observedAt,result,previous:h.ref};
  const raw=S.canonical(r);if(raw.length>24000)throw Error("V6_BYTE_AUDIT_RECORD_LIMIT");
  const ref={id:io.put(scope,raw),sha256:io.digest(raw)};
  if(!same(load(ref),r))throw Error("V6_BYTE_AUDIT_RECORD_READBACK");
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const n={schema:1,binding,sequence:r.sequence,cursor:selected.cursor,ref};io.setHead(scope,n);if(!same(head(),n))throw Error("V6_BYTE_AUDIT_COMMIT_READBACK");
  return {status:"BYTE_AUDIT_RECORDED",overall:"PARTIAL",byteAudit:{sequence:n.sequence,kind:result.kind,resultStatus:result.status,freshByteReadback:result.freshByteReadback,routeComparison:result.routeComparison,stageComparison:result.stageComparison,mirrorComparison:result.mirrorComparison}};
 }
 function latest(){const h=head();return h?.ref?{ref:h.ref,record:load(h.ref)}:null;}
 function previous(ref){const r=load(ref);if(!r.previous){if(r.sequence!==1)throw Error("V6_BYTE_AUDIT_CHAIN");return null;}const p=load(r.previous);if(p.sequence!==r.sequence-1)throw Error("V6_BYTE_AUDIT_CHAIN");return {ref:r.previous,record:p};}
 return {init,select,record,latest,previous};
}

function novelV6ByteAuditLane_(cfg,budget){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 if(cfg.byteAuditApproved!==true||cfg.auditApproved!==true)return out("BYTE_AUDIT_APPROVAL_REQUIRED");
 if(!b.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_BYTE_AUDIT_BINDINGS");
 const maxBytes=cfg.byteAuditMaxBytes===undefined?4*1024*1024:cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes))throw Error("V6_BYTE_AUDIT_BUDGET");
 const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=buildV6ByteAuditJournal(S,store,b.placement),name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 let held=false;
 return store.lock(()=>{held=true;try{
  const configCurrent=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
  if(!configCurrent())return out("BYTE_AUDIT_INPUT_CHANGED");
  if(journal.init(cfg.byteAuditInitialize===true,configCurrent))return out("BYTE_AUDIT_STORE_INITIALIZED");
  const table=novelV6FixedControl_(name,budget,()=>held),route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),tree=novelV6ReadingTreeAt_(head),excluded=v6RuntimeExcludedIds(b,inv,props);
  if(git.head()!==head)return out("BYTE_AUDIT_INPUT_CHANGED");
  const core=createRuleCore(),format=createV6FormatPolicy(),plan=createV6LibraryAudit(core,format).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded}),jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded).map(j=>({...j,key:store.digest(j.key)})),pin=store.digest(S.canonical([cfg.revision,table.digest,route.seal,maxBytes]));
  const selected=journal.select(jobs,pin);if(!selected)return out("NO_APPROVED_BYTE_AUDIT_JOBS");
  const job=selected.job,guard=()=>{
   budget.check();if(!configCurrent())return false;
   const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return git.head()===head;
  };
  // Mutation methods exist on reused adapters but the verifier receives only
  // explicitly selected read methods and a journal that rejects writes.
  const readOnly={lock:()=>{throw Error("V6_BYTE_AUDIT_NESTED_LOCK");},get:()=>{throw Error("V6_BYTE_AUDIT_NO_JOURNAL");},put:()=>{throw Error("V6_BYTE_AUDIT_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},readOnly,budget),mirrorIO=novelV6DrivePlacementIO_(b.placement,{read:()=>null},readOnly,budget,git);
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  const locateMirror=path=>{
   // Check all traversed mirror folders, not just the leaf; no write-capability requirement.
   for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};
   const io={rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{
    const q=mirrorIO.children(parent,name);
    if(q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id)))return {complete:false,items:[]};
    return q;
   }};
   return createV6Placement().locate(io,b.placement,path);
  };
  const env={canonical:S.canonical,maxBytes,writerId:cfg.writerId,privateFolderId:b.transfer.folderId,digestBytes:privateIO.digestBytes,head:git.head,authorized:guard,sourceMeta:id=>privateIO.meta(id,true),ownerOnly,readSource:(m,rep)=>privateIO.readSource(m,rep,{...b.transfer,maxBytes}),privateBindingValid:()=>privateIO.checkBinding(b.transfer),readStage:id=>privateIO.readPrivate(id,{...b.transfer,maxBytes}),locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,locateMirror,readMirror:mirrorIO.readDestination};
  budget.reserve({fetch:30,drive:30,blob:9},12000);
  const result=verifyV6FreshBytes(env,job,head);
  if(/CHANGED$/.test(result.status))return out("BYTE_AUDIT_INPUT_CHANGED");
  return journal.record(selected,result,Date.now(),guard);
 }finally{held=false;}});
}
function novelV6ByteAuditLatest(){return novelV6ByteAuditRead_(j=>j.latest());}
function novelV6ByteAuditPrevious(ref){return novelV6ByteAuditRead_(j=>j.previous(ref));}
function novelV6ByteAuditRead_(read){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_BYTE_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_BYTE_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;try{const io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId);return io.lock(()=>read(buildV6ByteAuditJournal(NovelV5Store,io,b)));}
 finally{novelV5ActiveBudget_=null;}
}
