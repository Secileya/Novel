/* Exact-version, explicitly approved shared-source private preservation.
 * Reuses existing private storage, writer lock and preallocated blob IDs.
 * Never supplies a public claim, a canonical placement or a native-original proof. */
function v6SharedPreservationPlan(m){
 const doc="application/vnd.google-apps.document",sheet="application/vnd.google-apps.spreadsheet",slide="application/vnd.google-apps.presentation",draw="application/vnd.google-apps.drawing",office="application/vnd.openxmlformats-officedocument.",pdf="application/pdf";
 const hold=reason=>({status:"SHARED_FORMAT_REVIEW",reason,representations:[],nativeOriginalRequired:false,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"});
 if(!m||typeof m.mime!=="string"||typeof m.name!=="string")return hold("SOURCE_METADATA");
 const rep=(key,mime,ext)=>({key,mime,ext,method:"EXPORT"});
 const maps={
  [doc]:[rep("NATIVE_TEXT","text/plain","txt"),rep("NATIVE_DOCX",office+"wordprocessingml.document","docx"),rep("NATIVE_PDF",pdf,"pdf")],
  [sheet]:[rep("NATIVE_XLSX",office+"spreadsheetml.sheet","xlsx"),rep("NATIVE_PDF",pdf,"pdf")],
  [slide]:[rep("NATIVE_PPTX",office+"presentationml.presentation","pptx"),rep("NATIVE_PDF",pdf,"pdf")],
  [draw]:[rep("NATIVE_PDF",pdf,"pdf"),rep("NATIVE_SVG","image/svg+xml","svg")]
 };
 if(maps[m.mime])return {status:"PLANNED",representations:maps[m.mime],nativeOriginalRequired:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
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
function v6SharedPreservationJobs(S,t){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),keys=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!t||t.schema!==1||t.ownerApproved!==true||t.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!Number.isSafeInteger(t.revision)||t.revision<1||!hex(t.digest)||!Array.isArray(t.jobs)||t.jobs.length>512||Object.keys(t).some(k=>!["schema","ownerApproved","authority","revision","digest","jobs"].includes(k)))throw Error("V6_SHARED_PRESERVATION_CONTROL");
 const seen=new Set(),identities=new Map();
 return t.jobs.map(j=>{
  if(!j||Object.keys(j).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||j.privateApproved!==true||j.publicPlacementRequested!==false||j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId))throw Error("V6_SHARED_PRESERVATION_APPROVAL");
  const m=v6SharedPreservationApprovalIdentity(j),scope=j.sourceScope;
  if(scope!=="v6_shared_visible"&&(!m.driveId||scope!=="v6_shared_drive_"+m.driveId))throw Error("V6_SHARED_PRESERVATION_SCOPE");
  const r=v6SharedPreservationPlan(m).representations.find(r=>r.key===j.representation);
  if(!r)throw Error("V6_SHARED_PRESERVATION_REPRESENTATION");
  const source=S.canonical([m.id,m.version]),key=S.canonical([m.id,m.version,r.key]),identity=S.canonical(m);
  if(seen.has(key)||identities.has(source)&&identities.get(source)!==identity)throw Error("V6_SHARED_PRESERVATION_DUPLICATE_OR_CONFLICT");
  seen.add(key);identities.set(source,identity);return {...j,sourceParents:j.sourceParents.slice()};
 });
}
function v6SharedPreservationSelect(S,jobs,table,old,digest){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const map=new Map();for(const j of jobs){const k=digest(S.canonical([j.sourceId,j.sourceVersion,j.representation]));if(!hex(k)||map.has(k))throw Error("V6_SHARED_PRESERVATION_CURSOR");map.set(k,j);}
 if(!map.size)return null;
 const keys=[...map.keys()].sort(),last=old&&old.digest===table.digest&&old.revision===table.revision&&hex(old.lastKey)?old.lastKey:null,k=keys.find(x=>last===null||x>last)||keys[0];
 return {job:map.get(k),cursor:{digest:table.digest,revision:table.revision,lastKey:k}};
}
function v6SharedPreservationObservation(S,j,snapshot,meta){
 const exact=v6SharedPreservationApprovalIdentity(j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 const m=meta&&{...meta,parents:meta.parents||[]};
 if(!m||m.trashed!==false||m.canDownload!==true||!(m.driveId||m.ownedByMe===false||m.shared===true))return null;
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
 if([b.rootId,b.folderId,b.journalFolderId].includes(j.sourceId))throw Error("V6_SHARED_PRESERVATION_SOURCE_COLLISION");
 const p=v6SharedPreservationPlan(identity),r=p.representations.find(x=>x.key===j.representation);
 if(!r)return out("SHARED_FORMAT_REVIEW");
 const key=io.digestText(S.canonical(["V6_SHARED_PRIVATE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,r.key])),path="PRIVATE_SHARED/"+j.sourceId+"/"+j.sourceVersion+"/"+r.key+"."+r.ext,name="V6_SHARED_RAW_"+key+"."+r.ext,max=r.method==="EXPORT"?Math.min(b.maxBytes,8*1024*1024):b.maxBytes;
 if(!hex(key))throw Error("V6_SHARED_PRESERVATION_KEY");
 const expected={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:identity,representation:r.key,mime:r.mime,path,name,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
 const accessFailure=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!io.current()||!io.checkBinding(b)||!io.authorize(j))return null;
  const snap=io.snapshot(j);
  let meta;try{meta=io.meta(j.sourceId);}catch(e){if(accessFailure(e))return null;throw e;}
  if(io.managed(meta)||!io.current())return null;
  return v6SharedPreservationObservation(S,j,snap,meta);
 }
 function assertBinding(){if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_PRESERVATION_CONTROL_CHANGED");}
 function validRecord(x){
  return x&&["WRITE_INTENT","PRIVATE_VERIFIED"].includes(x.status)&&Object.keys(expected).every(k=>same(x[k],expected[k]))&&v6SharedFileId(x.objectId)&&![b.rootId,b.folderId,b.journalFolderId,j.sourceId].includes(x.objectId)&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=max&&typeof x.sourceScope==="string"&&(x.sourceScope==="v6_shared_visible"||x.sourceScope==="v6_shared_drive_"+identity.driveId)&&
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
  if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<0||bytes.length>max)return out("SHARED_REPRESENTATION_SIZE_REVIEW");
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
 const scope=j.sourceScope,store=S.build(io,scope),h=store.loadKeys([j.sourceId]);
 if(!h)return null;
 const state=h.state,drive=scope.startsWith("v6_shared_drive_")?scope.slice(16):null;
 let roster=null,rosterPtr=null;
 if(drive){const r=S.build(io,"v6_shared_roster").loadKeys([drive]);if(!r)return null;roster=r.state;rosterPtr=r.ptr;}
 const evidence=v6VisibleScopeEvidence(state,scope,roster),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!same(io.head(scope),h.ptr)||drive&&!same(io.head("v6_shared_roster"),rosterPtr))throw Error("V6_SHARED_PRESERVATION_SNAPSHOT_CHANGED");
 return {scope,complete:evidence.complete,epoch:state.epoch,row:state.rows[j.sourceId]||null};
}
function v6SharedPreservationRequest(m,r,max){
 const planned=v6SharedPreservationPlan(m).representations.find(x=>x.key===r.key&&x.mime===r.mime&&x.method===r.method&&x.ext===r.ext);
 if(!v6SharedFileId(m.id)||!planned||!Number.isSafeInteger(max)||max<1||max>20*1024*1024)throw Error("V6_SHARED_PRESERVATION_DOWNLOAD_MAPPING");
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
   const authorize=j=>{if(!current())return false;const next=novelV6FixedControl_(k,budget,()=>held);return !!next&&next.digest===table.digest&&next.revision===table.revision&&v6SharedPreservationJobs(S,next).some(x=>same(x,j));};
   const io={...base,lock:f=>f(),current,authorize,managed,snapshot:j=>v6SharedPreservationSnapshot(S,inventory,j),ownerOnly,
    readPrivate:(id,b)=>{const m=base.meta(id,true);if(!m)return null;if(m.id!==id||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!ownerOnly(id))throw Error("V6_SHARED_PRESERVATION_PRIVATE_READ_GUARD");return base.readPrivate(id,b);},
    readSource:(m,r,max)=>{const url=v6SharedPreservationRequest(m,r,max),res=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false})),code=res.getResponseCode();budget.http(code,res.getAllHeaders());if(code!==200){const e=Error("V6_SHARED_SOURCE_HTTP_"+code);e.httpStatus=code;throw e;}return res.getContent();}
   };
   if(!current())throw Error("V6_SHARED_PRESERVATION_CONFIG_CHANGED");
   // Fair rotation even if a single job remains in an uncertain write state.
   const cursor=JSON.stringify(selection.cursor);props.setProperty(cursorKey,cursor);if(props.getProperty(cursorKey)!==cursor)throw Error("V6_SHARED_PRESERVATION_CURSOR_READBACK");
   const r=v6SharedPreservationStep(S,io,b,job);
   // Return only bounded, non-identifying status to the ordinary runtime.
   return {status:r.status,overall:"PARTIAL",sharedPreservationProgress:{representation:job.representation,privateReadbackVerified:r.privateReadbackVerified===true,currentSourceVerified:r.currentSourceVerified===true,nativeOriginalVerified:false}};
  }finally{held=false;}
 });
}
