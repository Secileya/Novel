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
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>env.canonical(x)===env.canonical(y),path=job.kind==="ROUTE"?job.rep.path:job.path;
 if(!blob(head)||!["ROUTE","MIRROR"].includes(job.kind)||typeof path!=="string")throw Error("V6_BYTE_AUDIT_INPUT");
 const base={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false},out=(status,extra={})=>({...base,status,...extra});
 const validBytes=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes;
 const measure=bytes=>{if(!validBytes(bytes))throw Error("V6_BYTE_AUDIT_LIMIT");const sha256=env.digestBytes(bytes);if(!hex(sha256))throw Error("V6_BYTE_AUDIT_HASH");return {sha256,bytes:bytes.length};};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>(x&255)===(b[i]&255));
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&ver(m.version);
 const sourceMatches=m=>owner(m)&&m.id===job.source.id&&m.version===job.source.version&&m.name===job.source.name&&m.mime===job.source.mime&&same(m.parents,job.source.parents)&&(job.rep.method!=="DOWNLOAD"||String(m.size)===job.source.size);
 if(env.authorized()!==true||env.head()!==head)return out("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 let raw=null,gitBytes=null,stageBytes=null,mirrorBytes=null,sourceBefore=null,stageBefore=null,mirrorBefore=null,stageStatus="STAGE_RECEIPT_REQUIRED",gitStatus="GIT_DESTINATION_NOT_OBSERVED",mirrorStatus=null;
 if(job.kind==="ROUTE"){
  sourceBefore=env.sourceMeta(job.source.id);
  if(!sourceMatches(sourceBefore)||!env.ownerOnly(sourceBefore.id))return out("BYTE_AUDIT_SOURCE_CHANGED");
  if(job.rep.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(sourceBefore.size))||Number(sourceBefore.size)>env.maxBytes))return out("BYTE_AUDIT_SIZE_REVIEW");
  raw=env.readSource(sourceBefore,job.rep);
  if(!validBytes(raw))return out("BYTE_AUDIT_SIZE_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&raw.length!==Number(sourceBefore.size))throw Error("V6_BYTE_AUDIT_SOURCE_SIZE");
  if(!sourceMatches(env.sourceMeta(job.source.id))||!same(sourceBefore,env.sourceMeta(job.source.id)))return out("BYTE_AUDIT_SOURCE_CHANGED");
  base.source=measure(raw);
  const st=job.stage;
  if(st){
   if(st.bytes>env.maxBytes)stageStatus="STAGE_SIZE_REVIEW";
   else if(!env.privateBindingValid())stageStatus="STAGE_BINDING_REVIEW";
   else {
    const r=env.readStage(st.objectId);
    if(!r)stageStatus="STAGE_NOT_OBSERVED";
    else if(!owner(r.meta)||!env.ownerOnly(r.meta.id)||r.meta.id!==st.objectId||r.meta.version!==st.destinationVersion||r.meta.name!==st.name||r.meta.mime!==st.mime||!same(r.meta.parents,[env.privateFolderId])||r.meta.appProperties?.novelV6Intent!==st.key||r.meta.appProperties?.novelV6Writer!==env.writerId||!validBytes(r.bytes))stageStatus="STAGE_IDENTITY_REVIEW";
    else{stageBytes=r.bytes;stageBefore=r.meta;base.stage={objectId:st.objectId,version:r.meta.version,...measure(stageBytes),receiptSha256:st.sha256,receiptMatches:stageBytes.length===st.bytes&&env.digestBytes(stageBytes)===st.sha256};stageStatus=base.stage.receiptMatches?"STAGE_RECEIPT_BYTES_MATCH":"STAGE_RECEIPT_BYTES_DIFFER";}
   }
  }
 }
 const e=job.gitEntry;
 if(e&&e.type==="blob"&&["100644","100755"].includes(e.mode)&&blob(e.sha)&&Number.isSafeInteger(e.size)&&e.size>=0){
  if(e.size>env.maxBytes)gitStatus="GIT_SIZE_REVIEW";
  else {
   const p=env.locateGit(head,path);
   if(!p||p.commit!==head||p.path!==path||p.blob!==e.sha||p.mode!==e.mode||p.bytes!==e.size)return out("BYTE_AUDIT_GIT_TREE_CHANGED");
   gitBytes=env.readGit(p);
   if(!validBytes(gitBytes)||gitBytes.length!==p.bytes||env.gitBlob(gitBytes)!==p.blob)throw Error("V6_BYTE_AUDIT_GIT_READBACK");
   base.git={blob:p.blob,mode:p.mode,...measure(gitBytes)};gitStatus="GIT_BYTES_READ";
  }
 }else if(e)gitStatus="GIT_TYPE_REVIEW";
 else if(env.locateGit(head,path)!==null)return out("BYTE_AUDIT_GIT_TREE_CHANGED");
 if(job.kind==="MIRROR"){
  const loc=env.locateMirror(path);mirrorStatus=loc.status;
  if(loc.status==="EXISTS"){
   const m=loc.meta;
   if(!owner(m)||m.mime!==job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)mirrorStatus="MIRROR_IDENTITY_OR_SIZE_REVIEW";
   else{
    const r=env.readMirror(m.id);
    if(!r||!same(m,r.meta)||!validBytes(r.bytes)||r.bytes.length!==Number(m.size))return out("BYTE_AUDIT_MIRROR_CHANGED");
    mirrorBefore=loc;mirrorBytes=r.bytes;base.mirror={objectId:m.id,version:m.version,parentId:loc.parentId,...measure(mirrorBytes)};mirrorStatus="MIRROR_BYTES_READ";
   }
  }
 }
 if(env.authorized()!==true||env.head()!==head)return out("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 if(sourceBefore&&(!same(sourceBefore,env.sourceMeta(job.source.id))||!env.ownerOnly(job.source.id)))return out("BYTE_AUDIT_SOURCE_CHANGED");
 if(stageBefore&&(!same(stageBefore,env.sourceMeta(stageBefore.id))||!env.ownerOnly(stageBefore.id)||!env.privateBindingValid()))return out("BYTE_AUDIT_STAGE_CHANGED");
 if(mirrorBefore){const now=env.locateMirror(path);if(!same(now,mirrorBefore)||!env.ownerOnly(mirrorBefore.meta.id))return out("BYTE_AUDIT_MIRROR_CHANGED");}
 else if(job.kind==="MIRROR"&&env.locateMirror(path).status!==mirrorStatus&&mirrorStatus!=="MIRROR_IDENTITY_OR_SIZE_REVIEW")return out("BYTE_AUDIT_MIRROR_CHANGED");
 if(env.head()!==head)return out("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 const native=job.rep?.method==="EXPORT",cmp=(a,b,match,diff)=>a&&b?(equal(a,b)?match:diff):null;
 base.routeComparison=cmp(raw,gitBytes,"ROUTE_BYTES_EQUAL",native?"NATIVE_EXPORT_BYTES_DIFFER":"ROUTE_BYTES_DIFFER");
 base.stageComparison=cmp(raw,stageBytes,"STAGE_SOURCE_BYTES_EQUAL",native?"NATIVE_STAGE_EXPORT_BYTES_DIFFER":"STAGE_SOURCE_BYTES_DIFFER");
 base.mirrorComparison=cmp(gitBytes,mirrorBytes,"MIRROR_BYTES_EQUAL","MIRROR_BYTES_DIFFER");
 base.freshByteReadback=!!(base.routeComparison||base.stageComparison||base.mirrorComparison);
 return out(base.routeComparison||base.mirrorComparison||(job.kind==="ROUTE"?gitStatus:mirrorStatus)||"BYTE_AUDIT_REVIEW",{gitStatus,stageStatus:job.kind==="ROUTE"?stageStatus:null,mirrorStatus,observed:true});
}
