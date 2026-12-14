/* Fresh byte verification. A separate diagnostic, never a write/adoption grant.
 * No original bytes in the report; no transfer or placement mutations. */
function v6ByteAuditCandidates(core,format,snap,routes,tree,plan,table,bindings,excluded,context=null){
 const l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),key=(...x)=>JSON.stringify(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000||!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY")throw Error("V6_BYTE_AUDIT_POLICY");
 const shared=context?.plan===plan&&context.snapshot===snap&&context.tree===tree&&context.core===core&&context.format===format&&context.table===routes;
 const rows=new Map(),git=shared?context.git:new Map(tree.tree.map(e=>[e.path,e])),exact=new Map(),mirror=new Map(),jobs=[],seen=new Set(),deny=new Set(excluded),folders=shared?context.folders:Object.create(null),stageMap=shared?context.stages:new Map();
 if(!shared)for(const [k,r] of Object.entries(l.rows))if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 for(const r of plan.rows)if(r.kind==="DRIVE_REPRESENTATION")rows.set(key(r.sourceId,r.representation),r);
 const gitRows=new Map(plan.rows.filter(r=>r.kind==="GIT_PATH").map(r=>[r.path,r]));
 for(const j of table.jobs){
  if(!j||!["DRIVE","MIRROR"].includes(j.lane))continue;
  const m=j.lane==="DRIVE"?exact:mirror,k=j.lane==="DRIVE"?key(j.sourceId,j.representation):j.path;
  if(m.has(k)||j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined)throw Error("V6_BYTE_AUDIT_EXPLICIT_COLLISION");
  m.set(k,j);
 }
 if(!shared)for(const j of Object.values(snap.artifactView?.receipts||{})){
  if(["RAW_RANGE","RAW_RANGE_MANIFEST"].includes(j.representation))continue;
  const k=key(j.sourceId,j.sourceVersion,j.representation,j.path);
  if(!stageMap.has(k))stageMap.set(k,[]);stageMap.get(k).push(j);
 }
 function add(j){if(seen.has(j.key))throw Error("V6_BYTE_AUDIT_JOB_COLLISION");seen.add(j.key);jobs.push(j);}
 function routeJob(g){
  const k=key(g.sourceId,g.representation),r=l.rows[g.sourceId],report=rows.get(k);
  if(g.privateApproved!==true||g.privateOnly===true||!id(g.sourceId)||!live(r)||!report||report.status==="ROUTE_CLAIM_REVIEW"||!safe(report.path)||deny.has(r.id)||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||r.driveId||r.name!==g.sourceName||r.parents.length!==1||r.parents[0]!==g.sourceParentId)return;
  const candidateStage=stageMap.get(key(r.id,r.version,g.representation,report.path))||[],stage=candidateStage.length===1&&candidateStage[0].status==="PRIVATE_VERIFIED"?candidateStage[0]:null,entry=git.get(report.path)||null;
  // Current full report already rejected global conflicts. Only a previous
  // positive candidate with unchanged shard closure, policy, artifact pins,
  // exact current descriptor, stage, Git entry and priority may be reused.
  const reused=context?.memo?.reuseCandidate(g,r,report,entry,stage);
  if(reused){add(reused);return;}
  let parent=r.parents[0],visited=new Set([r.id]);
  while(parent!==snap.binding.rootId){const f=folders[parent];if(deny.has(parent)||visited.has(parent)||visited.size>32||!f||f.originMeta?.ownedByMe!==true||f.originMeta?.shared!==false||f.originMeta?.trashed!==false||f.driveId||f.parents.length!==1)return;visited.add(parent);parent=f.parents[0];}
  if(core.managedArtifact(r,snap.artifactView))return;
  const route=core.resolve(routes,r,folders),p=format.plan(r,route),rep=p.status==="PLANNED"&&p.representations.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  if(!rep||g.autoRouteKey!==undefined&&(g.sourceVersion!==r.version||g.autoPath!==rep.path||g.autoRouteKey!==route.routeKey||g.autoRouteRevision!==routes.revision))return;
  const job={kind:"ROUTE",key:key("ROUTE",r.id,rep.key),source:{id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null},rep,stage,gitEntry:entry,priority:report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0};
  context?.memo?.computedCandidate(g,job);add(job);
 }
 for(const g of exact.values())routeJob(g);
 if(table.autoDrive!==undefined)for(const g of v6AutomaticDriveJobs(core,format,snap,routes,table.autoDrive,excluded,context).jobs)if(!exact.has(key(g.sourceId,g.representation)))routeJob(g);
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
/* One validated/sorted current catalog per invocation. A successful commit
 * advances the durable cursor; the invocation-local exclusion set avoids
 * measuring one job twice in the same batch. */
function v6PrepareByteAuditSelection(jobs,pin){
 if(!Array.isArray(jobs)||jobs.length>100000||typeof pin!=="string"||!/^[a-f0-9]{64}$/.test(pin))throw Error("V6_BYTE_AUDIT_SELECTION");
 const by=new Map();for(const j of jobs){if(!j||typeof j.key!=="string"||by.has(j.key)||![0,1].includes(j.priority))throw Error("V6_BYTE_AUDIT_JOB");by.set(j.key,j);}
 const keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
 function after(pool,last,seen){
  if(!pool.length)return null;
  let lo=0,hi=pool.length;
  if(last!==null)while(lo<hi){const mid=(lo+hi)>>>1;if(pool[mid]<=last)lo=mid+1;else hi=mid;}
  for(let i=0;i<pool.length;i++){const k=pool[(lo+i)%pool.length];if(!seen.has(k))return k;}
  return null;
 }
 return {size:keys.length,choose(prior,seen=new Set()){
  if(!(seen instanceof Set))throw Error("V6_BYTE_AUDIT_BATCH_SEEN");
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null};
  if(!Number.isSafeInteger(state.dispatches)||state.dispatches<0||![state.all,state.review].every(x=>x===null||typeof x==="string"))throw Error("V6_BYTE_AUDIT_CURSOR");
  // When all jobs need review, both old lanes addressed the same pool.
  // Keep one durable cursor for that case, rather than re-reading the
  // first quarter of a fixed backlog through a second cursor.
  // Mixed-priority scheduling and the existing journal schema are unchanged.
  let lane=review.length===keys.length?"review":state.dispatches%4===3?"all":"review",k=lane==="review"?after(review,state.review,seen):null;
  if(k===null){lane="all";k=after(keys,state.all,seen);}
  if(k===null)return null;
  if(!Number.isSafeInteger(state.dispatches+1))throw Error("V6_BYTE_AUDIT_CURSOR");
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }};
}
function v6ByteAuditSelect(jobs,prior,pin){return v6PrepareByteAuditSelection(jobs,pin).choose(prior);}
function v6ByteAuditBatchLimit(cfg){
 const n=cfg.byteAuditBatchSize===undefined?1:cfg.byteAuditBatchSize;
 if(!Number.isSafeInteger(n)||n<1||n>8)throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 return n;
}
/* No second journal or batch commit. Each successful record uses the existing
 * journal/index joint publication. Stop at the first uncertain outcome;
 * an interrupted job is never claimed complete by this invocation. */
