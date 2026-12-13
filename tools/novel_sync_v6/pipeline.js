/* V6 integration: actual format, private transfer, placement and audit contracts. One representation per step, no global completion claim. */
function createV6Pipeline(format,transfer,placement){
 const h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x),h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),id=x=>typeof x==="string"&&x.length>0,version=x=>typeof x==="string"&&/^\d+$/.test(x),size=x=>Number.isSafeInteger(x)&&x>=0;
 const out=(status,extra)=>Object.assign({status,overall:"PARTIAL",reading:"NOT_VERIFIED"},extra||{});
 function driveStep(env,job){
  // Transfer and placement each own their lock. The placement adapter must
  // revalidate stage identity, source and current publication grant under lock.
  const stage=transfer.step(format,env.privateIO,env.privateBinding,job);
  if(stage.status!=="PRIVATE_VERIFIED")return out(stage.status,{stage});
  if(stage.currentSourceVerified!==true)return out("PRIVATE_HISTORY_ONLY",{stage});
  if(stage.authority==="PRIVATE_UNCLASSIFIED_ONLY"){
   if(job.privateOnly!==true||stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.representation!==job.representation||!h64(stage.sha256)||!stage.proposedPath.startsWith("PRIVATE/")||stage.destinationLocationVerified!==false)throw Error("V6_UNCLASSIFIED_RECEIPT");
   return out("UNCLASSIFIED_PRIVATE_PRESERVED",{stage});
  }
  if(stage.authority!=="PRIVATE_STAGE_ONLY"||stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.representation!==job.representation||!h64(stage.sha256)||stage.destinationLocationVerified!==false)throw Error("V6_STAGE_RECEIPT");
  const s={provider:"drive",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,objectId:stage.objectId,destinationVersion:stage.destinationVersion,key:stage.key,representation:stage.representation,authority:stage.authority,path:stage.proposedPath,sha256:stage.sha256,mime:stage.mime,bytes:stage.bytes};
  if(!env.placementIO)return out("PRIVATE_VERIFIED_PLACEMENT_PENDING",{stage});
  const placed=placement.driveToGit(env.placementIO,s);
  if(placed.status==="CONFLICT_ARCHIVED"){
   const q=placed.conflictReceipt;
   if(!q||q.originalPath!==s.path||q.path!==placed.archivePath||q.path===s.path||q.sourceId!==s.sourceId||q.sourceVersion!==s.sourceVersion||q.representation!==s.representation||q.sourceStageKey!==s.key||q.sourceStageObjectId!==s.objectId||q.sourceStageVersion!==s.destinationVersion||q.mime!==s.mime||q.sha256!==s.sha256||q.bytes!==s.bytes||q.destinationReadbackVerified!==true||q.destinationLocationVerified!==true||q.authority!=="PARALLEL_CONFLICT_ONLY"||q.canonSelected!==false)throw Error("V6_CONFLICT_PIPELINE_RECEIPT");
   // Deliberately no ordinary auditProof: this is not exact at the old route.
   return out("CONFLICT_EDITION_AT_ADJACENT_PATH",{stage,placement:placed,conflictProof:q});
  }
  if(placed.status!=="CORRECT_LOCATION_VERIFIED")return out(placed.status,{stage,placement:placed});
  const p=placed.receipt;
  if(!p||p.path!==s.path||p.sha256!==s.sha256||p.bytes!==s.bytes||!h40(p.commit)||!h40(p.blob)||!size(p.bytes)||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_PLACEMENT_RECEIPT");
  // Only evidence for the one transferred representation. Native completeness
  // and current end-to-end status need fresh multi-representation audit.
  return out("REPRESENTATION_AT_ROUTE",{stage,placement:placed,observation:{key:s.representation,sourceId:s.sourceId,sourceVersionBefore:s.sourceVersion,sourceVersionAfter:s.sourceVersion,mime:s.mime,path:s.path,sourceSha256:s.sha256,destinationSha256:p.sha256,sourceBytes:s.bytes,destinationBytes:p.bytes,destinationReadbackVerified:true,destinationLocationVerified:true},auditProof:{sourceId:s.sourceId,version:s.sourceVersion,representation:s.representation,blob:p.blob,bytes:p.bytes,readbackVerified:true,gitCommit:p.commit,path:p.path,mime:s.mime,sha256:s.sha256}});
 }
 function githubStep(env,job){
  const placed=placement.gitToDrive(env.placementIO,env.mirrorBinding,job);
  if(placed.status==="MIRROR_VERSION_PRESERVED"){
   const p=placed.versionReceipt;
   if(!p||p.originalPath!==job.path||p.path!==placement.mirrorVersionPath(job)||p.path!==placed.archivePath||p.blob!==job.blob||p.sha256!==job.sha256||p.bytes!==job.bytes||p.mime!==job.mime||p.sourceCommit!==job.commit||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true||p.authority!=="PRIVATE_MIRROR_VERSION"||p.canonSelected!==false)throw Error("V6_MIRROR_VERSION_RECEIPT");
   return out("GIT_VERSION_AT_ADJACENT_DRIVE_PATH",{placement:placed,mirrorVersionProof:p});
  }
  if(placed.status!=="CORRECT_LOCATION_VERIFIED")return out(placed.status,{placement:placed});
  const p=placed.receipt;
  if(!p||p.provider!=="drive"||!id(p.id)||!id(p.parentId)||!version(p.version)||!h40(job.commit)||!h40(p.blob)||!h64(p.sha256)||!size(p.bytes)||p.path!==job.path||p.blob!==job.blob||p.sha256!==job.sha256||p.bytes!==job.bytes||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_MIRROR_RECEIPT");
  return out("REPRESENTATION_AT_ROUTE",{placement:placed,auditProof:{sourceId:p.id,version:p.version,representation:"DIRECT",blob:p.blob,bytes:p.bytes,readbackVerified:true,path:p.path,sha256:p.sha256,gitCommit:job.commit,mime:job.mime}});
 }
 function nativeStep(env,job){
  if(!env.nativePreserve)return out("NATIVE_COPY_RUNNER_REQUIRED");
  const r=env.nativePreserve(job);
  if(!r||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.authority!=="PRIVATE_ONLY"||r.overall!=="PARTIAL")throw Error("V6_NATIVE_PIPELINE_RECEIPT");
  return out(r.status,{nativeCopy:r});
 }
 function nativeEvidenceStep(env,job){
  if(!env.nativeEvidence)return out("NATIVE_EVIDENCE_RUNNER_REQUIRED");
  const r=env.nativeEvidence(job);
  if(!r||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.kind!==job.kind||r.authority!=="PRIVATE_EVIDENCE_ONLY"||r.overall!=="PARTIAL")throw Error("V6_NATIVE_EVIDENCE_PIPELINE_RECEIPT");
  return out(r.status,{nativeEvidence:r});
 }
 function readingStep(env,stage,profile){
  if(!env.reader||typeof env.reader.fromStage!=="function"||!env.privateIO||!env.privateBinding||!env.readingCodec)return out("READING_RUNNER_REQUIRED");
  const r=env.reader.fromStage(env.privateIO,env.privateBinding,stage,profile,env.readingCodec);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL")throw Error("V6_READING_PIPELINE_RECEIPT");
  if(r.status==="READING_CANDIDATE_FROM_VERIFIED_STAGE"&&(r.sourceId!==stage.sourceId||r.sourceVersion!==stage.sourceVersion||r.sourceStageId!==stage.objectId||r.sourceSha256!==stage.sha256||r.persisted!==false||!r.rendered||r.rendered.renderVerified!==false||r.rendered.authority!=="DERIVED_ONLY"))throw Error("V6_READING_CANDIDATE_IDENTITY");
  return out(r.status,{readingCandidate:r});
 }
 function readingSaveStep(env,job){
  if(!env.readingSave||!job||!["EDITION","INDEX"].includes(job.kind))return out("READING_STORE_RUNNER_REQUIRED");
  const r=env.readingSave(job);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL")throw Error("V6_READING_STORE_RECEIPT");
  if(r.receipt){
   const x=r.receipt;
   if(x.kind!==job.kind||x.authority!=="DERIVED_ONLY"||x.phase!=="VERIFIED"||!x.objectId||r.renderVerified!==false||job.kind==="EDITION"&&(!job.stage||x.sourceId!==job.stage.sourceId||x.sourceVersion!==job.stage.sourceVersion||x.sourceSha256!==job.stage.sha256||x.sourceStageId!==job.stage.objectId||!version(job.stage.destinationVersion)||x.sourceStageVersion!==job.stage.destinationVersion||x.representation!==job.stage.representation)||job.kind==="INDEX"&&(!job.scope||x.projectId!==job.scope.projectId||x.lineId!==job.scope.lineId||x.editionId!==job.scope.editionId))throw Error("V6_READING_STORE_IDENTITY");
  }
  return out(r.status,{readingSaved:r});
 }
 function githubReadingStep(env,job){
  if(!job||((typeof job.sourcePath==="string")===(typeof job.indexFolder==="string"))||typeof env.githubReading!=="function")return out("GIT_READING_RUNNER_REQUIRED");
  const r=env.githubReading(job);
  if(!r||r.authority!=="DERIVED_ONLY"||r.overall!=="PARTIAL"||r.renderVerified!==false)throw Error("V6_GIT_READING_PIPELINE_RECEIPT");
  if(["GIT_READING_BYTES_VERIFIED","GIT_READING_CURRENT","GIT_READING_RECOVERED"].includes(r.status)){
   const p=job.sourcePath,folder=job.indexFolder,index=typeof folder==="string",at=index?0:p.lastIndexOf("/"),expected=index?folder+"/衍生閱讀/00_閱讀目錄.md":p.slice(0,at)+"/衍生閱讀/"+p.slice(at+1)+".md";
   if(!(index?folder:p).startsWith("小說/")||!r.path||r.path!==expected||!/^[a-f0-9]{40}$/.test(r.blob||"")||(index?r.index!==true||!Number.isSafeInteger(r.entries)||r.entries<0:!Array.isArray(r.outline)))throw Error("V6_GIT_READING_PIPELINE_IDENTITY");
  }
  return out(r.status,{githubReading:r});
 }
 return {driveStep,githubStep,nativeStep,nativeEvidenceStep,readingStep,readingSaveStep,githubReadingStep};
}

function runV6PipelineTests(make,format,transfer,placement,S,journalFactory,R,audit,mirror){
 const tests=[],check=(n,x)=>{if(!x)throw Error(n);tests.push(n);};
 const H="a".repeat(64),B="b".repeat(40),C="c".repeat(40),bytes=[0,255,13,10,228,184,173],path="小說/作品/01_章節/GEMINI_120章起/120_測試_Gemini版.txt",mime="text/plain";
 const digest=a=>JSON.stringify(a)===JSON.stringify(bytes)?H:"d".repeat(64);
 const digestText=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const cfg={writerId:"writer",folderId:"private",rootId:"root",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true};
 const m={id:"src",version:"7",name:"120_測試.txt",mime,parents:["srcfolder"],trashed:false,canDownload:true,size:String(bytes.length)};
 const job={sourceId:"src",sourceVersion:"7",representation:"RAW"};
 const rules={schema:1,revision:1,rules:[{key:"rule",kind:"folder",sourceId:"srcfolder",parentId:"root",sourceName:"Gemini",destination:"小說/作品/01_章節/GEMINI_120章起",layout:"chapter",format:"raw",reviewed:true,projectId:"p1",lineId:"l1",edition:"parallel",firstChapter:120}]};
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",version:"1",epoch:"e",status:"DISCOVERED_UNCLASSIFIED",trashed:false,ownedByMe:true,shared:false});
 const srcFolder=folder("srcfolder","Gemini","root");
 const route=R.resolve(rules,m,{srcfolder:srcFolder});
 check("actual rule core routes correct chapter",route.status==="ROUTED"&&route.path===path);
 function fixture(){
  let f={obj:new Map(),heads:new Map(),state:new Map(),seq:0,locked:false,git:null,rawWrites:0,gitWrites:0,approved:false,current:true};
  const io={digest:digestText,lock:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{let id="checkpoint"+(++f.seq);f.state.set(id,s);return id;},get:id=>f.state.get(id)};
  const j=journalFactory(S,io,cfg);
  f.privateIO={lock:j.lock,getJournal:j.get,putJournal:j.put,checkBinding:()=>true,control:()=>({privateApproved:true,revision:1,route}),meta:()=>({...m}),digestBytes:digest,digestText,reserve:()=>{},readSource:()=>bytes,allocateId:()=>"raw"+(++f.seq),readPrivate:id=>f.obj.get(id)||null,createPrivate:(j,b)=>{f.rawWrites++;f.obj.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[cfg.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:cfg.writerId}},bytes:b});}};
  f.placementIO={lock:io.lock,publicationGrant:s=>f.approved?{...s,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1}:null,claim:p=>({sourceId:"src",representation:"RAW",path:p,conflict:false,parallelPathApproved:true}),readPrivateStage:s=>{let o=f.obj.get(s.objectId);return o&&{objectId:o.meta.id,version:o.meta.version,key:o.meta.appProperties.novelV6Intent,privateVerified:true,bytes:o.bytes};},sourceCurrent:()=>f.current,head:()=>C,readGit:()=>f.git,pathHasHistory:()=>false,digestText,digestBytes:digest,gitBlob:b=>digest(b)===H?B:"e".repeat(40),getIntent:k=>f.state.get(k),putIntent:(k,v)=>f.state.set(k,v),reserve:()=>{},createGitOnly:r=>{if(f.git)throw Error("exists");f.gitWrites++;f.git={path:r.path,commit:C,blob:B,mode:"100644",bytes:r.bytes};}};
  f.env={privateIO:f.privateIO,privateBinding:cfg,placementIO:f.placementIO};f.run=()=>make(format,transfer,placement).driveStep(f.env,job);return f;
 }
 let f=fixture(),r=f.run();check("private pipeline no grant no public write",r.status==="PUBLICATION_APPROVAL_REQUIRED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f.approved=true;r=f.run();check("resume from durable stage into correct route",r.status==="REPRESENTATION_AT_ROUTE"&&f.rawWrites===1&&f.gitWrites===1&&r.auditProof.blob===B&&r.auditProof.sha256===H&&r.auditProof.mime===mime&&r.auditProof.gitCommit===C);
 let z=f.run();check("pipeline rerun idempotent",z.status==="REPRESENTATION_AT_ROUTE"&&f.rawWrites===1&&f.gitWrites===1);
 const p=format.plan(m,route),v=format.verify(p,[r.observation],null,[{path,sourceId:"src",representation:"RAW",conflict:false}]);
 check("format proof generated from stage and placement",v.complete===true&&v.overall==="PARTIAL");
 const rows={mirror:folder("mirror","小說","root"),srcfolder:srcFolder,src:{...m,epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}};
 const report=audit(R,mirror,{ledger:{rows,epoch:"e",revision:1,phase:"LIVE",complete:true},rootId:"root",mirrorRootId:"mirror",mirrorPrefix:"小說/",routeTable:rules,git:[{path,sha:B,size:bytes.length}],proofs:{src:r.auditProof},scope:{gitCommit:C,gitTreeComplete:true,scopeMatched:true,sharedDriveCoverageVerified:true}});
 check("real existing audit consumes exact proof",report.driveToGit.rows.find(x=>x.id==="src").status==="EXACT_AT_ROUTE"&&report.gitToDrive.rows[0].status==="MISSING_OBSERVED"&&report.overall==="PARTIAL");
 f=fixture();f.approved=true;f.current=false;r=f.run();check("stale source prevents public write",r.status==="SOURCE_ADVANCED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f=fixture();f.approved=true;f.git={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};r=f.run();check("existing different revision retained and no audit proof",r.status==="CONFLICT_KEEP_BOTH"&&f.gitWrites===0&&f.rawWrites===1&&!r.auditProof);
 f=fixture();f.approved=true;f.privateIO.control=()=>({privateApproved:true,unclassifiedPrivateApproved:true,revision:1});r=make(format,transfer,placement).driveStep(f.env,{...job,privateOnly:true});check("unclassified private copy cannot reach public placement even with grant",r.status==="UNCLASSIFIED_PRIVATE_PRESERVED"&&f.rawWrites===1&&f.gitWrites===0&&!r.auditProof);
 f=fixture();f.approved=true;
 const archive=path.replace(/\.txt$/,"_Drive異版_v7_aaaaaaaaaaaaaaaaaaaaaaaa.txt");
 const stub={...placement,driveToGit:(io,s)=>({status:"CONFLICT_ARCHIVED",archivePath:archive,conflictReceipt:{path:archive,originalPath:s.path,originalBlob:"e".repeat(40),commit:C,blob:B,sha256:s.sha256,bytes:s.bytes,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,destinationReadbackVerified:true,destinationLocationVerified:true,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false}})};
 r=make(format,transfer,stub).driveStep(f.env,job);
 check("adjacent conflict receipt never becomes original route proof",r.status==="CONFLICT_EDITION_AT_ADJACENT_PATH"&&r.conflictProof.path===archive&&!r.auditProof&&r.overall==="PARTIAL");
 const gj={provider:"github",repository:"Secileya/Novel",branch:"main",commit:C,blob:B,path,sha256:H,bytes:bytes.length,mime,mode:"100644"},gp=placement.mirrorVersionPath(gj);
 const reverseStub={...placement,gitToDrive:()=>({status:"MIRROR_VERSION_PRESERVED",archivePath:gp,versionReceipt:{originalPath:path,path:gp,blob:B,sha256:H,bytes:bytes.length,mime,sourceCommit:C,destinationLocationVerified:true,destinationReadbackVerified:true,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false}})};
 r=make(format,transfer,reverseStub).githubStep({},gj);
 check("adjacent Drive version has independent receipt not exact route proof",r.status==="GIT_VERSION_AT_ADJACENT_DRIVE_PATH"&&r.mirrorVersionProof.path===gp&&!r.auditProof&&r.overall==="PARTIAL");
 const rejects=(fn,msg)=>{try{fn();return false;}catch(e){return e.message===msg;}};
 const mirrorReceipt={provider:"drive",id:"mirrorfile",parentId:"folder",version:"2",path,blob:B,sha256:H,bytes:bytes.length,destinationLocationVerified:true,destinationReadbackVerified:true};
 const mirrorRun=p=>make(format,transfer,{...placement,gitToDrive:()=>({status:"CORRECT_LOCATION_VERIFIED",receipt:p})}).githubStep({},gj);
 const exactMirror=mirrorRun(mirrorReceipt);check("reverse proof binds pinned commit and hash without promoting reading",exactMirror.auditProof.gitCommit===C&&exactMirror.auditProof.sha256===H&&exactMirror.auditProof.mime===mime&&exactMirror.reading==="NOT_VERIFIED");
 for(const [k,v] of [["provider","github"],["id",""],["parentId",""],["version","bad"],["blob","e".repeat(40)],["sha256","e".repeat(64)],["path",path+"x"],["bytes",0],["destinationLocationVerified",false],["destinationReadbackVerified",false]])check("mirror pipeline rejects "+k,rejects(()=>mirrorRun({...mirrorReceipt,[k]:v}),"V6_MIRROR_RECEIPT"));
 const driveReceipt={path,commit:C,blob:B,sha256:H,bytes:bytes.length,destinationLocationVerified:true,destinationReadbackVerified:true};
 for(const [k,v] of [["commit","bad"],["blob","bad"],["path",path+"x"],["sha256","e".repeat(64)],["bytes",0]]){const ff=fixture();ff.approved=true;const pp=make(format,transfer,{...placement,driveToGit:()=>({status:"CORRECT_LOCATION_VERIFIED",receipt:{...driveReceipt,[k]:v}})});check("forward pipeline rejects "+k,rejects(()=>pp.driveStep(ff.env,job),"V6_PLACEMENT_RECEIPT"));}
 const nativeJob={sourceId:"src",sourceVersion:"7",kind:"STRUCTURE"},nativePipe=make(format,transfer,placement),nativeCopy={sourceId:"src",sourceVersion:"7",status:"NATIVE_COPY_STRUCTURE_VERIFIED",authority:"PRIVATE_ONLY",overall:"PARTIAL",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:H},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:H},sourceStructure:{sha256:H}};
 const ev=(kind,item,summary)=>({sourceId:"src",sourceVersion:"7",kind,status:"EVIDENCE_VERIFIED",authority:"PRIVATE_EVIDENCE_ONLY",overall:"PARTIAL",receipt:{sourceId:"src",sourceVersion:"7",kind,item,summary,sha256:H,objectId:"artifact"+kind,copyVersion:"1",phase:"VERIFIED",bytes:10}});
 const struct=ev("STRUCTURE","",{structureSha256:H,docsRevision:"rev",imageLocators:["a"],unresolved:[]}),image=ev("IMAGE","a",{locator:"a",structureSha256:H,docsRevision:"rev"}),index=ev("REVISION_INDEX","",{apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionIds:["r1","r2"]}),revision=ev("REVISION_DOCX","r1",{revisionId:"r1"});
 check("native copy and evidence flow through private pipeline without publication proof",nativePipe.nativeStep({nativePreserve:()=>nativeCopy},nativeJob).nativeCopy===nativeCopy&&nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).nativeEvidence===struct&&!nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).auditProof);
 const e=evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision],"src","7");
 check("native bundle enumerates missing historical exports",e.textStructure.verified&&e.revisionCoverage.status==="REVISION_EXPORTS_PENDING"&&e.revisionCoverage.items[1].captured===false);
 check("same source version and Docs revision required",evaluateV6NativeEvidence(nativeCopy,[struct,{...image,sourceVersion:"8"},index],"src","7").attachments.status==="IMAGE_BYTES_PENDING");
 check("all listed exports never claim all history",evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision,ev("REVISION_DOCX","r2",{revisionId:"r2"})],"src","7").revisionCoverage.status==="EXPOSED_EXPORTS_CAPTURED_PACKAGE_REVIEW"&&!e.revisionCoverage.verified);
 check("duplicate structure evidence blocks aggregate",!evaluateV6NativeEvidence(nativeCopy,[struct,struct,image,index],"src","7").textStructure.verified);
 const st={sourceId:"src",sourceVersion:"7",objectId:"stage",destinationVersion:"2",representation:"RAW",sha256:H},candidate={status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",authority:"DERIVED_ONLY",overall:"PARTIAL",sourceId:"src",sourceVersion:"7",sourceStageId:"stage",sourceSha256:H,persisted:false,rendered:{authority:"DERIVED_ONLY",renderVerified:false}};
 const renv={reader:{fromStage:()=>candidate},privateIO:{},privateBinding:{},readingCodec:{}};
 const rd=make(format,transfer,placement).readingStep(renv,st,{kind:"conversation"});
 check("reading candidate pipeline never claims publication or persistence",rd.readingCandidate===candidate&&!rd.auditProof&&rd.reading==="NOT_VERIFIED"&&rd.overall==="PARTIAL");
 check("no reading engine holds",make(format,transfer,placement).readingStep({},st,{}).status==="READING_RUNNER_REQUIRED");
 const saved={status:"READING_EDITION_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,receipt:{kind:"EDITION",phase:"VERIFIED",authority:"DERIVED_ONLY",objectId:"edition",sourceId:st.sourceId,sourceVersion:st.sourceVersion,sourceSha256:st.sha256,sourceStageId:st.objectId,sourceStageVersion:st.destinationVersion,representation:st.representation}};
 const sv=make(format,transfer,placement).readingSaveStep({readingSave:()=>saved},{kind:"EDITION",stage:st});
 check("reading durable bytes never imply full reading verification",sv.readingSaved===saved&&sv.reading==="NOT_VERIFIED"&&!sv.auditProof);
 for(const [k,v] of [["sourceStageVersion","3"],["sourceStageId","another"],["representation","NATIVE_TEXT"]])check("saved reading rejects "+k,rejects(()=>make(format,transfer,placement).readingSaveStep({readingSave:()=>({...saved,receipt:{...saved.receipt,[k]:v}})},{kind:"EDITION",stage:st}),"V6_READING_STORE_IDENTITY"));
 check("reading store absent holds",make(format,transfer,placement).readingSaveStep({},{kind:"EDITION",stage:st}).status==="READING_STORE_RUNNER_REQUIRED");
 const gpath="小說/作品/原稿.txt",gview={status:"GIT_READING_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,path:"小說/作品/衍生閱讀/原稿.txt.md",blob:B,outline:[{number:37,id:"v6-turn-37"}]};
 const gr=make(format,transfer,placement).githubReadingStep({githubReading:()=>gview},{sourcePath:gpath});
 check("GitHub reading bytes receipt is not source sync or render proof",gr.githubReading===gview&&gr.reading==="NOT_VERIFIED"&&!gr.auditProof);
 check("missing GitHub reading runner holds",make(format,transfer,placement).githubReadingStep({},{sourcePath:gpath}).status==="GIT_READING_RUNNER_REQUIRED");
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6Pipeline,runV6PipelineTests};if(require.main===module)console.log(JSON.stringify(runV6PipelineTests(createV6Pipeline,require('./format_policy.js').createV6FormatPolicy(),require('./private_transfer.js').createV6PrivateTransfer(),require('./placement.js').createV6Placement(),require('../novel_sync_v5/checkpoint_store.js'),require('./transfer_journal.js').buildV6TransferJournal,require('../novel_sync_v5/rule_upgrade_core.js').createRuleCore(),require('../novel_sync_v5/rule_bidirectional_audit.js').auditRuleBothWays,require('../novel_sync_v5/mirror_inventory_diff.cjs').auditInventory)));}

function evaluateV6NativeEvidence(copy,results,sourceId,version){
 const good=x=>x&&x.status==="EVIDENCE_VERIFIED"&&x.authority==="PRIVATE_EVIDENCE_ONLY"&&x.sourceId===sourceId&&x.sourceVersion===version&&x.receipt&&x.receipt.sourceId===sourceId&&x.receipt.sourceVersion===version&&x.receipt.kind===x.kind&&x.receipt.phase==="VERIFIED"&&/^[a-f0-9]{64}$/.test(x.receipt.sha256)&&typeof x.receipt.objectId==="string"&&/^[0-9]+$/.test(x.receipt.copyVersion)&&Number.isSafeInteger(x.receipt.bytes)&&x.receipt.bytes>0;
 const eligible=(Array.isArray(results)?results:[]).filter(good).map(x=>x.receipt),sameCopy=copy&&copy.sourceId===sourceId&&copy.sourceVersion===version&&copy.status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&copy.nativeOriginal?.verified===true&&copy.textStructure?.verified===true;
 const unique=k=>{const a=eligible.filter(x=>x.kind===k);return a.length===1?a[0]:null;};
 const structure=unique("STRUCTURE"),index=unique("REVISION_INDEX"),summary=structure&&structure.summary,ri=index&&index.summary;
 const coherent=!!(sameCopy&&summary&&summary.structureSha256===copy.sourceStructure?.sha256&&Array.isArray(summary.imageLocators)&&new Set(summary.imageLocators).size===summary.imageLocators.length&&Array.isArray(summary.unresolved));
 const images=coherent?summary.imageLocators.map(locator=>({locator,captured:eligible.filter(x=>x.kind==="IMAGE"&&x.item===locator&&x.summary?.locator===locator&&x.summary.structureSha256===summary.structureSha256&&x.summary.docsRevision===summary.docsRevision).length===1})):null;
 const revisions=ri&&ri.apiPagesComplete===true&&ri.providerHistoryMayBeIncomplete===true&&Array.isArray(ri.revisionIds)&&new Set(ri.revisionIds).size===ri.revisionIds.length?ri.revisionIds.map(id=>({id,captured:eligible.filter(x=>x.kind==="REVISION_DOCX"&&x.item===id&&x.summary?.revisionId===id).length===1})):null;
 return {sourceId,sourceVersion:version,overall:"PARTIAL",authority:"NO_PUBLICATION",nativeOriginal:sameCopy?copy.nativeOriginal:{verified:false,status:"NATIVE_COPY_REQUIRED"},textStructure:coherent?copy.textStructure:{verified:false,status:"STRUCTURE_ARTIFACT_REQUIRED"},attachments:{verified:false,status:!images?"STRUCTURE_REQUIRED":summary.unresolved.length?"UNRESOLVED_OBJECTS":images.some(x=>!x.captured)?"IMAGE_BYTES_PENDING":"RENDERED_IMAGE_SET_CAPTURED_OR_EMPTY_REVIEW",items:images,unresolved:coherent?summary.unresolved:null},revisionCoverage:{verified:false,status:!revisions?"REVISION_INDEX_REQUIRED":revisions.some(x=>!x.captured)?"REVISION_EXPORTS_PENDING":"EXPOSED_EXPORTS_CAPTURED_PACKAGE_REVIEW",items:revisions,providerHistoryMayBeIncomplete:true}};
}
