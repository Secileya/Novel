/* Snapshot audit only. No source, Git, mirror, Canon or permission mutation.
 * Historical receipts are never promoted to fresh byte readback. */
function createV6LibraryAudit(core,format){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 const same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),regular=x=>x&&x.type==="blob"&&["100644","100755"].includes(x.mode)&&blob(x.sha)&&int(x.size);
 function plan(input,context=null,projected=false){
  const {snapshot,table,tree,head,placementRows,bindings,excluded}=input||{},l=snapshot?.ledger,v=snapshot?.artifactView||{},b=snapshot?.binding,o=snapshot?.observed;
  if(!l||l.scope!=="user"||l.phase!=="LIVE"||l.complete!==true||l.rosterRefreshRequired||!o||o.inventoryRevision!==l.revision||o.epoch!==l.epoch||o.sharedRosterEmpty!==true||!b||!blob(head)||!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000||!placementRows||!bindings?.transfer||!Array.isArray(excluded))throw Error("V6_AUDIT_SCOPE_REQUIRED");
  core.validate(table);
  const rows=[],folders=Object.create(null),live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),deny=new Set(excluded),git=new Map(),byBlob=new Map(),mirrors=new Map(),mirrorArtifacts=new Map(),stages=new Map(),baselines=new Map(),conflicts=new Map(),mirrorHistory=new Map(),archives=new Map(),reading=new Map(),claimed=new Set(),counts=Object.create(null),kinds=Object.create(null);
  const add=(m,k,x)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(x);},key=(...x)=>JSON.stringify(x);
  let metadataRows=0;
  function emit(kind,status,x){
   if(metadataRows>=200000)throw Error("V6_AUDIT_ROW_LIMIT");
   metadataRows++;counts[status]=(counts[status]||0)+1;kinds[kind]=(kinds[kind]||0)+1;
   if(!projected||kind==="DRIVE_REPRESENTATION"||kind==="GIT_PATH")rows.push({kind,status,...x});
  }
  for(const [k,r] of Object.entries(l.rows)){if(!r||!id(k)||r.id!==k)throw Error("V6_AUDIT_LEDGER_ID");if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;}
  const claim=buildV6ClaimIndex(core,format,l,table,b,v);
  // Ephemeral same-invocation graph only; never serialized or reused cross-snapshot.
  if(context)Object.assign(context,{claim,ledger:l,table,binding:b,artifactView:snapshot.artifactView,core,format});
  for(const e of tree.tree){
   if(!e||typeof e.path!=="string"||!e.path||git.has(e.path))throw Error("V6_AUDIT_TREE_ENTRY");git.set(e.path,e);
   if(e.path.startsWith("小說/")&&regular(e))add(byBlob,key(e.sha,e.size),e.path);
  }
  for(const [oid,j] of Object.entries(v.receipts||{})){
   if(!j||j.objectId!==oid||!id(j.sourceId)||!ver(j.sourceVersion)||!hex(j.key)||!hex(j.sha256)||!int(j.bytes)||typeof j.path!=="string"||typeof j.mime!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX","RAW_RANGE","RAW_RANGE_MANIFEST"].includes(j.representation))throw Error("V6_AUDIT_STAGE_RECEIPT");
   if(j.representation==="RAW_RANGE"||j.representation==="RAW_RANGE_MANIFEST"){
    if(!hex(j.rangeBaseKey)||!hex(j.prefixSha256)||typeof j.originalMime!=="string"||!int(j.rangeTotal)||!int(j.rangeStep)||j.rangeStep<1||j.rangeStep>4*1024*1024||j.rangeTotal<=j.rangeStep||Math.ceil(j.rangeTotal/j.rangeStep)>4096||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(j.status)||j.status==="PRIVATE_VERIFIED"&&!ver(j.destinationVersion))throw Error("V6_AUDIT_RANGE_RECEIPT");
    if(j.representation==="RAW_RANGE"?(j.mime!=="application/octet-stream"||j.name!=="V6_RANGE_"+j.key+".bin"||!int(j.rangeIndex)||j.rangeStart!==j.rangeIndex*j.rangeStep||j.rangeEnd!==Math.min(j.rangeTotal,j.rangeStart+j.rangeStep)||j.rangeEnd<=j.rangeStart||j.bytes!==j.rangeEnd-j.rangeStart):(j.mime!=="application/json"||j.name!=="V6_RANGE_MANIFEST_"+j.key+".json"||j.rangeCount!==Math.ceil(j.rangeTotal/j.rangeStep)||j.bytes<1||j.sourceSha256!==null&&!hex(j.sourceSha256)))throw Error("V6_AUDIT_RANGE_RECEIPT");
    continue; // A chunk/manifest is never a whole-source placement witness.
   }
   add(stages,key(j.sourceId,j.sourceVersion,j.representation,j.path),j);
  }
  for(const j of Object.values(placementRows)){
   if(!j||typeof j!=="object")throw Error("V6_AUDIT_PLACEMENT_ROW");
   if(j.kind==="VERIFIED_D2G_BASELINE")add(baselines,key(j.sourceId,j.representation,j.path),j);
   if(j.kind==="VERIFIED_CONFLICT_EDITION")add(conflicts,key(j.sourceId,j.sourceVersion,j.representation,j.originalPath),j);
   if(["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(j.kind))add(mirrorHistory,j.path,j);
   if(j.kind==="VERIFIED_MIRROR_VERSION")add(archives,j.originalPath,j);
   if(["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(j.kind))add(reading,j.path,j);
  }
  function ancestry(r){
   if(!Array.isArray(r.parents)||r.parents.length!==1)return null;
   const chain=[],seen=new Set([r.id]);let p=r.parents[0];
   while(p!==b.rootId){if(seen.has(p)||seen.size>128||!folders[p])return null;seen.add(p);const f=folders[p];if(f.driveId||!Array.isArray(f.parents)||f.parents.length!==1)return null;chain.push(f);p=f.parents[0];}
   return chain;
  }
  function owner(r){return !!(r&&r.originMeta?.ownedByMe===true&&r.originMeta?.shared===false&&r.originMeta?.trashed===false&&!r.driveId);}
  function stageStatus(j){
   if(j.status!=="PRIVATE_VERIFIED")return "STAGE_INTENT_PENDING";
   const r=l.rows[j.objectId];if(!live(r))return "STAGE_NOT_OBSERVED_IN_LEDGER";
   return r.version===j.destinationVersion&&r.name===j.name&&r.mime===j.mime&&owner(r)&&same(r.parents,[bindings.transfer.folderId])&&r.originMeta.size===String(j.bytes)&&r.originMeta.tags?.novelV6Writer===bindings.transfer.writerId&&r.originMeta.tags?.novelV6Intent===j.key?"STAGE_RECEIPT_METADATA_MATCH":"STAGE_METADATA_DIFFERENCE";
  }
  function receiptObject(j,bind,tag){
   const r=l.rows[j.objectId];if(!live(r))return "ARTIFACT_NOT_OBSERVED_IN_LEDGER";
   if(!bind||!owner(r)||r.version!==j.copyVersion||r.name!==j.name||!same(r.parents,[bind.folderId])||r.originMeta.tags?.novelV6Writer!==bind.writerId||r.originMeta.tags?.[tag]!==j.key)return "ARTIFACT_METADATA_DIFFERENCE";
   if(tag==="novelV6Intent"&&(r.mime!==j.mime||r.originMeta.size!==String(j.bytes)))return "ARTIFACT_METADATA_DIFFERENCE";
   if(tag==="novelV6Native"&&r.mime!=="application/vnd.google-apps.document")return "ARTIFACT_METADATA_DIFFERENCE";
   return "ARTIFACT_RECEIPT_METADATA_MATCH";
  }
  const nativeBySource=new Map(),evidenceBySource=new Map();
  for(const [oid,j] of Object.entries(v.nativeReceipts||{})){if(j.objectId!==oid)throw Error("V6_AUDIT_NATIVE_ID");add(nativeBySource,key(j.sourceId,j.sourceVersion),j);}
  for(const [oid,j] of Object.entries(v.evidenceReceipts||{})){if(j.objectId!==oid)throw Error("V6_AUDIT_EVIDENCE_ID");add(evidenceBySource,key(j.sourceId,j.sourceVersion),j);}
  for(const r of Object.values(l.rows)){
   if(!live(r)){emit("DRIVE_HISTORY","SOURCE_HISTORY_ONLY",{sourceId:r.id,version:r.version||null,name:r.name||null});continue;}
   if(r.mime==="application/vnd.google-apps.folder")continue;
   const a=ancestry(r),base={sourceId:r.id,version:r.version||null,name:r.name||null,mime:r.mime||null};
   if(deny.has(r.id)||a?.some(f=>deny.has(f.id)&&f.id!==b.mirrorId)){
    emit("DRIVE_CONTROL","CONTROL_OR_ISOLATED_STORAGE",{...base});continue;
   }
   const managed=core.managedArtifact(r,v);
   if(a?.some(f=>f.id===b.mirrorId)){
    const parts=[];for(const f of a){if(f.id===b.mirrorId)break;parts.unshift(f.name);}
    const names=[...parts,r.name],safe=names.every(x=>typeof x==="string"&&x&&x!=="."&&x!==".."&&!/[\\/\u0000-\u001f]/.test(x));
    if(!safe){emit("DRIVE_MIRROR","MIRROR_PATH_REVIEW",base);continue;}
    const path="小說/"+names.join("/");
    if(managed){add(mirrorArtifacts,path,r);emit("DRIVE_ARTIFACT",managed.status,{...base,path});}
    else add(mirrors,path,r);
    continue;
   }
   if(managed){emit("DRIVE_ARTIFACT",managed.status,{...base});continue;}
   if(!a||!owner(r)){emit("DRIVE_SOURCE","SOURCE_SCOPE_OR_ANCESTRY_REVIEW",base);continue;}
   const route=core.resolve(table,r,folders);
   if(route.status!=="ROUTED"){emit("DRIVE_SOURCE",route.status,base);continue;}
   const p=format.plan(r,route);
   if(p.status!=="PLANNED"){emit("DRIVE_SOURCE","FORMAT_REVIEW",{...base,routePath:route.path});continue;}
   for(const rep of p.representations){
    claimed.add(rep.path);
    const identity={path:rep.path,sourceId:r.id,sourceVersion:r.version,representation:rep.key,mime:rep.mime},c=claim.claim(rep.path,identity),g=git.get(rep.path),st=stages.get(key(r.id,r.version,rep.key,rep.path))||[],bs=baselines.get(key(r.id,rep.key,rep.path))||[],cf=conflicts.get(key(r.id,r.version,rep.key,rep.path))||[],s=st.length===1?st[0]:null,h=bs.length===1?bs[0]:null,ss=s?stageStatus(s):st.length?"STAGE_RECEIPT_COLLISION":"STAGE_RECEIPT_REQUIRED";
    const match=h&&s&&h.verified===true&&h.sourceVersion===r.version&&h.sourceId===r.id&&h.path===rep.path&&h.representation===rep.key&&h.mime===rep.mime&&s.mime===rep.mime&&h.key===s.key&&h.objectId===s.objectId&&h.destinationVersion===s.destinationVersion&&h.sha256===s.sha256&&h.bytes===s.bytes&&blob(h.blob)&&blob(h.commit)&&s.status==="PRIVATE_VERIFIED";
    const alternatives=match?(byBlob.get(key(h.blob,h.bytes))||[]):[],alternate=projected?null:alternatives.filter(x=>x!==rep.path);
    // On the candidate projection we only need existence of another
    // destination. With no current Git entry, every alternate is distinct.
    const elsewhere=projected?alternatives.some(x=>x!==rep.path):alternate.length>0;
    const confirmedConflicts=projected?[]:cf.filter(x=>s&&x.sourceStageKey===s.key&&x.sourceStageObjectId===s.objectId&&x.sourceStageVersion===s.destinationVersion&&x.sha256===s.sha256&&x.bytes===s.bytes&&x.authority==="PARALLEL_CONFLICT_ONLY"&&x.canonSelected===false&&regular(git.get(x.path))&&git.get(x.path).sha===x.blob&&git.get(x.path).size===x.bytes);
    let status;
    if(!c||c.conflict)status="ROUTE_CLAIM_REVIEW";
    else if(!g)status=match&&elsewhere?"CONTENT_ELSEWHERE_RECEIPT_MATCH":"ROUTE_DESTINATION_ABSENT";
    else if(!regular(g))status="GIT_DESTINATION_TYPE_REVIEW";
    else if(!match)status=h&&h.sourceVersion!==r.version?"BASELINE_SOURCE_VERSION_CHANGED":"CURRENT_REPRESENTATION_RECEIPT_REQUIRED";
    else if(g.sha!==h.blob||g.size!==h.bytes)status="GIT_VERSION_DIFFERENCE";
    else status=ss==="STAGE_RECEIPT_METADATA_MATCH"?"ROUTE_RECEIPT_METADATA_MATCH":"ROUTE_GIT_MATCH_PRIVATE_STAGE_REVIEW";
    emit("DRIVE_REPRESENTATION",status,projected?{sourceId:r.id,version:r.version,representation:rep.key,path:rep.path,expectedMime:rep.mime,stageStatus:ss}:{...base,representation:rep.key,path:rep.path,expectedMime:rep.mime,stageStatus:ss,gitBlob:regular(g)?g.sha:null,receiptBlob:match?h.blob:null,receiptVersion:h?.sourceVersion||null,alternateCount:alternate.length,alternatePaths:alternate.slice(0,20),conflictEditionCount:confirmedConflicts.length,conflictEditionPaths:confirmedConflicts.slice(0,20).map(x=>x.path),publicationAuthority:"NOT_ASSESSED",freshByteReadback:false});
   }
   if(p.requiredNativeEvidence.length){
    const copies=nativeBySource.get(key(r.id,r.version))||[],ev=evidenceBySource.get(key(r.id,r.version))||[],unique=k=>{const a=ev.filter(x=>x.kind===k&&x.phase==="VERIFIED");return a.length===1?a[0]:null;},str=unique("STRUCTURE"),ix=unique("REVISION_INDEX"),imageIds=str?.summary?.imageLocators,revisionIds=ix?.summary?.revisionIds;
    const itemStatus=j=>j.phase==="VERIFIED"?receiptObject(j,bindings.nativeEvidence,"novelV6Intent"):"ARTIFACT_INTENT_PENDING";
    function covered(items,kind,coherent){
     if(!Array.isArray(items)||new Set(items).size!==items.length||items.length>1024)return null;
     return items.filter(item=>ev.filter(j=>j.kind===kind&&j.item===item&&coherent(j,item)&&itemStatus(j)==="ARTIFACT_RECEIPT_METADATA_MATCH").length!==1).length;
    }
    emit("NATIVE_COVERAGE","NATIVE_BUNDLE_REVIEW",{...base,copies:copies.length,copyStatus:copies.length===1?receiptObject(copies[0],bindings.native,"novelV6Native"):"NATIVE_COPY_RECEIPT_REQUIRED",structureStatus:str?itemStatus(str):"STRUCTURE_RECEIPT_REQUIRED",revisionIndexStatus:ix?itemStatus(ix):"REVISION_INDEX_REQUIRED",imagesExpected:Array.isArray(imageIds)?imageIds.length:null,imagesPending:covered(imageIds,"IMAGE",(j,item)=>j.summary?.locator===item&&j.summary?.structureSha256===str.summary.structureSha256&&j.summary?.docsRevision===str.summary.docsRevision),unresolvedObjects:Array.isArray(str?.summary?.unresolved)?str.summary.unresolved.length:null,revisionsExposed:Array.isArray(revisionIds)?revisionIds.length:null,revisionsPending:covered(revisionIds,"REVISION_DOCX",(j,item)=>j.summary?.revisionId===item),providerHistoryMayBeIncomplete:true,complete:false});
   }
  }
  for(const j of Object.values(v.receipts||{})){
   const source=l.rows[j.sourceId],current=live(source)&&source.version===j.sourceVersion;
   const range=["RAW_RANGE","RAW_RANGE_MANIFEST"].includes(j.representation),status=stageStatus(j);
   emit(range?"PRIVATE_RANGE_ARTIFACT":"PRIVATE_STAGE",range?(status==="STAGE_RECEIPT_METADATA_MATCH"?"RANGE_ARTIFACT_METADATA_MATCH":status==="STAGE_INTENT_PENDING"?"RANGE_INTENT_PENDING":"RANGE_ARTIFACT_METADATA_REVIEW"):status,{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,representation:j.representation,path:j.path,sha256:j.sha256,bytes:j.bytes,currentSourceVersion:!!current,freshByteReadback:false,...(range?{rangeBaseKey:j.rangeBaseKey,rangeTotal:j.rangeTotal,fullFileReadbackVerified:false,publicationAuthority:"NOT_ASSESSED"}:{})});
  }
  for(const [group,bind,tag] of [[v.nativeReceipts||{},bindings.native,"novelV6Native"],[v.evidenceReceipts||{},bindings.nativeEvidence,"novelV6Intent"]])for(const j of Object.values(group)){
   const current=live(l.rows[j.sourceId])&&l.rows[j.sourceId].version===j.sourceVersion;
   emit("NATIVE_ARTIFACT",j.phase==="WRITE_INTENT"?"ARTIFACT_INTENT_PENDING":receiptObject(j,bind,tag),{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,artifactKind:j.kind||"COPY",currentSourceVersion:!!current,binaryDiagnostic:j.summary?.binaryDiagnostic?.status||null,freshByteReadback:false});
  }
  for(const j of Object.values(placementRows))if(j.kind==="PRIVATE_PROJECT_FILE"){
   const r=l.rows[j.id],source=l.rows[j.sourceId],current=live(source)&&source.version===j.sourceVersion,stage=(v.receipts||{})[j.sourceStageId],artifact=live(r)?core.managedArtifact(r,v):null,route=current?core.resolve(table,source,folders):null,fmt=route?.status==="ROUTED"?format.plan(source,route):null,routeMatches=!!(fmt?.status==="PLANNED"&&fmt.representations.some(x=>x.key===j.representation&&x.path===j.originalPath&&x.mime===j.mime));
   const exactStage=stage?.status==="PRIVATE_VERIFIED"&&stage.key===j.sourceStageKey&&stage.destinationVersion===j.sourceStageVersion&&stage.sha256===j.sha256&&stage.bytes===j.bytes&&stage.sourceId===j.sourceId&&stage.sourceVersion===j.sourceVersion&&stageStatus(stage)==="STAGE_RECEIPT_METADATA_MATCH";
   const status=!current?"PRIVATE_PROJECT_SOURCE_HISTORY":!routeMatches?"PRIVATE_PROJECT_ROUTE_CHANGED_REVIEW":artifact?.status!=="PRIVATE_PROJECT_ARTIFACT_METADATA_MATCH"||!exactStage?"PRIVATE_PROJECT_ARTIFACT_REVIEW":"PRIVATE_PROJECT_RECEIPT_METADATA_MATCH";
   emit("PRIVATE_PROJECT",status,{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.id,path:j.path,originalPath:j.originalPath,representation:j.representation,currentSourceVersion:!!current,routeMatches,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED"});
  }
  for(const j of Object.values(placementRows))if(j.kind==="BINARY_PRIVATE_DIAGNOSTIC")emit("BINARY_DIAGNOSTIC","HISTORICAL_BINARY_DIAGNOSTIC",{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,diagnosticStatus:j.report?.status||null,sha256:j.report?.sha256||null,freshByteReadback:false});
  for(const e of git.values()){
   if(!e.path.startsWith("小說/")||e.type==="tree")continue;
   const m=[...(mirrors.get(e.path)||[]),...(mirrorArtifacts.get(e.path)||[])],h=mirrorHistory.get(e.path)||[],r=m.length===1?m[0]:null,w=h.length===1?h[0]:null,read=reading.get(e.path)||[],a=archives.get(e.path)||[];
   const mirrorMatch=regular(e)&&r&&w?.kind==="MIRROR_PATH_OBSERVED"&&w.path===e.path&&w.id===r.id&&w.parentId===r.parents[0]&&w.version===r.version&&w.blob===e.sha&&w.bytes===e.size&&owner(r)&&r.originMeta.size===String(e.size)&&hex(w.sha256);
   const archiveMatches=projected?[]:a.filter(x=>{const q=[...(mirrors.get(x.path)||[]),...(mirrorArtifacts.get(x.path)||[])],d=q.length===1?q[0]:null;return d&&d.id===x.id&&d.version===x.version&&d.parents[0]===x.parentId&&owner(d)&&d.originMeta.size===String(x.bytes)&&x.blob===e.sha&&x.bytes===e.size&&hex(x.sha256)&&x.destinationReadbackVerified===true&&x.destinationLocationVerified===true;});
   let status;
   if(!regular(e))status="GIT_ENTRY_TYPE_REVIEW";
   else if(read.length){
    const x=read.length===1?read[0]:null,src=x?.kind==="GITHUB_READING_STATE"?git.get(x.sourcePath):null,parts=x?.volumeRefs||[];
    status=x?.phase==="VERIFIED"&&x.desiredBlob===e.sha&&x.bytes===e.size&&(x.kind==="GITHUB_READING_INDEX_STATE"||regular(src)&&src.sha===x.sourceBlob)&&Array.isArray(parts)&&parts.every(p=>regular(git.get(p.path))&&git.get(p.path).sha===p.blob&&git.get(p.path).size===p.bytes)?"READING_RECEIPT_TREE_MATCH":"READING_RECEIPT_REVIEW";
   }else if(e.path.split("/").some(x=>/衍生閱讀|歷史版本/.test(x))||/_GitHub版本_[a-f0-9]{40}/.test(e.path))status="DERIVED_OR_HISTORY_PATH_REVIEW";
   else if(m.length>1)status="MIRROR_PATH_COLLISION";
   else if(!m.length)status="MIRROR_PATH_NOT_OBSERVED";
   else if(mirrorMatch&&(!mirrorArtifacts.has(e.path)||core.managedArtifact(r,v)?.status==="PRIVATE_MIRROR_REPAIR_VERIFIED"))status="MIRROR_RECEIPT_METADATA_MATCH";
   else if(w?.kind==="LEGACY_PATH_HINT")status="LEGACY_HINT_REQUIRES_ADOPTION";
   else status="MIRROR_RECEIPT_OR_VERSION_REVIEW";
   emit("GIT_PATH",status,projected?{path:e.path,driveCount:m.length,driveIds:m.slice(0,20).map(x=>x.id)}:{path:e.path,blob:regular(e)?e.sha:null,bytes:regular(e)?e.size:null,driveCount:m.length,driveIds:m.slice(0,20).map(x=>x.id),claimedBySource:claimed.has(e.path),archiveMatches:archiveMatches.length,freshByteReadback:false});
  }
  for(const [path,items] of mirrors)if(!git.has(path))emit("DRIVE_MIRROR",items.length>1?"MIRROR_PATH_COLLISION":"MIRROR_ONLY_PATH_REVIEW",{path,driveCount:items.length,driveIds:items.slice(0,20).map(x=>x.id),freshByteReadback:false});
  for(const [path,items] of mirrorHistory)if(!git.has(path))emit("MIRROR_HISTORY","GIT_PATH_HISTORY_ONLY",{path,receiptCount:items.length,freshByteReadback:false});
  for(const [path,items] of reading)if(!git.has(path))emit("READING_HISTORY","READING_PATH_NOT_OBSERVED",{path,receiptCount:items.length,freshByteReadback:false});
  const order=r=>key(r.kind,r.sourceId||"",r.version||"",r.path||"",r.representation||"",r.objectId||"");
  // Full report keeps its exact ordering. Projection retains identical
  // relative order of the two candidate kinds; no sort of discarded rows.
  const ordered=rows.map(r=>({r,k:order(r)})).sort((a,z)=>a.k<z.k?-1:a.k>z.k?1:0).map(x=>x.r);
  if(context)Object.assign(context,{snapshot,tree,folders,git,stages});
  const result={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",overall:"PARTIAL",coverage:{drive:"USER_CORPUS_METADATA",git:"PINNED_MAIN_NOVEL_TREE",sharedDrives:"EMPTY_ROSTER_OBSERVED",publicationAuthority:"NOT_ASSESSED",freshByteReadback:false},head,routeRevision:table.revision,epoch:l.epoch,rows:ordered,counts,kinds,...(projected?{projection:"BYTE_CANDIDATE_ONLY",metadataRows}:{})};
  if(context)context.plan=result;
  return result;
 }
 return {plan:(input,context=null)=>plan(input,context,false),candidatePlan:(input,context=null)=>plan(input,context,true)};
}

/* Immutable private page chain. Small head and binding in script properties.
 * Snapshot identity depends on report content, not empty replay revisions. */
function v6LibraryAuditSeal(S,io,b){
 if(!b||![b.writerId,b.rootId,b.journalFolderId].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x))||b.rootId===b.journalFolderId)throw Error("V6_AUDIT_BINDING");
 const k=io.digest(S.canonical(["V6_LIBRARY_AUDIT_V1",b.writerId,b.rootId,b.journalFolderId]));if(!/^[a-f0-9]{64}$/.test(k))throw Error("V6_AUDIT_DIGEST");return k;
}
function v6LibraryAuditHead(S,io,b){
 const scope="v6_library_audit",h=io.head(scope),s=io.head(scope+"_binding"),binding=v6LibraryAuditSeal(S,io,b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!h&&!s)return null;
 if(!s||S.canonical(s)!==S.canonical({digest:binding})||!h||h.schema!==1||h.binding!==binding)throw Error("V6_AUDIT_POINTER_OR_SEAL");
 if(h.generation===null){if(S.canonical(h)!==S.canonical({schema:1,binding,generation:null,next:0,total:0,complete:false,ref:null,lastComplete:null}))throw Error("V6_AUDIT_EMPTY_POINTER");return h;}
 if(!hex(h.generation)||!Number.isSafeInteger(h.next)||h.next<0||!Number.isSafeInteger(h.total)||h.total<0||h.total>200000||h.next>h.total||h.complete!==(h.next===h.total)||!ref(h.ref)||h.lastComplete!==null&&!ref(h.lastComplete)||h.complete&&S.canonical(h.lastComplete)!==S.canonical(h.ref))throw Error("V6_AUDIT_POINTER_OR_SEAL");
 return h;
}
function buildV6LibraryAuditPages(S,io,b){
 const scope="v6_library_audit",binding=v6LibraryAuditSeal(S,io,b),canonical=S.canonical,digest=x=>{const v=io.digest(canonical(x));if(!/^[a-f0-9]{64}$/.test(v))throw Error("V6_AUDIT_DIGEST");return v;},same=(x,y)=>canonical(x)===canonical(y);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!/^[a-f0-9]{64}$/.test(ref.sha256||""))throw Error("V6_AUDIT_PAGE_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>400000||io.digest(raw)!==ref.sha256)throw Error("V6_AUDIT_PAGE_DIGEST");
  const p=JSON.parse(raw);
  if(p.schema!==1||p.binding!==binding||p.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||p.overall!=="PARTIAL"||!Array.isArray(p.rows)||p.rows.length>256||!Number.isSafeInteger(p.start)||p.start<0||p.end!==p.start+p.rows.length||!Number.isSafeInteger(p.total)||p.end>p.total||p.snapshotComplete!==(p.end===p.total)||!/^[a-f0-9]{64}$/.test(p.generation||"")||p.coverage?.freshByteReadback!==false)throw Error("V6_AUDIT_PAGE_IDENTITY");
  return p;
 }
 function head(){const h=v6LibraryAuditHead(S,io,b);if(h&&h.ref){const p=load(h.ref);if(p.generation!==h.generation||p.end!==h.next||p.total!==h.total)throw Error("V6_AUDIT_HEAD_PAGE");}return h;}
 function step(plan,options,guard){
  if(!plan||plan.projection!==undefined||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||plan.overall!=="PARTIAL"||plan.coverage?.freshByteReadback!==false||!Array.isArray(plan.rows)||plan.rows.length>200000||!options||!Number.isSafeInteger(options.pageSize)||options.pageSize<1||options.pageSize>256||typeof options.inputPin!=="string"||!/^[a-f0-9]{64}$/.test(options.inputPin)||typeof guard!=="function")throw Error("V6_AUDIT_PAGE_INPUT");
  const generation=digest([options.inputPin,plan]),h=head();
  if(!h&&options.allowInitialize!==true)throw Error("V6_AUDIT_INITIALIZATION_REQUIRED");
  if(!guard())return {status:"AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  if(!h){
   const initial={schema:1,binding,generation:null,next:0,total:0,complete:false,ref:null,lastComplete:null};
   // Seal before creating any Drive report page, so the next inventory
   // freshness check can recognize this exact private namespace.
   io.setHead(scope+"_binding",{digest:binding});if(!same(io.head(scope+"_binding"),{digest:binding}))throw Error("V6_AUDIT_SEAL_READBACK");
   io.setHead(scope,initial);if(!same(head(),initial))throw Error("V6_AUDIT_POINTER_READBACK");
   return {status:"AUDIT_STORE_INITIALIZED",overall:"PARTIAL",progress:{next:0,total:plan.rows.length,snapshotComplete:false}};
  }
  if(h&&h.generation===generation&&h.complete)return {status:"AUDIT_SNAPSHOT_ALREADY_RECORDED",overall:"PARTIAL",progress:{next:h.next,total:h.total,snapshotComplete:true}};
  const resume=h&&h.generation===generation,start=resume?h.next:0,total=plan.rows.length;
  if(resume&&h.total!==total)throw Error("V6_AUDIT_GENERATION_SIZE");
  let end=Math.min(start+options.pageSize,total),page;
  do{
   page={schema:1,binding,generation,authority:plan.authority,overall:"PARTIAL",coverage:plan.coverage,head:plan.head,routeRevision:plan.routeRevision,epoch:plan.epoch,start,end,total,rows:plan.rows.slice(start,end),counts:plan.counts,kinds:plan.kinds,snapshotComplete:end===total,previousPage:resume?h.ref:null,previousGeneration:!resume&&h?h.ref:null};
   if(canonical(page).length<=400000)break;
   if(end<=start+1)throw Error("V6_AUDIT_PAGE_SIZE");end=Math.max(start+1,start+Math.floor((end-start)/2));
  }while(true);
  const raw=canonical(page),sha256=io.digest(raw),ref={id:io.put(scope,raw),sha256};
  if(!same(load(ref),page))throw Error("V6_AUDIT_PAGE_READBACK");
  if(!guard()||!same(v6LibraryAuditHead(S,io,b),h))return {status:"AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const next={schema:1,binding,generation,next:end,total,complete:end===total,ref,lastComplete:end===total?ref:h?.lastComplete||null};
  io.setHead(scope,next);if(!same(head(),next))throw Error("V6_AUDIT_POINTER_READBACK");
  return {status:next.complete?"AUDIT_SNAPSHOT_RECORDED":"AUDIT_SNAPSHOT_PROGRESS",overall:"PARTIAL",progress:{next:end,total,snapshotComplete:next.complete}};
 }
 function latest(completeOnly=false){
  const h=head();if(!h||!h.ref)return null;
  const ref=completeOnly?h.lastComplete:h.ref;if(!ref)return null;const page=load(ref);
  if(completeOnly&&!page.snapshotComplete)throw Error("V6_AUDIT_COMPLETE_POINTER");
  return {ref,page};
 }
 function previous(ref){const p=load(ref);return {ref,page:p};}
 function preceding(ref){
  const current=load(ref);if(!current.previousPage){if(current.start!==0)throw Error("V6_AUDIT_PAGE_CHAIN");return null;}
  const p=load(current.previousPage);
  if(p.generation!==current.generation||p.end!==current.start||p.start>=current.start||p.total!==current.total||p.head!==current.head||p.routeRevision!==current.routeRevision||p.epoch!==current.epoch||!same(p.counts,current.counts)||!same(p.kinds,current.kinds)||!same(p.coverage,current.coverage))throw Error("V6_AUDIT_PAGE_CHAIN");
  return {ref:current.previousPage,page:p};
 }
 return {step,latest,previous,preceding};
}

function novelV6LibraryAuditLane_(cfg,budget){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings.placement,io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId),read=k=>JSON.parse(props.getProperty(k)||"null"),same=(a,z)=>S.canonical(a)===S.canonical(z),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),pageSize=cfg.auditPageSize===undefined?128:cfg.auditPageSize;
 if(cfg.auditApproved!==true||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>256)return {status:"AUDIT_APPROVAL_REQUIRED",overall:"PARTIAL"};
 if(!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.rootId||!same(inv.v6TransferBinding,cfg.bindings.transfer)||!same(inv.v6PlacementBinding,b)||!same(inv.v6NativeBinding||null,cfg.bindings.native||null)||!same(inv.v6NativeEvidenceBinding||null,cfg.bindings.nativeEvidence||null))throw Error("V6_AUDIT_INVENTORY_BINDING");
 let held=false;
 return io.lock(()=>{held=true;try{
  if(!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg))throw Error("V6_AUDIT_CONFIG_CHANGED");
  const route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b,true),head=nsGh_("/git/ref/heads/main").object.sha,tree=novelV6ReadingTreeAt_(head);
  if(nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_AUDIT_GIT_HEAD_CHANGED");
  budget.check();
  const plan=createV6LibraryAudit(createRuleCore(),createV6FormatPolicy()).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:cfg.bindings,excluded:v6RuntimeExcludedIds(cfg.bindings,inv,props)}),pin=io.digest(S.canonical([cfg.revision,route.seal,b.writerId,b.rootId,b.journalFolderId]));
  const guard=()=>{
   budget.check();
   if(!held||!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)||!same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv)||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return nsGh_("/git/ref/heads/main").object.sha===head;
  };
  budget.reserve({drive:28,blob:9,fetch:3},10000);
  return buildV6LibraryAuditPages(S,io,b).step(plan,{inputPin:pin,pageSize,allowInitialize:cfg.auditInitialize===true},guard);
 }finally{held=false;}});
}
// Explicit owner-only read. No execution log, no publication, no mutation.
// Without an argument returns latest complete historical snapshot page.
function novelV6LibraryAuditLatest(completeOnly=true){return novelV6LibraryAuditRead_(pages=>pages.latest(completeOnly!==false));}
function novelV6LibraryAuditPrevious(ref){return novelV6LibraryAuditRead_(pages=>pages.preceding(ref));}
function novelV6LibraryAuditRead_(read){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;
 try{const io=novelV5PrivateIO_(b.journalFolderId,b.writerId);return io.lock(()=>read(buildV6LibraryAuditPages(NovelV5Store,io,b)));}
 finally{novelV5ActiveBudget_=null;}
}

