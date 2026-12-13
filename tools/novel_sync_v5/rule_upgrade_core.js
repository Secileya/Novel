/* V6 adapted rule upgrade (V5 historical branch unchanged): pure, read-only routing and source-to-destination audit. No publication authority, no I/O, no Canon selection. */
// Stable private project path: injectively encode the full source identity.
function v6PrivateNativeSourcePath02(path,id){
 if(typeof path!=="string"||!path.startsWith("小說/")||!path.includes("/Drive來源保全_非正史/")||!path.endsWith(".txt")||typeof id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(id))return null;
 const n=path.lastIndexOf("/"),parent=path.slice(0,n),leaf=path.slice(n+1),encoded=Array.from(id,c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join(""),marker=["_V6_NATIVE_SOURCE",...encoded.match(/.{1,120}/g).map(x=>"id_"+x)].join("/");
 return parent.endsWith("/"+marker)?path:parent+"/"+marker+"/"+leaf;
}
function createRuleCore(){
 const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\u0000-\u001f\u007f]/.test(x)&&x!=="."&&x!==".."&&!x.startsWith(".");
 const path=x=>typeof x==="string"&&x.length<=1800&&x.split("/").every(seg)&&x.startsWith("小說/")&&x.split("/").length>=3;
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const int=x=>Number.isSafeInteger(x)&&x>=0;
 const DOC="application/vnd.google-apps.document";
 const rawExt=/\.(md|txt|json|csv|tsv|pdf|png|webp|jpe?g|gif|svg|docx|xlsx|pptx|markdown|zip)$/i;
 const secret=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 const blocked=/(?:^|\/)(?:AGENTS\.md|tools|_V6_PRIVATE_SOURCE|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i;
 const outputPath=x=>path(x)&&!blocked.test(x)&&!secret.test(x);
 function validate(c){
  if(!c||c.schema!==1||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>2000)throw Error("INVALID_ROUTE_TABLE");
  const ids=new Set();
  for(const r of c.rules){
   if(!r||!safeId(r.key)||ids.has(r.key)||!["file","folder"].includes(r.kind)||!safeId(r.sourceId)||!safeId(r.parentId)||!seg(r.sourceName)||!outputPath(r.destination)||!["chapter","plain"].includes(r.layout)||!["native_text","raw","auto"].includes(r.format)||r.reviewed!==true||!safeId(r.projectId)||!safeId(r.lineId)||!["parallel","unselected"].includes(r.edition))throw Error("INVALID_ROUTE");
   if(r.kind==="file"&&(r.layout!=="plain"||r.format==="auto"||r.descendants!==undefined))throw Error("EXACT_FILE_REQUIRES_EXACT_PATH");
   if(r.kind==="file"&&(r.format==="native_text"?!r.destination.endsWith(".txt"):!rawExt.test(r.destination)))throw Error("FILE_FORMAT");
   if(r.layout==="chapter"&&(r.kind!=="folder"||!int(r.firstChapter)||r.firstChapter<1||!/(?:^|\/)01_章節\/GEMINI_[^/]+$/.test(r.destination)))throw Error("INVALID_CHAPTER_ROUTE");
   if(r.descendants!==undefined&&(r.kind!=="folder"||r.layout!=="plain"||r.descendants!=="preserve"))throw Error("INVALID_DESCENDANT_POLICY");
   if(r.allowZip!==undefined&&typeof r.allowZip!=="boolean")throw Error("INVALID_ZIP_POLICY");
   ids.add(r.key);
  }
  return c;
 }
 // view is supplied only by the private journal reader, not by source files.
 function managedArtifact(meta,view){
  if(!meta||!safeId(meta.id))return null;
  const o=meta.originMeta||{},t=o.tags||{},known=view&&view.receipts&&Object.prototype.hasOwnProperty.call(view.receipts,meta.id)?view.receipts[meta.id]:null;
  const shared=view&&view.sharedReceipts&&Object.prototype.hasOwnProperty.call(view.sharedReceipts,meta.id)?view.sharedReceipts[meta.id]:null;
  if(shared||view?.sharedNativeReceipts&&Object.prototype.hasOwnProperty.call(view.sharedNativeReceipts,meta.id)||t.novelV6NativeCandidate)return {status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  const mirror=view&&view.mirrorReceipts&&Object.prototype.hasOwnProperty.call(view.mirrorReceipts,meta.id)?view.mirrorReceipts[meta.id]:null;
  if(mirror){
   const r=mirror.receipt,j=mirror.intent;
   if(["PRIVATE_PROJECT_CREATE_09","FAMILY_GENERATION_CREATE"].includes(j?.operation)){
    const project=j.operation==="PRIVATE_PROJECT_CREATE_09",valid=view.mirrorVerifiedBinding===true&&r&&r.kind===(project?"PRIVATE_PROJECT_FILE":"FAMILY_GENERATION_FILE")&&r.id===meta.id&&j.objectId===meta.id&&r.intentKey===j.key&&r.path===j.path&&r.parentId===j.parentId&&r.version===meta.version&&j.name===meta.name&&r.mime===meta.mime&&r.sha256===j.sha256&&r.bytes===j.bytes&&o.size===String(r.bytes)&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!meta.driveId&&meta.parents?.length===1&&meta.parents[0]===r.parentId&&t.novelV6Writer===view.mirrorWriterId&&t.novelV6Placement===j.key&&t.novelV6Derived===(project?"PRIVATE_PROJECT_VERSION":"FAMILY_GENERATION")&&r.destinationReadbackVerified===true&&r.destinationLocationVerified===true;
    return valid?{status:project?"PRIVATE_PROJECT_ARTIFACT_METADATA_MATCH":"FAMILY_GENERATION_ARTIFACT_METADATA_MATCH",authority:"NO_NEW_SOURCE"}:{status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
   }
   const repair=j?.operation==="G2D_LEGACY_REPAIR",good=view.mirrorVerifiedBinding===true&&r&&j&&r.kind===(repair?"VERIFIED_LEGACY_REPAIR":"VERIFIED_MIRROR_VERSION")&&(!repair||r.candidateKey===j.candidateKey&&r.originalId===j.originalId&&r.originalPreserved===true&&r.canonSelected===false&&r.destinationReadbackVerified===true&&r.destinationLocationVerified===true)&&r.id===meta.id&&j.objectId===meta.id&&r.intentKey===j.key&&r.path===j.path&&r.parentId===j.parentId&&r.version===meta.version&&j.name===meta.name&&r.mime===meta.mime&&r.sha256===j.sha256&&Number.isSafeInteger(r.bytes)&&r.bytes>=0&&o.size===String(r.bytes)&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===r.parentId&&t.novelV6Writer===view.mirrorWriterId&&t.novelV6Placement===j.key;
   return good?{status:repair?"PRIVATE_MIRROR_REPAIR_VERIFIED":"PRIVATE_MIRROR_VERSION_VERIFIED",path:r.path,originalPath:r.originalPath,blob:r.blob,authority:"NO_NEW_SOURCE"}:{status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  }
  const native=view&&view.nativeReceipts&&Object.prototype.hasOwnProperty.call(view.nativeReceipts,meta.id)?view.nativeReceipts[meta.id]:null;
  const evidence=view&&view.evidenceReceipts&&Object.prototype.hasOwnProperty.call(view.evidenceReceipts,meta.id)?view.evidenceReceipts[meta.id]:null;
  const reading=view&&view.readingReceipts&&Object.prototype.hasOwnProperty.call(view.readingReceipts,meta.id)?view.readingReceipts[meta.id]:null;
  if(reading||evidence||native||t.novelV6Native)return {status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
  const hinted=!!(t.novelV6Writer||t.novelV6Intent||t.novelV6Placement||t.novelV6Derived||["v6_transfer_journal","v6_placement_intents","v6_native_copy","v6_native_evidence","v6_reading","v6_work_index_drive","v6_work_index_mirror","v6_library_audit","v6_byte_audit","v6_shared_preservation","v6_shared_native_copy"].includes(t.novelV5Scope));
  if(!hinted&&!known)return null;
  const valid=known&&view&&view.verifiedBinding===true&&known.status==="PRIVATE_VERIFIED"&&known.objectId===meta.id&&known.sourceId!==meta.id&&/^[a-f0-9]{64}$/.test(known.key||"")&&/^[a-f0-9]{64}$/.test(known.sha256||"")&&typeof known.destinationVersion==="string"&&known.destinationVersion===meta.version&&known.name===meta.name&&known.mime===meta.mime&&Number.isSafeInteger(known.bytes)&&known.bytes>=0&&o.size===String(known.bytes)&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===view.folderId&&t.novelV6Writer===view.writerId&&t.novelV6Intent===known.key;
  return valid?{status:["RAW_RANGE","RAW_RANGE_MANIFEST"].includes(known.representation)?"PRIVATE_RANGE_ARTIFACT_METADATA_MATCH":"PRIVATE_REPLICA_VERIFIED",sourceId:known.sourceId,sourceVersion:known.sourceVersion,representation:known.representation,authority:"NO_NEW_SOURCE"}:{status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"};
 }
 function resolve(c,meta,folders){
  validate(c);
  if(!meta||!safeId(meta.id)||!seg(meta.name)||!Array.isArray(meta.parents)||meta.parents.length!==1||!safeId(meta.parents[0])||meta.trashed===true)return {status:"METADATA_REVIEW"};
  const artifact=managedArtifact(meta,null);if(artifact)return artifact;
  if(meta.mime==="application/vnd.google-apps.shortcut")return {status:"SHORTCUT_REVIEW"};
  if(secret.test(meta.name))return {status:"SENSITIVE_REVIEW"};
  const candidates=[],rejected=[],formatRejected=[];
  for(const r of c.rules){
   let matched=false,reason=null,relative=[];
   if(r.kind==="file"&&r.sourceId===meta.id){matched=true;if(meta.parents[0]!==r.parentId||meta.name!==r.sourceName)reason="FILE_MOVED_OR_RENAMED";}
   if(r.kind==="folder"){
    let current=meta.parents[0],seen=new Set([meta.id]);
    while(current!==r.sourceId&&r.descendants==="preserve"){
     if(seen.has(current)||seen.size>=128)break;
     seen.add(current);const sub=folders[current];
     if(!sub||sub.id!==current||sub.trashed===true||sub.mime!=="application/vnd.google-apps.folder"||!seg(sub.name)||secret.test(sub.name)||!Array.isArray(sub.parents)||sub.parents.length!==1||!safeId(sub.parents[0]))break;
     relative.unshift(sub.name);current=sub.parents[0];
    }
    if(current===r.sourceId){
     matched=true;const f=folders[r.sourceId];
     if(!f||f.id!==undefined&&f.id!==r.sourceId||f.trashed||f.mime!=="application/vnd.google-apps.folder"||f.name!==r.sourceName||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==r.parentId||seen.has(r.sourceId))reason="FOLDER_LINEAGE_CHANGED";
    }
   }
   if(!matched)continue;
   if(reason){rejected.push(reason);continue;}
   const fmt=r.format==="auto"?(meta.mime===DOC?"native_text":"raw"):r.format;
   if(fmt==="native_text"&&meta.mime!==DOC||fmt==="raw"&&(typeof meta.mime!=="string"||meta.mime.startsWith("application/vnd.google-apps.")||!rawExt.test(meta.name))){(r.kind==="file"?rejected:formatRejected).push("FORMAT_REVIEW");continue;}
   if(fmt==="raw"&&/\.zip$/i.test(meta.name)&&r.allowZip!==true){rejected.push("ZIP_CLASSIFICATION_REVIEW");continue;}
   let name=meta.name,chapter=null;
   if(r.layout==="chapter"){
    const m=/^([0-9]{1,7})[_ -](.+)$/.exec(name);
    if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[1])<r.firstChapter){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    chapter=Number(m[1]);
    let title=m[2].replace(/\.(?:md|markdown|txt|docx)$/i,"").replace(/_Gemini版$/i,"");
    if(!seg(title)){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    if(fmt==="raw"&&!/\.(md|markdown|txt|docx)$/i.test(meta.name)){rejected.push("CHAPTER_FORMAT_REVIEW");continue;}
    name=String(chapter).padStart(3,"0")+"_"+title+"_Gemini版"+(fmt==="native_text"?".txt":meta.name.match(/\.[^.]+$/)[0]);
   }else if(fmt==="native_text"&&!name.endsWith(".txt"))name+=".txt";
   let dest=r.kind==="file"?r.destination:r.destination+"/"+[...relative,name].join("/");
   if(fmt==="native_text"&&r.key==="auto02_"+r.sourceId&&r.layout==="plain"&&r.edition==="unselected"&&Array.isArray(r.discoveryAnchor)&&r.destination.includes("/Drive來源保全_非正史/"))dest=v6PrivateNativeSourcePath02(dest,meta.id);
   if(!outputPath(dest)){rejected.push("DESTINATION_REVIEW");continue;}
   candidates.push({status:"ROUTED",path:dest,routeKey:r.key,revision:c.revision,projectId:r.projectId,lineId:r.lineId,chapter,representation:fmt==="native_text"?"NATIVE_TEXT":"RAW",authority:"ROUTING_ONLY"});
  }
  if(rejected.length||candidates.length>1||!candidates.length&&formatRejected.length)return {status:"ROUTE_REVIEW",reasons:rejected.concat(candidates.length>1?["MULTIPLE_RULES"]:[],!candidates.length?formatRejected:[])};
  return candidates[0]||{status:"UNCLASSIFIED"};
 }
 function migration(previous,route){
  if(route.status!=="ROUTED")return "HOLD";
  if(previous&&previous.path!==route.path)return "MIGRATION_REVIEW";
  return "ROUTE_READY";
 }
 function audit(c,files,folders,git,coverage){
  validate(c);
  if(!Array.isArray(files)||!Array.isArray(git)||files.length>100000||git.length>100000)throw Error("AUDIT_INPUT");
  const byPath=new Map(),byBlob=new Map(),ids=new Set();
  for(const g of git){if(typeof g.path!=="string"||!hash(g.sha)||!int(g.size)||byPath.has(g.path))throw Error("GIT_OBSERVATION");byPath.set(g.path,g);const k=g.sha+":"+g.size;if(!byBlob.has(k))byBlob.set(k,[]);byBlob.get(k).push(g.path);}
  const complete=coverage&&coverage.drivePagesComplete===true&&coverage.gitTreeComplete===true&&coverage.scopeMatched===true;
  const rows=[],pathOwners=new Map(),chapters=new Map();
  for(const f of files){
   if(!f||!safeId(f.id)||ids.has(f.id))throw Error("DRIVE_OBSERVATION");ids.add(f.id);
   const route=resolve(c,f,folders),r=f.raw;
   let row={id:f.id,name:f.name,route,status:route.status};
   if(route.status==="ROUTED"){
    const g=byPath.get(route.path),valid=!!(r&&r.readbackVerified===true&&hash(r.blob)&&int(r.bytes)&&r.representation===route.representation),fresh=valid&&typeof f.version==="string"&&f.version.length>0&&r.version===f.version;
    const matches=valid?(byBlob.get(r.blob+":"+r.bytes)||[]):[];
    row.matchPaths=matches;row.versionVerified=fresh;
    if(!valid)row.status="READBACK_REQUIRED";
    else if(!fresh)row.status=matches.length&&!matches.includes(route.path)?"CONTENT_ELSEWHERE_VERSION_UNVERIFIED":"VERSION_UNVERIFIED";
    else if(!g)row.status=matches.length?"CONTENT_ELSEWHERE":complete?"MISSING_DESTINATION":"DESTINATION_NOT_OBSERVED";
    else row.status=g.sha===r.blob&&g.size===r.bytes?"EXACT_AT_ROUTE":"VERSION_DIFFERENCE";
    const group=pathOwners.get(route.path)||[];group.push(row);pathOwners.set(route.path,group);
    if(route.chapter!==null){const key=route.projectId+":"+route.lineId+":"+route.chapter;const a=chapters.get(key)||[];a.push(row);chapters.set(key,a);}
   }
   rows.push(row);
  }
  for(const group of [...pathOwners.values(),...chapters.values()])if(group.length>1)for(const row of group){row.priorStatus=row.priorStatus||row.status;row.status="DESTINATION_OR_CHAPTER_COLLISION";}
  const counts={};for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
  return {authority:"AUDIT_ONLY",coverageComplete:!!complete,rows,counts,status:complete&&rows.length>0&&rows.every(r=>r.status==="EXACT_AT_ROUTE")?"ALL_ROUTED_SOURCE_BYTES_EXACT_IN_SCOPE":"PARTIAL_OR_REVIEW"};
 }
 return {validate,resolve,migration,audit,managedArtifact};
}
function runRuleTests(C){
 const A="a".repeat(40),B="b".repeat(40);
 const r={key:"r1",kind:"folder",sourceId:"folder1",parentId:"root",sourceName:"Gemini drafts",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"native_text",reviewed:true,projectId:"p1",lineId:"g120",edition:"parallel",firstChapter:120};
 const c={schema:1,revision:1,rules:[r]},folders={folder1:{name:r.sourceName,parents:["root"],mime:"application/vnd.google-apps.folder"}};
 const f={id:"doc1",name:"121_第一百二十一章",parents:["folder1"],mime:"application/vnd.google-apps.document",version:"7",raw:{readbackVerified:true,blob:A,bytes:10,representation:"NATIVE_TEXT",version:"7"}};
 const p=r.destination+"/121_第一百二十一章_Gemini版.txt",g={path:p,sha:A,size:10},cov={drivePagesComplete:true,gitTreeComplete:true,scopeMatched:true};let tests=[];
 function check(n,x){if(!x)throw Error(n);tests.push(n);}
 const audit=(fs,gs,co=cov)=>C.audit(c,fs,folders,gs,co);
 check("chapter adjacent",C.resolve(c,f,folders).path===p);
 check("future chapter same folder",C.resolve(c,{...f,name:"300_第三百章"},folders).path.startsWith(r.destination+"/300_"));
 check("root unknown",C.resolve(c,{...f,parents:["root"]},folders).status==="UNCLASSIFIED");
 check("folder move",C.resolve(c,f,{folder1:{...folders.folder1,parents:["other"]}}).status==="ROUTE_REVIEW");
 check("ambiguous rules",C.resolve({...c,rules:[r,{...r,key:"r2"}]},f,folders).status==="ROUTE_REVIEW");
 check("first chapter fence",C.resolve(c,{...f,name:"119_舊章"},folders).status==="ROUTE_REVIEW");
 check("shortcut",C.resolve(c,{...f,mime:"application/vnd.google-apps.shortcut"},folders).status==="SHORTCUT_REVIEW");
 check("renamed or moved work index checkpoint remains managed review",["v6_work_index_drive","v6_work_index_mirror","v6_library_audit","v6_byte_audit"].every(scope=>C.resolve(c,{...f,name:"122_新章.txt",mime:"text/plain",originMeta:{tags:{novelV5Scope:scope}}},folders).status==="MANAGED_ARTIFACT_REVIEW"));
 check("metadata path injection",C.resolve(c,{...f,name:"../121_章"},folders).status==="METADATA_REVIEW");
 check("route migration hold",C.migration({path:"小說/Test/封存/121.txt"},C.resolve(c,f,folders))==="MIGRATION_REVIEW");
 check("exact route",audit([f],[g]).rows[0].status==="EXACT_AT_ROUTE");
 check("content elsewhere not done",audit([f],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE");
 check("no missing assertion on incomplete",audit([f],[],{...cov,gitTreeComplete:false}).rows[0].status==="DESTINATION_NOT_OBSERVED");
 check("actual missing",audit([f],[]).rows[0].status==="MISSING_DESTINATION");
 check("different bytes",audit([f],[{...g,sha:B}]).rows[0].status==="VERSION_DIFFERENCE");
 check("readback unavailable",audit([{...f,raw:null}],[g]).rows[0].status==="READBACK_REQUIRED");
 check("stale source version",audit([{...f,version:"8"}],[g]).rows[0].status==="VERSION_UNVERIFIED");
 check("connector missing version cannot verify",audit([{...f,version:null}],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE_VERSION_UNVERIFIED");
 check("same chapter two titles",audit([f,{...f,id:"doc2",name:"121_另一版本"}],[g]).counts.DESTINATION_OR_CHAPTER_COLLISION===2);
 check("unknown prevents completion",audit([f,{...f,id:"doc2",parents:["root"]}],[g]).status==="PARTIAL_OR_REVIEW");
 check("partial coverage prevents completion",audit([f],[g],{...cov,drivePagesComplete:false}).status==="PARTIAL_OR_REVIEW");
 check("no publication grant",C.resolve(c,f,folders).authority==="ROUTING_ONLY");
 check("native text extension",p.endsWith(".txt"));
 const exact={...r,key:"r2",kind:"file",sourceId:"doc1",parentId:"folder1",sourceName:f.name,layout:"plain",destination:p};
 check("file exact",C.resolve({...c,rules:[exact]},f,folders).path===p);
 check("file rename holds",C.resolve({...c,rules:[exact]},{...f,name:"other"},folders).status==="ROUTE_REVIEW");
 const md={...f,name:"121_章.md",mime:"text/markdown"},raw={...r,key:"raw",format:"raw"},auto={...r,format:"auto"};
 check("incompatible explicit file route cannot fall back to folder route",C.resolve({...c,rules:[auto,{...r,key:"exact",kind:"file",layout:"plain",sourceId:md.id,parentId:"folder1",sourceName:md.name,destination:"小說/Test/原件.txt"}]},md,folders).status==="ROUTE_REVIEW");
 check("mixed legacy formats only compatible rule selected",C.resolve({...c,rules:[r,raw]},md,folders).representation==="RAW"&&C.resolve({...c,rules:[r,raw]},f,folders).representation==="NATIVE_TEXT");
 check("auto format works for Docs and Markdown",C.resolve({...c,rules:[auto]},md,folders).representation==="RAW"&&C.resolve({...c,rules:[auto]},f,folders).representation==="NATIVE_TEXT");
 check("two compatible formats still ambiguous",C.resolve({...c,rules:[auto,raw]},md,folders).status==="ROUTE_REVIEW");
 const pRule={...auto,layout:"plain",destination:"小說/Test/設定",descendants:"preserve"},deep={...folders,sub:{id:"sub",name:"角色",parents:["folder1"],mime:"application/vnd.google-apps.folder"},sub2:{id:"sub2",name:"補充",parents:["sub"],mime:"application/vnd.google-apps.folder"}};
 const dm={...md,name:"補充.md",parents:["sub2"]};
 check("reviewed ancestor preserves nested path",C.resolve({...c,rules:[pRule]},dm,deep).path==="小說/Test/設定/角色/補充/補充.md");
 check("no inheritance without approval",C.resolve({...c,rules:[{...pRule,descendants:undefined}]},dm,deep).status==="UNCLASSIFIED");
 check("unobserved parent cannot inherit",C.resolve({...c,rules:[pRule]},dm,{...deep,sub:undefined}).status==="UNCLASSIFIED");
 check("cycle cannot inherit",C.resolve({...c,rules:[pRule]},dm,{...deep,sub:{...deep.sub,parents:["sub2"]}}).status==="UNCLASSIFIED");
 check("moved anchor blocks descendants",C.resolve({...c,rules:[pRule]},dm,{...deep,folder1:{...deep.folder1,parents:["elsewhere"]}}).status==="ROUTE_REVIEW");
 const z={...md,name:"附件.zip",mime:"application/zip"};
 check("zip requires explicit reviewed route",C.resolve({...c,rules:[pRule]},z,folders).reasons.includes("ZIP_CLASSIFICATION_REVIEW"));
 check("approved unique zip routes raw",C.resolve({...c,rules:[{...pRule,allowZip:true}]},z,folders).path==="小說/Test/設定/附件.zip");
 check("DOCX chapter retains format",C.resolve({...c,rules:[auto]},{...md,name:"121_章.docx",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},folders).path.endsWith("121_章_Gemini版.docx"));
 const key="e".repeat(64),stage={...f,id:"stage",name:"V6_RAW_"+key+".txt",mime:"text/plain",parents:["folder1"],originMeta:{ownedByMe:true,shared:false,trashed:false,size:"10",tags:{novelV6Writer:"writer",novelV6Intent:key}}};
 const receipt={status:"PRIVATE_VERIFIED",key,objectId:"stage",sourceId:"doc1",sourceVersion:"7",destinationVersion:stage.version,name:stage.name,mime:stage.mime,bytes:10,sha256:"f".repeat(64),representation:"NATIVE_TEXT"};
 const view={verifiedBinding:true,writerId:"writer",folderId:"folder1",receipts:{stage:receipt}};
 check("V6 artifact marker alone cannot authorize route or exclusion",C.resolve(c,stage,folders).status==="MANAGED_ARTIFACT_REVIEW");
 check("exact stage receipt identifies private replica",C.managedArtifact(stage,view).status==="PRIVATE_REPLICA_VERIFIED");
 check("changed replica remains visible for review",C.managedArtifact({...stage,version:"8"},view).status==="MANAGED_ARTIFACT_REVIEW");
 check("stripped tags still review with durable receipt",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{}}},view).status==="MANAGED_ARTIFACT_REVIEW");
 check("wrong binding cannot exclude",C.managedArtifact(stage,{...view,folderId:"other"}).status==="MANAGED_ARTIFACT_REVIEW");
 check("ordinary untagged file remains source",C.managedArtifact(md,view)===null);
 const mk="8".repeat(64),mi={key:mk,objectId:"mirrorfile",path:"小說/Test/原稿_GitHub版本_"+ "a".repeat(40)+".txt",parentId:"folder1",name:"原稿_GitHub版本_"+ "a".repeat(40)+".txt",sha256:"f".repeat(64)},mr={kind:"VERIFIED_MIRROR_VERSION",id:mi.objectId,intentKey:mk,path:mi.path,originalPath:"小說/Test/原稿.txt",parentId:mi.parentId,version:"1",mime:"text/plain",sha256:mi.sha256,bytes:10,blob:"a".repeat(40)},mv={mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{mirrorfile:{intent:mi,receipt:mr}}},mm={...stage,id:"mirrorfile",version:"1",name:mi.name,originMeta:{...stage.originMeta,tags:{novelV6Writer:"writer",novelV6Placement:mk}}};
 check("verified mirror edition lineage remains separate",C.managedArtifact(mm,mv).status==="PRIVATE_MIRROR_VERSION_VERIFIED");
 check("stripped tags and moved mirror edition retain review identity",C.managedArtifact({...mm,parents:["other"],originMeta:{...mm.originMeta,tags:{}}},mv).status==="MANAGED_ARTIFACT_REVIEW");
 check("edited mirror edition retained for review",C.managedArtifact({...mm,version:"2"},mv).status==="MANAGED_ARTIFACT_REVIEW");
 const ri={...mi,operation:"G2D_LEGACY_REPAIR",candidateKey:"c".repeat(64),originalId:"old"},rr={...mr,kind:"VERIFIED_LEGACY_REPAIR",candidateKey:ri.candidateKey,originalId:"old",originalPreserved:true,canonSelected:false,destinationReadbackVerified:true,destinationLocationVerified:true},rv={...mv,mirrorReceipts:{mirrorfile:{intent:ri,receipt:rr}}};
 check("verified repair is a managed mirror not a new source",C.managedArtifact(mm,rv).status==="PRIVATE_MIRROR_REPAIR_VERIFIED");
 check("reserved repair without receipt cannot become new source",C.managedArtifact({...mm,originMeta:{...mm.originMeta,tags:{}}},{...rv,mirrorReceipts:{mirrorfile:{intent:ri,receipt:null}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("moved or stripped repair remains managed",C.managedArtifact({...mm,parents:["other"],originMeta:{...mm.originMeta,tags:{}}},rv).status==="MANAGED_ARTIFACT_REVIEW");
 const nv={nativeVerifiedBinding:true,nativeReceipts:{nativecopy:{objectId:"nativecopy",phase:"COPY_OBSERVED"}}},nm={...stage,id:"nativecopy",mime:"application/vnd.google-apps.document",originMeta:{...stage.originMeta,tags:{}}};
 check("native copy with stripped tags still cannot be a new source",C.managedArtifact(nm,nv).status==="MANAGED_ARTIFACT_REVIEW");
 check("native marker without journal is held",C.managedArtifact({...nm,originMeta:{...nm.originMeta,tags:{novelV6Native:mk}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 check("native evidence with stripped tags remains managed",C.managedArtifact({...stage,id:"evidence",originMeta:{...stage.originMeta,tags:{}}},{evidenceReceipts:{evidence:{objectId:"evidence",phase:"WRITE_INTENT"}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("native evidence checkpoint cannot become source",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{novelV5Scope:"v6_native_evidence"}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 check("reading index or edition with stripped marker remains managed",C.managedArtifact({...stage,id:"reading",originMeta:{...stage.originMeta,tags:{}}},{readingReceipts:{reading:{objectId:"reading",phase:"WRITE_INTENT",authority:"DERIVED_ONLY"}}}).status==="MANAGED_ARTIFACT_REVIEW");
 check("reading checkpoint is never ordinary source",C.managedArtifact({...stage,originMeta:{...stage.originMeta,tags:{novelV5Scope:"v6_reading"}}},null).status==="MANAGED_ARTIFACT_REVIEW");
 return tests;
}
var NovelRuleUpgrade=createRuleCore();

function readReviewedRouteTable(io,core,binding,previous){
 if(!binding||typeof binding.fileId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.fileId)||typeof binding.controlFolderId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.controlFolderId)||binding.fileId===binding.controlFolderId)throw Error("ROUTE_BINDING_REQUIRED");
 const privateItem=(m,id)=>m&&m.id===id&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 const version=m=>{const v=m&&m.version;if(typeof v==="number"&&!Number.isSafeInteger(v))throw Error("ROUTE_UNSAFE_VERSION");if(typeof v!=="string"&&typeof v!=="number"||!/^[0-9]+$/.test(String(v)))throw Error("ROUTE_VERSION_REQUIRED");return String(v)};
 function observe(){
  const root=io.meta(binding.controlFolderId),f=io.meta(binding.fileId);
  if(!privateItem(root,binding.controlFolderId)||root.mimeType!=="application/vnd.google-apps.folder"||!privateItem(f,binding.fileId)||f.name!=="NOVEL_RULE_ROUTES.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.controlFolderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576)throw Error("ROUTE_PRIVATE_CONTROL_REQUIRED");
  return {fileVersion:version(f),folderVersion:version(root),size:Number(f.size)};
 }
 const before=observe(),payload=io.read(binding.fileId);
 if(!payload||typeof payload.text!=="string"||payload.bytes!==before.size||typeof payload.digest!=="string"||!/^[a-f0-9]{64}$/.test(payload.digest))throw Error("ROUTE_READBACK_REQUIRED");
 const after=observe();
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error("ROUTE_CHANGED_DURING_READ");
 const table=core.validate(JSON.parse(payload.text));
 const seal={fileId:binding.fileId,controlFolderId:binding.controlFolderId,revision:table.revision,digest:payload.digest};
 if(previous){
  if(previous.fileId!==seal.fileId||previous.controlFolderId!==seal.controlFolderId)throw Error("ROUTE_BINDING_CHANGED_REVIEW");
  if(!Number.isSafeInteger(previous.revision)||!(/^[a-f0-9]{64}$/).test(previous.digest)||table.revision<previous.revision||table.revision===previous.revision&&seal.digest!==previous.digest)throw Error("ROUTE_REVISION_ROLLBACK_OR_REUSE");
 }
 return {table,seal,providerVersion:after.fileVersion,authority:"ROUTING_ONLY"};
}
function runRouteReaderTests(core,read){
 let checks=[];const test=(name,fn)=>{if(!fn())throw Error(name);checks.push(name)};
 const c={schema:1,revision:1,rules:[]},str=JSON.stringify(c),b={fileId:"config",controlFolderId:"control"};
 const root={id:"control",ownedByMe:true,shared:false,trashed:false,mimeType:"application/vnd.google-apps.folder",version:"1"};
 const file={id:"config",ownedByMe:true,shared:false,trashed:false,mimeType:"application/json",version:"1",name:"NOVEL_RULE_ROUTES.json",parents:["control"],size:String(str.length)};
 const digest="a".repeat(64);
 const io={meta:id=>id==="control"?root:file,read:()=>({text:str,bytes:str.length,digest})};
 const first=read(io,core,b);
 const fails=fn=>{try{fn();return false}catch(e){return true}};
 test("valid private control read",()=>first.table.revision===1&&first.authority==="ROUTING_ONLY");
 test("unchanged config",()=>read(io,core,b,first.seal).seal.digest===digest);
 test("shared config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,shared:true}},core,b)));
 test("foreign folder refused",()=>fails(()=>read({...io,meta:id=>id==="control"?{...root,ownedByMe:false}:file},core,b)));
 test("moved config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,parents:["elsewhere"]}},core,b)));
 test("read bytes mismatch",()=>fails(()=>read({...io,read:()=>({text:str,bytes:1,digest})},core,b)));
 test("same revision changed digest",()=>fails(()=>read({...io,read:()=>({text:str,bytes:str.length,digest:"b".repeat(64)})},core,b,first.seal)));
 test("rollback rejected",()=>fails(()=>read(io,core,b,{...first.seal,revision:2})));
 test("changed binding rejected",()=>fails(()=>read(io,core,b,{...first.seal,fileId:"old"})));
 let n=0;test("version race",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:String(++n)}},core,b)));
 const two=JSON.stringify({...c,revision:2});
 test("approved new revision accepted without reinstall",()=>read({...io,read:()=>({text:two,bytes:two.length,digest:"b".repeat(64)})},core,b,first.seal).table.revision===2);
 test("unsafe version rejected",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:9007199254740992}},core,b)));
 return checks;
}
if(typeof module!=='undefined')module.exports={createRuleCore,runRuleTests,readReviewedRouteTable,runRouteReaderTests};

/* V6 independent path/companion/chapter ownership index. No publication authority. */
function buildV6ClaimIndex(core,format,ledger,table,binding,artifactView){
 if(artifactView?.sharedNativePending>0)throw Error("V6_SHARED_NATIVE_UNKNOWN_COPY_REVIEW");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(!ledger||ledger.scope!=="user"||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.rosterRefreshRequired||!ledger.rows||!id(ledger.epoch)||!Number.isSafeInteger(ledger.revision)||!binding||!id(binding.rootId)||!id(binding.mirrorId)||binding.rootId===binding.mirrorId||!Array.isArray(binding.anchor)||!binding.anchor.length)throw Error("V6_CLAIM_INVENTORY_REQUIRED");
 core.validate(table);
 const folders=Object.create(null),sources=new Map(),byPath=new Map(),byChapter=new Map();
 const live=x=>x&&x.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 for(const [k,r] of Object.entries(ledger.rows)){if(!r||k!==r.id)throw Error("V6_CLAIM_LEDGER_ID");if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;}
 let parent=binding.rootId;
 for(const expected of binding.anchor){const x=folders[expected.id];if(!x||x.name!==expected.name||!Array.isArray(x.parents)||x.parents.length!==1||x.parents[0]!==parent||x.driveId)throw Error("V6_CLAIM_MIRROR_ANCHOR");parent=x.id;}
 if(parent!==binding.mirrorId)throw Error("V6_CLAIM_MIRROR_ANCHOR");
 function ancestry(r){
  let p=r.parents||[],seen=new Set([r.id]),chain=[];
  while(p.length===1){const k=p[0];if(k===binding.rootId)return chain;if(seen.has(k)||seen.size>=128||!folders[k])return null;seen.add(k);chain.push(folders[k]);p=folders[k].parents||[];}return null;
 }
 function add(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v);}
 const reviews=[];
 function review(r,reason,a){
  // An unresolved file can block only routes it could actually claim.
  // Incomplete ancestry remains conservative for descendant-enabled rules.
  const parents=Array.isArray(r.parents)?r.parents:[],ancestors=new Set((a||[]).map(x=>x.id));
  const possible=table.rules.filter(rule=>rule.kind==="file"?rule.sourceId===r.id:parents.includes(rule.sourceId)||rule.descendants==="preserve"&&(!a||ancestors.has(rule.sourceId)));
  reviews.push({id:r.id,reason,possibleRoutes:possible.map(x=>x.key)});
 }
 function affects(review,entry,path){
  return review.possibleRoutes.some(k=>{
   const r=table.rules.find(x=>x.key===k);
   if(!r)return true;
   const base=r.destination,under=p=>p===base||p.startsWith(base+"/");
   // Exact-file native DOCX companion shares the same stem.
   const companion=r.kind==="file"&&r.format==="native_text"&&base.endsWith(".txt")?base.slice(0,-4)+".docx":null;
   return r.projectId===entry.route.projectId&&r.lineId===entry.route.lineId||under(path)||companion===path;
  });
 }
 for(const r of Object.values(ledger.rows)){
  if(!live(r)||r.mime==="application/vnd.google-apps.folder")continue;
  const a=ancestry(r),route=core.resolve(table,r,folders);
  if(a&&a.some(x=>x.id===binding.mirrorId)){if(route.status==="ROUTED")review(r,"MIRROR_SOURCE_ROUTE_CONFLICT",a);continue;}
  if(core.managedArtifact(r,artifactView))continue;
  if(route.status!=="ROUTED"){if(route.status==="ROUTE_REVIEW"||route.status==="METADATA_REVIEW")review(r,route.status,a);continue;}
  const plan=format.plan(r,route);
  if(!a||r.driveId||plan.status!=="PLANNED"){review(r,"ROUTED_SOURCE_UNVERIFIED",a);continue;}
  const chapter=route.chapter===null?null:JSON.stringify([route.projectId,route.lineId,route.chapter]),entry={meta:r,route,plan,ancestors:a,chapter};
  sources.set(r.id,entry);
  for(const rep of plan.representations)add(byPath,rep.path,{sourceId:r.id,representation:rep.key});
  if(chapter!==null)add(byChapter,chapter,r.id);
 }
 function claim(path,s){
  if(!s||s.path!==path)return null;
  const entry=sources.get(s.sourceId),rep=entry&&entry.plan.representations.find(x=>x.key===s.representation&&x.path===path&&x.mime===s.mime);
  if(!rep||entry.meta.version!==s.sourceVersion)return null;
  const group=byPath.get(path)||[],ch=entry.chapter===null?[]:byChapter.get(entry.chapter)||[],conflict=group.length!==1||new Set(ch).size>1;
  // Unresolved routes may hide another owner. No normal write until resolved;
  // unknown but not routed files remain visible in inventory, not auto assigned.
  if(reviews.some(r=>affects(r,entry,path)))return null;
  return {sourceId:s.sourceId,representation:s.representation,path,parallelPathApproved:true,conflict,conflictArchiveEligible:conflict,inventoryRevision:ledger.revision,routeRevision:table.revision};
 }
 function alternateClaim(s,context,derive,digest){
  const c=claim(s.path,s);if(!c||!context||context.originalPath!==s.path||context.archivePath!==derive(s,digest)||context.archivePath===s.path)return null;
  const entry=sources.get(s.sourceId);
  return {...c,path:context.archivePath,originalPath:s.path,conflict:byPath.has(context.archivePath)||reviews.some(r=>affects(r,entry,context.archivePath)),conflictArchiveApproved:true};
 }
 return {claim,alternateClaim,source:s=>sources.get(s)||null,reviews,revision:ledger.revision,routeRevision:table.revision};
}

function testV6ClaimIndex(build,R,F){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"});
 const source=(id,name,mime="text/plain",parent="src")=>({id,name,mime,version:"1",parents:[parent],epoch:"e"});
 const rootId="root",mirrorId="mirror",binding={rootId,mirrorId,anchor:[{id:mirrorId,name:"小說"}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),doc:source("doc","121_章.txt")};
 const table={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 const path=table.rules[0].destination+"/121_章_Gemini版.txt",s={sourceId:"doc",sourceVersion:"1",representation:"RAW",mime:"text/plain",path};
 const ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1};
 const x=(l=ledger,t=table,b=binding)=>build(R,F,l,t,b,null);
 ok("independent current claim",x().claim(path,s).conflict===false);
 ok("partial inventory and moved mirror rejected",fails(()=>x({...ledger,complete:false}))&&fails(()=>x(ledger,table,{...binding,anchor:[{id:"mirror",name:"other"}]})));
 ok("stale source version rejected",x().claim(path,{...s,sourceVersion:"2"})===null);
 let collision=x({...ledger,rows:{...rows,other:source("other","121_另一章.txt")}});
 ok("same chapter different name collision",collision.claim(path,s).conflict===true&&collision.claim(path,s).conflictArchiveEligible===true);
 const nrows={...rows,doc:source("doc","121_章","application/vnd.google-apps.document"),other:source("other","121_章.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document")};
 ok("native companion collision",x({...ledger,rows:nrows}).claim(path,{...s,representation:"NATIVE_TEXT"}).conflict===true);
 const alt=path.replace(".txt","_異版.txt"),ct={originalPath:path,archivePath:alt};
 ok("alternate claim exact path",x().alternateClaim(s,ct,()=>alt,()=>null).conflict===false&&x().alternateClaim(s,{...ct,archivePath:"小說/else.txt"},()=>alt,()=>null)===null);
 ok("unknown path not a new claim",x().claim("小說/other.txt",{...s,path:"小說/other.txt"})===null);
 ok("mirror not a new source",x({...ledger,rows:{...rows,copy:source("copy","121_章.txt","text/plain","mirror")}}).source("copy")===null);
 ok("unresolved matched route blocks publication",x({...ledger,rows:{...rows,other:source("other","unparsed.txt")}}).claim(path,s)===null);
 const otherRule={...table.rules[0],key:"other",sourceId:"otherfolder",sourceName:"其他",destination:"小說/Other/01_章節/GEMINI_120章起",projectId:"p2",lineId:"l2"},otherTable={...table,rules:[...table.rules,otherRule]},otherRows={...rows,otherfolder:folder("otherfolder","其他","root"),bad:source("bad","未編號.txt","text/plain","otherfolder")};
 ok("unrelated malformed chapter does not block normal work",x({...ledger,rows:otherRows},otherTable).claim(path,s).conflict===false);
 ok("other project's overlapping destination still blocks",x({...ledger,rows:otherRows},{...table,rules:[table.rules[0],{...otherRule,destination:table.rules[0].destination}]}).claim(path,s)===null);
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.buildV6ClaimIndex=buildV6ClaimIndex;module.exports.testV6ClaimIndex=testV6ClaimIndex;}
