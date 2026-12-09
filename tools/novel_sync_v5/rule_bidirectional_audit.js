/* V6 adapted (V5 historical branch unchanged): read-only join of independent Drive ledger and pinned Git tree. Proofs are trusted adapter observations, never document assertions. */
function auditRuleBothWays(routeCore,mirrorAudit,input){
 const {ledger,rootId,mirrorRootId,mirrorPrefix,routeTable,git,history=[],proofs={},representationProofs={},nativeEvidence={},formatPolicy=null,artifactView=null,conflictReceipts=[],conflictPath=null,digestText=null,scope}=input;
 if(!ledger||!ledger.rows||typeof rootId!=="string"||typeof mirrorRootId!=="string"||typeof mirrorPrefix!=="string"||!Array.isArray(git)||!scope||!/^[a-f0-9]{40}$/.test(scope.gitCommit||""))throw Error("RULE_BIDIRECTIONAL_INPUT");
 const files=[],folders=Object.create(null),observed=[],locationReview=[],originReview=[],managedArtifacts=[];
 const rows=ledger.rows,live=r=>r&&r.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),folder=r=>r.mime==="application/vnd.google-apps.folder";
 const seg=s=>typeof s==="string"&&s.length>0&&!/[\/\\\u0000-\u001f]/.test(s)&&s!=="."&&s!=="..";
 for(const [id,r] of Object.entries(rows)){if(!r||id!==r.id)throw Error("RULE_LEDGER_IDENTITY");if(live(r)&&folder(r))folders[id]=r;}
 function pathUnder(r,anchor){
  if(!seg(r.name))return null;
  let p=r.parents||[],names=[r.name],seen=new Set([r.id]);
  while(p.length===1){
   const id=p[0];if(id===anchor)return names.reverse().join("/");
   if(seen.has(id)||seen.size>256)return null;
   const f=folders[id];if(!f||!seg(f.name))return null;
   seen.add(id);names.push(f.name);p=f.parents||[];
  }return null;
 }
 const coverage={gitTreeComplete:scope.gitTreeComplete===true,drivePagesComplete:ledger.phase==="LIVE"&&ledger.complete===true&&!ledger.rosterRefreshRequired,scopeMatched:scope.scopeMatched===true&&scope.sharedDriveCoverageVerified===true};
 const mirrorVersions=[],gitPaths=new Set(git.map(g=>g.path)),knownVersions=artifactView&&artifactView.mirrorReceipts||{},seenVersions=new Set();
 const mirrorRoot=folders[mirrorRootId];
 if(!mirrorRoot||!pathUnder(mirrorRoot,rootId))coverage.scopeMatched=false;
 for(const r of Object.values(rows)){
  if(!live(r)||folder(r))continue;
  const path=pathUnder(r,mirrorRootId),rootPath=pathUnder(r,rootId),e=proofs[r.id];
  const fresh=!!(e&&e.sourceId===r.id&&typeof r.version==="string"&&e.version===r.version&&e.readbackVerified===true&&/^[a-f0-9]{40}$/.test(e.blob)&&Number.isSafeInteger(e.bytes)&&e.bytes>=0);
  if(Object.prototype.hasOwnProperty.call(knownVersions,r.id)){
   const known=knownVersions[r.id],witness=routeCore.managedArtifact(r,artifactView),q=known.receipt,actual=path===null?null:mirrorPrefix+path;
   seenVersions.add(r.id);
   const verified=witness&&witness.status==="PRIVATE_MIRROR_VERSION_VERIFIED"&&q&&actual===q.path&&fresh&&e.representation==="DIRECT"&&e.blob===q.blob&&e.bytes===q.bytes&&e.sha256===q.sha256;
   const status=gitPaths.has(actual)?"MIRROR_VERSION_ROUTE_COLLISION":verified?"MIRROR_VERSION_AT_ADJACENT_PATH":witness&&witness.status==="PRIVATE_MIRROR_VERSION_VERIFIED"&&actual===q.path?"MIRROR_VERSION_READBACK_REQUIRED":"MIRROR_VERSION_LOCATION_OR_IDENTITY_REVIEW";
   mirrorVersions.push({id:r.id,path:q?q.path:known.intent.path,actualPath:actual,originalPath:q?q.originalPath:known.intent.originalPath,blob:q?q.blob:null,status});
   if(status!=="MIRROR_VERSION_AT_ADJACENT_PATH")managedArtifacts.push({id:r.id,name:r.name,version:r.version,status:"MANAGED_ARTIFACT_REVIEW",authority:"NO_NEW_SOURCE_UNTIL_REVIEW"});
   if(status!=="MIRROR_VERSION_ROUTE_COLLISION")continue;
  }
  if(path!==null&&mirrorRoot){
   observed.push({id:r.id,path:mirrorPrefix+path,raw:fresh&&["DIRECT","WRAPPED_PAYLOAD"].includes(e.representation)?e:null});
   if(routeCore.resolve(routeTable,r,folders).status==="ROUTED")originReview.push({id:r.id,status:"MIRROR_SOURCE_ROUTE_CONFLICT"});
   continue;
  }
  const managed=routeCore.managedArtifact(r,artifactView);
  if(managed){managedArtifacts.push({id:r.id,name:r.name,version:r.version,...managed});continue;}
  if(!rootPath){locationReview.push({id:r.id,status:"LOCATION_OR_ACCESS_REVIEW"});}
  const bundle=representationProofs[r.id];
  const primary=bundle&&bundle[r.mime==="application/vnd.google-apps.document"?"NATIVE_TEXT":"RAW"];
  const raw=primary&&primary.sourceId===r.id?primary:e&&e.sourceId===r.id?e:null;
  files.push({...r,raw:raw?{...raw,readbackVerified:raw.readbackVerified===true&&((typeof r.version==="string"&&raw.version===r.version)||raw.version==null&&r.version==null)}:null});
 }
 const d2g=routeCore.audit(routeTable,files,folders,git,coverage);
 // A route-level match is only one representation. Independently check every
 // planned companion against the same pinned tree, including destination ownership.
 const pathOwners=new Map(),plans=new Map(),byPath=new Map(git.map(g=>[g.path,g]));
 const claim=(path,id,key)=>{const v=pathOwners.get(path)||[];v.push({path,sourceId:id,representation:key,conflict:false});pathOwners.set(path,v);};
 for(const row of d2g.rows){
  if(row.route.status!=="ROUTED")continue;
  const m=rows[row.id],plan=formatPolicy&&formatPolicy.plan(m,row.route);
  if(plan&&plan.status==="PLANNED"){
   plans.set(row.id,plan);
   for(const rep of plan.representations)claim(rep.path,row.id,rep.key);
  }else{
   claim(row.route.path,row.id,row.route.representation);
   // Even without a loaded format engine, reserve the known companion path.
   if(m.mime==="application/vnd.google-apps.document"&&row.route.path.endsWith(".txt"))claim(row.route.path.slice(0,-4)+".docx",row.id,"NATIVE_DOCX");
  }
 }
 const collidedIds=new Set();for(const group of pathOwners.values())if(group.length>1)for(const owner of group)collidedIds.add(owner.sourceId);
 for(const row of d2g.rows){
  if(row.route.status!=="ROUTED")continue;
  const m=rows[row.id],native=m.mime==="application/vnd.google-apps.document",p=plans.get(row.id);
  const collision=collidedIds.has(row.id);
  if(collision){row.priorStatus=row.status;row.status="DESTINATION_OR_CHAPTER_COLLISION";}
  if(!native)continue;
  row.primaryRepresentationStatus=row.priorStatus||row.status;
  row.representations=[];row.nativeCompleteness="PARTIAL";
  if(!p){if(row.status==="EXACT_AT_ROUTE")row.status="NATIVE_REPRESENTATIONS_PARTIAL";row.nativeProblems=["FORMAT_PLAN_REQUIRED"];continue;}
  const bundle=representationProofs[row.id]||{},observations=[],claims=[];
  for(const rep of p.representations){
   const e=bundle[rep.key]||(rep.key===row.route.representation?proofs[row.id]:null),g=byPath.get(rep.path),group=pathOwners.get(rep.path)||[];
   claims.push(...group.map(x=>({...x,conflict:group.length!==1})));
   const fresh=!!(e&&e.sourceId===m.id&&e.version===m.version&&typeof m.version==="string"&&e.representation===rep.key&&e.path===rep.path&&e.mime===rep.mime&&e.gitCommit===scope.gitCommit&&e.readbackVerified===true&&/^[a-f0-9]{64}$/.test(e.sha256||"")&&/^[a-f0-9]{40}$/.test(e.blob||"")&&Number.isSafeInteger(e.bytes)&&e.bytes>=0);
   const exact=fresh&&g&&g.sha===e.blob&&g.size===e.bytes&&group.length===1;
   row.representations.push({key:rep.key,path:rep.path,status:exact?"REPRESENTATION_AT_ROUTE":!g&&coverage.gitTreeComplete&&coverage.scopeMatched?"MISSING_DESTINATION":!fresh?"PROOF_REQUIRED":group.length!==1?"DESTINATION_COLLISION":"VERSION_DIFFERENCE"});
   if(exact)observations.push({key:rep.key,sourceId:m.id,sourceVersionBefore:m.version,sourceVersionAfter:m.version,mime:rep.mime,path:rep.path,sourceSha256:e.sha256,destinationSha256:e.sha256,sourceBytes:e.bytes,destinationBytes:e.bytes,destinationReadbackVerified:true,destinationLocationVerified:true});
  }
  const v=formatPolicy.verify(p,observations,nativeEvidence[row.id],claims);
  row.nativeProblems=v.problems||[];
  if(v.complete&&row.status==="EXACT_AT_ROUTE"){row.nativeCompleteness="REPRESENTATIONS_VERIFIED";row.status="NATIVE_REPRESENTATIONS_VERIFIED";}
  else if(row.status==="EXACT_AT_ROUTE")row.status="NATIVE_REPRESENTATIONS_PARTIAL";
 }
 // Conflict copies have their own lineage and state; never substitute them
 // for the original route, or infer full native completeness from one export.
 if(!Array.isArray(conflictReceipts))throw Error("V6_CONFLICT_RECEIPTS");
 const conflictEditions=[],bySource=new Map(d2g.rows.map(x=>[x.id,x])),seenConflict=new Set(),duplicateConflict=new Set();
 for(const e of conflictReceipts){if(e&&typeof e.path==="string"){if(seenConflict.has(e.path))duplicateConflict.add(e.path);seenConflict.add(e.path);}}
 for(const e of conflictReceipts){
  const report={sourceId:e&&e.sourceId,sourceVersion:e&&e.sourceVersion,representation:e&&e.representation,path:e&&e.path,originalPath:e&&e.originalPath,status:"CONFLICT_RECEIPT_REVIEW"};
  const row=e&&bySource.get(e.sourceId),m=e&&rows[e.sourceId],p=e&&plans.get(e.sourceId),rep=p&&p.representations.find(x=>x.key===e.representation);
  const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
  const witness=e&&e.kind==="VERIFIED_CONFLICT_EDITION"&&hex(e.intentKey)&&hex(e.sourceStageKey)&&hex(e.sha256)&&blob(e.commit)&&blob(e.blob)&&(e.originalBlob===null||blob(e.originalBlob))&&typeof e.sourceVersion==="string"&&/^[0-9]{1,40}$/.test(e.sourceVersion)&&Number.isSafeInteger(e.bytes)&&e.bytes>=0&&e.canonSelected===false&&e.authority==="PARALLEL_CONFLICT_ONLY"&&e.destinationReadbackVerified===true&&e.destinationLocationVerified===true&&typeof conflictPath==="function"&&typeof digestText==="function"&&e.path!==e.originalPath&&conflictPath({path:e.originalPath,sourceId:e.sourceId,sourceVersion:e.sourceVersion},digestText)===e.path;
  if(witness&&!duplicateConflict.has(e.path)&&!pathOwners.has(e.path)){
   const g=byPath.get(e.path),original=byPath.get(e.originalPath);
   if(!g)report.status=coverage.gitTreeComplete&&coverage.scopeMatched?"CONFLICT_EDITION_MISSING":"CONFLICT_EDITION_NOT_OBSERVED";
   else if(g.sha!==e.blob||g.size!==e.bytes)report.status="CONFLICT_EDITION_CHANGED";
   else if(!row||!m||m.version!==e.sourceVersion||!rep||rep.path!==e.originalPath||rep.mime!==e.mime)report.status="HISTORICAL_CONFLICT_EDITION_AT_PATH";
   else if(e.originalBlob===null?(original||!coverage.gitTreeComplete||!coverage.scopeMatched):(!original||original.sha!==e.originalBlob))report.status="CONFLICT_EDITION_AT_PATH_ORIGINAL_REVIEW";
   else report.status="CONFLICT_EDITION_AT_PATH";
  }
  conflictEditions.push(report);
  if(row){if(!row.conflictEditions)row.conflictEditions=[];row.conflictEditions.push(report);}
 }
 d2g.counts={};for(const row of d2g.rows)d2g.counts[row.status]=(d2g.counts[row.status]||0)+1;
 if(d2g.rows.some(row=>row.status!=="EXACT_AT_ROUTE"&&row.status!=="NATIVE_REPRESENTATIONS_VERIFIED"))d2g.status="PARTIAL_OR_REVIEW";
 else if(d2g.coverageComplete&&d2g.rows.length&&d2g.rows.some(row=>row.status==="NATIVE_REPRESENTATIONS_VERIFIED"))d2g.status="ALL_ROUTED_REPRESENTATIONS_VERIFIED_IN_SCOPE";
 for(const item of managedArtifacts)if(item.status==="MANAGED_ARTIFACT_REVIEW")d2g.status="PARTIAL_OR_REVIEW";
 for(const [id,k] of Object.entries(knownVersions))if(!seenVersions.has(id))mirrorVersions.push({id,path:k.receipt?k.receipt.path:k.intent.path,originalPath:k.receipt?k.receipt.originalPath:k.intent.originalPath,status:coverage.drivePagesComplete&&coverage.scopeMatched?"MIRROR_VERSION_MISSING_REVIEW":"MIRROR_VERSION_NOT_OBSERVED"});
 const g2d=mirrorAudit(git,observed,history,coverage);
 return {authority:"AUDIT_ONLY_NO_WRITES",gitCommit:scope.gitCommit,inventoryRevision:ledger.revision,coverage,driveToGit:d2g,gitToDrive:g2d,locationReview,originReview,managedArtifacts,conflictEditions,mirrorVersions,overall:"PARTIAL",note:"Exact findings apply only to actual observed paths and version-bound representations; no publication or Canon authority."};
}
function testRuleBothWays(run,R,M,F){
 const A="a".repeat(40),B="b".repeat(40),C="c".repeat(40),f=(id,name,parent,mime="text/plain")=>({id,name,parents:[parent],mime,version:"1",epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}),folder=(id,name,parent)=>f(id,name,parent,"application/vnd.google-apps.folder");
 const rows={mirror:folder("mirror","小說","root"),p:folder("p","Test","mirror"),src:folder("src","Gemini","root"),doc:f("doc","121_章.txt","src"),copy:f("copy","120.md","p"),wrong:f("wrong","elsewhere.md","p")};
 const table={schema:1,revision:1,rules:[{key:"r1",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"raw",reviewed:true,projectId:"p1",lineId:"line1",edition:"parallel",firstChapter:120}]};
 const target="小說/Test/01_章節/GEMINI_120章起/121_章_Gemini版.txt";
 const proof=(id,blob,representation)=>({sourceId:id,version:"1",readbackVerified:true,blob,bytes:10,representation});
 const input={ledger:{rows,epoch:"e",revision:1,phase:"LIVE",complete:true},rootId:"root",mirrorRootId:"mirror",mirrorPrefix:"小說/",routeTable:table,git:[{path:"小說/Test/120.md",sha:A,size:10},{path:"小說/Test/封存/121.txt",sha:B,size:10},{path:target,sha:C,size:10}],proofs:{copy:proof("copy",A,"DIRECT"),doc:proof("doc",B,"RAW"),wrong:proof("wrong",C,"DIRECT")},scope:{gitCommit:C,gitTreeComplete:true,scopeMatched:true,sharedDriveCoverageVerified:true}};
 const check=[],ok=(n,x)=>{if(!x)throw Error(n);check.push(n);};
 const exec=x=>run(R,M,x);
 let a=exec(input);ok("G2D actual parent path exact",a.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="CURRENT_EXACT");
 ok("wrong position cannot satisfy target",a.gitToDrive.rows.find(x=>x.path===target).status==="MISSING_OBSERVED"&&a.gitToDrive.extras.some(x=>x.path==="小說/Test/elsewhere.md"));
 ok("D2G divergent content at route",a.driveToGit.rows.find(x=>x.id==="doc").status==="VERSION_DIFFERENCE");
 const absent=exec({...input,git:input.git.filter(x=>x.path!==target)});ok("same content archive not correct route",absent.driveToGit.rows.find(x=>x.id==="doc").status==="CONTENT_ELSEWHERE");
 const moved=exec({...input,ledger:{...input.ledger,rows:{...rows,copy:{...rows.copy,parents:["src"]}}}});
 ok("old mapping cannot bypass actual parent",moved.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="MISSING_OBSERVED");
 const stale=exec({...input,ledger:{...input.ledger,rows:{...rows,copy:{...rows.copy,version:"2"}}}});
 ok("stale G2D proof rejected",stale.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="REVIEW_REQUIRED");
 const inc=exec({...input,scope:{...input.scope,sharedDriveCoverageVerified:false}});ok("scope gap no missing declaration",inc.gitToDrive.rows.find(x=>x.path===target).status==="NOT_YET_OBSERVED");
 const missing=exec({...input,ledger:{...input.ledger,rows:{...rows,doc:{...rows.doc,parents:["unobserved"]}}}});ok("orphan visible",missing.locationReview.some(x=>x.id==="doc"));
 ok("mirror not automatically new source",!a.driveToGit.rows.some(x=>x.id==="copy"));
 ok("no full-completion claim",a.overall==="PARTIAL");
 const docs={...rows,doc:{...rows.doc,name:"121_章",mime:"application/vnd.google-apps.document"}},nativeTable={...table,rules:[{...table.rules[0],format:"native_text"}]},nPath=target,dx=nPath.slice(0,-4)+".docx";
 const nInput={...input,ledger:{...input.ledger,rows:docs},routeTable:nativeTable,git:[{path:nPath,sha:B,size:10}],proofs:{doc:proof("doc",B,"NATIVE_TEXT")}};
 ok("native TXT exact is not complete without format engine",exec(nInput).driveToGit.rows.find(x=>x.id==="doc").status==="NATIVE_REPRESENTATIONS_PARTIAL");
 if(F){
  const sh="d".repeat(64),rep=(key,path,mime,blob)=>({...proof("doc",blob,key),path,mime,gitCommit:C,sha256:sh});
  const txt=rep("NATIVE_TEXT",nPath,"text/plain",B),docx=rep("NATIVE_DOCX",dx,"application/vnd.openxmlformats-officedocument.wordprocessingml.document",A);
  const base={...nInput,formatPolicy:F,representationProofs:{doc:{NATIVE_TEXT:txt}}};
  let row=exec(base).driveToGit.rows.find(x=>x.id==="doc");
  ok("TXT-only reports missing companion and incomplete native",row.status==="NATIVE_REPRESENTATIONS_PARTIAL"&&row.representations[1].status==="MISSING_DESTINATION");
  const both={...base,git:[...base.git,{path:dx,sha:A,size:10}],representationProofs:{doc:{NATIVE_TEXT:txt,NATIVE_DOCX:docx}}};
  ok("both exports alone not native complete",exec(both).driveToGit.rows.find(x=>x.id==="doc").status==="NATIVE_REPRESENTATIONS_PARTIAL");
  const evidence={sourceId:"doc",sourceVersion:"1",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:sh},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:sh},attachments:{verified:true,status:"NONE_VERIFIED",evidenceSha256:sh},revisionCoverage:{verified:true,status:"PROVIDER_LIMIT_DOCUMENTED",evidenceSha256:sh}};
  const all={...both,nativeEvidence:{doc:evidence}};
  ok("all representation and native evidence verified separately",exec(all).driveToGit.rows.find(x=>x.id==="doc").status==="NATIVE_REPRESENTATIONS_VERIFIED"&&exec(all).overall==="PARTIAL");
  ok("stale companion commit rejected",exec({...all,representationProofs:{doc:{NATIVE_TEXT:txt,NATIVE_DOCX:{...docx,gitCommit:B}}}}).driveToGit.rows.find(x=>x.id==="doc").status==="NATIVE_REPRESENTATIONS_PARTIAL");
  ok("stale native evidence rejected",exec({...all,nativeEvidence:{doc:{...evidence,sourceVersion:"2"}}}).driveToGit.rows.find(x=>x.id==="doc").status==="NATIVE_REPRESENTATIONS_PARTIAL");
  const collisionRows={...docs,other:f("other","另存.docx","src","application/vnd.openxmlformats-officedocument.wordprocessingml.document")};
  const collisionTable={...nativeTable,rules:[...nativeTable.rules,{...nativeTable.rules[0],key:"other",kind:"file",sourceId:"other",parentId:"src",sourceName:"另存.docx",layout:"plain",format:"raw",destination:dx}]};
  const collided=exec({...all,ledger:{...all.ledger,rows:collisionRows},routeTable:collisionTable});
  ok("companion path claimed by another source blocks both",collided.driveToGit.rows.filter(x=>["doc","other"].includes(x.id)).every(x=>x.status==="DESTINATION_OR_CHAPTER_COLLISION"));
 }
 const k="e".repeat(64),st={...rows.doc,id:"stage",name:"V6_RAW_"+k+".txt",originMeta:{ownedByMe:true,shared:false,trashed:false,size:"10",tags:{novelV6Writer:"writer",novelV6Intent:k}}},sv={verifiedBinding:true,writerId:"writer",folderId:"src",receipts:{stage:{status:"PRIVATE_VERIFIED",key:k,objectId:"stage",sourceId:"doc",sourceVersion:"1",destinationVersion:"1",name:st.name,mime:st.mime,bytes:10,sha256:k,representation:"RAW"}}};
 const si={...input,ledger:{...input.ledger,rows:{...rows,stage:st}},artifactView:sv};
 let ar=exec(si);ok("private replica never becomes reverse source",!ar.driveToGit.rows.some(x=>x.id==="stage")&&ar.managedArtifacts.some(x=>x.id==="stage"&&x.status==="PRIVATE_REPLICA_VERIFIED"));
 ar=exec({...si,ledger:{...si.ledger,rows:{...si.ledger.rows,stage:{...st,version:"2",originMeta:{...st.originMeta,tags:{}}}}}});
 ok("edited or untagged known replica visible not republished",ar.managedArtifacts.some(x=>x.id==="stage"&&x.status==="MANAGED_ARTIFACT_REVIEW")&&!ar.driveToGit.rows.some(x=>x.id==="stage"));
 if(F){
  const alt=target.replace(/\.txt$/,"_Drive異版_v1_aaaaaaaaaaaaaaaaaaaaaaaa.txt"),cr={kind:"VERIFIED_CONFLICT_EDITION",intentKey:k,sourceStageKey:k,sourceId:"doc",sourceVersion:"1",representation:"RAW",path:alt,originalPath:target,originalBlob:C,commit:C,blob:B,sha256:k,bytes:10,mime:"text/plain",authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false,destinationLocationVerified:true,destinationReadbackVerified:true};
  const ci={...input,formatPolicy:F,conflictReceipts:[cr],conflictPath:()=>alt,digestText:()=>k,git:[...input.git,{path:alt,sha:B,size:10}]};
  let x=exec(ci);ok("conflict edition visible but original route remains divergent",x.conflictEditions[0].status==="CONFLICT_EDITION_AT_PATH"&&x.driveToGit.rows.find(x=>x.id==="doc").status==="VERSION_DIFFERENCE");
  ok("missing conflict edition never verified",exec({...ci,git:input.git}).conflictEditions[0].status==="CONFLICT_EDITION_MISSING");
  ok("modified conflict edition detected",exec({...ci,git:[...input.git,{path:alt,sha:A,size:10}]}).conflictEditions[0].status==="CONFLICT_EDITION_CHANGED");
  ok("changed original still preserves alternate as review",exec({...ci,git:ci.git.map(g=>g.path===target?{...g,sha:A}:g)}).conflictEditions[0].status==="CONFLICT_EDITION_AT_PATH_ORIGINAL_REVIEW");
  ok("new source version keeps older conflict receipt historical",exec({...ci,ledger:{...ci.ledger,rows:{...rows,doc:{...rows.doc,version:"2"}}}}).conflictEditions[0].status==="HISTORICAL_CONFLICT_EDITION_AT_PATH");
  ok("duplicate alternate receipts not trusted",exec({...ci,conflictReceipts:[cr,cr]}).conflictEditions.every(x=>x.status==="CONFLICT_RECEIPT_REVIEW"));
 }
 const vk="8".repeat(64),vh="9".repeat(64),vp="小說/Test/120_GitHub版本_"+A+".md",vj={key:vk,objectId:"versioncopy",name:vp.split("/").pop(),path:vp,originalPath:"小說/Test/120.md",parentId:"p",sha256:vh},vr={kind:"VERIFIED_MIRROR_VERSION",id:vj.objectId,intentKey:vk,path:vp,originalPath:vj.originalPath,parentId:"p",version:"1",mime:"text/plain",sha256:vh,bytes:10,blob:A},vv={mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{versioncopy:{intent:vj,receipt:vr}}},vm={...f("versioncopy",vj.name,"p"),originMeta:{ownedByMe:true,shared:false,trashed:false,size:"10",tags:{novelV6Writer:"writer",novelV6Placement:vk}}};
 const vi={...input,artifactView:vv,ledger:{...input.ledger,rows:{...rows,versioncopy:vm}},proofs:{...input.proofs,versioncopy:{...proof("versioncopy",A,"DIRECT"),sha256:vh}}};
 let vout=exec(vi);ok("mirror edition independently verified and not counted as new source or extra",vout.mirrorVersions[0].status==="MIRROR_VERSION_AT_ADJACENT_PATH"&&!vout.driveToGit.rows.some(x=>x.id==="versioncopy")&&!vout.gitToDrive.extras.some(x=>x.path===vp));
 ok("mirror edition without fresh bytes evidence needs readback",exec({...vi,proofs:input.proofs}).mirrorVersions[0].status==="MIRROR_VERSION_READBACK_REQUIRED");
 ok("moved mirror edition without tags remains review",exec({...vi,ledger:{...vi.ledger,rows:{...rows,versioncopy:{...vm,parents:["src"],originMeta:{...vm.originMeta,tags:{}}}}}}).mirrorVersions[0].status==="MIRROR_VERSION_LOCATION_OR_IDENTITY_REVIEW");
 ok("deleted version receipt remains visible",exec({...vi,ledger:input.ledger}).mirrorVersions[0].status==="MIRROR_VERSION_MISSING_REVIEW");
 ok("real Git path collision not hidden",exec({...vi,git:[...vi.git,{path:vp,sha:A,size:10}]}).mirrorVersions[0].status==="MIRROR_VERSION_ROUTE_COLLISION");
 return check;
}
if(typeof module!=='undefined')module.exports={auditRuleBothWays,testRuleBothWays};

