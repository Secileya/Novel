/* V6 adapted placement journal: immutable intents, separate scope from private raw transfer, pinned mirror ancestor binding. */
function buildV6PlacementJournal(S,io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 if(!b||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!id(b.journalFolderId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_PLACEMENT_JOURNAL_CONFIG");
 const familyOnly=b.workspaceFamilyOnly===true;
 if(familyOnly&&(b.anchor.length!==2||b.anchor[0].name!=="Novel_小說工作區"||b.anchor[1].name!=="小說"||[b.rootId,b.mirrorId,b.anchor[0].id].includes(b.journalFolderId)))throw Error("WORKSPACE_FAMILY_JOURNAL_SCOPE");
 const scope=familyOnly?"v6_workspace_family_placement_intents":"v6_placement_intents",sealScope=familyOnly?"v6_workspace_family_placement_binding":"v6_placement_binding",seal=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor,...(familyOnly?{workspaceFamilyOnly:true}:{})}));
 function familyPath(p){
  const base=V6_FAMILY_VOLUMES_04.slice(0,-1);
  if(p===base)return true;
  const m=/^V6_代際_([a-f0-9]{64})(?:\/([^/]+))?$/.exec(p.startsWith(base+"/")?p.slice(base.length+1):"");
  return !!m&&(!m[2]||p===v6FamilyFileTarget04(m[1],m[2]===V6_FAMILY_MASTER_04.split("/").pop()?V6_FAMILY_MASTER_04:V6_FAMILY_VOLUMES_04+m[2]));
 }
 if(!hex(seal))throw Error("V6_PLACEMENT_SEAL");
 const store=S.build({...io,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_PLACEMENT_LOCK");const h=store.loadHeader(),p=io.head(sealScope);if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_PLACEMENT_BINDING_LOST");return h;}
 function lock(fn){if(held)throw Error("V6_PLACEMENT_NESTED_LOCK");return io.lock(()=>store.withPinnedManifest(()=>{held=true;try{const h=store.loadHeader(),p=io.head(sealScope);if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));io.setHead(sealScope,{digest:seal});}header();return fn();}finally{held=false;}}));}
 function get(k){if(!hex(k))throw Error("V6_PLACEMENT_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_PLACEMENT_CAS");return r.state.rows[k]||null;}
 function put(k,j){
  if(familyOnly&&(!j||typeof j.path!=="string"||!familyPath(j.path)||!["FOLDER_CREATE_V2","FOLDER_DISPATCH_V2","FAMILY_GENERATION_CREATE","FAMILY_GENERATION_DISPATCH_V2"].includes(j.operation)))throw Error("WORKSPACE_FAMILY_JOURNAL_PATH");
  if(!hex(k)||!j||j.key!==k||typeof j.path!=="string"||!j.path.startsWith("小說/")||!j.path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f]/.test(x)))throw Error("V6_PLACEMENT_INTENT");
  const drive=id(j.objectId)&&id(j.parentId)&&typeof j.name==="string"&&j.name===j.path.split("/").pop()&&(j.sha256===undefined||hex(j.sha256));
  const github=id(j.sourceId)&&typeof j.sourceVersion==="string"&&/^[0-9]{1,40}$/.test(j.sourceVersion)&&["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.representation)&&hex(j.sha256)&&j.objectId===undefined;
  if(!drive&&!github)throw Error("V6_PLACEMENT_INTENT_TYPE");
  const h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(j))throw Error("V6_PLACEMENT_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=j;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(j))throw Error("V6_PLACEMENT_INTENT_READBACK");
 }
 // Baseline is a verified current observation, distinct from immutable intents.
 // Its predecessor and per-version receipt stay in the immutable store history.
 const version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 function baselineKey(s){
  if(!s||!id(s.sourceId)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||typeof s.path!=="string"||!s.path.startsWith("小說/"))throw Error("V6_BASELINE_IDENTITY");
  const k=io.digest(S.canonical(["V6_D2G_BASELINE",s.sourceId,s.representation,s.path]));
  if(!hex(k))throw Error("V6_BASELINE_KEY");return k;
 }
 function getBaseline(s){return get(baselineKey(s));}
 function recordBaseline(s,r,intent,previous,claim){
  const k=baselineKey(s);
  if(!claim||claim.sourceId!==s.sourceId||claim.representation!==s.representation||claim.path!==s.path||claim.conflict!==false||claim.parallelPathApproved!==true||(!intent&&claim.adoptionApproved!==true)||!version(s.sourceVersion)||!id(s.objectId)||!version(s.destinationVersion)||!hex(s.key)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string"||!r||r.path!==s.path||r.sha256!==s.sha256||r.bytes!==s.bytes||!blob(r.commit)||!blob(r.blob)||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true)throw Error("V6_BASELINE_WITNESS");
  if(intent){
   if(!hex(intent.key)||intent.key===k||intent.sourceId!==s.sourceId||intent.sourceVersion!==s.sourceVersion||intent.representation!==s.representation||intent.path!==s.path||intent.sha256!==s.sha256||S.canonical(get(intent.key))!==S.canonical(intent))throw Error("V6_BASELINE_INTENT");
  }
  const h=header(),old=get(k);
  if(S.canonical(old)!==S.canonical(previous||null))throw Error("V6_BASELINE_CAS");
  const next={kind:"VERIFIED_D2G_BASELINE",verified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,path:s.path,mime:s.mime,sha256:s.sha256,bytes:s.bytes,objectId:s.objectId,destinationVersion:s.destinationVersion,key:s.key,commit:r.commit,blob:r.blob};
  if(old){
   if(old.kind!=="VERIFIED_D2G_BASELINE"||old.sourceId!==s.sourceId||old.path!==s.path||old.representation!==s.representation)throw Error("V6_BASELINE_COLLISION");
   const a=s.sourceVersion.replace(/^0+(?=\d)/,""),z=old.sourceVersion.replace(/^0+(?=\d)/,"");
   if(a.length<z.length||a.length===z.length&&a<z)throw Error("V6_BASELINE_ROLLBACK");
   if(a===z){if(old.sha256!==next.sha256||old.blob!==next.blob||old.mime!==next.mime||old.bytes!==next.bytes)throw Error("V6_BASELINE_SAME_VERSION_CONFLICT");return true;}
   if(intent&&intent.operation==="UPDATE"&&intent.expectedBlob!==old.blob)throw Error("V6_BASELINE_PREDECESSOR");
  }else if(intent&&intent.operation==="UPDATE")throw Error("V6_BASELINE_PREDECESSOR");
  const rk=io.digest(S.canonical(["V6_D2G_VERSION",s.sourceId,s.representation,s.path,s.sourceVersion,s.sha256]));
  if(!hex(rk)||rk===k)throw Error("V6_BASELINE_VERSION_KEY");
  store.transactionKeys(h.state.revision,[k,rk],state=>{
   const prior=state.receipts[rk];if(prior&&S.canonical(prior)!==S.canonical(next))throw Error("V6_BASELINE_IMMUTABLE_VERSION");
   state.rows[k]=next;state.receipts[rk]=next;state.revision++;return state;
  });
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_BASELINE_READBACK");
  return true;
 }
 function conflictReceiptKey(intentKey){
  if(!hex(intentKey))throw Error("V6_CONFLICT_RECEIPT_KEY");
  const k=io.digest(S.canonical(["V6_CONFLICT_RECEIPT",intentKey]));
  if(!hex(k)||k===intentKey)throw Error("V6_CONFLICT_RECEIPT_COLLISION");
  return k;
 }
 function getConflict(intentKey){return get(conflictReceiptKey(intentKey));}
 function recordConflict(s,r,j,claim){
  if(!s||!j||j.operation!=="CONFLICT_CREATE"||!hex(j.key)||S.canonical(get(j.key))!==S.canonical(j)||!claim||claim.conflict!==false||claim.parallelPathApproved!==true||claim.conflictArchiveApproved!==true||claim.sourceId!==s.sourceId||claim.representation!==s.representation||claim.originalPath!==s.path||claim.path!==j.path||j.originalPath!==s.path||j.path===s.path||j.path.slice(0,j.path.lastIndexOf("/"))!==s.path.slice(0,s.path.lastIndexOf("/"))||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.sha256!==s.sha256||!hex(s.key)||!id(s.objectId)||!version(s.destinationVersion)||!version(s.sourceVersion)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string"||!r||r.originalPath!==s.path||r.path!==j.path||r.originalBlob!==j.originalBlob||j.originalBlob!==null&&!blob(j.originalBlob)||r.sourceId!==s.sourceId||r.sourceVersion!==s.sourceVersion||r.representation!==s.representation||r.sourceStageKey!==s.key||r.sourceStageObjectId!==s.objectId||r.sourceStageVersion!==s.destinationVersion||r.mime!==s.mime||r.sha256!==s.sha256||r.bytes!==s.bytes||!blob(r.commit)||!blob(r.blob)||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true||r.authority!=="PARALLEL_CONFLICT_ONLY"||r.canonSelected!==false)throw Error("V6_CONFLICT_RECEIPT_WITNESS");
  const k=conflictReceiptKey(j.key),h=header(),old=get(k),next={kind:"VERIFIED_CONFLICT_EDITION",intentKey:j.key,...r};
  const stable=x=>{const v={...x};delete v.commit;return S.canonical(v);};
  if(old){if(stable(old)!==stable(next))throw Error("V6_CONFLICT_RECEIPT_IMMUTABLE");return true;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_CONFLICT_RECEIPT_READBACK");
  return true;
 }
 function mirrorReceiptKey(k){if(!hex(k))throw Error("V6_MIRROR_VERSION_KEY");const v=io.digest(S.canonical(["V6_MIRROR_VERSION_RECEIPT",k]));if(!hex(v)||v===k)throw Error("V6_MIRROR_VERSION_RECEIPT_KEY");return v;}
 function getMirrorVersion(k){return get(mirrorReceiptKey(k));}
 function recordMirrorVersion(s,r,j){
  if(!s||s.provider!=="github"||s.repository!=="Secileya/Novel"||s.branch!=="main"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||!j||j.operation!=="G2D_VERSION_CREATE"||!hex(j.key)||S.canonical(get(j.key))!==S.canonical(j)||j.originalPath!==s.path||j.path===s.path||j.path.slice(0,j.path.lastIndexOf("/"))!==s.path.slice(0,s.path.lastIndexOf("/"))||!id(j.originalId)||!version(j.originalVersion)||!id(j.objectId)||j.objectId===j.originalId||!id(j.parentId)||j.blob!==s.blob||j.sha256!==s.sha256||j.mime!==s.mime||j.bytes!==s.bytes||!Number.isSafeInteger(s.bytes)||s.bytes<0||!r||r.provider!=="drive"||r.intentKey!==j.key||r.originalPath!==s.path||r.originalId!==j.originalId||r.originalVersion!==j.originalVersion||r.path!==j.path||r.parentId!==j.parentId||r.id!==j.objectId||!version(r.version)||r.sourceCommit!==s.commit||r.blob!==s.blob||r.sha256!==s.sha256||r.mime!==s.mime||r.bytes!==s.bytes||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true||r.authority!=="PRIVATE_MIRROR_VERSION"||r.canonSelected!==false)throw Error("V6_MIRROR_VERSION_WITNESS");
  const k=mirrorReceiptKey(j.key),h=header(),old=get(k),next={...r,kind:"VERIFIED_MIRROR_VERSION"};
  const stable=x=>{const v={...x};delete v.sourceCommit;return S.canonical(v);};
  if(old){if(stable(old)!==stable(next))throw Error("V6_MIRROR_VERSION_IMMUTABLE");return true;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_MIRROR_VERSION_READBACK");return true;
 }
 // Observations reserve path history, not ownership or authority to overwrite.
 function pathKey(path){
  if(typeof path!=="string"||!path.startsWith("小說/")||!path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f]/.test(x)))throw Error("V6_MIRROR_PATH");
  const k=io.digest(S.canonical(["V6_MIRROR_PATH_OBSERVED",path]));if(!hex(k))throw Error("V6_MIRROR_PATH_KEY");return k;
 }
 function legacyKey(label,x){const k=io.digest(S.canonical([label,x]));if(!hex(k))throw Error("V6_LEGACY_REPAIR_KEY");return k;}
 function saveLegacyCandidate(report,mime){
  const evidence=v6LegacyRepairEvidence(report,mime),key=legacyKey("V6_LEGACY_REPAIR_CANDIDATE",evidence),next={kind:"LEGACY_REPAIR_CANDIDATE",key,evidence},h=header(),old=get(key);
  if(old){if(S.canonical(old)!==S.canonical(next))throw Error("V6_LEGACY_CANDIDATE_COLLISION");return old;}
  store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=next;s.revision++;return s;});
  if(S.canonical(get(key))!==S.canonical(next))throw Error("V6_LEGACY_CANDIDATE_READBACK");return next;
 }
 function putLegacyDispatch(k,d){
  const j=get(d?.intentKey),c=j&&get(j.candidateKey);
  if(!j||j.operation!=="G2D_LEGACY_REPAIR"||!c||c.kind!=="LEGACY_REPAIR_CANDIDATE"||k!==legacyKey("V6_LEGACY_REPAIR_DISPATCH",j.key)||S.canonical(d)!==S.canonical({kind:"LEGACY_REPAIR_DISPATCH",key:k,intentKey:j.key,candidateKey:c.key}))throw Error("V6_LEGACY_DISPATCH");
  const h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(d))throw Error("V6_LEGACY_DISPATCH_COLLISION");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=d;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(d))throw Error("V6_LEGACY_DISPATCH_READBACK");
 }
 function getLegacyRepairReceipt(path){return get(legacyKey("V6_LEGACY_REPAIR_RECEIPT",legacyKey("V6_LEGACY_REPAIR_INTENT",path)));}
 function recordLegacyRepair(j,c,r){
  const e=c?.evidence,k=legacyKey("V6_LEGACY_REPAIR_INTENT",e?.path),rk=legacyKey("V6_LEGACY_REPAIR_RECEIPT",k),pk=pathKey(e.path),dk=legacyKey("V6_LEGACY_REPAIR_DISPATCH",k);
  if(!e||!j||j.key!==k||j.operation!=="G2D_LEGACY_REPAIR"||!id(j.objectId)||j.objectId===e.originalId||j.candidateKey!==c.key||c.kind!=="LEGACY_REPAIR_CANDIDATE"||legacyKey("V6_LEGACY_REPAIR_CANDIDATE",e)!==c.key||S.canonical(get(k))!==S.canonical(j)||S.canonical(get(c.key))!==S.canonical(c)||S.canonical(get(dk))!==S.canonical({kind:"LEGACY_REPAIR_DISPATCH",key:dk,intentKey:k,candidateKey:c.key})||!r||!version(r.version))throw Error("V6_LEGACY_REPAIR_RECEIPT_INPUT");
  const expected={kind:"VERIFIED_LEGACY_REPAIR",intentKey:k,candidateKey:c.key,path:e.path,id:j.objectId,parentId:e.parentId,version:r.version,originalId:e.originalId,originalPath:e.observedPath,originalVersion:e.originalVersion,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,gitCommit:e.gitCommit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};
  const intent={key:k,operation:"G2D_LEGACY_REPAIR",candidateKey:c.key,path:e.path,name:e.path.split("/").pop(),parentId:e.parentId,originalId:e.originalId,originalVersion:e.originalVersion,originalPath:e.observedPath,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,objectId:j.objectId};
  if(S.canonical(j)!==S.canonical(intent)||S.canonical(r)!==S.canonical(expected))throw Error("V6_LEGACY_REPAIR_RECEIPT_WITNESS");
  const h=header(),old=get(pk),prior=get(rk);
  if(prior)return S.canonical(prior)===S.canonical(r)&&old?.kind==="MIRROR_PATH_OBSERVED"&&old.id===r.id&&old.legacyRepairIntent===k;
  if(!old||old.kind!=="LEGACY_PATH_HINT"||old.path!==e.path||old.objectId!==e.originalId||old.legacyBlob!==e.blob||old.legacyCommit!==e.legacyCommit||old.authority!=="HISTORY_ONLY")return false;
  const next={kind:"MIRROR_PATH_OBSERVED",path:e.path,id:r.id,parentId:e.parentId,version:r.version,blob:e.blob,sha256:e.sha256,bytes:e.bytes,sourceCommit:e.gitCommit,legacyOrigin:{legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId},legacyRepairIntent:k};
  store.transactionKeys(h.state.revision,[pk,rk],s=>{s.rows[pk]=next;s.rows[rk]=r;s.revision++;return s;});
  if(S.canonical(get(pk))!==S.canonical(next)||S.canonical(get(rk))!==S.canonical(r))throw Error("V6_LEGACY_REPAIR_RECEIPT_READBACK");return true;
 }
 function recordLegacyAdoption(s,r,old,g,prior){
  if(!v6LegacyAliasGrantValid(g)||!s||s.provider!=="github"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||g.path!==s.path||g.blob!==s.blob||!old||old.kind!=="LEGACY_PATH_HINT"||old.authority!=="HISTORY_ONLY"||old.path!==s.path||old.objectId!==g.oldId||old.legacyBlob!==s.blob||!blob(old.legacyCommit)||!r||r.provider!=="drive"||r.id!==g.newId||r.path!==s.path||!id(r.parentId)||!version(r.version)||r.blob!==s.blob||r.sha256!==s.sha256||r.bytes!==s.bytes||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.destinationReadbackVerified!==true||r.destinationLocationVerified!==true||!prior||prior.id!==g.oldId||prior.path!==g.oldObservedPath||prior.gitPath!==g.oldGitPath||!id(prior.parentId)||!version(prior.version)||prior.blob!==s.blob||prior.sha256!==s.sha256||prior.bytes!==s.bytes||prior.readbackVerified!==true||prior.locationVerified!==true)throw Error("V6_LEGACY_ALIAS_WITNESS");
  const pk=pathKey(s.path),rk=legacyKey("V6_LEGACY_ALIAS_ADOPTION",s.path),h=header(),current=get(pk),saved=get(rk);
  const receipt={kind:"VERIFIED_LEGACY_ALIAS_ADOPTION",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit,legacyOrigin:{legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId},prior,canonSelected:false,originalPreserved:true};
  const next={kind:"MIRROR_PATH_OBSERVED",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit,legacyOrigin:receipt.legacyOrigin,legacyAliasReceipt:rk};
  if(saved)return S.canonical(saved)===S.canonical(receipt)&&S.canonical(current)===S.canonical(next);
  if(S.canonical(current)!==S.canonical(old)||pk===rk)return false;
  store.transactionKeys(h.state.revision,[pk,rk],state=>{state.rows[pk]=next;state.rows[rk]=receipt;state.revision++;return state;});
  if(S.canonical(get(pk))!==S.canonical(next)||S.canonical(get(rk))!==S.canonical(receipt))throw Error("V6_LEGACY_ALIAS_READBACK");
  return true;
 }
 function mirrorPathKnown(path){
  const k=pathKey(path),known=get(k);
  if(known&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path))throw Error("V6_MIRROR_PATH_COLLISION");
  return known||null;
 }
 // Capacity-only historical receipts, never placement or publication authority.
 function mirrorCapacityReceipts(){
  const h=header(),all=store.loadFromHeader(h);
  if(!all||all.state.revision!==h.state.revision)throw Error("V6_CAPACITY_RECEIPT_RACE");
  return Object.entries(all.state.rows).filter(([k,v])=>v?.kind==="MIRROR_PATH_OBSERVED"&&k===pathKey(v.path)).map(([,v])=>v);
 }
 function mirrorPathHistory(path){
  const k=pathKey(path),h=header(),known=get(k);
  if(known){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path)throw Error("V6_MIRROR_PATH_COLLISION");return known;}
  // Compatibility with pre-index V6 intents. Absence is not established by a
  // missing new-format key; scan immutable legacy rows before first creation.
  const all=store.load();if(!all||all.state.revision!==h.state.revision)throw Error("V6_MIRROR_HISTORY_RACE");
  const claims=[];
  for(const v of Object.values(all.state.rows)){
   if(v&&id(v.objectId)&&id(v.parentId)&&hex(v.sha256)&&(v.path===path||v.operation==="G2D_VERSION_CREATE"&&v.originalPath===path)){
    // A private adjacent version refers to the original ID only when
    // queried for its original path, never when queried for its own path.
    const adjacent=v.operation==="G2D_VERSION_CREATE"&&v.originalPath===path;
    claims.push({objectId:adjacent?v.originalId:v.objectId,parentId:v.parentId,intentKey:v.key,adjacent});
    if(claims.length>64)return {kind:"MIRROR_HISTORY_CONFLICT",path,reason:"CLAIM_LIMIT"};
   }
  }
  if(!claims.length)return null;
  if(claims.some(v=>!id(v.objectId)||!hex(v.intentKey)||v.objectId!==claims[0].objectId||v.parentId!==claims[0].parentId))return {kind:"MIRROR_HISTORY_CONFLICT",path,reason:"MULTIPLE_IDENTITIES"};
  return {kind:"LEGACY_MIRROR_INTENT",path,objectId:claims[0].objectId,parentId:claims[0].parentId,intentKey:claims[0].intentKey,claims};
 }
 function rememberMirrorPath(s,r){
  const k=pathKey(s.path);
  if(!s||s.provider!=="github"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||!r||r.provider!=="drive"||r.path!==s.path||!id(r.id)||!id(r.parentId)||!version(r.version)||r.blob!==s.blob||r.sha256!==s.sha256||r.bytes!==s.bytes||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true)throw Error("V6_MIRROR_PATH_WITNESS");
  const h=header(),old=get(k),next={kind:"MIRROR_PATH_OBSERVED",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit};
  if(old){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind)||old.path!==next.path)throw Error("V6_MIRROR_PATH_COLLISION");if(old.kind===next.kind)return old.id===r.id&&old.parentId===r.parentId;if(old.objectId!==r.id||old.legacyBlob!==s.blob||old.authority!=="HISTORY_ONLY")return false;next.legacyOrigin={legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId};}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_MIRROR_PATH_READBACK");return true;
 }
 // Import only one legacy historical claim per step. It can block unsafe
 // creation but never proves exact placement or grants publication rights.
 function rememberLegacyHint(plan,row){
  if(freshAuthorization())throw Error("V6_FRESH_LEGACY_ACTIVE_HINT_FORBIDDEN");
  if(!plan||plan.authority!=="READ_ONLY_MIGRATION_PLAN"||!blob(plan.legacyCommit)||!blob(plan.currentCommit)||!row||row.authority!=="MIGRATION_EVIDENCE_ONLY"||!blob(row.legacyBlob)||!id(row.legacyDriveId)||!Array.isArray(plan.rows)||!plan.rows.includes(row)||row.status==="LEGACY_EXCLUDED_REVIEW")throw Error("V6_LEGACY_HINT");
  const k=pathKey(row.path),h=header(),old=get(k);
  if(old){if(old.path!==row.path||!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind))throw Error("V6_MIRROR_PATH_COLLISION");return true;}
  const next={kind:"LEGACY_PATH_HINT",path:row.path,legacyCommit:plan.legacyCommit,legacyBlob:row.legacyBlob,objectId:row.legacyDriveId,authority:"HISTORY_ONLY"};
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_LEGACY_HINT_READBACK");return true;
 }
 // Fixed private V3 index snapshot -> bounded atomic history-only imports.
 // Cursor and imported hints commit together; no public writes, no adoption.
 // The old mirror remains intact. A freshly installed, independently sealed
 // mirror may rebuild from Git instead of adopting foreign Drive IDs.
 // The immutable private snapshot is the detached history; no old ID becomes
 // an active location claim in this target. Authorize only on an empty journal.
 const freshKey=()=>legacyKey("V6_FRESH_MIRROR_MIGRATION",seal);
 function freshBindingOK(x){
  return !!(x&&x.mode==="FRESH_MIRROR_REBUILD"&&x.ownerApproved===true&&x.writerId===b.writerId&&x.rootId===b.rootId&&x.mirrorId===b.mirrorId&&x.journalFolderId===b.journalFolderId&&b.isolated===true&&id(x.fileId)&&id(x.folderId)&&new Set([x.fileId,x.folderId,b.rootId,b.mirrorId,b.journalFolderId]).size===5&&hex(x.digest)&&blob(x.sourceCommit)&&Number.isSafeInteger(x.total)&&x.total>0&&x.total<=50000&&Number.isSafeInteger(x.bytes)&&x.bytes>=2&&x.bytes<=8*1024*1024);
 }
 function freshAuthorization(){return get(freshKey());}
 function authorizeFreshLegacy(binding){
  if(!freshBindingOK(binding))throw Error("V6_FRESH_LEGACY_BINDING");
  const k=freshKey(),h=header(),next={kind:"FRESH_MIRROR_MIGRATION",binding,authority:"DETACHED_HISTORY_ONLY"},prior=get(k);
  if(prior){if(S.canonical(prior)!==S.canonical(next))throw Error("V6_FRESH_LEGACY_CONFLICT");return true;}
  const all=store.load();
  if(!all||all.state.revision!==h.state.revision||h.state.revision!==0||Object.keys(all.state.rows).length||Object.keys(all.state.receipts||{}).length)throw Error("V6_FRESH_LEGACY_NONEMPTY_JOURNAL");
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_FRESH_LEGACY_AUTH_READBACK");return true;
 }
 function legacyMode(binding){
  const auth=freshAuthorization();
  if(!auth){if(binding?.mode!==undefined)throw Error("V6_FRESH_LEGACY_UNAUTHORIZED");return "BOUND_HISTORY";}
  if(!freshBindingOK(binding)||auth.kind!=="FRESH_MIRROR_MIGRATION"||auth.authority!=="DETACHED_HISTORY_ONLY"||S.canonical(auth.binding)!==S.canonical(binding))throw Error("V6_FRESH_LEGACY_UNAUTHORIZED");
  return "FRESH_MIRROR_REBUILD";
 }
 function importLegacyBatch(snapshot,limit=32,binding){
  if(!snapshot||!hex(snapshot.digest)||typeof snapshot.text!=="string"||snapshot.text.length>8000000||io.digest(snapshot.text)!==snapshot.digest||!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_SNAPSHOT");
  const mode=legacyMode(binding),detached=mode==="FRESH_MIRROR_REBUILD";
  const ix=JSON.parse(snapshot.text);
  if(!ix||ix.schema!==1||ix.repository!=="Secileya/Novel"||!blob(ix.source_commit)||!Array.isArray(ix.entries)||ix.entries.length>50000)throw Error("V6_LEGACY_INDEX");
  if(detached&&(binding.digest!==snapshot.digest||binding.sourceCommit!==ix.source_commit||binding.total!==ix.entries.length))throw Error("V6_FRESH_LEGACY_SNAPSHOT_PIN");
  const seen=new Set(),entries=ix.entries;
  for(const e of entries){
   if(!e||typeof e.path!=="string"||!e.path||seen.has(e.path)||!blob(e.git_blob_sha)||!["VERIFIED_DRIVE","DRIVE_MAPPING_PENDING","EXCLUDED_DERIVED_OR_HISTORY"].includes(e.status)||e.drive_id!==null&&!id(e.drive_id)||e.status==="VERIFIED_DRIVE"&&!id(e.drive_id))throw Error("V6_LEGACY_ROW");
   seen.add(e.path);
  }
  const progressKey=io.digest(S.canonical(detached?["V6_DETACHED_LEGACY_IMPORT",seal,snapshot.digest]:["V6_LEGACY_IMPORT",snapshot.digest]));
  if(!hex(progressKey))throw Error("V6_LEGACY_IMPORT_KEY");
  const old=get(progressKey),h=header(),total=entries.length;
  if(old&&(old.kind!=="LEGACY_IMPORT_PROGRESS"||old.digest!==snapshot.digest||old.sourceCommit!==ix.source_commit||old.total!==total||!Number.isSafeInteger(old.next)||old.next<0||old.next>total||!Number.isSafeInteger(old.imported)||!Number.isSafeInteger(old.skipped)||old.imported+old.skipped!==old.next))throw Error("V6_LEGACY_IMPORT_CURSOR");
  if(old&&old.authority!==(detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY"))throw Error("V6_LEGACY_IMPORT_MODE");
  // Detached history validates every row above but never creates per-path
  // hints. Commit its single receipt atomically, without redownloading an
  // entire immutable index for each 128 historical records.
  const start=old?old.next:0,end=detached?total:Math.min(start+limit,total);
  if(old&&start===total)return old;
  const hints=[],keys=[progressKey];let detachedCount=0;
  for(const e of entries.slice(start,end)){
   if(e.status==="EXCLUDED_DERIVED_OR_HISTORY"||!id(e.drive_id)||!e.path.startsWith("小說/"))continue;
   if(detached){detachedCount++;continue;}
   const k=pathKey(e.path);if(keys.includes(k))throw Error("V6_LEGACY_IMPORT_COLLISION");keys.push(k);
   hints.push([k,{kind:"LEGACY_PATH_HINT",path:e.path,legacyCommit:ix.source_commit,legacyBlob:e.git_blob_sha,objectId:e.drive_id,authority:"HISTORY_ONLY"}]);
  }
  const accounted=hints.length+detachedCount;
  const next={kind:"LEGACY_IMPORT_PROGRESS",digest:snapshot.digest,sourceCommit:ix.source_commit,total,next:end,imported:(old?old.imported:0)+accounted,skipped:(old?old.skipped:0)+end-start-accounted,complete:end===total,authority:detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY",...(detached?{historyPreservedInSnapshot:true,activeLocationHints:0}:{})};
  store.transactionKeys(h.state.revision,keys,state=>{
   if(S.canonical(state.rows[progressKey]||null)!==S.canonical(old))throw Error("V6_LEGACY_IMPORT_CAS");
   for(const [k,v] of hints){const prior=state.rows[k];if(prior&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(prior.kind)||prior.path!==v.path))throw Error("V6_LEGACY_IMPORT_PATH_COLLISION");if(!prior)state.rows[k]=v;}
   state.rows[progressKey]=next;state.revision++;return state;
  });
  const read=store.loadKeys(keys);
  if(!read||S.canonical(read.state.rows[progressKey])!==S.canonical(next)||hints.some(([k,v])=>!read.state.rows[k]||read.state.rows[k].path!==v.path))throw Error("V6_LEGACY_IMPORT_READBACK");
  return next;
 }
 function legacyImportReceipt(binding){
  if(!binding||binding.writerId!==b.writerId||binding.ownerApproved!==true||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId||!hex(binding.digest)||!blob(binding.sourceCommit)||!Number.isSafeInteger(binding.total)||binding.total<1||binding.total>50000)return false;
  let mode;try{mode=legacyMode(binding);}catch(e){return false;}
  const detached=mode==="FRESH_MIRROR_REBUILD",k=io.digest(S.canonical(detached?["V6_DETACHED_LEGACY_IMPORT",seal,binding.digest]:["V6_LEGACY_IMPORT",binding.digest])),r=get(k);
  return (r&&r.kind==="LEGACY_IMPORT_PROGRESS"&&r.authority===(detached?"DETACHED_HISTORY_ONLY":"HISTORY_ONLY")&&(!detached||r.historyPreservedInSnapshot===true&&r.activeLocationHints===0)&&r.digest===binding.digest&&r.sourceCommit===binding.sourceCommit&&r.total===binding.total&&r.next===r.total&&r.complete===true&&Number.isSafeInteger(r.imported)&&r.imported>=0&&Number.isSafeInteger(r.skipped)&&r.skipped>=0&&r.imported+r.skipped===r.total)?r:null;
 }
 function legacyImportComplete(binding){return !!legacyImportReceipt(binding);}
 // Stable GitHub reading paths have a distinct baseline and recoverable intent.
 function readingKey(path){
  if(typeof path!=="string"||!/^小說\/(?:[^/]+\/)+衍生閱讀\/(?:[^/]+\.txt(?:\.vol-[a-f0-9]{64}-[0-9]{3})?\.md|00_閱讀目錄\.md)$/i.test(path)||path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||/[\\\u0000-\u001f\u007f]/.test(x)))throw Error("V6_GIT_READING_PATH");
  const k=io.digest(S.canonical(["V6_GIT_READING_STATE",path]));if(!hex(k))throw Error("V6_GIT_READING_KEY");return k;
 }
 function getGitReading(path){const v=get(readingKey(path));if(v&&(!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(v.kind)||v.path!==path))throw Error("V6_GIT_READING_STATE");return v;}
 function getGitReadingMany(paths){
  if(!Array.isArray(paths)||paths.length>501||new Set(paths).size!==paths.length)throw Error("V6_GIT_READING_BATCH");
  const keys=paths.map(readingKey),h=header(),r=store.loadKeys(keys);
  if(!r||r.state.revision!==h.state.revision)throw Error("V6_GIT_READING_BATCH_CAS");
  return paths.map((p,i)=>{const v=r.state.rows[keys[i]]||null;if(v&&(!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(v.kind)||v.path!==p))throw Error("V6_GIT_READING_STATE");return v;});
 }
 function saveGitReading(next,previous){
  const k=readingKey(next.path),h=header(),old=get(k);
  const R=(typeof createV6GithubReading==="function"?createV6GithubReading:require("./reading.js").createV6GithubReading)(),catalog=next.kind==="GITHUB_READING_INDEX_STATE",entry=!catalog&&R.targetPath(next.sourcePath),volume=!catalog&&next.volume!==undefined;
  if(catalog?next.path!==R.folderIndexPath(next.sourcePath)||next.volume!==undefined||next.volumeRefs!==undefined:!entry||entry===next.sourcePath||next.path!==(volume?R.volumePath(next.sourcePath,next.volume.generation,next.volume.number):entry))throw Error("V6_GIT_READING_WITNESS_PATH");
  if(volume&&(next.previousBlob!==null||next.volumeRefs!==undefined)||next.volumeRefs!==undefined&&(!Array.isArray(next.volumeRefs)||next.volumeRefs.length<1||next.volumeRefs.length>R.MAX_PAGES||next.volumeRefs.some((v,i)=>!v||v.path!==R.volumePath(next.sourcePath,v.generation,i+1)||v.generation!==next.volumeRefs[0].generation||!blob(v.blob)||!hex(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>R.PAGE)))throw Error("V6_GIT_READING_VOLUME_WITNESS");
  if(S.canonical(old)!==S.canonical(previous||null)||!["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(next.kind)||next.authority!=="DERIVED_ONLY"||typeof next.sourcePath!=="string"||!blob(next.sourceBlob)||!blob(next.desiredBlob)||!hex(next.sha256)||!blob(next.expectedHead)||!Number.isSafeInteger(next.bytes)||next.bytes<1||next.bytes>400*1024||!["PENDING","VERIFIED"].includes(next.phase)||next.previousBlob!==null&&!blob(next.previousBlob)||next.phase==="VERIFIED"&&!blob(next.commit))throw Error("V6_GIT_READING_WITNESS");
  if(next.renderPin!==undefined&&(catalog||!hex(next.renderPin)))throw Error("V6_GIT_READING_RENDER_PIN");
  if(next.phase==="PENDING"){
   if(old&&(volume||old.kind!==next.kind||old.phase!=="VERIFIED"||old.sourcePath!==next.sourcePath||old.desiredBlob!==next.previousBlob)||!old&&next.previousBlob!==null)throw Error("V6_GIT_READING_PREDECESSOR");
  }else{
   const stable=x=>{const z={...x};delete z.phase;delete z.commit;return S.canonical(z);};
   if(!old||old.phase!=="PENDING"||stable(old)!==stable(next))throw Error("V6_GIT_READING_INTENT");
  }
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_GIT_READING_READBACK");return true;
 }
 // Exact same verified content can be re-attested after a full render.
 // This cannot replace a source/destination blob or the original receipt.
 function attestGitReadingRender(previous,renderPin){
  const h=header(),k=readingKey(previous.path),old=get(k);
  if(!old||old.kind!=="GITHUB_READING_STATE"||old.phase!=="VERIFIED"||old.volume!==undefined||!hex(renderPin)||S.canonical(old)!==S.canonical(previous))throw Error("V6_GIT_READING_RENDER_ATTESTATION");
  if(old.renderPin===renderPin)return true;
  const next={...old,renderPin};
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_GIT_READING_RENDER_ATTESTATION_READBACK");return true;
 }
 function binaryKey(s){
  if(!s||s.status!=="PRIVATE_VERIFIED"||!["PRIVATE_STAGE_ONLY","PRIVATE_UNCLASSIFIED_ONLY"].includes(s.authority)||!id(s.sourceId)||!version(s.sourceVersion)||!["RAW","NATIVE_DOCX"].includes(s.representation)||!id(s.objectId)||s.objectId===s.sourceId||!version(s.destinationVersion)||!hex(s.key)||!hex(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string")throw Error("V6_BINARY_STAGE_IDENTITY");
  const k=io.digest(S.canonical(["V6_BINARY_AUDIT_V1",s.key,s.objectId,s.destinationVersion,s.sha256]));
  if(!hex(k))throw Error("V6_BINARY_AUDIT_KEY");return k;
 }
 function getBinaryAudit(s){
  const k=binaryKey(s),v=get(k);if(v&&(v.kind!=="BINARY_PRIVATE_DIAGNOSTIC"||v.key!==k||v.stageKey!==s.key||v.objectId!==s.objectId||v.destinationVersion!==s.destinationVersion||v.sourceId!==s.sourceId||v.sourceVersion!==s.sourceVersion||v.report?.sha256!==s.sha256||v.report?.bytes!==s.bytes||v.report?.mime!==s.mime))throw Error("V6_BINARY_AUDIT_RECORD");return v;
 }
 function saveBinaryAudit(s,report){
  const k=binaryKey(s),h=header(),old=getBinaryAudit(s);
  if(!report||report.schema!==1||report.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||report.complete!==false||report.sha256!==s.sha256||report.bytes!==s.bytes||report.mime!==s.mime||typeof report.status!=="string"||!/^(OFFICE_PACKAGE_[A-Z_]+|IMAGE_SIGNATURE_[A-Z_]+|BINARY_FORMAT_REVIEW)$/.test(report.status)||S.canonical(report).length>131072)throw Error("V6_BINARY_AUDIT_WITNESS");
  const v={kind:"BINARY_PRIVATE_DIAGNOSTIC",key:k,stageKey:s.key,objectId:s.objectId,destinationVersion:s.destinationVersion,sourceId:s.sourceId,sourceVersion:s.sourceVersion,report};
  if(old){if(S.canonical(old)!==S.canonical(v))throw Error("V6_BINARY_AUDIT_IMMUTABLE");return old;}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=v;state.revision++;return state;});
  if(S.canonical(getBinaryAudit(s))!==S.canonical(v))throw Error("V6_BINARY_AUDIT_READBACK");return v;
 }

 function familyPlanKey04(tree,index){if(!blob(tree)||!blob(index))throw Error("V6_FAMILY_PLAN_PIN");return legacyKey("V6_FAMILY_PLAN_04",[tree,index]);}
 function getFamilyPlan04(tree,index){const r=get(familyPlanKey04(tree,index));if(!r)return null;if(r.kind!=="FAMILY_GENERATION_PLAN"||r.plan.familyTree!==tree||r.plan.indexBlob!==index)throw Error("V6_FAMILY_PLAN_COLLISION");return r.plan;}
 function recordFamilyPlan04(plan){
  const k=familyPlanKey04(plan.familyTree,plan.indexBlob),h=header(),old=get(k),v={kind:"FAMILY_GENERATION_PLAN",plan};
  if(plan.status!=="FAMILY_GIT_GENERATION_VERIFIED"||plan.destinationVerified!==false||plan.releaseAuthorized!==false||!hex(plan.generation)||!Array.isArray(plan.files))throw Error("V6_FAMILY_PLAN_WITNESS");
  if(old){if(S.canonical(old)!==S.canonical(v))throw Error("V6_FAMILY_PLAN_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_FAMILY_PLAN_READBACK");
 }
 function familyReceiptKey04(g){return legacyKey("V6_FAMILY_RECEIPT_04",[g.generation,g.path]);}
 function getFamilyReceipts04(plan){
  const gs=plan.files.map(f=>v6FamilyGrant04(plan,f,plan.head)),keys=gs.map(familyReceiptKey04),h=header(),r=store.loadKeys(keys);
  if(!r||r.state.revision!==h.state.revision)throw Error("V6_FAMILY_RECEIPT_CAS");
  return keys.map(k=>r.state.rows[k]||null);
 }
 function recordFamilyReceipt04(g,r){
  if(!v6FamilyReceiptMatches04(g,r))throw Error("V6_FAMILY_RECEIPT_WITNESS");
  const j=get(r.intentKey);if(!j||j.operation!=="FAMILY_GENERATION_CREATE"||j.objectId!==r.id||j.parentId!==r.parentId||j.path!==r.path||j.generation!==r.generation||j.sourcePath!==r.sourcePath||j.sha256!==r.sha256||j.blob!==r.blob||j.bytes!==r.bytes)throw Error("V6_FAMILY_RECEIPT_INTENT");
  const k=familyReceiptKey04(g),h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(r))throw Error("V6_FAMILY_RECEIPT_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=r;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(r))throw Error("V6_FAMILY_RECEIPT_READBACK");
 }
 function privateProjectReceiptKey09(k){return legacyKey("V6_PRIVATE_PROJECT_RECEIPT_09",[k]);}
 function getPrivateProjectReceipt09(k){return get(privateProjectReceiptKey09(k));}
 function recordPrivateProjectReceipt09(g,r){
  if(!v6PrivateProjectReceipt09(g,r))throw Error("V6_PRIVATE_PROJECT_RECEIPT");
  const intent=get(r.intentKey);if(!intent||intent.operation!=="PRIVATE_PROJECT_CREATE_09"||intent.objectId!==r.id||intent.parentId!==r.parentId||Object.keys(g).some(k=>intent[k]!==g[k]))throw Error("V6_PRIVATE_PROJECT_INTENT");
  const k=privateProjectReceiptKey09(r.intentKey),h=header(),old=get(k);if(old){if(S.canonical(old)!==S.canonical(r))throw Error("V6_PRIVATE_PROJECT_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=r;s.revision++;return s;});if(S.canonical(get(k))!==S.canonical(r))throw Error("V6_PRIVATE_PROJECT_READBACK");
 }
 if(familyOnly)return {lock,get,put,getFamilyPlan04,recordFamilyPlan04,getFamilyReceipts04,recordFamilyReceipt04,isHeld:()=>held};
 return {getPrivateProjectReceipt09,recordPrivateProjectReceipt09,getFamilyPlan04,recordFamilyPlan04,getFamilyReceipts04,recordFamilyReceipt04,lock,get,put,getBaseline,recordBaseline,getConflict,recordConflict,getMirrorVersion,recordMirrorVersion,saveLegacyCandidate,putLegacyDispatch,getLegacyRepairReceipt,recordLegacyRepair,recordLegacyAdoption,mirrorPathKnown,mirrorPathHistory,mirrorCapacityReceipts,rememberMirrorPath,rememberLegacyHint,authorizeFreshLegacy,importLegacyBatch,legacyImportReceipt,legacyImportComplete,getGitReading,getGitReadingMany,saveGitReading,attestGitReadingRender,getBinaryAudit,saveBinaryAudit,isHeld:()=>held};
}

function runV6PlacementJournalTests(make,S){
 const out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const digest=s=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],isolated:true,allowInitialize:true},key="a".repeat(64),j={key,path:"小說/作品/章節",name:"章節",parentId:"parent",objectId:"reserved"};
 function fixture(){let f={objects:new Map(),heads:new Map(),seq:0};f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>f.objects.get(id)};f.j=make(S,f.io,b);return f;}
 test("folder intent persisted",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return f.j.get(key).objectId==="reserved";});});
 test("blob intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{...j,sha256:key});return f.j.get(key).sha256===key;});});
 test("Git intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{key,path:"小說/作品/原稿.txt",sha256:key,sourceId:"source",sourceVersion:"2",representation:"RAW"});return f.j.get(key).sourceId==="source";});});
 test("cannot change reserved ID",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return fail(()=>f.j.put(key,{...j,objectId:"new"}));});});
 test("resume same durable intent",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));let next=make(S,f.io,{...b,allowInitialize:false});return next.lock(()=>next.get(key).objectId==="reserved");});
 test("missing pointer stops",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));f.heads.delete("v6_placement_intents");return fail(()=>f.j.lock(()=>{}));});
 test("changed anchor stops",()=>{let f=fixture();f.j.lock(()=>{});return fail(()=>make(S,f.io,{...b,anchor:[{id:"other",name:"x"},{id:"mirror",name:"小說"}]}).lock(()=>{}));});
 test("no writes without lock",()=>fail(()=>fixture().j.put(key,j)));
 const s={sourceId:"source",sourceVersion:"2",representation:"RAW",path:"小說/作品/原稿.txt",mime:"text/plain",sha256:key,bytes:3,objectId:"stage",destinationVersion:"1",key:"b".repeat(64)};
 const claim={sourceId:s.sourceId,representation:s.representation,path:s.path,conflict:false,parallelPathApproved:true};
 const receipt={path:s.path,commit:"c".repeat(40),blob:"d".repeat(40),sha256:key,bytes:3,destinationLocationVerified:true,destinationReadbackVerified:true};
 const intent={key:"e".repeat(64),path:s.path,sha256:key,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,operation:"CREATE",expectedBlob:null};
 test("baseline requires verified placement and durable intent",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordBaseline(s,receipt,intent,null,claim)));});
 test("baseline readback and reopen preserve exact previous blob",()=>{let f=fixture();f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);});const reopen=make(S,f.io,{...b,allowInitialize:false});return reopen.lock(()=>reopen.getBaseline(s).blob===receipt.blob&&reopen.getBaseline(s).sourceVersion==="2");});
 test("same version cannot silently change bytes",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);return fail(()=>f.j.recordBaseline({...s,sha256:"f".repeat(64)},{...receipt,sha256:"f".repeat(64)},null,f.j.getBaseline(s),{...claim,adoptionApproved:true}));});});
 test("new version requires exact previous baseline",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(intent.key,intent);f.j.recordBaseline(s,receipt,intent,null,claim);const next={...s,sourceVersion:"3",sha256:"f".repeat(64)},r={...receipt,sha256:next.sha256,blob:"f".repeat(40)},i={...intent,key:"1".repeat(64),sourceVersion:"3",sha256:next.sha256,operation:"UPDATE",expectedBlob:receipt.blob};f.j.put(i.key,i);return fail(()=>f.j.recordBaseline(next,r,i,null,claim))&&f.j.recordBaseline(next,r,i,f.j.getBaseline(s),claim)&&f.j.getBaseline(s).sourceVersion==="3";});});
 test("no coincidental existing file adoption without explicit claim",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordBaseline(s,receipt,null,null,claim))&&f.j.recordBaseline(s,receipt,null,null,{...claim,adoptionApproved:true}));});
 const cp="小說/作品/原稿_Drive異版_v2_aaaaaaaaaaaaaaaaaaaaaaaa.txt",ci={...intent,key:"9".repeat(64),operation:"CONFLICT_CREATE",path:cp,originalPath:s.path,originalBlob:receipt.blob},cc={...claim,path:cp,originalPath:s.path,conflictArchiveApproved:true},cr={...receipt,path:cp,originalPath:s.path,originalBlob:receipt.blob,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false};
 test("conflict receipt requires durable intent",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.recordConflict(s,cr,ci,cc)));});
 test("conflict receipt survives reopening without changing baseline",()=>{let f=fixture();f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);});const reopen=make(S,f.io,{...b,allowInitialize:false});return reopen.lock(()=>reopen.getConflict(ci.key).path===cp&&reopen.getBaseline(s)===null);});
 test("later unrelated commit does not replace first conflict receipt",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);return f.j.recordConflict(s,{...cr,commit:"f".repeat(40)},ci,cc)&&f.j.getConflict(ci.key).commit===cr.commit;});});
 test("changed conflict bytes or Canon selection rejected",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(ci.key,ci);f.j.recordConflict(s,cr,ci,cc);return fail(()=>f.j.recordConflict(s,{...cr,blob:"1".repeat(40)},ci,cc))&&fail(()=>f.j.recordConflict(s,{...cr,canonSelected:true},ci,cc));});});
 const gs={provider:"github",repository:"Secileya/Novel",branch:"main",path:s.path,commit:receipt.commit,blob:receipt.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes},gp=s.path.replace(/\.txt$/,"_GitHub版本_"+gs.blob+".txt"),gi={key:"2".repeat(64),operation:"G2D_VERSION_CREATE",path:gp,originalPath:gs.path,originalId:"old",originalVersion:"1",objectId:"new",parentId:"parent",name:gp.split("/").pop(),sha256:gs.sha256,blob:gs.blob,mime:gs.mime,bytes:gs.bytes},gr={provider:"drive",id:"new",version:"1",parentId:"parent",path:gp,originalPath:gs.path,originalId:"old",originalVersion:"1",sourceCommit:gs.commit,blob:gs.blob,sha256:gs.sha256,mime:gs.mime,bytes:gs.bytes,intentKey:gi.key,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false,destinationReadbackVerified:true,destinationLocationVerified:true};
 test("mirror version requires durable intent and survives reopening",()=>{let f=fixture();f.j.lock(()=>{if(!fail(()=>f.j.recordMirrorVersion(gs,gr,gi)))throw Error("intent");f.j.put(gi.key,gi);f.j.recordMirrorVersion(gs,gr,gi);});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.getMirrorVersion(gi.key).id==="new"&&re.getBaseline(s)===null);});
 test("mirror version receipt immutable except later same blob source commit",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);f.j.recordMirrorVersion(gs,gr,gi);let newer={...gs,commit:"9".repeat(40)};return f.j.recordMirrorVersion(newer,{...gr,sourceCommit:newer.commit},gi)&&f.j.getMirrorVersion(gi.key).sourceCommit===gs.commit&&fail(()=>f.j.recordMirrorVersion(gs,{...gr,version:"2"},gi));});});
 const observed={...gr,path:gs.path,id:"old",parentId:"parent"};
 test("alias rebind atomic receipt retains historical ID and survives restart",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]},g={approved:true,path:gs.path,oldObservedPath:"小說/作品/原件.txt",oldGitPath:"小說/作品/原件.md",oldId:"old",newId:"new",blob:gs.blob},r={...observed,id:"new"},prior={id:"old",path:g.oldObservedPath,gitPath:g.oldGitPath,parentId:"other",version:"1",blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,readbackVerified:true,locationVerified:true};f.j.lock(()=>{f.j.rememberLegacyHint(plan,row);const old=f.j.mirrorPathKnown(gs.path);if(!f.j.recordLegacyAdoption(gs,r,old,g,prior)||!f.j.recordLegacyAdoption(gs,r,old,g,prior)||!fail(()=>f.j.recordLegacyAdoption(gs,r,old,g,{...prior,locationVerified:false})))throw Error("alias");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const x=re.mirrorPathKnown(gs.path);return x.id==="new"&&x.legacyOrigin.objectId==="old"&&re.get(x.legacyAliasReceipt).prior.id==="old"&&!re.rememberMirrorPath(gs,observed);});});
 test("exact observation survives new blob and restart",()=>{let f=fixture();f.j.lock(()=>f.j.rememberMirrorPath(gs,observed));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.mirrorPathHistory(gs.path).blob===gs.blob&&re.mirrorPathHistory("小說/作品/新稿.txt")===null);});
 test("history rejects incompatible original identities regardless of row order",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);const j={key:"7".repeat(64),path:gs.path,parentId:"other",name:gs.path.split("/").pop(),objectId:"foreign",sha256:gs.sha256,dispatchProtocol:2};f.j.put(j.key,j);return f.j.mirrorPathHistory(gs.path).kind==="MIRROR_HISTORY_CONFLICT";});});
 test("adjacent history retains separate exact file identity",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);const h=f.j.mirrorPathHistory(gi.path),o=f.j.mirrorPathHistory(gs.path);return h.objectId===gi.objectId&&h.claims[0].adjacent===false&&o.objectId===gi.originalId&&o.claims[0].adjacent===true;});});
 test("observed parent cannot be silently rebound by journal",()=>{let f=fixture();return f.j.lock(()=>f.j.rememberMirrorPath(gs,observed)&&!f.j.rememberMirrorPath(gs,{...observed,parentId:"newParent"}));});
 test("legacy adjacent intent protects original path across blob changes",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(gi.key,gi);return f.j.mirrorPathHistory(gs.path).objectId==="old";});});
 test("unverified observation cannot reserve path",()=>{let f=fixture();return f.j.lock(()=>fail(()=>f.j.rememberMirrorPath(gs,{...observed,destinationReadbackVerified:false})));});
 test("legacy path hint blocks recreation but requires real observation to adopt",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&f.j.mirrorPathHistory(gs.path).kind==="LEGACY_PATH_HINT"&&f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathHistory(gs.path).kind==="MIRROR_PATH_OBSERVED");});
 test("legacy hint cannot be replaced by same bytes at different ID",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&!f.j.rememberMirrorPath(gs,{...observed,id:"other"})&&f.j.mirrorPathKnown(gs.path).kind==="LEGACY_PATH_HINT");});
 test("legacy hint cannot silently adopt changed blob",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:"f".repeat(40),status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&!f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathKnown(gs.path).legacyBlob===row.legacyBlob);});
 test("adoption retains historical origin and rejects subsequent different ID",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]};return f.j.lock(()=>f.j.rememberLegacyHint(plan,row)&&f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathKnown(gs.path).legacyOrigin.objectId==="old"&&!f.j.rememberMirrorPath(gs,{...observed,id:"other"}));});
 test("legacy repair durable candidate dispatch and atomic path receipt",()=>{let f=fixture(),path=gs.path,wrong="小說/別處/原稿.txt",row={path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"},plan={authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[row]},report={authority:"PRIVATE_LEGACY_REVIEW_ONLY",status:"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE",freshByteReadback:true,comparison:"EXACT_RAW_BYTES",adoptionApproved:false,repairApproved:false,path,observedPath:wrong,gitCommit:gs.commit,legacyCommit:gs.commit,legacyBlob:gs.blob,objectId:"old",expectedParentId:"parent",git:{blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes},drive:{id:"old",parentId:"origin",version:"1",sha256:gs.sha256,bytes:gs.bytes}};
  let receipt,candidate;f.j.lock(()=>{f.j.rememberLegacyHint(plan,row);candidate=f.j.saveLegacyCandidate(report,gs.mime);const key=f.io.digest(S.canonical(["V6_LEGACY_REPAIR_INTENT",path])),j={key,operation:"G2D_LEGACY_REPAIR",candidateKey:candidate.key,path,name:path.split("/").pop(),parentId:"parent",originalId:"old",originalVersion:"1",originalPath:wrong,blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,mime:gs.mime,objectId:"repair"};f.j.put(key,j);receipt={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey:candidate.key,path,id:"repair",parentId:"parent",version:"1",originalId:"old",originalPath:wrong,originalVersion:"1",blob:gs.blob,sha256:gs.sha256,bytes:gs.bytes,mime:gs.mime,gitCommit:gs.commit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};if(!fail(()=>f.j.recordLegacyRepair(j,candidate,receipt)))throw Error("missing dispatch accepted");const dk=f.io.digest(S.canonical(["V6_LEGACY_REPAIR_DISPATCH",key]));f.j.putLegacyDispatch(dk,{kind:"LEGACY_REPAIR_DISPATCH",key:dk,intentKey:key,candidateKey:candidate.key});if(!f.j.recordLegacyRepair(j,candidate,receipt)||!f.j.recordLegacyRepair(j,candidate,receipt))throw Error("repair receipt");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.getLegacyRepairReceipt(path).id==="repair"&&re.mirrorPathKnown(path).legacyOrigin.objectId==="old"&&re.mirrorPathKnown(path).id==="repair"&&re.get(candidate.key).evidence.originalId==="old");});
 test("unbound legacy hint rejected",()=>{let f=fixture(),row={path:gs.path,legacyDriveId:"old",legacyBlob:gs.blob,status:"LEGACY_WRONG_LOCATION",authority:"MIGRATION_EVIDENCE_ONLY"};return f.j.lock(()=>fail(()=>f.j.rememberLegacyHint({authority:"READ_ONLY_MIGRATION_PLAN",legacyCommit:gs.commit,currentCommit:gs.commit,rows:[]},row)));});
 const legacyEntries=Array.from({length:5276},(_,i)=>({path:"小說/合成作品/"+String(i).padStart(4,"0")+".txt",git_blob_sha:gs.blob,drive_id:i<5026?"item"+i:null,status:i<5026?"VERIFIED_DRIVE":i<5063?"DRIVE_MAPPING_PENDING":"EXCLUDED_DERIVED_OR_HISTORY"}));
 function snapshot(entries=legacyEntries){const text=JSON.stringify({schema:1,repository:"Secileya/Novel",source_commit:gs.commit,entries});return {text,digest:digest(text)};}
 test("bounded legacy import cursor and history survive reopening",()=>{let f=fixture(),snap=snapshot(),r=f.j.lock(()=>f.j.importLegacyBatch(snap,64));if(r.next!==64||r.complete)return false;const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.importLegacyBatch(snap,64).next===128&&re.mirrorPathHistory(legacyEntries[0].path).kind==="LEGACY_PATH_HINT");});
 test("snapshot digest change and duplicate rows rejected",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>fail(()=>f.j.importLegacyBatch({...snap,text:snap.text+" "}))&&fail(()=>f.j.importLegacyBatch(snapshot([legacyEntries[0],legacyEntries[0]]))));});
 test("import keeps verified observation and skips excluded or pending entries",()=>{let f=fixture(),entry={path:gs.path,git_blob_sha:gs.blob,drive_id:"legacy",status:"VERIFIED_DRIVE"},snap=snapshot([entry,legacyEntries[5275],legacyEntries[5026]]);return f.j.lock(()=>{f.j.rememberMirrorPath(gs,observed);let r=f.j.importLegacyBatch(snap,2);if(r.complete)return false;r=f.j.importLegacyBatch(snap,2);return r.complete&&r.imported===1&&r.skipped===2&&f.j.mirrorPathHistory(gs.path).kind==="MIRROR_PATH_OBSERVED"&&f.j.mirrorPathHistory(legacyEntries[5026].path)===null;});});
 test("completed import is idempotent",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>{let x=f.j.importLegacyBatch(snap,2),y=f.j.importLegacyBatch(snap,2);return x.complete&&S.canonical(x)===S.canonical(y);});});
 test("legacy gate requires entire fixed snapshot",()=>{let f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),binding={writerId:"writer",fileId:"snapshot",folderId:"private",ownerApproved:true,digest:snap.digest,sourceCommit:gs.commit,total:2};return f.j.lock(()=>{if(f.j.legacyImportComplete(binding))return false;f.j.importLegacyBatch(snap,1);if(f.j.legacyImportComplete(binding))return false;f.j.importLegacyBatch(snap,1);return f.j.legacyImportComplete(binding)&&!f.j.legacyImportComplete({...binding,total:3})&&!f.j.legacyImportComplete({...binding,digest:"0".repeat(64)})&&!f.j.legacyImportComplete({...binding,writerId:"other"})});});

 const fresh=(snap,total)=>({mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",fileId:"snapshot",folderId:"private",digest:snap.digest,sourceCommit:gs.commit,total,bytes:snap.text.length});
 test("fresh detached history needs sealed explicit approval and exact target",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,2);return f.j.lock(()=>fail(()=>f.j.importLegacyBatch(snap,2,x))&&fail(()=>f.j.authorizeFreshLegacy({...x,mirrorId:"foreign"}))&&f.j.authorizeFreshLegacy(x));});
 test("fresh migration refuses an already used placement journal",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2));return f.j.lock(()=>{f.j.put(key,j);return fail(()=>f.j.authorizeFreshLegacy(fresh(snap,2)));});});
 test("detached import commits whole history receipt once, no foreign active ID or old mode fallback",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,2);let first;f.j.lock(()=>{f.j.authorizeFreshLegacy(x);if(f.j.legacyImportComplete(x))throw Error("premature receipt");first=f.j.importLegacyBatch(snap,1,x);if(!first.complete||first.activeLocationHints!==0||!f.j.legacyImportComplete(x)||f.j.mirrorPathHistory(legacyEntries[0].path)!==null||!fail(()=>f.j.importLegacyBatch(snap,2)))throw Error("detached atomic");});const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const r=re.importLegacyBatch(snap,1,x);return S.canonical(first)===S.canonical(r)&&S.canonical(re.legacyImportReceipt(x))===S.canonical(r)&&r.complete&&r.imported===2&&r.historyPreservedInSnapshot===true&&re.legacyImportComplete(x)&&!re.legacyImportComplete({...x,mode:undefined})&&!re.legacyImportComplete({...x,fileId:"different"})&&re.mirrorPathHistory(legacyEntries[1].path)===null&&re.authorizeFreshLegacy(x);});});
 test("fresh migration still protects newly observed target after deletion",()=>{const f=fixture(),entry={path:gs.path,git_blob_sha:gs.blob,drive_id:"oldV3",status:"VERIFIED_DRIVE"},snap=snapshot([entry]),x=fresh(snap,1);return f.j.lock(()=>{f.j.authorizeFreshLegacy(x);f.j.importLegacyBatch(snap,1,x);if(f.j.mirrorPathHistory(gs.path)!==null)return false;return f.j.rememberMirrorPath(gs,observed)&&f.j.mirrorPathHistory(gs.path).id==="old"&&!f.j.rememberMirrorPath(gs,{...observed,id:"different"});});});
 test("fresh import rejects repin and mismatched total",()=>{const f=fixture(),snap=snapshot(legacyEntries.slice(0,2)),x=fresh(snap,3);return f.j.lock(()=>f.j.authorizeFreshLegacy(x)&&fail(()=>f.j.importLegacyBatch(snap,2,x))&&fail(()=>f.j.authorizeFreshLegacy({...x,total:2})));});
 const rp="小說/作品/對話.txt",rs={kind:"GITHUB_READING_STATE",authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:rp,path:"小說/作品/衍生閱讀/對話.txt.md",sourceBlob:gs.blob,desiredBlob:"d".repeat(40),sha256:gs.sha256,expectedHead:gs.commit,previousBlob:null,bytes:12};
 test("GitHub reading intent survives restart, receipt requires exact pending state",()=>{const f=fixture();f.j.lock(()=>f.j.saveGitReading(rs,null));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const old=re.getGitReading(rs.path);if(!fail(()=>re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit,bytes:13},old)))return false;return re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit},old)&&re.getGitReading(rs.path).phase==="VERIFIED";});});
 test("render attestation can only add pin to exact verified stable receipt",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveGitReading(rs,null);const v={...rs,phase:"VERIFIED",commit:gs.commit};f.j.saveGitReading(v,rs);return fail(()=>f.j.attestGitReadingRender({...v,bytes:13},key))&&f.j.attestGitReadingRender(v,key)&&f.j.getGitReading(rs.path).renderPin===key&&f.j.getGitReading(rs.path).desiredBlob===v.desiredBlob&&fail(()=>f.j.attestGitReadingRender(v,key));});});
 test("GitHub reading update requires previous verified derivative blob",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveGitReading(rs,null);const v={...rs,phase:"VERIFIED",commit:gs.commit};f.j.saveGitReading(v,rs);return fail(()=>f.j.saveGitReading({...rs,sourceBlob:"e".repeat(40)},v))&&f.j.saveGitReading({...rs,sourceBlob:"e".repeat(40),previousBlob:v.desiredBlob},v);});});
 const R=(typeof createV6GithubReading==="function"?createV6GithubReading:require("./reading.js").createV6GithubReading)(),sp="小說/Test/長篇.txt",generation="c".repeat(64),vp=R.volumePath(sp,generation,1),ep=R.targetPath(sp),ip=R.folderIndexPath("小說/Test"),rw={kind:"GITHUB_READING_STATE",authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:sp,path:vp,sourceBlob:"a".repeat(40),desiredBlob:"b".repeat(40),sha256:key,bytes:3,expectedHead:"d".repeat(40),previousBlob:null,volume:{generation,number:1}};
 test("immutable volume journal path and batch read",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveGitReading(rw,null);f.j.saveGitReading({...rw,phase:"VERIFIED",commit:"e".repeat(40)},rw);return f.j.getGitReadingMany([vp,ep])[0].desiredBlob===rw.desiredBlob&&f.j.getGitReadingMany([vp,ep])[1]===null;});});
 test("volume cannot redirect or overwrite",()=>{const f=fixture();return f.j.lock(()=>{if(!fail(()=>f.j.saveGitReading({...rw,path:ep},null)))return false;f.j.saveGitReading(rw,null);const verified={...rw,phase:"VERIFIED",commit:"e".repeat(40)};f.j.saveGitReading(verified,rw);return fail(()=>f.j.saveGitReading({...rw,previousBlob:rw.desiredBlob},verified));});});
 test("catalog journal reserved fixed path",()=>{const f=fixture(),v={...rw,kind:"GITHUB_READING_INDEX_STATE",sourcePath:"小說/Test",path:ip};delete v.volume;return f.j.lock(()=>f.j.saveGitReading(v,null)&&f.j.getGitReading(ip).kind===v.kind);});
 test("catalog batch allows 500 sources plus its own entry",()=>{const f=fixture();return f.j.lock(()=>f.j.getGitReadingMany([...Array.from({length:500},(_,i)=>R.targetPath("小說/Test/"+i+".txt")),ip]).length===501);});
 const bs={...s,status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",mime:"image/png"},diag={schema:1,authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:bs.sha256,bytes:bs.bytes,mime:bs.mime,status:"IMAGE_SIGNATURE_VERIFIED"};
 test("binary diagnostic tied to exact immutable stage",()=>{const f=fixture();return f.j.lock(()=>f.j.saveBinaryAudit(bs,diag).report.status===diag.status&&f.j.getBinaryAudit(bs).objectId===bs.objectId&&f.j.getBinaryAudit({...bs,destinationVersion:"2"})===null);});
 test("diagnostic cannot assert completion or substitute hash",()=>{const f=fixture();return f.j.lock(()=>fail(()=>f.j.saveBinaryAudit(bs,{...diag,complete:true}))&&fail(()=>f.j.saveBinaryAudit(bs,{...diag,sha256:"f".repeat(64)})));});
 test("diagnostic result cannot be overwritten",()=>{const f=fixture();return f.j.lock(()=>{f.j.saveBinaryAudit(bs,diag);return fail(()=>f.j.saveBinaryAudit(bs,{...diag,status:"IMAGE_SIGNATURE_REVIEW"}));});});
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={buildV6PlacementJournal,runV6PlacementJournalTests};if(require.main===module)console.log(JSON.stringify(runV6PlacementJournalTests(buildV6PlacementJournal,require('../novel_sync_v5/checkpoint_store.js'))));}