function testV6LibraryAudit(S,core,format){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},sha="a".repeat(64),blob="b".repeat(40),head="c".repeat(40),folder="小說/Test/01_章節/GEMINI_120章起",path=folder+"/121_章_Gemini版.txt",b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}]},transfer={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"tj"},table={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:folder,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 const owner=(size,tags={})=>({ownedByMe:true,shared:false,trashed:false,size:String(size),tags}),f=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",originMeta:owner(0)}),source=(id,name,parent,mime="text/plain",version="7",size=3,tags={})=>({id,name,parents:[parent],mime,version,epoch:"e",originMeta:owner(size,tags)}),g=(path,sha=blob,size=3)=>({path,type:"blob",mode:"100644",sha,size});
 function fixture(){
  const stage={key:sha,status:"PRIVATE_VERIFIED",sourceId:"doc",sourceVersion:"7",representation:"RAW",mime:"text/plain",path,objectId:"stage",destinationVersion:"1",sha256:sha,bytes:3,name:"raw.txt"};
  const rows={src:f("src","Gemini","root"),mirror:f("mirror","小說","root"),test:f("test","Test","mirror"),chapters:f("chapters","01_章節","test"),chapter:f("chapter","GEMINI_120章起","chapters"),raw:f("raw","原件","root"),doc:source("doc","121_章.txt","src"),stage:source("stage","raw.txt","raw","text/plain","1",3,{novelV6Writer:"writer",novelV6Intent:sha}),copy:source("copy","121_章_Gemini版.txt","chapter","text/plain","1")};
  const ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},artifactView={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage}};
  return {snapshot:{ledger,binding:b,observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView},table,head,tree:{truncated:false,tree:[g(path)]},placementRows:{base:{...stage,kind:"VERIFIED_D2G_BASELINE",verified:true,blob,commit:head},mirror:{kind:"MIRROR_PATH_OBSERVED",path,id:"copy",parentId:"chapter",version:"1",blob,sha256:sha,bytes:3,sourceCommit:head}},bindings:{transfer,placement:b},excluded:["raw","pj","tj","mirror"]};
 }
 const verifyProjection=x=>{
  const planner=createV6LibraryAudit(core,format),full=planner.plan(x),projection=planner.candidatePlan(x);
  const expected=full.rows.filter(r=>["DRIVE_REPRESENTATION","GIT_PATH"].includes(r.kind)).map(r=>r.kind==="DRIVE_REPRESENTATION"?{kind:r.kind,status:r.status,sourceId:r.sourceId,version:r.version,representation:r.representation,path:r.path,expectedMime:r.expectedMime,stageStatus:r.stageStatus}:{kind:r.kind,status:r.status,path:r.path,driveCount:r.driveCount,driveIds:r.driveIds});
  if(S.canonical(projection.rows)!==S.canonical(expected)||S.canonical(projection.kinds)!==S.canonical(full.kinds)||S.canonical(projection.counts)!==S.canonical(full.counts)||projection.metadataRows!==full.rows.length||projection.coverage.freshByteReadback!==false)throw Error("candidate projection differs from complete report");
  return {full,projection};
 };
 const run=x=>verifyProjection(x).full,find=(p,k)=>p.rows.find(x=>x.kind===k),change=fn=>{const x=fixture();fn(x);return run(x);};
 let p=run(fixture());ok("route receipt metadata match is not fresh byte proof",find(p,"DRIVE_REPRESENTATION").status==="ROUTE_RECEIPT_METADATA_MATCH"&&p.overall==="PARTIAL"&&p.coverage.freshByteReadback===false);
 ok("mirror path receipt independently matched",find(p,"GIT_PATH").status==="MIRROR_RECEIPT_METADATA_MATCH");
 function repaired(x,strip=false){
  const key="e".repeat(64),candidateKey="f".repeat(64),originalId="old",j={operation:"G2D_LEGACY_REPAIR",key,objectId:"copy",candidateKey,originalId,path,parentId:"chapter",name:x.snapshot.ledger.rows.copy.name,sha256:sha},r={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey,originalId,originalPreserved:true,canonSelected:false,path,id:"copy",parentId:"chapter",version:"1",blob,sha256:sha,bytes:3,mime:"text/plain",destinationReadbackVerified:true,destinationLocationVerified:true};
  Object.assign(x.snapshot.artifactView,{mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{copy:{intent:j,receipt:r}}});
  x.snapshot.ledger.rows.copy.originMeta.tags=strip?{}:{novelV6Writer:"writer",novelV6Placement:key};
 }
 ok("verified legacy repair matches ordinary mirror path without claiming fresh proof",find(change(x=>repaired(x)),"GIT_PATH").status==="MIRROR_RECEIPT_METADATA_MATCH");
 ok("stripped repair markers cannot assert mirror metadata match",find(change(x=>repaired(x,true)),"GIT_PATH").status==="MIRROR_RECEIPT_OR_VERSION_REVIEW");
 ok("private stage excluded from source routing",p.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length===1&&find(p,"PRIVATE_STAGE").status==="STAGE_RECEIPT_METADATA_MATCH");
 p=change(x=>x.snapshot.ledger.rows.doc.version="8");ok("stale source version",find(p,"DRIVE_REPRESENTATION").status==="BASELINE_SOURCE_VERSION_CHANGED"&&find(p,"PRIVATE_STAGE").currentSourceVersion===false);
 p=change(x=>x.tree.tree=[g(folder+"/移動.txt")]);ok("wrong location distinct from correct route",find(p,"DRIVE_REPRESENTATION").status==="CONTENT_ELSEWHERE_RECEIPT_MATCH");
 ok("different Git blob",find(change(x=>x.tree.tree=[g(path,"d".repeat(40))]),"DRIVE_REPRESENTATION").status==="GIT_VERSION_DIFFERENCE");
 ok("missing stage ledger row does not assert actual deletion",find(change(x=>delete x.snapshot.ledger.rows.stage),"DRIVE_REPRESENTATION").stageStatus==="STAGE_NOT_OBSERVED_IN_LEDGER");
 ok("stage metadata mismatch",find(change(x=>x.snapshot.ledger.rows.stage.version="2"),"DRIVE_REPRESENTATION").status==="ROUTE_GIT_MATCH_PRIVATE_STAGE_REVIEW");
 ok("chapter collision",change(x=>x.snapshot.ledger.rows.other=source("other","121_另一章.txt","src")).rows.filter(r=>r.status==="ROUTE_CLAIM_REVIEW").length===2);
 ok("duplicate mirror path",find(change(x=>x.snapshot.ledger.rows.extra=source("extra","121_章_Gemini版.txt","chapter","text/plain","1")),"GIT_PATH").status==="MIRROR_PATH_COLLISION");
 ok("legacy hint not proof",find(change(x=>x.placementRows.mirror={kind:"LEGACY_PATH_HINT",path,objectId:"copy"}),"GIT_PATH").status==="LEGACY_HINT_REQUIRES_ADOPTION");
 p=change(x=>x.tree.tree=[]);ok("missing route and mirror-only path",find(p,"DRIVE_REPRESENTATION").status==="ROUTE_DESTINATION_ABSENT"&&find(p,"DRIVE_MIRROR").status==="MIRROR_ONLY_PATH_REVIEW");
 ok("unclassified files visible",change(x=>x.snapshot.ledger.rows.unknown=source("unknown","備忘.txt","root")).rows.some(r=>r.sourceId==="unknown"&&r.status==="UNCLASSIFIED"));
 ok("removed source history",change(x=>x.snapshot.ledger.rows.old={id:"old",status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"}).rows.some(r=>r.sourceId==="old"&&r.kind==="DRIVE_HISTORY"));
 ok("symlink review",change(x=>x.tree.tree.push({...g("小說/Test/link"),mode:"120000"})).rows.some(r=>r.status==="GIT_ENTRY_TYPE_REVIEW"));
 ok("unmanaged derivative-looking path review",change(x=>x.tree.tree.push(g("小說/Test/衍生閱讀/手寫.md"))).rows.some(r=>r.status==="DERIVED_OR_HISTORY_PATH_REVIEW"));
 p=change(x=>{x.snapshot.ledger.rows.doc.mime="application/vnd.google-apps.document";x.snapshot.ledger.rows.doc.name="121_章";});ok("Docs TXT DOCX and native gaps separate",p.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length===2&&find(p,"NATIVE_COVERAGE").status==="NATIVE_BUNDLE_REVIEW");
 ok("shared scope rejected",fails(()=>change(x=>x.snapshot.observed.sharedRosterEmpty=false)));
 ok("truncated tree rejected",fails(()=>change(x=>x.tree.truncated=true)));
 ok("duplicate tree rejected",fails(()=>change(x=>x.tree.tree.push(g(path)))));
 ok("empty replay does not reset report",S.canonical(run(fixture()))===S.canonical(change(x=>{x.snapshot.ledger.revision=2;x.snapshot.observed.inventoryRevision=2;})));
 let pair=verifyProjection(fixture());ok("projection retains exact two candidate kinds and all denominator counts",pair.projection.rows.length===2&&pair.projection.metadataRows>pair.projection.rows.length);
 const bulk=fixture();for(let i=0;i<1000;i++){let id="history"+i;bulk.snapshot.ledger.rows[id]={id,status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"};}
 pair=verifyProjection(bulk);ok("1000 history rows counted but not retained or sorted by candidate projection",pair.projection.rows.length===2&&pair.projection.metadataRows===pair.full.rows.length&&pair.projection.kinds.DRIVE_HISTORY===1000);
 const repeated=fixture();repeated.tree.tree=[];for(let i=0;i<1000;i++)repeated.tree.tree.push(g("小說/Test/other/"+i+".txt"));
 pair=verifyProjection(repeated);ok("many equal-content alternate paths preserve exact route status and denominator",pair.projection.rows.find(r=>r.kind==="DRIVE_REPRESENTATION").status==="CONTENT_ELSEWHERE_RECEIPT_MATCH"&&pair.full.rows.find(r=>r.kind==="DRIVE_REPRESENTATION").alternateCount===1000);
 const range=fixture(),k="d".repeat(64),m="e".repeat(64),row={key:k,status:"PRIVATE_VERIFIED",sourceId:"doc",sourceVersion:"7",representation:"RAW_RANGE",originalMime:"text/plain",mime:"application/octet-stream",path,objectId:"range",destinationVersion:"1",sha256:sha,bytes:4,name:"V6_RANGE_"+k+".bin",rangeBaseKey:sha,prefixSha256:sha,rangeTotal:8,rangeStep:4,rangeIndex:0,rangeStart:0,rangeEnd:4},manifest={...row,key:m,objectId:"manifest",representation:"RAW_RANGE_MANIFEST",mime:"application/json",name:"V6_RANGE_MANIFEST_"+m+".json",bytes:100,rangeCount:2,sourceSha256:null};
 range.snapshot.artifactView.receipts={range:row,manifest};delete range.snapshot.ledger.rows.stage;range.snapshot.ledger.rows.range=source("range",row.name,"raw",row.mime,"1",4,{novelV6Writer:"writer",novelV6Intent:k});range.snapshot.ledger.rows.manifest=source("manifest",manifest.name,"raw",manifest.mime,"1",100,{novelV6Writer:"writer",novelV6Intent:m});
 pair=verifyProjection(range);ok("range and manifest independently counted, not whole stage",pair.full.rows.filter(r=>r.kind==="PRIVATE_RANGE_ARTIFACT").length===2&&pair.projection.kinds.PRIVATE_RANGE_ARTIFACT===2&&pair.full.rows.every(r=>r.kind!=="PRIVATE_RANGE_ARTIFACT"||!r.fullFileReadbackVerified)&&pair.full.rows.find(r=>r.kind==="DRIVE_REPRESENTATION").stageStatus==="STAGE_RECEIPT_REQUIRED");
 ok("range artifact cannot appear as original or full replica",core.managedArtifact(range.snapshot.ledger.rows.range,range.snapshot.artifactView).status==="PRIVATE_RANGE_ARTIFACT_METADATA_MATCH");
 range.snapshot.ledger.rows.range.version="2";ok("range destination version mismatch remains review",run(range).rows.some(r=>r.kind==="PRIVATE_RANGE_ARTIFACT"&&r.status==="RANGE_ARTIFACT_METADATA_REVIEW"));
 range.snapshot.artifactView.receipts.range.rangeEnd=5;ok("malformed range receipt rejected",fails(()=>run(range)));
 const pp=fixture(),ps=pp.snapshot.artifactView.receipts.stage,pk="f".repeat(64),ppath="小說/Test/01_章節/GEMINI_120章起/_V6_PRIVATE_SOURCE/id_646f63/v_7/RAW/121_章_Gemini版.txt";
 const intent={operation:"PRIVATE_PROJECT_CREATE_09",key:pk,objectId:"projectfile",parentId:"privateproject",name:path.split("/").pop(),path:ppath,originalPath:path,sourceId:"doc",sourceVersion:"7",representation:"RAW",sourceStageId:"stage",sourceStageKey:ps.key,sourceStageVersion:ps.destinationVersion,sha256:ps.sha256,bytes:ps.bytes,mime:ps.mime};
 const pr={...intent,kind:"PRIVATE_PROJECT_FILE",intentKey:pk,id:intent.objectId,version:"1",authority:"PRIVATE_PROJECT_VERSION_ONLY",canonSelected:false,publicationAuthorized:false,destinationReadbackVerified:true,destinationLocationVerified:true};
 pp.snapshot.ledger.rows.privateproject=f("privateproject","_V6_PRIVATE_SOURCE","chapter");pp.snapshot.ledger.rows.projectfile=source("projectfile",intent.name,"privateproject",ps.mime,"1",3,{novelV6Placement:pk,novelV6Writer:"writer",novelV6Derived:"PRIVATE_PROJECT_VERSION"});
 Object.assign(pp.snapshot.artifactView,{mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{projectfile:{intent,receipt:pr}}});pp.placementRows.project=pr;
 const pst=()=>find(run(pp),"PRIVATE_PROJECT")?.status;
 ok("private project exact stage and destination metadata counted separately",pst()==="PRIVATE_PROJECT_RECEIPT_METADATA_MATCH"&&run(pp).rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length===1);
 pp.snapshot.ledger.rows.doc.version="8";ok("source edit keeps prior private project history",pst()==="PRIVATE_PROJECT_SOURCE_HISTORY");pp.snapshot.ledger.rows.doc.version="7";
 pp.snapshot.ledger.rows.doc.parents=["root"];ok("same source moved out of approved route never current",pst()==="PRIVATE_PROJECT_ROUTE_CHANGED_REVIEW");pp.snapshot.ledger.rows.doc.parents=["src"];
 pp.snapshot.ledger.rows.doc.status="UNAVAILABLE_KEEP_HISTORY";ok("unavailable source keeps prior project receipt as history",pst()==="PRIVATE_PROJECT_SOURCE_HISTORY");delete pp.snapshot.ledger.rows.doc.status;
 ok("restored source is observed again without rewriting history",pst()==="PRIVATE_PROJECT_RECEIPT_METADATA_MATCH");
 pp.snapshot.ledger.rows.projectfile.originMeta.tags={};ok("stripped target markers retain managed identity but deny metadata match",pst()==="PRIVATE_PROJECT_ARTIFACT_REVIEW"&&core.managedArtifact(pp.snapshot.ledger.rows.projectfile,pp.snapshot.artifactView).authority==="NO_NEW_SOURCE_UNTIL_REVIEW");
 const native=fixture();native.snapshot.ledger.rows.doc.mime="application/vnd.google-apps.document";native.snapshot.ledger.rows.doc.name="121_章";pair=verifyProjection(native);ok("native coverage remains counted without retaining its diagnostic detail",pair.projection.kinds.NATIVE_COVERAGE===1&&pair.projection.rows.every(r=>r.kind!=="NATIVE_COVERAGE"));
 return out;
}
function testV6LibraryAuditPages(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",journalFolderId:"pj"},options={inputPin:"a".repeat(64),pageSize:2,allowInitialize:true},plan={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",overall:"PARTIAL",coverage:{freshByteReadback:false},head:"b".repeat(40),routeRevision:1,epoch:"e",rows:[{kind:"x",status:"a"},{kind:"x",status:"b"},{kind:"x",status:"c"}],counts:{a:1,b:1,c:1},kinds:{x:3}};
 function fixture(){const f={heads:new Map(),objects:new Map(),seq:0,allowed:true};f.io={digest,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};f.open=()=>buildV6LibraryAuditPages(S,f.io,b);f.step=(p=plan,o=options,guard=()=>f.allowed)=>f.open().step(p,o,guard);return f;}
 let f=fixture();ok("initialization explicit",fails(()=>f.step(plan,{...options,allowInitialize:false})));
 ok("candidate projection cannot be published as a full library report",fails(()=>f.step({...plan,projection:"BYTE_CANDIDATE_ONLY",metadataRows:100})));
 ok("seal precedes report writes",f.step().status==="AUDIT_STORE_INITIALIZED"&&f.seq===0&&f.open().latest()===null);
 ok("bounded first page not complete",f.step().status==="AUDIT_SNAPSHOT_PROGRESS"&&f.open().latest().page.end===2&&f.open().latest(true)===null);
 const first=f.open().latest();ok("next invocation resumes",f.step().status==="AUDIT_SNAPSHOT_RECORDED"&&f.open().latest(true).page.previousPage.id===first.ref.id);
 ok("same snapshot no repeated write",f.step().status==="AUDIT_SNAPSHOT_ALREADY_RECORDED"&&f.seq===2);
 const old=f.open().latest(true),changed={...plan,head:"c".repeat(40)};ok("new generation preserves previous complete report",f.step(changed).status==="AUDIT_SNAPSHOT_PROGRESS"&&f.open().latest().page.start===0&&f.open().latest(true).ref.id===old.ref.id);
 ok("history accessible by exact reference",f.open().previous(first.ref).page.end===2);
 ok("verified contiguous previous-page traversal",f.open().preceding(old.ref).ref.id===first.ref.id&&f.open().preceding(first.ref)===null);
 const raw=f.objects.get(first.ref.id);f.objects.set(first.ref.id,"bad");ok("historical page tampering detected on traversal",fails(()=>f.open().preceding(old.ref)));f.objects.set(first.ref.id,raw);
 const current=f.open().latest();f.objects.set(current.ref.id,"corrupted");ok("tampered page blocks continuation",fails(()=>f.step(changed)));
 f=fixture();f.step();let calls=0;ok("changed guard after write does not advance",f.step(plan,options,()=>++calls===1).status==="AUDIT_INPUT_CHANGED"&&f.open().latest()===null&&f.seq===1);
 f=fixture();f.step();f.heads.delete("v6_library_audit_binding");ok("partial seal refused",fails(()=>f.step()));
 f=fixture();f.step();f.allowed=false;ok("revocation blocks write",f.step().status==="AUDIT_INPUT_CHANGED"&&f.seq===0);
 f=fixture();f.step();f.step();ok("changed binding cannot read page",fails(()=>buildV6LibraryAuditPages(S,f.io,{...b,rootId:"another"}).latest()));
 return out;
}


/* 54: independently discover exact text already present in Git for the
 * explicitly reviewed Franiya restart project. Private receipts only.
 * No guess from title, no source modification, no route or Canon grant. */
const V6_REVERSE_MATCH_SCOPE_54=Object.freeze({rootName:"全球劇變末世（芙蘭妮雅線）｜重啟新版（設定與正文）",subfolder:"01_正文",project:"小說/全球劇變末世（芙蘭妮雅線）",archive:"小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/"});
function v6ReverseMatchTree54(tree,head,scope){
 const hash=x=>/^[a-f0-9]{40}$/.test(x||""),m=new Map(),paths=new Set();
 if(!hash(head)||!hash(tree?.sha)||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_REVERSE_TREE");
 for(const r of tree.tree){
  if(!r||typeof r.path!=="string"||!r.path||paths.has(r.path))throw Error("V6_REVERSE_TREE_PATH");
  paths.add(r.path);
  if(r.type!=="blob")continue;
  if(!hash(r.sha)||!Number.isSafeInteger(r.size)||r.size<0)throw Error("V6_REVERSE_TREE_BLOB");
  if(!["100644","100755"].includes(r.mode))continue;
  const k=r.sha+":"+r.size;if(!m.has(k))m.set(k,[]);m.get(k).push(r.path);
 }
 if(!paths.has(scope.project))throw Error("V6_REVERSE_PROJECT");
 return m;
}
function v6ReverseMatch54(env,scope,source,treeIndex){
 const before=env.meta(source.id),same=(a,b)=>env.canonical(a)===env.canonical(b);
 if(!same(before,source)||!env.authorized(source))throw Error("V6_REVERSE_SOURCE_CHANGED");
 const bytes=env.exportText(source);
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>env.maxBytes)throw Error("V6_REVERSE_EXPORT_LIMIT");
 const blob=env.gitBlob(bytes),sha256=env.digestBytes(bytes);
 if(!/^[a-f0-9]{40}$/.test(blob)||!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_REVERSE_DIGEST");
 const all=treeIndex.get(blob+":"+bytes.length)||[],inProject=all.filter(p=>p.startsWith(scope.project+"/")),archived=inProject.filter(p=>p.startsWith(scope.archive)&&p.endsWith(".txt"));
 let status="REVERSE_TEXT_NOT_IN_PINNED_GIT",path=null;
 if(all.length){
  // Full equality of the actual Git blob and the native export, not just
  // matching titles or hash metadata. A unique reviewed archive is a
  // candidate only; multiple versions/paths remain explicit review.
  const git=env.gitBytes(blob);
  if(git.length!==bytes.length||env.digestBytes(git)!==sha256||Array.from(git).some((x,i)=>(x&255)!==(bytes[i]&255)))throw Error("V6_REVERSE_GIT_BYTES");
  if(archived.length===1&&inProject.length===1&&all.length===1){status="REVERSE_EXACT_ARCHIVE_CANDIDATE";path=archived[0];}
  else status=inProject.length?"REVERSE_EXACT_MULTIPLE_OR_NONARCHIVE_REVIEW":"REVERSE_EXACT_OTHER_SCOPE_REVIEW";
 }
 if(!same(env.meta(source.id),before)||!env.authorized(source)||!env.current())throw Error("V6_REVERSE_SOURCE_CHANGED");
 return {sourceId:source.id,sourceVersion:source.version,sourceName:source.name,bytes:bytes.length,blob,sha256,status,path,matchCount:all.length,projectMatchCount:inProject.length,archiveMatchCount:archived.length,sourceTextVerified:true,publicWritesAuthorized:false,routeApproved:false,nativeOriginalVerified:false};
}
function v6ReverseMatchStep54(S,env,scope){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),roster=env.roster(),head=env.head(),tree=env.tree(head),idx=v6ReverseMatchTree54(tree,head,scope);
 if(!Array.isArray(roster)||roster.length>128||new Set(roster.map(x=>x.id)).size!==roster.length||roster.some(x=>!v6SharedFileId(x.id)||!/^\d{1,40}$/.test(x.version||""))||!env.current())throw Error("V6_REVERSE_ROSTER");
 const pin=env.digest(S.canonical([scope,head,tree.sha,roster])),old=env.read();
 const check=()=>env.current()&&env.head()===head&&same(env.roster(),roster);
 if(old&&old.schema!==1)throw Error("V6_REVERSE_STATE");
 const r=old?.pin===pin?old:{schema:1,pin,head,tree:tree.sha,next:0,total:roster.length,rows:[]};
 if(r.head!==head||r.tree!==tree.sha||r.total!==roster.length||!Number.isSafeInteger(r.next)||r.next<0||r.next>r.total||!Array.isArray(r.rows)||r.rows.length!==r.next||r.rows.some((x,i)=>x.sourceId!==roster[i].id||x.sourceVersion!==roster[i].version||x.sourceName!==roster[i].name||!["REVERSE_EXACT_ARCHIVE_CANDIDATE","REVERSE_EXACT_MULTIPLE_OR_NONARCHIVE_REVIEW","REVERSE_EXACT_OTHER_SCOPE_REVIEW","REVERSE_TEXT_NOT_IN_PINNED_GIT"].includes(x.status)||x.sourceTextVerified!==true||x.routeApproved!==false||x.publicWritesAuthorized!==false||x.nativeOriginalVerified!==false||!Number.isSafeInteger(x.bytes)||x.bytes<0||x.bytes>env.maxBytes||!/^[a-f0-9]{40}$/.test(x.blob||"")||!/^[a-f0-9]{64}$/.test(x.sha256||"")||![x.matchCount,x.projectMatchCount,x.archiveMatchCount].every(n=>Number.isSafeInteger(n)&&n>=0)||x.archiveMatchCount>x.projectMatchCount||x.projectMatchCount>x.matchCount||x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&(x.matchCount!==1||x.projectMatchCount!==1||x.archiveMatchCount!==1||typeof x.path!=="string"||!x.path.startsWith(scope.archive)||!x.path.endsWith(".txt")||!(idx.get(x.blob+":"+x.bytes)||[]).includes(x.path))||x.status!=="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&x.path!==null))throw Error("V6_REVERSE_STATE_IDENTITY");
 const summary=(status,n)=>{
  const claims=new Map();for(const x of n.rows)if(x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE")claims.set(x.path,(claims.get(x.path)||0)+1);
  const exactArchiveCandidates=n.rows.filter(x=>x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&claims.get(x.path)===1).length;
  return {status,overall:"PARTIAL",scope:"ONE_REVIEWED_PROJECT",processed:n.next,total:n.total,exactArchiveCandidates,review:n.next-exactArchiveCandidates,head,wholeDriveVerified:false,routeApproved:false,publicWritesAuthorized:false,nativeOriginalVerified:false};
 };
 if(r.next===r.total){if(!check())throw Error("V6_REVERSE_ROSTER_CHANGED");if(!same(old,r))env.write(r);return summary("REVERSE_MATCH_SNAPSHOT_RECORDED",r);}
 const row=v6ReverseMatch54(env,scope,roster[r.next],idx);
 if(!check()||!same(env.read(),old))throw Error("V6_REVERSE_ROSTER_CHANGED");
 const next={...r,next:r.next+1,rows:[...r.rows,row]};
 env.write(next);if(!same(env.read(),next))throw Error("V6_REVERSE_STATE_READBACK");
 return summary(next.next===next.total?"REVERSE_MATCH_SNAPSHOT_RECORDED":"REVERSE_MATCH_PROGRESS",next);
}
function novelV6ReverseMatchLane54_(cfg,budget){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings.placement,writer=ScriptApp.getScriptId(),scope=V6_REVERSE_MATCH_SCOPE_54,raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(cfg.reverseMatchApproved!==true||cfg.writerId!==writer||cfg.isolated!==true||cfg.publicWritesEnabled!==false||!same(JSON.parse(raw||"null"),cfg)||!cfg.bindings.transfer||b.writerId!==writer||b.rootId!==cfg.bindings.transfer.rootId)return {status:"REVERSE_MATCH_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const io=novelV5PrivateIO_(b.journalFolderId,writer),ns="v6_reverse_match_54",F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",fields="id,name,mimeType,parents,version,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)";
 const meta=id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true})),owner=id=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner";};
 const priv=(m,parent,mime)=>m&&v6SharedFileId(m.id)&&m.mimeType===mime&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[parent])&&!Object.keys(m.appProperties||{}).some(k=>/^novelV[56]/.test(k));
 const list=parent=>{const rows=[],tokens=new Set();let t=null;for(let i=0;i<10;i++){const x=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed = false",corpora:"user",spaces:"drive",pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(t?{pageToken:t}:{})}));if(!x||x.incompleteSearch||!Array.isArray(x.files))throw Error("V6_REVERSE_LIST");rows.push(...x.files);if(rows.length>10000)throw Error("V6_REVERSE_LIST_LIMIT");if(!x.nextPageToken)return rows;if(tokens.has(x.nextPageToken))throw Error("V6_REVERSE_CURSOR");t=x.nextPageToken;tokens.add(t);}throw Error("V6_REVERSE_LIST_LIMIT");};
 const current=()=>p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,root=novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id;
 if(root!==b.rootId||!v6SharedFileId(root))throw Error("V6_REVERSE_ROOT");
 let allowed=null;
 const roster=()=>{
  budget.check();const found=list(root).filter(x=>x.name===scope.rootName);
  if(found.length!==1||!priv(found[0],root,F)||!owner(found[0].id))throw Error("V6_REVERSE_PROJECT_FOLDER");
  const a=found[0],children=list(a.id),subs=children.filter(x=>x.name===scope.subfolder);
  if(subs.length!==1||!priv(subs[0],a.id,F)||!owner(subs[0].id))throw Error("V6_REVERSE_CHAPTER_FOLDER");
  const z=subs[0],nested=list(z.id),rows=[...children.filter(x=>x.mimeType===D),...nested.filter(x=>x.mimeType===D)];
  // Other folders or file types are not read or silently treated as covered.
  allowed={a,z};return rows.map(x=>{if(!priv(x,x.parents?.[0],D)||![a.id,z.id].includes(x.parents[0])||x.capabilities?.canDownload!==true||!/^\d{1,40}$/.test(x.version||""))throw Error("V6_REVERSE_SOURCE_SCOPE");return x;}).sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);
 };
 const authorized=m=>{if(!allowed||!current()||!priv(m,m.parents?.[0],D)||![allowed.a.id,allowed.z.id].includes(m.parents[0])||m.capabilities?.canDownload!==true)return false;return same(meta(allowed.a.id),allowed.a)&&same(meta(allowed.z.id),allowed.z)&&owner(allowed.a.id)&&owner(allowed.z.id)&&owner(m.id);};
 const digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 const exportText=m=>{const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(m.id)+"/export?mimeType=text%2Fplain",{headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));const status=r.getResponseCode();budget.http(status,r.getAllHeaders());if(status!==200)throw Error("V6_REVERSE_EXPORT_HTTP");return r.getContent();};
 const read=()=>{const h=io.head(ns);if(!h)return null;if(h.schema!==1||!v6SharedFileId(h.id)||!/^[a-f0-9]{64}$/.test(h.sha256||""))throw Error("V6_REVERSE_POINTER");const t=io.get(h.id);if(io.digest(t)!==h.sha256)throw Error("V6_REVERSE_POINTER");return JSON.parse(t);};
 const write=r=>{if(!current())throw Error("V6_REVERSE_CONFIG_CHANGED");const t=S.canonical(r);if(t.length>350000)throw Error("V6_REVERSE_STATE_LIMIT");const h={schema:1,id:io.put(ns,t),sha256:io.digest(t)};if(io.get(h.id)!==t||!current())throw Error("V6_REVERSE_READBACK");io.setHead(ns,h);if(!same(io.head(ns),h))throw Error("V6_REVERSE_POINTER_READBACK");};
 return io.lock(()=>v6ReverseMatchStep54(S,{canonical:S.canonical,digest:io.digest,digestBytes,gitBlob:nsSha_,gitBytes:nsGitBytes_,maxBytes:8*1024*1024,meta,authorized,exportText,current,roster,head:()=>nsGh_("/git/ref/heads/main").object.sha,tree:h=>{const c=nsGh_("/git/commits/"+h),t=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(c.sha!==h||t.sha!==c.tree.sha)throw Error("V6_REVERSE_TREE_PIN");return t;},read,write},scope));
}
function novelV6ReverseMatchStatus54(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true)return {status:"REVERSE_MATCH_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const h=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),r=h?.lanes?.REVERSE_MATCH;
 return {status:r?.lastStatus||"REVERSE_MATCH_NOT_RUN",overall:"PARTIAL",historyOnly:true,scope:"ONE_REVIEWED_PROJECT",progress:r?.reverseMatchProgress||null,wholeDriveVerified:false,publicWritesAuthorized:false};
}
function testV6ReverseMatch54(S){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(40),G="b".repeat(40),D="c".repeat(64),scope={project:"小說/P",archive:"小說/P/archive/"};
 function fixture(){const x={head:H,rows:[{id:"a",version:"1",name:"same"},{id:"b",version:"2",name:"same"}],state:null,live:true,reads:0,writes:0,entries:[{path:"小說/P",type:"tree"},{path:"小說/P/archive/a.txt",type:"blob",mode:"100644",sha:G,size:2}]},env={canonical:S.canonical,digest:s=>D+":"+s,digestBytes:()=>D,gitBlob:()=>G,gitBytes:()=>[1,2],maxBytes:8,meta:id=>x.rows.find(r=>r.id===id),authorized:()=>x.live,exportText:()=>{x.reads++;return [1,2];},current:()=>x.live,roster:()=>x.rows.map(r=>({...r})),head:()=>x.head,tree:()=>({sha:H,truncated:false,tree:x.entries}),read:()=>x.state,write:r=>{x.writes++;x.state=JSON.parse(JSON.stringify(r));}};x.env=env;x.run=()=>v6ReverseMatchStep54(S,env,scope);return x;}
 let x=fixture();ok("unique exact archive candidate",x.run().exactArchiveCandidates===1&&x.state.rows[0].routeApproved===false);
 const dup=x.run();ok("same name distinct sources preserved",dup.processed===2&&x.state.rows[0].sourceId!==x.state.rows[1].sourceId);ok("two sources claiming same path stay review",dup.exactArchiveCandidates===0&&dup.review===2);
 ok("complete rerun no repeated export",x.run().status==="REVERSE_MATCH_SNAPSHOT_RECORDED"&&x.reads===2);
 x.rows[0].version="3";ok("source version restarts evidence",x.run().processed===1&&x.state.rows[0].sourceVersion==="3");
 x=fixture();x.entries.push({...x.entries[1],path:"小說/P/archive/b.txt"});ok("duplicate Git blob ambiguous",x.run().review===1&&x.state.rows[0].path===null);
 x=fixture();x.entries[1].path="小說/Other/a.txt";ok("other project never becomes route",x.run().review===1&&x.state.rows[0].status==="REVERSE_EXACT_OTHER_SCOPE_REVIEW");
 x=fixture();x.entries[1].sha=H;ok("unmatched is explicit",x.run().review===1&&x.state.rows[0].status==="REVERSE_TEXT_NOT_IN_PINNED_GIT");
 x=fixture();x.env.gitBytes=()=>[1,3];ok("hash collision or unequal bytes refused",fail(x.run)&&!x.state);
 x=fixture();x.env.authorized=()=>false;ok("unapproved source never exported",fail(x.run)&&x.reads===0);
 x=fixture();x.env.exportText=()=>{x.rows[0].version="9";return [1,2];};ok("concurrent source change blocks evidence",fail(x.run)&&!x.state);
 x=fixture();x.env.exportText=()=>{x.head="d".repeat(40);return [1,2];};ok("Git head race blocks evidence",fail(x.run)&&!x.state);
 x=fixture();x.env.exportText=()=>new Array(9).fill(1);ok("export size cap",fail(x.run)&&!x.state);
 x=fixture();x.env.write=()=>{};ok("checkpoint readback required",fail(x.run)&&!x.state);
 x=fixture();x.entries.push(x.entries[1]);ok("duplicate tree path rejected",fail(x.run)&&x.reads===0);
 x=fixture();x.run();x.state.rows[0].path="小說/P/archive/foreign.txt";ok("invalid stored candidate rejected",fail(x.run)&&x.reads===1);
 return t;
}
