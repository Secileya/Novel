/* Exact-version, explicitly approved shared-source private preservation.
 * Reuses existing private storage, writer lock and preallocated blob IDs.
 * Never supplies a public claim, a canonical placement or a native-original proof. */
function v6SharedPreservationPlan(m){
 const doc="application/vnd.google-apps.document",sheet="application/vnd.google-apps.spreadsheet",slide="application/vnd.google-apps.presentation",draw="application/vnd.google-apps.drawing",office="application/vnd.openxmlformats-officedocument.",pdf="application/pdf";
 const hold=reason=>({status:"SHARED_FORMAT_REVIEW",reason,representations:[],nativeOriginalRequired:false,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"});
 if(!m||typeof m.mime!=="string"||typeof m.name!=="string")return hold("SOURCE_METADATA");
 const rep=(key,mime,ext)=>({key,mime,ext,method:"EXPORT"}),copy=mime=>({key:"NATIVE_COPY",mime,ext:"native",method:"COPY"});
 const maps={
  [doc]:[rep("NATIVE_TEXT","text/plain","txt"),rep("NATIVE_DOCX",office+"wordprocessingml.document","docx"),rep("NATIVE_PDF",pdf,"pdf"),copy(doc)],
  [sheet]:[rep("NATIVE_XLSX",office+"spreadsheetml.sheet","xlsx"),rep("NATIVE_PDF",pdf,"pdf"),copy(sheet)],
  [slide]:[rep("NATIVE_PPTX",office+"presentationml.presentation","pptx"),rep("NATIVE_PDF",pdf,"pdf"),copy(slide)],
  [draw]:[rep("NATIVE_PDF",pdf,"pdf"),rep("NATIVE_SVG","image/svg+xml","svg")]
 };
 if(Object.prototype.hasOwnProperty.call(maps,m.mime))return {status:"PLANNED",representations:maps[m.mime],nativeOriginalRequired:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
 if(m.mime.startsWith("application/vnd.google-apps.")||!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(m.mime))return hold("NATIVE_OR_MIME_UNSUPPORTED");
 const ext=(m.name.match(/\.([a-z0-9]{1,12})$/i)||[])[1]?.toLowerCase()||"bin";
 return {status:"PLANNED",representations:[{key:"RAW",mime:m.mime,ext,method:"DOWNLOAD"}],nativeOriginalRequired:false,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
}
function v6SharedPreservationIdentity(m){
 const id=v6SharedFileId,ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!m||!id(m.id)||!ver(m.version)||typeof m.name!=="string"||!m.name||m.name.length>1024||typeof m.mime!=="string"||!m.mime||m.mime.length>256||!Array.isArray(m.parents)||m.parents.length>1||m.parents.some(x=>!id(x))||m.driveId!=null&&!v6SharedDriveId(m.driveId))throw Error("V6_SHARED_PRESERVATION_IDENTITY");
 return {id:m.id,version:m.version,name:m.name,mime:m.mime,parents:m.parents.slice(),driveId:m.driveId||null};
}
function v6SharedPreservationApprovalIdentity(j){
 return v6SharedPreservationIdentity({id:j.sourceId,version:j.sourceVersion,name:j.sourceName,mime:j.sourceMime,parents:j.sourceParents,driveId:j.sourceDriveId});
}
function v6SharedOwnerNativeOptIn(cfg,inv,j){return j.sourceScope!=="OWNER_ONLY"||cfg.ownerNativePreservationApproved===true&&inv.ownerNativePreservationApproved===true;}
function v6SharedPreservationScope(m,scope){
 if(scope==="OWNER_ONLY")return !m.driveId&&m.parents.length===1&&["application/vnd.google-apps.spreadsheet","application/vnd.google-apps.presentation","application/vnd.google-apps.drawing"].includes(m.mime);
 return scope==="v6_shared_visible"||!!m.driveId&&scope==="v6_shared_drive_"+m.driveId;
}
function v6SharedPreservationJobs(S,t){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),keys=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!t||t.schema!==1||t.ownerApproved!==true||t.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!Number.isSafeInteger(t.revision)||t.revision<1||!hex(t.digest)||!Array.isArray(t.jobs)||t.jobs.length>512||Object.keys(t).some(k=>!["schema","ownerApproved","authority","revision","digest","jobs"].includes(k)))throw Error("V6_SHARED_PRESERVATION_CONTROL");
 const seen=new Set(),identities=new Map(),bundleModes=new Map();
 return t.jobs.map(j=>{
  const evidence=v6SharedEvidenceKind(j?.representation),bundle=j?.representation==="DOCS_EVIDENCE_BUNDLE",child=evidence&&["DOCS_IMAGE","DOCS_REVISION_DOCX"].includes(j.representation);
  if(!j||Object.keys(j).length!==keys.length+(child?1:bundle?2:0)||keys.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||child&&!Object.prototype.hasOwnProperty.call(j,"item")||bundle&&(typeof j.captureImages!=="boolean"||typeof j.captureRevisionExports!=="boolean")||j.privateApproved!==true||j.publicPlacementRequested!==false||j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId))throw Error("V6_SHARED_PRESERVATION_APPROVAL");
  const m=v6SharedPreservationApprovalIdentity(j),scope=j.sourceScope;
  if(!v6SharedPreservationScope(m,scope))throw Error("V6_SHARED_PRESERVATION_SCOPE");
  const r=v6SharedPreservationPlan(m).representations.find(r=>r.key===j.representation);
  if(evidence||bundle?(scope==="OWNER_ONLY"||m.mime!=="application/vnd.google-apps.document"||evidence&&!v6SharedEvidenceItem(j.representation,j.item)):!r||scope==="OWNER_ONLY"&&r.method==="DOWNLOAD")throw Error("V6_SHARED_PRESERVATION_REPRESENTATION");
  const source=S.canonical([m.id,m.version]),key=S.canonical([m.id,m.version,j.representation,j.item||""]),identity=S.canonical(m);
  if(seen.has(key)||identities.has(source)&&identities.get(source)!==identity)throw Error("V6_SHARED_PRESERVATION_DUPLICATE_OR_CONFLICT");
  if(evidence||bundle){const mode=bundle?"BUNDLE":"EXACT";if(bundleModes.has(source)&&bundleModes.get(source)!==mode)throw Error("V6_SHARED_EVIDENCE_BUNDLE_CONFLICT");bundleModes.set(source,mode);}
  seen.add(key);identities.set(source,identity);return {...j,sourceParents:j.sourceParents.slice()};
 });
}
function v6SharedPreservationSelect(S,jobs,table,old,digest){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const map=new Map();for(const j of jobs){const k=digest(S.canonical(v6SharedEvidenceKind(j.representation)?[j.sourceId,j.sourceVersion,j.representation,j.item||""]:[j.sourceId,j.sourceVersion,j.representation]));if(!hex(k)||map.has(k))throw Error("V6_SHARED_PRESERVATION_CURSOR");map.set(k,j);}
 if(!map.size)return null;
 const keys=[...map.keys()].sort(),last=old&&old.digest===table.digest&&old.revision===table.revision&&hex(old.lastKey)?old.lastKey:null,next=keys.find(x=>last===null||x>last),k=next||keys[0],prev=last!==null&&Number.isSafeInteger(old.cycle)&&old.cycle>=0?old.cycle:0,cycle=last===null?0:next?prev:prev>=Number.MAX_SAFE_INTEGER-1?0:prev+1;
 return {job:map.get(k),cursor:{digest:table.digest,revision:table.revision,lastKey:k,cycle}};
}
function v6SharedPreservationObservation(S,j,snapshot,meta,ownerOnly=false){
 const exact=v6SharedPreservationApprovalIdentity(j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 const m=meta&&{...meta,parents:meta.parents||[]};
 if(!m||m.trashed!==false||m.canDownload!==true||!v6SharedPreservationScope(exact,j.sourceScope))return null;
 if(j.sourceScope==="OWNER_ONLY"){if(m.ownedByMe!==true||m.shared!==false||m.driveId||ownerOnly!==true)return null;}else if(!(m.driveId||m.ownedByMe===false||m.shared===true))return null;
 if(!same(exact,v6SharedPreservationIdentity(snapshot.row))||!same(exact,v6SharedPreservationIdentity(m)))return null;
 // Actual provider capabilities, not a permission inferred from the census.
 const size=m.size===undefined||m.size===null?null:String(m.size);
 if(size!==null&&(!/^[0-9]{1,40}$/.test(size)||typeof m.size==="number"&&!Number.isSafeInteger(m.size)))return null;
 return {identity:exact,size,modifiedTime:m.modifiedTime||null,ownedByMe:typeof m.ownedByMe==="boolean"?m.ownedByMe:null,shared:typeof m.shared==="boolean"?m.shared:null,canDownload:true};
}
function v6SharedPreservationStep(S,io,b,j){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b),out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",publicAuthorized:false,canonSelected:false,nativeOriginalVerified:false,nativeBundleComplete:false,...extra});
 if(!b||b.approved!==true||b.scope!=="PRIVATE_ISOLATED"||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||!j||j.privateApproved!==true||j.publicPlacementRequested!==false)throw Error("V6_SHARED_PRESERVATION_BINDING");
 const identity=v6SharedPreservationApprovalIdentity(j);
 if(j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId)||!v6SharedPreservationScope(identity,j.sourceScope))throw Error("V6_SHARED_PRESERVATION_SCOPE");
 if([b.rootId,b.folderId,b.journalFolderId].includes(j.sourceId))throw Error("V6_SHARED_PRESERVATION_SOURCE_COLLISION");
 const p=v6SharedPreservationPlan(identity),r=p.representations.find(x=>x.key===j.representation);
 if(!r||j.sourceScope==="OWNER_ONLY"&&r.method==="DOWNLOAD")return out("SHARED_FORMAT_REVIEW");
 if(r.method==="COPY")return out("SHARED_NATIVE_COPY_REQUIRES_NATIVE_STEP");
 const key=io.digestText(S.canonical(["V6_SHARED_PRIVATE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,r.key])),path="PRIVATE_SHARED/"+j.sourceId+"/"+j.sourceVersion+"/"+r.key+"."+r.ext,name="V6_SHARED_RAW_"+key+"."+r.ext,max=r.method==="EXPORT"?Math.min(b.maxBytes,8*1024*1024):b.maxBytes;
 if(!hex(key))throw Error("V6_SHARED_PRESERVATION_KEY");
 const expected={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:identity,representation:r.key,mime:r.mime,path,name,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
 const accessFailure=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!io.current()||!io.checkBinding(b)||!io.authorize(j))return null;
  const snap=io.snapshot(j);
  let meta;try{meta=io.meta(j.sourceId);}catch(e){if(accessFailure(e))return null;throw e;}
  if(io.managed(meta)||!io.current())return null;
  return v6SharedPreservationObservation(S,j,snap,meta,j.sourceScope==="OWNER_ONLY"?io.ownerOnly(j.sourceId):false);
 }
 function assertBinding(){if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_PRESERVATION_CONTROL_CHANGED");}
 function validRecord(x){
  return x&&["WRITE_INTENT","PRIVATE_VERIFIED"].includes(x.status)&&Object.keys(expected).every(k=>same(x[k],expected[k]))&&v6SharedFileId(x.objectId)&&![b.rootId,b.folderId,b.journalFolderId,j.sourceId].includes(x.objectId)&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=max&&typeof x.sourceScope==="string"&&v6SharedPreservationScope(identity,x.sourceScope)&&(x.sourceScope==="OWNER_ONLY")===(j.sourceScope==="OWNER_ONLY")&&
   (x.status==="WRITE_INTENT"||typeof x.destinationVersion==="string"&&/^[0-9]{1,40}$/.test(x.destinationVersion));
 }
 function verifiedTarget(x){
  assertBinding();const object=io.readPrivate(x.objectId,b);
  if(object===null)return null;
  const m=object?.meta;
  if(!m||m.id!==x.objectId||m.name!==x.name||m.mime!==x.mime||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!same(m.parents,[b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==key||!io.ownerOnly(m.id)||!object.bytes||object.bytes.length!==x.bytes||io.digestBytes(object.bytes)!==x.sha256||x.status==="PRIVATE_VERIFIED"&&x.destinationVersion!==m.version)throw Error("V6_SHARED_PRESERVATION_READBACK_MISMATCH");
  return {meta:m,bytes:object.bytes};
 }
 function finish(record,object,initial,recovered){
  assertBinding();
  const next={...record,status:"PRIVATE_VERIFIED",destinationVersion:object.meta.version};
  io.putJournal(key,next);
  if(!same(io.getJournal(key),next))throw Error("V6_SHARED_PRESERVATION_RECEIPT_READBACK");
  const final=observe(),currentSourceVerified=!!final&&same(initial,final);
  return out(!currentSourceVerified?"SHARED_PRIVATE_HISTORICAL_VERIFIED_REVIEW":r.method==="DOWNLOAD"?"SHARED_RAW_PRIVATE_VERIFIED":"SHARED_EXPORT_PRIVATE_VERIFIED",{key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceScope:record.sourceScope,representation:r.key,mime:r.mime,objectId:next.objectId,destinationVersion:next.destinationVersion,sha256:next.sha256,bytes:next.bytes,privateLocationVerified:true,privateReadbackVerified:true,currentSourceVerified,recovered,nativeOriginalRequired:p.nativeOriginalRequired,sourceRetained:true,exportOnly:r.method==="EXPORT"});
 }
 return io.lock(()=>{
  const initial=observe();if(!initial)return out("SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW");
  let prior=io.getJournal(key);
  if(prior){
   if(!validRecord(prior))throw Error("V6_SHARED_PRESERVATION_INTENT_MISMATCH");
   const object=verifiedTarget(prior);
   if(object)return finish(prior,object,initial,true);
   if(prior.status==="PRIVATE_VERIFIED")throw Error("V6_SHARED_PRESERVATION_VERIFIED_OBJECT_MISSING");
  }
  if(r.method==="DOWNLOAD"&&(initial.size===null||!Number.isSafeInteger(Number(initial.size))||Number(initial.size)>max))return out("SHARED_RAW_SIZE_REVIEW");
  io.reserve("SOURCE_READ");
  let bytes;try{bytes=io.readSource(initial.identity,r,max);}catch(e){if(accessFailure(e))return out("SHARED_SOURCE_ACCESS_REVIEW");throw e;}
  if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<0||bytes.length>max||r.method==="EXPORT"&&r.mime!=="text/plain"&&bytes.length===0)return out("SHARED_REPRESENTATION_SIZE_REVIEW");
  if(r.method==="DOWNLOAD"&&bytes.length!==Number(initial.size))return out("SHARED_RAW_SIZE_MISMATCH_REVIEW");
  const after=observe();if(!after||!same(initial,after))return out("SHARED_SOURCE_CHANGED_DURING_READ");
  const sha256=io.digestBytes(bytes);if(!hex(sha256))throw Error("V6_SHARED_PRESERVATION_HASH");
  if(prior&&(prior.sha256!==sha256||prior.bytes!==bytes.length))return out("SHARED_INTENT_BYTES_CHANGED_REVIEW");
  if(!prior){
   const objectId=io.allocateId(b);
   if(!v6SharedFileId(objectId)||[b.rootId,b.folderId,b.journalFolderId,j.sourceId].includes(objectId))throw Error("V6_SHARED_PRESERVATION_RESERVED_ID");
   prior={...expected,status:"WRITE_INTENT",sourceScope:j.sourceScope,objectId,sha256,bytes:bytes.length};
   io.putJournal(key,prior);
   if(!same(io.getJournal(key),prior))throw Error("V6_SHARED_PRESERVATION_INTENT_READBACK");
  }
  const fresh=observe();if(!fresh||!same(initial,fresh))return out("SHARED_WRITE_RECHECK_REQUIRED");
  assertBinding();io.reserve("WRITE_AND_READBACK");
  // A lost response leaves the same preallocated blob ID in WRITE_INTENT.
  io.createPrivate(prior,bytes,b);
  const object=verifiedTarget(prior);
  if(!object)return out("SHARED_PRIVATE_READBACK_PENDING");
  return finish(prior,object,initial,false);
 });
}
function v6SharedPreservationSnapshot(S,io,j){
 const scope=j.sourceScope==="OWNER_ONLY"?"v6_shared_visible":j.sourceScope,store=S.build(io,scope),h=store.loadKeys([j.sourceId]);
 if(!h)return null;
 const state=h.state,drive=scope.startsWith("v6_shared_drive_")?scope.slice(16):null;
 let roster=null,rosterPtr=null;
 if(drive){const r=S.build(io,"v6_shared_roster").loadKeys([drive]);if(!r)return null;roster=r.state;rosterPtr=r.ptr;}
 const evidence=v6VisibleScopeEvidence(state,scope,roster),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!same(io.head(scope),h.ptr)||drive&&!same(io.head("v6_shared_roster"),rosterPtr))throw Error("V6_SHARED_PRESERVATION_SNAPSHOT_CHANGED");
 return {scope:j.sourceScope,complete:evidence.complete,epoch:state.epoch,row:state.rows[j.sourceId]||null};
}
function v6SharedPreservationRequest(m,r,max){
 const planned=v6SharedPreservationPlan(m).representations.find(x=>x.key===r.key&&x.mime===r.mime&&x.method===r.method&&x.ext===r.ext);
 if(!v6SharedFileId(m.id)||!planned||planned.method==="COPY"||!Number.isSafeInteger(max)||max<1||max>20*1024*1024)throw Error("V6_SHARED_PRESERVATION_DOWNLOAD_MAPPING");
 const root="https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(m.id);
 if(planned.method==="EXPORT"){if(max>8*1024*1024)throw Error("V6_SHARED_PRESERVATION_EXPORT_LIMIT");return root+"/export?mimeType="+encodeURIComponent(planned.mime);}
 return root+"?alt=media&supportsAllDrives=true";
}
function novelV6SharedPreservationLane_(cfg,budget){
 const S=NovelV5Store,{c,b:inv,current:visibleCurrent,props}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),fixed=JSON.parse(raw||"null"),cursorKey="NOVEL_V6_SHARED_PRESERVATION_CURSOR";
 const same=(x,y)=>S.canonical(x)===S.canonical(y),current=()=>visibleCurrent()&&cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
 if(!current()||!fixed||fixed.writerId!==b.writerId||fixed.ownerApproved!==true||!v6SharedFileId(fixed.fileId)||!v6SharedFileId(fixed.folderId)||![b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].every(v6SharedFileId)||[b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].includes(fixed.fileId)||[b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].includes(fixed.folderId))throw Error("V6_SHARED_PRESERVATION_CONFIG");
 const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
 const storage=novelV5PrivateIO_(b.journalFolderId,b.writerId),journal=buildV6TransferJournal(S,storage,{...b,allowInitialize:true},"v6_shared_preservation");
 let held=false;
 return journal.lock(()=>{
  held=true;try{
   if(!current())throw Error("V6_SHARED_PRESERVATION_CONFIG_CHANGED");
   const table=novelV6FixedControl_(k,budget,()=>held),jobs=v6SharedPreservationJobs(S,table),old=JSON.parse(props.getProperty(cursorKey)||"null"),base=novelV6GasPrivateIO_({read:()=>null},journal,budget),selection=v6SharedPreservationSelect(S,jobs,table,old,base.digestText);
   if(!selection)return {status:"SHARED_PRESERVATION_NO_APPROVED_JOBS",overall:"PARTIAL"};
   if(!base.checkBinding(b))throw Error("V6_SHARED_PRESERVATION_TARGET_BINDING");
   const q=novelV5Call_("drive",()=>Drive.Files.get(inv.folderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
   if(!q||q.id!==inv.folderId||q.mimeType!=="application/vnd.google-apps.folder"||q.ownedByMe!==true||q.shared!==false||q.trashed!==false||q.driveId||!ownerOnly(inv.folderId))throw Error("V6_SHARED_PRESERVATION_INVENTORY_BINDING");
   const ai=novelV5PrivateIO_(inv.folderId,b.writerId),inventory={...ai,head:s=>ai.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_SHARED_PRESERVATION_READ_ONLY");},setHead:()=>{throw Error("V6_SHARED_PRESERVATION_READ_ONLY");}};
   const artifacts=nsV6InventoryArtifactView_(inv,true).artifactView,exclusions=new Set([...v6RuntimeExcludedIds(cfg.bindings,inv,props),fixed.fileId,fixed.folderId,b.rootId]);
   const job=selection.job;
   const managed=m=>!m||exclusions.has(m.id)||(m.parents||[]).some(id=>exclusions.has(id))||!!createRuleCore().managedArtifact({...m,originMeta:{tags:m.appProperties||{}}},artifacts);
   const authorize=j=>{if(!current()||!v6SharedOwnerNativeOptIn(cfg,inv,j))return false;const next=novelV6FixedControl_(k,budget,()=>held);return !!next&&next.digest===table.digest&&next.revision===table.revision&&v6SharedPreservationJobs(S,next).some(x=>same(x,j));};
   const io={...base,lock:f=>f(),current,authorize,managed,snapshot:j=>v6SharedPreservationSnapshot(S,inventory,j),ownerOnly,
    readPrivate:(id,b)=>{const m=base.meta(id,true);if(!m)return null;if(m.id!==id||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!ownerOnly(id))throw Error("V6_SHARED_PRESERVATION_PRIVATE_READ_GUARD");return base.readPrivate(id,b);},
    readSource:(m,r,max)=>{const url=v6SharedPreservationRequest(m,r,max),res=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false})),code=res.getResponseCode();budget.http(code,res.getAllHeaders());if(code!==200){const e=Error("V6_SHARED_SOURCE_HTTP_"+code);e.httpStatus=code;throw e;}return res.getContent();}
   };
   if(!current())throw Error("V6_SHARED_PRESERVATION_CONFIG_CHANGED");
   // Fair rotation even if a single job remains in an uncertain write state.
   const cursor=JSON.stringify(selection.cursor);props.setProperty(cursorKey,cursor);if(props.getProperty(cursorKey)!==cursor)throw Error("V6_SHARED_PRESERVATION_CURSOR_READBACK");
   let r;
   if(job.representation==="NATIVE_COPY"){
    const native=buildV6NativeCopyCandidateJournal(S,{...storage,lock:f=>f()},{...b,allowInitialize:true}),transport=novelV6NativeCopyCandidateTransport_(budget);
    r=v6NativeCopyCandidateStep(S,{...io,...transport,lock:native.lock,get:native.get,put:native.put,reserve:()=>budget.reserve({fetch:55,drive:3,blob:15},8000)},b,job);
   }else if(job.representation==="DOCS_EVIDENCE_BUNDLE"){
    if(!authorize(job))return {status:"SHARED_EVIDENCE_BUNDLE_APPROVAL_REVIEW",overall:"PARTIAL"};
    const pick=v6SharedEvidenceBundleSelect(S,io,b,job,selection.cursor.cycle),child=pick.job;
    r=v6SharedNativeEvidenceStep(S,{...io,...novelV6SharedEvidenceTransport_(budget),authorize:q=>same(q,child)&&authorize(job)},b,child);
   }else if(v6SharedEvidenceKind(job.representation))r=v6SharedNativeEvidenceStep(S,{...io,...novelV6SharedEvidenceTransport_(budget)},b,job);
   else r=v6SharedPreservationStep(S,io,b,job);
   // Return only bounded, non-identifying status to the ordinary runtime.
   return {status:r.status,overall:"PARTIAL",sharedPreservationProgress:{representation:r.representation||job.representation,privateReadbackVerified:r.privateReadbackVerified===true||r.privateStructureReadbackVerified===true&&r.nativeCopyLocationVerified===true,currentSourceVerified:r.currentSourceVerified===true,nativeOriginalVerified:false}};
  }finally{held=false;}
 });
}

function testV6SharedPreservation(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},same=(a,b)=>S.canonical(a)===S.canonical(b),clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true},doc="application/vnd.google-apps.document",sheet="application/vnd.google-apps.spreadsheet",slide="application/vnd.google-apps.presentation",draw="application/vnd.google-apps.drawing",xlsx="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx="application/vnd.openxmlformats-officedocument.presentationml.presentation",docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const job={sourceId:"sharedFile",sourceVersion:"7",sourceName:"chapter.txt",sourceMime:"text/plain",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"RAW",privateApproved:true,publicPlacementRequested:false},table={schema:1,revision:1,digest:"a".repeat(64),ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",jobs:[job]};
 const asJob=(mime,representation,extra={})=>({...job,sourceMime:mime,representation,...extra});
 const baseBytes=[0,255,13,10,228,184,173],error=code=>Object.assign(Error("provider denied"),{httpStatus:code});
 function fixture(j=job){
  const x={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,alloc:0,reads:0,writes:0,targetReads:0,lock:false,approved:true,current:true,bound:true,managed:false,owner:true,complete:true,sourceAccess:true,raw:baseBytes.slice(),hook:null,writeHook:null,failWrite:false};
  x.storage={digest,lock:fn=>{if(x.lock)throw Error("nested");x.lock=true;try{return fn();}finally{x.lock=false;}},head:k=>x.heads.get(k)||null,setHead:(k,v)=>x.heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++x.seq);x.objects.set(id,v);return id;},get:k=>x.objects.get(k)};
  x.meta={...v6SharedPreservationApprovalIdentity(j),ownedByMe:j.sourceScope==="OWNER_ONLY",shared:j.sourceScope!=="OWNER_ONLY",trashed:false,canDownload:true,size:String(x.raw.length),modifiedTime:"2026-01-01T00:00:00Z",appProperties:{}};
  if(j.sourceMime.startsWith("application/vnd.google-apps."))delete x.meta.size;
  x.row={...v6SharedPreservationApprovalIdentity(j),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  x.make=()=>{const journal=buildV6TransferJournal(S,x.storage,b,"v6_shared_preservation");x.journal=journal;
   x.io={lock:journal.lock,getJournal:journal.get,putJournal:journal.put,digestText:digest,digestBytes:bytes=>digest(JSON.stringify(Array.from(bytes))),current:()=>x.current,checkBinding:()=>x.bound,authorize:()=>x.approved,managed:()=>x.managed,snapshot:j=>({scope:j.sourceScope,complete:x.complete,epoch:"e",row:x.row}),meta:id=>{if(!x.sourceAccess)throw error(403);return clone(x.meta)},ownerOnly:()=>x.owner,reserve:()=>{},allocateId:()=> "reserved"+(++x.alloc),readSource:(m,r,max)=>{x.reads++;if(x.hook)x.hook();return x.raw.slice();},readPrivate:id=>{x.targetReads++;return x.dest.has(id)?clone(x.dest.get(id)):null;},createPrivate:(j,bytes)=>{x.writes++;if(x.dest.has(j.objectId))throw Error("duplicate write");x.dest.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:bytes.slice()});if(x.writeHook)x.writeHook();if(x.failWrite)throw Error("lost response");}};
   return x.io;
  };
  x.step=(q=j)=>v6SharedPreservationStep(S,x.make(),b,q);
  return x;
 }
 ok("Docs approved exports are distinct from native originals",v6SharedPreservationPlan({mime:doc,name:"chapter"}).representations.map(r=>r.key).join(",")==="NATIVE_TEXT,NATIVE_DOCX,NATIVE_PDF,NATIVE_COPY"&&v6SharedPreservationPlan({mime:doc,name:"chapter"}).nativeOriginalRequired);
 ok("Sheets XLSX and PDF, no first-sheet CSV substitute",v6SharedPreservationPlan({mime:sheet,name:"table"}).representations.some(r=>r.mime===xlsx)&&!v6SharedPreservationPlan({mime:sheet,name:"table"}).representations.some(r=>r.mime==="text/csv"));
 ok("Slides PPTX and drawing SVG supported",v6SharedPreservationPlan({mime:slide,name:"slides"}).representations.some(r=>r.mime===pptx)&&v6SharedPreservationPlan({mime:draw,name:"image"}).representations.some(r=>r.mime==="image/svg+xml"));
 ok("unsupported Google-native and shortcut are held",["application/vnd.google-apps.shortcut","application/vnd.google-apps.script","application/vnd.google-apps.folder","constructor"].every(m=>v6SharedPreservationPlan({mime:m,name:"x"}).status==="SHARED_FORMAT_REVIEW"));
 ok("binary original MIME and unknown extension are retained",v6SharedPreservationPlan({mime:"application/octet-stream",name:"raw"}).representations[0].ext==="bin"&&v6SharedPreservationPlan({mime:docx,name:"original.docx"}).representations[0].key==="RAW");
 ok("exact shared table requires private approval and no public path",v6SharedPreservationJobs(S,table).length===1&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,publicPlacementRequested:true}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,route:"小說/X"}]})));
 ok("cross-corpus duplicate representation rejected",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[job,job]})));
 ok("unreviewed version and nonmember scope cannot be substituted",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceVersion:null}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceScope:"v6_shared_drive_A"}]})));
 const d=asJob(doc,"NATIVE_DOCX",{sourceName:"doc"}),d2={...d,representation:"NATIVE_TEXT"};
 const nc=asJob(doc,"NATIVE_COPY",{sourceName:"doc"}),copyFixture=fixture(nc);
 ok("native copy has exact approval but cannot enter byte transfer",v6SharedPreservationJobs(S,{...table,jobs:[nc]}).length===1&&copyFixture.step().status==="SHARED_NATIVE_COPY_REQUIRES_NATIVE_STEP"&&copyFixture.writes===0&&copyFixture.reads===0&&copyFixture.alloc===0);
 ok("native copy cannot become a media or export URL",fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},v6SharedPreservationPlan({mime:doc,name:"x"}).representations.find(r=>r.key==="NATIVE_COPY"),1024)));
 ok("same version representations have one identity",v6SharedPreservationJobs(S,{...table,jobs:[d,d2]}).length===2&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[d,{...d2,sourceName:"renamed"}]})));
 const jobs=[job,{...job,sourceId:"second"}],selection=v6SharedPreservationSelect(S,jobs,table,null,digest),next=v6SharedPreservationSelect(S,jobs,table,selection.cursor,digest);
 ok("fair cursor rotates exact jobs and resets on control revision",selection.job.sourceId!==next.job.sourceId&&v6SharedPreservationSelect(S,jobs,table,next.cursor,digest).job.sourceId===selection.job.sourceId&&v6SharedPreservationSelect(S,jobs,{...table,revision:2},next.cursor,digest).job.sourceId===selection.job.sourceId);
 let f=fixture(),r=f.step();
 ok("parentless direct shared raw bytes preserved exactly",r.status==="SHARED_RAW_PRIVATE_VERIFIED"&&r.bytes===baseBytes.length&&r.privateReadbackVerified&&r.currentSourceVerified&&f.writes===1&&f.alloc===1&&same(f.dest.get(r.objectId).bytes,baseBytes));
 ok("private-only receipt cannot become public or native completeness",r.authority==="SHARED_PRIVATE_PRESERVATION_ONLY"&&!r.publicAuthorized&&!r.canonSelected&&!r.nativeBundleComplete&&!r.nativeOriginalVerified);
 ok("rerun recovers same immutable object without re-download",f.step().recovered&&f.writes===1&&f.reads===1&&f.alloc===1);
 ok("shared namespace cannot enter ordinary transfer stage lookup",!f.heads.has("v6_transfer_journal")&&f.heads.has("v6_shared_preservation"));
 f=fixture();f.approved=false;ok("no content read without exact approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0&&f.writes===0);
 f=fixture();f.meta.canDownload=false;ok("canDownload false denies content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.sourceAccess=false;ok("provider access loss is explicit review",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.complete=false;ok("partial census cannot authorize content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.row.status="UNAVAILABLE_KEEP_HISTORY";ok("historical row cannot authorize content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.parents=["different"];ok("parent change refuses stale approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.version="8";ok("version change refuses stale approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.managed=true;ok("managed artifacts cannot become sources",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.ownedByMe=true;f.meta.shared=false;ok("owner-only source cannot misuse shared lane",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.size="999999";ok("raw byte budget checked before download",f.step().status==="SHARED_RAW_SIZE_REVIEW"&&f.reads===0);
 f=fixture();f.meta.size="3";ok("raw read length mismatch prevents intent",f.step().status==="SHARED_RAW_SIZE_MISMATCH_REVIEW"&&f.alloc===0&&f.writes===0);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source version mutation during download prevents write",f.step().status==="SHARED_SOURCE_CHANGED_DURING_READ"&&f.writes===0);
 f=fixture();f.hook=()=>{f.approved=false;};ok("late approval revocation after download prevents write",f.step().status==="SHARED_SOURCE_CHANGED_DURING_READ"&&f.writes===0);
 f=fixture();f.failWrite=true;ok("lost write response leaves durable reservation",fails(f.step)&&f.alloc===1&&f.writes===1&&f.dest.size===1);f.failWrite=false;r=f.step();ok("lost response recovers exact reserved blob without duplicate",r.recovered&&f.alloc===1&&f.writes===1&&f.reads===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).bytes[0]=99;ok("destination corruption fails closed",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.parents=["else"];ok("moved private stage cannot verify",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.owner=false;ok("permission change on target cannot verify",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.dest.delete(r.objectId);ok("missing verified object never silently recreated",fails(f.step)&&f.alloc===1&&f.writes===1);
 f=fixture();f.writeHook=()=>{f.meta.version="8";};r=f.step();ok("source change after create leaves historical verified private copy",r.status==="SHARED_PRIVATE_HISTORICAL_VERIFIED_REVIEW"&&r.privateReadbackVerified&&!r.currentSourceVerified&&f.writes===1);
 f=fixture();f.hook=()=>{throw error(403);};ok("download denial is distinct from successful preservation",f.step().status==="SHARED_SOURCE_ACCESS_REVIEW"&&f.writes===0);
 f=fixture();f.hook=()=>{throw Object.assign(error(403),{v5Deferred:true});};ok("quota deferral remains deferred, not access review",fails(f.step)&&f.writes===0);
 f=fixture(d);r=f.step();ok("native DOCX is verified exported representation only",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===docx&&r.exportOnly&&r.nativeOriginalRequired&&!r.nativeOriginalVerified&&!r.nativeBundleComplete);
 f=fixture(asJob(sheet,"NATIVE_XLSX",{sourceName:"sheet"}));r=f.step();ok("native XLSX representation gets exact private readback",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===xlsx);
 f=fixture(asJob(slide,"NATIVE_PPTX",{sourceName:"slides"}));r=f.step();ok("native PPTX representation gets exact private readback",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===pptx);
 f=fixture(d);f.raw=[];ok("empty binary export not counted as preserved",f.step().status==="SHARED_REPRESENTATION_SIZE_REVIEW"&&f.writes===0);
 f=fixture({...job,sourceDriveId:"A",sourceParents:["A"],sourceScope:"v6_shared_drive_A"});delete f.meta.ownedByMe;delete f.meta.shared;ok("member-drive source with omitted owner flags allowed only on exact drive",f.step().status==="SHARED_RAW_PRIVATE_VERIFIED");
 const rq=v6SharedPreservationPlan({mime:doc,name:"x"}).representations[1],rawRep=v6SharedPreservationPlan({mime:"text/plain",name:"x.txt"}).representations[0];
 const ownJob=asJob(sheet,"NATIVE_XLSX",{sourceName:"sheet",sourceScope:"OWNER_ONLY",sourceParents:["parent"]});
 f=fixture(ownJob);ok("explicit owner native sheet export independently authorized",v6SharedPreservationJobs(S,{...table,jobs:[ownJob]}).length===1&&f.step().status==="SHARED_EXPORT_PRIVATE_VERIFIED");
 f=fixture(ownJob);f.owner=false;ok("owner native export requires actual owner-only permissions",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&!f.reads&&!f.writes);
 ok("owner native extra runtime and inventory opt-ins both required",v6SharedOwnerNativeOptIn({ownerNativePreservationApproved:true},{ownerNativePreservationApproved:true},ownJob)&&!v6SharedOwnerNativeOptIn({ownerNativePreservationApproved:true},{},ownJob)&&!v6SharedOwnerNativeOptIn({},{ownerNativePreservationApproved:true},ownJob)&&v6SharedOwnerNativeOptIn({}, {},job));
 ok("owner-only extension excludes ordinary raw and Docs",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...d,sourceScope:"OWNER_ONLY",sourceParents:["parent"]}]})));
 ok("provider endpoint fixed by exact format mapping",v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},rq,1024)==="https://www.googleapis.com/drive/v3/files/source/export?mimeType="+encodeURIComponent(docx)&&v6SharedPreservationRequest({id:"source",mime:"text/plain",name:"x.txt"},rawRep,1024).endsWith("?alt=media&supportsAllDrives=true"));
 ok("export MIME injection and oversized bound rejected",fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},{...rq,mime:"text/html"},1024))&&fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},rq,9*1024*1024)));
 f=fixture();const original=buildV6TransferJournal(S,f.storage,b),oldKey="b".repeat(64);original.lock(()=>original.put(oldKey,{key:oldKey,status:"WRITE_INTENT",objectId:"ordinary",sha256:"c".repeat(64)}));r=f.step();
 const cfg={writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},env={privateFolder:()=>true,io:()=>f.storage},view=readV6ArtifactBindings(S,cfg,env,true);
 ok("sealed shared receipts isolated from owner-only stage receipts",view.verified.sharedPreservation.verifiedBinding&&view.artifactView.sharedReceipts[r.objectId].authority==="SHARED_PRIVATE_PRESERVATION_ONLY"&&view.artifactView.receipts.ordinary.objectId==="ordinary"&&!view.artifactView.receipts[r.objectId]);
 const moved={id:r.objectId,name:"renamed.txt",mime:"text/plain",version:"9",parents:["other"],originMeta:{tags:{},ownedByMe:true,shared:false,trashed:false}};
 ok("stripped and moved shared replica remains managed review",createRuleCore().managedArtifact(moved,view.artifactView)?.status==="MANAGED_ARTIFACT_REVIEW");
 const core=createRuleInventory(NovelV5Drive,NovelRuleUpgrade),own={id:"checkpoint",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.journalFolderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"v6_shared_preservation"}},bound={folderId:"inventory",writerId:b.writerId,rootId:b.rootId,ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,verifiedArtifactBindings:view.verified};
 ok("checkpoint exclusion requires exact private binding",core.checkpoint(own,bound)&&!core.checkpoint({...own,shared:true},bound)&&!core.checkpoint({...own,parents:["outside"]},bound)&&!core.checkpoint(own,{...bound,verifiedArtifactBindings:{}}));
 f.heads.delete("v6_shared_preservation_binding");ok("lost shared seal fails artifact lookup and snapshot recheck",fails(()=>readV6ArtifactBindings(S,cfg,env,true))&&fails(view.recheck));
 f=fixture();const scope="v6_shared_visible";S.build(f.storage,scope).transaction(null,()=>({schema:1,scope,revision:0,epoch:"e",phase:"LIVE",complete:true,rows:{[job.sourceId]:f.row},receipts:{}}));
 ok("actual inclusive ledger shard exact source observation",v6SharedPreservationSnapshot(S,f.storage,job).complete&&v6SharedPreservationSnapshot(S,f.storage,job).row.id===job.sourceId);
 const mj={...job,sourceScope:"v6_shared_drive_A",sourceDriveId:"A",sourceParents:["A"]},ms=mj.sourceScope,rs="v6_shared_roster";
 S.build(f.storage,ms).transaction(null,()=>({schema:1,scope:ms,revision:0,epoch:"e",phase:"LIVE",complete:true,membership:1,rows:{[mj.sourceId]:{...v6SharedPreservationApprovalIdentity(mj),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}},receipts:{}}));
 S.build(f.storage,rs).transaction(null,()=>({schema:1,scope:rs,revision:0,phase:"DISPATCH",rows:{A:{id:"A",visible:true,generation:1,status:"LIVE"}},receipts:{}}));
 ok("actual member snapshot bound to current membership generation",v6SharedPreservationSnapshot(S,f.storage,mj).complete);
 S.build(f.storage,rs).transaction(0,s=>({...s,revision:1,rows:{A:{...s.rows.A,generation:2}}}));
 ok("stale membership generation cannot authorize shared backup",!v6SharedPreservationSnapshot(S,f.storage,mj).complete);
 return out;
}
function testV6SharedPreservationRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let state=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,lanes:["SHARED_PRESERVATION","SHARED_VISIBILITY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>state,write:v=>state=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"SHARED_EXPORT_PRIVATE_VERIFIED",sharedPreservationProgress:{representation:"NATIVE_XLSX",privateReadbackVerified:true,currentSourceVerified:true,nativeOriginalVerified:true,secret:"PRIVATE"}};}};
 ok("shared preservation lane needs explicit additional opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedPreservationApproved=true;cfg.sharedVisibilityApproved=false;
 ok("shared preservation cannot bypass inclusive metadata approval",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedVisibilityApproved=true;const x=make(env).tick(cfg);
 ok("runtime health redacts identities and never claims native original",x.lane==="SHARED_PRESERVATION"&&x.health.sharedPreservationProgress.representation==="NATIVE_XLSX"&&!x.health.sharedPreservationProgress.nativeOriginalVerified&&!JSON.stringify(state).includes('"secret"'));
 ok("shared preservation lane does not starve metadata or ordinary inventory",make(env).tick(cfg).lane==="SHARED_VISIBILITY"&&make(env).tick(cfg).lane==="INVENTORY"&&make(env).tick(cfg).lane==="SHARED_PRESERVATION");
 ok("health sanitizer rejects arbitrary representation or unverified source proof",v6SafeSharedPreservationProgress({representation:"SECRET",privateReadbackVerified:true,currentSourceVerified:true})===null&&v6SafeSharedPreservationProgress({representation:"RAW",privateReadbackVerified:false,currentSourceVerified:true}).currentSourceVerified===false);
 return out;
}

/* Historical receipts and optional Office/image package diagnostics. Both read
 * only the exact owner-only private archive, never the original shared source. */
function v6SharedPreservationReceiptPage(S,io,b,request){
 const scope="v6_shared_preservation",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!hex(request.after))throw Error("V6_SHARED_RECEIPT_PAGE");
 const ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digest(S.canonical({writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return {status:"SHARED_RECEIPTS_NOT_INITIALIZED",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",overall:"PARTIAL",freshWholeScope:false,page:[],nextAfter:null};
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_RECEIPT_SEAL");
 const pin=io.digest(S.canonical([scope,expected,ptr]));
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_SHARED_RECEIPT_PIN_CHANGED");
 const h=S.build(io,scope).loadShard(request.bucket);
 if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_SHARED_RECEIPT_POINTER_CHANGED");
 const ids=Object.keys(h.state.rows).sort(),remaining=ids.filter(k=>request.after===null||k>request.after),selected=remaining.slice(0,request.limit),page=[];
 for(const k of selected){
  const r=h.state.rows[k],m=v6SharedPreservationIdentity(r?.sourceIdentity);
  const rep=v6SharedPreservationPlan(m).representations.find(x=>x.key===r.representation);
  if(v6SharedEvidenceKind(r.representation)){
   if(r.key!==k||!v6SharedEvidenceRecordValid(S,b,r)||v6SharedEvidenceKey(S,io.digest,b,{sourceId:r.sourceId,sourceVersion:r.sourceVersion,representation:r.representation,item:r.item})!==k)throw Error("V6_SHARED_EVIDENCE_RECEIPT_ROW");
   page.push({...r,privateReadbackPreviouslyVerified:r.status==="PRIVATE_VERIFIED",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false});continue;
  }
  if(!hex(k)||r.key!==k||r.sourceId!==m.id||r.sourceVersion!==m.version||r.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(r.status)||!rep||rep.method==="COPY"||rep.mime!==r.mime||r.name!=="V6_SHARED_RAW_"+k+"."+rep.ext||r.path!=="PRIVATE_SHARED/"+m.id+"/"+m.version+"/"+rep.key+"."+rep.ext||!hex(r.sha256)||!v6SharedFileId(r.objectId)||r.objectId===r.sourceId||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024||r.status==="PRIVATE_VERIFIED"&&(typeof r.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(r.destinationVersion)))throw Error("V6_SHARED_RECEIPT_ROW");
  page.push({...r,privateReadbackPreviouslyVerified:r.status==="PRIVATE_VERIFIED",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false});
 }
 if(!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_RECEIPT_POINTER_CHANGED");
 return {status:"SHARED_RECEIPT_PAGE_OBSERVED",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",overall:"PARTIAL",pin,bucket:request.bucket,revision:h.state.revision,totalInBucket:ids.length,page,nextAfter:remaining.length>page.length?page[page.length-1].key:null,freshWholeScope:false};
}
function v6SharedPreservationPackageAudit(S,io,b,receipt,auditEnv){
 const out=(status,extra={})=>({status,authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",overall:"PARTIAL",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false,renderVerified:false,...extra});
 if(!receipt||receipt.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||receipt.status!=="PRIVATE_VERIFIED"||receipt.privateReadbackPreviouslyVerified!==true||!v6BinaryAuditEligible(receipt.mime))return out("SHARED_PACKAGE_NOT_APPLICABLE");
 if(!io.current()||!io.checkBinding(b)||!io.ownerOnly(receipt.objectId))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 const r=io.readPrivate(receipt.objectId,b),m=r?.meta;
 if(!m||m.id!==receipt.objectId||m.version!==receipt.destinationVersion||m.name!==receipt.name||m.mime!==receipt.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||S.canonical(m.parents)!==S.canonical([b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==receipt.key||!io.ownerOnly(m.id)||!r.bytes||r.bytes.length!==receipt.bytes||auditEnv.digestBytes(r.bytes)!==receipt.sha256)return out("SHARED_PACKAGE_PRIVATE_READBACK_REVIEW");
 if(!io.current()||!io.checkBinding(b))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 const report=auditV6BinaryPackage(r.bytes,receipt.mime,auditEnv);
 if(!io.current()||!io.checkBinding(b)||!io.ownerOnly(m.id))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 return out(report.status,{privateReadbackVerified:true,report});
}
function novelV6SharedPreservationReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedPreservationApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_||!request)throw Error("V6_SHARED_RECEIPT_APPROVAL");
 if(request.auditKey!==undefined&&(typeof request.auditKey!=="string"||!/^[a-f0-9]{64}$/.test(request.auditKey)||typeof request.pin!=="string"||!/^[a-f0-9]{64}$/.test(request.pin)))throw Error("V6_SHARED_PACKAGE_PIN");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_PRESERVATION",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:180,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,{c,b:inv,current:visibleCurrent}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,current=()=>visibleCurrent()&&cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal,storage=novelV5PrivateIO_(b.journalFolderId,b.writerId);
  if(!current())throw Error("V6_SHARED_RECEIPT_APPROVAL");
  return storage.lock(()=>{
   if(!current())throw Error("V6_SHARED_RECEIPT_CONTROL_CHANGED");
   const journal={lock:()=>{throw Error("V6_SHARED_RECEIPT_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_RECEIPT_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},journal,budget);
   if(!io.checkBinding(b))throw Error("V6_SHARED_RECEIPT_TARGET_BINDING");
   if(request.bundleCoverage===true||request.nativeReadingPreview===true){
    if(request.nativeCopy!==undefined||request.auditKey!==undefined||!v6SharedFileId(request.sourceId)||typeof request.sourceVersion!=="string"||!/^[0-9]{1,40}$/.test(request.sourceVersion))throw Error("V6_SHARED_COVERAGE_REQUEST");
    const control="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(control),table=novelV6FixedControl_(control,budget,()=>true),matches=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE"&&j.sourceId===request.sourceId&&j.sourceVersion===request.sourceVersion);
    if(matches.length!==1)throw Error("V6_SHARED_COVERAGE_APPROVAL");
    const fixed=()=>{if(!current()||props.getProperty(control)!==raw)return false;const t=novelV6FixedControl_(control,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
    const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
    if(request.nativeReadingPreview===true){if(request.bundleCoverage!==undefined)throw Error("V6_NATIVE_READING_REQUEST");return v6SharedNativeReadingPreview(S,{...storage,...io,current:fixed,ownerOnly},b,table,matches[0]);}
    return v6SharedEvidenceCoveragePage(S,{...storage,...io,current:fixed,ownerOnly},b,table,matches[0],request);
   }
   const page=request.nativeCopy===true?v6NativeCopyCandidateReceiptPage(S,storage,b,request):v6SharedPreservationReceiptPage(S,storage,b,request);
   if(!current())throw Error("V6_SHARED_RECEIPT_CONTROL_CHANGED");
   if(request.auditKey===undefined)return page;
   const receipt=page.page.find(x=>x.key===request.auditKey);
   if(!receipt)throw Error("V6_SHARED_PACKAGE_NOT_IN_PAGE");
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   return v6SharedPreservationPackageAudit(S,{...io,current,ownerOnly},b,receipt,novelV6BinaryAuditEnvironment_(budget));
  });
 }finally{novelV5ActiveBudget_=null;}
}
function testV6SharedReceiptReview(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal",allowInitialize:true},heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,JSON.parse(JSON.stringify(v))),put:(s,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
 const mime="image/png",bytes=[137,80,78,71,13,10,26,10],hash=x=>digest(JSON.stringify(Array.from(x))),key="a".repeat(64),identity={id:"source",version:"7",name:"img.png",mime,parents:[],driveId:null},row={key,sourceId:"source",sourceVersion:"7",sourceIdentity:identity,sourceScope:"v6_shared_visible",representation:"RAW",mime,path:"PRIVATE_SHARED/source/7/RAW.png",name:"V6_SHARED_RAW_"+key+".png",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId:"reserved",sha256:hash(bytes),bytes:bytes.length,status:"WRITE_INTENT"};
 ok("absent historical journal explicitly reported",v6SharedPreservationReceiptPage(S,storage,b,{bucket:0,limit:10,after:null}).status==="SHARED_RECEIPTS_NOT_INITIALIZED");
 const j=buildV6TransferJournal(S,storage,b,"v6_shared_preservation");j.lock(()=>j.put(key,row));
 let page=null;for(let i=0;i<16;i++){const p=v6SharedPreservationReceiptPage(S,storage,b,{bucket:i,limit:1,after:null});if(p.page.length)page=p;}
 ok("intent metadata exposed privately but not counted as verified",page?.page[0].status==="WRITE_INTENT"&&!page.page[0].privateReadbackPreviouslyVerified&&!page.page[0].publicAuthorized);
 const prev=page.pin;j.lock(()=>j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}));
 ok("stale receipt snapshot pin rejected",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null,pin:prev})));
 page=v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null});
 ok("verified receipt distinguishes historical from live source proof",page.page[0].privateReadbackPreviouslyVerified&&!page.page[0].currentSourceVerified&&!page.page[0].nativeOriginalVerified&&!page.freshWholeScope);
 ok("continuation requires exact current pin",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:key})));
 const rec=page.page[0],meta={id:rec.objectId,version:"1",name:rec.name,mime:rec.mime,ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},env={digestBytes:hash,check:()=>{}},io={current:()=>true,checkBinding:()=>true,ownerOnly:()=>true,readPrivate:()=>({meta,bytes})};
 const audit=v6SharedPreservationPackageAudit(S,io,b,rec,env);
 ok("readback archive image signature diagnostic has no source or native proof",audit.privateReadbackVerified&&audit.report?.signatureVerified===true&&!audit.publicAuthorized&&!audit.currentSourceVerified&&!audit.renderVerified);
 ok("changed target bytes block diagnostic",v6SharedPreservationPackageAudit(S,{...io,readPrivate:()=>({meta,bytes:[0]})},b,rec,env).status==="SHARED_PACKAGE_PRIVATE_READBACK_REVIEW");
 ok("shared target permissions prevent diagnostic",v6SharedPreservationPackageAudit(S,{...io,ownerOnly:()=>false},b,rec,env).status==="SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 ok("unverified intent cannot trigger archive byte read",v6SharedPreservationPackageAudit(S,{...io,readPrivate:()=>{throw Error("unexpected read");}},b,{...rec,status:"WRITE_INTENT"},env).status==="SHARED_PACKAGE_NOT_APPLICABLE");
 heads.delete("v6_shared_preservation_binding");ok("lost seal blocks all receipt pages",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null})));
 return out;
}
