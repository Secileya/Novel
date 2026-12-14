/* V6 placement executor: create-only by default; verified managed parallel update requires durable baseline and exact CAS. Never delete, force or select Canon. */
function createV6Placement(){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const validPath=x=>typeof x==="string"&&x.length<=1800&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 function result(status,extra){return Object.assign({status,overall:"PARTIAL",deleteAllowed:false,overwriteAllowed:false},extra||{});}
 function source(s){
  if(!s||!validPath(s.path)||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string")throw Error("V6_PLACEMENT_SOURCE");
  if(s.provider==="github"){
   if(s.repository!=="Secileya/Novel"||s.branch!=="main"||!h40(s.commit)||!h40(s.blob)||!["100644","100755"].includes(s.mode))throw Error("V6_PINNED_GIT_SOURCE");
  }else if(s.provider==="drive"){
   if(!id(s.sourceId)||!ver(s.sourceVersion)||!id(s.objectId)||!ver(s.destinationVersion)||!h64(s.key)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||s.authority!=="PRIVATE_STAGE_ONLY")throw Error("V6_PRIVATE_SOURCE");
  }else throw Error("V6_PROVIDER");
  return s;
 }
 function locate(io,b,path){
  if(!b||!id(b.rootId)||!id(b.mirrorId)||b.rootId===b.mirrorId||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.some(x=>!x||!id(x.id)||typeof x.name!=="string"||!x.name)||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說")throw Error("V6_MIRROR_BINDING");
  const folder=(m,k,name,parent)=>!!(m&&m.id===k&&m.name===name&&m.mime==="application/vnd.google-apps.folder"&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent);
  if(!io.rootMatches(b.rootId))return {status:"ROOT_CHANGED"};
  let parent=b.rootId;
  for(const x of b.anchor){
   if(!folder(io.meta(x.id),x.id,x.name,parent))return {status:"ANCHOR_CHANGED"};
   parent=x.id;
  }
  const pieces=path.split("/").slice(1),name=pieces.pop();
  for(const part of pieces){
   const q=io.children(parent,part);
   if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
   if(q.items.length!==1)return {status:q.items.length?"ANCESTOR_COLLISION":"PARENT_MISSING",parentId:parent,segment:part};
   const x=q.items[0];
   if(!folder(x,x.id,part,parent)||!folder(io.meta(x.id),x.id,part,parent))return {status:"ANCESTOR_CHANGED"};
   parent=x.id;
  }
  const q=io.children(parent,name);
  if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
  if(q.items.length>1)return {status:"DESTINATION_COLLISION"};
  if(q.items.length===1){
   const m=q.items[0],live=io.meta(m.id);
   if(!live||live.id!==m.id||live.name!==name||live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||live.mime==="application/vnd.google-apps.folder"||!Array.isArray(live.parents)||live.parents.length!==1||live.parents[0]!==parent||!ver(live.version))return {status:"DESTINATION_IDENTITY_REVIEW"};
   return {status:"EXISTS",parentId:parent,name,meta:live};
  }
  return {status:"ABSENT",parentId:parent,name};
 }
 function verifyBytes(io,s,r){
  if(!r||!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256)throw Error("V6_PLACEMENT_BYTES");
  if(s.provider==="github"&&io.gitBlob(r.bytes)!==s.blob)throw Error("V6_GIT_BLOB_MISMATCH");
 }
 function verifiedDrive(io,b,s,loc){
  if(typeof io.verifyReadParent==="function"&&io.verifyReadParent(s.path)!==loc.parentId)return null;
  const r=io.readDestination(loc.meta.id);
  if(!r||!r.meta||r.meta.id!==loc.meta.id||r.meta.version!==loc.meta.version||r.meta.mime!==s.mime)return null;
  if(!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256||io.gitBlob(r.bytes)!==s.blob)return null;
  const latest=locate(io,b,s.path);
  if(latest.status!=="EXISTS"||latest.meta.id!==loc.meta.id||latest.meta.version!==r.meta.version||latest.parentId!==loc.parentId||typeof io.verifyReadParent==="function"&&io.verifyReadParent(s.path)!==latest.parentId)return null;
  return {provider:"drive",id:r.meta.id,version:r.meta.version,parentId:loc.parentId,path:s.path,sha256:s.sha256,bytes:s.bytes,blob:s.blob,destinationLocationVerified:true,destinationReadbackVerified:true};
 }
 // Drive v3 media updates have no verified compare-and-swap contract here.
 // Keep both files, with a content-addressed adjacent version, never overwrite.
 function mirrorVersionPath(s){
  if(!s||!validPath(s.path)||!h40(s.blob))return null;
  const at=s.path.lastIndexOf("/"),leaf=s.path.slice(at+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(leaf);
  if(!m||/_GitHub版本_[a-f0-9]{40}$/i.test(m[1]))return null;
  const name=m[1]+"_GitHub版本_"+s.blob+"."+m[2];
  try{if(encodeURIComponent(name).replace(/%[A-F0-9]{2}/g,"x").length>255)return null;}catch(e){return null;}
  const path=s.path.slice(0,at+1)+name;
  return validPath(path)?path:null;
 }
 // Both original and adjacent private copies reserve an identity first.
 // The immutable dispatch record makes uncertain provider requests non-retryable.
 function mirrorDispatch(io,j){
  const key=io.digestText(canonical(["V6_MIRROR_FILE_DISPATCH",j.key]));
  if(!h64(key)||key===j.key)throw Error("V6_MIRROR_DISPATCH_KEY");
  const expected={key,operation:"G2D_FILE_DISPATCH_V2",intentKey:j.key,path:j.path,parentId:j.parentId,name:j.name,objectId:j.objectId};
  const row=io.getIntent(key);
  return {expected,sent:!!row,valid:!row||j.dispatchProtocol===2&&canonical(row)===canonical(expected)};
 }
 function dispatchMirror(io,j,guard){
  const d=mirrorDispatch(io,j);
  if(j.dispatchProtocol!==2||!d.valid||d.sent||!guard())return false;
  io.putIntent(d.expected.key,d.expected);
  return canonical(io.getIntent(d.expected.key))===canonical(d.expected)&&canonical(io.getIntent(j.key))===canonical(j)&&guard();
 }
 function mirrorIntentOwns(io,b,j,loc){
  if(!j||loc.meta.id!==j.objectId||loc.parentId!==j.parentId||loc.meta.appProperties?.novelV6Placement!==j.key||loc.meta.appProperties?.novelV6Writer!==b.writerId)return false;
  const d=mirrorDispatch(io,j);
  return d.valid&&(j.dispatchProtocol!==2||d.sent);
 }
 function preserveMirrorVersion(io,b,s,r,ctrl,original){
  const out=(status,extra)=>result(status,{existingId:original.meta.id,...extra});
  if(ctrl.versionArchiveApproved!==true||typeof io.createVersionOnly!=="function"||typeof io.recordMirrorVersion!=="function"||typeof io.getMirrorVersion!=="function")return out("CONFLICT_KEEP_BOTH");
  const path=mirrorVersionPath(s);if(!path)return out("MIRROR_VERSION_FILENAME_REVIEW");
  const alt={...s,path};
  const key=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
  if(!h64(key))throw Error("V6_MIRROR_VERSION_KEY");
  let j=io.getIntent(key);
  const prior=io.getMirrorVersion(key);
  const base={key,operation:"G2D_VERSION_CREATE",path,originalPath:s.path,parentId:original.parentId,name:path.split("/").pop(),sha256:s.sha256,blob:s.blob,mime:s.mime,bytes:s.bytes};
  if(j&&(!id(j.objectId)||!id(j.originalId)||!ver(j.originalVersion)||Object.keys(base).some(k=>j[k]!==base[k])))throw Error("V6_MIRROR_VERSION_INTENT");
  const authority=()=>canonical(ctrl)===canonical(io.control(s.path))&&io.currentGitBlob(s.path)===s.blob;
  const originalMatches=()=>{const o=locate(io,b,s.path);return o.status==="EXISTS"&&o.meta.id===(j?j.originalId:original.meta.id)&&o.meta.version===(j?j.originalVersion:original.meta.version)&&o.parentId===original.parentId;};
  function finish(loc){
   if(!mirrorIntentOwns(io,b,j,loc))return out("MIRROR_VERSION_PATH_OCCUPIED",{archivePath:path});
   const proof=verifiedDrive(io,b,alt,loc);
   if(!proof)return out("MIRROR_VERSION_READBACK_REVIEW",{archivePath:path});
   if(prior&&(prior.id!==proof.id||prior.version!==proof.version||prior.sha256!==proof.sha256||prior.blob!==proof.blob))return out("MIRROR_VERSION_CHANGED",{archivePath:path});
   const receipt={...proof,originalPath:s.path,originalId:j.originalId,originalVersion:j.originalVersion,sourceCommit:s.commit,mime:s.mime,intentKey:key,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false};
   if(io.recordMirrorVersion(s,receipt,j)!==true)return out("MIRROR_VERSION_RECEIPT_PENDING",{archivePath:path});
   return out(authority()&&originalMatches()?"MIRROR_VERSION_PRESERVED":"MIRROR_VERSION_HISTORICAL_REVIEW",{archivePath:path,versionReceipt:receipt});
  }
  let loc=locate(io,b,path);
  if(loc.status==="EXISTS")return finish(loc);
  if(loc.status!=="ABSENT")return out(loc.status,{archivePath:path});
  if(prior)return out("MIRROR_VERSION_MISSING_REVIEW",{archivePath:path});
  if(j&&io.meta(j.objectId))return out("MIRROR_VERSION_INTENT_LOCATION_REVIEW",{archivePath:path});
  if(j){const d=mirrorDispatch(io,j);if(!d.valid||d.sent||j.dispatchProtocol!==2)return out("MIRROR_VERSION_DISPATCH_UNCERTAIN_REVIEW",{archivePath:path});}
  if(!originalMatches()||loc.parentId!==original.parentId)return out("MIRROR_VERSION_ORIGINAL_CHANGED",{archivePath:path});
  if(!j){
   j={...base,originalId:original.meta.id,originalVersion:original.meta.version,objectId:io.allocateId(),dispatchProtocol:2};
   if(!id(j.objectId)||j.objectId===j.originalId)throw Error("V6_MIRROR_VERSION_ID");
   io.putIntent(key,j);
  }
  io.reserve();
  const guard=()=>{const q=locate(io,b,path);return authority()&&originalMatches()&&q.status==="ABSENT"&&q.parentId===j.parentId&&canonical(io.getIntent(key))===canonical(j)&&!io.meta(j.objectId);};
  if(!guard())return out("MIRROR_VERSION_RECHECK_REQUIRED",{archivePath:path});
  if(!dispatchMirror(io,j,guard))return out("MIRROR_VERSION_DISPATCH_UNCERTAIN_REVIEW",{archivePath:path});
  io.createVersionOnly(j,r.bytes,s.mime,guard);
  loc=locate(io,b,path);
  if(loc.status!=="EXISTS"||loc.meta.id!==j.objectId)return out("MIRROR_VERSION_READBACK_PENDING",{archivePath:path});
  return finish(loc);
 }
 // Explicit owner grant, only for an imported history hint whose original
 // still exists elsewhere in this same approved mirror. No file mutation.
 function adoptLegacyAlias(io,b,s,ctrl,known,loc){
  const g=ctrl.legacyAdoption;
  if(!g||!v6LegacyAliasGrantValid(g)||g.path!==s.path||g.blob!==s.blob||known.legacyBlob!==s.blob||known.objectId!==g.oldId||loc.meta.id!==g.newId||typeof io.recordLegacyAdoption!=="function"||typeof io.verifyPrivatePath!=="function")return result("LEGACY_IDENTITY_OR_VERSION_REVIEW");
  const hold=()=>result("LEGACY_ALIAS_ADOPTION_REVIEW");
  const authority=()=>io.currentGitBlob(s.path)===s.blob&&io.currentGitBlob(g.oldGitPath)===s.blob&&canonical(io.control(s.path))===canonical(ctrl)&&canonical(io.mirrorPathKnown(s.path))===canonical(known);
  if(!authority()||io.verifyPrivatePath(s.path)!==loc.parentId)return hold();
  const old=locate(io,b,g.oldObservedPath);
  if(old.status!=="EXISTS"||old.meta.id!==g.oldId||old.meta.mime.startsWith("application/vnd.google-apps.")||io.verifyPrivatePath(g.oldObservedPath)!==old.parentId)return hold();
  const read=io.readDestination(g.oldId);
  if(!read||canonical(read.meta)!==canonical(old.meta)||!read.bytes||read.bytes.length!==s.bytes||io.digestBytes(read.bytes)!==s.sha256||io.gitBlob(read.bytes)!==s.blob)return hold();
  const proof=verifiedDrive(io,b,s,loc);
  if(!proof||canonical(locate(io,b,g.oldObservedPath))!==canonical(old)||canonical(locate(io,b,s.path))!==canonical(loc)||io.verifyPrivatePath(g.oldObservedPath)!==old.parentId||io.verifyPrivatePath(s.path)!==loc.parentId||!authority())return hold();
  const prior={id:g.oldId,path:g.oldObservedPath,gitPath:g.oldGitPath,parentId:old.parentId,version:old.meta.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,readbackVerified:true,locationVerified:true};
  if(io.recordLegacyAdoption(s,proof,known,g,prior)!==true)return result("LEGACY_ALIAS_RECEIPT_PENDING");
  return result(io.currentGitBlob(s.path)===s.blob&&io.currentGitBlob(g.oldGitPath)===s.blob&&canonical(io.control(s.path))===canonical(ctrl)?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt:proof,legacyAliasAdopted:true});
 }
 function gitToDrive(io,b,request){
  const s=source(request);if(s.provider!=="github")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const ctrl=io.control(s.path);
   if(!ctrl||ctrl.privateMirrorApproved!==true||ctrl.path!==s.path||ctrl.commit!==s.commit||ctrl.blob!==s.blob||ctrl.sha256!==s.sha256||ctrl.mime!==s.mime||ctrl.bytes!==s.bytes)return result("MIRROR_APPROVAL_REQUIRED");
   const r=io.readPinnedGit(s);verifyBytes(io,s,r);
   if(io.currentGitBlob(s.path)!==s.blob)return result("SOURCE_ADVANCED");
   const remember=r=>typeof io.rememberMirrorPath!=="function"||io.rememberMirrorPath(s,r)===true;
   let loc=locate(io,b,s.path);
   const intentKey=()=>{const k=io.digestText(JSON.stringify(["G2D",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,loc.parentId,s.mime]));if(!h64(k))throw Error("V6_PLACEMENT_KEY");return k;};
   const validIntent=(j,key)=>!!(j&&j.key===key&&j.parentId===loc.parentId&&j.name===loc.name&&j.sha256===s.sha256&&j.path===s.path&&id(j.objectId));
   if(loc.status==="EXISTS"){
    const known=typeof io.mirrorPathKnown==="function"?io.mirrorPathKnown(s.path):null;
    if(known?.kind==="LEGACY_PATH_HINT"&&(known.objectId!==loc.meta.id||known.legacyBlob!==s.blob))return adoptLegacyAlias(io,b,s,ctrl,known,loc);
    if(known?.kind==="MIRROR_PATH_OBSERVED"&&(known.id!==loc.meta.id||known.parentId&&known.parentId!==loc.parentId))return result("MIRROR_IDENTITY_REVIEW");
    if(!known){
     const key=intentKey(),j=io.getIntent(key),h=typeof io.mirrorPathHistory==="function"?io.mirrorPathHistory(s.path):null;
     if(h?.kind==="MIRROR_HISTORY_CONFLICT")return result("MIRROR_INTENT_IDENTITY_REVIEW");
     if(j&&(!validIntent(j,key)||!mirrorIntentOwns(io,b,j,loc)))return result("MIRROR_INTENT_IDENTITY_REVIEW");
     if(h?.kind==="LEGACY_MIRROR_INTENT"){
      if(h.objectId!==loc.meta.id||h.parentId!==loc.parentId||!Array.isArray(h.claims)||!h.claims.length)return result("MIRROR_INTENT_IDENTITY_REVIEW");
      // The old source blob may have advanced since a lost response.
      // Recover only the actual original identity, not just matching bytes.
      for(const claim of h.claims){
       const prior=io.getIntent(claim.intentKey);
       if(!prior||claim.objectId!==loc.meta.id||claim.parentId!==loc.parentId)return result("MIRROR_INTENT_IDENTITY_REVIEW");
       if(claim.adjacent){
        if(prior.operation!=="G2D_VERSION_CREATE"||prior.originalPath!==s.path||prior.originalId!==loc.meta.id||prior.parentId!==loc.parentId)return result("MIRROR_INTENT_IDENTITY_REVIEW");
       }else if(prior.path!==s.path||!mirrorIntentOwns(io,b,prior,loc))return result("MIRROR_INTENT_IDENTITY_REVIEW");
      }
     }
    }
    const receipt=loc.meta.mime===s.mime&&!loc.meta.mime.startsWith("application/vnd.google-apps.")?verifiedDrive(io,b,s,loc):null;
    if(known?.kind==="LEGACY_PATH_HINT"){
     if(!receipt)return result("LEGACY_RAW_OR_FORMAT_REVIEW");
     if(io.currentGitBlob(s.path)!==s.blob||JSON.stringify(ctrl)!==JSON.stringify(io.control(s.path))||JSON.stringify(known)!==JSON.stringify(io.mirrorPathKnown(s.path)))return result("LEGACY_ADOPTION_RECHECK_REQUIRED");
    }
    if(receipt&&!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
    return receipt?result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt}):preserveMirrorVersion(io,b,s,r,ctrl,loc);
   }
   if(loc.status!=="ABSENT")return result(loc.status);
   const key=intentKey();
   let j=io.getIntent(key);
   const history=typeof io.mirrorPathHistory==="function"?io.mirrorPathHistory(s.path):null;
   // A durable reservation alone does not mean a provider call occurred.
   // Resume only a single identical V2 intent with no dispatch; all older,
   // advanced-source or conflicting path histories remain held.
   if(history){
    const recover=history.kind==="LEGACY_MIRROR_INTENT"&&Array.isArray(history.claims)&&history.claims.length===1&&history.claims[0].adjacent===false&&history.intentKey===key&&history.objectId===j?.objectId&&history.parentId===loc.parentId&&validIntent(j,key)&&j.dispatchProtocol===2;
    if(!recover)return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   }
   if(typeof io.getMirrorVersion==="function"){
    const priorKey=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
    if(!h64(priorKey))throw Error("V6_MIRROR_VERSION_KEY");
    const prior=io.getIntent(priorKey);
    if(prior&&prior.operation==="G2D_VERSION_CREATE"&&prior.originalPath===s.path&&prior.blob===s.blob||io.getMirrorVersion(priorKey))return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   }
   if(j){
    if(!validIntent(j,key))throw Error("V6_PLACEMENT_INTENT_MISMATCH");
    if(io.meta(j.objectId))return result("INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION");
    const d=mirrorDispatch(io,j);if(!d.valid||d.sent||j.dispatchProtocol!==2)return result("MIRROR_DISPATCH_UNCERTAIN_REVIEW");
   }else{
    j={key,parentId:loc.parentId,name:loc.name,sha256:s.sha256,path:s.path,objectId:io.allocateId(),dispatchProtocol:2};
    if(!id(j.objectId))throw Error("V6_PLACEMENT_ID");
    io.putIntent(key,j);
   }
   const guard=()=>{const again=locate(io,b,s.path);return canonical(ctrl)===canonical(io.control(s.path))&&io.currentGitBlob(s.path)===s.blob&&again.status==="ABSENT"&&again.parentId===j.parentId&&canonical(io.getIntent(key))===canonical(j)&&!io.meta(j.objectId);};
   io.reserve();if(!guard())return result("WRITE_RECHECK_REQUIRED");
   if(!dispatchMirror(io,j,guard))return result("MIRROR_DISPATCH_UNCERTAIN_REVIEW");
   io.createOnly(j,r.bytes,s.mime,guard);
   loc=locate(io,b,s.path);
   if(loc.status!=="EXISTS"||!mirrorIntentOwns(io,b,j,loc))return result("DESTINATION_READBACK_PENDING");
   const receipt=verifiedDrive(io,b,s,loc);
   if(!receipt)return result("DESTINATION_READBACK_PENDING");
   if(!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
   return result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt});
  });
 }

 // Conflict editions are adjacent immutable raw representations, never the
 // original path or an automatically selected Canon. Native TXT/DOCX share
 // a stem for the same source/version; the public name never exposes source ID.
 function conflictPath(s,digestText){
  if(!s||!validPath(s.path)||!id(s.sourceId)||!ver(s.sourceVersion)||typeof digestText!=="function")return null;
  const slash=s.path.lastIndexOf("/"),name=s.path.slice(slash+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(name);
  if(!m||/_Drive異版_v[0-9]+_[a-f0-9]{24}$/i.test(m[1]))return null;
  const prefix=s.path.slice(0,slash+1),stem=prefix+m[1];
  const hash=digestText(canonical(["V6_CONFLICT_EDITION",s.sourceId,s.sourceVersion,stem]));
  if(!h64(hash))return null;
  const leaf=m[1]+"_Drive異版_v"+s.sourceVersion+"_"+hash.slice(0,24)+"."+m[2];
  let bytes;try{bytes=encodeURIComponent(leaf).replace(/%[A-F0-9]{2}/g,"x").length;}catch(e){return null;}
  const p=prefix+leaf;return bytes<=255&&validPath(p)?p:null;
 }
 function archiveConflict(io,s,r,prior,grant,claim,allowed){
  const pending=(status,extra)=>result(status,{source:s,existingBlob:prior?prior.blob:null,...extra});
  if(typeof io.conflictGrant!=="function"||typeof io.conflictClaim!=="function"||typeof io.recordConflict!=="function")return pending("CONFLICT_KEEP_BOTH");
  const path=conflictPath(s,io.digestText);
  if(!path)return pending("CONFLICT_FILENAME_REVIEW");
  const context={originalPath:s.path,archivePath:path,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:s.sha256,bytes:s.bytes,mime:s.mime,originalBlob:prior?prior.blob:null};
  const ac=io.conflictClaim(s,context),g=io.conflictGrant(s,context);
  const claimOK=x=>x&&x.conflict===false&&x.parallelPathApproved===true&&x.conflictArchiveApproved===true&&x.sourceId===s.sourceId&&x.representation===s.representation&&x.originalPath===s.path&&x.path===path;
  const grantOK=x=>x&&x.conflictArchiveApproved===true&&x.originalPath===s.path&&x.originalBlob===context.originalBlob&&x.path===path&&x.sourceId===s.sourceId&&x.sourceVersion===s.sourceVersion&&x.representation===s.representation&&x.sha256===s.sha256&&x.mime===s.mime&&x.bytes===s.bytes&&x.repository==="Secileya/Novel"&&x.branch==="main"&&x.canonWrite===false&&x.layer==="PARALLEL_CONFLICT_ONLY"&&x.explicitOwnerApproval===true&&Number.isSafeInteger(x.revision)&&x.revision>0&&x.parentGrantDigest===io.digestText(canonical(grant));
  if(!claimOK(ac)||!grantOK(g))return pending("CONFLICT_ARCHIVE_APPROVAL_REQUIRED",{archivePath:path});
  const key=io.digestText(canonical(["V6_CONFLICT_WRITE",s.sourceId,s.sourceVersion,s.representation,s.path,path,s.sha256]));
  if(!h64(key))throw Error("V6_CONFLICT_INTENT_KEY");
  const h=io.head();if(!h40(h))throw Error("V6_GIT_HEAD");
  const read=p=>{const o=io.readGit(p);if(o===null)return null;if(!o||o.path!==p||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_CONFLICT_READBACK");return o;};
  const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
  const originalMatches=()=>{const o=read(s.path);return prior?!!(o&&o.blob===prior.blob&&o.bytes.length===prior.bytes.length&&io.digestBytes(o.bytes)===io.digestBytes(prior.bytes)):o===null;};
  const authority=()=>allowed(io.publicationGrant(s))&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(claim)===canonical(io.claim(s.path,s))&&io.sourceCurrent(s)&&canonical(ac)===canonical(io.conflictClaim(s,context))&&canonical(g)===canonical(io.conflictGrant(s,context));
  const next={key,operation:"CONFLICT_CREATE",path,originalPath:s.path,originalBlob:context.originalBlob,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
  let j=io.getIntent(key);
  if(j&&canonical(j)!==canonical(next))return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  function finish(o){
   if(!exact(o))return pending("CONFLICT_ARCHIVE_READBACK_PENDING",{archivePath:path});
   const receipt={path,originalPath:s.path,originalBlob:context.originalBlob,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,destinationReadbackVerified:true,destinationLocationVerified:true,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false};
   if(!authority()||!originalMatches())return pending("CONFLICT_ARCHIVE_HISTORICAL",{archivePath:path,conflictReceipt:receipt});
   if(io.recordConflict(s,receipt,j,ac)!==true)return pending("CONFLICT_ARCHIVE_RECEIPT_PENDING",{archivePath:path,conflictReceipt:receipt});
   return pending("CONFLICT_ARCHIVED",{archivePath:path,conflictReceipt:receipt});
  }
  const existing=read(path);
  if(existing){
   // Never adopt an unrelated same-named file, even if bytes coincide.
   if(!j||!exact(existing))return pending("CONFLICT_ARCHIVE_PATH_OCCUPIED",{archivePath:path});
   return finish(existing);
  }
  if(io.pathHasHistory(path))return pending("CONFLICT_ARCHIVE_HISTORY_REVIEW",{archivePath:path});
  if(!originalMatches())return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  if(!j){io.putIntent(key,next);j=next;}
  io.reserve();
  const guard=()=>authority()&&io.head()===h&&originalMatches()&&read(path)===null&&!io.pathHasHistory(path)&&canonical(io.getIntent(key))===canonical(j);
  if(!guard())return pending("CONFLICT_ARCHIVE_RECHECK_REQUIRED",{archivePath:path});
  io.createGitOnly({path,expectedHead:h,expectedAbsent:true,bytes:r.bytes,sha256:s.sha256,mime:s.mime},guard);
  return finish(read(path));
 }
 function driveToGit(io,request){
  const s=source(request);if(s.provider!=="drive")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const grant=io.publicationGrant(s);
   const allowed=g=>g&&g.explicitOwnerApproval===true&&((!g.grantKind||g.grantKind==="EXACT_REVIEW")&&g.contentReviewed===true||g.grantKind==="CONTINUING_SCOPE"&&g.futureAuthorContentApproved===true&&g.automaticScreeningPassed===true&&h64(g.policyDigest)&&id(g.scopeRuleId)&&id(g.routeKey)&&Number.isSafeInteger(g.routeRevision)&&g.routeRevision>0)&&g.metadataReviewed===true&&g.thirdPartyRightsReviewed===true&&g.sourceId===s.sourceId&&g.sourceVersion===s.sourceVersion&&g.representation===s.representation&&g.path===s.path&&g.sha256===s.sha256&&g.mime===s.mime&&g.bytes===s.bytes&&g.repository==="Secileya/Novel"&&g.branch==="main"&&g.layer==="PARALLEL_SOURCE_ONLY"&&g.canonWrite===false&&Number.isSafeInteger(g.revision)&&g.revision>0;
   if(!allowed(grant))return result("PUBLICATION_APPROVAL_REQUIRED");
   const c=io.claim(s.path,s);
   if(!c||c.sourceId!==s.sourceId||c.representation!==s.representation||c.path!==s.path||c.parallelPathApproved!==true||c.conflict!==false&&!(c.conflict===true&&c.conflictArchiveEligible===true))return result("ROUTE_CLAIM_REVIEW");
   const r=io.readPrivateStage(s);
   if(!r||r.objectId!==s.objectId||r.version!==s.destinationVersion||r.key!==s.key||r.privateVerified!==true)throw Error("V6_STAGE_READBACK");
   verifyBytes(io,s,r);
   if(!io.sourceCurrent(s))return result("SOURCE_ADVANCED");
   const head=io.head();if(!h40(head))throw Error("V6_GIT_HEAD");
   const locate=()=>{const o=io.readGit(s.path);if(o===null)return null;if(!o||o.path!==s.path||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_GIT_DESTINATION_READBACK");return o;};
   const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
   const prior=locate();
   const conflict=()=>archiveConflict(io,s,r,prior,grant,c,allowed);
   if(c.conflict===true)return prior&&exact(prior)?result("CONFLICT_CONTENT_PRESENT_AT_ORIGINAL",{source:s,existingBlob:prior.blob}):conflict();
   const currentAuthority=()=>io.sourceCurrent(s)&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(c)===canonical(io.claim(s.path,s));
   const key=io.digestText(JSON.stringify(["D2G",s.sourceId,s.sourceVersion,s.representation,s.path,s.sha256]));
   if(!h64(key))throw Error("V6_PLACEMENT_KEY");
   const receiptFor=o=>({path:s.path,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,destinationLocationVerified:true,destinationReadbackVerified:true});
   const readBase=()=>typeof io.getBaseline==="function"?io.getBaseline(s):null;
   const previous=readBase();
   const baseValid=b=>!!(b&&b.verified===true&&b.sourceId===s.sourceId&&b.representation===s.representation&&b.path===s.path&&b.mime===s.mime&&ver(b.sourceVersion)&&h40(b.commit)&&h40(b.blob)&&h64(b.sha256)&&h64(b.key)&&id(b.objectId)&&ver(b.destinationVersion)&&Number.isSafeInteger(b.bytes)&&b.bytes>=0);
   const cmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||(a===b?0:a>b?1:-1);};
   const journaled=io.getIntent(key);
   function intentFor(mode,base){return {key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,operation:mode,expectedBlob:base?base.blob:null};}
   function compatibleIntent(j,expected){
    // Preserve recovery for older V6 create-only intents. Never reinterpret
    // an old create intent as permission to update an existing file.
    const legacy={key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
    return canonical(j)===canonical(expected)||expected.operation==="CREATE"&&canonical(j)===canonical(legacy);
   }
   function finish(o,intent){
    const receipt=receiptFor(o);
    if(!currentAuthority())return result("HISTORICAL_VERSION_VERIFIED",{receipt});
    // A trusted durable baseline may only advance after current, exact readback.
    // Existing coincidental matches require explicit adoption or a prior intent.
    if(typeof io.recordBaseline==="function"&&(intent||c.adoptionApproved===true)){
     if(previous&&(!baseValid(previous)||cmp(s.sourceVersion,previous.sourceVersion)<0||cmp(s.sourceVersion,previous.sourceVersion)===0&&(previous.sha256!==s.sha256||previous.blob!==o.blob)))return result("BASELINE_REVIEW",{receipt});
     if(io.recordBaseline(s,receipt,intent,previous,c)!==true)return result("BASELINE_WRITE_PENDING",{receipt});
    }
    return result("CORRECT_LOCATION_VERIFIED",{receipt});
   }
   if(prior&&exact(prior)){
    if(journaled&&!compatibleIntent(journaled,intentFor(journaled.operation==="UPDATE"?"UPDATE":"CREATE",journaled.operation==="UPDATE"?{blob:journaled.expectedBlob}:null)))throw Error("V6_INTENT_MISMATCH");
    return finish(prior,journaled);
   }
   let mode="CREATE",expected=null;
   if(prior){
    // Update only a managed parallel file at its last independently verified
    // version. All other divergent content stays intact.
    if(!baseValid(previous)||c.managedUpdateApproved!==true||typeof io.verifyBaseline!=="function"||typeof io.updateGitOnly!=="function"||typeof io.recordBaseline!=="function")return conflict();
    if(cmp(s.sourceVersion,previous.sourceVersion)<=0||s.sha256===previous.sha256||prior.blob!==previous.blob||prior.bytes.length!==previous.bytes||io.digestBytes(prior.bytes)!==previous.sha256)return conflict();
    if(io.verifyBaseline(previous)!==true)return result("BASELINE_REVIEW",{source:s,existingBlob:prior.blob});
    mode="UPDATE";expected=previous;
   }else if(previous||io.pathHasHistory(s.path))return result("PATH_HISTORY_REVIEW");
   const intent=intentFor(mode,expected);
   if(journaled&&!compatibleIntent(journaled,intent))throw Error("V6_INTENT_MISMATCH");
   if(!journaled)io.putIntent(key,intent);
   io.reserve();
   const guard=()=>{
    if(!allowed(io.publicationGrant(s))||!currentAuthority()||io.head()!==head||canonical(readBase())!==canonical(previous))return false;
    const now=locate();
    return mode==="CREATE"?!now&&!io.pathHasHistory(s.path):!!(now&&now.blob===expected.blob&&now.bytes.length===expected.bytes&&io.digestBytes(now.bytes)===expected.sha256&&io.verifyBaseline(expected)===true);
   };
   if(!guard())return result("WRITE_RECHECK_REQUIRED");
   const request={path:s.path,expectedHead:head,bytes:r.bytes,sha256:s.sha256,mime:s.mime};
   if(mode==="CREATE")io.createGitOnly({...request,expectedAbsent:true},guard);
   else io.updateGitOnly({...request,expectedBlob:expected.blob},guard);
   const o=locate();if(!exact(o))return result("DESTINATION_READBACK_PENDING");
   return finish(o,journaled||intent);
  });
 }
 return {locate,gitToDrive,driveToGit,conflictPath,mirrorVersionPath};
}

/* Exact grants live only in the owner-only runtime jobs table. A path grant
 * is separate from content publication, and never adopts a changed blob. */
function v6LegacyAliasGrantValid(g){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),path=x=>typeof x==="string"&&x.length<=1800&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(y=>y&&y!=="."&&y!==".."&&!y.startsWith(".")&&!/[\\\x00-\x1f\x7f]/.test(y))&&!/(?:credential|secret|password|token|私密|密碼|金鑰|衍生閱讀|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(x);
 return !!(g&&Object.keys(g).sort().join(",")==="approved,blob,newId,oldGitPath,oldId,oldObservedPath,path"&&g.approved===true&&id(g.oldId)&&id(g.newId)&&g.oldId!==g.newId&&path(g.path)&&path(g.oldGitPath)&&path(g.oldObservedPath)&&g.oldObservedPath!==g.path&&g.oldGitPath!==g.path&&/^[a-f0-9]{40}$/.test(g.blob||""));
}
function v6LegacyAliasGrant(table,path){
 const rows=table?.legacyAdoptions;
 if(rows===undefined)return null;
 if(!Array.isArray(rows)||rows.length>1000)throw Error("V6_LEGACY_ALIAS_TABLE");
 const paths=new Set(),ids=new Set();for(const g of rows){if(!v6LegacyAliasGrantValid(g)||paths.has(g.path)||ids.has(g.newId))throw Error("V6_LEGACY_ALIAS_TABLE");paths.add(g.path);ids.add(g.newId);}
 // Do not allow the newly adopted ID to simultaneously be the old ID of
 // another grant: that would let a chain of aliases masquerade as locations.
 if(rows.some(g=>ids.has(g.oldId)))throw Error("V6_LEGACY_ALIAS_CHAIN");
 return rows.find(g=>g.path===path)||null;
}
function runV6PlacementTests(make,scopeAuthority){
 const E=make(),tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const H="a".repeat(64),G="b".repeat(40),C="c".repeat(40),path="小說/作品/01_章節/120_測試.txt",raw=[0,255,13,10];
 const digest=b=>JSON.stringify(b)===JSON.stringify(raw)?H:"f".repeat(64),gitBlob=b=>JSON.stringify(b)===JSON.stringify(raw)?G:"e".repeat(40);
 const s={provider:"github",repository:"Secileya/Novel",branch:"main",commit:C,blob:G,mode:"100644",path,sha256:H,bytes:raw.length,mime:"text/plain"};
 const b={rootId:"root",mirrorId:"mirror",writerId:"writer",anchor:[{id:"mirror",name:"小說"}]};
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false,version:"1"});
 function fixture(){
  let f={items:{mirror:folder("mirror","小說","root"),p:folder("p","作品","mirror"),chap:folder("chap","01_章節","p")},data:{},journal:new Map(),alloc:0,writes:0,head:C,current:G,complete:true,approved:true};
  f.add=(id,parent,bytes=raw)=>{f.items[id]={id,name:"120_測試.txt",parents:[parent],mime:"text/plain",trashed:false,ownedByMe:true,shared:false,version:"1"};f.data[id]=bytes;};
  f.io={lock:fn=>fn(),rootMatches:r=>r==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:f.complete,items:Object.values(f.items).filter(x=>x.name===n&&x.parents[0]===p)}),control:()=>({...s,privateMirrorApproved:f.approved}),readPinnedGit:()=>({bytes:raw}),currentGitBlob:()=>f.current,digestBytes:digest,gitBlob,digestText:t=>{let n=2166136261;for(const c of t)n=Math.imul(n^c.charCodeAt(0),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);},readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:k=>f.journal.get(k),putIntent:(k,v)=>f.journal.set(k,v),allocateId:()=>"reserved"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes,mime,guard)=>{if(guard&&!guard())throw Error("guard");f.writes++;f.add(j.objectId,j.parentId,bytes);f.items[j.objectId].appProperties={novelV6Placement:j.key,novelV6Writer:b.writerId};}};
  return f;
 }
 test("exact bytes at wrong parent do not satisfy",()=>{let f=fixture();f.add("old","p");let r=E.gitToDrive(f.io,b,s);return r.status==="CORRECT_LOCATION_VERIFIED"&&r.receipt.parentId==="chap"&&f.items.old&&f.writes===1;});
 test("legacy same ID same blob can adopt without new file",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let n=0;f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&n===1&&f.writes===0;});
 test("legacy different ID cannot adopt or create alternate",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"other",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 function aliasFixture(){
  const f=fixture(),oldPath="小說/作品/120_測試.txt",oldGitPath="小說/作品/原文.md",g={approved:true,path,oldObservedPath:oldPath,oldGitPath,oldId:"old",newId:"new",blob:G},base=f.io.control;
  f.add("old","p");f.add("new","chap");f.g=g;f.known={kind:"LEGACY_PATH_HINT",authority:"HISTORY_ONLY",objectId:"old",legacyBlob:G,path,legacyCommit:C};f.recorded=0;
  f.io.control=()=>({...base(),legacyAdoption:f.g});f.io.mirrorPathKnown=()=>f.known;f.io.verifyPrivatePath=p=>p===path?"chap":"p";f.io.recordLegacyAdoption=(s,r,k,g,prior)=>{f.recorded++;f.known={kind:"MIRROR_PATH_OBSERVED",id:r.id};return prior.id==="old"&&prior.path===oldPath;};
  return f;
 }
 test("explicit alias adopts existing independent exact copy without writes",()=>{let f=aliasFixture(),r=E.gitToDrive(f.io,b,s);return r.status==="CORRECT_LOCATION_VERIFIED"&&r.legacyAliasAdopted&&r.receipt.id==="new"&&f.recorded===1&&f.writes===0&&!!f.items.old;});
 test("alias grant absent or revoked refuses ID rebind",()=>{let f=aliasFixture();f.g=null;return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.recorded===0;});
 test("old alias content changed blocks new copy adoption",()=>{let f=aliasFixture();f.data.old=[2];return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("new copy wrong bytes blocks adoption",()=>{let f=aliasFixture();f.data.new=[2];return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("old alias outside private bound mirror held",()=>{let f=aliasFixture();f.io.verifyPrivatePath=p=>p===path?"chap":null;return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("old Git path changed blocks adoption",()=>{let f=aliasFixture();f.io.currentGitBlob=p=>p===path?G:"f".repeat(40);return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("late old identity change blocks adoption",()=>{let f=aliasFixture(),read=f.io.readDestination;f.io.readDestination=id=>{const r=read(id);if(id==="new")f.items.old={...f.items.old,version:"2"};return r;};return E.gitToDrive(f.io,b,s).status==="LEGACY_ALIAS_ADOPTION_REVIEW"&&f.recorded===0;});
 test("duplicate new grant identity and cross-chain rejected",()=>{let f=aliasFixture(),g=f.g,g2={...g,path:"小說/作品/other.txt",newId:"new2",oldId:g.newId};return v6LegacyAliasGrant({legacyAdoptions:[g]},path)===g&&fail(()=>v6LegacyAliasGrant({legacyAdoptions:[g,{...g,path:g2.path}]},path))&&fail(()=>v6LegacyAliasGrant({legacyAdoptions:[g,g2]},path));});
 test("legacy changed blob held before adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:"f".repeat(40)});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 test("legacy wrapper or different raw bytes held",()=>{let f=fixture();f.add("old","chap",[1]);f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_RAW_OR_FORMAT_REVIEW"&&f.writes===0;});
 test("legacy source change during verification cannot record adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let read=f.io.readDestination,n=0;f.io.readDestination=id=>{let x=read(id);f.current="e".repeat(40);return x;};f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="LEGACY_ADOPTION_RECHECK_REQUIRED"&&n===0;});
 test("existing observed ID replacement held",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"MIRROR_PATH_OBSERVED",id:"other"});return E.gitToDrive(f.io,b,s).status==="MIRROR_IDENTITY_REVIEW"&&f.writes===0;});
 test("observed file moved into replacement parent is held",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"MIRROR_PATH_OBSERVED",id:"old",parentId:"replaced"});return E.gitToDrive(f.io,b,s).status==="MIRROR_IDENTITY_REVIEW"&&f.writes===0;});
 test("readback cannot accept a changed private ancestor",()=>{let f=fixture();f.add("old","chap");let n=0;f.io.verifyReadParent=()=>++n===1?"chap":"changed";return E.gitToDrive(f.io,b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("existing exact location reused",()=>{let f=fixture();f.add("old","chap");return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===0;});
 test("source advanced during existing readback",()=>{let f=fixture();f.add("old","chap");let read=f.io.readDestination;f.io.readDestination=id=>{let r=read(id);f.current="e".repeat(40);return r;};return E.gitToDrive(f.io,b,s).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("conflict never overwritten",()=>{let f=fixture();f.add("old","chap",[1]);return E.gitToDrive(f.io,b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("duplicate name held",()=>{let f=fixture();f.add("old","chap");f.add("two","chap");return E.gitToDrive(f.io,b,s).status==="DESTINATION_COLLISION";});
 test("missing parent held",()=>{let f=fixture();delete f.items.chap;return E.gitToDrive(f.io,b,s).status==="PARENT_MISSING";});
 test("incomplete list never absence",()=>{let f=fixture();f.complete=false;return E.gitToDrive(f.io,b,s).status==="LIST_INCOMPLETE";});
 test("mirror moved",()=>{let f=fixture();f.items.mirror.parents=["other"];return E.gitToDrive(f.io,b,s).status==="ANCHOR_CHANGED";});
 test("pinned Git mismatch",()=>{let f=fixture();f.io.readPinnedGit=()=>({bytes:[0,0,0,0]});return fail(()=>E.gitToDrive(f.io,b,s))&&f.writes===0;});
 test("source advanced before write",()=>{let f=fixture();f.current="e".repeat(40);return E.gitToDrive(f.io,b,s).status==="SOURCE_ADVANCED";});
 test("lost response no duplicate",()=>{let f=fixture(),c=f.io.createOnly;f.io.createOnly=(...x)=>{c(...x);throw Error("lost");};let yes=fail(()=>E.gitToDrive(f.io,b,s));f.io.createOnly=c;return yes&&E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("intent moved cannot recreate",()=>{let f=fixture();f.io.createOnly=(j)=>{f.add(j.objectId,"p");throw Error("lost");};fail(()=>E.gitToDrive(f.io,b,s));return E.gitToDrive(f.io,b,s).status==="INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION";});
 test("durable undispatched ordinary reservation can resume after quota stop",()=>{let f=fixture(),reserve=f.io.reserve;f.io.reserve=()=>{throw Error("quota");};if(!fail(()=>E.gitToDrive(f.io,b,s)))return false;const j=[...f.journal.values()][0];f.io.mirrorPathHistory=()=>({kind:"LEGACY_MIRROR_INTENT",path:j.path,objectId:j.objectId,parentId:j.parentId,intentKey:j.key,claims:[{objectId:j.objectId,parentId:j.parentId,intentKey:j.key,adjacent:false}]});f.io.reserve=reserve;return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.alloc===1&&f.writes===1;});
 test("ambiguous path history blocks even an exact existing file",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathHistory=()=>({kind:"MIRROR_HISTORY_CONFLICT",path:s.path});return E.gitToDrive(f.io,b,s).status==="MIRROR_INTENT_IDENTITY_REVIEW"&&f.writes===0;});
 test("prior original intent marker cannot disappear after source advance",()=>{let f=fixture(),create=f.io.createOnly;f.io.createOnly=(j,...a)=>{create(j,...a);throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,b,s)))return false;const j=[...f.journal.values()].find(v=>v.dispatchProtocol===2);f.io.createOnly=create;f.io.mirrorPathHistory=()=>({kind:"LEGACY_MIRROR_INTENT",path:j.path,objectId:j.objectId,parentId:j.parentId,intentKey:j.key,claims:[{objectId:j.objectId,parentId:j.parentId,intentKey:j.key,adjacent:false}]});delete f.items[j.objectId].appProperties;const next={...s,blob:"e".repeat(40),sha256:"f".repeat(64)};f.current=next.blob;f.io.control=()=>({...next,privateMirrorApproved:true});f.io.readPinnedGit=()=>({bytes:[1,2,3,4]});return E.gitToDrive(f.io,b,next).status==="MIRROR_INTENT_IDENTITY_REVIEW"&&f.writes===1;});
 test("ordinary missing after ambiguous creation held",()=>{let f=fixture(),create=f.io.createOnly;f.io.createOnly=(j,...a)=>{create(j,...a);delete f.items[j.objectId];throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,b,s)))return false;f.io.createOnly=create;return E.gitToDrive(f.io,b,s).status==="MIRROR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===1;});
 test("ordinary exact replacement after lost response held",()=>{let f=fixture(),create=f.io.createOnly;f.io.createOnly=(j,...a)=>{create(j,...a);delete f.items[j.objectId];f.add("foreign","chap");throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,b,s)))return false;f.io.createOnly=create;return E.gitToDrive(f.io,b,s).status==="MIRROR_INTENT_IDENTITY_REVIEW"&&f.writes===1;});
 test("ordinary same ID without ownership markers held",()=>{let f=fixture(),create=f.io.createOnly;f.io.createOnly=(j,...a)=>{create(j,...a);delete f.items[j.objectId].appProperties;throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,b,s)))return false;f.io.createOnly=create;return E.gitToDrive(f.io,b,s).status==="MIRROR_INTENT_IDENTITY_REVIEW"&&f.writes===1;});
 function versions(){
  const f=fixture(),control=f.io.control;f.add("old","chap",[1]);f.v=new Map();f.b={...b,writerId:"writer"};f.versionApproved=true;
  f.io.control=()=>({...control(),versionArchiveApproved:f.versionApproved});
  f.io.getMirrorVersion=k=>f.v.get(k)||null;
  f.io.recordMirrorVersion=(s,r,j)=>{f.v.set(j.key,r);return true;};
  f.io.createVersionOnly=(j,bytes,mime,guard)=>{if(!guard())throw Error("guard");f.writes++;f.add(j.objectId,j.parentId,bytes);f.items[j.objectId].name=j.name;f.items[j.objectId].appProperties={novelV6Placement:j.key,novelV6Writer:"writer"};};
  return f;
 }
 test("Git version saved beside divergent Drive original",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);return r.status==="MIRROR_VERSION_PRESERVED"&&r.archivePath===E.mirrorVersionPath(s)&&f.data.old[0]===1&&f.writes===1&&r.versionReceipt.canonSelected===false;});
 test("Git mirror version idempotent",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("no archive opt in no mutation",()=>{let f=versions();f.versionApproved=false;return E.gitToDrive(f.io,f.b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("original changes just before creation stops",()=>{let f=versions();f.io.reserve=()=>{f.items.old.version="2";};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("source advances before create stops",()=>{let f=versions();f.io.reserve=()=>{f.current="e".repeat(40);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost mirror version response recovered by reserved identity",()=>{let f=versions(),create=f.io.createVersionOnly;f.io.createVersionOnly=(...x)=>{create(...x);throw Error("lost");};let lost=fail(()=>E.gitToDrive(f.io,f.b,s));f.io.createVersionOnly=create;return lost&&E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("unverified dispatched alternate deleted before receipt held",()=>{let f=versions(),create=f.io.createVersionOnly;f.io.createVersionOnly=(j,...a)=>{create(j,...a);delete f.items[j.objectId];throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,f.b,s)))return false;f.io.createVersionOnly=create;return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===1;});
 test("uncertain alternate request before provider creation held",()=>{let f=versions(),create=f.io.createVersionOnly;f.io.createVersionOnly=()=>{throw Error("lost");};if(!fail(()=>E.gitToDrive(f.io,f.b,s)))return false;f.io.createVersionOnly=create;return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("deleted verified alternate not recreated",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);delete f.items[r.versionReceipt.id];return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_MISSING_REVIEW"&&f.writes===1;});
 test("unrelated same-name alternate never adopted",()=>{let f=versions();f.add("stranger","chap");f.items.stranger.name=E.mirrorVersionPath(s).split("/").pop();return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PATH_OCCUPIED"&&f.writes===0;});
 test("native original kept without attempting raw download",()=>{let f=versions();f.items.old.mime="application/vnd.google-apps.document";let read=f.io.readDestination;f.io.readDestination=k=>{if(k==="old")throw Error("native");return read(k);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.items.old.mime==="application/vnd.google-apps.document";});
 test("deleted original after adjacent version is not recreated",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);delete f.items.old;return E.gitToDrive(f.io,f.b,s).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;});
 test("later original edit retains version without claiming resolved",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);f.items.old.version="2";return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_HISTORICAL_REVIEW"&&f.writes===1;});
 test("original observed at old blob blocks different blob recreation",()=>{let f=fixture(),known=null;f.io.rememberMirrorPath=(s,r)=>{known=r;return true;};f.io.mirrorPathHistory=()=>known;f.add("old","chap");if(E.gitToDrive(f.io,b,s).status!=="CORRECT_LOCATION_VERIFIED")return false;delete f.items.old;const next={...s,blob:"e".repeat(40),sha256:"f".repeat(64)};f.current=next.blob;f.io.control=()=>({...next,privateMirrorApproved:true});f.io.readPinnedGit=()=>({bytes:[1,2,3,4]});return E.gitToDrive(f.io,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===0;});
 test("path history persistence failure cannot report exact",()=>{let f=fixture();f.add("old","chap");f.io.rememberMirrorPath=()=>false;return E.gitToDrive(f.io,b,s).status==="MIRROR_PATH_HISTORY_PENDING";});
 const d={provider:"drive",sourceId:"src",sourceVersion:"3",objectId:"stage",destinationVersion:"1",key:H,representation:"RAW",authority:"PRIVATE_STAGE_ONLY",path,sha256:H,mime:"text/plain",bytes:4};
 function forward(){
  let f={grant:{...d,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1},current:true,claim:{sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true},j:new Map(),dest:null,writes:0,history:false};
  f.io={lock:fn=>fn(),publicationGrant:()=>f.grant,claim:()=>f.claim,readPrivateStage:()=>({objectId:"stage",version:"1",key:H,privateVerified:true,bytes:raw}),sourceCurrent:()=>f.current,head:()=>C,readGit:()=>f.dest,pathHasHistory:()=>f.history,digestText:()=>H,digestBytes:digest,gitBlob,getIntent:k=>f.j.get(k),putIntent:(k,v)=>f.j.set(k,v),reserve:()=>{},createGitOnly:x=>{if(f.dest)throw Error("exists");f.writes++;f.dest={path:x.path,commit:C,blob:G,mode:"100644",bytes:x.bytes};}};return f;
 }
 test("no grant no public write",()=>{let f=forward();f.grant=null;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 test("route alone no grant",()=>{let f=forward();delete f.grant.contentReviewed;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("companion collision blocks",()=>{let f=forward();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW";});
 test("canonical write denied",()=>{let f=forward();f.grant.canonWrite=true;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("exact approved creation",()=>{let f=forward();return E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("source advanced during Git readback",()=>{let f=forward();f.dest={path,commit:C,blob:G,mode:"100644",bytes:raw};let read=f.io.readGit;f.io.readGit=()=>{f.current=false;return read();};return E.driveToGit(f.io,d).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("existing divergent version preserved",()=>{let f=forward();f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("deleted path history not recreated",()=>{let f=forward();f.history=true;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("revoked just before write",()=>{let f=forward();f.io.reserve=()=>{f.grant=null;};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost Git response recovers exact path",()=>{let f=forward(),c=f.io.createGitOnly;f.io.createGitOnly=x=>{c(x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=c;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("sorted durable Git intent resumes after interrupted create",()=>{let f=forward(),create=f.io.createGitOnly;f.io.putIntent=(k,v)=>f.j.set(k,Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])));f.io.createGitOnly=()=>{throw Error("interrupted");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("stage mismatch blocked",()=>{let f=forward();f.io.readPrivateStage=()=>({objectId:"bad"});return fail(()=>E.driveToGit(f.io,d))&&f.writes===0;});
 function updating(){
  let f=forward();const old="e".repeat(40),oldHash="f".repeat(64),oldBytes=[1];
  f.dest={path,commit:C,blob:old,mode:"100644",bytes:oldBytes};
  f.base={verified:true,sourceId:d.sourceId,sourceVersion:"2",representation:d.representation,path:d.path,mime:d.mime,commit:C,blob:old,sha256:oldHash,key:H,objectId:"oldstage",destinationVersion:"1",bytes:1};
  f.claim.managedUpdateApproved=true;f.io.getBaseline=()=>f.base;f.io.verifyBaseline=()=>true;
  f.io.recordBaseline=(s,r,j,b)=>{f.base={verified:true,...s,...r};return true;};
  f.io.updateGitOnly=(r,guard)=>{if(!guard()||r.expectedBlob!==f.dest.blob)throw Error("CAS");f.writes++;f.dest={path,commit:C,blob:G,mode:"100644",bytes:r.bytes};};
  return f;
 }
 test("single-side change updates only verified managed baseline",()=>{let f=updating();let r=E.driveToGit(f.io,d);return r.status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.sourceVersion===d.sourceVersion&&f.base.blob===G;});
 test("changed destination retains both sides",()=>{let f=updating();f.base={...f.base,blob:"d".repeat(40)};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("no explicit managed update scope no update",()=>{let f=updating();f.claim.managedUpdateApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("unverified historical baseline no update",()=>{let f=updating();f.io.verifyBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_REVIEW"&&f.writes===0;});
 test("source rollback not promoted",()=>{let f=updating();f.base.sourceVersion="4";return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("lost update response recovers from exact readback",()=>{let f=updating(),u=f.io.updateGitOnly;f.io.updateGitOnly=(...x)=>{u(...x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.updateGitOnly=u;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.blob===G;});
 test("destination removed after verified baseline not recreated",()=>{let f=updating();f.dest=null;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("baseline persistence failure not reported complete",()=>{let f=updating();f.io.recordBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_WRITE_PENDING"&&f.writes===1;});
 function conflictFixture(){
  const f=forward(),hash=v=>{let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
  f.io.digestText=hash;f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};
  f.extra=new Map();f.archives=new Map();f.conflictApproved=true;
  f.io.readGit=p=>p===path?f.dest:f.extra.get(p)||null;
  f.io.conflictClaim=(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:false,parallelPathApproved:true,conflictArchiveApproved:true});
  f.io.conflictGrant=(s,x)=>f.conflictApproved?{...s,originalPath:s.path,originalBlob:x.originalBlob,path:x.archivePath,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_CONFLICT_ONLY",canonWrite:false,explicitOwnerApproval:true,conflictArchiveApproved:true,revision:1,parentGrantDigest:hash(canonicalTest(f.grant))}:null;
  function canonicalTest(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonicalTest).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonicalTest(x[k])).join(",")+"}";}
  f.io.createGitOnly=(r,guard)=>{if(!guard()||r.path===path||f.extra.has(r.path))throw Error("CAS");f.writes++;f.extra.set(r.path,{path:r.path,commit:C,blob:G,mode:"100644",bytes:r.bytes});};
  f.io.recordConflict=(s,r,j,claim)=>{if(!j||!f.j.has(j.key))return false;f.archives.set(r.path,r);return true;};
  return f;
 }
 test("approved conflict creates adjacent immutable edition, preserves original",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d);return r.status==="CONFLICT_ARCHIVED"&&r.archivePath.startsWith("小說/作品/01_章節/120_測試_Drive異版_v3_")&&r.archivePath.endsWith(".txt")&&f.dest.blob==="e".repeat(40)&&f.extra.size===1&&f.writes===1&&r.conflictReceipt.canonSelected===false;});
 test("conflict re-run recovers same path without another commit",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d),q=E.driveToGit(f.io,d);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.writes===1;});
 test("regular publication approval not sufficient for conflict path",()=>{let f=conflictFixture();f.conflictApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("late conflict revocation no write",()=>{let f=conflictFixture();f.io.reserve=()=>{f.conflictApproved=false;};return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.writes===0;});
 test("existing unrelated conflict edition never adopted or overwritten",()=>{let f=conflictFixture(),p=E.conflictPath(d,f.io.digestText);f.extra.set(p,{path:p,commit:C,blob:G,mode:"100644",bytes:raw});return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_PATH_OCCUPIED"&&f.writes===0;});
 test("lost archive response recovers same intent",()=>{let f=conflictFixture(),create=f.io.createGitOnly;f.io.createGitOnly=(...a)=>{create(...a);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("deleted archive path not automatically recreated",()=>{let f=conflictFixture();f.io.pathHasHistory=p=>p!==path;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_HISTORY_REVIEW"&&f.writes===0;});
 test("same chapter claim collision archives without selecting an original",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.dest===null&&f.writes===1;});
 test("claim lookup receives exact source and representation for collisions",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;f.io.claim=(p,s)=>p===path&&s&&s.sourceId===d.sourceId&&s.representation===d.representation?f.claim:null;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("unreviewed claim collision cannot archive",()=>{let f=conflictFixture();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW"&&f.writes===0;});
 test("native companion conflict names share stem without source ID",()=>{let f=conflictFixture(),p=E.conflictPath({...d,representation:"NATIVE_TEXT"},f.io.digestText),q=E.conflictPath({...d,path:path.replace(/\.txt$/,".docx"),representation:"NATIVE_DOCX"},f.io.digestText);return p.slice(0,-4)===q.slice(0,-5)&&!p.includes(d.sourceId);});
 test("conflict archive receipt failure not reported complete",()=>{let f=conflictFixture();f.io.recordConflict=()=>false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECEIPT_PENDING"&&f.writes===1;});
 if(scopeAuthority){
  const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"創作",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:"小說/作品/01_章節",representations:["RAW"],mimes:["text/plain"],maxBytes:20*1024*1024}]};
  const evidence={liveVerified:true,ancestryVerified:true,sourceId:d.sourceId,sourceVersion:d.sourceVersion,sha256:H,bytes:d.bytes,mime:d.mime,representation:d.representation,path:d.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:d.sourceId,version:d.sourceVersion,name:"120_測試.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"創作"}],screening:{passed:true,sha256:H,mime:d.mime,representation:d.representation,bytes:d.bytes},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:d.representation,path:d.path}};
  const grant=(p=policy,x=evidence)=>scopeAuthority.issue(p,{revision:p.revision,digest:H},d,x).grant;
  test("actual continuing authority integrates with create-only placement",()=>{let f=forward();f.grant=grant();return f.grant&&f.grant.contentReviewed===undefined&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
  test("continuing grant rechecked on revocation",()=>{let f=forward();f.grant=grant();f.io.reserve=()=>{f.grant=grant({...policy,revision:2,rules:[]});};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
  test("scope grant without current screening denied",()=>{let f=forward();f.grant={...grant(),automaticScreeningPassed:false};return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 }
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6Placement,runV6PlacementTests};if(require.main===module)console.log(JSON.stringify(runV6PlacementTests(createV6Placement,require('../novel_sync_v5/scope_authority.js').createV6ScopeAuthority())));}

/* B09: immutable, project-local private editions, never the authoritative
 * Git path. Encode source identity injectively; version and representation
 * keep edits, restores and equal-name files independent. */
function v6PrivateProjectPath09(stage){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\/\u0000-\u001f\u007f]/.test(x),s=stage;
 if(!s||!id(s.sourceId)||!/^[0-9]{1,40}$/.test(s.sourceVersion||"")||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||typeof s.proposedPath!=="string"||!s.proposedPath.startsWith("小說/")||s.proposedPath.split("/").length<3||!s.proposedPath.split("/").every(seg)||/(?:^|\/)_V6_PRIVATE_SOURCE(?:\/|$)/.test(s.proposedPath))return null;
 const at=s.proposedPath.lastIndexOf("/"),encoded=Array.from(s.sourceId,x=>x.charCodeAt(0).toString(16).padStart(2,"0")).join("").match(/.{1,120}/g).map(x=>"id_"+x),path=s.proposedPath.slice(0,at)+"/_V6_PRIVATE_SOURCE/"+encoded.join("/")+"/v_"+s.sourceVersion+"/"+s.representation+"/"+s.proposedPath.slice(at+1);
 return path.length<=1800?path:null;
}
function v6PrivateProjectGrant09(cfg,job,stage,ctl){
 const p=v6PrivateProjectPath09(stage);
 if(!p||cfg?.isolated!==true||cfg.privateProjectPlacement09!==true||cfg.publicWritesEnabled!==false||job?.privateApproved!==true||job.privateOnly===true||job.publicPlacementRequested!==false||typeof job.autoRouteKey!=="string"||stage.status!=="PRIVATE_VERIFIED"||stage.authority!=="PRIVATE_STAGE_ONLY"||stage.currentSourceVerified!==true||stage.destinationLocationVerified!==false||job.sourceId!==stage.sourceId||job.sourceVersion!==stage.sourceVersion||job.representation!==stage.representation||job.autoPath!==stage.proposedPath||!ctl||ctl.privateApproved!==true||ctl.route?.status!=="ROUTED"||ctl.route.routeKey!==job.autoRouteKey||ctl.route.revision!==job.autoRouteRevision||!ctl.route.projectId||!ctl.route.lineId||!/^[a-f0-9]{64}$/.test(stage.sha256||"")||!/^[a-f0-9]{64}$/.test(stage.key||"")||!/^[A-Za-z0-9_-]{1,180}$/.test(stage.objectId||"")||!/^[0-9]{1,40}$/.test(stage.destinationVersion||"")||!Number.isSafeInteger(stage.bytes)||stage.bytes<0||typeof stage.mime!=="string"||stage.mime.startsWith("application/vnd.google-apps."))return null;
 return {privateMirrorApproved:true,privateProjectApproved:true,path:p,originalPath:stage.proposedPath,projectId:ctl.route.projectId,lineId:ctl.route.lineId,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,sourceStageId:stage.objectId,sourceStageKey:stage.key,sourceStageVersion:stage.destinationVersion,sha256:stage.sha256,bytes:stage.bytes,mime:stage.mime};
}
function v6PrivateProjectReceipt09(g,r){
 return !!(g&&r&&r.kind==="PRIVATE_PROJECT_FILE"&&r.authority==="PRIVATE_PROJECT_VERSION_ONLY"&&r.canonSelected===false&&r.publicationAuthorized===false&&r.destinationReadbackVerified===true&&r.destinationLocationVerified===true&&/^[A-Za-z0-9_-]{1,180}$/.test(r.id||"")&&r.id!==g.sourceId&&r.id!==g.sourceStageId&&/^[A-Za-z0-9_-]{1,180}$/.test(r.parentId||"")&&/^[0-9]{1,40}$/.test(r.version||"")&&/^[a-f0-9]{64}$/.test(r.intentKey||"")&&["path","originalPath","projectId","lineId","sourceId","sourceVersion","representation","sourceStageId","sourceStageKey","sourceStageVersion","sha256","bytes","mime"].every(k=>r[k]===g[k]));
}
function testV6PrivateProjectPath09(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},path="小說/P/01_章節/001.txt",s={sourceId:"s",sourceVersion:"1",representation:"RAW",proposedPath:path,status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",currentSourceVerified:true,destinationLocationVerified:false,sha256:"a".repeat(64),key:"b".repeat(64),objectId:"stage",destinationVersion:"1",mime:"text/plain",bytes:3},j={sourceId:"s",sourceVersion:"1",representation:"RAW",autoPath:path,privateApproved:true,publicPlacementRequested:false,autoRouteKey:"r",autoRouteRevision:2},c={privateApproved:true,route:{status:"ROUTED",routeKey:"r",revision:2,projectId:"p",lineId:"l"}},cfg={isolated:true,publicWritesEnabled:false,privateProjectPlacement09:true};
 const g=v6PrivateProjectGrant09(cfg,j,s,c);
 ok("private project placement has a distinct versioned path",g.path.startsWith("小說/P/01_章節/_V6_PRIVATE_SOURCE/")&&g.path!==path);
 ok("same-name files and new versions never overwrite",new Set([g.path,v6PrivateProjectPath09({...s,sourceId:"other"}),v6PrivateProjectPath09({...s,sourceVersion:"2"}),v6PrivateProjectPath09({...s,representation:"NATIVE_TEXT"})]).size===4);
 ok("source moves create a separate path without altering old identity",v6PrivateProjectPath09({...s,proposedPath:"小說/Q/001.txt"})!==g.path);
 ok("public, missing route, stale source and unclassified denied",!v6PrivateProjectGrant09({...cfg,publicWritesEnabled:true},j,s,c)&&!v6PrivateProjectGrant09(cfg,j,s,null)&&!v6PrivateProjectGrant09(cfg,j,{...s,sourceVersion:"2"},c)&&!v6PrivateProjectGrant09(cfg,{...j,privateOnly:true},s,c));
 ok("unsafe or reserved recursive paths denied",!v6PrivateProjectPath09({...s,proposedPath:"小說/P/../x.txt"})&&!v6PrivateProjectPath09({...s,proposedPath:g.path}));
 return t;
}