function v6RunByteAuditBatch(journal,jobs,pin,limit,env){
 if(!Number.isSafeInteger(limit)||limit<1||limit>8||!env||["reserve","measure","now","witnessFor","guard"].some(k=>typeof env[k]!=="function"))throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 const next=journal.prepare(jobs,pin),seen=new Set();let last=null,attempted=0,measured=0,reviewed=0,firstSequence=null;
 const summary=(status,stop,retryAt=0)=>({status,overall:"PARTIAL",...(last?{byteAudit:last.byteAudit}:{}),...(retryAt>0?{retryAt}:{}),byteBatch:{limit,candidates:jobs.length,attempted,committed:seen.size,measured,reviewed,firstSequence,lastSequence:last?.byteAudit?.sequence??null,stop}});
 if(!jobs.length)return summary("NO_APPROVED_BYTE_AUDIT_JOBS","NO_JOBS");
 while(seen.size<limit&&seen.size<jobs.length){
  try{
   // Fresh journal head (and previous event integrity) for every dispatch.
   const chosen=next(seen);if(!chosen)break;
   env.reserve();
   const job={...chosen.job};job.witness=env.witnessFor(job);
   attempted++;
   const result=env.measure(job);
   if(!result||/CHANGED$/.test(result.status))return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const committed=journal.record({...chosen,job},result,env.now(),env.guard);
   if(committed.status!=="BYTE_AUDIT_RECORDED")return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const seq=committed.byteAudit?.sequence;
   if(!Number.isSafeInteger(seq)||seq<1||last&&seq!==last.byteAudit.sequence+1)throw Error("V6_BYTE_AUDIT_BATCH_SEQUENCE");
   if(firstSequence===null)firstSequence=seq;
   last=committed;seen.add(job.key);
   if(result.freshByteReadback===true)measured++;else reviewed++;
  }catch(e){
   if(!seen.size)throw e;
   // Prior records are durable; never retry an ambiguous current publication.
   if(e?.v5Deferred)return summary("BYTE_AUDIT_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(e.retryAt)||0);
   return summary("BYTE_AUDIT_BATCH_REVIEW_REQUIRED","EXECUTION_REVIEW");
  }
 }
 return summary(seen.size?"BYTE_AUDIT_RECORDED":"NO_APPROVED_BYTE_AUDIT_JOBS",seen.size===jobs.length?"ALL_CANDIDATES_VISITED":"BATCH_LIMIT");
}
function verifyV6FreshBytes(env,job,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>env.canonical(JSON.parse(JSON.stringify(x)))===env.canonical(JSON.parse(JSON.stringify(y))),path=job.kind==="ROUTE"?job.rep.path:job.path;
 if(!blob(head)||!["ROUTE","MIRROR"].includes(job.kind)||typeof path!=="string")throw Error("V6_BYTE_AUDIT_INPUT");
 const base={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false},out=(status,extra={})=>({...base,status,...extra}),invalid=status=>out(status,{source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,observed:false});
 const diagnosticLimit=8*1024*1024,validBytes=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes&&x.length<=20*1024*1024;
 const measure=bytes=>{if(!validBytes(bytes))throw Error("V6_BYTE_AUDIT_LIMIT");const sha256=env.digestBytes(bytes);if(!hex(sha256))throw Error("V6_BYTE_AUDIT_HASH");return {sha256,bytes:bytes.length};};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>(x&255)===(b[i]&255));
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&ver(m.version);
 const sourceMatches=m=>owner(m)&&m.id===job.source.id&&m.version===job.source.version&&m.name===job.source.name&&m.mime===job.source.mime&&same(m.parents,job.source.parents)&&(job.rep.method!=="DOWNLOAD"||job.source.size===null||String(m.size)===job.source.size);
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 let raw=null,gitBytes=null,stageBytes=null,mirrorBytes=null,nativeMirrorBytes=null,sourceBefore=null,stageBefore=null,mirrorBefore=null,stageStatus="STAGE_RECEIPT_REQUIRED",gitStatus="GIT_DESTINATION_NOT_OBSERVED",mirrorStatus=null;
 if(job.kind==="ROUTE"){
  sourceBefore=env.sourceMeta(job.source.id);
  if(!sourceMatches(sourceBefore))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  if(!env.ownerOnly(sourceBefore.id))return invalid("BYTE_AUDIT_SOURCE_PERMISSION_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(sourceBefore.size))||Number(sourceBefore.size)>env.maxBytes))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  raw=env.readSource(sourceBefore,job.rep);
  if(!validBytes(raw))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&raw.length!==Number(sourceBefore.size))throw Error("V6_BYTE_AUDIT_SOURCE_SIZE");
  if(!same(sourceBefore,env.sourceMeta(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  base.source=measure(raw);if(raw.length>diagnosticLimit)raw=null;
  const st=job.stage;
  if(st){
   if(st.bytes>env.maxBytes)stageStatus="STAGE_SIZE_REVIEW";
   else if(!env.privateBindingValid())stageStatus="STAGE_BINDING_REVIEW";
   else {
    const m=env.sourceMeta(st.objectId),eligible=m&&owner(m)&&m.id===st.objectId&&m.version===st.destinationVersion&&m.name===st.name&&m.mime===st.mime&&same(m.parents,[env.privateFolderId])&&m.appProperties?.novelV6Intent===st.key&&m.appProperties?.novelV6Writer===env.writerId&&/^[0-9]+$/.test(String(m.size))&&Number(m.size)<=env.maxBytes&&env.ownerOnly(m.id);
    const r=eligible?env.readStage(st.objectId):null;
    if(!r)stageStatus=m?"STAGE_IDENTITY_REVIEW":"STAGE_NOT_OBSERVED";
    else if(!same(m,r.meta)||!owner(r.meta)||!env.ownerOnly(r.meta.id)||r.meta.id!==st.objectId||r.meta.version!==st.destinationVersion||r.meta.name!==st.name||r.meta.mime!==st.mime||!same(r.meta.parents,[env.privateFolderId])||r.meta.appProperties?.novelV6Intent!==st.key||r.meta.appProperties?.novelV6Writer!==env.writerId||!validBytes(r.bytes))stageStatus="STAGE_IDENTITY_REVIEW";
    else{stageBytes=r.bytes;stageBefore=r.meta;base.stage={objectId:st.objectId,version:r.meta.version,...measure(stageBytes),receiptSha256:st.sha256,receiptMatches:stageBytes.length===st.bytes&&env.digestBytes(stageBytes)===st.sha256};stageStatus=base.stage.receiptMatches?"STAGE_RECEIPT_BYTES_MATCH":"STAGE_RECEIPT_BYTES_DIFFER";if(stageBytes.length>diagnosticLimit)stageBytes=null;}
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
   base.git={blob:p.blob,mode:p.mode,...measure(gitBytes)};gitStatus="GIT_BYTES_READ";if(gitBytes.length>diagnosticLimit)gitBytes=null;
  }
 }else if(e)gitStatus="GIT_TYPE_REVIEW";
 else if(env.locateGit(head,path)!==null)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
 if(job.kind==="MIRROR"){
  const loc=env.locateMirror(path);mirrorStatus=loc.status;
  if(loc.status==="EXISTS"){
   const m=loc.meta;
   if(owner(m)&&m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(job.mime)&&typeof env.readNativeMirror==="function"){
    if(!env.ownerOnly(m.id))mirrorStatus="NATIVE_MIRROR_PERMISSION_REVIEW";
    else if(base.git?.bytes>diagnosticLimit)mirrorStatus="NATIVE_MIRROR_SIZE_REVIEW";
    else{
     const bytes=env.readNativeMirror(m);
     if(!validBytes(bytes)||bytes.length>diagnosticLimit)mirrorStatus="NATIVE_MIRROR_SIZE_REVIEW";
     else{nativeMirrorBytes=bytes;mirrorBefore=loc;mirrorStatus="NATIVE_MIRROR_EXPORT_READ";}
    }
   }else if(!owner(m)||m.mime!==job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)mirrorStatus="MIRROR_IDENTITY_OR_SIZE_REVIEW";
   else{
    const r=env.readMirror(m.id);
    if(!r||!same(m,r.meta)||!validBytes(r.bytes)||r.bytes.length!==Number(m.size))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
    mirrorBefore=loc;mirrorBytes=r.bytes;base.mirror={objectId:m.id,version:m.version,parentId:loc.parentId,...measure(mirrorBytes)};mirrorStatus="MIRROR_BYTES_READ";if(mirrorBytes.length>diagnosticLimit)mirrorBytes=null;
   }
  }
 }
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 if(sourceBefore&&(!same(sourceBefore,env.sourceMeta(job.source.id))||!env.ownerOnly(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
 if(stageBefore&&(!same(stageBefore,env.sourceMeta(stageBefore.id))||!env.ownerOnly(stageBefore.id)||!env.privateBindingValid()))return invalid("BYTE_AUDIT_STAGE_CHANGED");
 if(mirrorBefore){const now=env.locateMirror(path);if(!same(now,mirrorBefore)||!env.ownerOnly(mirrorBefore.meta.id))return invalid("BYTE_AUDIT_MIRROR_CHANGED");}
 else if(job.kind==="MIRROR"&&env.locateMirror(path).status!==mirrorStatus&&!["MIRROR_IDENTITY_OR_SIZE_REVIEW","NATIVE_MIRROR_PERMISSION_REVIEW","NATIVE_MIRROR_SIZE_REVIEW"].includes(mirrorStatus))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
 if(env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 const native=job.rep?.method==="EXPORT";
 // Large inputs are each hashed from actual bytes and released before the
 // next provider read. Equality requires size AND SHA-256; small inputs
 // retain the original direct byte-by-byte comparison as well.
 const cmp=(a,b,am,bm,match,diff)=>am&&bm?((a&&b?equal(a,b):am.bytes===bm.bytes&&am.sha256===bm.sha256)?match:diff):null;
 base.routeComparison=cmp(raw,gitBytes,base.source,base.git,"ROUTE_BYTES_EQUAL",native?"NATIVE_EXPORT_BYTES_DIFFER":"ROUTE_BYTES_DIFFER");
 base.stageComparison=cmp(raw,stageBytes,base.source,base.stage,"STAGE_SOURCE_BYTES_EQUAL",native?"NATIVE_STAGE_EXPORT_BYTES_DIFFER":"STAGE_SOURCE_BYTES_DIFFER");
 base.mirrorComparison=cmp(gitBytes,mirrorBytes,base.git,base.mirror,"MIRROR_BYTES_EQUAL","MIRROR_BYTES_DIFFER");
 // Keep export measurements separate from the raw mirror measurement.
 if(nativeMirrorBytes&&gitBytes){
  base.nativeMirror={objectId:mirrorBefore.meta.id,version:mirrorBefore.meta.version,parentId:mirrorBefore.parentId,mime:"application/vnd.google-apps.document",exportMime:"text/plain",...measure(nativeMirrorBytes)};
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path,blob:base.git.blob,git:gitBytes,other:nativeMirrorBytes});
 }else if(job.kind==="MIRROR"&&base.mirrorComparison==="MIRROR_BYTES_DIFFER"&&gitBytes&&mirrorBytes&&["text/plain","text/markdown"].includes(job.mime)){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:base.git.blob,git:gitBytes,other:mirrorBytes});
 }else if(job.kind==="ROUTE"&&job.rep.key==="NATIVE_TEXT"&&job.rep.method==="EXPORT"&&raw&&gitBytes){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_ROUTE_TEXT",path,blob:base.git.blob,git:gitBytes,other:raw});
 }
 base.freshByteReadback=!!(base.routeComparison||base.stageComparison||base.mirrorComparison);
 const readingBytes=job.kind==="MIRROR"&&base.mirrorComparison==="MIRROR_BYTES_EQUAL"?mirrorBytes:job.kind==="ROUTE"&&base.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&base.stage?.receiptMatches===true?stageBytes:null;
 const readingIdentity=job.kind==="MIRROR"?base.mirror:base.stage;
 if(readingBytes&&v6ReadingMime50(base.mime))base.reading=v6ReadingProbe50(env,readingBytes,base.mime,readingIdentity);
 if(env.authorized()!==true||env.head()!==head){delete base.reading;delete base.nativeMirror;delete base.formatEvidence;return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");}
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
 if(h.indexRef!==undefined&&!ref(h.indexRef))throw Error("V6_BYTE_AUDIT_INDEX_POINTER");
 if(!ref(h.ref)||!h.cursor||!hex(h.cursor.pin)||!Number.isSafeInteger(h.cursor.dispatches)||h.cursor.dispatches<1||![h.cursor.all,h.cursor.review].every(x=>x===null||hex(x)))throw Error("V6_BYTE_AUDIT_CURSOR_POINTER");
 return h;
}
function v6ValidateByteAuditResult(r,job=null,head=null){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(x),keys=(x,allowed)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k)),measure=(x,extras=[])=>keys(x,["sha256","bytes",...extras])&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=20*1024*1024;
 if(!keys(r,["authority","overall","kind","path","gitCommit","sourceId","sourceVersion","representation","mime","source","git","stage","mirror","routeComparison","stageComparison","mirrorComparison","freshByteReadback","publicationAuthority","nativeBundleComplete","status","gitStatus","stageStatus","mirrorStatus","observed","nativeMirror","formatEvidence","reading"])||r.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.overall!=="PARTIAL"||r.publicationAuthority!=="NOT_ASSESSED"||r.nativeBundleComplete!==false||!["ROUTE","MIRROR"].includes(r.kind)||typeof r.path!=="string"||!r.path.startsWith("小說/")||r.path.length>1800||!blob(r.gitCommit)||!token(r.status)||typeof r.mime!=="string"||typeof r.freshByteReadback!=="boolean"||typeof r.observed!=="boolean")throw Error("V6_BYTE_AUDIT_RESULT");
 if(r.kind==="ROUTE"?(!id(r.sourceId)||!ver(r.sourceVersion)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(r.representation)||r.mirror!==null||r.mirrorComparison!==null):(r.sourceId!==null||r.sourceVersion!==null||r.representation!=="DIRECT"||r.source!==null||r.stage!==null||r.routeComparison!==null||r.stageComparison!==null))throw Error("V6_BYTE_AUDIT_RESULT_KIND");
 if(r.source!==null&&!measure(r.source)||r.git!==null&&(!measure(r.git,["blob","mode"])||!blob(r.git.blob)||!["100644","100755"].includes(r.git.mode))||r.stage!==null&&(!measure(r.stage,["objectId","version","receiptSha256","receiptMatches"])||!id(r.stage.objectId)||!ver(r.stage.version)||!hex(r.stage.receiptSha256)||typeof r.stage.receiptMatches!=="boolean")||r.mirror!==null&&(!measure(r.mirror,["objectId","version","parentId"])||!id(r.mirror.objectId)||!ver(r.mirror.version)||!id(r.mirror.parentId)))throw Error("V6_BYTE_AUDIT_RESULT_MEASUREMENT");
 function pair(c,a,b,equal,diffs){if(c===null)return true;return !!(a&&b&&[equal,...diffs].includes(c)&&(c!==equal||a.sha256===b.sha256&&a.bytes===b.bytes));}
 if(!pair(r.routeComparison,r.source,r.git,"ROUTE_BYTES_EQUAL",["ROUTE_BYTES_DIFFER","NATIVE_EXPORT_BYTES_DIFFER"])||!pair(r.stageComparison,r.source,r.stage,"STAGE_SOURCE_BYTES_EQUAL",["STAGE_SOURCE_BYTES_DIFFER","NATIVE_STAGE_EXPORT_BYTES_DIFFER"])||!pair(r.mirrorComparison,r.git,r.mirror,"MIRROR_BYTES_EQUAL",["MIRROR_BYTES_DIFFER"])||r.freshByteReadback!==!!(r.routeComparison||r.stageComparison||r.mirrorComparison)||r.freshByteReadback&&!r.observed)throw Error("V6_BYTE_AUDIT_RESULT_COMPARISON");
 if(r.nativeMirror!==undefined){
  const n=r.nativeMirror;
  if(r.kind!=="MIRROR"||r.mirror!==null||r.mirrorComparison!==null||!r.git||!r.observed||r.mirrorStatus!=="NATIVE_MIRROR_EXPORT_READ"||!["text/plain","text/markdown"].includes(r.mime)||!measure(n,["objectId","version","parentId","mime","exportMime"])||!id(n.objectId)||!ver(n.version)||!id(n.parentId)||n.mime!=="application/vnd.google-apps.document"||n.exportMime!=="text/plain"||!r.formatEvidence)throw Error("V6_BYTE_AUDIT_NATIVE_MIRROR");
 }
 if(r.formatEvidence!==undefined){
  const k=r.nativeMirror?"NATIVE_MIRROR_TEXT":r.kind==="MIRROR"&&r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&["text/plain","text/markdown"].includes(r.mime)?"WRAPPED_RAW":r.kind==="ROUTE"&&r.representation==="NATIVE_TEXT"&&r.mime==="text/plain"?"NATIVE_ROUTE_TEXT":null;
  if(!k||!r.observed||!r.git)throw Error("V6_BYTE_AUDIT_FORMAT_EVIDENCE");
  v6ValidateRepresentationEvidence(r.formatEvidence,r.git,r.nativeMirror||r.mirror||r.source,k);
 }
 v6ValidateReadingProbe50(r);
 if(job&&(r.kind!==job.kind||r.path!==(job.rep?.path||job.path)||r.sourceId!==(job.source?.id||null)||r.sourceVersion!==(job.source?.version||null)||r.representation!==(job.rep?.key||"DIRECT")||r.mime!==(job.rep?.mime||job.mime)||head&&r.gitCommit!==head||r.git&&r.git.blob!==job.gitEntry?.sha||r.stage&&r.stage.objectId!==job.stage?.objectId))throw Error("V6_BYTE_AUDIT_RESULT_JOB");
 return true;
}
function buildV6ByteAuditJournal(S,io,b){
 const scope="v6_byte_audit",binding=v6ByteAuditSeal(S,io,b),same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),index=buildV6FreshIndex(S,io,binding);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!hex(ref.sha256))throw Error("V6_BYTE_AUDIT_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>24000||io.digest(raw)!==ref.sha256)throw Error("V6_BYTE_AUDIT_RECORD_DIGEST");
  const r=JSON.parse(raw);
  if(r.schema!==1||r.binding!==binding||!Number.isSafeInteger(r.sequence)||r.sequence<1||!hex(r.jobKey)||!hex(r.policyPin)||!Number.isSafeInteger(r.observedAt)||r.observedAt<0||r.result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.result.overall!=="PARTIAL"||r.result.publicationAuthority!=="NOT_ASSESSED"||r.result.nativeBundleComplete!==false||typeof r.result.freshByteReadback!=="boolean")throw Error("V6_BYTE_AUDIT_RECORD");
  if(r.jobWitness!==undefined&&!hex(r.jobWitness))throw Error("V6_BYTE_AUDIT_WITNESS");
  v6ValidateByteAuditResult(r.result);return r;
 }
 function head(){const h=v6ByteAuditHead(S,io,b);if(h?.ref){const r=load(h.ref);if(r.sequence!==h.sequence||r.policyPin!==h.cursor.pin||![h.cursor.all,h.cursor.review].includes(r.jobKey))throw Error("V6_BYTE_AUDIT_HEAD_RECORD");}return h;}
 function init(allow,guard){
  const h=head();if(h)return false;
  if(allow!==true||guard()!==true)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");
  const n={schema:1,binding,sequence:0,cursor:null,ref:null};io.setHead(scope+"_binding",{digest:binding});io.setHead(scope,n);
  if(!same(head(),n))throw Error("V6_BYTE_AUDIT_INIT_READBACK");return true;
 }
 function prepare(jobs,pin){const prepared=v6PrepareByteAuditSelection(jobs,pin);return (seen=new Set())=>{const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");const chosen=prepared.choose(h.cursor,seen);return chosen?{...chosen,previous:h}:null;};}
 function select(jobs,pin){return prepare(jobs,pin)();}
 function record(selected,result,observedAt,guard){
  const h=head();
  if(!selected||!same(h,selected.previous)||!h||!hex(selected.job.key)||!hex(selected.cursor.pin)||![selected.cursor.all,selected.cursor.review].includes(selected.job.key)||result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||result.overall!=="PARTIAL"||result.publicationAuthority!=="NOT_ASSESSED"||result.nativeBundleComplete!==false||!Number.isSafeInteger(observedAt)||observedAt<0)throw Error("V6_BYTE_AUDIT_COMMIT_INPUT");
  v6ValidateByteAuditResult(result,selected.job,selected.job.gitHead||null);
  if(!hex(selected.job.witness))throw Error("V6_BYTE_AUDIT_JOB_WITNESS");
  if(!Number.isSafeInteger(h.sequence+1))throw Error("V6_BYTE_AUDIT_SEQUENCE");
  if(guard()!==true)return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const r={schema:1,binding,sequence:h.sequence+1,jobKey:selected.job.key,jobWitness:selected.job.witness,policyPin:selected.cursor.pin,observedAt,result,previous:h.ref};
  const raw=S.canonical(r);if(raw.length>24000)throw Error("V6_BYTE_AUDIT_RECORD_LIMIT");
  const ref={id:io.put(scope,raw),sha256:io.digest(raw)};
  if(!same(load(ref),r))throw Error("V6_BYTE_AUDIT_RECORD_READBACK");
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const indexRef=index.update(h.indexRef||null,h.sequence,r,ref);
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const n={schema:1,binding,sequence:r.sequence,cursor:selected.cursor,ref,indexRef};io.setHead(scope,n);if(!same(head(),n))throw Error("V6_BYTE_AUDIT_COMMIT_READBACK");
  return {status:"BYTE_AUDIT_RECORDED",overall:"PARTIAL",byteAudit:{sequence:n.sequence,kind:result.kind,resultStatus:result.status,freshByteReadback:result.freshByteReadback,routeComparison:result.routeComparison,stageComparison:result.stageComparison,mirrorComparison:result.mirrorComparison,stageStatus:result.stageStatus||null,gitStatus:result.gitStatus||null,mirrorStatus:result.mirrorStatus||null,formatStatus:result.formatEvidence?.status||null,nativeExportMeasured:!!result.nativeMirror}};
 }
 function latest(){const h=head();return h?.ref?{ref:h.ref,record:load(h.ref)}:null;}
 function previous(ref){const r=load(ref);if(!r.previous){if(r.sequence!==1)throw Error("V6_BYTE_AUDIT_CHAIN");return null;}const p=load(r.previous);if(p.sequence!==r.sequence-1)throw Error("V6_BYTE_AUDIT_CHAIN");return {ref:r.previous,record:p};}
 function latestFor(key){const h=head(),entry=h&&index.lookup(h.indexRef||null,h.sequence,key);if(!entry)return null;const r=load(entry.record);if(r.jobKey!==key||r.jobWitness!==entry.witness||r.policyPin!==entry.policyPin||r.sequence!==entry.sequence||r.observedAt!==entry.observedAt||r.result.kind!==entry.kind||r.result.freshByteReadback!==entry.freshByteReadback||v6FreshIndexedClass(r.result)!==entry.classification||entry.readingClass!==undefined&&entry.readingClass!==v6ReadingClass50(r.result))throw Error("V6_FRESH_INDEX_EVENT_MISMATCH");return {entry,record:r,authority:"PRIVATE_HISTORICAL_EVIDENCE_ONLY",freshReadbackNow:false};}
 function coverage(jobs,pin,denominators,guard,limit,context,witnessFor){const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");return buildV6FreshCoverage(S,io,binding,index).step(h,jobs,pin,denominators,guard,limit,context,witnessFor);}
 function coverageLatest(){const h=head(),r=buildV6FreshCoverage(S,io,binding,index).load()?.record;if(!r)return null;return {authority:"PRIVATE_HISTORICAL_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,currentCatalogRechecked:false,indexAdvanced:h?.sequence!==r.indexSequence,record:r};}
 return {init,select,prepare,record,latest,previous,latestFor,coverage,coverageLatest,head};
}

function novelV6ByteAuditLane_(cfg,budget,coverageOnly=false){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 if(cfg.byteAuditApproved!==true||cfg.auditApproved!==true)return out("BYTE_AUDIT_APPROVAL_REQUIRED");
 if(coverageOnly&&cfg.freshCoverageApproved!==true)return out("FRESH_COVERAGE_APPROVAL_REQUIRED");
 const batchLimit=coverageOnly?1:v6ByteAuditBatchLimit(cfg);
 if(!b.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_BYTE_AUDIT_BINDINGS");
 const limit=Math.min(20*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_BYTE_AUDIT_BUDGET");
 const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=buildV6ByteAuditJournal(S,store,b.placement),name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 let held=false;
 return store.lock(()=>{held=true;try{
  const configCurrent=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
  if(!configCurrent())return out("BYTE_AUDIT_INPUT_CHANGED");
  if(journal.init(cfg.byteAuditInitialize===true,configCurrent))return out("BYTE_AUDIT_STORE_INITIALIZED");
  const table=novelV6FixedControl_(name,budget,()=>held),route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),excluded=v6RuntimeExcludedIds(b,inv,props);
  if(git.head()!==head)return out("BYTE_AUDIT_INPUT_CHANGED");
  const pin=store.digest(S.canonical(["V6_FRESH_POLICY_V1",cfg,inv,table.digest,route.seal,maxBytes,[...excluded].sort()])),catalogPin=v6FreshCatalogPin(S,store,snap.catalogIdentity,pin,head),reusePin=cfg.freshCatalogEnabled===true&&cfg.freshCatalogShardIdentityEnabled===true?v6FreshCatalogReusePin(S,store,snap.catalogIdentity,pin,head,snap.inventoryShards):catalogPin;
  const guard=()=>{
   budget.check();if(!configCurrent())return false;
   const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return git.head()===head;
  };
  let deltaMetrics=null;
  const buildCatalog=()=>{
   let tree,core=createRuleCore(),format=createV6FormatPolicy(),memo=null,routeStore=null,routePrior=null,routePin=null,treeStore=null,treePrior=null,treePin=null,delta=null,shardDiff=null,affected=null;
   if(cfg.freshDeltaCatalogEnabled===true){
    const ttl=cfg.freshDeltaCatalogMaxAgeMs===undefined?21600000:cfg.freshDeltaCatalogMaxAgeMs,now=Date.now(),binding=v6ByteAuditSeal(S,store,b.placement);
    const maxChanged=cfg.freshDeltaGitMaxChangedTrees===undefined?24:cfg.freshDeltaGitMaxChangedTrees;
    treePin=store.digest(S.canonical(["V6_DELTA_GIT_V1",pin]));
    treeStore=buildV6DeltaGitTreeStore(S,store,binding);treePrior=treeStore.load(treePin,now,ttl);
    delta=v6ResolveDeltaGitTree(nsGh_,head,treePrior.tree,maxChanged);tree=delta.tree;
    routePin=v6DeltaRoutePolicyPin(S,store,snap,pin);
    routeStore=buildV6DeltaRouteStore(S,store,binding);routePrior=routeStore.load(routePin,now,ttl);
    if(cfg.freshDeltaShardEnabled===true&&routePrior.inventory){
     const maxBuckets=cfg.freshDeltaMaxChangedBuckets===undefined?4:cfg.freshDeltaMaxChangedBuckets,maxIds=cfg.freshDeltaMaxAffectedIds===undefined?2048:cfg.freshDeltaMaxAffectedIds;
     if(!Number.isSafeInteger(maxBuckets)||maxBuckets<1||maxBuckets>16||!Number.isSafeInteger(maxIds)||maxIds<1||maxIds>200000)throw Error("V6_DELTA_SHARD_LIMIT");
     shardDiff=snap.diffInventory(routePrior.inventory,maxBuckets,maxIds);
     affected=v6DeltaAffectedIds(snap.ledger.rows,shardDiff,maxIds);
    }
    memo=createV6DeltaRouteMemo(S,store,core,format,route.table,routePrior.rows,affected,cfg.freshDeltaShardEnabled===true&&cfg.freshDeltaCandidateReuseEnabled===true);core=memo.core;format=memo.format;
   }else tree=novelV6ReadingTreeAt_(head);
   const context={memo};
   const planner=createV6LibraryAudit(core,format),input={snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded};
   const plan=cfg.freshCandidateProjectionEnabled===true?planner.candidatePlan(input,context):planner.plan(input,context);
   const jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded,context).map(j=>({...j,key:store.digest(j.key),gitHead:head}));
   const catalog=v6FreshCatalogFromPlan(plan,jobs);
   if(memo){
    const a=routeStore.publish(routePrior,routePin,memo.rows(),guard,cfg.freshDeltaShardEnabled===true?snap.catalogIdentity.inventory:null);if(a.status==="INPUT_CHANGED")return null;
    const t=treeStore.publish(treePrior,treePin,tree,guard);if(t.status==="INPUT_CHANGED")return null;
    deltaMetrics={...memo.stats,routeCache:a.status,routeBuckets:a.writtenBuckets,candidateOmittedBuckets:a.candidateOmittedBuckets||0,candidateOmittedRows:a.candidateOmittedRows||0,gitCache:t.status,gitBuckets:t.writtenBuckets,gitStatus:delta.status,changedPaths:delta.changedPaths,changedTreeReads:delta.changedTreeReads,reusedSubtrees:delta.reusedSubtrees,shardStatus:shardDiff?(affected?"DELTA":"FULL_FALLBACK"):"NOT_USED",changedBuckets:shardDiff?.changedBuckets||0,affectedIds:affected?.size||0};
   }
   deltaMetrics={...(deltaMetrics||{}),reportRows:plan.rows.length,metadataRows:plan.metadataRows??plan.rows.length,reportMode:plan.projection||"FULL"};
   return catalog;
  };
  const cache=cfg.freshCatalogEnabled===true?buildV6FreshCatalog(S,store,v6ByteAuditSeal(S,store,b.placement)):null;
  let catalog,catalogStatus="DISABLED";
  if(cache){
   const ttl=cfg.freshCatalogMaxAgeMs===undefined?21600000:cfg.freshCatalogMaxAgeMs,now=Date.now(),prior=cache.load(reusePin,head,now,ttl);
   if(prior.status==="HIT"){catalog=prior.catalog;catalogStatus="HIT";}
   else{
    catalog=buildCatalog();if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
    const published=cache.publish(prior.previous,reusePin,head,now,catalog,guard);
    if(published.status==="CATALOG_INPUT_CHANGED")return out("BYTE_AUDIT_INPUT_CHANGED");
    catalogStatus=published.status;
   }
  }else catalog=buildCatalog();
  if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
  const jobs=catalog.rows.map(x=>x.job),byPath=new Map(catalog.rows.filter(x=>x.job.kind==="MIRROR").map(x=>[x.job.path,x.report])),witnessFor=j=>v6FreshJobWitness(S,store,j,snap,byPath.get(j.path),head,pin);
  if(coverageOnly){
   const context={gitCommit:head,inventoryEpoch:snap.ledger.epoch,metadataSnapshotDigest:catalogPin};
   const buckets=cfg.freshCoverageBucketsPerStep===undefined?16:cfg.freshCoverageBucketsPerStep;
   if(!Number.isSafeInteger(buckets)||buckets<1||buckets>16)throw Error("V6_FRESH_COVERAGE_BATCH");
   return {...journal.coverage(jobs,pin,catalog.denominators,guard,buckets,context,witnessFor),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
  }
  if(!jobs.length)return {...out("NO_APPROVED_BYTE_AUDIT_JOBS"),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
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
  const env={canonical:S.canonical,maxBytes,check:()=>budget.check(),writerId:cfg.writerId,privateFolderId:b.transfer.folderId,digestBytes:privateIO.digestBytes,head:git.head,authorized:guard,sourceMeta:id=>privateIO.meta(id,true),ownerOnly,readSource:(m,rep)=>privateIO.readSource(m,rep,{...b.transfer,maxBytes}),privateBindingValid:()=>privateIO.checkBinding(b.transfer),readStage:id=>privateIO.readPrivate(id,{...b.transfer,maxBytes}),locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,locateMirror,readMirror:mirrorIO.readDestination,...(cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
  const measure=job=>{
  let result;
  try{result=verifyV6FreshBytes(env,job,head);}
  catch(e){if(e?.v5Deferred)throw e;if(!guard())return null;result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path:job.rep?.path||job.path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,status:"BYTE_AUDIT_READ_REVIEW",observed:false};}
  if(/CHANGED$/.test(result.status)||!v6FreshMeasuredIdentityMatches(job,snap,byPath.get(job.path),result))return null;
  return result;
  };
  return {...v6RunByteAuditBatch(journal,jobs,pin,batchLimit,{reserve:()=>budget.reserve({fetch:30,drive:30,blob:9},12000),measure,witnessFor,now:()=>Date.now(),guard}),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
 }finally{held=false;}});
}
function novelV6FreshEvidenceLatest(jobKey){return novelV6ByteAuditRead_(j=>j.latestFor(jobKey));}
function novelV6FreshCoverageLatest(){return novelV6ByteAuditRead_((j,cfg)=>{if(cfg.freshCoverageApproved!==true)throw Error("V6_FRESH_COVERAGE_AUTHORITY");return j.coverageLatest();});}
function novelV6FreshCoverageStep(){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.bootstrapApproved===true||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||cfg.freshCoverageApproved!==true||novelV5ActiveBudget_)throw Error("V6_FRESH_COVERAGE_AUTHORITY");
 const retry="NOVEL_V6_FRESH_COVERAGE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 novelV5ActiveBudget_=budget;try{return novelV6ByteAuditLane_(cfg,budget,true);}finally{novelV5ActiveBudget_=null;}
}
function novelV6ByteAuditLatest(){return novelV6ByteAuditRead_(j=>j.latest());}
function novelV6ByteAuditPrevious(ref){return novelV6ByteAuditRead_(j=>j.previous(ref));}
function novelV6ByteAuditRead_(read){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_BYTE_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_BYTE_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;try{const io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId);return io.lock(()=>read(buildV6ByteAuditJournal(NovelV5Store,io,b),cfg));}
 finally{novelV5ActiveBudget_=null;}
}

function testV6FreshByteAudit(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),sha="c".repeat(64),path="小說/Test/章節/原稿.txt",raw=[0,255,13,10],dg=bytes=>{let h=2166136261;for(const x of bytes)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const meta=(id,name,parent,version="1",mime="text/plain",tags={})=>({id,name,parents:[parent],version,mime,size:"4",ownedByMe:true,shared:false,trashed:false,canDownload:true,appProperties:tags,driveId:undefined});
 const src=meta("doc","原稿.txt","src","7"),stage=meta("stage","raw.txt","private","1","text/plain",{novelV6Intent:sha,novelV6Writer:"writer"}),dest=meta("mirror","原稿.txt","folder"),rep={key:"RAW",path,mime:"text/plain",method:"DOWNLOAD"},entry={path,type:"blob",mode:"100644",sha:blob,size:4},receipt={objectId:"stage",destinationVersion:"1",name:"raw.txt",mime:"text/plain",key:sha,bytes:4,sha256:dg(raw)};
 function fixture(){
  const f={head,approved:true,src:{...src},stage:{...stage},dest:{...dest},raw:raw.slice(),stageBytes:raw.slice(),gitBytes:raw.slice(),mirrorBytes:raw.slice(),sourceReads:0,stageReads:0,gitReads:0,mirrorReads:0,permission:true,stagePermission:true,locStatus:"EXISTS",binding:true,gitPresent:true};
  f.route={kind:"ROUTE",source:{id:"doc",version:"7",name:src.name,mime:src.mime,parents:["src"],size:"4"},rep,stage:receipt,gitEntry:entry};
  f.mirror={kind:"MIRROR",path,mime:"text/plain",gitEntry:entry};
  f.env={canonical:S.canonical,maxBytes:1024,writerId:"writer",privateFolderId:"private",digestBytes:dg,head:()=>f.head,authorized:()=>f.approved,sourceMeta:k=>k==="doc"?f.src:f.stage,ownerOnly:k=>f.permission&&(k!=="stage"||f.stagePermission),readSource:()=>{f.sourceReads++;return f.raw;},privateBindingValid:()=>f.binding,readStage:()=>{f.stageReads++;return {meta:f.stage,bytes:f.stageBytes};},locateGit:(c,p)=>f.gitPresent?{commit:c,path:p,blob,mode:"100644",bytes:4}:null,readGit:()=>{f.gitReads++;return f.gitBytes;},gitBlob:()=>blob,locateMirror:()=>f.locStatus==="EXISTS"?{status:"EXISTS",parentId:"folder",meta:f.dest}:{status:f.locStatus},readMirror:()=>{f.mirrorReads++;return {meta:f.dest,bytes:f.mirrorBytes};}};
  f.run=(j=f.route)=>verifyV6FreshBytes(f.env,j,head);return f;
 }
 let f=fixture(),r=f.run();
 ok("fresh route bytes and private stage bytes equal independently",r.routeComparison==="ROUTE_BYTES_EQUAL"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage.receiptMatches&&r.freshByteReadback&&r.nativeBundleComplete===false&&r.overall==="PARTIAL"&&f.sourceReads===1&&f.gitReads===1&&f.stageReads===1);
 f=fixture();f.gitBytes=[0,254,13,10];r=f.run();ok("equal length different raw bytes detected",r.routeComparison==="ROUTE_BYTES_DIFFER"&&r.source.sha256!==r.git.sha256&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL");
 f=fixture();f.stageBytes=[0,253,13,10];r=f.run();ok("tampered stage differs despite matching metadata",r.stageStatus==="STAGE_RECEIPT_BYTES_DIFFER"&&r.stageComparison==="STAGE_SOURCE_BYTES_DIFFER"&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stage.version="2";r=f.run();ok("modified stage version never downloaded as original receipt",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stagePermission=false;r=f.run();ok("stage permission checked before any stage download",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0);
 f=fixture();f.permission=false;r=f.run();ok("source permission checked before download",r.status==="BYTE_AUDIT_SOURCE_PERMISSION_REVIEW"&&f.sourceReads===0&&!r.freshByteReadback);
 f=fixture();f.src.version="8";ok("source version mismatch no download",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.sourceReads===0);
 f=fixture();f.approved=false;ok("revocation blocks all reads",f.run().status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&f.sourceReads===0&&f.gitReads===0);
 f=fixture();f.env.readSource=()=>{f.src={...f.src,version:"8"};return raw;};ok("source changes during read discard all measurements",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.gitReads===0);
 f=fixture();f.env.readGit=()=>{f.head="d".repeat(40);return raw;};r=f.run();ok("branch advances during read discard comparisons and hashes",r.status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&r.source===null&&r.git===null&&!r.freshByteReadback);
 f=fixture();f.env.gitBlob=()=>"d".repeat(40);ok("invalid Git blob content rejected",fails(()=>f.run()));
 f=fixture();f.gitPresent=false;r=f.run({...f.route,gitEntry:null});ok("missing destination has measured source not fabricated equality",r.gitStatus==="GIT_DESTINATION_NOT_OBSERVED"&&r.routeComparison===null&&r.git===null);
 f=fixture();f.env.maxBytes=3;r=f.run();ok("oversized raw source rejected before download",r.status==="BYTE_AUDIT_SIZE_REVIEW"&&f.sourceReads===0);
 f=fixture();f.src.mime="application/vnd.google-apps.document";f.gitBytes=[0,253,13,10];r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native re-export mismatch separate from raw corruption",r.routeComparison==="NATIVE_EXPORT_BYTES_DIFFER"&&r.nativeBundleComplete===false);
 f=fixture();r=f.run(f.mirror);ok("fresh Git and unique mirror exact bytes equal",r.mirrorComparison==="MIRROR_BYTES_EQUAL"&&f.mirrorReads===1&&r.mirror.objectId==="mirror");
 f=fixture();f.mirrorBytes=[0,253,13,10];ok("mirror difference independent from source route",f.run(f.mirror).mirrorComparison==="MIRROR_BYTES_DIFFER");
 f=fixture();f.locStatus="DESTINATION_COLLISION";r=f.run(f.mirror);ok("duplicate mirror path no ambiguous download",r.mirrorStatus==="DESTINATION_COLLISION"&&f.mirrorReads===0&&!r.freshByteReadback);
 f=fixture();f.env.readMirror=()=>{const before=f.dest;f.dest={...before,version:"2"};return {meta:before,bytes:raw};};r=f.run(f.mirror);ok("mirror version changes during read no proof",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&!r.freshByteReadback&&r.git===null);
 f=fixture();f.raw=[0,-1,13,10];ok("signed Apps Script bytes and unsigned Git bytes compare identically",f.run().routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>raw; r=f.run(f.mirror);ok("native mirror export kept separate from raw receipt",r.nativeMirror?.objectId==="mirror"&&r.mirror===null&&r.mirrorComparison===null&&!r.freshByteReadback&&r.formatEvidence.status==="NATIVE_UTF8_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.dest.mime="application/vnd.google-apps.document";r=f.run(f.mirror);ok("native mirror without explicit export scope remains review",r.nativeMirror===undefined&&f.mirrorReads===0);
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.permission=false;let nr=0;f.env.readNativeMirror=()=>{nr++;return raw;};r=f.run(f.mirror);ok("native mirror permission before export",nr===0&&r.mirrorStatus==="NATIVE_MIRROR_PERMISSION_REVIEW");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>{f.dest={...f.dest,version:"2"};return raw;};r=f.run(f.mirror);ok("native export race discards measurements",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&r.nativeMirror===undefined&&r.formatEvidence===undefined);
 f=fixture();f.mirrorBytes=[1,2,3,4];r=f.run(f.mirror);ok("raw mismatch has independent wrapper diagnostic",r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&r.formatEvidence.status==="WRAPPER_HEADER_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.src.mime="application/vnd.google-apps.document";r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native route text result remains export diagnostic",r.formatEvidence.kind==="NATIVE_ROUTE_TEXT"&&r.nativeBundleComplete===false&&v6ValidateByteAuditResult(r));
 ok("format evidence cannot fabricate raw equality or authority",fails(()=>v6ValidateByteAuditResult({...r,formatEvidence:{...r.formatEvidence,repairApproved:true}})));
  const v=fixture().run();ok("actual readback result satisfies persisted witness schema",v6ValidateByteAuditResult(v));
 ok("receipt validation rejects fabricated equality or raw payload",fails(()=>v6ValidateByteAuditResult({...v,source:{...v.source,raw}}))&&fails(()=>v6ValidateByteAuditResult({...v,source:null}))&&fails(()=>v6ValidateByteAuditResult({...v,git:{...v.git,sha256:"f".repeat(64)}})));

 const large=12120030;
 f=fixture();f.env.maxBytes=20*1024*1024;f.gitBytes=new Uint8Array(large);f.mirrorBytes=new Uint8Array(large);f.gitBytes[large-1]=255;f.mirrorBytes[large-1]=255;
 f.dest.size=String(large);f.mirror.gitEntry={...entry,size:large};f.env.locateGit=(c,p)=>({commit:c,path:p,blob,mode:"100644",bytes:large});
 r=f.run(f.mirror);ok("real largest Git size raw mirror audit no reading claim",r.mirrorComparison==="MIRROR_BYTES_EQUAL"&&r.git.bytes===large&&r.mirror.bytes===large&&r.reading===undefined&&r.formatEvidence===undefined&&v6ValidateByteAuditResult(r));
 f.mirrorBytes[large-1]=254;r=f.run(f.mirror);ok("large differing tail detected without wrapper analysis",r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&r.git.sha256!==r.mirror.sha256&&r.formatEvidence===undefined&&v6ValidateByteAuditResult(r));
 f=fixture();f.env.maxBytes=20*1024*1024;f.raw=new Uint8Array(large);f.stageBytes=new Uint8Array(large);f.gitBytes=new Uint8Array(large);f.raw[large-1]=255;f.stageBytes[large-1]=255;f.gitBytes[large-1]=255;f.src.size=String(large);f.stage.size=String(large);f.route.source.size=String(large);f.route.stage={...receipt,bytes:large,sha256:dg(f.raw)};f.route.gitEntry={...entry,size:large};f.env.locateGit=(c,p)=>({commit:c,path:p,blob,mode:"100644",bytes:large});
 r=f.run();ok("large raw route and stage independently measured",r.routeComparison==="ROUTE_BYTES_EQUAL"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage.receiptMatches&&v6ValidateByteAuditResult(r));
 f=fixture();f.env.maxBytes=20*1024*1024;f.src.size=String(20*1024*1024+1);f.route.source.size=f.src.size;r=f.run();ok("above full raw budget held before transfer",r.status==="BYTE_AUDIT_SIZE_REVIEW"&&f.sourceReads===0);

 return out;
}
function testV6ByteAuditJournal(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",journalFolderId:"pj"},pin="a".repeat(64),path="小說/Test/原稿.txt",gitHead="f".repeat(40),body={sha256:"c".repeat(64),bytes:4},job={kind:"ROUTE",source:{id:"doc",version:"1"},rep:{key:"RAW",path,mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead,witness:"9".repeat(64)},jobs=[{...job,key:"b".repeat(64),priority:0},{...job,key:"c".repeat(64),priority:0},{...job,key:"d".repeat(64),priority:1}],result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path,gitCommit:gitHead,sourceId:"doc",sourceVersion:"1",representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true};
 function fixture(){const f={h:new Map(),o:new Map(),seq:0};f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};f.open=()=>buildV6ByteAuditJournal(S,f.io,b);f.step=()=>{const j=f.open();return j.record(j.select(jobs,pin),result,1000,()=>true);};return f;}
 let f=fixture(),j=f.open();ok("explicit initialization required",fails(()=>j.init(false,()=>true)));
 ok("seal before first private record",j.init(true,()=>true)&&f.seq===0&&j.latest()===null);
 let selected=j.select(jobs,pin);ok("review priority first",selected.job.key===jobs[0].key);
 ok("journal refuses evidence for a different source or Git head",fails(()=>j.record(selected,{...result,sourceId:"other"},1000,()=>true))&&fails(()=>j.record(selected,{...result,gitCommit:"e".repeat(40)},1000,()=>true))&&f.seq===0);
 ok("observation committed with cursor",j.record(selected,result,1000,()=>true).byteAudit.sequence===1&&j.latest().record.result.freshByteReadback===true);
 ok("latest by job reads durable witness",f.open().latestFor(jobs[0].key).record.jobWitness===job.witness&&f.open().latestFor(jobs[1].key)===null);
 ok("cursor resumes after new invocation",f.open().select(jobs,pin).job.key===jobs[1].key);
 let first=j.latest();f.step();ok("historical chain readback",j.previous(j.latest().ref).ref.id===first.ref.id&&j.previous(first.ref)===null);
 ok("stale selection cannot advance",fails(()=>j.record(selected,result,1000,()=>true)));
 let cursor=null,seen=new Set();for(let i=0;i<12;i++){const x=v6ByteAuditSelect(jobs,cursor,pin);cursor=x.cursor;seen.add(x.job.key);}ok("regular fairness reaches matching candidates despite review backlog",seen.size===3);
 ok("changed policy resets scheduling cursor",v6ByteAuditSelect(jobs,cursor,"e".repeat(64)).cursor.dispatches===1);
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let calls=0;ok("lost authority after evidence write leaves cursor unchanged",j.record(selected,result,1000,()=>++calls===1).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&f.seq===1);
 f.step();const h=j.latest();f.o.set(h.ref.id,"changed");ok("tampered evidence blocks subsequent selection",fails(()=>j.select(jobs,pin)));
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let n=0;ok("index objects orphaned if authority changes before joint publication",j.record(selected,result,1000,()=>++n<3).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&j.latestFor(jobs[0].key)===null&&f.seq===3);
 f=fixture();j=f.open();j.init(true,()=>true);f.step();const oldHead=f.h.get("v6_byte_audit");delete oldHead.indexRef;ok("old schema head remains readable without asserting indexed history",j.latest().record.sequence===1&&j.latestFor(jobs[0].key)===null);
 f.step();ok("new index starts after legacy history without inventing previous proof",j.latest().record.sequence===2&&j.latestFor(jobs[0].key)===null&&j.latestFor(jobs[1].key).record.sequence===2);
 f=fixture();j=f.open();j.init(true,()=>true);f.h.delete("v6_byte_audit_binding");ok("partial seal rejected",fails(()=>j.select(jobs,pin)));
 return out;
}

function testV6ByteAuditBatch(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},same=(a,b)=>S.canonical(a)===S.canonical(b),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},pin="a".repeat(64),head="f".repeat(40),b={writerId:"writer",rootId:"root",journalFolderId:"pj"},body={sha256:"c".repeat(64),bytes:4};
 const jobs=Array.from({length:6},(_,i)=>({kind:"ROUTE",key:(i+1).toString(16).repeat(64),priority:i<2?0:1,source:{id:"doc"+i,version:"1"},rep:{key:"RAW",path:"小說/Test/原稿"+i+".txt",mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead:head}));
 const measure=job=>({authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path:job.rep.path,gitCommit:job.gitHead,sourceId:job.source.id,sourceVersion:job.source.version,representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true});
 function fixture(){
  const f={h:new Map(),o:new Map(),seq:0,measures:[],reserves:0,guardCalls:0,prepared:0,now:1000};
  f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};
  f.open=()=>{const j=buildV6ByteAuditJournal(S,f.io,b);return {...j,prepare:(...args)=>{f.prepared++;return j.prepare(...args)}}};
  f.open().init(true,()=>true);
  f.env={reserve:()=>{f.reserves++},measure:j=>{f.measures.push(j.key);return measure(j)},now:()=>++f.now,witnessFor:j=>digest(j.key+j.source.version),guard:()=>{f.guardCalls++;return true}};
  f.run=(n=4,list=jobs,p=pin)=>v6RunByteAuditBatch(f.open(),list,p,n,f.env);return f;
 }
 function oldChoose(jobs,prior,pin){
  const by=new Map(jobs.map(j=>[j.key,j])),keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null},lane=state.dispatches%4===3||!review.length?"all":"review",pool=lane==="all"?keys:review,k=pool.find(k=>state[lane]===null||k>state[lane])||pool[0];
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }
 let cursor=null;for(let i=0;i<100;i++){const a=oldChoose(jobs,cursor,pin),b=v6ByteAuditSelect(jobs,cursor,pin);if(!same(a,b))throw Error("single selector regression");cursor=b.cursor;}
 ok("single-job selector equals old fairness over 100 dispatches",true);
 const allReview=Array.from({length:354},(_,i)=>({key:i.toString(16).padStart(64,"0"),priority:0})),allSelection=v6PrepareByteAuditSelection(allReview,pin);
 let allCursor=null;const visited=new Set();for(let i=0;i<allReview.length;i++){const x=allSelection.choose(allCursor);if(visited.has(x.job.key))throw Error("repeated homogeneous backlog");visited.add(x.job.key);allCursor=x.cursor;}
 ok("homogeneous review backlog visits all 354 distinct jobs before wrap",visited.size===354&&allCursor.dispatches===354&&allCursor.all===null&&allSelection.choose(allCursor).job.key===allReview[0].key);

 ok("single-job default and bounded explicit batch limit",v6ByteAuditBatchLimit({})===1&&v6ByteAuditBatchLimit({byteAuditBatchSize:8})===8&&[0,9,1.5,"4",null].every(n=>fails(()=>v6ByteAuditBatchLimit({byteAuditBatchSize:n}))));
 let f=fixture(),r=f.run(4);ok("four unique jobs selected from one prepared catalog",r.byteBatch.committed===4&&r.byteBatch.attempted===4&&r.byteBatch.measured===4&&new Set(f.measures).size===4&&f.prepared===1&&f.reserves===4);
 ok("batch preserves per-record sequence and durable cursor",r.byteBatch.firstSequence===1&&r.byteBatch.lastSequence===4&&f.open().head().sequence===4&&f.open().head().cursor.dispatches===4&&f.guardCalls===12);
 const index=f.open();ok("all four records independently indexed",f.measures.every(k=>index.latestFor(k)?.record.jobKey===k));
 let chain=[],entry=index.latest();while(entry){chain.push(entry.record.sequence);entry=index.previous(entry.ref)}
 ok("history chain preserved across entire batch",same(chain,[4,3,2,1]));
 f=fixture();r=f.run(8,jobs.slice(0,2));ok("small pool stops without repeated measurement",r.byteBatch.committed===2&&r.byteBatch.stop==="ALL_CANDIDATES_VISITED"&&new Set(f.measures).size===2);
 f=fixture();r=f.run(4,[]);ok("empty pool no reservation or measurement",r.status==="NO_APPROVED_BYTE_AUDIT_JOBS"&&r.byteBatch.committed===0&&f.reserves===0&&f.measures.length===0);
 f=fixture();const initial=f.env.measure;f.env.measure=j=>f.measures.length===2?null:initial(j);r=f.run();ok("input change on third work preserves first two only",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===2&&r.byteBatch.attempted===3&&f.open().head().sequence===2);
 const pending=f.open().select(jobs,pin).job.key;f.env.measure=initial;r=f.run(1);ok("restart resumes persistent cursor without losing interrupted job",r.byteBatch.firstSequence===3&&f.measures[2]===pending&&f.open().head().sequence===3);
 f=fixture();let n=0;f.env.reserve=()=>{if(++n===3){const e=Error("budget");e.v5Deferred=true;throw e;}};r=f.run();ok("reserve exhaustion stops before third measurement",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.byteBatch.attempted===2&&r.byteBatch.committed===2&&f.measures.length===2);
 f=fixture();f.env.measure=j=>{if(f.measures.length===1){const e=Error("rate");e.v5Deferred=true;e.retryAt=9000;throw e;}f.measures.push(j.key);return measure(j);};r=f.run();ok("provider cooldown after first record preserved",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.retryAt===9000&&r.byteBatch.committed===1&&r.byteBatch.attempted===2);
 f=fixture();f.env.reserve=()=>{const e=Error("budget");e.v5Deferred=true;throw e;};ok("first job budget deferral retains old scheduler exception semantics",fails(()=>f.run())&&f.open().head().sequence===0);
 f=fixture();f.env.guard=()=>++f.guardCalls<6;r=f.run();ok("revocation after second index object write cannot publish second head",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===1&&f.open().head().sequence===1&&f.seq===6);
 f=fixture();const put=f.io.put;f.io.put=(scope,raw)=>{if(f.seq===3)throw Error("uncertain storage");return put(scope,raw);};r=f.run();ok("unexpected publication error halts rather than retries",r.status==="BYTE_AUDIT_BATCH_REVIEW_REQUIRED"&&r.byteBatch.committed===1&&r.byteBatch.attempted===2&&f.open().head().sequence===1);
 f=fixture();f.env.measure=j=>({...measure(j),source:null,git:null,routeComparison:null,freshByteReadback:false,observed:false,status:"BYTE_AUDIT_READ_REVIEW"});r=f.run(2);ok("review outcomes indexed separately from measured ones",r.byteBatch.committed===2&&r.byteBatch.reviewed===2&&r.byteBatch.measured===0);
 f=fixture();r=f.run(1);const previous=f.open().head();r=f.run(1,jobs,"e".repeat(64));ok("changed policy restarts scheduling but preserves historical sequence",f.open().head().cursor.dispatches===1&&f.open().head().sequence===previous.sequence+1&&r.byteBatch.firstSequence===2);
 f=fixture();ok("duplicate catalog rejected before any measurement",fails(()=>f.run(4,[jobs[0],jobs[0]]))&&f.measures.length===0);
 f=fixture();r=f.run(4);ok("summary contains no source path ID or witness",!JSON.stringify(r).includes("小說/")&&!JSON.stringify(r).includes("doc0")&&!JSON.stringify(r).includes("witness"));
 return out;
}

function testV6ByteAuditCandidates(S,core,format){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),folder="小說/Test/01_章節/GEMINI_120章起",path=folder+"/121_章_Gemini版.txt",route={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:folder,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:1,rules:[route]},b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}]},bindings={placement:b,transfer:{writerId:"writer",rootId:"root",folderId:"raw"},git:{maxBytes:1024}},owner={ownedByMe:true,shared:false,trashed:false,size:"4",tags:{}},f=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",version:"1",epoch:"e",originMeta:owner}),source={id:"doc",name:"121_章.txt",parents:["src"],mime:"text/plain",version:"7",epoch:"e",originMeta:owner},explicit={lane:"DRIVE",sourceId:"doc",sourceName:source.name,sourceParentId:"src",representation:"RAW",privateApproved:true,publicPlacementRequested:false},m={lane:"MIRROR",path,mime:"text/plain",privateMirrorApproved:true},autoDrive=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],autoMirror=[{prefix:folder,privateMirrorApproved:true,versionArchiveApproved:false,extensions:["txt"]}];
 function fixture(){
  const rows={src:f("src","Gemini","root"),mirror:f("mirror","小說","root"),doc:{...source}},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},snapshot={ledger,binding:b,observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},tree={truncated:false,tree:[{path,type:"blob",mode:"100644",sha:blob,size:4}]},table={schema:1,revision:1,ownerApproved:true,jobs:[]};
  return {snapshot,tree,table,excluded:["raw","mirror","pj"]};
 }
 function run(x){const plan=createV6LibraryAudit(core,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded);}
 let x=fixture();ok("routing and audit report do not grant content read",run(x).length===0);
 x.table.jobs=[explicit,m];let p=run(x);ok("approved exact source and mirror independently scheduled",p.length===2&&p.some(j=>j.kind==="ROUTE"&&j.rep.path===path&&j.source.version==="7")&&p.some(j=>j.kind==="MIRROR"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;ok("approved automatic scopes discover eligible source and mirror",run(x).length===2);
 x.table.jobs=[{...explicit,privateApproved:false},{...m,privateMirrorApproved:false}];ok("explicit denial overrides automatic grants",run(x).length===0);
 x.table.jobs=[{...explicit,privateOnly:true}];ok("private-only grant never becomes public route comparison",run(x).every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.jobs=[{...explicit,sourceName:"舊名.txt"}];ok("stale source name prevents read",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};ok("shared ancestor excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.excluded.push("src");ok("control ancestry excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};ok("ambiguous chapter claim excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit,explicit];ok("duplicate approvals fail closed",fails(()=>run(x)));
 x=fixture();x.table.jobs=[explicit];x.tree.tree=[];ok("approved source with missing Git still eligible for measurement",run(x)[0].gitEntry===null);
 x=fixture();x.table.jobs=[{...m,path:"小說/Test/衍生閱讀/原件.txt.md"}];x.tree.tree=[{path:x.table.jobs[0].path,type:"blob",mode:"100644",sha:blob,size:4}];ok("derived reading path not used as source mirror target",run(x).length===0);
 // Run the production plan and candidate generation through the delta wrappers,
 // and independently compare every report row and job against the base functions.
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},full=(x,cc=core,ff=format)=>{const plan=createV6LibraryAudit(cc,ff).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return {plan,jobs:v6ByteAuditCandidates(cc,ff,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded)};};
 const compare=(x,prior)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior),delta=full(x,memo.core,memo.format),base=full(x);if(S.canonical(delta)!==S.canonical(base))throw Error("delta catalog diverged from full");return {memo,...delta};};
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 let cold=compare(x,{});ok("delta full-plan and candidate cold equivalence",cold.jobs.length===2&&cold.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc.version="8";let warm=compare(x,cold.memo.rows());ok("changed Drive source version survives exact catalog comparison",warm.jobs.some(j=>j.kind==="ROUTE"&&j.source.version==="8")&&warm.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="c".repeat(40);let gitDelta=compare(x,warm.memo.rows());ok("Git blob change recomputes current candidate while reusing Drive resolution",gitDelta.jobs.every(j=>j.gitEntry.sha==="c".repeat(40))&&gitDelta.memo.stats.routeComputed===0);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};let collision=compare(x,gitDelta.memo.rows());ok("new conflicting chapter invalidates unchanged candidate globally",collision.jobs.every(j=>j.kind!=="ROUTE")&&collision.memo.stats.routeReused>=1);
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.doc.originMeta={...owner,shared:true};let permission=compare(x,collision.memo.rows());ok("permission change excludes source in complete candidate generation",permission.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;const many=x.snapshot.ledger.rows;delete many.doc;
 for(let i=0;i<1000;i++){const id="doc"+i;many[id]={...source,id,name:String(120+i)+"_章.txt"};}
 cold=compare(x,{});x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="8";warm=compare(x,cold.memo.rows());
 ok("1000-file catalog recomputes one route and one format, full result equal",cold.jobs.length===1000&&warm.jobs.length===1000&&warm.memo.stats.routeComputed===1&&warm.memo.stats.routeReused===999&&warm.memo.stats.formatComputed===1&&warm.memo.stats.formatReused===999);
 const shard=(x,prior,affected)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior,affected,true),context={memo},plan=createV6LibraryAudit(memo.core,memo.format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},context),jobs=v6ByteAuditCandidates(memo.core,memo.format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded,context);if(S.canonical({plan,jobs})!==S.canonical(full(x)))throw Error("shard candidate differs from independent full");return {memo,plan,jobs};};
 cold=shard(x,{},null);ok("cold shard candidate cache seeded from complete independent plan",cold.memo.stats.candidateComputed===1000);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="9";
 let affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["doc500"]},2048);
 warm=shard(x,cold.memo.rows(),affected);
 ok("single changed source reuses 999 route and candidate computations",warm.memo.stats.shardReused===999&&warm.memo.stats.routeComputed===1&&warm.memo.stats.candidateReused===999&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="d".repeat(40);
 let g=shard(x,warm.memo.rows(),new Set());ok("changed Git entry invalidates one otherwise unchanged positive candidate",g.memo.stats.candidateReused===999&&g.memo.stats.candidateComputed===1&&g.jobs.find(j=>j.source?.id==="doc1").gitEntry.sha==="d".repeat(40));
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.duplicate={...source,id:"duplicate",name:"121_重複.txt"};
 let c=shard(x,g.memo.rows(),new Set(["duplicate"]));
 ok("new chapter collision drops previous untouched candidate and never persists stale positive",c.jobs.length===999&&!c.jobs.some(j=>j.source?.id==="doc1")&&!c.memo.rows().doc1.candidates);
 delete x.snapshot.ledger.rows.duplicate;let resolved=shard(x,c.memo.rows(),new Set(["duplicate"]));
 ok("removed competing source recomputes restored candidate",resolved.jobs.length===1000&&resolved.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};
 affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["src"]},2048);
 let revoked=shard(x,resolved.memo.rows(),affected);ok("ancestor sharing invalidates all descendants without positive reuse",revoked.jobs.length===0&&revoked.memo.stats.candidateReused===0);
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 cold=shard(x,{},null);warm=shard(x,cold.memo.rows(),null);ok("uncertain shard fallback recomputes candidate, preserves full equivalence",warm.memo.stats.candidateReused===0&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.table.jobs=[{...explicit,privateApproved:false}];warm=shard(x,cold.memo.rows(),new Set());ok("current explicit denial cannot be bypassed by positive cache",warm.jobs.every(j=>j.kind!=="ROUTE"));
 let calls=0;const cc={...core,resolve:(...a)=>{calls++;return core.resolve(...a);}},ctx={};x=fixture();x.table.autoDrive=autoDrive;
 const pp=createV6LibraryAudit(cc,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},ctx);
 calls=0;const shared=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded,ctx),sharedCalls=calls;
 calls=0;const separate=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded);
 ok("same invocation claim graph reused instead of rebuilding and output equal",sharedCalls<calls&&S.canonical(shared)===S.canonical(separate));
 // Exercise the actual immutable inventory store and the actual route memo store
 // across simulated invocations; the full planner is still the independent oracle.
 const objects=new Map(),heads=new Map();let seq=0;
 const privateIO={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),get:k=>objects.get(k),put:(scope,v)=>{const id="p"+(++seq);objects.set(id,v);return id;},lock:f=>f()};
 const inventory=S.build(privateIO,"inventory_user"),binding="a".repeat(64),pin="e".repeat(64),cache=buildV6DeltaRouteStore(S,privateIO,binding);
 x=fixture();x.table.autoDrive=autoDrive;
 const saveInventory=(expected,next)=>inventory.transaction(expected,()=>({schema:1,scope:"inventory_user",revision:expected===null?0:expected+1,epoch:"e",phase:"LIVE",complete:true,rows:next,receipts:{}}));
 saveInventory(null,x.snapshot.ledger.rows);let inv=inventory.load();
 const useInventory=inv=>{x.snapshot.ledger={...inv.state,scope:"user"};x.snapshot.observed={...x.snapshot.observed,inventoryRevision:inv.state.revision};};
 useInventory(inv);cold=shard(x,{},null);let cacheBase=cache.load(pin,1000,60000);
 ok("cold persistent cache publishes with exact inventory base",cache.publish(cacheBase,pin,cold.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,2000,60000);
 ok("persisted cache readback retains exact inventory pointer and positive job",S.canonical(cacheBase.inventory)===S.canonical(inv.ptr)&&!!cacheBase.rows.doc.candidates.RAW.job);
 saveInventory(0,{...inv.state.rows,doc:{...inv.state.rows.doc,version:"10"}});inv=inventory.load();useInventory(inv);
 let dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("persistent shard change recomputes current version",dd.changedIds.length===1&&warm.memo.stats.candidateComputed===1&&warm.jobs[0].source.version==="10");
 ok("updated candidate cache commits new exact base",cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,3000,60000);dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("next invocation reads immutable cache and reuses unchanged candidate",dd.changedIds.length===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED");
 const newer=inventory.transaction(1,()=>({...inv.state,revision:2,changeCursor:"new-cursor"}));inv=inventory.load();useInventory(inv);
 dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("header-only manifest change safely retains prior immutable base without new cache writes",!!newer.pointer&&dd.changedBuckets===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED"&&S.canonical(cache.load(pin,4000,60000).inventory)===S.canonical(cacheBase.inventory));
 ok("changed policy cannot load prior positive candidate",cache.load("f".repeat(64),4000,60000).status==="POLICY_CHANGED");
 const projectionCompare=x=>{
  const base=full(x),context={},input={snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},projection=createV6LibraryAudit(core,format).candidatePlan(input,context);
  const jobs=v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,projection,x.table,bindings,x.excluded,context);
  const baseCatalog=v6FreshCatalogFromPlan(base.plan,base.jobs),nextCatalog=v6FreshCatalogFromPlan(projection,jobs);
  if(S.canonical(baseCatalog)!==S.canonical(nextCatalog)||S.canonical(jobs)!==S.canonical(base.jobs))throw Error("projection candidate/catalog divergence");
  return {base,projection,jobs,catalog:nextCatalog};
 };
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;let q=projectionCompare(x);
 ok("projection and independent full planner produce identical candidate catalog",q.jobs.length===2);
 x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};q=projectionCompare(x);ok("projected collision still invalidates prior candidate",q.jobs.every(j=>j.kind!=="ROUTE"));
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};q=projectionCompare(x);ok("projected ancestor revocation still blocks source",q.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;x.table.jobs=[{...explicit,privateApproved:false}];q=projectionCompare(x);ok("explicit deny preserved under projection",q.jobs.length===1&&q.jobs[0].kind==="MIRROR");
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;for(let i=0;i<1000;i++){const id="history"+i;x.snapshot.ledger.rows[id]={id,status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"};}
 q=projectionCompare(x);ok("1000 discarded history details preserve complete catalog metadata denominator",q.projection.rows.length===2&&q.catalog.denominators.metadataRows===q.base.plan.rows.length&&q.catalog.denominators.metadataRows>=1002);
 return out;
}


/* 50: independently checked static reading projection, bound to the exact
 * measured private bytes. Never publish or execute content. No browser claim.
 * Larger text is paged at line boundaries; overlong lines stay review. */
function v6ReadingMime50(mime){
 return ["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"].includes(mime);
}
function v6ReadingProbe50(env,bytes,mime,identity){
 if(!v6ReadingMime50(mime))return null;
 if(!bytes||!identity||!Number.isSafeInteger(bytes.length)||bytes.length<0||bytes.length>env.maxBytes||bytes.length!==identity.bytes||env.digestBytes(bytes)!==identity.sha256)throw Error("V6_READING_PROBE_IDENTITY");
 const base={schema:1,sha256:identity.sha256,bytes:identity.bytes,units:0,pages:0,authority:"PRIVATE_STATIC_PROJECTION_ONLY",renderVerified:false},out=(status,extra={})=>({...base,status,...extra});
 let raw;
 try{raw=v6StrictUtf8(bytes);}catch(e){return out("TEXT_ENCODING_REVIEW");}
 const units=raw.length;
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw))return out("TEXT_CONTROL_REVIEW",{units});
 if(!raw.replace(/^\uFEFF/,"").trim())return out("TEXT_BLANK_REVIEW",{units});
 const limit=128*1024,renderer=createV6Reading(),parts=[];let pos=0;
 while(pos<units){
  let stop=Math.min(units,pos+limit);
  if(stop<units){
   // Prefer complete physical lines; never split CRLF or a surrogate pair.
   let line=Math.max(raw.lastIndexOf("\n",stop-1),raw.lastIndexOf("\r",stop-1));
   if(line<pos)return out("TEXT_LONG_LINE_REVIEW",{units});
   stop=line+1;if(raw.charAt(line)==="\r"&&raw.charAt(stop)==="\n")stop++;
  }
  parts.push(raw.slice(pos,stop));pos=stop;
  if(parts.length>128)return out("TEXT_PAGE_LIMIT_REVIEW",{units});
 }
 if(parts.join("")!==raw)throw Error("V6_READING_PROBE_PAGES");
 for(const part of parts){
  if(env.check)env.check();
  let rendered;
  try{rendered=renderer.render(part,{objectId:"static_audit_only",sourceName:"Private static verification",sourceVersion:"1",sha256:identity.sha256,kind:"mixed",roles:[]});}
  catch(e){if(e?.v5Deferred)throw e;return out("TEXT_STATIC_REVIEW",{units});}
  if(!rendered.staticAudit?.exactSourceText||!rendered.staticAudit.staticStructureVerified||rendered.staticAudit.sourceUnits!==part.length||rendered.renderVerified!==false)return out("TEXT_STATIC_REVIEW",{units});
 }
 return out(parts.length===1?"TEXT_STATIC_EXACT":"TEXT_PAGED_STATIC_EXACT",{units,pages:parts.length});
}
function v6ReadingClass50(r){
 if(!v6ReadingMime50(r.mime))return "NON_TEXT";
 if(!r.reading)return "TEXT_UNMEASURED";
 return r.reading.status;
}
function v6ValidateReadingProbe50(r){
 const p=r.reading;if(p===undefined)return true;
 const m=r.kind==="MIRROR"&&r.mirrorComparison==="MIRROR_BYTES_EQUAL"?r.mirror:r.kind==="ROUTE"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage?.receiptMatches===true?r.stage:null;
 const statuses=["TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT","TEXT_ENCODING_REVIEW","TEXT_CONTROL_REVIEW","TEXT_BLANK_REVIEW","TEXT_LONG_LINE_REVIEW","TEXT_PAGE_LIMIT_REVIEW","TEXT_STATIC_REVIEW"],good=["TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT"].includes(p?.status);
 if(!m||!r.observed||!r.freshByteReadback||!v6ReadingMime50(r.mime)||!p||Object.keys(p).sort().join(",")!=="authority,bytes,pages,renderVerified,schema,sha256,status,units"||p.schema!==1||p.authority!=="PRIVATE_STATIC_PROJECTION_ONLY"||p.renderVerified!==false||p.sha256!==m.sha256||p.bytes!==m.bytes||!Number.isSafeInteger(p.units)||p.units<0||p.units>p.bytes||!Number.isSafeInteger(p.pages)||p.pages<0||p.pages>128||!statuses.includes(p.status)||good&&(p.units===0||p.pages===0||p.status==="TEXT_STATIC_EXACT"&&p.pages!==1||p.status==="TEXT_PAGED_STATIC_EXACT"&&p.pages<2)||!good&&p.pages!==0)throw Error("V6_READING_PROBE_RESULT");
 return true;
}
function testV6ReadingProbe50(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),env={maxBytes:8*1024*1024,digestBytes:()=>H},run=(a,m="text/plain")=>v6ReadingProbe50(env,a,m,{sha256:H,bytes:a.length});
 ok("traditional Chinese, emoji and CRLF static exact",run([0xef,0xbb,0xbf,0xe7,0xb9,0x81,13,10,0xf0,0x9f,0x98,0x80]).status==="TEXT_STATIC_EXACT");
 ok("invalid UTF8 never promoted",run([0xc0,0xaf]).status==="TEXT_ENCODING_REVIEW");
 ok("NUL control held",run([65,0,66]).status==="TEXT_CONTROL_REVIEW");
 ok("blank text flagged",run([32,13,10]).status==="TEXT_BLANK_REVIEW");
 ok("HTML-like source escaped in static projection",run([...'<script>&</script>'].map(x=>x.charCodeAt(0))).status==="TEXT_STATIC_EXACT");
 const long=new Uint8Array(150000);long.fill(65);ok("long single line safely held",run(long).status==="TEXT_LONG_LINE_REVIEW");
 for(let i=79;i<long.length;i+=80)long[i]=10;
 ok("large text exact paged projection",run(long).status==="TEXT_PAGED_STATIC_EXACT"&&run(long).pages===2);
 ok("binary separated from text",run([1,2],"application/octet-stream")===null);
 ok("wrong source hash rejected",fail(()=>v6ReadingProbe50(env,[65],"text/plain",{sha256:"b".repeat(64),bytes:1})));
 const p=run([65]),r={kind:"MIRROR",mime:"text/plain",observed:true,freshByteReadback:true,mirrorComparison:"MIRROR_BYTES_EQUAL",mirror:{sha256:H,bytes:1},reading:p};
 ok("quality proof bound to measured raw bytes",v6ValidateReadingProbe50(r));
 ok("cannot claim browser rendering",fail(()=>v6ValidateReadingProbe50({...r,reading:{...p,renderVerified:true}})));
 ok("cannot attach quality proof to unequal mirror",fail(()=>v6ValidateReadingProbe50({...r,mirrorComparison:"MIRROR_BYTES_DIFFER"})));
 ok("historical missing reading remains unmeasured",v6ReadingClass50({...r,reading:undefined})==="TEXT_UNMEASURED");
 return t;
}