/* V6 migration of actual V3 published index schema. No writes or legacy authority. */
function assessV6LegacyIndex(index,ledger,git,binding,proofs,coverage){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!/[\\\u0000-\u001f]/.test(p));
 if(!index||index.schema!==1||index.repository!=="Secileya/Novel"||!blob(index.source_commit)||!Array.isArray(index.entries)||!ledger||!ledger.rows||!binding||!id(binding.rootId)||!id(binding.mirrorId)||!Array.isArray(binding.anchor)||!binding.anchor.length||!Array.isArray(git)||!coverage||!blob(coverage.gitCommit))throw Error("V6_LEGACY_INDEX_INPUT");
 const complete=ledger.phase==="LIVE"&&ledger.complete===true&&!ledger.rosterRefreshRequired&&coverage.gitTreeComplete===true&&coverage.scopeMatched===true&&coverage.sharedDriveCoverageVerified===true;
 const rows=ledger.rows,live=x=>x&&x.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status),folder=x=>x&&x.mime==="application/vnd.google-apps.folder";
 let parent=binding.rootId;
 for(const a of binding.anchor){const r=rows[a.id];if(!live(r)||!folder(r)||r.name!==a.name||!Array.isArray(r.parents)||r.parents.length!==1||r.parents[0]!==parent||r.driveId)throw Error("V6_LEGACY_MIRROR_ANCHOR");parent=a.id;}
 if(parent!==binding.mirrorId)throw Error("V6_LEGACY_MIRROR_ANCHOR");
 function actual(r){let names=[r.name],seen=new Set([r.id]),p=r.parents||[];while(p.length===1){const k=p[0];if(k===binding.mirrorId){const x="小說/"+names.reverse().join("/");return path(x)?x:null;}const a=rows[k];if(seen.has(k)||seen.size>=128||!live(a)||!folder(a))return null;seen.add(k);names.push(a.name);p=a.parents||[];}return null;}
 const byPath=new Map(),byId=new Map(),dest=new Map(),tree=new Map();
 for(const g of git){if(!g||typeof g.path!=="string"||!blob(g.sha)||!Number.isSafeInteger(g.size)||g.size<0||tree.has(g.path))throw Error("V6_LEGACY_GIT_TREE");tree.set(g.path,g);}
 for(const e of index.entries){if(!e||typeof e.path!=="string"||!blob(e.git_blob_sha))throw Error("V6_LEGACY_INDEX_ROW");byPath.set(e.path,(byPath.get(e.path)||0)+1);if(id(e.drive_id))byId.set(e.drive_id,(byId.get(e.drive_id)||0)+1);}
 for(const r of Object.values(rows)){if(!live(r)||folder(r))continue;const p=actual(r);if(p)dest.set(p,(dest.get(p)||0)+1);}
 const result=[];
 for(const e of index.entries){
  const o={path:e.path,legacyBlob:e.git_blob_sha,legacyStatus:e.status,legacyDriveId:id(e.drive_id)?e.drive_id:null,status:"LEGACY_REVIEW",authority:"MIGRATION_EVIDENCE_ONLY",deleteAllowed:false,overwriteAllowed:false};
  const g=tree.get(e.path),r=rows[e.drive_id],p=proofs&&proofs[e.drive_id];
  if(!path(e.path)||e.status==="EXCLUDED_DERIVED_OR_HISTORY")o.status="LEGACY_EXCLUDED_REVIEW";
  else if(byPath.get(e.path)!==1||id(e.drive_id)&&byId.get(e.drive_id)!==1)o.status="LEGACY_MAPPING_COLLISION";
  else if(!g)o.status=complete?"LEGACY_GIT_PATH_REMOVED":"LEGACY_GIT_NOT_OBSERVED";
  else if(!id(e.drive_id))o.status="LEGACY_MAPPING_PENDING";
  else if(!live(r))o.status=complete?"LEGACY_DRIVE_MISSING_REVIEW":"LEGACY_DRIVE_NOT_OBSERVED";
  else {
   o.actualPath=actual(r);o.currentGitBlob=g.sha;o.driveVersion=r.version;
   if(o.actualPath!==e.path)o.status="LEGACY_WRONG_LOCATION";
   else if(dest.get(e.path)!==1)o.status="LEGACY_DESTINATION_COLLISION";
   else if(!p||p.sourceId!==r.id||typeof r.version!=="string"||p.version!==r.version||p.path!==e.path||p.representation!=="DIRECT"||p.readbackVerified!==true||!hex(p.sha256)||!blob(p.blob)||!Number.isSafeInteger(p.bytes)||p.bytes<0)o.status="LEGACY_FRESH_READBACK_REQUIRED";
   else if(p.blob!==g.sha||p.bytes!==g.size)o.status="LEGACY_VERSION_DIFFERENCE";
   else if(!complete)o.status="LEGACY_SCOPE_INCOMPLETE";
   else {
    o.status="LEGACY_EXACT_ADOPTION_CANDIDATE";
    o.witness={provider:"drive",id:r.id,version:r.version,parentId:r.parents[0],path:e.path,blob:p.blob,sha256:p.sha256,bytes:p.bytes,destinationLocationVerified:true,destinationReadbackVerified:true};
    o.source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:coverage.gitCommit,blob:g.sha,path:e.path,sha256:p.sha256,bytes:p.bytes,mime:r.mime};
   }
  }
  result.push(o);
 }
 return {authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:index.source_commit,currentCommit:coverage.gitCommit,coverageComplete:complete,rows:result,overall:"PARTIAL"};
}

