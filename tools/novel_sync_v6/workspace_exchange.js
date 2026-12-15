/* Unified workspace byte observations and isolated exchange.
   Reuses pinned Git, owner-only Drive media/export readers and immutable
   checkpoint storage. The executor has NO production or GAS mutation adapter.
   Native text is an exact export profile, not an invertible Docs representation. */
function createV6WorkspaceReadBridge(io){
 const DOC="application/vnd.google-apps.document",hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const C=x=>v6NativeCanonical(x);
 const safe=x=>typeof x==="string"&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!/[\\\x00-\x1f\x7f]/.test(p));
 function check(spec){if(!spec||!safe(spec.path)||!["RAW_BYTES","DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(spec.profile)||typeof spec.mime!=="string"||spec.mime.startsWith("application/vnd.google-apps.")||(spec.profile==="DOC_TEXT_V1"&&(!spec.path.endsWith(".txt")||spec.mime!=="text/plain")||spec.profile==="DOC_MARKDOWN_V1"&&(!spec.path.endsWith(".md")||spec.mime!=="text/markdown")))throw Error("WORKSPACE_REPRESENTATION_UNSUPPORTED");}
 function bytesDigest(bytes){if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>io.maxBytes)throw Error("WORKSPACE_BYTE_LIMIT");const h=io.digestBytes(bytes);if(!hash(h))throw Error("WORKSPACE_DIGEST");return h;}
 function git(spec){
  check(spec);const commit=io.git.head(),entry=io.git.locate(commit,spec.path);if(!sha(commit))throw Error("WORKSPACE_GIT_PIN");
  if(!entry){if(io.git.head()!==commit)throw Error("WORKSPACE_GIT_CHANGED");return {state:"ABSENT",verified:true,path:spec.path,profile:spec.profile,commit};}
  const pin=io.git.capturePinnedSource(commit,spec.path,spec.mime);if(!pin||pin.blob!==entry.blob||pin.mode!==entry.mode||pin.bytes!==entry.bytes)throw Error("WORKSPACE_GIT_CAPTURE");
  const r=io.git.readPinnedGit(pin),contentSha256=bytesDigest(r.bytes);
  if(io.git.head()!==commit||r.entry.blob!==entry.blob||contentSha256!==pin.sha256||io.git.gitBlob(r.bytes)!==entry.blob||r.bytes.length!==entry.bytes)throw Error("WORKSPACE_GIT_CHANGED");
  return {state:"PRESENT",verified:true,path:spec.path,profile:spec.profile,commit,blob:entry.blob,mode:entry.mode,contentSha256,bytes:r.bytes};
 }
 function drive(spec){
  check(spec);const filename=spec.path.split("/").pop(),native=spec.profile!=="RAW_BYTES",names=native?[filename.slice(0,filename.lastIndexOf(".")),filename]:[filename];
  const parentId=io.placement.verifyReadParent(spec.path);
  function list(){
   const items=[];if(typeof io.placement.childrenByNames==="function"){const q=io.placement.childrenByNames(parentId,names);if(!q||q.complete!==true||!Array.isArray(q.items)||q.items.some(x=>!names.includes(x.name)))throw Error("WORKSPACE_DRIVE_LIST_INCOMPLETE");items.push(...q.items);}else for(const n of names){const q=io.placement.children(parentId,n);if(!q||q.complete!==true||!Array.isArray(q.items))throw Error("WORKSPACE_DRIVE_LIST_INCOMPLETE");items.push(...q.items);}
   if(items.length>1||new Set(items.map(x=>x.id)).size!==items.length)throw Error("WORKSPACE_DRIVE_COLLISION");
   return items;
  }
  const first=list();
  if(!first.length){if(io.placement.verifyReadParent(spec.path)!==parentId||list().length)throw Error("WORKSPACE_DRIVE_CHANGED");return {state:"ABSENT",verified:true,path:spec.path,profile:spec.profile,parentId};}
  const id=first[0].id,m=io.privateIO.meta(id);
  function shape(x){return x&&x.id===id&&names.includes(x.name)&&x.trashed===false&&x.ownedByMe===true&&x.shared===false&&!x.driveId&&x.canDownload===true&&/^[0-9]{1,40}$/.test(x.version)&&Array.isArray(x.parents)&&x.parents.length===1&&x.parents[0]===parentId&&(native?x.mime===DOC:x.mime===spec.mime);}
  if(!shape(m)||m.version!==first[0].version||m.name!==first[0].name||!io.privateIO.privateOwnerOnly(id)||io.isDerived(id)!==false)throw Error("WORKSPACE_DRIVE_SOURCE_REVIEW");
  const rep=native?{method:"EXPORT",key:spec.profile==="DOC_MARKDOWN_V1"?"NATIVE_MARKDOWN":"NATIVE_TEXT",mime:spec.mime}:{method:"DOWNLOAD",key:"RAW",mime:spec.mime};
  const bytes=io.privateIO.readSource(m,rep,{maxBytes:io.maxBytes}),contentSha256=bytesDigest(bytes),z=io.privateIO.meta(id),last=list();
  if(!shape(z)||C(z)!==C(m)||last.length!==1||last[0].id!==id||last[0].version!==z.version||io.placement.verifyReadParent(spec.path)!==parentId||!io.privateIO.privateOwnerOnly(id)||!native&&(Number(m.size)!==bytes.length||m.sha256Checksum&&m.sha256Checksum!==contentSha256))throw Error("WORKSPACE_DRIVE_CHANGED");
  return {state:"PRESENT",verified:true,path:spec.path,profile:spec.profile,id,version:m.version,parentId,name:m.name,contentSha256,bytes,nativePreservationRequired:native};
 }
 return {git,drive};
}
function buildV6WorkspaceExchangeJournal(S,io,binding,scope="v6_workspace_exchange_test"){
 if(!["v6_workspace_exchange_test","v6_workspace_exchange_w4_recovery","v6_workspace_exchange_w4_author","v6_workspace_create_test","v6_workspace_structured_test","v6_workspace_lists_test","v6_workspace_table_test"].includes(scope))throw Error("WORKSPACE_JOURNAL_NAMESPACE");
 const C=S.canonical,H=io.digest(C(binding)),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!binding||binding.mode!=="ISOLATED_VALIDATION_ONLY"||!binding.writerId||!binding.rootId||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(binding.ref)||!hex(H))throw Error("WORKSPACE_TEST_JOURNAL_BINDING");
 const store=S.build({...io,lock:f=>f()},scope);let held=false;
 function header(){if(!held)throw Error("WORKSPACE_JOURNAL_LOCK");const h=store.loadHeader();if(!h||h.state.binding!==H)throw Error("WORKSPACE_JOURNAL_BINDING_CHANGED");return h;}
 function lock(fn){if(held)throw Error("WORKSPACE_JOURNAL_NESTED");return io.lock(()=>store.withPinnedManifest(()=>{held=true;try{if(!store.loadHeader())store.transaction(null,()=>({schema:1,scope,revision:0,binding:H,rows:{},receipts:{}}));header();return fn();}finally{held=false;}}));}
 function get(k){const h=header(),x=store.loadKeys([k]);if(x.state.revision!==h.state.revision)throw Error("WORKSPACE_JOURNAL_CAS");return x.state.rows[k]||null;}
 function put(k,expected,next,receipt=null){
  const h=header();if(!hex(k)||C(get(k))!==C(expected))throw Error("WORKSPACE_JOURNAL_CAS");
  const rk=receipt?io.digest(C(["RECEIPT",receipt])):k;if(!hex(rk)||receipt&&rk===k)throw Error("WORKSPACE_RECEIPT_KEY");
  store.transactionKeys(h.state.revision,[k,rk],s=>{if(receipt){const old=s.receipts[rk];if(old&&C(old)!==C(receipt))throw Error("WORKSPACE_RECEIPT_IMMUTABLE");s.receipts[rk]=receipt;}s.rows[k]=next;s.revision++;return s;});
  if(C(get(k))!==C(next))throw Error("WORKSPACE_JOURNAL_READBACK");
 }
 function readReceipt(r){const h=header(),k=io.digest(C(["RECEIPT",r])),x=store.loadKeys([k]);if(!hex(k)||x.state.revision!==h.state.revision)throw Error("WORKSPACE_RECEIPT_READBACK");return C(x.state.receipts[k])===C(r);}
 function dispatchKey(k){if(!hex(k))throw Error("WORKSPACE_DISPATCH_KEY");const q=io.digest(C(["DISPATCH",k]));if(!hex(q)||q===k)throw Error("WORKSPACE_DISPATCH_KEY");return q;}
 function readDispatch(k){return get(dispatchKey(k));}
 function recordDispatch(r){if(!r||!hex(r.key)||!hex(r.sha256)||!hex(r.patchSha256)||typeof r.documentId!=="string"||typeof r.revisionId!=="string"||!/^[0-9]{1,40}$/.test(r.version||""))throw Error("WORKSPACE_DISPATCH_RECEIPT");const k=dispatchKey(r.key),old=get(k);if(old&&C(old)!==C(r))throw Error("WORKSPACE_DISPATCH_IMMUTABLE");if(!old)put(k,null,r);}
 function createResponseKey(k){if(!hex(k))throw Error("WORKSPACE_CREATE_RESPONSE_KEY");return io.digest(C(["CREATE_RESPONSE",k]));}
 function readCreateResponse(k){return get(createResponseKey(k));}
 function recordCreateResponse(r){if(!r||!hex(r.key)||!hex(r.sha256)||!(/^[A-Za-z0-9_-]{1,180}$/.test(r.objectId||"")))throw Error("WORKSPACE_CREATE_RESPONSE");const k=createResponseKey(r.key),old=get(k);if(old&&C(old)!==C(r))throw Error("WORKSPACE_CREATE_RESPONSE_IMMUTABLE");if(!old)put(k,null,r);}
 function responseKey(k){if(!hex(k))throw Error("WORKSPACE_RESPONSE_KEY");const q=io.digest(C(["DOCS_RESPONSE",k]));if(!hex(q)||q===k)throw Error("WORKSPACE_RESPONSE_KEY");return q;}
 function readResponse(k){return get(responseKey(k));}
 function recordResponse(r){if(!r||!hex(r.key)||!hex(r.sha256)||!hex(r.patchSha256)||typeof r.documentId!=="string"||!r.documentId||typeof r.revisionId!=="string"||!r.revisionId||typeof r.previousRevisionId!=="string"||!r.previousRevisionId||r.revisionId===r.previousRevisionId)throw Error("WORKSPACE_RESPONSE_RECEIPT");const k=responseKey(r.key),old=get(k);if(old&&C(old)!==C(r))throw Error("WORKSPACE_RESPONSE_IMMUTABLE");if(!old)put(k,null,r);}
 return {lock,get,put,readReceipt,readDispatch,recordDispatch,readResponse,recordResponse,readCreateResponse,recordCreateResponse};
}
// An isolated provider implementation must supply atomic compare-and-swap on the
// destination and independently verified operation identity on recovery.
// No fallback to an unconditional Drive upload, no production dispatch.
function createV6WorkspaceExchange(core,io){
 const C=v6NativeCanonical,clean=o=>{const x={...o};delete x.bytes;return x;};
 const same=(a,b)=>C(clean(a))===C(clean(b)),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const hold=(reason)=>({status:"HOLD",reason,productionWritesAuthorized:false});
 const result=(status,extra={})=>({status,...extra,productionWritesAuthorized:false});
 function observe(spec){
  const d=io.readDrive(spec),g=io.readGit(spec);
  for(const o of [d,g]){
   if(!o||o.verified!==true||o.path!==spec.path||o.profile!==spec.profile||!["PRESENT","ABSENT"].includes(o.state))throw Error("WORKSPACE_OBSERVATION");
   if(o.state==="PRESENT"&&(!o.bytes||!H(o.contentSha256)||io.digestBytes(o.bytes)!==o.contentSha256))throw Error("WORKSPACE_OBSERVATION_BYTES");
  }
  if(!/^[a-f0-9]{40}$/.test(g.commit)||!d.parentId)throw Error("WORKSPACE_ABSENCE_OR_PIN");
  return {d,g};
 }
 function baseline(d,g){return {verified:true,driveId:d.id,driveVersion:d.version,path:d.path,profile:d.profile,contentSha256:d.contentSha256,gitBlob:g.blob};}
 function equal(d,g){return d.state==="PRESENT"&&g.state==="PRESENT"&&d.path===g.path&&d.profile===g.profile&&d.contentSha256===g.contentSha256;}
 function run(spec,binding){
  if(!binding||binding.mode!=="ISOLATED_VALIDATION_ONLY"||binding.productionTarget!==false||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(binding.ref)||!io.checkIsolation(binding,spec))return hold("ISOLATION_REQUIRED");
  return io.journal.lock(()=>{
   const k=io.digestText(C([binding.writerId,binding.rootId,binding.ref,spec.path,spec.profile]));
   if(!H(k))throw Error("WORKSPACE_KEY");
   let row=io.journal.get(k),obs=observe(spec);
   const persist=(next,receipt=null)=>{io.journal.put(k,row,next,receipt);row=next;};
   if(row?.bindingKey!==undefined&&row.bindingKey!==k)return hold("JOURNAL_IDENTITY");
   if(io.admit&&io.admit(spec,binding,obs,row)!==true)return hold("SYNTHETIC_QUEUE_ADMISSION_REQUIRED");
   function finish(intent){
    if(!io.checkIsolation(binding,spec))return hold("ISOLATION_REQUIRED");
    const now=observe(spec),from=intent.direction==="D2G"?now.d:now.g,to=intent.direction==="D2G"?now.g:now.d;
    const proof=io.verifyDispatch(intent,clean(to),spec,binding);
    if(!proof||proof.verified!==true||proof.operationKey!==intent.key||to.state!=="PRESENT"||to.contentSha256!==intent.source.contentSha256)return hold("DISPATCH_UNCERTAIN_NO_RETRY");
    if(!same(from,intent.source)||!equal(now.d,now.g))return hold("SOURCE_CHANGED_AFTER_DISPATCH_PRESERVE");
    const b=baseline(now.d,now.g),receipt={kind:"EXCHANGE_READBACK",key:intent.key,direction:intent.direction,action:intent.action,source:clean(from),previousDestination:intent.destination,destination:clean(to),baseline:b,...(intent.driveCreate?{creationProof:proof}:{}),...(intent.nativeEvidenceSha256||intent.nativePatch?.evidenceSha256?{nativeEvidenceSha256:intent.nativeEvidenceSha256||intent.nativePatch.evidenceSha256}:{}),...(intent.nativePatch?.targetStructureSha256?{nativeStructureSha256:intent.nativePatch.targetStructureSha256}:{})};
    persist({bindingKey:k,baseline:b,pending:null,lastConflict:null,lastExchange:receipt},receipt);
    return result("ISOLATED_EXCHANGE_VERIFIED",{direction:intent.direction});
   }
   if(row?.pending){
    const i=row.pending;
    // Reserved-ID raw create can safely replay the same request when the
    // destination is still proven absent. Native conversion never replays.
    if(io.staged===true&&i.driveCreate?.native===false&&i.driveCreate.objectId&&same(obs.d,i.destination)&&same(obs.g,i.source)&&obs.d.state==="ABSENT"&&typeof io.prepareDispatch==="function"){
     const preserved=io.verifyPreserved?.(i.key,obs.d,obs.g);
     if(!preserved?.verified||preserved.key!==i.key||preserved.driveSha256!==null||preserved.gitSha256!==obs.g.contentSha256)return hold("PREWRITE_PRESERVATION_UNVERIFIED");
     const send=io.prepareDispatch(i,obs.g.bytes,binding,spec);
     if(typeof send!=="function")return hold("DISPATCH_PREFLIGHT_REQUIRED");
     io.reserveDispatch?.(i);send();return result("ISOLATED_RESERVED_CREATE_REPLAY_RECORDED",{direction:"G2D"});
    }
    return finish(i);
   }
   // A prepared intent is not a dispatched request. A changed source or
   // destination invalidates it without ever marking the write uncertain.
   if(row?.prepared){
    const i=row.prepared,from=i.direction==="D2G"?obs.d:obs.g,to=i.direction==="D2G"?obs.g:obs.d;
    if(!same(from,i.source)||!same(to,i.destination)){persist({...row,prepared:null});return result("ISOLATED_PREPARATION_INVALIDATED");}
    if(io.staged!==true)return hold("PREPARED_DISPATCH_MODE_REQUIRED");
    if(i.nativeEvidenceSha256){const w=io.nativePreservationWitness?.(spec,clean(from));if(w?.verified!==true||w.evidenceSha256!==i.nativeEvidenceSha256)return hold("NATIVE_WITNESS_CHANGED");}
    if(i.nativePatch&&typeof io.prepareDispatch!=="function"){const patch=io.prepareNativeUpdate?.(i,spec,from.bytes,binding);if(!patch||C(patch)!==C(i.nativePatch))return hold("NATIVE_PATCH_CHANGED");}
    const preserved=io.verifyPreserved?.(i.key,obs.d,obs.g);
    if(!preserved||preserved.verified!==true||preserved.key!==i.key||preserved.driveSha256!==(obs.d.contentSha256||null)||preserved.gitSha256!==(obs.g.contentSha256||null))return hold("PREWRITE_PRESERVATION_UNVERIFIED");
    const latest=observe(spec);if(!same(latest.d,obs.d)||!same(latest.g,obs.g)||!io.checkIsolation(binding,spec))return hold("PREWRITE_CHANGED");
    if(i.driveCreate?!io.supportsNewCreate?.(i,binding,spec):!io.supportsAtomicCAS(i,binding,spec))return hold("ATOMIC_DESTINATION_CAS_REQUIRED");
    // Reserve before recording the point of no blind retry. A budget hold
    // leaves PREPARED recoverable, not an artificial ambiguous dispatch.
    const dispatch=typeof io.prepareDispatch==="function"?io.prepareDispatch(i,from.bytes,binding,spec):()=>io.dispatchCAS(i,from.bytes,binding,spec);
    if(typeof dispatch!=="function")return hold("DISPATCH_PREFLIGHT_REQUIRED");
    io.reserveDispatch?.(i);
    persist({bindingKey:k,baseline:row.baseline||null,prepared:null,pending:i,lastConflict:null});
    dispatch();
    return result("ISOLATED_DISPATCH_RECORDED",{direction:i.direction});
   }
   const p=core.decide({drive:obs.d,git:obs.g,baseline:row?.baseline||null});
   if(["NOOP","ESTABLISH_BASELINE","REFRESH_BASELINE"].includes(p.action)){
    if(equal(obs.d,obs.g)&&p.action!=="NOOP"){const b=baseline(obs.d,obs.g);persist({bindingKey:k,baseline:b,pending:null,lastConflict:null},{kind:"BASELINE_READBACK",baseline:b,gitCommit:obs.g.commit});}
    return result(p.action);
   }
   if(p.action==="CONFLICT_KEEP_BOTH"){
    const conflictKey=io.digestText(C(["CONFLICT",k,clean(obs.d),clean(obs.g)]));
    if(row?.lastConflict===conflictKey){if(io.staged===true){const r=io.verifyPreserved?.(conflictKey,obs.d,obs.g);if(!r?.verified||r.key!==conflictKey||r.driveSha256!==obs.d.contentSha256||r.gitSha256!==obs.g.contentSha256)return hold("CONFLICT_PRESERVATION_UNVERIFIED");}return result("CONFLICT_ALREADY_PRESERVED");}
    let nativeEvidenceSha256=null;
    if(spec.profile!=="RAW_BYTES"&&io.staged===true&&obs.d.state==="PRESENT"){
     const w=io.nativePreservationWitness?.(spec,clean(obs.d));
     if(!w||w.verified!==true||w.sourceId!==obs.d.id||w.sourceVersion!==obs.d.version||w.exportSha256!==obs.d.contentSha256||!H(w.evidenceSha256)||w.nativeOriginalVerified!==true||w.structureVerified!==true||w.attachmentsVerified!==true||w.revisionCoverageDocumented!==true)return hold("NATIVE_CONFLICT_WITNESS_REQUIRED");
     nativeEvidenceSha256=w.evidenceSha256;
    }
    const receipt=io.preserveBoth(conflictKey,obs.d,obs.g);
    if(!receipt||receipt.verified!==true||receipt.key!==conflictKey||receipt.driveSha256!==obs.d.contentSha256||receipt.gitSha256!==obs.g.contentSha256)return hold("CONFLICT_PRESERVATION_UNVERIFIED");
    const latest=observe(spec);if(!same(latest.d,obs.d)||!same(latest.g,obs.g)||!io.checkIsolation(binding,spec))return hold("CONFLICT_CHANGED_AFTER_PRESERVATION");
    const r={kind:"CONFLICT_PRESERVED",key:conflictKey,drive:clean(obs.d),git:clean(obs.g),driveSha256:receipt.driveSha256,gitSha256:receipt.gitSha256,nativeEvidenceSha256};
    persist({bindingKey:k,baseline:row?.baseline||null,pending:null,lastConflict:conflictKey,lastConflictReceipt:r},r);
    return result("CONFLICT_PRESERVED");
   }
   if(!/^(D2G|G2D)_(CREATE|UPDATE)_CANDIDATE$/.test(p.action))return hold(p.reason);
   const direction=p.action.slice(0,3),from=direction==="D2G"?obs.d:obs.g,to=direction==="D2G"?obs.g:obs.d;
   const intent={key:io.digestText(C([k,p.action,clean(from),clean(to)])),direction,action:p.action,path:spec.path,source:clean(from),destination:clean(to)};
   if(p.action==="G2D_CREATE_CANDIDATE"&&typeof io.prepareDriveCreate==="function"){
    const creation=io.prepareDriveCreate(intent,spec,from.bytes,binding);
    if(!creation||creation.key!==intent.key||creation.parentId!==to.parentId||creation.sha256!==from.contentSha256||creation.path!==spec.path)return hold("DRIVE_CREATE_ADMISSION_REQUIRED");
    intent.driveCreate=creation;
   }else if(spec.profile!=="RAW_BYTES"){
    if(direction==="D2G"){
     const witness=io.nativePreservationWitness?.(spec,clean(from));
     if(!witness||witness.verified!==true||witness.sourceId!==from.id||witness.sourceVersion!==from.version||witness.profile!==from.profile||witness.exportSha256!==from.contentSha256||!H(witness.evidenceSha256)||witness.nativeOriginalVerified!==true||witness.structureVerified!==true||witness.attachmentsVerified!==true||witness.revisionCoverageDocumented!==true)return hold("NATIVE_PRESERVATION_WITNESS_REQUIRED");
     intent.nativeEvidenceSha256=witness.evidenceSha256;
    }else{
     // Existing Docs only, via an explicitly prepared, version-bound patch.
     const patch=io.prepareNativeUpdate?.(intent,spec,from.bytes,binding);
     if(!patch||patch.documentId!==to.id||typeof patch.revisionId!=="string"||!patch.revisionId||!H(patch.patchSha256)||!H(patch.evidenceSha256)){
      const review=io.staged===true&&to.state==="PRESENT"?io.reviewNativeUpdate?.(intent,spec,from.bytes):null;
      if(!review||!/^DOC_NATIVE_[A-Z_]+_REVIEW$/.test(review.reason||""))return hold("NATIVE_EXCHANGE_REQUIRES_PRESERVATION_AND_REVISION_ADAPTER");
      // Preserve both exported representations even when native evidence is
      // incomplete. Do not confuse that with an exact native original.
      const k2=io.digestText(C(["NATIVE_REVERSE_HOLD",k,clean(obs.d),clean(obs.g)])),prior=row?.nativeReverseHold,w=io.nativePreservationWitness?.(spec,clean(obs.d));
      const nativeEvidenceSha256=w?.verified===true&&w.sourceId===obs.d.id&&w.sourceVersion===obs.d.version&&w.profile===spec.profile&&w.exportSha256===obs.d.contentSha256&&H(w.evidenceSha256)&&w.nativeOriginalVerified===true&&w.structureVerified===true&&w.attachmentsVerified===true&&w.revisionCoverageDocumented===true?w.evidenceSha256:null;
      const saved=prior?.key===k2?io.verifyPreserved?.(k2,obs.d,obs.g):io.preserveBoth(k2,obs.d,obs.g);
      if(!saved?.verified||saved.key!==k2||saved.driveSha256!==obs.d.contentSha256||saved.gitSha256!==obs.g.contentSha256)return hold("NATIVE_REVERSE_PRESERVATION_UNVERIFIED");
      const latest=observe(spec);if(!same(latest.d,obs.d)||!same(latest.g,obs.g)||!io.checkIsolation(binding,spec))return hold("PREWRITE_CHANGED");
      const r={kind:"NATIVE_REVERSE_HOLD",key:k2,drive:clean(obs.d),git:clean(obs.g),reason:review.reason,nativeEvidenceSha256,nativeOriginalVerified:!!nativeEvidenceSha256,originalUploadBytesVerified:false,fullProviderHistoryVerified:false,coverage:nativeEvidenceSha256&&w.coverage?{renderedImages:w.coverage.renderedImages,listedRevisionExports:w.coverage.listedRevisionExports,revisionIndexApiPagesComplete:w.coverage.revisionIndexApiPagesComplete===true}:null};
      if(!prior||C(prior)!==C(r))persist({...row,bindingKey:k,baseline:row?.baseline||null,nativeReverseHold:r},r);
      return result("NATIVE_REVERSE_HELD_WITH_PRIVATE_VERSIONS",{reason:review.reason,nativeOriginalVerified:!!nativeEvidenceSha256,originalUploadBytesVerified:false,fullProviderHistoryVerified:false});
     }
     intent.nativePatch=patch;
    }
   }
   if(!H(intent.key))return hold("ATOMIC_DESTINATION_CAS_REQUIRED");
   const canWrite=intent.driveCreate?io.supportsNewCreate?.(intent,binding,spec):io.supportsAtomicCAS(intent,binding,spec);
   if(!canWrite){
    if(io.staged===true&&spec.profile==="RAW_BYTES"&&p.action==="G2D_UPDATE_CANDIDATE"){
     // No documented atomic raw media update contract. Preserve exact two
     // versions; retain the old common baseline and never PATCH the source.
     const k2=io.digestText(C(["RAW_REVERSE_HOLD",k,clean(obs.d),clean(obs.g)])),prior=row?.rawReverseHold;
     const preserved=prior?.key===k2?io.verifyPreserved?.(k2,obs.d,obs.g):io.preserveBoth(k2,obs.d,obs.g);
     if(!preserved?.verified||preserved.key!==k2||preserved.driveSha256!==obs.d.contentSha256||preserved.gitSha256!==obs.g.contentSha256)return hold("RAW_REVERSE_PRESERVATION_UNVERIFIED");
     const latest=observe(spec);if(!same(latest.d,obs.d)||!same(latest.g,obs.g)||!io.checkIsolation(binding,spec))return hold("PREWRITE_CHANGED");
     if(prior?.key!==k2){const r={kind:"RAW_REVERSE_HOLD",key:k2,drive:clean(obs.d),git:clean(obs.g),reason:"RAW_MEDIA_CAS_UNVERIFIED"};persist({...row,bindingKey:k,rawReverseHold:r},r);}
     return result("RAW_REVERSE_HELD_WITH_PRIVATE_VERSIONS",{reason:"RAW_MEDIA_CAS_UNVERIFIED"});
    }
    return hold("ATOMIC_DESTINATION_CAS_REQUIRED");
   }
   // Save both pre-write versions before the intent; no user content in journal.
   const preserved=io.preserveBoth(intent.key,obs.d,obs.g);
   if(!preserved||preserved.verified!==true||preserved.key!==intent.key||preserved.driveSha256!==(obs.d.contentSha256||null)||preserved.gitSha256!==(obs.g.contentSha256||null))return hold("PREWRITE_PRESERVATION_UNVERIFIED");
   const latest=observe(spec);if(!same(latest.d,obs.d)||!same(latest.g,obs.g)||!io.checkIsolation(binding,spec))return hold("PREWRITE_CHANGED");
   if(io.staged===true){
    persist({bindingKey:k,baseline:row?.baseline||null,prepared:intent,pending:null,lastConflict:null});
    return result("ISOLATED_PREPARATION_RECORDED",{direction:intent.direction});
   }
   if(intent.nativeEvidenceSha256){const w=io.nativePreservationWitness(spec,clean(from));if(w?.verified!==true||w.evidenceSha256!==intent.nativeEvidenceSha256)return hold("NATIVE_WITNESS_CHANGED");}
   persist({bindingKey:k,baseline:row?.baseline||null,pending:intent,lastConflict:null});
   // Once the durable intent exists, an uncertain request is NEVER blindly retried.
   // A crash before dispatch conservatively requires review as well.
   io.dispatchCAS(intent,from.bytes,binding,spec);
   return finish(intent);
  });
 }
 return {run};
}
function testV6WorkspaceExchange(S){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fails=f=>{try{f();return false;}catch(e){return true;}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},db=b=>digest(JSON.stringify(b)),C=S.canonical;
 const spec={path:"小說/測試/正文.txt",profile:"RAW_BYTES",mime:"text/plain"},binding={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"writer",rootId:"testRoot",ref:"validation/novel-v6-workspace-test"};
 function fixture(dBytes=[1,2],gBytes=[1,2]){
  const f={objects:new Map,heads:new Map,seq:0,locked:false,commits:1,version:1,dBytes,gBytes,proofs:new Map,preserved:new Map,writes:0,crash:false,allow:true,cas:true};
  const storage={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{const id="o"+(++f.seq);f.objects.set(id,s);return id;},get:id=>f.objects.get(id)};
  const journal=()=>buildV6WorkspaceExchangeJournal(S,storage,binding);
  const git=sp=>({state:f.gBytes===null?"ABSENT":"PRESENT",verified:true,path:sp.path,profile:sp.profile,commit:f.commits.toString(16).padStart(40,"0"),...(f.gBytes===null?{}:{blob:db(f.gBytes).slice(0,40),mode:"100644",contentSha256:db(f.gBytes),bytes:f.gBytes.slice()})});
  const drive=sp=>({state:f.dBytes===null?"ABSENT":"PRESENT",verified:true,path:sp.path,profile:sp.profile,parentId:"p",...(f.dBytes===null?{}:{id:"d",version:String(f.version),name:"正文.txt",contentSha256:db(f.dBytes),bytes:f.dBytes.slice()})});
  f.io={checkIsolation:()=>f.allow,readDrive:drive,readGit:git,digestBytes:db,digestText:digest,supportsAtomicCAS:()=>f.cas,journal:journal(),preserveBoth:(key,d,g)=>{const r={verified:true,key,driveSha256:d.contentSha256||null,gitSha256:g.contentSha256||null};f.preserved.set(key,r);if(f.race){f.gBytes=[99];f.commits++;}return r;},dispatchCAS:(i,bytes)=>{const current=i.direction==="D2G"?git(spec):drive(spec);delete current.bytes;if(C(current)!==C(i.destination))throw Error("CAS");f.writes++;if(i.direction==="D2G"){f.gBytes=bytes.slice();f.commits++;}else{f.dBytes=bytes.slice();f.version++;}const to=i.direction==="D2G"?git(spec):drive(spec);delete to.bytes;f.proofs.set(i.key,C(to));if(f.crash)throw Error("response lost");},verifyDispatch:(i,to)=>f.proofs.get(i.key)===C(to)?{verified:true,operationKey:i.key}:null};
  f.run=(sp=spec,b=binding)=>createV6WorkspaceExchange(createV6WorkspaceCore(),f.io).run(sp,b);f.restart=()=>{f.io.journal=journal();};return f;
 }
 let f=fixture();ok("equal actual byte observations establish baseline",f.run().status==="ESTABLISH_BASELINE"&&f.writes===0);
 f.dBytes=[1,2,3];f.version++;ok("drive edit roundtrip verified",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&C(f.gBytes)===C(f.dBytes)&&f.writes===1);ok("no loop",f.run().status==="NOOP"&&f.writes===1);
 f.gBytes=[4,5];f.commits++;ok("git edit same drive id",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&C(f.dBytes)===C(f.gBytes)&&f.writes===2);
 f.dBytes=[6];f.version++;f.gBytes=[7];f.commits++;ok("conflict keep both",f.run().status==="CONFLICT_PRESERVED"&&f.writes===2);ok("conflict no duplicate",f.run().status==="CONFLICT_ALREADY_PRESERVED");
 f=fixture([7],null);ok("drive new file",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.writes===1);
 f=fixture(null,[8]);ok("git new file",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.writes===1);
 f=fixture([7],null);f.crash=true;ok("lost write response retained intent",fails(()=>f.run())&&f.writes===1);f.restart();ok("recover by verified operation identity",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.writes===1);
 f=fixture([7],null);f.crash=true;fails(()=>f.run());f.proofs.clear();f.restart();ok("equal destination alone cannot adopt",f.run().reason==="DISPATCH_UNCERTAIN_NO_RETRY"&&f.writes===1);
 f=fixture([7],null);f.race=true;ok("prewrite race held",f.run().reason==="PREWRITE_CHANGED"&&f.writes===0);
 f=fixture([7],null);f.cas=false;ok("no unconditional writes",f.run().reason==="ATOMIC_DESTINATION_CAS_REQUIRED"&&f.writes===0);
 f=fixture([7],null);ok("native held until revision adapter",f.run({...spec,profile:"DOC_TEXT_V1"}).reason==="NATIVE_PRESERVATION_WITNESS_REQUIRED"&&f.writes===0);
 f=fixture([7],null);f.io.nativePreservationWitness=(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:o.profile,exportSha256:o.contentSha256,evidenceSha256:"a".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true});
 // Native write dispatcher requires the real profile in its observations. Use
 // the fixture's raw CAS adapter only for raw; assert admission at CAS guard.
 f.io.supportsAtomicCAS=()=>false;ok("verified native version advances to isolated CAS gate",f.run({...spec,profile:"DOC_TEXT_V1"}).reason==="ATOMIC_DESTINATION_CAS_REQUIRED");
 f.io.nativePreservationWitness=(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:"0",profile:o.profile,exportSha256:o.contentSha256,evidenceSha256:"a".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true});
 ok("stale native proof rejected",f.run({...spec,profile:"DOC_TEXT_V1"}).reason==="NATIVE_PRESERVATION_WITNESS_REQUIRED");
 f=fixture(null,[7]);ok("native G2D cannot reconstruct by export",f.run({...spec,profile:"DOC_TEXT_V1"}).reason==="NATIVE_EXCHANGE_REQUIRES_PRESERVATION_AND_REVISION_ADAPTER");
 f=fixture([7],null);ok("main forbidden",f.run(spec,{...binding,ref:"main"}).reason==="ISOLATION_REQUIRED");
 f=fixture();f.run();f.dBytes=null;ok("no automatic delete",f.run().status==="HOLD"&&f.writes===0);
 function staged(){const f=fixture([7],null);f.io.staged=true;f.io.verifyPreserved=(key,d,g)=>f.preserved.get(key);return f;}
 f=staged();ok("durable prepared stage no remote dispatch",f.run().status==="ISOLATED_PREPARATION_RECORDED"&&f.writes===0);
 f.restart();ok("restart dispatch records only one mutation",f.run().status==="ISOLATED_DISPATCH_RECORDED"&&f.writes===1);
 f.restart();ok("restart finish reads exact identity",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.writes===1&&f.run().status==="NOOP");
 f=staged();f.run();f.dBytes=[8];f.version++;ok("prepared race invalidated without mutation",f.run().status==="ISOLATED_PREPARATION_INVALIDATED"&&f.writes===0);ok("new version can prepare afresh",f.run().status==="ISOLATED_PREPARATION_RECORDED");
 f=staged();f.run();f.io.reserveDispatch=()=>{throw Error("budget")};ok("budget before intent leaves no dispatch",fails(()=>f.run())&&f.writes===0);f.io.reserveDispatch=()=>{};f.restart();ok("budget restart dispatches prepared once",f.run().status==="ISOLATED_DISPATCH_RECORDED"&&f.writes===1);
 f=staged();f.run();f.io.prepareDispatch=()=>{throw Error("preflight quota")};ok("preflight quota does not record pending",fails(()=>f.run())&&f.writes===0);f.io.prepareDispatch=(i,bytes)=>()=>f.io.dispatchCAS(i,bytes);ok("preflight retry resumes exact prepared state",f.run().status==="ISOLATED_DISPATCH_RECORDED"&&f.writes===1);
 f=staged();f.run();f.preserved.clear();ok("missing private snapshots never reconstructed as proof",f.run().reason==="PREWRITE_PRESERVATION_UNVERIFIED"&&f.writes===0);
 f=staged();f.run();f.crash=true;ok("staged lost dispatch response preserved",fails(()=>f.run())&&f.writes===1);f.restart();ok("staged lost response reconciled",f.run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.writes===1);
 const sp={...spec,profile:"DOC_MARKDOWN_V1"},witness=(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:"a".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true});
 f=fixture();f.io.staged=true;f.io.verifyPreserved=(key,d,g)=>f.preserved.get(key);f.io.reviewNativeUpdate=()=>({reason:"DOC_NATIVE_TABLE_REVIEW"});f.io.nativePreservationWitness=witness;f.run(sp);f.gBytes=[8];f.commits++;
 ok("unsupported native reverse preserves both with verified original evidence",f.run(sp).status==="NATIVE_REVERSE_HELD_WITH_PRIVATE_VERSIONS"&&f.preserved.size===1&&f.writes===0);f.restart();const held=f.run(sp);ok("native hold replay verifies existing snapshots without another write",held.nativeOriginalVerified===true&&f.preserved.size===1&&f.writes===0);ok("native held representations never certify upload bytes or provider complete history",held.originalUploadBytesVerified===false&&held.fullProviderHistoryVerified===false);
 f.io.nativePreservationWitness=()=>null;ok("missing native evidence explicitly distinguished from exact representations",f.run(sp).nativeOriginalVerified===false&&f.writes===0);f.preserved.clear();ok("native held versions cannot be silently reconstructed",f.run(sp).reason==="NATIVE_REVERSE_PRESERVATION_UNVERIFIED");
 return tests;
}
if(typeof module!=="undefined"&&module.exports)module.exports={createV6WorkspaceReadBridge,buildV6WorkspaceExchangeJournal,createV6WorkspaceExchange,testV6WorkspaceExchange};