function testV6LegacyIndex(assess){
 const A="a".repeat(40),B="b".repeat(40),C="c".repeat(40),H="d".repeat(64),p="小說/作品/004_正文.txt",q="小說/作品/005_正文.txt";
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",epoch:"e"}),r={id:"f",name:"004_正文.txt",parents:["work"],mime:"text/plain",version:"7",epoch:"e"},rows={mirror:folder("mirror","小說","root"),work:folder("work","作品","mirror"),f:r},ledger={rows,epoch:"e",phase:"LIVE",complete:true},binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},git=[{path:p,sha:A,size:4}],index={schema:1,repository:"Secileya/Novel",source_commit:C,entries:[{path:p,git_blob_sha:A,drive_id:"f",status:"VERIFIED_DRIVE"}]},proof={f:{sourceId:"f",version:"7",path:p,representation:"DIRECT",readbackVerified:true,sha256:H,blob:A,bytes:4}},coverage={gitCommit:B,gitTreeComplete:true,scopeMatched:true,sharedDriveCoverageVerified:true};
 const run=(i=index,l=ledger,g=git,w=proof,c=coverage)=>assess(i,l,g,binding,w,c).rows[0],out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 ok("legacy verified flag alone never adoption",run(index,ledger,git,{}).status==="LEGACY_FRESH_READBACK_REQUIRED");
 ok("actual path plus fresh raw evidence eligible only for adoption",run().status==="LEGACY_EXACT_ADOPTION_CANDIDATE"&&run().authority==="MIGRATION_EVIDENCE_ONLY");
 ok("historical wrong location identical bytes held",run(index,{...ledger,rows:{...rows,f:{...r,parents:["mirror"]}}}).status==="LEGACY_WRONG_LOCATION");
 ok("legacy stale version rejected",run(index,{...ledger,rows:{...rows,f:{...r,version:"8"}}}).status==="LEGACY_FRESH_READBACK_REQUIRED");
 ok("actual differing bytes retained",run(index,ledger,[{path:p,sha:B,size:4}]).status==="LEGACY_VERSION_DIFFERENCE");
 ok("removed source does not request recreation",run(index,ledger,[]).status==="LEGACY_GIT_PATH_REMOVED");
 ok("missing destination held not recreated",run(index,{...ledger,rows:{mirror:rows.mirror,work:rows.work}}).status==="LEGACY_DRIVE_MISSING_REVIEW");
 ok("duplicate alias mapping not adopted",run({...index,entries:[...index.entries,{...index.entries[0],path:q}]}).status==="LEGACY_MAPPING_COLLISION");
 ok("native text export not raw adoption",run(index,ledger,git,{f:{...proof.f,representation:"NATIVE_TEXT"}}).status==="LEGACY_FRESH_READBACK_REQUIRED");
 ok("partial scope cannot adopt",run(index,ledger,git,proof,{...coverage,scopeMatched:false}).status==="LEGACY_SCOPE_INCOMPLETE");
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.assessV6LegacyIndex=assessV6LegacyIndex;module.exports.testV6LegacyIndex=testV6LegacyIndex;}
