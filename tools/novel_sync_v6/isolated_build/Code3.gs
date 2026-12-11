/* GENERATED V6 isolated build, source 8c6df60e033f0366550f72bc80c5be7fc65459c8. Part 3 of 3. Do not edit. */
/* novel_sync_v6/placement_journal.js */
/* V6 adapted placement journal: immutable intents, separate scope from private raw transfer, pinned mirror ancestor binding. */
function buildV6PlacementJournal(S,io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 if(!b||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!id(b.journalFolderId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_PLACEMENT_JOURNAL_CONFIG");
 const scope="v6_placement_intents",sealScope="v6_placement_binding",seal=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor}));
 if(!hex(seal))throw Error("V6_PLACEMENT_SEAL");
 const store=S.build({...io,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_PLACEMENT_LOCK");const h=store.loadHeader(),p=io.head(sealScope);if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_PLACEMENT_BINDING_LOST");return h;}
 function lock(fn){if(held)throw Error("V6_PLACEMENT_NESTED_LOCK");return io.lock(()=>store.withPinnedManifest(()=>{held=true;try{const h=store.loadHeader(),p=io.head(sealScope);if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));io.setHead(sealScope,{digest:seal});}header();return fn();}finally{held=false;}}));}
 function get(k){if(!hex(k))throw Error("V6_PLACEMENT_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_PLACEMENT_CAS");return r.state.rows[k]||null;}
 function put(k,j){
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
 function mirrorPathKnown(path){
  const k=pathKey(path),known=get(k);
  if(known&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path))throw Error("V6_MIRROR_PATH_COLLISION");
  return known||null;
 }
 function mirrorPathHistory(path){
  const k=pathKey(path),h=header(),known=get(k);
  if(known){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(known.kind)||known.path!==path)throw Error("V6_MIRROR_PATH_COLLISION");return known;}
  // Compatibility with pre-index V6 intents. Absence is not established by a
  // missing new-format key; scan immutable legacy rows before first creation.
  const all=store.load();if(!all||all.state.revision!==h.state.revision)throw Error("V6_MIRROR_HISTORY_RACE");
  for(const v of Object.values(all.state.rows)){
   if(v&&id(v.objectId)&&id(v.parentId)&&hex(v.sha256)&&(v.path===path||v.operation==="G2D_VERSION_CREATE"&&v.originalPath===path))return {kind:"LEGACY_MIRROR_INTENT",path,objectId:v.originalId||v.objectId,intentKey:v.key};
  }
  return null;
 }
 function rememberMirrorPath(s,r){
  const k=pathKey(s.path);
  if(!s||s.provider!=="github"||!blob(s.commit)||!blob(s.blob)||!hex(s.sha256)||!r||r.provider!=="drive"||r.path!==s.path||!id(r.id)||!id(r.parentId)||!version(r.version)||r.blob!==s.blob||r.sha256!==s.sha256||r.bytes!==s.bytes||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.destinationLocationVerified!==true||r.destinationReadbackVerified!==true)throw Error("V6_MIRROR_PATH_WITNESS");
  const h=header(),old=get(k),next={kind:"MIRROR_PATH_OBSERVED",path:s.path,id:r.id,parentId:r.parentId,version:r.version,blob:s.blob,sha256:s.sha256,bytes:s.bytes,sourceCommit:s.commit};
  if(old){if(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind)||old.path!==next.path)throw Error("V6_MIRROR_PATH_COLLISION");if(old.kind===next.kind)return old.id===r.id;if(old.objectId!==r.id||old.legacyBlob!==s.blob||old.authority!=="HISTORY_ONLY")return false;next.legacyOrigin={legacyCommit:old.legacyCommit,legacyBlob:old.legacyBlob,objectId:old.objectId};}
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_MIRROR_PATH_READBACK");return true;
 }
 // Import only one legacy historical claim per step. It can block unsafe
 // creation but never proves exact placement or grants publication rights.
 function rememberLegacyHint(plan,row){
  if(!plan||plan.authority!=="READ_ONLY_MIGRATION_PLAN"||!blob(plan.legacyCommit)||!blob(plan.currentCommit)||!row||row.authority!=="MIGRATION_EVIDENCE_ONLY"||!blob(row.legacyBlob)||!id(row.legacyDriveId)||!Array.isArray(plan.rows)||!plan.rows.includes(row)||row.status==="LEGACY_EXCLUDED_REVIEW")throw Error("V6_LEGACY_HINT");
  const k=pathKey(row.path),h=header(),old=get(k);
  if(old){if(old.path!==row.path||!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(old.kind))throw Error("V6_MIRROR_PATH_COLLISION");return true;}
  const next={kind:"LEGACY_PATH_HINT",path:row.path,legacyCommit:plan.legacyCommit,legacyBlob:row.legacyBlob,objectId:row.legacyDriveId,authority:"HISTORY_ONLY"};
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_LEGACY_HINT_READBACK");return true;
 }
 // Fixed private V3 index snapshot -> bounded atomic history-only imports.
 // Cursor and imported hints commit together; no public writes, no adoption.
 function importLegacyBatch(snapshot,limit=32){
  if(!snapshot||!hex(snapshot.digest)||typeof snapshot.text!=="string"||snapshot.text.length>8000000||io.digest(snapshot.text)!==snapshot.digest||!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_SNAPSHOT");
  const ix=JSON.parse(snapshot.text);
  if(!ix||ix.schema!==1||ix.repository!=="Secileya/Novel"||!blob(ix.source_commit)||!Array.isArray(ix.entries)||ix.entries.length>50000)throw Error("V6_LEGACY_INDEX");
  const seen=new Set(),entries=ix.entries;
  for(const e of entries){
   if(!e||typeof e.path!=="string"||!e.path||seen.has(e.path)||!blob(e.git_blob_sha)||!["VERIFIED_DRIVE","DRIVE_MAPPING_PENDING","EXCLUDED_DERIVED_OR_HISTORY"].includes(e.status)||e.drive_id!==null&&!id(e.drive_id)||e.status==="VERIFIED_DRIVE"&&!id(e.drive_id))throw Error("V6_LEGACY_ROW");
   seen.add(e.path);
  }
  const progressKey=io.digest(S.canonical(["V6_LEGACY_IMPORT",snapshot.digest]));
  if(!hex(progressKey))throw Error("V6_LEGACY_IMPORT_KEY");
  const old=get(progressKey),h=header(),total=entries.length;
  if(old&&(old.kind!=="LEGACY_IMPORT_PROGRESS"||old.digest!==snapshot.digest||old.sourceCommit!==ix.source_commit||old.total!==total||!Number.isSafeInteger(old.next)||old.next<0||old.next>total||!Number.isSafeInteger(old.imported)||!Number.isSafeInteger(old.skipped)||old.imported+old.skipped!==old.next))throw Error("V6_LEGACY_IMPORT_CURSOR");
  const start=old?old.next:0,end=Math.min(start+limit,total);
  if(old&&start===total)return old;
  const hints=[],keys=[progressKey];
  for(const e of entries.slice(start,end)){
   if(e.status==="EXCLUDED_DERIVED_OR_HISTORY"||!id(e.drive_id)||!e.path.startsWith("小說/"))continue;
   const k=pathKey(e.path);if(keys.includes(k))throw Error("V6_LEGACY_IMPORT_COLLISION");keys.push(k);
   hints.push([k,{kind:"LEGACY_PATH_HINT",path:e.path,legacyCommit:ix.source_commit,legacyBlob:e.git_blob_sha,objectId:e.drive_id,authority:"HISTORY_ONLY"}]);
  }
  const next={kind:"LEGACY_IMPORT_PROGRESS",digest:snapshot.digest,sourceCommit:ix.source_commit,total,next:end,imported:(old?old.imported:0)+hints.length,skipped:(old?old.skipped:0)+end-start-hints.length,complete:end===total,authority:"HISTORY_ONLY"};
  store.transactionKeys(h.state.revision,keys,state=>{
   if(S.canonical(state.rows[progressKey]||null)!==S.canonical(old))throw Error("V6_LEGACY_IMPORT_CAS");
   for(const [k,v] of hints){const prior=state.rows[k];if(prior&&(!["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(prior.kind)||prior.path!==v.path))throw Error("V6_LEGACY_IMPORT_PATH_COLLISION");if(!prior)state.rows[k]=v;}
   state.rows[progressKey]=next;state.revision++;return state;
  });
  const read=store.loadKeys(keys);
  if(!read||S.canonical(read.state.rows[progressKey])!==S.canonical(next)||hints.some(([k,v])=>!read.state.rows[k]||read.state.rows[k].path!==v.path))throw Error("V6_LEGACY_IMPORT_READBACK");
  return next;
 }
 function legacyImportComplete(binding){
  if(!binding||binding.writerId!==b.writerId||binding.ownerApproved!==true||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId||!hex(binding.digest)||!blob(binding.sourceCommit)||!Number.isSafeInteger(binding.total)||binding.total<1||binding.total>50000)return false;
  const k=io.digest(S.canonical(["V6_LEGACY_IMPORT",binding.digest])),r=get(k);
  return !!(r&&r.kind==="LEGACY_IMPORT_PROGRESS"&&r.authority==="HISTORY_ONLY"&&r.digest===binding.digest&&r.sourceCommit===binding.sourceCommit&&r.total===binding.total&&r.next===r.total&&r.complete===true&&Number.isSafeInteger(r.imported)&&r.imported>=0&&Number.isSafeInteger(r.skipped)&&r.skipped>=0&&r.imported+r.skipped===r.total);
 }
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
  if(next.phase==="PENDING"){
   if(old&&(volume||old.kind!==next.kind||old.phase!=="VERIFIED"||old.sourcePath!==next.sourcePath||old.desiredBlob!==next.previousBlob)||!old&&next.previousBlob!==null)throw Error("V6_GIT_READING_PREDECESSOR");
  }else{
   const stable=x=>{const z={...x};delete z.phase;delete z.commit;return S.canonical(z);};
   if(!old||old.phase!=="PENDING"||stable(old)!==stable(next))throw Error("V6_GIT_READING_INTENT");
  }
  store.transactionKeys(h.state.revision,[k],state=>{state.rows[k]=next;state.revision++;return state;});
  if(S.canonical(get(k))!==S.canonical(next))throw Error("V6_GIT_READING_READBACK");return true;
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
 return {lock,get,put,getBaseline,recordBaseline,getConflict,recordConflict,getMirrorVersion,recordMirrorVersion,saveLegacyCandidate,putLegacyDispatch,getLegacyRepairReceipt,recordLegacyRepair,mirrorPathKnown,mirrorPathHistory,rememberMirrorPath,rememberLegacyHint,importLegacyBatch,legacyImportComplete,getGitReading,getGitReadingMany,saveGitReading,getBinaryAudit,saveBinaryAudit,isHeld:()=>held};
}

function runV6PlacementJournalTests(make,S){
 const out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const digest=s=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},key="a".repeat(64),j={key,path:"小說/作品/章節",name:"章節",parentId:"parent",objectId:"reserved"};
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
 test("exact observation survives new blob and restart",()=>{let f=fixture();f.j.lock(()=>f.j.rememberMirrorPath(gs,observed));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>re.mirrorPathHistory(gs.path).blob===gs.blob&&re.mirrorPathHistory("小說/作品/新稿.txt")===null);});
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
 const rp="小說/作品/對話.txt",rs={kind:"GITHUB_READING_STATE",authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:rp,path:"小說/作品/衍生閱讀/對話.txt.md",sourceBlob:gs.blob,desiredBlob:"d".repeat(40),sha256:gs.sha256,expectedHead:gs.commit,previousBlob:null,bytes:12};
 test("GitHub reading intent survives restart, receipt requires exact pending state",()=>{const f=fixture();f.j.lock(()=>f.j.saveGitReading(rs,null));const re=make(S,f.io,{...b,allowInitialize:false});return re.lock(()=>{const old=re.getGitReading(rs.path);if(!fail(()=>re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit,bytes:13},old)))return false;return re.saveGitReading({...old,phase:"VERIFIED",commit:gs.commit},old)&&re.getGitReading(rs.path).phase==="VERIFIED";});});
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


/* novel_sync_v6/pinned_git.js */
/* V6 adapted read-only Git adapter: V3 nsGh_/nsGitBytes_/nsSha_ are pinned reuse candidates. No Git writes. */
function createV6PinnedGit(env){
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!env||env.repository!=="Secileya/Novel"||!Number.isSafeInteger(env.maxBytes)||env.maxBytes<1||env.maxBytes>20*1024*1024)throw Error("V6_GIT_BINDING");
 function gh(path){return env.get(path);}
 function head(){const r=gh("/git/ref/heads/main");if(!r||r.ref!=="refs/heads/main"||!r.object||r.object.type!=="commit"||!h40(r.object.sha))throw Error("V6_GIT_REF");return r.object.sha;}
 function locate(commit,path){
  if(!h40(commit)||!safe(path))throw Error("V6_GIT_PATH");
  const c=gh("/git/commits/"+commit);if(!c||c.sha!==commit||!c.tree||!h40(c.tree.sha))throw Error("V6_GIT_COMMIT");
  let tree=c.tree.sha;const parts=path.split("/");
  for(let i=0;i<parts.length;i++){
   const t=gh("/git/trees/"+tree);
   if(!t||t.sha!==tree||t.truncated!==false||!Array.isArray(t.tree))throw Error("V6_GIT_TREE_INCOMPLETE");
   const rows=t.tree.filter(e=>e.path===parts[i]);
   if(rows.length>1)throw Error("V6_GIT_TREE_DUPLICATE");
   if(!rows.length)return null;
   const e=rows[0];
   if(!h40(e.sha))throw Error("V6_GIT_ENTRY");
   if(i<parts.length-1){if(e.type!=="tree"||e.mode!=="040000")throw Error("V6_GIT_ANCESTOR");tree=e.sha;}
   else{if(e.type!=="blob"||!["100644","100755"].includes(e.mode)||!Number.isSafeInteger(e.size)||e.size<0)throw Error("V6_GIT_FILE_TYPE");return {commit,path,blob:e.sha,mode:e.mode,bytes:e.size};}
  }
  throw Error("V6_GIT_UNREACHABLE");
 }
 function readPinnedGit(s){
  if(!s||s.repository!==env.repository||s.branch!=="main"||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>env.maxBytes)throw Error("V6_GIT_SOURCE_LIMIT");
  const e=locate(s.commit,s.path);
  if(!e||e.blob!==s.blob||e.mode!==s.mode||e.bytes!==s.bytes)throw Error("V6_GIT_PIN_MISMATCH");
  env.reserve();
  const bytes=env.gitBytes(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob||env.digestBytes(bytes)!==s.sha256)throw Error("V6_GIT_READBACK");
  return {bytes,entry:e};
 }
 function currentGitBlob(path){const c=head(),e=locate(c,path);if(head()!==c)throw Error("V6_GIT_HEAD_CHANGED_DURING_READ");return e?e.blob:null;}
 return {head,locate,readPinnedGit,currentGitBlob,gitBlob:env.gitBlob};
}

function novelV6PinnedGitFromV3_(maxBytes,budget){
 // Only the original read primitives are reused; no V3 write or schedule entrypoint.
 const get=v6ImmutableGitReadCache(nsGh_);
 return createV6PinnedGit({repository:NS.repo,maxBytes,
  get,gitBytes:sha=>nsGitBytes_(sha),gitBlob:bytes=>nsSha_(bytes),
  digestBytes:bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),
  reserve:()=>budget.reserve({fetch:1},1000)});
}

function runV6PinnedGitTests(make){
 const out=[],check=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 const C="a".repeat(40),T="b".repeat(40),U="c".repeat(40),V="d".repeat(40),B="e".repeat(40),H="f".repeat(64),raw=[0,255,13,10],path="小說/作品/原稿.txt",s={repository:"Secileya/Novel",branch:"main",commit:C,path,blob:B,mode:"100644",bytes:4,sha256:H};
 function fixture(){
  let f={calls:[],read:0,head:C,raw:raw.slice(),data:{[T]:{sha:T,truncated:false,tree:[{path:"小說",type:"tree",mode:"040000",sha:U}]},[U]:{sha:U,truncated:false,tree:[{path:"作品",type:"tree",mode:"040000",sha:V}]},[V]:{sha:V,truncated:false,tree:[{path:"原稿.txt",type:"blob",mode:"100644",sha:B,size:4}]}}};
  f.env={repository:"Secileya/Novel",maxBytes:1024,get:p=>{f.calls.push(p);if(p==="/git/ref/heads/main")return {ref:"refs/heads/main",object:{type:"commit",sha:f.head}};if(p.startsWith("/git/commits/"))return {sha:p.split("/").pop(),tree:{sha:T}};return f.data[p.split("/").pop()];},gitBytes:()=>{f.read++;return f.raw;},gitBlob:()=>B,digestBytes:()=>H,reserve:()=>{}};
  f.r=make(f.env);return f;
 }
 check("placement adapter can verify Git blob",()=>fixture().r.gitBlob(raw)===B);
 check("exact pinned tree and bytes",()=>{let f=fixture();return f.r.readPinnedGit(s).bytes.length===4&&f.read===1;});
 check("current ref independently checked",()=>{let f=fixture();return f.r.currentGitBlob(path)===B&&f.calls.filter(x=>x.includes("/ref/")).length===2;});
 check("truncated tree rejected",()=>{let f=fixture();f.data[U].truncated=true;return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong blob no read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,blob:C}))&&f.read===0;});
 check("large file deferred before read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,bytes:1025}))&&f.calls.length===0;});
 check("symlink rejected",()=>{let f=fixture();f.data[V].tree[0].mode="120000";return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong byte length rejected",()=>{let f=fixture();f.raw=[1];return fails(()=>f.r.readPinnedGit(s));});
 check("unknown path returns absent",()=>{let f=fixture();return f.r.currentGitBlob("小說/作品/缺件.txt")===null;});
 check("head race rejected",()=>{let f=fixture(),g=f.env.get;f.env.get=p=>{const r=g(p);if(p.includes("/trees/"))f.head=U;return r;};return fails(()=>f.r.currentGitBlob(path));});
 check("20 MiB configured Git read accepts exact fixture",()=>{let f=fixture(),n=20*1024*1024;f.env.maxBytes=n;f.raw=new Uint8Array(n);f.raw[n-1]=255;f.data[V].tree[0].size=n;let r=make(f.env).readPinnedGit({...s,bytes:n});return r.bytes.length===n&&r.bytes[n-1]===255&&f.read===1;});
 check("above 20 MiB configured cap rejected",()=>{let f=fixture();f.env.maxBytes=20*1024*1024+1;return fails(()=>make(f.env));});
 return out;
}

/* Commit and nonrecursive tree objects are content-addressed. Never cache
 * mutable refs, blob payloads or truncated tree responses. Invocation only. */
function v6ImmutableGitReadCache(get){
 const cache=new Map();
 return path=>{
  const m=/^\/git\/(commits|trees)\/([a-f0-9]{40})$/.exec(path);
  if(!m)return get(path);
  if(cache.has(path))return cache.get(path);
  const value=get(path);
  if(value?.sha===m[2]&&(m[1]==="commits"||value.truncated===false&&Array.isArray(value.tree))&&cache.size<128)cache.set(path,value);
  return value;
 };
}
function testV6ImmutableGitReadCache(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},h="a".repeat(40),calls=[],get=p=>{calls.push(p);return {sha:h,truncated:p.includes("trees")?false:undefined,tree:[]};},r=v6ImmutableGitReadCache(get);
 r("/git/commits/"+h);r("/git/commits/"+h);r("/git/trees/"+h);r("/git/trees/"+h);
 ok("pinned immutable metadata reused within invocation",calls.length===2);
 r("/git/ref/heads/main");r("/git/ref/heads/main");ok("live branch head never cached",calls.length===4);
 let n=0;const t=v6ImmutableGitReadCache(()=>{n++;return {sha:h,truncated:true,tree:[]};});t("/git/trees/"+h);t("/git/trees/"+h);ok("truncated tree never cached",n===2);
 return out;
}


/* novel_sync_v6/apps_script_mirror_placement.gs */
/* V6 new GAS mirror placement adapter. Isolated owner-only scope; complete path queries and one-directory create-only steps. */
function createV6DrivePlacementIO(s,b,control,journal,budget,git){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const F="application/vnd.google-apps.folder",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\/\\\u0000-\u001f\u007f]/.test(x);
 if(!b||b.isolated!==true||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.length>24||b.anchor.some(x=>!id(x.id)||!seg(x.name))||new Set([b.rootId,...b.anchor.map(x=>x.id)]).size!==b.anchor.length+1||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說"||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_MIRROR_CONFIG");
 const fields="id,name,mimeType,version,size,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canAddChildren)";
 const api="https://www.googleapis.com/drive/v3/files",norm=m=>({id:m.id,name:m.name,mime:m.mimeType,version:typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)?m.version:Number.isSafeInteger(m.version)&&m.version>=0?String(m.version):null,size:m.size,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities?.canDownload===true,canAddChildren:m.capabilities?.canAddChildren===true});
 function get(url,missing=false){const r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}));const code=r.getResponseCode();budget.http(code,r.getAllHeaders());if(code===404&&missing)return null;if(code!==200)throw Error("V6_DRIVE_HTTP_"+code);return r;}
 const json=url=>JSON.parse(get(url).getContentText());
 function meta(k){if(!id(k))throw Error("V6_DRIVE_ID");const r=get(api+"/"+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),true);if(!r)return null;const m=norm(JSON.parse(r.getContentText()));if(k!=="root"&&m.id!==k)throw Error("V6_METADATA_ID");return m;}
 function owner(m){return m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;}
 function ownerPermission(k){const p=json(api+"/"+encodeURIComponent(k)+"/permissions?fields="+encodeURIComponent("nextPageToken,permissions(type,role)")+"&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
 function rootMatches(k){const m=meta("root");return s.scriptId()===b.writerId&&k===b.rootId&&m&&m.id===k&&m.mime===F&&owner(m);}
 function folder(m,parent,name){return owner(m)&&m.mime===F&&m.name===name&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent;}
 function quote(x){return "'"+x.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";}
 function children(parent,name){
  if(!id(parent)||!seg(name))throw Error("V6_LIST_SCOPE");
  let token=null,seen=new Set(),ids=new Set(),items=[];
  for(let i=0;i<32;i++){
   const q=quote(parent)+" in parents and trashed = false and name = "+quote(name);
   const p=json(api+"?corpora=user&spaces=drive&includeItemsFromAllDrives=false&supportsAllDrives=true&pageSize=100&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files("+fields+")")+"&q="+encodeURIComponent(q)+(token?"&pageToken="+encodeURIComponent(token):""));
   if(!Array.isArray(p.files)||p.incompleteSearch===true)return {complete:false,items};
   for(const r of p.files){const m=norm(r);if(!id(m.id)||ids.has(m.id)||m.name!==name||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==parent||m.trashed!==false)return {complete:false,items};ids.add(m.id);items.push(m);}
   if(!p.nextPageToken)return {complete:true,items};
   if(typeof p.nextPageToken!=="string"||seen.has(p.nextPageToken))return {complete:false,items};
   token=p.nextPageToken;seen.add(token);
  }
  return {complete:false,items};
 }
 // Verify every ancestor by ID, name, parent and owner-only permissions. Only an
 // existing unique descendant under the configured mirror may be a write parent.
 function anchor(){if(!rootMatches(b.rootId))throw Error("V6_ROOT_CHANGED");let parent=b.rootId;for(const x of b.anchor){if(!folder(meta(x.id),parent,x.name)||!ownerPermission(x.id))throw Error("V6_ANCHOR_CHANGED");parent=x.id;}return parent;}
 function parentFor(path){
  if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_PATH");
  let parent=anchor();const parts=path.split("/").slice(1);parts.pop();
  for(const n of parts){const q=children(parent,n);if(!q.complete||q.items.length!==1||!folder(q.items[0],parent,n)||!folder(meta(q.items[0].id),parent,n)||!ownerPermission(q.items[0].id))throw Error("V6_PARENT_NOT_UNIQUE");parent=q.items[0].id;}
  const m=meta(parent);if(!owner(m)||m.mime!==F||m.canAddChildren!==true)throw Error("V6_PARENT_WRITE_DENIED");
  return parent;
 }
 function allocateId(){const r=budget.call("drive",()=>s.generate({count:1,space:"drive",type:"files"}));if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATE_ID");return r.ids[0];}
 function readDestination(k){const a=meta(k);if(!owner(a)||!ownerPermission(k)||!a.version||a.mime.startsWith("application/vnd.google-apps.")||a.canDownload!==true||!/^[0-9]+$/.test(String(a.size))||Number(a.size)>b.maxBytes)throw Error("V6_DESTINATION_READ");const bytes=get(api+"/"+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true").getContent(),z=meta(k);if(JSON.stringify(a)!==JSON.stringify(z)||bytes.length!==Number(a.size))throw Error("V6_DESTINATION_RACE");return {meta:z,bytes};}
 function createOnly(j,bytes,mime,guard){
  if(!j||!id(j.objectId)||!hash(j.key)||!hash(j.sha256)||!seg(j.name)||j.name!==j.path.split("/").pop()||typeof mime!=="string"||mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||parentFor(j.path)!==j.parentId)throw Error("V6_MIRROR_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const q=children(j.parentId,j.name);if(!q.complete||q.items.length||meta(j.objectId))throw Error("V6_DESTINATION_CHANGED");
  const approved=control.read(j.path);if(!approved||approved.privateMirrorApproved!==true||approved.path!==j.path||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.path)!==approved.blob)throw Error("V6_MIRROR_CONTROL_CHANGED");
  if(j.operation==="G2D_LEGACY_REPAIR"&&(typeof guard!=="function"||guard()!==true))throw Error("V6_LEGACY_REPAIR_CREATE_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 function createVersionOnly(j,bytes,mime,guard){
  if(!j||j.operation!=="G2D_VERSION_CREATE"||typeof guard!=="function"||!id(j.objectId)||!id(j.originalId)||j.objectId===j.originalId||!hash(j.key)||!hash(j.sha256)||!/^[a-f0-9]{40}$/.test(j.blob||"")||!seg(j.name)||typeof j.originalPath!=="string"||typeof git.mirrorVersionPath!=="function"||j.path!==git.mirrorVersionPath({path:j.originalPath,blob:j.blob})||j.name!==j.path.split("/").pop()||j.mime!==mime||mime.startsWith("application/vnd.google-apps.")||j.bytes!==bytes.length||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||git.gitBlob(bytes)!==j.blob||parentFor(j.path)!==j.parentId||parentFor(j.originalPath)!==j.parentId)throw Error("V6_MIRROR_VERSION_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const approved=control.read(j.originalPath);
  if(!approved||approved.privateMirrorApproved!==true||approved.versionArchiveApproved!==true||approved.path!==j.originalPath||approved.blob!==j.blob||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.originalPath)!==j.blob)throw Error("V6_MIRROR_VERSION_CONTROL");
  const original=meta(j.originalId),q=children(j.parentId,j.name),o=children(j.parentId,j.originalPath.split("/").pop());
  if(!owner(original)||!ownerPermission(j.originalId)||original.version!==j.originalVersion||original.name!==j.originalPath.split("/").pop()||canonical(original.parents)!==canonical([j.parentId])||!o.complete||o.items.length!==1||o.items[0].id!==j.originalId||!q.complete||q.items.length||meta(j.objectId)||guard()!==true)throw Error("V6_MIRROR_VERSION_RECHECK");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 // Implement bounded one-directory creation using the verified existing
 // parent path. A lost response recovers by exact name and parent on next run.
 function ensureOneFolder(path,expectedControl,sourceCurrent){
  return journal.lock(()=>{
   if(!expectedControl||expectedControl.privateMirrorApproved!==true||expectedControl.path!==path||typeof sourceCurrent!=="function"||JSON.stringify(control.read(path))!==JSON.stringify(expectedControl)||!sourceCurrent())return {status:"FOLDER_APPROVAL_REQUIRED"};
   if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_FOLDER_PATH");
   let parent=anchor();const parts=path.split("/").slice(1);parts.pop();let prefix="小說";
   for(const n of parts){
    prefix+="/"+n;const q=children(parent,n);if(!q.complete)return {status:"LIST_INCOMPLETE"};if(q.items.length>1)return {status:"ANCESTOR_COLLISION"};
    if(q.items.length){const m=q.items[0];if(!folder(m,parent,n)||!folder(meta(m.id),parent,n)||!ownerPermission(m.id))return {status:"ANCESTOR_CHANGED"};parent=m.id;continue;}
    if(parentFor(prefix)!==parent)return {status:"PARENT_CHANGED"};
    const key=s.digestText(JSON.stringify(["FOLDER",b.writerId,b.mirrorId,parent,n]));if(!hash(key))throw Error("V6_FOLDER_KEY");
    let j=journal.get(key);
    if(j){if(j.key!==key||j.parentId!==parent||j.name!==n||j.path!==prefix||!id(j.objectId))throw Error("V6_FOLDER_INTENT");if(meta(j.objectId))return {status:"FOLDER_INTENT_LOCATION_REVIEW"};}
    else{j={key,parentId:parent,name:n,path:prefix,objectId:allocateId()};journal.put(key,j);}
    budget.reserve({fetch:8,drive:1},3000);
    if(canonical(journal.get(key))!==canonical(j)||JSON.stringify(control.read(path))!==JSON.stringify(expectedControl)||!sourceCurrent()||parentFor(prefix)!==parent)return {status:"FOLDER_RECHECK_REQUIRED"};
    const latest=children(parent,n);if(!latest.complete||latest.items.length||meta(j.objectId))return {status:"FOLDER_RECHECK_REQUIRED"};
    const r=budget.call("drive",()=>s.createFolder({id:j.objectId,name:n,mimeType:F,parents:[parent],appProperties:{novelV6Placement:key,novelV6Writer:b.writerId}}));
    if(!r||r.id!==j.objectId)throw Error("V6_FOLDER_ID");
    const read=children(parent,n),m=meta(j.objectId);
    return {status:read.complete&&read.items.length===1&&read.items[0].id===j.objectId&&folder(m,parent,n)&&ownerPermission(j.objectId)?"FOLDER_CREATED_VERIFIED":"FOLDER_READBACK_PENDING"};
   }
   return {status:"PARENTS_READY"};
  });
 }
 return {lock:fn=>journal.lock(fn),rootMatches,meta,children,control:p=>control.read(p),digestText:s.digestText,digestBytes:s.digestBytes,gitBlob:git.gitBlob,readPinnedGit:git.readPinnedGit,currentGitBlob:git.currentGitBlob,readDestination,allocateId,getIntent:k=>journal.get(k),putIntent:(k,j)=>journal.put(k,j),reserve:()=>budget.reserve({fetch:10,drive:1},3000),createOnly,createVersionOnly,mirrorPathKnown:p=>journal.mirrorPathKnown(p),mirrorPathHistory:p=>journal.mirrorPathHistory(p),rememberMirrorPath:(s,r)=>journal.rememberMirrorPath(s,r),getMirrorVersion:k=>journal.getMirrorVersion(k),recordMirrorVersion:(s,r,j)=>journal.recordMirrorVersion(s,r,j),ensureOneFolder};
}

function novelV6DrivePlacementIO_(b,control,journal,budget,git){
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return createV6DrivePlacementIO({scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),generate:o=>Drive.Files.generateIds(o),create:(m,blob)=>Drive.Files.create(m,blob,{fields:"id"}),createFolder:m=>Drive.Files.create(m,null,{fields:"id"}),blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes:digest,digestText:s=>digest(Utilities.newBlob(s,"text/plain").getBytes())},b,guardV6LegacyMirrorControl(control,journal,()=>JSON.parse(PropertiesService.getScriptProperties().getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")||"null")),journal,budget,{...git,mirrorVersionPath:createV6Placement().mirrorVersionPath});
}

function runV6DrivePlacementIOTests(make,placement,journalFactory,S){
 const tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},F="application/vnd.google-apps.folder",H="a".repeat(64),b={isolated:true,writerId:"writer",rootId:"rootid",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}],maxBytes:1024},path="小說/作品/章節/原稿.txt",ctrl={privateMirrorApproved:true,path,sha256:H,mime:"text/plain",bytes:2,blob:"b".repeat(40)};
 const folder=(id,name,parent)=>({id,name,mimeType:F,version:"1",parents:parent?[parent]:[],trashed:false,shared:false,ownedByMe:true,capabilities:{canAddChildren:true,canDownload:true}});
 function fixture(){
  let f={m:{rootid:folder("rootid","My Drive"),mirror:folder("mirror","小說","rootid"),p:folder("p","作品","mirror")},bytes:{},j:new Map(),seq:0,writes:0,pages:null,ctrl,permissions:null,urls:[]};
  const response=(c,m,bytes)=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const service={scriptId:()=>"writer",token:()=>"mock",fetch:(u,o)=>{
   f.urls.push(u);if(o.followRedirects!==false)throw Error("redirect");let tail=u.split("/files")[1],k=decodeURIComponent(tail.split("?")[0].slice(1));
   if(tail.startsWith("?")){if(f.pages){let p=tail.includes("pageToken=")?1:0;return response(200,f.pages[p]);}let q=decodeURIComponent(tail.split("&q=")[1].split("&")[0]);let m=q.match(/^'([^']+)' in parents and trashed = false and name = '(.+)'$/);if(!m)throw Error("query");return response(200,{files:Object.values(f.m).filter(x=>x.parents[0]===m[1]&&x.name===m[2]),incompleteSearch:false});}
   if(k.endsWith("/permissions"))return response(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(k==="root")k="rootid";if(!f.m[k])return response(404,{});
   return response(200,f.m[k],f.bytes[k]);
  },generate:()=>({ids:["reserved"+(++f.seq)]}),create:(m,bytes)=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m,size:String(bytes.length)};f.bytes[m.id]=bytes;return {id:m.id};},createFolder:m=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m};return {id:m.id};},blob:b=>b,digestBytes:()=>H,digestText:()=>H};
  f.service=service;const j={lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}};
  f.io=make(service,b,{read:()=>f.ctrl},j,budget,{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});return f;
 }
 test("actual query escaped and complete listing",()=>{let f=fixture(),r=f.io.children("mirror","作品");return r.complete&&r.items.length===1&&f.urls.some(x=>x.includes("corpora=user"));});
 test("pagination including empty first page",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"next"},{files:[f.m.p]}];return f.io.children("mirror","作品").items.length===1;});
 test("incomplete search refused",()=>{let f=fixture();f.pages=[{files:[],incompleteSearch:true}];return !f.io.children("mirror","作品").complete;});
 test("repeated cursor refused",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"n"},{files:[],nextPageToken:"n"}];return !f.io.children("mirror","作品").complete;});
 test("one missing directory created and verified",()=>{let f=fixture();return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY";});
 test("missing two folders only one per step",()=>{let f=fixture();let p="小說/作品/分支/章節/原稿.txt";f.ctrl={...ctrl,path:p};return f.io.ensureOneFolder(p,f.ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1;});
 test("revoked control no writes",()=>{let f=fixture();f.ctrl=null;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_APPROVAL_REQUIRED"&&f.writes===0;});
 test("shared anchor denied",()=>{let f=fixture();f.m.mirror.shared=true;return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("extra permission denied",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("wrong parent denied",()=>{let f=fixture();f.m.mirror.parents=["other"];return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));});
 test("lost folder response no duplicate",()=>{let f=fixture(),c=f.service.createFolder;f.service.createFolder=m=>{c(m);throw Error("lost");};let ok=fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));f.service.createFolder=c;return ok&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY"&&f.writes===1;});
 test("blob create requires durable intent",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("late revoked permission no blob write",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.ctrl=null;return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("blob exact parent and readback",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.io.createOnly(j,[1,2],"text/plain");return f.io.readDestination("reserved").bytes.length===2&&f.writes===1;});

 test("configurable 20 MiB mirror creation and exact sized readback",()=>{let f=fixture(),n=20*1024*1024;f.m.ch=folder("ch","章節","p");const bytes=new Uint8Array(n);bytes[n-1]=255;f.ctrl={...ctrl,bytes:n};const j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);
 const io=make(f.service,{...b,maxBytes:n},{read:()=>f.ctrl},{lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},{call:(l,fn)=>fn(),http:()=>{},reserve:()=>{}},{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});
 io.createOnly(j,bytes,"text/plain");const r=io.readDestination("reserved");return r.bytes.length===n&&r.bytes[n-1]===255&&f.writes===1;});
 if(placement&&journalFactory&&S){
  test("integrated divergent Drive file preserved through actual adapter and reopened journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;f.service.digestBytes=bytes=>bytes[0]===1?H:"f".repeat(64);
   f.m.ch=folder("ch","章節","p");f.m.old={...folder("old","原稿.txt","ch"),mimeType:"text/plain",size:"2"};f.bytes.old=[9,9];
   const storage={digest:d,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true,versionArchiveApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:bytes=>bytes[0]===1?source.blob:"e".repeat(40),readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob,mirrorVersionPath:placement.mirrorVersionPath},build=init=>make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:init}),budget,git);
   const first=placement.gitToDrive(build(true),b,source);if(first.status!=="MIRROR_VERSION_PRESERVED"||f.bytes.old[0]!==9||f.writes!==1)throw Error("version:"+first.status);
   const again=placement.gitToDrive(build(false),b,source);
   if(again.status!=="MIRROR_VERSION_PRESERVED"||again.versionReceipt.id!==first.versionReceipt.id||f.writes!==1||f.m.old.name!=="原稿.txt")return false;
   delete f.m.old;
   const next={...source,blob:"e".repeat(40),sha256:"f".repeat(64)};
   f.ctrl={...next,privateMirrorApproved:true,versionArchiveApproved:true};
   const nextIO=make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:false}),budget,{...git,gitBlob:()=>next.blob,readPinnedGit:()=>({bytes:[9,9]}),currentGitBlob:()=>next.blob});
   return placement.gitToDrive(nextIO,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;
  });
  test("integrated G2D actual placement core and durable journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0,held=false;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;
   const storage={digest:d,lock:fn=>{if(held)throw Error("nested");held=true;try{return fn();}finally{held=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},j=journalFactory(S,storage,jc),source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:()=>source.blob,readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob},build=j=>make(f.service,b,{read:()=>f.ctrl},j,budget,git);
   const io=build(j);let first=placement.gitToDrive(io,b,source);
   if(first.status!=="PARENT_MISSING"||f.writes!==0)throw Error("first:"+first.status);
   let folder=io.ensureOneFolder(path,f.ctrl,()=>true);
   if(folder.status!=="FOLDER_CREATED_VERIFIED"||f.writes!==1)throw Error("folder:"+folder.status);
   const reopened=build(journalFactory(S,storage,{...jc,allowInitialize:false}));
   let p=placement.gitToDrive(reopened,b,source);
   if(p.status!=="CORRECT_LOCATION_VERIFIED"||p.receipt.path!==path||p.receipt.destinationReadbackVerified!==true||f.writes!==2)throw Error("placement:"+p.status);
   return placement.gitToDrive(reopened,b,source).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===2;
  });
 }
 test("actual mirror control gated by complete legacy import",()=>{let done=false,held=true,calls=0,binding={digest:H},j={isHeld:()=>held,legacyImportComplete:b=>!!b&&b.digest===H&&done},g=guardV6LegacyMirrorControl({read:()=>{calls++;return ctrl;}},j,()=>binding);if(g.read(path)!==null||calls!==0)return false;done=true;if(g.read(path)!==ctrl||calls!==1)return false;held=false;return g.read(path)===null;});
 test("changed legacy snapshot during control read blocks grant",()=>{let binding={digest:H};const g=guardV6LegacyMirrorControl({read:()=>{binding={digest:"f".repeat(64)};return ctrl;}},{isHeld:()=>true,legacyImportComplete:()=>true},()=>binding);return g.read(path)===null;});
 return tests;
}

/* V6 private legacy index snapshot reader and bounded import entry. */
function readV6LegacySnapshot(io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||!id(b.fileId)||!id(b.folderId)||b.fileId===b.folderId||!id(b.writerId)||io.writerId()!==b.writerId||b.ownerApproved!==true||!hex(b.digest)||!Number.isSafeInteger(b.bytes)||b.bytes<2||b.bytes>8*1024*1024||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_BINDING");
 const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&io.ownerOnly(k)===true;
 function observe(){
  const folder=io.meta(b.folderId),file=io.meta(b.fileId);
  if(!owner(folder,b.folderId)||folder.mimeType!=="application/vnd.google-apps.folder"||!owner(file,b.fileId)||file.mimeType!=="application/json"||!Array.isArray(file.parents)||file.parents.length!==1||file.parents[0]!==b.folderId||String(file.size)!==String(b.bytes))throw Error("V6_LEGACY_SNAPSHOT_LOCATION");
  return [folder.version,file.version,file.name];
 }
 const first=observe(),raw=io.read(b.fileId);
 if(!raw||typeof raw.text!=="string"||raw.bytes!==b.bytes||raw.digest!==b.digest||io.digestText(raw.text)!==b.digest||JSON.stringify(first)!==JSON.stringify(observe())||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_CHANGED");
 return {text:raw.text,digest:b.digest};
}

function novelV6ImportLegacyBatch_(journal,limit){
 // Uses a privately bound, owner-approved immutable index snapshot, never
 // follows the changing V3 live index as if it were a single fixed snapshot.
 return journal.lock(()=>{
  const held=journal.isHeld,props=PropertiesService.getScriptProperties(),name="NOVEL_V6_LEGACY_INDEX_BINDING",bindingText=props.getProperty(name),b=JSON.parse(bindingText||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_LEGACY_WRITER");
  const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
  const snap=readV6LegacySnapshot({
   held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const raw=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=raw.getBytes();if(bytes.length>8*1024*1024)throw Error("V6_LEGACY_SIZE");return {text:raw.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())
  },b);
  if(props.getProperty(name)!==bindingText||!held())throw Error("V6_LEGACY_BINDING_CHANGED");
  return journal.importLegacyBatch(snap,limit);
 });
}

function testV6LegacySnapshot(read){
 const H="a".repeat(64),text="{}",b={fileId:"file",folderId:"folder",writerId:"writer",ownerApproved:true,digest:H,bytes:2},out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const base={held:()=>true,writerId:()=>"writer",meta:k=>({id:k,name:k,ownedByMe:true,shared:false,trashed:false,version:"1",mimeType:k==="file"?"application/json":"application/vnd.google-apps.folder",parents:k==="file"?["folder"]:["root"],size:"2"}),ownerOnly:()=>true,read:()=>({text,bytes:2,digest:H}),digestText:()=>H};
 ok("fixed private snapshot read under writer lock",read(base,b).digest===H);
 ok("owner opt-in and lock required",fails(()=>read(base,{...b,ownerApproved:false}))&&fails(()=>read({...base,held:()=>false},b)));
 ok("snapshot digest not equal to binding rejected",fails(()=>read({...base,read:()=>({text,bytes:2,digest:"b".repeat(64)})},b)));
 ok("permissions and parent position rechecked",fails(()=>read({...base,ownerOnly:()=>false},b))&&fails(()=>read({...base,meta:k=>({...base.meta(k),parents:["other"]})},b)));
 let changed=false;ok("source changes during read rejected",fails(()=>read({...base,meta:k=>({...base.meta(k),version:changed?"2":"1"}),read:()=>{changed=true;return base.read();}},b)));
 return out;
}

function guardV6LegacyMirrorControl(control,journal,readBinding){
 return {read(path){
  const b=readBinding();
  if(!journal.isHeld()||!journal.legacyImportComplete(b))return null;
  const grant=control.read(path);
  if(JSON.stringify(b)!==JSON.stringify(readBinding())||!journal.legacyImportComplete(b))return null;
  return grant;
 }};
}


/* novel_sync_v6/pipeline.js */
/* V6 integration: actual format, private transfer, placement and audit contracts. One representation per step, no global completion claim. */
function createV6Pipeline(format,transfer,placement){
 const h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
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
  if(!p||p.path!==s.path||p.sha256!==s.sha256||p.bytes!==s.bytes||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_PLACEMENT_RECEIPT");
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
  if(!p||p.path!==job.path||p.blob!==job.blob||p.sha256!==job.sha256||p.bytes!==job.bytes||p.destinationLocationVerified!==true||p.destinationReadbackVerified!==true)throw Error("V6_MIRROR_RECEIPT");
  return out("REPRESENTATION_AT_ROUTE",{placement:placed,auditProof:{sourceId:p.id,version:p.version,representation:"DIRECT",blob:p.blob,bytes:p.bytes,readbackVerified:true,path:p.path}});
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
   if(x.kind!==job.kind||x.authority!=="DERIVED_ONLY"||x.phase!=="VERIFIED"||!x.objectId||r.renderVerified!==false||job.kind==="EDITION"&&(!job.stage||x.sourceId!==job.stage.sourceId||x.sourceVersion!==job.stage.sourceVersion||x.sourceSha256!==job.stage.sha256||x.sourceStageId!==job.stage.objectId)||job.kind==="INDEX"&&(!job.scope||x.projectId!==job.scope.projectId||x.lineId!==job.scope.lineId||x.editionId!==job.scope.editionId))throw Error("V6_READING_STORE_IDENTITY");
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
 const nativeJob={sourceId:"src",sourceVersion:"7",kind:"STRUCTURE"},nativePipe=make(format,transfer,placement),nativeCopy={sourceId:"src",sourceVersion:"7",status:"NATIVE_COPY_STRUCTURE_VERIFIED",authority:"PRIVATE_ONLY",overall:"PARTIAL",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:H},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:H},sourceStructure:{sha256:H}};
 const ev=(kind,item,summary)=>({sourceId:"src",sourceVersion:"7",kind,status:"EVIDENCE_VERIFIED",authority:"PRIVATE_EVIDENCE_ONLY",overall:"PARTIAL",receipt:{sourceId:"src",sourceVersion:"7",kind,item,summary,sha256:H,objectId:"artifact"+kind,copyVersion:"1",phase:"VERIFIED",bytes:10}});
 const struct=ev("STRUCTURE","",{structureSha256:H,docsRevision:"rev",imageLocators:["a"],unresolved:[]}),image=ev("IMAGE","a",{locator:"a",structureSha256:H,docsRevision:"rev"}),index=ev("REVISION_INDEX","",{apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionIds:["r1","r2"]}),revision=ev("REVISION_DOCX","r1",{revisionId:"r1"});
 check("native copy and evidence flow through private pipeline without publication proof",nativePipe.nativeStep({nativePreserve:()=>nativeCopy},nativeJob).nativeCopy===nativeCopy&&nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).nativeEvidence===struct&&!nativePipe.nativeEvidenceStep({nativeEvidence:()=>struct},nativeJob).auditProof);
 const e=evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision],"src","7");
 check("native bundle enumerates missing historical exports",e.textStructure.verified&&e.revisionCoverage.status==="REVISION_EXPORTS_PENDING"&&e.revisionCoverage.items[1].captured===false);
 check("same source version and Docs revision required",evaluateV6NativeEvidence(nativeCopy,[struct,{...image,sourceVersion:"8"},index],"src","7").attachments.status==="IMAGE_BYTES_PENDING");
 check("all listed exports never claim all history",evaluateV6NativeEvidence(nativeCopy,[struct,image,index,revision,ev("REVISION_DOCX","r2",{revisionId:"r2"})],"src","7").revisionCoverage.status==="EXPOSED_EXPORTS_CAPTURED_PACKAGE_REVIEW"&&!e.revisionCoverage.verified);
 check("duplicate structure evidence blocks aggregate",!evaluateV6NativeEvidence(nativeCopy,[struct,struct,image,index],"src","7").textStructure.verified);
 const st={sourceId:"src",sourceVersion:"7",objectId:"stage",sha256:H},candidate={status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",authority:"DERIVED_ONLY",overall:"PARTIAL",sourceId:"src",sourceVersion:"7",sourceStageId:"stage",sourceSha256:H,persisted:false,rendered:{authority:"DERIVED_ONLY",renderVerified:false}};
 const renv={reader:{fromStage:()=>candidate},privateIO:{},privateBinding:{},readingCodec:{}};
 const rd=make(format,transfer,placement).readingStep(renv,st,{kind:"conversation"});
 check("reading candidate pipeline never claims publication or persistence",rd.readingCandidate===candidate&&!rd.auditProof&&rd.reading==="NOT_VERIFIED"&&rd.overall==="PARTIAL");
 check("no reading engine holds",make(format,transfer,placement).readingStep({},st,{}).status==="READING_RUNNER_REQUIRED");
 const saved={status:"READING_EDITION_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,receipt:{kind:"EDITION",phase:"VERIFIED",authority:"DERIVED_ONLY",objectId:"edition",sourceId:st.sourceId,sourceVersion:st.sourceVersion,sourceSha256:st.sha256,sourceStageId:st.objectId}};
 const sv=make(format,transfer,placement).readingSaveStep({readingSave:()=>saved},{kind:"EDITION",stage:st});
 check("reading durable bytes never imply full reading verification",sv.readingSaved===saved&&sv.reading==="NOT_VERIFIED"&&!sv.auditProof);
 check("reading store absent holds",make(format,transfer,placement).readingSaveStep({},{kind:"EDITION",stage:st}).status==="READING_STORE_RUNNER_REQUIRED");
 const gpath="小說/作品/原稿.txt",gview={status:"GIT_READING_BYTES_VERIFIED",authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,path:"小說/作品/衍生閱讀/原稿.txt.md",blob:B,outline:[{number:37,id:"v6-turn-37"}]};
 const gr=make(format,transfer,placement).githubReadingStep({githubReading:()=>gview},{sourcePath:gpath});
 check("GitHub reading bytes receipt is not source sync or render proof",gr.githubReading===gview&&gr.reading==="NOT_VERIFIED"&&!gr.auditProof);
 check("missing GitHub reading runner holds",make(format,transfer,placement).githubReadingStep({},{sourcePath:gpath}).status==="GIT_READING_RUNNER_REQUIRED");
 return tests;
}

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


/* novel_sync_v6/native_preservation.gs */
/* V6 native Docs private copy and conservative all-tab structural evidence. Not installed; no publication. */
function v6NativeCanonical(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(v6NativeCanonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+v6NativeCanonical(x[k])).join(",")+"}";}

// Docs tab identifiers are not Drive file identifiers. Real first tab: t.0.
function v6NativeDocsTabId(x){return typeof x==="string"&&x.length>0&&x.length<=180&&/^[A-Za-z0-9_.-]+$/.test(x);}
function inspectV6NativeDocument(doc,digest){
 if(!doc||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_ALL_TABS_REQUIRED");
 let tabs=0,objects=0,linked=0,textUnits=0,nodes=0;const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!v6NativeDocsTabId(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!t.documentTab.body||!Array.isArray(t.documentTab.body.content))throw Error("V6_NATIVE_TAB_STRUCTURE");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CHILD_TABS");
  for(const x of t.childTabs||[])tab(x,depth+1);
 }
 function walk(x,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_STRUCTURE_BUDGET");
  if(x===null||typeof x!=="object")return x;
  if(Array.isArray(x))return x.map(v=>walk(v,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(x).sort()){
   const v=x[k];
   if((k==="contentUri"||k==="contentUrl")&&typeof v==="string"){out[k]="TEMPORARY_URI_OMITTED";objects++;continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&v&&typeof v==="object")objects+=Object.keys(v).length;
   if(["link","richLink","person","embeddedObject","inlineObjectElement","equation","drawingProperties","linkedContentReference"].includes(k))linked++;
   if(k==="textRun"&&v&&typeof v.content==="string")textUnits+=v.content.length;
   out[k]=walk(v,depth+1);
  }return out;
 }
 for(const t of doc.tabs)tab(t,0);
 const c={...doc};delete c.documentId;delete c.revisionId;delete c.title;
 const sha256=digest(v6NativeCanonical(walk(c,0)));
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_NATIVE_DIGEST");
 return {sha256,tabs,objects,linked,textUnits,attachmentReviewRequired:objects>0||linked>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_DOCUMENT_ID_TITLE_REVISION_TEMPORARY_CONTENT_URI"};
}

function createV6NativePreservation(inspect){
 const DOC="application/vnd.google-apps.document",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>v6NativeCanonical(x)===v6NativeCanonical(y);
 function step(io,b,job){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||!job||!id(job.sourceId)||!ver(job.sourceVersion)||job.sourceId===b.folderId)throw Error("V6_NATIVE_BINDING");
  return io.lock(()=>{
   const out=(status,extra={})=>({status,sourceId:job.sourceId,sourceVersion:job.sourceVersion,authority:"PRIVATE_ONLY",overall:"PARTIAL",...extra});
   const key=io.digestText(JSON.stringify(["V6_NATIVE_COPY",b.writerId,b.rootId,b.folderId,job.sourceId,job.sourceVersion]));
   if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_NATIVE_KEY");
   const name="V6_NATIVE_"+key;
   function source(){
    if(!io.checkBinding(b))throw Error("V6_NATIVE_PRIVATE_BINDING");
    const g=io.control(job.sourceId,b),m=io.meta(job.sourceId);
    if(!g||g.privateApproved!==true||!Number.isSafeInteger(g.revision)||!m||m.id!==job.sourceId||m.version!==job.sourceVersion||m.mime!==DOC||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==g.sourceParentId||m.parents[0]===b.folderId||!io.ownerOnly(m.id)||!io.canCopy(m.id))return null;
    return {version:m.version,parent:m.parents[0],name:m.name,grantRevision:g.revision};
   }
   const initial=source();if(!initial)return out("NATIVE_SOURCE_REVIEW");
   const src=io.document(job.sourceId);if(src.documentId!==job.sourceId)throw Error("V6_NATIVE_DOC_ID");
   const evidence=inspect(src,io.digestText),prior=io.get(key);
   if(!same(initial,source()))return out("NATIVE_SOURCE_CHANGED");
   if(prior&&(prior.key!==key||prior.sourceId!==job.sourceId||prior.sourceVersion!==job.sourceVersion||prior.sha256!==evidence.sha256||prior.name!==name||!["DISPATCHED","COPY_OBSERVED"].includes(prior.phase)))return out("NATIVE_INTENT_REVIEW");
   function candidates(){const q=io.find(key,b);return q&&q.complete===true&&Array.isArray(q.items)&&q.items.length<=1?q.items:null;}
   let list=candidates();
   if(!list)return out("NATIVE_COPY_COLLISION_OR_INCOMPLETE");
   if(!prior&&list.length)return out("NATIVE_UNBOUND_COPY_REVIEW");
   if(prior&&!list.length)return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
   let record=prior;
   if(!record){
    io.reserve();list=candidates();
    if(!same(initial,source())||!list||list.length)return out("NATIVE_COPY_RECHECK");
    record={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,sha256:evidence.sha256,name,phase:"DISPATCHED"};
    io.put(key,record);
    if(!same(record,io.get(key))||!same(initial,source()))return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
    io.copy(job.sourceId,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Native:key}});
    list=candidates();if(!list||list.length!==1)return out("NATIVE_COPY_READBACK_PENDING");
   }
   const k=list[0].id,m=io.meta(k);
   if(!id(k)||k===job.sourceId||!m||m.id!==k||m.name!==name||m.mime!==DOC||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Native!==key||!io.ownerOnly(k))return out("NATIVE_COPY_LOCATION_REVIEW");
   if(record.phase==="COPY_OBSERVED"&&(record.objectId!==k||record.copyVersion!==m.version))return out("NATIVE_COPY_CHANGED_REVIEW");
   const copied=io.document(k);if(copied.documentId!==k)throw Error("V6_NATIVE_COPY_DOC_ID");
   const copy=inspect(copied,io.digestText);
   if(!same(m,io.meta(k))||!io.ownerOnly(k)||!same(initial,source()))return out("NATIVE_COPY_OR_SOURCE_CHANGED");
   const next={...record,phase:"COPY_OBSERVED",objectId:k,copyVersion:m.version};
   io.put(key,next);if(!same(next,io.get(key)))throw Error("V6_NATIVE_RECEIPT_READBACK");
   const match=copy.sha256===evidence.sha256,proof={verified:match,status:match?"VERIFIED":"STRUCTURE_DIFFERENCE_REVIEW",evidenceSha256:evidence.sha256};
   return out(match?"NATIVE_COPY_STRUCTURE_VERIFIED":"NATIVE_COPY_STRUCTURE_REVIEW",{objectId:k,copyVersion:m.version,nativeOriginal:proof,textStructure:proof,attachments:{verified:false,status:evidence.attachmentReviewRequired?"ATTACHMENT_BYTES_REQUIRED":"NO_OBJECTS_OBSERVED_NOT_FULL_ATTACHMENT_PROOF"},revisionCoverage:{verified:false,status:"REVISION_CONTENT_NOT_CAPTURED"},sourceStructure:evidence,copyStructure:copy});
  });
 }
 return {step};
}

function buildV6NativeJournal(S,storage,b){
 const scope="v6_native_copy",seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_LOCK");const h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_NATIVE_JOURNAL_BINDING");return h;}
 function lock(fn){if(held)throw Error("V6_NATIVE_NESTED");return storage.lock(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return fn();}finally{held=false;}});}
 function get(k){const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_NATIVE_JOURNAL_RACE");return r.state.rows[k]||null;}
 function put(k,v){
  if(!/^[a-f0-9]{64}$/.test(k)||!v||v.key!==k||!["DISPATCHED","COPY_OBSERVED"].includes(v.phase))throw Error("V6_NATIVE_JOURNAL_ROW");
  const h=header(),old=get(k),base=x=>{const y={...x};delete y.phase;delete y.objectId;delete y.copyVersion;return S.canonical(y);};
  if(!old&&v.phase!=="DISPATCHED"||old&&base(old)!==base(v)||old&&old.phase==="COPY_OBSERVED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_IMMUTABLE");
  if(old&&S.canonical(old)===S.canonical(v))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}

function novelV6NativePreserve_(b,privateIO,journal,budget,job){
 const root="https://www.googleapis.com/drive/v3/files",id=x=>{if(!/^[A-Za-z0-9_-]{1,180}$/.test(x))throw Error("V6_NATIVE_ID");return encodeURIComponent(x);};
 function get(u){const r=budget.call("fetch",()=>UrlFetchApp.fetch(u,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_NATIVE_HTTP_"+r.getResponseCode());if(r.getContent().length>8*1024*1024)throw Error("V6_NATIVE_RESPONSE_BUDGET");return JSON.parse(r.getContentText());}
 const ownerOnly=k=>{const p=get(root+"/"+id(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
 const io={lock:journal.lock,get:journal.get,put:journal.put,checkBinding:privateIO.checkBinding,control:privateIO.control,meta:privateIO.meta,digestText:privateIO.digestText,ownerOnly,
 canCopy:k=>{const m=get(root+"/"+id(k)+"?fields=id%2Ccapabilities(canCopy)&supportsAllDrives=true");return m.id===k&&m.capabilities&&m.capabilities.canCopy===true;},
 document:k=>get("https://docs.googleapis.com/v1/documents/"+id(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),
 find:(key,b)=>{const q="'"+b.folderId+"' in parents and trashed=false and appProperties has { key='novelV6Native' and value='"+key+"' }",r=get(root+"?q="+encodeURIComponent(q)+"&corpora=user&spaces=drive&fields=nextPageToken%2CincompleteSearch%2Cfiles(id)&pageSize=100");return {complete:r.incompleteSearch!==true&&!r.nextPageToken,items:r.files};},
 reserve:()=>budget.reserve({fetch:35,drive:1},5000),
 copy:(k,m)=>budget.call("drive",()=>Drive.Files.copy(m,k,{fields:"id",supportsAllDrives:true}))};
 return createV6NativePreservation(inspectV6NativeDocument).step(io,b,job);
}

function testV6NativePreservation(inspect,make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const doc={documentId:"source",revisionId:"r1",title:"原件",tabs:[{...tab("a","第一分頁\n"),childTabs:[tab("b","第二分頁\n")]}]};
 const inspectDoc=d=>inspect(d,digest);
 ok("nested tabs are included",inspectDoc(doc).tabs===2&&inspectDoc(doc).textUnits===10);
 ok("missing tabs cannot pass",fail(()=>inspectDoc({...doc,tabs:undefined})));
 const changed=JSON.parse(JSON.stringify(doc));changed.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="不同\n";
 ok("second tab change detected",inspectDoc(doc).sha256!==inspectDoc(changed).sha256);
 const withImage=JSON.parse(JSON.stringify(doc));withImage.tabs[0].documentTab.inlineObjects={img:{contentUri:"temporary"}};
 ok("image URI never counts as attachment bytes",inspectDoc(withImage).attachmentReviewRequired);
 const b={writerId:"writer",folderId:"private",rootId:"root",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:true},job={sourceId:"source",sourceVersion:"7"},DOC="application/vnd.google-apps.document";
 function fixture(){
  const f={docs:{source:doc},meta:{source:{id:"source",name:"原件",version:"7",mime:DOC,parents:["src"],ownedByMe:true,shared:false,trashed:false}},writes:0,heads:new Map(),data:new Map(),approved:true,seq:0};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="j"+(++f.seq);f.data.set(k,v);return k;},get:k=>f.data.get(k)};
  f.io=init=>{const j=build(S,f.storage,{...b,allowInitialize:init});return {lock:j.lock,get:j.get,put:j.put,checkBinding:()=>true,control:()=>({privateApproved:f.approved,revision:1,sourceParentId:"src"}),meta:k=>f.meta[k],digestText:digest,ownerOnly:()=>true,canCopy:()=>true,document:k=>f.docs[k],find:()=>({complete:true,items:f.meta.copy?[{id:"copy"}]:[]}),reserve:()=>{},copy:(k,m)=>{f.writes++;f.meta.copy={...m,id:"copy",version:"1",mime:DOC,ownedByMe:true,shared:false,trashed:false};f.docs.copy={...doc,documentId:"copy",title:m.name,revisionId:"r2"};}};};return f;
 }
 const engine=make(inspect);let f=fixture(),r=engine.step(f.io(true),b,job);
 ok("native copy all-tab structure verified but attachments and revisions incomplete: "+r.status,r.status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&r.nativeOriginal.verified&&!r.attachments.verified&&!r.revisionCoverage.verified&&r.overall==="PARTIAL");
 ok("reopened journal prevents duplicate native copy",engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f.meta.copy.version="2";ok("edited native copy not adopted",engine.step(f.io(false),b,job).status==="NATIVE_COPY_CHANGED_REVIEW");
 f=fixture();let io=f.io(true),copy=io.copy;io.copy=(...x)=>{copy(...x);throw Error("lost response");};ok("lost copy response recovered without second write",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f=fixture();io=f.io(true);io.copy=()=>{throw Error("unknown");};ok("ambiguous missing native copy never retried",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.writes===0);
 f=fixture();f.approved=false;ok("unapproved source no write",engine.step(f.io(true),b,job).status==="NATIVE_SOURCE_REVIEW"&&f.writes===0);
 f=fixture();io=f.io(true);copy=io.copy;io.copy=(...x)=>{copy(...x);f.docs.copy={...changed,documentId:"copy",revisionId:"r2"};};ok("different nested tab copy remains review",engine.step(io,b,job).status==="NATIVE_COPY_STRUCTURE_REVIEW");
 return out;
}


/* novel_sync_v6/native_evidence.gs */
/* V6 bounded native evidence capture. Private only. One artifact per step. No full history claim. */
function v6NativeEvidencePlan(doc,allowMissingRevision=false){
 if(!doc||!Array.isArray(doc.tabs)||!doc.tabs.length||typeof doc.documentId!=="string"||(!allowMissingRevision&&(typeof doc.revisionId!=="string"||!doc.revisionId)))throw Error("V6_EVIDENCE_TABS");
 const images=[],unresolved=[];let nodes=0;
 function walk(v,path,depth){
  if(++nodes>500000||depth>100)throw Error("V6_EVIDENCE_STRUCTURE_LIMIT");
  if(v===null||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map((x,i)=>walk(x,path.concat(String(i)),depth+1));
  const o=Object.create(null);
  for(const k of Object.keys(v).sort()){
   const x=v[k],p=path.concat(k);
   if(k==="contentUri"&&typeof x==="string"){
    if(path[path.length-1]==="imageProperties"&&path.some(y=>y==="inlineObjects"||y==="positionedObjects"))images.push({locator:JSON.stringify(p),uri:x});
    else unresolved.push({locator:JSON.stringify(p),kind:"UNKNOWN_CONTENT_URI"});
    o[k]="TEMPORARY_URI_OMITTED";continue;
   }
   if(k==="contentUrl"&&typeof x==="string"){unresolved.push({locator:JSON.stringify(p),kind:"UNKNOWN_CONTENT_URL"});o[k]="TEMPORARY_URI_OMITTED";continue;}
   if(k==="imageProperties"&&x&&typeof x==="object"&&typeof x.contentUri!=="string")unresolved.push({locator:JSON.stringify(p),kind:"IMAGE_URI_UNAVAILABLE"});
   if(["linkedContentReference","richLink","person","embeddedDrawingProperties","drawingProperties","equation","link"].includes(k))unresolved.push({locator:JSON.stringify(p),kind:k});
   o[k]=walk(x,p,depth+1);
  }return o;
 }
 const sanitized=walk(doc,[],0);return {sanitized,images,unresolved};
}

function v6NativeEvidenceImageUrl(uri){
 // The Docs response supplies a temporary capability URL. Never forward OAuth
 // credentials to that URL, follow redirects, or read sourceUri/user hyperlinks.
 return typeof uri==="string"&&uri.length<=8192&&/^https:\/\/(?:[a-z0-9-]+\.)*googleusercontent\.com\/[^\s\\#]*$/i.test(uri);
}

function v6NativeRevisionUrl(uri,sourceId,revisionId){
 // Conservative supported browser-export shape. Unexpected provider shapes
 // remain pending, not followed with credentials.
 if(typeof uri!=="string"||uri.length>8192||!/^[A-Za-z0-9_-]+$/.test(sourceId)||!/^[A-Za-z0-9_-]+$/.test(revisionId))return false;
 const prefix="https://docs.google.com/document/d/"+sourceId+"/export?";
 if(!uri.startsWith(prefix)||/[\s\\#]/.test(uri))return false;
 const q=uri.slice(prefix.length).split("&"),m=Object.create(null);
 for(const p of q){const i=p.indexOf("=");if(i<1)return false;const k=decodeURIComponent(p.slice(0,i)),v=decodeURIComponent(p.slice(i+1));if(Object.prototype.hasOwnProperty.call(m,k)||!["format","revision","id"].includes(k))return false;m[k]=v;}
 return m.format==="docx"&&m.revision===revisionId&&(!m.id||m.id===sourceId);
}

function createV6NativeEvidence(inspect,plan){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(x,y)=>v6NativeCanonical(x)===v6NativeCanonical(y),DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 function step(io,b,job){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.rootId)||!id(b.folderId)||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!job||!id(job.sourceId)||!ver(job.sourceVersion)||!["STRUCTURE","IMAGE","REVISION_INDEX","REVISION_DOCX"].includes(job.kind))throw Error("V6_EVIDENCE_BINDING");
  if(job.kind==="IMAGE"&&(typeof job.locator!=="string"||job.locator.length>4096)||job.kind==="REVISION_DOCX"&&!id(job.revisionId))throw Error("V6_EVIDENCE_ITEM");
  return io.lock(()=>{
   const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"PRIVATE_EVIDENCE_ONLY",sourceId:job.sourceId,sourceVersion:job.sourceVersion,kind:job.kind,...extra});
   function source(){
    if(!io.checkBinding(b))throw Error("V6_EVIDENCE_PRIVATE_BINDING");
    const g=io.control(job.sourceId,b),m=io.meta(job.sourceId);
    if(!g||g.privateApproved!==true||!Number.isSafeInteger(g.revision)||!m||m.id!==job.sourceId||m.version!==job.sourceVersion||m.mime!==DOC||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[g.sourceParentId])||!id(g.sourceParentId)||g.sourceParentId===b.folderId||!io.ownerOnly(m.id)||m.canDownload!==true)return null;
    return {parent:g.sourceParentId,version:m.version,revision:g.revision,name:m.name};
   }
   const first=source();if(!first)return out("EVIDENCE_SOURCE_REVIEW");
   const item=job.kind==="IMAGE"?job.locator:job.kind==="REVISION_DOCX"?job.revisionId:"";
   const key=io.digestText(v6NativeCanonical(["V6_NATIVE_EVIDENCE",b.writerId,b.rootId,b.folderId,job.sourceId,job.sourceVersion,job.kind,item]));
   if(!hex(key))throw Error("V6_EVIDENCE_KEY");
   const prior=io.get(key);
   function verified(j){
    const r=io.readPrivate(j.objectId,b);if(!r)return null;
    const m=r.meta;
    if(!m||m.id!==j.objectId||m.name!==j.name||m.mime!==j.mime||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==key||!io.ownerOnly(m.id)||r.bytes.length!==j.bytes||io.digestBytes(r.bytes)!==j.sha256||j.phase==="VERIFIED"&&j.copyVersion!==m.version)return null;
    return {...j,phase:"VERIFIED",copyVersion:m.version};
   }
   if(prior){
    if(prior.key!==key||prior.sourceId!==job.sourceId||prior.sourceVersion!==job.sourceVersion||prior.kind!==job.kind||prior.item!==item||!id(prior.objectId)||!hex(prior.sha256))throw Error("V6_EVIDENCE_INTENT");
    const r=verified(prior);
    if(!r)return out("EVIDENCE_PRIOR_MISSING_OR_CHANGED_NO_RETRY");
    if(!same(first,source()))return out("EVIDENCE_SOURCE_CHANGED");
    io.put(key,r);if(!same(io.get(key),r))throw Error("V6_EVIDENCE_RECEIPT");
    return out("EVIDENCE_VERIFIED",{receipt:r});
   }
   let bytes,mime,summary={};
   if(job.kind==="STRUCTURE"||job.kind==="IMAGE"){
    const d=io.document(job.sourceId);if(d.documentId!==job.sourceId)throw Error("V6_EVIDENCE_DOCUMENT_ID");
    const structure=inspect(d,io.digestText),p=plan(d);summary={structureSha256:structure.sha256,docsRevision:d.revisionId,imageLocators:p.images.map(x=>x.locator),unresolved:p.unresolved};
    if(v6NativeCanonical(summary).length>131072)return out("EVIDENCE_MANIFEST_TOO_LARGE");
    if(job.kind==="STRUCTURE"){mime="application/json";bytes=io.encode(v6NativeCanonical(p.sanitized));}
    else {
     const list=p.images.filter(x=>x.locator===item);
     if(list.length!==1||!v6NativeEvidenceImageUrl(list[0].uri))return out("IMAGE_URI_REVIEW");
     const r=io.image(list[0].uri);if(!r||!["image/png","image/jpeg","image/gif","image/webp"].includes(r.mime))return out("IMAGE_FORMAT_REVIEW");
     mime=r.mime;bytes=r.bytes;summary={structureSha256:structure.sha256,docsRevision:d.revisionId,locator:item,representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"};
    }
   }else if(job.kind==="REVISION_INDEX"){
    let token=null;const seen=new Set(),ids=new Set(),rows=[];
    for(let n=0;;n++){
     if(n>=32)return out("REVISION_PAGES_DEFERRED");
     const r=io.revisions(job.sourceId,token);
     if(!r||!Array.isArray(r.revisions))throw Error("V6_REVISION_LIST");
     for(const x of r.revisions){if(!id(x.id)||ids.has(x.id))throw Error("V6_REVISION_ID");ids.add(x.id);rows.push({id:x.id,modifiedTime:typeof x.modifiedTime==="string"?x.modifiedTime:null,mimeType:typeof x.mimeType==="string"?x.mimeType:null});}
     token=r.nextPageToken||null;if(!token)break;
     if(typeof token!=="string"||seen.has(token))throw Error("V6_REVISION_CURSOR");seen.add(token);
    }
    summary={revisionIds:rows.map(x=>x.id),apiPagesComplete:true,providerHistoryMayBeIncomplete:true};
    if(v6NativeCanonical(summary).length>131072)return out("REVISION_MANIFEST_TOO_LARGE");
    mime="application/json";bytes=io.encode(v6NativeCanonical({sourceId:job.sourceId,sourceVersion:job.sourceVersion,revisions:rows,providerHistoryMayBeIncomplete:true}));
   }else{
    const r=io.revision(job.sourceId,job.revisionId),url=r&&r.exportLinks&&r.exportLinks[DOCX];
    if(!r||r.id!==job.revisionId||!v6NativeRevisionUrl(url,job.sourceId,job.revisionId))return out("REVISION_EXPORT_LINK_REVIEW");
    bytes=io.revisionBytes(url);mime=DOCX;
    if(!bytes||bytes.length<4||[80,75,3,4].some((v,i)=>(bytes[i]&255)!==v))return out("REVISION_EXPORT_FORMAT_REVIEW");
    summary={revisionId:job.revisionId,representation:"REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY"};
   }
   if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<1||bytes.length>b.maxBytes)return out("EVIDENCE_SIZE_REVIEW");
   const sha256=io.digestBytes(bytes);if(!hex(sha256))throw Error("V6_EVIDENCE_DIGEST");
   if((job.kind==="IMAGE"||job.kind==="REVISION_DOCX")&&typeof io.auditBinary==="function"){
    const d=io.auditBinary(bytes,mime);
    if(!d||d.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||d.complete!==false||d.sha256!==sha256||d.bytes!==bytes.length||d.mime!==mime)throw Error("V6_EVIDENCE_BINARY_DIAGNOSTIC");
    summary.binaryDiagnostic={status:d.status,sha256,bytes:bytes.length,mime,complete:false,crcVerified:d.crcVerified===true,signatureVerified:d.signatureVerified===true,mediaCount:Array.isArray(d.media)?d.media.length:d.mediaCount||0,externalRelationshipsUnverified:d.externalRelationshipsUnverified||0};
   }
   const j={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,kind:job.kind,item,objectId:io.allocateId(),name:"V6_EVIDENCE_"+key,mime,bytes:bytes.length,sha256,summary,phase:"WRITE_INTENT"};
   if(!id(j.objectId))throw Error("V6_EVIDENCE_OBJECT_ID");
   io.reserve();if(!same(first,source())||io.get(key))return out("EVIDENCE_SOURCE_CHANGED");
   io.put(key,j);if(!same(io.get(key),j)||!same(first,source()))return out("EVIDENCE_WRITE_RECHECK");
   io.createPrivate(j,bytes,b);
   const r=verified(j);if(!r)return out("EVIDENCE_READBACK_PENDING");
   io.put(key,r);if(!same(io.get(key),r))throw Error("V6_EVIDENCE_RECEIPT");
   return out(same(first,source())?"EVIDENCE_VERIFIED":"EVIDENCE_HISTORICAL_ONLY",{receipt:r});
  });
 }
 return {step};
}

function testV6NativeEvidence(make,inspect,plan){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{s=typeof s==="string"?s:JSON.stringify(s);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const url="https://lh3.googleusercontent.com/private-capability",doc={documentId:"source",revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:url}}}}}}}]};
 const p=plan(doc),loc=p.images[0].locator;
 ok("temporary image capability absent from structure bytes",!JSON.stringify(p.sanitized).includes(url)&&p.images.length===1);
 ok("external, lookalike, redirect-prone URL blocked",!v6NativeEvidenceImageUrl("https://googleusercontent.com.evil.test/x")&&!v6NativeEvidenceImageUrl("https://evil.test/x")&&v6NativeEvidenceImageUrl(url));
 const rev="https://docs.google.com/document/d/source/export?format=docx&revision=rev1";
 ok("revision URL is bound to exact source and revision",v6NativeRevisionUrl(rev,"source","rev1")&&!v6NativeRevisionUrl(rev,"other","rev1")&&!v6NativeRevisionUrl(rev+"&revision=rev2","source","rev1"));
 const b={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000},job={sourceId:"source",sourceVersion:"7",kind:"STRUCTURE"};
 const engine=make(inspect,plan);
 function fixture(){
  const f={journal:new Map(),objects:new Map(),writes:0,version:"7",allowed:true,seq:0};
  f.io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:f.allowed,revision:1,sourceParentId:"src"}),meta:k=>({id:k,version:f.version,name:"原件",mime:"application/vnd.google-apps.document",ownedByMe:true,shared:false,trashed:false,parents:["src"],canDownload:true}),ownerOnly:()=>true,document:()=>doc,digestText:digest,digestBytes:digest,encode:s=>Array.from(s).map(c=>c.charCodeAt(0)),get:k=>f.journal.get(k)||null,put:(k,v)=>f.journal.set(k,v),allocateId:()=> "object"+(++f.seq),reserve:()=>{},createPrivate:(j,bytes)=>{f.writes++;f.objects.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:["private"],appProperties:{novelV6Writer:"writer",novelV6Intent:j.key}},bytes});},readPrivate:k=>f.objects.get(k)||null,image:()=>({mime:"image/png",bytes:[137,80,78,71]}),revisions:(k,t)=>t?{revisions:[{id:"rev2"}]}:{revisions:[{id:"rev1"}],nextPageToken:"next"},revision:()=>({id:"rev1",exportLinks:{"application/vnd.openxmlformats-officedocument.wordprocessingml.document":rev}}),revisionBytes:()=>[80,75,3,4,1]};
  return f;
 }
 let f=fixture(),r=engine.step(f.io,b,job);ok("private structure bytes verified separately",r.status==="EVIDENCE_VERIFIED"&&r.receipt.summary.imageLocators[0]===loc&&f.writes===1);
 ok("rerun reads preserved bytes without another write",engine.step(f.io,b,job).status==="EVIDENCE_VERIFIED"&&f.writes===1);
 r=engine.step(f.io,b,{...job,kind:"IMAGE",locator:loc});ok("image bytes recorded as rendered representation",r.receipt.summary.representation==="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"&&f.writes===2);
 f.io.auditBinary=(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:digest(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_REVIEW"});
 const g=fixture();g.io.auditBinary=f.io.auditBinary;const revAudit=engine.step(g.io,b,{...job,kind:"REVISION_DOCX",revisionId:"rev1"});
 ok("revision export bytes preserved while package review remains explicit",revAudit.status==="EVIDENCE_VERIFIED"&&revAudit.receipt.summary.binaryDiagnostic.status==="OFFICE_PACKAGE_REVIEW"&&revAudit.receipt.summary.binaryDiagnostic.complete===false&&g.writes===1);
 g.io.auditBinary=(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:true,sha256:digest(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_CHECKS_PASSED"});
 ok("binary diagnostic cannot assert complete native preservation",fail(()=>engine.step(g.io,b,{...job,kind:"IMAGE",locator:loc}))&&g.writes===1);
 r=engine.step(f.io,b,{...job,kind:"REVISION_INDEX"});ok("all API pages captured without claiming all history",r.receipt.summary.revisionIds.length===2&&r.receipt.summary.providerHistoryMayBeIncomplete);
 r=engine.step(f.io,b,{...job,kind:"REVISION_DOCX",revisionId:"rev1"});ok("revision export separately verified",r.status==="EVIDENCE_VERIFIED"&&r.receipt.summary.revisionId==="rev1");
 f=fixture();f.allowed=false;ok("no private approval no read/write",engine.step(f.io,b,job).status==="EVIDENCE_SOURCE_REVIEW"&&f.writes===0);
 f=fixture();let save=f.io.createPrivate;f.io.createPrivate=(...x)=>{save(...x);throw Error("lost response")};ok("lost binary write response recovered from reserved identity",fail(()=>engine.step(f.io,b,job))&&engine.step(f.io,b,job).status==="EVIDENCE_VERIFIED"&&f.writes===1);
 f=fixture();r=engine.step(f.io,b,job);f.objects.delete(r.receipt.objectId);ok("missing historical evidence not silently recreated",engine.step(f.io,b,job).status==="EVIDENCE_PRIOR_MISSING_OR_CHANGED_NO_RETRY");
 f=fixture();f.io.revisions=()=>({revisions:[],nextPageToken:"same"});ok("repeated revision cursor fails",fail(()=>engine.step(f.io,b,{...job,kind:"REVISION_INDEX"}))&&f.writes===0);
 return out;
}

function buildV6NativeEvidenceJournal(S,storage,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_EVIDENCE_JOURNAL_CONFIG");
 const scope="v6_native_evidence",seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_EVIDENCE_LOCK");const h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_EVIDENCE_JOURNAL_BINDING");return h;}
 function lock(fn){if(held)throw Error("V6_EVIDENCE_NESTED");return storage.lock(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return fn();}finally{held=false;}});}
 function getMany(keys){
  if(!Array.isArray(keys)||keys.length>1024||new Set(keys).size!==keys.length||keys.some(k=>!hex(k)))throw Error("V6_EVIDENCE_JOURNAL_KEYS");
  const h=header(),r=store.loadKeys(keys);if(!r||r.state.revision!==h.state.revision)throw Error("V6_EVIDENCE_JOURNAL_RACE");
  return keys.map(k=>r.state.rows[k]||null);
 }
 function get(k){return getMany([k])[0];}
 function put(k,v){
  if(!hex(k)||!v||v.key!==k||!id(v.objectId)||!id(v.sourceId)||v.objectId===v.sourceId||!hex(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>8*1024*1024||v.name!=="V6_EVIDENCE_"+k||!["STRUCTURE","IMAGE","REVISION_INDEX","REVISION_DOCX"].includes(v.kind)||!["WRITE_INTENT","VERIFIED"].includes(v.phase)||v.phase==="VERIFIED"&&!/^[0-9]{1,40}$/.test(v.copyVersion||"")||S.canonical(v.summary).length>131072)throw Error("V6_EVIDENCE_JOURNAL_ROW");
  const h=header(),old=get(k),base=x=>{const y={...x};delete y.phase;delete y.copyVersion;return S.canonical(y);};
  if(!old&&v.phase!=="WRITE_INTENT"||old&&base(old)!==base(v)||old&&old.phase==="VERIFIED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_EVIDENCE_JOURNAL_IMMUTABLE");
  if(old&&S.canonical(old)===S.canonical(v))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_EVIDENCE_JOURNAL_READBACK");
 }
 return {lock,get,getMany,put};
}

function novelV6NativeEvidence_(b,privateIO,journal,budget,job){
 const root="https://www.googleapis.com/drive/v3/files/",id=x=>{if(!/^[A-Za-z0-9_-]{1,180}$/.test(x))throw Error("V6_EVIDENCE_ID");return encodeURIComponent(x);};
 function get(url,auth,cap){
  let r;try{r=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:auth?{Authorization:"Bearer "+ScriptApp.getOAuthToken()}:{},followRedirects:false,muteHttpExceptions:true}));}catch(e){if(e&&e.v5Deferred)throw e;throw Error("V6_EVIDENCE_FETCH_FAILED");}
  budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_EVIDENCE_HTTP_"+r.getResponseCode());const bytes=r.getContent();if(bytes.length>cap)throw Error("V6_EVIDENCE_RESPONSE_LIMIT");return {bytes,response:r};
 }
 const json=u=>JSON.parse(get(u,true,8*1024*1024).response.getContentText());
 const io={lock:journal.lock,get:journal.get,put:journal.put,checkBinding:privateIO.checkBinding,control:privateIO.control,meta:privateIO.meta,digestText:privateIO.digestText,digestBytes:privateIO.digestBytes,allocateId:privateIO.allocateId,readPrivate:privateIO.readPrivate,createPrivate:privateIO.createPrivate,
  encode:s=>Utilities.newBlob(s,"application/json").getBytes(),
  ownerOnly:k=>{const p=json(root+id(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  document:k=>json("https://docs.googleapis.com/v1/documents/"+id(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),
  image:u=>{if(!v6NativeEvidenceImageUrl(u))throw Error("V6_IMAGE_HOST");const r=get(u,false,b.maxBytes),h=r.response.getAllHeaders(),k=Object.keys(h).find(k=>k.toLowerCase()==="content-type");return {bytes:r.bytes,mime:String(h[k]||"").split(";")[0].trim().toLowerCase()};},
  revisions:(k,t)=>json(root+id(k)+"/revisions?pageSize=100&fields=nextPageToken%2Crevisions(id%2CmodifiedTime%2CmimeType)"+(t?"&pageToken="+encodeURIComponent(t):"")),
  revision:(k,v)=>json(root+id(k)+"/revisions/"+id(v)+"?fields=id%2CexportLinks"),
  revisionBytes:u=>{if(!v6NativeRevisionUrl(u,job.sourceId,job.revisionId))throw Error("V6_REVISION_HOST");return get(u,true,b.maxBytes).bytes;},
  auditBinary:(bytes,mime)=>auditV6BinaryPackage(bytes,mime,novelV6BinaryAuditEnvironment_(budget)),
  reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
 return createV6NativeEvidence(inspectV6NativeDocument,v6NativeEvidencePlan).step(io,b,job);
}

function testV6EvidenceJournal(build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)},b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",allowInitialize:true},k="a".repeat(64),r={key:k,objectId:"object",sourceId:"source",sourceVersion:"7",sha256:"b".repeat(64),bytes:7,name:"V6_EVIDENCE_"+k,kind:"STRUCTURE",summary:{},phase:"WRITE_INTENT"};
 let j=build(S,storage,b);j.lock(()=>j.put(k,r));j=build(S,storage,{...b,allowInitialize:false});
 ok("durable intent survives new invocation",j.lock(()=>j.get(k).phase==="WRITE_INTENT"));
 ok("bounded batch lookup distinguishes absent receipts",j.lock(()=>j.getMany([k,"c".repeat(64)])[0].phase==="WRITE_INTENT"&&j.getMany(["c".repeat(64)])[0]===null));
 j.lock(()=>j.put(k,{...r,phase:"VERIFIED",copyVersion:"1"}));
 ok("verified receipt immutable",j.lock(()=>fail(()=>j.put(k,{...r,phase:"VERIFIED",copyVersion:"2"}))));
 ok("bound writer/folder cannot change",fail(()=>build(S,storage,{...b,folderId:"other",allowInitialize:false}).lock(()=>true)));
 return out;
}


/* novel_sync_v6/office_audit.gs */
/* Private diagnostics of verified binary stages. Bounded ZIP/DEFLATE only.
 * Never execute macros, fetch linked objects, extract paths, or rewrite files. */
function v6OfficeInflate(input,expected,check){
 if(!Number.isSafeInteger(expected)||expected<0||expected>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
 const out=new Uint8Array(expected);let bit=0,pos=0,steps=0;
 function pulse(){if((++steps&16383)===0)check();}
 function read(n){if(bit+n>input.length*8)throw Error("ZIP_DEFLATE_TRUNCATED");let v=0;for(let i=0;i<n;i++,bit++)v|=((input[bit>>>3]>>>(bit&7))&1)<<i;return v;}
 function tree(lengths){
  const counts=Array(16).fill(0),next=Array(16).fill(0),tables=Array.from({length:16},()=>new Map());
  for(const n of lengths){if(!Number.isInteger(n)||n<0||n>15)throw Error("ZIP_HUFFMAN_LENGTH");if(n)counts[n]++;}
  let code=0,left=1;for(let i=1;i<=15;i++){left=left*2-counts[i];if(left<0)throw Error("ZIP_HUFFMAN_OVERSUBSCRIBED");code=(code+counts[i-1])<<1;next[i]=code;}
  for(let i=0;i<lengths.length;i++)if(lengths[i])tables[lengths[i]].set(next[lengths[i]]++,i);
  return tables;
 }
 function symbol(t){let c=0;for(let n=1;n<=15;n++){c=(c<<1)|read(1);if(t[n].has(c))return t[n].get(c);}throw Error("ZIP_HUFFMAN_CODE");}
 const lenBase=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],lenExtra=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],distBase=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],distExtra=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 const fixed=()=>[tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),tree(Array(32).fill(5))];
 function dynamic(){
  const nl=read(5)+257,nd=read(5)+1,nc=read(4)+4;if(nl>286||nd>32)throw Error("ZIP_HUFFMAN_HEADER");
  const cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[order[i]]=read(3);
  const t=tree(cl),all=[];
  while(all.length<nl+nd){const x=symbol(t);if(x<16)all.push(x);else{if(x===16&&!all.length)throw Error("ZIP_HUFFMAN_REPEAT");const n=x===16?read(2)+3:x===17?read(3)+3:read(7)+11,v=x===16?all[all.length-1]:0;if(all.length+n>nl+nd)throw Error("ZIP_HUFFMAN_REPEAT");for(let i=0;i<n;i++)all.push(v);}}
  if(!all[256])throw Error("ZIP_DEFLATE_END_CODE");return [tree(all.slice(0,nl)),tree(all.slice(nl))];
 }
 let last=false;while(!last){
  pulse();last=read(1)===1;const type=read(2);
  if(type===0){bit=(bit+7)&~7;const n=read(16),inv=read(16);if((n^inv)!==65535||pos+n>expected||bit+n*8>input.length*8)throw Error("ZIP_DEFLATE_STORED");out.set(input.subarray(bit>>>3,(bit>>>3)+n),pos);pos+=n;bit+=n*8;continue;}
  if(type===3)throw Error("ZIP_DEFLATE_TYPE");
  const [lit,dist]=type===1?fixed():dynamic();
  while(true){pulse();const x=symbol(lit);if(x===256)break;if(x<256){if(pos>=expected)throw Error("ZIP_EXPANSION_MISMATCH");out[pos++]=x;continue;}
   if(x>285)throw Error("ZIP_DEFLATE_LENGTH");const n=lenBase[x-257]+read(lenExtra[x-257]),d=symbol(dist);if(d>29)throw Error("ZIP_DEFLATE_DISTANCE");const back=distBase[d]+read(distExtra[d]);if(back>pos||pos+n>expected)throw Error("ZIP_EXPANSION_MISMATCH");for(let i=0;i<n;i++){out[pos]=out[pos-back];pos++;}
  }
 }
 if(pos!==expected||Math.ceil(bit/8)!==input.length)throw Error("ZIP_EXPANSION_MISMATCH");check();return out;
}
function v6OfficeCrc(bytes,check=()=>{}){
 const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});let crc=0xffffffff;
 for(let i=0;i<bytes.length;i++){if((i&65535)===0)check();crc=table[(crc^bytes[i])&255]^(crc>>>8);}return (crc^0xffffffff)>>>0;
}
function v6OfficeZip(raw,check=()=>{}){
 if(!raw||!Number.isSafeInteger(raw.length)||raw.length<22||raw.length>8*1024*1024)throw Error("ZIP_RAW_LIMIT");
 const b=Uint8Array.from(raw),u16=i=>{if(i<0||i+2>b.length)throw Error("ZIP_BOUNDS");return b[i]|b[i+1]<<8;},u32=i=>(u16(i)|u16(i+2)<<16)>>>0;
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))throw Error("ZIP_SINGLE_DISK_REQUIRED");
 const n=u16(e+10),size=u32(e+12),start=u32(e+16);
 if(!n||n>2048||start+size!==e)throw Error("ZIP_CENTRAL_LIMIT");
 const rows=[],seen=new Set();let at=start,total=0;
 const str=(p,n)=>{if(p<0||p+n>b.length||!n||n>1024)throw Error("ZIP_NAME");let s="";for(let i=p;i<p+n;i++){if(b[i]<32||b[i]>126)throw Error("ZIP_NONASCII_PART_REVIEW");s+=String.fromCharCode(b[i]);}return s;};
 function extras(p,n){const end=p+n;if(end>b.length)throw Error("ZIP_EXTRA");while(p<end){if(p+4>end||u16(p)===1)throw Error("ZIP64_OR_EXTRA_REVIEW");const k=u16(p+2);p+=4+k;}if(p!==end)throw Error("ZIP_EXTRA");}
 for(let i=0;i<n;i++){
  check();if(at+46>e||u32(at)!==0x02014b50)throw Error("ZIP_CENTRAL_HEADER");
  const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),compressed=u32(at+20),expanded=u32(at+24),nl=u16(at+28),xl=u16(at+30),cl=u16(at+32),disk=u16(at+34),offset=u32(at+42),end=at+46+nl+xl+cl;
  if(end>e||disk||(flags&~0x080e)!==0||![0,8].includes(method)||method===0&&compressed!==expanded||expanded>16*1024*1024||compressed>8*1024*1024)throw Error("ZIP_UNSUPPORTED_ENTRY");
  const name=str(at+46,nl),directory=name.endsWith("/"),parts=(directory?name.slice(0,-1):name).split("/");
  if(parts.some(x=>!x||x==="."||x===".."||x.includes("\\")||x.includes(":"))||seen.has(name)||directory&&expanded!==0)throw Error("ZIP_UNSAFE_PART");
  seen.add(name);extras(at+46+nl,xl);total+=expanded;if(total>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
  if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)throw Error("ZIP_LOCAL_HEADER");
  const lnl=u16(offset+26),lxl=u16(offset+28),p=offset+30+lnl+lxl;
  if(p+compressed>start||str(offset+30,lnl)!==name)throw Error("ZIP_LOCAL_NAME_OR_SIZE");
  extras(offset+30+lnl,lxl);
  const lc=u32(offset+14),ls=u32(offset+18),lu=u32(offset+22),descriptor=(flags&8)!==0;
  if(descriptor?((lc!==0&&lc!==crc)||(ls!==0&&ls!==compressed)||(lu!==0&&lu!==expanded)):(lc!==crc||ls!==compressed||lu!==expanded))throw Error("ZIP_LOCAL_MISMATCH");
  let tail=p+compressed;
  if(descriptor){if(u32(tail)===0x08074b50)tail+=4;if(tail+12>start||u32(tail)!==crc||u32(tail+4)!==compressed||u32(tail+8)!==expanded)throw Error("ZIP_DESCRIPTOR");tail+=12;}
  rows.push({name,directory,offset,tail,p,compressed,expanded,crc,method});at=end;
 }
 if(at!==e)throw Error("ZIP_CENTRAL_SIZE");
 let end=0;for(const row of rows.slice().sort((a,z)=>a.offset-z.offset)){if(row.offset!==end)throw Error("ZIP_OVERLAP_OR_GAP");end=row.tail;}if(end!==start)throw Error("ZIP_LOCAL_SIZE");
 const members=new Map();
 for(const row of rows){check();const chunk=b.subarray(row.p,row.p+row.compressed),data=row.method===0?chunk:v6OfficeInflate(chunk,row.expanded,check);if(data.length!==row.expanded||v6OfficeCrc(data,check)!==row.crc)throw Error("ZIP_CRC_MISMATCH");if(!row.directory)members.set(row.name,data);}
 return {members,expandedBytes:total};
}
function v6OfficeMimeKind(mime){
 return ({"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"DOCX","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"XLSX","application/vnd.openxmlformats-officedocument.presentationml.presentation":"PPTX"})[mime]||null;
}
function v6ImageSignature(bytes,mime){
 const a=Array.from(bytes.slice(0,16),x=>x&255),prefix=x=>x.every((v,i)=>a[i]===v);
 if(mime==="image/png")return prefix([137,80,78,71,13,10,26,10]);
 if(mime==="image/jpeg")return prefix([255,216,255]);
 if(mime==="image/gif")return prefix([71,73,70,56,55,97])||prefix([71,73,70,56,57,97]);
 if(mime==="image/webp")return prefix([82,73,70,70])&&[87,69,66,80].every((v,i)=>a[i+8]===v);
 return null;
}
function auditV6BinaryPackage(bytes,mime,env){
 const authority="PRIVATE_DIAGNOSTIC_ONLY",sha256=env.digestBytes(bytes),base={schema:1,authority,sha256,bytes:bytes.length,mime,complete:false};
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_BINARY_HASH");
 const kind=v6OfficeMimeKind(mime);
 if(!kind){const valid=v6ImageSignature(bytes,mime);return {...base,status:valid===null?"BINARY_FORMAT_REVIEW":valid?"IMAGE_SIGNATURE_VERIFIED":"IMAGE_SIGNATURE_REVIEW",signatureVerified:valid===true};}
 try{
  const z=v6OfficeZip(bytes,env.check),m=z.members,types=m.get("[Content_Types].xml"),rels=m.get("_rels/.rels");
  if(!types||!rels)throw Error("OFFICE_ROOTS");
  const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",xml=new Map(),defaults=new Map(),overrides=new Map(),main=[],unresolved=[],missing=[];
  for(const [name,data] of m){
   if(!/\.(xml|rels)$/i.test(name))continue;
   env.check();if(data.length>2*1024*1024)throw Error("OFFICE_XML_LIMIT");
   const text=env.decode(data);if(typeof text!=="string"||text.includes("\u0000")||/<!\s*(?:DOCTYPE|ENTITY)/i.test(text))throw Error("OFFICE_XML_REVIEW");
   const node=env.parseXml(text);if(!node||typeof node.name!=="string"||typeof node.ns!=="string")throw Error("OFFICE_XML_PARSE");xml.set(name,node);
  }
  const type=xml.get("[Content_Types].xml");if(type.name!=="Types"||type.ns!==CT||!Array.isArray(type.children))throw Error("OFFICE_CONTENT_TYPES");
  for(const t of type.children){const a=t.attrs||{};
   if(t.ns!==CT||!a.ContentType)throw Error("OFFICE_CONTENT_TYPE");
   if(t.name==="Default"){const k=(a.Extension||"").toLowerCase();if(!k||defaults.has(k))throw Error("OFFICE_CONTENT_TYPE");defaults.set(k,a.ContentType);}
   else if(t.name==="Override"){const k=decodeURIComponent(a.PartName||"").replace(/^\//,"");if(!m.has(k)||overrides.has(k))throw Error("OFFICE_CONTENT_TYPE");overrides.set(k,a.ContentType);}
   else throw Error("OFFICE_CONTENT_TYPE");
  }
  for(const name of m.keys())if(name!=="[Content_Types].xml"&&!overrides.has(name)&&!defaults.has(name.split(".").pop().toLowerCase()))missing.push(name);
  function resolve(owner,target){
   if(typeof target!=="string"||!target||/[\\?#]/.test(target)||/^[a-z][a-z0-9+.-]*:/i.test(target)||target.startsWith("//"))return null;
   const t=decodeURIComponent(target);if(/[\\?#:\u0000-\u001f]/.test(t))return null;
   const a=t.startsWith("/")?[]:owner.slice(),parts=t.replace(/^\//,"").split("/");
   for(const p of parts){if(p===".."){if(!a.length)return null;a.pop();}else if(p!=="."){if(!p)return null;a.push(p);}}
   return a.join("/");
  }
  let external=0,internal=0;
  for(const [name,node] of xml){
   if(!name.endsWith(".rels"))continue;
   if(node.name!=="Relationships"||node.ns!==REL||!Array.isArray(node.children))throw Error("OFFICE_RELATIONSHIPS");
   const parts=name.split("/"),leaf=parts.pop();if(parts.pop()!=="_rels"||name!=="_rels/.rels"&&!m.has([...parts,leaf.slice(0,-5)].join("/")))throw Error("OFFICE_RELATIONSHIP_OWNER");
   const ids=new Set();
   for(const t of node.children){const a=t.attrs||{};if(t.name!=="Relationship"||t.ns!==REL||!a.Id||ids.has(a.Id)||!a.Type||!a.Target)throw Error("OFFICE_RELATIONSHIP");ids.add(a.Id);
    if(a.TargetMode==="External"){external++;continue;}if(a.TargetMode&&a.TargetMode!=="Internal")throw Error("OFFICE_RELATIONSHIP_MODE");
    internal++;const dest=resolve(parts,a.Target);if(!dest||!m.has(dest))unresolved.push({part:name,id:a.Id});
    if(name==="_rels/.rels"&&a.Type.endsWith("/officeDocument"))main.push(dest);
   }
  }
  const expected={DOCX:["word/document.xml","document","http://schemas.openxmlformats.org/wordprocessingml/2006/main"],XLSX:["xl/workbook.xml","workbook","http://schemas.openxmlformats.org/spreadsheetml/2006/main"],PPTX:["ppt/presentation.xml","presentation","http://schemas.openxmlformats.org/presentationml/2006/main"]}[kind],root=xml.get(expected[0]);
  const mainType={DOCX:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",XLSX:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",PPTX:"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"}[kind];
  if(main.length!==1||main[0]!==expected[0]||!root||root.name!==expected[1]||root.ns!==expected[2]||(overrides.get(expected[0])||defaults.get("xml"))!==mainType)throw Error("OFFICE_MAIN_PART");
  const media=[];for(const [part,data] of m)if(/\/(?:media|embeddings)\//.test(part)){env.check();media.push({part,bytes:data.length,sha256:env.digestBytes(data)});}
  const result={...base,kind,status:missing.length||unresolved.length?"OFFICE_PACKAGE_REVIEW":external?"OFFICE_PACKAGE_EXTERNAL_REVIEW":"OFFICE_PACKAGE_CHECKS_PASSED",crcVerified:true,members:m.size,expandedBytes:z.expandedBytes,xmlParts:xml.size,internalRelationships:internal,externalRelationshipsUnverified:external,unresolvedInternalRelationships:unresolved,missingContentTypes:missing,media,renderVerified:false};
  if(JSON.stringify(result).length>120000)return {...base,kind,status:"OFFICE_PACKAGE_SUMMARY_LIMIT",crcVerified:true,members:m.size,mediaCount:media.length,externalRelationshipsUnverified:external};
  return result;
 }catch(e){if(e?.v5Deferred)throw e;return {...base,kind,status:"OFFICE_PACKAGE_REVIEW",reason:/^(ZIP|OFFICE)_[A-Z0-9_]+$/.test(e?.message||"")?e.message:"OFFICE_XML_OR_PACKAGE_REVIEW"};}
}
function novelV6BinaryAuditEnvironment_(budget){
 const signed=bytes=>Array.from(bytes,x=>(x&255)>127?(x&255)-256:(x&255)),digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,signed(bytes)).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return {check:()=>budget.check(),digestBytes,decode:bytes=>{
  const b=signed(bytes),text=Utilities.newBlob(b).getDataAsString("UTF-8"),round=Utilities.newBlob(text,"text/plain").getBytes();
  if(round.length!==b.length||round.some((x,i)=>x!==b[i]))throw Error("OFFICE_XML_ENCODING");return text;
 },parseXml:text=>{
  const root=XmlService.parse(text).getRootElement(),name=root.getName(),ns=root.getNamespace().getURI(),out={name,ns};
  if(name==="Types"||name==="Relationships"){const children=root.getChildren();if(children.length>10000)throw Error("OFFICE_XML_CHILD_LIMIT");out.children=children.map(c=>({name:c.getName(),ns:c.getNamespace().getURI(),attrs:Object.fromEntries(c.getAttributes().map(x=>[x.getName(),x.getValue()]))}));}
  return out;
 }};
}
function testV6OfficePackage(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},ascii=s=>Array.from(s,c=>c.charCodeAt(0)),crc=v6OfficeCrc;
 function zip(entries){
  const local=[],central=[],push=(a,v,n)=>{for(let i=0;i<n;i++)a.push((v>>>(i*8))&255);};
  for(const [name,raw,compressed=null] of entries){
   const data=compressed||raw,method=compressed?8:0,c=crc(raw),nm=ascii(name),off=local.length;
   push(local,0x04034b50,4);push(local,20,2);push(local,0,2);push(local,method,2);push(local,0,4);push(local,c,4);push(local,data.length,4);push(local,raw.length,4);push(local,nm.length,2);push(local,0,2);local.push(...nm,...data);
   push(central,0x02014b50,4);push(central,20,2);push(central,20,2);push(central,0,2);push(central,method,2);push(central,0,4);push(central,c,4);push(central,data.length,4);push(central,raw.length,4);push(central,nm.length,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,4);push(central,off,4);central.push(...nm);
  }
  const a=[...local,...central];push(a,0x06054b50,4);push(a,0,4);push(a,entries.length,2);push(a,entries.length,2);push(a,central.length,4);push(a,local.length,4);push(a,0,2);return a;
 }
 ok("CRC32 standard reference vector",crc(ascii("123456789"))===0xcbf43926);
 const fixed=[203,72,205,201,201,7,0],hello=ascii("hello");
 ok("bounded fixed Huffman DEFLATE",Array.from(v6OfficeInflate(Uint8Array.from(fixed),5,()=>{})).join()===hello.join());
 const dyn=[237,203,177,17,128,48,12,4,193,86,190,15,234,121,99,37,210,140,109,12,229,51,148,64,126,249,110,165,181,238,210,234,195,86,171,107,168,197,182,102,60,154,222,78,57,206,190,148,241,65,231,161,98,48,24,12,6,131,193,96,48,24,12,6,131,193,96,48,24,63,199,11];
 ok("Python zlib dynamic Huffman reference vector",Array.from(v6OfficeInflate(Uint8Array.from(dyn),5000,()=>{})).join()===ascii("one two three four five six seven eight nine ten; ".repeat(100)).join());
 ok("Python zlib stored block reference vector",Array.from(v6OfficeInflate(Uint8Array.from([1,3,0,252,255,97,98,99]),3,()=>{})).join()===ascii("abc").join());
 ok("reject truncated dynamic stream and trailing data",fails(()=>v6OfficeInflate(Uint8Array.from(dyn.slice(0,-1)),5000,()=>{}))&&fails(()=>v6OfficeInflate(Uint8Array.from([...dyn,0]),5000,()=>{})));
 ok("declared expansion cap enforced before output",fails(()=>v6OfficeInflate(Uint8Array.from(fixed),4,()=>{})));
 const z=zip([["word/document.xml",hello,fixed],["word/media/a.png",[1,2,3]]]);
 ok("stored and deflated ZIP parts verified",v6OfficeZip(z).members.size===2&&v6OfficeZip(z).expandedBytes===8);
 const descriptorZip="504b030414000800080020148a5d00000000000000000000000010000000776f72642f6d656469612f612e62696e4b4c4a4e494d1c254689516294182546895162281300504b0708625df30e16000000d0070000504b0102140314000800080020148a5d625df30e16000000d0070000100000000000000000000000800100000000776f72642f6d656469612f612e62696e504b050600000000010001003e000000540000000000";
 const dbytes=descriptorZip.match(/../g).map(x=>parseInt(x,16));
 ok("Python zipfile nonseekable data descriptor archive verified",Array.from(v6OfficeZip(dbytes).members.get("word/media/a.bin")).join()===ascii("abcde".repeat(400)).join());
 dbytes[72]^=1;ok("corrupted descriptor rejected",fails(()=>v6OfficeZip(dbytes)));
 let corrupt=z.slice();corrupt[30+"word/document.xml".length]^=1;
 ok("corrupt compressed bytes rejected",fails(()=>v6OfficeZip(corrupt)));
 ok("unsafe member path rejected",fails(()=>v6OfficeZip(zip([["../evil",[1]]]))));
 ok("duplicate ZIP member rejected",fails(()=>v6OfficeZip(zip([["a",[1]],["a",[2]]]))));
 const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",W="http://schemas.openxmlformats.org/wordprocessingml/2006/main",type={name:"Types",ns:CT,children:["xml","rels","png"].map(x=>({name:"Default",ns:CT,attrs:{Extension:x,ContentType:"test/"+x}}))},rel={name:"Relationships",ns:REL,children:[{name:"Relationship",ns:REL,attrs:{Id:"r1",Type:"http://example/officeDocument",Target:"word/document.xml"}}]},root={name:"document",ns:W};
 const env={digestBytes:()=>"a".repeat(64),check:()=>{},decode:x=>String.fromCharCode(...x),parseXml:x=>({types:type,rels:rel,main:root})[x]},mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document",packageBytes=zip([["[Content_Types].xml",ascii("types")],["_rels/.rels",ascii("rels")],["word/document.xml",ascii("main")],["word/media/a.png",[1,2,3]]]);
 type.children.push({name:"Override",ns:CT,attrs:{PartName:"/word/document.xml",ContentType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"}});
 let r=auditV6BinaryPackage(packageBytes,mime,env);ok("package roots relationships CRC and media evidence",r.status==="OFFICE_PACKAGE_CHECKS_PASSED"&&r.crcVerified&&r.media.length===1&&!r.complete&&!r.renderVerified);
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r2",Type:"http://example/link",Target:"https://example.invalid",TargetMode:"External"}});
 ok("external link retained as unresolved coverage",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_EXTERNAL_REVIEW");
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r3",Type:"http://example/part",Target:"missing.xml"}});
 ok("missing internal part stays review",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("XML DTD rejected before parser",auditV6BinaryPackage(zip([["[Content_Types].xml",ascii("<!DOCTYPE x>")],["_rels/.rels",ascii("rels")]]),mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("PNG signature verification limited to signature",auditV6BinaryPackage([137,80,78,71,13,10,26,10],"image/png",env).status==="IMAGE_SIGNATURE_VERIFIED");
 ok("wrong image signature remains review",auditV6BinaryPackage([1,2,3],"image/jpeg",env).status==="IMAGE_SIGNATURE_REVIEW");
 return out;
}

function v6BinaryAuditEligible(mime){return !!v6OfficeMimeKind(mime)||["image/png","image/jpeg","image/gif","image/webp"].includes(mime);}
function auditV6PrivateStage(env,stage){
 const out=(status,extra={})=>({status,authority:"PRIVATE_DIAGNOSTIC_ONLY",overall:"PARTIAL",...extra});
 if(!stage||stage.status!=="PRIVATE_VERIFIED"||stage.currentSourceVerified!==true||!v6BinaryAuditEligible(stage.mime))return out("BINARY_AUDIT_NOT_APPLICABLE");
 const old=env.journal.lock(()=>env.journal.getBinaryAudit(stage));
 const observed=env.privateIO.lock(()=>{
  const io=env.privateIO,b=env.binding,j=io.getJournal(stage.key);
  if(!env.authorized()||!io.checkBinding(b)||io.control(stage.sourceId,b)?.privateApproved!==true||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==stage.key||j.sourceId!==stage.sourceId||j.sourceVersion!==stage.sourceVersion||j.objectId!==stage.objectId||j.destinationVersion!==stage.destinationVersion||j.representation!==stage.representation||j.sha256!==stage.sha256||j.bytes!==stage.bytes||j.mime!==stage.mime||j.path!==stage.proposedPath)return null;
  const source=io.meta(stage.sourceId);if(!source||source.version!==stage.sourceVersion||source.trashed!==false)return null;
  const r=io.readPrivate(stage.objectId,b),m=r?.meta;
  if(!m||m.id!==stage.objectId||m.version!==stage.destinationVersion||m.name!==j.name||m.mime!==stage.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||JSON.stringify(m.parents)!==JSON.stringify([b.folderId])||m.appProperties?.novelV6Intent!==stage.key||m.appProperties?.novelV6Writer!==b.writerId||!env.ownerOnly(m.id)||!r.bytes||r.bytes.length!==stage.bytes||env.auditEnv.digestBytes(r.bytes)!==stage.sha256)return null;
  if(old)return old.report;
  return auditV6BinaryPackage(r.bytes,stage.mime,env.auditEnv);
 });
 if(!observed)return out("BINARY_AUDIT_STAGE_REVIEW");
 if(!env.authorized())return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 const record=env.journal.lock(()=>env.authorized()?env.journal.saveBinaryAudit(stage,observed):null);
 if(!record)return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 return out(record.report.status,{persisted:true,readbackVerified:true,previousDiagnostic:!!old,complete:false});
}
function novelV6BinaryAuditStage_(stage,privateIO,binding,journal,budget,authorized){
 return auditV6PrivateStage({privateIO,binding,journal,authorized,auditEnv:novelV6BinaryAuditEnvironment_(budget),ownerOnly:id=>{
  const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
 }},stage);
}
function testV6BinaryStageAudit(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},sha="a".repeat(64),raw=[137,80,78,71,13,10,26,10],stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",sourceId:"source",sourceVersion:"7",objectId:"obj",destinationVersion:"1",representation:"RAW",key:sha,sha256:sha,bytes:8,mime:"image/png",proposedPath:"小說/Test/a.png",currentSourceVerified:true},binding={writerId:"writer",folderId:"private"};
 function fixture(){const f={record:null,allowed:true,owner:true,version:"1",sourceVersion:"7",reads:0,bytes:raw,receipt:{...stage,path:stage.proposedPath,name:"raw.png"}};
  const privateIO={lock:fn=>fn(),getJournal:()=>f.receipt,checkBinding:()=>true,control:()=>({privateApproved:true}),meta:()=>({version:f.sourceVersion,trashed:false}),readPrivate:()=>{f.reads++;return {meta:{id:"obj",version:f.version,name:"raw.png",mime:stage.mime,ownedByMe:true,shared:false,trashed:false,parents:["private"],appProperties:{novelV6Intent:sha,novelV6Writer:"writer"}},bytes:f.bytes};}};
  const env={privateIO,binding,authorized:()=>f.allowed,ownerOnly:()=>f.owner,auditEnv:{digestBytes:b=>b===raw?sha:"b".repeat(64),check:()=>{}},journal:{lock:fn=>fn(),getBinaryAudit:()=>f.record,saveBinaryAudit:(s,report)=>f.record={report}}};
  f.run=()=>auditV6PrivateStage(env,stage);return f;
 }
 let f=fixture();ok("verified private stage audited and persisted",f.run().status==="IMAGE_SIGNATURE_VERIFIED"&&f.record.report.complete===false);
 ok("repeat diagnostic still reads current stage bytes",f.run().previousDiagnostic===true&&f.reads===2);
 f.version="2";ok("modified stage never reuses old proof",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.bytes=[1,2,3,4,5,6,7,8];ok("stage hash mismatch no diagnostic saved",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&!f.record);
 f=fixture();f.owner=false;ok("owner-only permission necessary",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.allowed=false;ok("revoked configuration no binary read",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&f.reads===0);
 f=fixture();f.sourceVersion="8";ok("changed original does not produce current diagnostic",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 return out;
}


/* novel_sync_v6/reading.js */
/* Exact text presentation helpers. Only configured speaker labels are recognized.
 * No inferred speaker, content rewrite, HTML execution or semantic classification. */
function v6ReadingOrdinal(s){
 if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
 const digit="零一二三四五六七八九",u={千:1000,百:100,十:10};
 if(typeof s!=="string"||!s||s.length>12||!/^[零一二三四五六七八九十百千]+$/.test(s))return null;
 if(!/[十百千]/.test(s)){if(s.length>1&&s[0]==="零")return null;return Number([...s].map(x=>digit.indexOf(x)).join(""))||null;}
 let value=0,last=10000,pending=null,zero=false;
 for(const c of s){
  if(c==="零"){if(pending!==null||zero||value===0)return null;zero=true;continue;}
  if(digit.includes(c)){if(pending!==null)return null;pending=digit.indexOf(c);zero=false;continue;}
  const n=u[c];if(!n||n>=last||zero||pending===null&&!(value===0&&n===10))return null;
  value+=(pending===null?1:pending)*n;last=n;pending=null;
 }
 return zero?null:(value+(pending||0))||null;
}
function v6ReadingHeading(line,kind){
 const v=line.trim(),m=(kind==="conversation"?/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*輪(?:[：: ｜|].*)?$/:kind==="chapter"?/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*[章節卷].*$/:/$^/).exec(v);
 const n=m&&v6ReadingOrdinal(m[1]);return n&&v.length<=300?{number:n,label:v,base:(kind==="conversation"?"turn-":"chapter-")+n}:null;
}
function v6ReadingSpeaker(line,roles){
 const v=line.trim();
 if(roles.has(v))return {label:v,kind:roles.get(v),inline:false};
 // Longest exact prefix wins. The colon is required; ordinary prose is untouched.
 const labels=[...roles.keys()].sort((a,b)=>b.length-a.length||(a<b?-1:1));
 for(const label of labels){const rest=v.slice(label.length);if(v.startsWith(label)&&/^[：:]/.test(rest))return {label,kind:roles.get(label),inline:true};}
 return null;
}
function v6ReadingExactHTML(html,raw){
 if(typeof html!=="string"||typeof raw!=="string"||html.length>16*1024*1024)throw Error("V6_READING_STATIC_INPUT");
 const start='<main id="original-text">',end='</main>',at=html.indexOf(start),stop=html.indexOf(end,at+start.length);
 if(at<0||stop<0||html.indexOf(start,at+start.length)>=0||html.indexOf(end,stop+end.length)>=0)throw Error("V6_READING_STATIC_MAIN");
 const body=html.slice(at+start.length,stop),pattern=/<span class="(source-line(?: [a-z-]+)*|source-eol)"(?: id="((?:turn|chapter)-[0-9]+(?:-[0-9]+)?)")?(?: aria-hidden="true")?>([^<]*)<\/span>/g;
 let offset=0,expectedLine=true,text="",lines=0,eols=0;const ids=new Set(),counts={};
 const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]);
 for(const m of body.matchAll(pattern)){
  if(m.index!==offset||expectedLine!==m[1].startsWith("source-line"))throw Error("V6_READING_STATIC_SPAN");
  offset=m.index+m[0].length;const value=decode(m[3]);
  if(expectedLine){
   if(/[\r\n]/.test(value))throw Error("V6_READING_STATIC_LINE");
   if(m[2]){if(ids.has(m[2])||!m[1].includes(" line-heading"))throw Error("V6_READING_STATIC_ANCHOR");ids.add(m[2]);}
   for(const cls of m[1].split(" ").slice(1))counts[cls]=(counts[cls]||0)+1;
   lines++;
  }else{if(m[2]||!["\r","\n","\r\n"].includes(value))throw Error("V6_READING_STATIC_EOL");eols++;}
  text+=value;expectedLine=!expectedLine;
 }
 if(offset!==body.length||expectedLine||text!==raw||lines!==eols+1)throw Error("V6_READING_STATIC_TEXT_DIFFERENCE");
 const nav=html.slice(0,at),links=[...nav.matchAll(/href="#((?:turn|chapter)-[0-9]+(?:-[0-9]+)?)"/g)].map(m=>m[1]);
 if(links.length!==ids.size||new Set(links).size!==links.length||links.some(x=>!ids.has(x)))throw Error("V6_READING_STATIC_NAV");
 return {sourceUnits:raw.length,lines,eols,anchors:ids.size,classes:counts,exactSourceText:true,staticStructureVerified:true,renderVerified:false};
}
/* V6 exact-source private reading renderer. Visual whitespace only; source and derivative remain distinct. */
function createV6Reading(){
 const REV="reading-html-v4",esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function render(raw,r){
  if(typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000\u0001-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)||!r||!id(r.objectId)||typeof r.sourceName!=="string"||typeof r.sourceVersion!=="string"||!hash(r.sha256)||!["chapter","conversation","research","setting","character","planning","mixed"].includes(r.kind))throw Error("V6_READING_INPUT");
  const roles=r.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>!x||typeof x.label!=="string"||!x.label||x.label.length>40||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(roles.map(x=>x.label)).size!==roles.length)throw Error("V6_READING_ROLES");
  const roleMap=new Map(roles.map(x=>[x.label,x.kind])),pieces=raw.split(/(\r\n|\r|\n)/),outline=[],seen=new Map();let lines="",role=null;
  for(let i=0;i<pieces.length;i+=2){
   const line=pieces[i],eol=pieces[i+1]||"",v=line.trim(),heading=v6ReadingHeading(line,r.kind),speaker=r.kind==="conversation"?v6ReadingSpeaker(line,roleMap):null;
   let cls="source-line",anchor="";
   if(!v)cls+=" empty-line";
   else if(heading){
    const n=(seen.get(heading.base)||0)+1;seen.set(heading.base,n);
    const key=heading.base+(n>1?"-"+n:"");cls+=" line-heading"+(n>1?" repeated-heading":"");role=null;
    anchor=' id="'+key+'"';outline.push({number:heading.number,id:key,label:heading.label,duplicate:n>1});
   }else if(speaker){role=speaker.kind;cls+=" speaker speaker-"+role+(speaker.inline?" speaker-inline":"");}
   else if(/^\s*(?:_{3,}|[-—─]{3,}|\*{3,})\s*$/.test(line))cls+=" divider";
   else if(/^\s*#{1,6}\s+/.test(line)||/^\s*【[^】]{1,80}】\s*$/.test(line))cls+=" subsection";
   else if(r.kind==="conversation"&&role)cls+=" voice-"+role;
   lines+='<span class="'+cls+'"'+anchor+'>'+esc(line)+'</span>'+(eol?'<span class="source-eol" aria-hidden="true">'+esc(eol)+'</span>':"");
  }
  const style=':root{color-scheme:light dark}body{max-width:49rem;margin:2rem auto;padding:0 1.15rem;font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif;overflow-wrap:anywhere}h1{font-size:1.45rem;line-height:1.4}a{color:inherit}small{opacity:.8}nav{margin:1rem 0 1.5rem}nav a{display:inline-block;margin:.15rem .45rem .15rem 0}main{tab-size:4;white-space:pre-wrap}.source-line{display:block;min-height:1.8em;overflow-wrap:anywhere}.chapter .source-line:not(.empty-line):not(.line-heading){margin-bottom:.25em}.conversation .source-line:not(.empty-line){line-height:1.8}.research .source-line,.setting .source-line{line-height:1.7}.source-eol{display:none}.empty-line{min-height:.35em;line-height:.35em}.line-heading{font-size:1.18em;font-weight:700;margin-top:1.25em;border-bottom:1px solid #8886;padding-bottom:.22em}.subsection{font-weight:650;margin-top:.45em}.speaker{font-weight:700;margin-top:.55em;padding-left:.55em;border-inline-start:3px solid #8792a7}.speaker-inline{font-weight:400;padding-block:.15em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.voice-user{padding-inline-start:.65em}.divider{opacity:.55}.setting,.research{line-height:1.7}@media(max-width:480px){body{margin:1rem auto;font-size:16px;padding:0 .85rem}h1{font-size:1.25rem}}';
  const nav=outline.length?'<nav aria-label="章節或輪次">'+outline.map(x=>'<a href="#'+x.id+'">'+esc(x.label)+(x.duplicate?"（重複標號）":"")+'</a>').join("")+'</nav>':"";
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body class="'+r.kind+'"><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版｜<a href="https://drive.google.com/open?id='+r.objectId+'">原件</a><br><small>來源版本：'+esc(r.sourceVersion)+'｜SHA256：'+r.sha256+'。視覺空白已調整；精確複製請使用原件。</small></p></header>'+nav+'<main id="original-text">'+lines+'</main></body></html>';
  return {revision:REV,html,outline,sourceUnits:raw.length,authority:"DERIVED_ONLY",staticAudit:v6ReadingExactHTML(html,raw),renderVerified:false};
 }
 function existing(expected,actual){
  if(!expected||!actual||!hash(expected.sha256)||!id(expected.objectId)||typeof expected.destinationVersion!=="string")return "READING_RECEIPT_REVIEW";
  if(actual.objectId!==expected.objectId||actual.version!==expected.destinationVersion||actual.sha256!==expected.sha256||actual.parentId!==expected.folderId||actual.ownerOnly!==true)return "READING_HUMAN_EDIT_OR_LOCATION_REVIEW";
  return "READING_BYTES_AT_VERIFIED_OBJECT";
 }
 function fromStage(io,b,s,profile,codec){
  const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"DERIVED_ONLY",...extra});
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.folderId)||!id(b.writerId)||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_STAGE_ONLY"||s.privateParent!==b.folderId||!hash(s.key)||!hash(s.sha256)||!id(s.objectId)||!id(s.sourceId)||!/^\d+$/.test(s.sourceVersion||"")||!/^\d+$/.test(s.destinationVersion||"")||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>2*1024*1024||!["RAW","NATIVE_TEXT"].includes(s.representation)||!["text/plain","text/markdown","application/json"].includes(s.mime))return out("READING_STAGE_REVIEW");
  if(!profile||typeof profile.kind!=="string"||!codec||typeof codec.decode!=="function"||typeof codec.encode!=="function")return out("READING_PROFILE_REQUIRED");
  return io.lock(()=>{
   if(!io.checkBinding(b))return out("READING_PRIVATE_BINDING_REVIEW");
   const ctl=io.control(s.sourceId,b),m=io.meta(s.sourceId),j=io.getJournal(s.key);
   if(!ctl||ctl.privateApproved!==true||!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.bytes!==s.bytes||j.path!==s.proposedPath||j.mime!==s.mime)return out("READING_CURRENT_SOURCE_OR_RECEIPT_REVIEW");
   const raw=io.readPrivate(s.objectId,b),d=raw&&raw.meta;
   if(!d||d.id!==s.objectId||d.version!==s.destinationVersion||d.name!==j.name||d.mime!==s.mime||d.trashed!==false||d.ownedByMe!==true||d.shared!==false||d.driveId||!Array.isArray(d.parents)||d.parents.length!==1||d.parents[0]!==b.folderId||!d.appProperties||d.appProperties.novelV6Writer!==b.writerId||d.appProperties.novelV6Intent!==s.key||!raw.bytes||raw.bytes.length!==s.bytes||io.digestBytes(raw.bytes)!==s.sha256)return out("READING_PRIVATE_OBJECT_REVIEW");
   const text=codec.decode(raw.bytes);
   if(typeof text!=="string"||io.digestBytes(codec.encode(text))!==s.sha256)return out("READING_ENCODING_REVIEW");
   const latest=io.meta(s.sourceId),fresh=io.control(s.sourceId,b);
   if(!latest||latest.id!==m.id||latest.version!==m.version||latest.name!==m.name||latest.trashed!==false||!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||!io.checkBinding(b))return out("READING_SOURCE_CHANGED");
   const rendered=render(text,{objectId:s.objectId,sourceName:m.name,sourceVersion:s.sourceVersion,sha256:s.sha256,kind:profile.kind,roles:profile.roles||[]});
   return out("READING_CANDIDATE_FROM_VERIFIED_STAGE",{sourceId:s.sourceId,sourceVersion:s.sourceVersion,sourceStageId:s.objectId,sourceStageVersion:s.destinationVersion,sourceSha256:s.sha256,representation:s.representation,rendered,persisted:false});
  });
 }
 return {render,existing,fromStage,REV};
}

function testV6Reading(make){
 const R=make(),tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},r={objectId:"raw",sourceName:"測試",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"莉雅",kind:"character"}]};
 const raw="\ufeff第 1 輪\r\n你\r\n<script>假文字</script>\r\n\r\n莉雅\r\n【內心】\r\n第 2 輪\n你\n  原文\t♡";
 const x=R.render(raw,r);
 ok("numbered turns and exact explicit speaker labels",x.outline.length===2&&x.html.includes('id="turn-2"')&&x.html.includes("speaker-user")&&x.html.includes("speaker-character"));
 ok("untrusted text escaped, CR references preserved",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;")&&x.html.includes("&#13;")&&x.sourceUnits===raw.length);
 ok("derivative not yet visually verified",x.authority==="DERIVED_ONLY"&&x.renderVerified===false);
 ok("duplicate turn gets distinct anchors rather than losing navigation",R.render("第 1 輪\n第 1 輪",r).outline.map(x=>x.id).join(",")==="turn-1,turn-1-2");
 ok("human edit never treated as reusable exact edition",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"2",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW");
 ok("same stored bytes and location reusable",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"1",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_BYTES_AT_VERIFIED_OBJECT");
 const b={folderId:"private",writerId:"writer",scope:"PRIVATE_ISOLATED",approved:true},s={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",privateParent:"private",key:"b".repeat(64),sha256:r.sha256,objectId:"view",sourceId:"raw",sourceVersion:"7",destinationVersion:"1",bytes:1,representation:"RAW",mime:"text/plain",proposedPath:"小說/作品/原稿.txt"};
 const j={...s,path:s.proposedPath,name:"raw-stage"},m={id:"raw",name:"原稿",version:"7",trashed:false},d={id:"view",version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["private"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}};
 const io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:true,revision:1}),meta:()=>m,getJournal:()=>j,readPrivate:()=>({meta:d,bytes:[65]}),digestBytes:bytes=>bytes[0]===65&&bytes.length===1?s.sha256:"c".repeat(64)},codec={decode:()=> "A",encode:()=>[65]},profile={kind:"conversation",roles:[]};
 const z=R.fromStage(io,b,s,profile,codec);
 ok("reading from exact current stage remains an unpersisted derivative",z.status==="READING_CANDIDATE_FROM_VERIFIED_STAGE"&&z.sourceStageId==="view"&&z.persisted===false&&z.rendered.sourceUnits===1);
 ok("human edit of source stage blocks derivative",R.fromStage({...io,readPrivate:()=>({meta:{...d,version:"2"},bytes:[65]})},b,s,profile,codec).status==="READING_PRIVATE_OBJECT_REVIEW");
 ok("UTF8 round trip required",R.fromStage(io,b,s,profile,{...codec,encode:()=>[66]}).status==="READING_ENCODING_REVIEW");
 ok("unclassified private source cannot become a routed reading candidate",R.fromStage(io,b,{...s,authority:"PRIVATE_UNCLASSIFIED_ONLY"},profile,codec).status==="READING_STAGE_REVIEW");
 return tests;
}

/* GitHub repository-native Markdown reading, separate from private HTML. */
function createV6GithubReading(){
 const REV="github-reading-md-v2",MAX=400*1024,PAGE=300*1024,MAX_PAGES=48;
 const pathOk=p=>typeof p==="string"&&p.length<=1600&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p);
 function targetPath(p){if(!pathOk(p)||!/\.(txt|md|markdown)$/i.test(p))return null;const i=p.lastIndexOf("/");return /\.(md|markdown)$/i.test(p)?p:p.slice(0,i)+"/衍生閱讀/"+p.slice(i+1)+".md";}
 // ASCII punctuation is escaped by entities, preventing source text from
 // becoming raw HTML, headings, task lists, links or image embeds.
 const literal=s=>String(s).replace(/[!-/:-@[-`{-~]/g,c=>"&#"+c.charCodeAt(0)+";");
 const rel=p=>p.split("/").map(encodeURIComponent).join("/");
 function number(s){
  if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
  const digits="零一二三四五六七八九",m=/^(?:(一|二|三|四|五|六|七|八|九)?千)?(?:(一|二|三|四|五|六|七|八|九)?百)?(?:(一|二|三|四|五|六|七|八|九)?十)?([一二三四五六七八九])?$/.exec(s.replace(/零/g,""));
  if(!m||!s||!/[一二三四五六七八九十百千]/.test(s))return null;
  let n=0;for(const [i,u] of [[1,1000],[2,100],[3,10]])if(s.includes(u===1000?"千":u===100?"百":"十"))n+=(m[i]?digits.indexOf(m[i]):1)*u;
  return (n+(m[4]?digits.indexOf(m[4]):0))||null;
 }
 function chapterNumber(name){
  const m=/^(?:第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*章|([0-9]{1,7})[_ -])/.exec(name);
  return m?number(m[1]||m[2]):null;
 }
 function render(raw,p){
  const target=targetPath(p&&p.sourcePath);
  if(!target||target===p.sourcePath||typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(p.kind)||!/^[a-f0-9]{40}$/.test(p.sourceBlob||"")||!/^[a-f0-9]{64}$/.test(p.sourceSha256||""))throw Error("V6_GITHUB_READING_INPUT");
  const roles=p.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x))||new Set(roles).size!==roles.length)throw Error("V6_GITHUB_READING_ROLES");
  const role=new Map(roles.map(x=>[x,"other"])),lines=raw.replace(/^\ufeff/,"").split(/\r\n|\r|\n/),body=[],outline=[],seen=new Map();let gap=false;
  const block=s=>{if(body.length&&body[body.length-1]!=="")body.push("");body.push(s,"");gap=false;};
  for(const l of lines){
   const v=l.trim();if(!v){gap=true;continue;}
   const heading=v6ReadingHeading(l,p.kind),n=heading?.number,speaker=p.kind==="conversation"?v6ReadingSpeaker(l,role):null;
   if(n&&v.length<=300){const base=(p.kind==="conversation"?"turn-":"chapter-")+n,count=(seen.get(base)||0)+1;seen.set(base,count);const id="v6-"+base+(count>1?"-"+count:"");outline.push({number:n,id,label:v,duplicate:count>1});block('<a name="'+id+'"></a>\n\n## '+literal(v));}
   else if(speaker){if(!speaker.inline)block("**"+literal(v)+"**");else{const at=l.indexOf(speaker.label),end=at+speaker.label.length+1;if(l.length>16000)block(literal(l));else block(literal(l.slice(0,at))+"**"+literal(l.slice(at,end))+"**"+literal(l.slice(end)));}}
   else if(/^【[^】]{1,80}】$/.test(v))block("**"+literal(v)+"**");
   else if(/^(?:_{3,}|[-—─]{3,}|\*{3,})$/.test(v))block(literal(v));
   else {if(gap&&body.length&&body[body.length-1]!=="")body.push("");body.push(literal(l.replace(/^[ \t]+/,s=>s.replace(/ /g,"\u00a0").replace(/\t/g,"\u00a0\u00a0\u00a0\u00a0")))+"  ");gap=false;}
  }
  const nav=outline.length?"## 目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"](#"+x.id+")").join("\n")+"\n\n---\n\n":"";
  const name=p.sourcePath.split("/").pop(),markdown="# "+literal(name.replace(/\.txt$/i,""))+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+p.sourceBlob+"\n> 原稿保留；本版只調整閱讀呈現，並非正式版本選擇。\n\n"+nav+body.join("\n")+"\n";
  return {revision:REV,sourcePath:p.sourcePath,path:target,sourceBlob:p.sourceBlob,sourceSha256:p.sourceSha256,markdown,outline,body,sourceUnits:raw.length,authority:"DERIVED_ONLY",renderVerified:false,maxBytes:MAX};
 }
 function index(entries,scope){
  if(!Array.isArray(entries)||entries.length>500||!scope||!pathOk(scope.folder+"/index.txt"))throw Error("V6_GITHUB_READING_INDEX");
  const keys=new Set(),items=entries.map(x=>{
   if(!x||x.verified!==true||!pathOk(x.sourcePath)||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))!==scope.folder||x.path!==targetPath(x.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(x.kind)||typeof x.label!=="string"||/[\r\n]/.test(x.label)||keys.has(x.path)||x.chapter!==null&&(!Number.isSafeInteger(x.chapter)||x.chapter<1))throw Error("V6_GITHUB_READING_INDEX_ENTRY");
   keys.add(x.path);return x;
  }).sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||(a.path<b.path?-1:a.path>b.path?1:0));
  const counts=new Map();for(const x of items)if(x.chapter!==null)counts.set(x.chapter,(counts.get(x.chapter)||0)+1);
  return {path:scope.folder+"/衍生閱讀/00_閱讀目錄.md",markdown:"# 閱讀目錄\n\n> 已核驗的閱讀入口，非 Canon 選擇；範圍僅限此目錄。\n\n"+items.map(x=>"- ["+literal(x.label)+"]("+rel("../"+x.path.slice(scope.folder.length+1))+")"+(counts.get(x.chapter)>1?"（同章異版）":"")).join("\n")+"\n",entries:items.length,authority:"DERIVED_ONLY",renderVerified:false};
 }
 function volumePath(sourcePath,generation,n){
  const target=targetPath(sourcePath);
  if(!target||target===sourcePath||!/^[a-f0-9]{64}$/.test(generation||"")||!Number.isSafeInteger(n)||n<1||n>MAX_PAGES)return null;
  return target.slice(0,-3)+".vol-"+generation+"-"+String(n).padStart(3,"0")+".md";
 }
 function folderIndexPath(folder){return typeof folder==="string"&&pathOk(folder+"/index.txt")?folder+"/衍生閱讀/00_閱讀目錄.md":null;}
 function paginate(r,generation,encode){
  if(!r||r.path!==targetPath(r.sourcePath)||!Array.isArray(r.body)||typeof encode!=="function"||!volumePath(r.sourcePath,generation,1))throw Error("V6_READING_PAGE_INPUT");
  const bytes=s=>{let n=0;for(const c of s){const v=c.codePointAt(0);n+=v<128?1:v<2048?2:v<65536?3:4;}return n;},basename=p=>p.split("/").pop(),link=p=>rel(basename(p)),name=basename(r.sourcePath),heading="# "+literal(name.replace(/\.txt$/i,"")),entry=r.path;
  if(bytes(r.markdown)<=MAX)return {entry:{path:entry,markdown:r.markdown},parts:[],outline:r.outline};
  const chunks=[];let current=[],used=0;
  const limit=PAGE-8192;
  function flush(){if(current.length){chunks.push(current.join("\n"));current=[];used=0;if(chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");}}
  function append(line){const n=bytes(line)+1;if(n>limit)throw Error("V6_READING_PAGE_LINE");if(used+n>limit)flush();current.push(line);used+=n;}
  for(const line of r.body){
   if(bytes(line)+1<=limit){append(line);continue;}
   // Only ordinary escaped prose may be split inside a line. Never cut an
   // HTML entity, surrogate pair, generated heading or link.
   if(line.startsWith("<a ")||line.startsWith("**"))throw Error("V6_READING_PAGE_MARKUP_LIMIT");
   let piece="",count=0;
   for(const token of line.match(/&#[0-9]+;|[\s\S]/gu)||[]){
    const n=bytes(token);
    if(count+n>limit-64){append(piece+"  ");piece="";count=0;}
    piece+=token;count+=n;
   }
   if(piece)append(piece);
  }
  flush();
  if(!chunks.length||chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");
  const parts=chunks.map((body,i)=>{
   const n=i+1,path=volumePath(r.sourcePath,generation,n),nav=[n>1?"[上一卷]("+link(volumePath(r.sourcePath,generation,n-1))+")":null,"[固定閱讀入口]("+link(entry)+")",n<chunks.length?"[下一卷]("+link(volumePath(r.sourcePath,generation,n+1))+")":null].filter(Boolean).join(" ｜ ");
   const markdown=heading+"｜第 "+n+" / "+chunks.length+" 卷\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n\n"+nav+"\n\n---\n\n"+body+"\n\n---\n\n"+nav+"\n";
   if(bytes(markdown)>PAGE||encode(markdown).length>PAGE)throw Error("V6_READING_PAGE_SIZE");
   return {path,markdown};
  });
  const locations=new Map();
  for(let i=0;i<chunks.length;i++)for(const m of chunks[i].matchAll(/<a name="(v6-(?:turn|chapter)-[0-9]+(?:-[0-9]+)?)"><\/a>/g))locations.set(m[1],i);
  const volumeList=parts.map((p,i)=>"- [第 "+(i+1)+" 卷]("+link(p.path)+")").join("\n");
  const outline=r.outline.map(x=>{const i=locations.get(x.id);if(i===undefined)throw Error("V6_READING_PAGE_ANCHOR");return {...x,part:i+1,path:parts[i].path};});
  const base=heading+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n> 此為固定閱讀入口；原稿保留，分卷不代表正式版本選擇。\n\n## 分卷\n\n"+volumeList+"\n";
  const nav=outline.length?"\n## 章節／對話目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"]("+link(x.path)+"#"+x.id+")").join("\n")+"\n":"";
  const markdown=bytes(base+nav)<=MAX?base+nav:base+"\n章節標題保留於各分卷內。\n";
  if(bytes(markdown)>MAX)throw Error("V6_READING_ENTRY_SIZE");
  return {entry:{path:entry,markdown},parts,outline};
 }
 return {REV,MAX,PAGE,MAX_PAGES,targetPath,render,index,volumePath,folderIndexPath,paginate,chapterNumber};
}

function testV6GithubReading(make){
 const R=make(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},p={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"conversation",roles:["你","莉雅","系統／AI 回覆"]};
 const raw="\ufeff第 36 輪\r\n你\r\n第一句。\r\n\r\n\r\n莉雅\r\n<script>假文字</script>\r\n第 三十七 輪\n系統／AI 回覆\n![圖](https://invalid.test/pixel)\n第 37 輪\n  原稿 *星號*";
 const x=R.render(raw,p);
 ok("stable sibling derivative without source collision",x.path==="小說/測試/衍生閱讀/對話.txt.md"&&R.targetPath("小說/測試/對話.md")==="小說/測試/對話.md");
 ok("37 Arabic and Chinese turns, duplicate anchors separate",x.outline.map(v=>v.id).join(",")==="v6-turn-36,v6-turn-37,v6-turn-37-2");
 ok("explicit speakers and stable links",x.markdown.includes("**莉雅**")&&x.markdown.includes("**系統／AI 回覆**")&&x.markdown.includes("(#v6-turn-37)"));
 ok("source raw HTML or Markdown image never becomes markup",!x.markdown.includes("<script>")&&!x.markdown.includes("![圖](")&&x.markdown.includes("&#60;script&#62;"));
 ok("no private Drive metadata, no raw edit",!x.markdown.includes("drive.google.com")&&x.sourceUnits===raw.length&&x.authority==="DERIVED_ONLY");
 ok("same path after new turn",R.render(raw+"\n第38輪\n新內容", {...p,sourceBlob:"c".repeat(40)}).path===x.path);
 ok("existing Markdown read directly; derivative namespace not source",R.targetPath(x.path)===null&&R.targetPath("小說/測試/資料.markdown")==="小說/測試/資料.markdown");
 const q={sourcePath:"小說/測試/002.txt",path:"小說/測試/衍生閱讀/002.txt.md",verified:true,chapter:2,kind:"chapter",label:"第2章"};
 const ix=R.index([{...q,sourcePath:"小說/測試/010.txt",path:"小說/測試/衍生閱讀/010.txt.md",chapter:10,label:"第10章"},q],{folder:"小說/測試"});
 ok("relative index sorted numerically",ix.markdown.indexOf("第2章")<ix.markdown.indexOf("第10章")&&ix.entries===2);
 return out;
}

function createV6GithubReadingPublisher(R){
 const out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,...extra}),h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function descriptor(env,part){const bytes=env.encode(part.markdown),sha256=env.digestBytes(bytes),blob=env.writer.gitBlob(bytes);if(!h64(sha256)||!h40(blob)||bytes.length<1||bytes.length>R.MAX)throw Error("V6_GIT_READING_DIGEST");return {path:part.path,bytes,sha256,blob};}
 function matches(actual,d){return !!(actual&&actual.path===d.path&&actual.blob===d.blob&&(typeof actual.bytes==="number"?actual.bytes===d.bytes.length:actual.bytes.length===d.bytes.length)&&(!actual.sha256||actual.sha256===d.sha256));}
 function publish(env,head,d,meta,old,current,allowUpdate){
  const j=env.journal,w=env.writer,same=(x,y)=>env.canonical(x)===env.canonical(y),path=d.path,prior=w.readAt(head,path);
  function verified(actual,intent){return matches(actual,d)&&actual.sha256===d.sha256&&h40(actual.commit)&&j.saveGitReading({...intent,phase:"VERIFIED",commit:actual.commit},intent)===true;}
  if(old&&old.phase==="PENDING"){
   if(old.sourcePath!==meta.sourcePath||old.sourceBlob!==meta.sourceBlob||old.desiredBlob!==d.blob||old.sha256!==d.sha256||old.bytes!==d.bytes.length)return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   if(matches(prior,d)&&current())return verified(prior,old)?out("GIT_READING_RECOVERED",{path,blob:d.blob}):out("GIT_READING_READBACK_REVIEW",{path});
   // Only the original unchanged CAS head and exact prior state permit
   // retrying an intent whose write never took effect. Never rebase it.
   if(head!==old.expectedHead||!current()||(old.previousBlob===null?prior!==null||w.pathHasHistory(path):!prior||prior.blob!==old.previousBlob||!allowUpdate||meta.volume))return out("GIT_READING_PENDING_REVIEW",{path});
   const guard=()=>same(j.getGitReading(path),old)&&w.head()===head&&current();
   if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
   const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
   if(!verified(actual,old))return out("GIT_READING_READBACK_REVIEW",{path});
   return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
  }
  if(old&&(old.phase!=="VERIFIED"||old.kind!==meta.kind||old.sourcePath!==meta.sourcePath||!prior||prior.blob!==old.desiredBlob||prior.sha256!==old.sha256))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
  if(old&&prior.blob===d.blob)return current()?out("GIT_READING_CURRENT",{path,blob:d.blob}):out("GIT_READING_SOURCE_CHANGED",{path});
  if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
  if(old&&(!allowUpdate||meta.volume))return out("GIT_READING_UPDATE_REVIEW",{path});
  const intent={kind:meta.kind,authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:meta.sourcePath,path,sourceBlob:meta.sourceBlob,desiredBlob:d.blob,sha256:d.sha256,bytes:d.bytes.length,expectedHead:head,previousBlob:prior?prior.blob:null,...(meta.volume?{volume:meta.volume}:{}),...(meta.volumeRefs?.length?{volumeRefs:meta.volumeRefs}:{})};
  if(w.head()!==head||!current())return out("GIT_READING_SOURCE_CHANGED",{path});
  j.saveGitReading(intent,old);
  const guard=()=>same(j.getGitReading(path),intent)&&w.head()===head&&current();
  if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
  const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
  if(!verified(actual,intent))return out("GIT_READING_READBACK_REVIEW",{path});
  return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
 }
 function step(env,sourcePath){
  const path=R.targetPath(sourcePath);if(!path)return out("GIT_READING_PATH_REVIEW");if(path===sourcePath)return out("GIT_READING_NATIVE_MARKDOWN",{path});
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,head=w.head(),source=w.readAt(head,sourcePath),same=(x,y)=>env.canonical(x)===env.canonical(y);
   if(!source||source.path!==sourcePath||source.commit!==head||!h40(source.blob)||!h64(source.sha256)||!source.bytes)return out("GIT_READING_SOURCE_MISSING");
   const p=env.profile(sourcePath);
   if(!p||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.sourcePath!==sourcePath||p.path!==path||p.publicDerivativeApproved!==true||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||p.sourceAlreadyPublic!==true||p.claimReserved!==true)return out("GIT_READING_POLICY_REQUIRED");
   const raw=env.decode(source.bytes);if(typeof raw!=="string"||env.digestBytes(env.encode(raw))!==source.sha256)return out("GIT_READING_ENCODING_REVIEW");
   const r=R.render(raw,{sourcePath,sourceBlob:source.blob,sourceSha256:source.sha256,kind:p.kind,roles:p.roles||[]}),generation=env.digestBytes(env.encode(env.canonical(["github-reading-pages-v1",R.REV,source.blob,p.kind,p.roles||[]]))),plan=R.paginate(r,generation,env.encode);
   const parts=plan.parts.map(q=>descriptor(env,q)),entry=descriptor(env,plan.entry),meta={kind:"GITHUB_READING_STATE",sourcePath,sourceBlob:source.blob};
   const inspect=(h,p)=>typeof w.inspectAt==="function"?w.inspectAt(h,p):w.readAt(h,p);
   const current=()=>{if(!same(p,env.profile(sourcePath)))return false;const h=w.head(),s=inspect(h,sourcePath);return !!(s&&s.blob===source.blob&&s.path===sourcePath&&w.head()===h);};
   const paths=[...parts.map(q=>q.path),path],states=typeof j.getGitReadingMany==="function"?j.getGitReadingMany(paths):paths.map(q=>j.getGitReading(q));
   const old=states[states.length-1],prior=inspect(head,path);
   // Refuse volume publication if stable entry is unmanaged or manually edited.
   if(old&&old.phase==="VERIFIED"&&(!prior||prior.blob!==old.desiredBlob))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
   if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
   if(old&&old.phase==="VERIFIED"&&old.desiredBlob!==entry.blob&&p.managedUpdateApproved!==true)return out("GIT_READING_UPDATE_REVIEW",{path});
   if(old&&old.phase==="PENDING"&&(old.sourceBlob!==source.blob||old.desiredBlob!==entry.blob))return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   for(let i=0;i<parts.length;i++){
    const d=parts[i],st=states[i],actual=inspect(head,d.path);
    if(st?.phase==="VERIFIED"){
     if(st.sourcePath!==sourcePath||st.sourceBlob!==source.blob||st.desiredBlob!==d.blob||st.sha256!==d.sha256||st.bytes!==d.bytes.length||!matches(actual,d))return out("GIT_READING_VOLUME_REVIEW",{path,part:i+1});
     continue;
    }
    const v=publish(env,head,d,{...meta,volume:{generation,number:i+1}},st,current,false);
    return ["GIT_READING_BYTES_VERIFIED","GIT_READING_RECOVERED","GIT_READING_CURRENT"].includes(v.status)?out("GIT_READING_VOLUME_PROGRESS",{path,part:i+1,total:parts.length}):v;
   }
   const refs=parts.map(d=>({path:d.path,generation,blob:d.blob,sha256:d.sha256,bytes:d.bytes.length}));
   // Recheck every immutable part at the same current head before switching
   // the stable entry. No incomplete generation is linked.
   const ready=()=>{if(!current())return false;const h=w.head();return parts.every(d=>matches(inspect(h,d.path),d))&&w.head()===h;};
   const result=publish(env,head,entry,{...meta,volumeRefs:refs},old,ready,p.managedUpdateApproved===true);
   return {...result,outline:plan.outline,volumes:parts.length};
  });
 }
 function indexStep(env,folder){
  const path=R.folderIndexPath(folder);if(!path)return out("GIT_READING_INDEX_PATH_REVIEW");
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,p=env.indexProfile(folder);
   if(!p||p.folder!==folder||p.path!==path||p.ownerApproved!==true||p.publicDerivativeApproved!==true||!Array.isArray(p.rules)||p.rules.length>500)return out("GIT_READING_INDEX_POLICY_REQUIRED");
   const head=w.head(),tree=env.treeAt(head),by=new Map();
   if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_INDEX_TREE");
   for(const x of tree.tree){if(!x||typeof x.path!=="string"||by.has(x.path))throw Error("V6_READING_INDEX_TREE_ENTRY");by.set(x.path,x);}
   const rules=p.rules.filter(x=>x.publicDerivativeApproved===true),paths=rules.map(x=>x.path),states=j.getGitReadingMany([...paths,path]),old=states.at(-1),entries=[];
   const regular=(e,b)=>e&&e.type==="blob"&&e.mode==="100644"&&e.sha===b;
   for(let i=0;i<rules.length;i++){
    const x=rules[i],st=states[i],src=by.get(x.sourcePath),dst=by.get(x.path);
    if(!st||st.kind!=="GITHUB_READING_STATE"||st.phase!=="VERIFIED"||st.sourcePath!==x.sourcePath||!regular(src,st.sourceBlob)||!regular(dst,st.desiredBlob)||dst.size!==st.bytes)continue;
    if(st.volumeRefs&&!st.volumeRefs.every(v=>regular(by.get(v.path),v.blob)&&by.get(v.path).size===v.bytes))continue;
    const label=x.sourcePath.split("/").pop().replace(/\.txt$/i,"");
    entries.push({sourcePath:x.sourcePath,path:x.path,verified:true,chapter:x.kind==="chapter"?R.chapterNumber(label):null,kind:x.kind,label});
   }
   const plan=R.index(entries,{folder}),d=descriptor(env,plan),meta={kind:"GITHUB_READING_INDEX_STATE",sourcePath:folder,sourceBlob:d.blob};
   const current=()=>env.canonical(p)===env.canonical(env.indexProfile(folder))&&w.head()===head;
   // publish() needs a post-commit current check too; on our own write the
   // source tree is unchanged, so distinguish the exact catalog output.
   const stable=()=>{if(env.canonical(p)!==env.canonical(env.indexProfile(folder)))return false;const h=w.head();if(h===head)return true;const t=env.treeAt(h);if(!t||t.truncated!==false)return false;const m=new Map(t.tree.map(x=>[x.path,x]));return rules.every(x=>env.canonical(by.get(x.sourcePath)||null)===env.canonical(m.get(x.sourcePath)||null)&&env.canonical(by.get(x.path)||null)===env.canonical(m.get(x.path)||null))&&rules.every((x,i)=>!states[i]?.volumeRefs||states[i].volumeRefs.every(v=>env.canonical(by.get(v.path)||null)===env.canonical(m.get(v.path)||null)))&&w.head()===h;};
   if(!current())return out("GIT_READING_INDEX_SOURCE_CHANGED",{path});
   const result=publish(env,head,d,meta,old,stable,p.managedUpdateApproved===true);
   return {...result,index:true,entries:entries.length,approved:rules.length};
  });
 }
 return {step,indexStep};
}

function testV6GithubReadingPublisher(make,reader){
 const R=reader(),E=make(R),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},hash=(s,n)=>{let h=2166136261;for(const x of JSON.stringify(s))h=Math.imul(h^x.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(n/8);},sourcePath="小說/測試/對話.txt",path=R.targetPath(sourcePath);
 function fixture(){
  const f={raw:"第36輪\n你\n正文",head:"a".repeat(40),target:null,state:null,writes:0,allowed:true,history:false},encode=s=>Array.from(s).map(c=>c.codePointAt(0)),digestBytes=x=>hash(x,64),blob=x=>hash(x,40),canonical=x=>JSON.stringify(x),profile=()=>({repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:f.allowed,ownerApproved:true,managedUpdateApproved:true,revision:1,kind:"conversation",roles:["你"]});
  const w={head:()=>f.head,readAt:(head,p)=>p===sourcePath?{path:p,commit:head,bytes:encode(f.raw),sha256:digestBytes(encode(f.raw)),blob:blob(encode(f.raw))}:f.target&&{...f.target,commit:head},pathHasHistory:()=>f.history,gitBlob:blob};
  function write(x,g){if(!g())throw Error("guard");f.writes++;f.head=hash(f.writes,40);f.target={path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)};return {...f.target,commit:f.head};}w.createOnly=write;w.updateOnly=write;
  const journal={lock:fn=>fn(),getGitReading:()=>f.state,saveGitReading:(n,o)=>{if(canonical(o)!==canonical(f.state))throw Error("cas");f.state=n;return true;}};
  f.env={writer:w,journal,profile,canonical,encode,decode:b=>String.fromCodePoint(...b),digestBytes};f.step=()=>E.step(f.env,sourcePath);return f;
 }
 let f=fixture();ok("first published original yields fixed derived path",f.step().status==="GIT_READING_BYTES_VERIFIED"&&f.writes===1);
 ok("unchanged original no repeat write",f.step().status==="GIT_READING_CURRENT"&&f.writes===1);
 f.raw+="\n第37輪\n你\n新增內容";const r=f.step();ok("37th round updates same path and navigation",r.status==="GIT_READING_BYTES_VERIFIED"&&r.path===path&&r.outline.some(x=>x.number===37)&&f.writes===2);
 f.target.blob="b".repeat(40);ok("human edit never overwritten",f.step().status==="GIT_READING_HUMAN_EDIT_OR_MISSING"&&f.writes===2);
 f=fixture();f.history=true;ok("historical path not recreated",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.allowed=false;ok("no explicit derivative approval no write",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();const w=f.env.writer.createOnly;f.env.writer.createOnly=(...a)=>{w(...a);throw Error("lost")};let lost=false;try{f.step()}catch(e){lost=true}ok("lost response recovered from exact pending receipt",lost&&f.step().status==="GIT_READING_RECOVERED"&&f.writes===1);
 return out;
}

function readV6GithubReadingPolicy(R,snapshot){
 if(!snapshot||typeof snapshot.text!=="string"||!/^[a-f0-9]{64}$/.test(snapshot.digest||""))return null;
 const p=JSON.parse(snapshot.text);
 if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>10000)throw Error("V6_GIT_READING_POLICY");
 const seen=new Set();
 for(const r of p.rules){
  if(!r||!R.targetPath(r.sourcePath)||R.targetPath(r.sourcePath)===r.sourcePath||r.path!==R.targetPath(r.sourcePath)||seen.has(r.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(r.kind)||typeof r.publicDerivativeApproved!=="boolean"||typeof r.managedUpdateApproved!=="boolean"||!Array.isArray(r.roles)||r.roles.length>32||new Set(r.roles).size!==r.roles.length||r.roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x)))throw Error("V6_GIT_READING_POLICY_RULE");
  seen.add(r.sourcePath);
 }
 const indexes=p.indexes===undefined?[]:p.indexes,folders=new Set();
 if(!Array.isArray(indexes)||indexes.length>500)throw Error("V6_GIT_READING_INDEX_POLICY");
 for(const x of indexes){
  if(!x||!R.folderIndexPath(x.folder)||x.path!==R.folderIndexPath(x.folder)||folders.has(x.folder)||typeof x.publicDerivativeApproved!=="boolean"||typeof x.managedUpdateApproved!=="boolean"||p.rules.filter(r=>r.sourcePath.slice(0,r.sourcePath.lastIndexOf("/"))===x.folder).length>500)throw Error("V6_GIT_READING_INDEX_POLICY_RULE");
  folders.add(x.folder);
 }
 const chapterFolders=p.chapterFolders===undefined?[]:p.chapterFolders,chapterSeen=new Set();
 if(!Array.isArray(chapterFolders)||chapterFolders.length>500)throw Error("V6_GIT_READING_CHAPTER_SCOPE");
 for(const x of chapterFolders){
  if(!x||!R.folderIndexPath(x.folder)||chapterSeen.has(x.folder)||x.futureChapterApproved!==true||x.publicDerivativeApproved!==true||typeof x.managedUpdateApproved!=="boolean"||v6ReadingSensitivePath(x.folder))throw Error("V6_GIT_READING_CHAPTER_SCOPE_RULE");
  chapterSeen.add(x.folder);
 }
 return {...p,indexes,chapterFolders,digest:snapshot.digest};
}
function v6ReadingSensitivePath(path){return /(?:secret|credential|token|password|私密|密碼|金鑰|待審|_GitHub版本_[a-f0-9]{40})/i.test(path);}
function v6ReadingRuleForPath(R,p,sourcePath){
 const explicit=p.rules.find(x=>x.sourcePath===sourcePath);
 if(explicit)return explicit; // an explicit deny overrides a folder approval
 const target=R.targetPath(sourcePath),parent=sourcePath.slice(0,sourcePath.lastIndexOf("/")),name=sourcePath.split("/").pop(),scope=p.chapterFolders.find(x=>x.folder===parent);
 if(!scope||!target||target===sourcePath||v6ReadingSensitivePath(sourcePath)||!/^([0-9]{1,7}[_ -].+|第[0-9一二三四五六七八九十百千零]{1,12}章.*)\.txt$/i.test(name))return null;
 return {sourcePath,path:target,kind:"chapter",roles:[],publicDerivativeApproved:true,managedUpdateApproved:scope.managedUpdateApproved};
}
function v6ReadingDiscoveredRules(R,p,tree,folder=null){
 const rules=p.rules.filter(x=>folder===null||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))===folder),scopes=p.chapterFolders.filter(x=>folder===null||x.folder===folder);
 if(!scopes.length)return rules;
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_DISCOVERY_TREE");
 const seen=new Set(),known=new Set(rules.map(x=>x.sourcePath)),parents=new Set(scopes.map(x=>x.folder));
 for(const x of tree.tree){
  if(!x||typeof x.path!=="string"||seen.has(x.path))throw Error("V6_READING_DISCOVERY_TREE_ENTRY");seen.add(x.path);
  if(x.type!=="blob"||x.mode!=="100644"||!/^[a-f0-9]{40}$/.test(x.sha||"")||!Number.isSafeInteger(x.size)||x.size<0||x.size>20*1024*1024||known.has(x.path)||!parents.has(x.path.slice(0,x.path.lastIndexOf("/"))))continue;
  const r=v6ReadingRuleForPath(R,p,x.path);if(r){rules.push(r);known.add(x.path);}
  if(rules.length>(folder===null?10000:500))throw Error("V6_READING_DISCOVERY_LIMIT");
 }
 return rules.sort((a,b)=>a.sourcePath<b.sourcePath?-1:a.sourcePath>b.sourcePath?1:0);
}
function readV6GithubReadingProfile(R,snapshot,sourcePath){
 const p=readV6GithubReadingPolicy(R,snapshot),dest=R.targetPath(sourcePath);
 if(!p)return null;
 if(!dest||dest===sourcePath)throw Error("V6_GIT_READING_POLICY");
 const r=v6ReadingRuleForPath(R,p,sourcePath);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {repository:p.repository,branch:p.branch,sourcePath,path:dest,kind:r.kind,roles:r.roles,revision:p.revision,policyDigest:p.digest,ownerApproved:true,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved};
}
function readV6GithubReadingIndexProfile(R,snapshot,folder,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)return null;
 const r=p.indexes.find(x=>x.folder===folder);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {folder,path:r.path,repository:p.repository,branch:p.branch,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved,revision:p.revision,policyDigest:p.digest,rules:v6ReadingDiscoveredRules(R,p,tree,folder)};
}
function v6AutomaticReadingJobs(R,snapshot,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)throw Error("V6_GIT_READING_POLICY_REQUIRED");
 return [...v6ReadingDiscoveredRules(R,p,tree).filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",sourcePath:x.sourcePath})),...p.indexes.filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",indexFolder:x.folder}))];
}

function novelV6ReadingSnapshot_(held){
 const props=PropertiesService.getScriptProperties();
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 
  const key="NOVEL_V6_GITHUB_READING_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId()||b.bytes>1024*1024||!held())return null;
  const snap=readV6LegacySnapshot({held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>{const m=novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));if(k===b.fileId&&m.name!=="NOVEL_V6_GITHUB_READING.json")throw Error("V6_GIT_READING_POLICY_NAME");return m;},
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=blob.getBytes();return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(encode(s))
  },b);
  if(raw!==props.getProperty(key)||!held())return null;
  return snap;
}
function novelV6ReadingTreeAt_(head){
 if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_READING_TREE_HEAD");
 const c=nsGh_("/git/commits/"+head);if(c.sha!==head||!/^[a-f0-9]{40}$/.test(c.tree?.sha||""))throw Error("V6_READING_INDEX_COMMIT");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(tree.sha!==c.tree.sha||tree.truncated!==false||!Array.isArray(tree.tree))throw Error("V6_READING_INDEX_TREE");
 return tree;
}
function novelV6GithubReadingFromGas_(cfg,journal,budget,token,job,authorized){
 if(!cfg||!cfg.git||!journal||!job||((typeof job.sourcePath==="string")===(typeof job.indexFolder==="string")))throw Error("V6_GIT_READING_CONFIG");
 const held=journal.isHeld,R=createV6GithubReading(),digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 const snapshot=()=>typeof authorized==="function"&&authorized(held)!==true?null:novelV6ReadingSnapshot_(held);
 const profile=sourcePath=>readV6GithubReadingProfile(R,snapshot(),sourcePath);
 const writer=novelV6GitWriterFromGas_(cfg.git,held,budget,token,novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget));
 const trees=new Map(),treeAt=head=>{if(trees.has(head))return trees.get(head);const t=novelV6ReadingTreeAt_(head);if(trees.size<4)trees.set(head,t);return t;};
 const indexProfile=folder=>{
  const snap=snapshot(),p=readV6GithubReadingPolicy(R,snap);if(!p)return null;
  if(!p.chapterFolders.some(x=>x.folder===folder))return readV6GithubReadingIndexProfile(R,snap,folder);
  const h=writer.head(),t=treeAt(h),r=readV6GithubReadingIndexProfile(R,snap,folder,t);
  return writer.head()===h?r:null;
 };
 const env={journal,writer,profile,indexProfile,treeAt,canonical:NovelV5Store.canonical,encode,decode,digestBytes:digest},publisher=createV6GithubReadingPublisher(R);
 return job.indexFolder!==undefined?publisher.indexStep(env,job.indexFolder):publisher.step(env,job.sourcePath);
}

function testV6GithubReadingPolicy(read,R){
 const path="小說/作品/原稿.txt",r={sourcePath:path,path:R.targetPath(path),kind:"conversation",roles:["你"],publicDerivativeApproved:true,managedUpdateApproved:true},p={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[r]},snap=x=>({text:JSON.stringify(x),digest:"a".repeat(64)}),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 ok("approved exact reserved path profile",read(R,snap(p),path).path===r.path);
 ok("revoked profile holds",read(R,snap({...p,rules:[{...r,publicDerivativeApproved:false}]}),path)===null);
 ok("cannot redirect to Canon or other path",fail(()=>read(R,snap({...p,rules:[{...r,path:"小說/作品/正式.md"}]}),path)));
 ok("duplicate scope rejected",fail(()=>read(R,snap({...p,rules:[r,r]}),path)));
 const folder="小說/作品",ix={folder,path:R.folderIndexPath(folder),publicDerivativeApproved:true,managedUpdateApproved:true},v={...p,indexes:[ix]};
 ok("index approval separate from source derivative",readV6GithubReadingIndexProfile(R,snap(p),folder)===null&&readV6GithubReadingIndexProfile(R,snap(v),folder).rules.length===1);
 ok("index cannot redirect outside reserved derivative path",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[{...ix,path:folder+"/README.md"}]}),folder)));
 ok("automatic jobs exactly reflect reviewed source and folder index",v6AutomaticReadingJobs(R,snap(v)).length===2&&v6AutomaticReadingJobs(R,snap({...v,rules:[{...r,publicDerivativeApproved:false}]})).length===1);
 ok("duplicate index scope rejected",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[ix,ix]}),folder)));
 const approved={...v,chapterFolders:[{folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true}]},chapter=folder+"/122_新章.txt",entry=(path,mode="100644")=>({path,type:"blob",mode,sha:"a".repeat(40),size:9}),tree={truncated:false,tree:[entry(chapter),entry(folder+"/123_secret.txt"),entry(folder+"/124_連結.txt","120000"),entry(folder+"/子/125_章.txt"),entry(folder+"/雜記.txt"),entry(folder+"/衍生閱讀/126_章.txt")]};
 ok("reviewed folder discovers new ordinary numbered TXT without per-file approval",v6AutomaticReadingJobs(R,snap(approved),tree).some(j=>j.sourcePath===chapter)&&v6AutomaticReadingJobs(R,snap(approved),tree).length===3);
 ok("new chapter profile derives only from approved direct folder",read(R,snap(approved),chapter).kind==="chapter"&&read(R,snap(approved),folder+"/子/125_章.txt")===null);
 ok("explicit per-file deny takes precedence over continuing chapter approval",read(R,snap({...approved,rules:[...approved.rules,{...r,sourcePath:chapter,path:R.targetPath(chapter),publicDerivativeApproved:false}]}),chapter)===null);
 ok("folder index sees newly discovered chapter and excludes unrelated files",readV6GithubReadingIndexProfile(R,snap(approved),folder,tree).rules.length===2);
 ok("chapter discovery rejects incomplete tree",fail(()=>v6AutomaticReadingJobs(R,snap(approved),{...tree,truncated:true})));
 ok("future chapter approval must be explicit",fail(()=>v6AutomaticReadingJobs(R,snap({...approved,chapterFolders:[{...approved.chapterFolders[0],futureChapterApproved:false}]}),tree)));
 return out;
}

function testV6ReadingPaging(make){
 const R=make(),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},encode=s=>({length:Array.from(s).reduce((n,c)=>{const v=c.codePointAt(0);return n+(v<128?1:v<2048?2:v<65536?3:4);},0)}),p={sourcePath:"小說/測試/長篇 #1.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"chapter",roles:[]},g="c".repeat(64);
 const small=R.paginate(R.render("第一章\n短文。",p),g,encode);ok("small source retains original reading layout",small.parts.length===0&&small.entry.path===R.targetPath(p.sourcePath));
 const raw=Array.from({length:8},(_,i)=>"第"+(i+1)+"章\n"+("小說😀 <script> & * 原稿文字。\n".repeat(6000))).join("\n"),r=R.render(raw,p),page=R.paginate(r,g,encode);
 ok("long Unicode source split by actual UTF8 size",page.parts.length>1&&page.parts.every(x=>encode(x.markdown).length<=R.PAGE)&&encode(page.entry.markdown).length<=R.MAX);
 ok("stable entry and immutable generation paths",page.entry.path===small.entry.path&&page.parts.every((x,i)=>x.path===R.volumePath(p.sourcePath,g,i+1)));
 ok("all chapter anchors appear exactly once",page.outline.length===8&&page.outline.every(x=>page.parts.filter(z=>z.markdown.includes('<a name="'+x.id+'"></a>')).length===1&&page.entry.markdown.includes("#"+x.id)));
 ok("links encode spaces and hashes",page.entry.markdown.includes("%20%231.txt.vol-")&&page.parts[0].markdown.includes("%20%231.txt"));
 ok("navigation and source escaping maintained",page.parts[0].markdown.includes("下一卷")&&page.parts.at(-1).markdown.includes("上一卷")&&!page.parts.some(x=>x.markdown.includes("<script>")));
 const giant=R.paginate(R.render("😀&".repeat(65000),p),g,encode);
 ok("oversized single prose line splits without cutting entities or codepoints",giant.parts.length>1&&giant.parts.every(x=>!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(x.markdown)&&!x.markdown.includes("&#38  ")));
 ok("different generation leaves old volume paths untouched",R.volumePath(p.sourcePath,"d".repeat(64),1)!==page.parts[0].path);
 ok("derived files cannot become volume sources",R.volumePath(page.parts[0].path,g,1)===null);
 ok("catalog recognizes Chinese and Arabic chapter numbers",R.chapterNumber("第十二章")===12&&R.chapterNumber("002_標題")===2&&R.chapterNumber("資料")===null);
 return out;
}

function testV6PagedReadingPublisher(make,reader,journalFactory,S){
 const R=reader(),E=make(R),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},folder="小說/測試",sourcePath=folder+"/001_長篇.txt",path=R.targetPath(sourcePath),indexPath=R.folderIndexPath(folder);
 // Test-only hash, not provider/cryptographic evidence.
 const hash=(v,n)=>{let a=2166136261,b=5381;for(const x of v){const c=typeof x==="number"?x:x.charCodeAt(0);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}return ((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4).slice(0,n);};
 const encode=s=>{const a=[];for(const c of s){const v=c.codePointAt(0);if(v<128)a.push(v);else if(v<2048)a.push(192|(v>>6),128|(v&63));else if(v<65536)a.push(224|(v>>12),128|((v>>6)&63),128|(v&63));else a.push(240|(v>>18),128|((v>>12)&63),128|((v>>6)&63),128|(v&63));}return a;};
 const decode=a=>{let s="";for(let i=0;i<a.length;){const x=a[i++];let v=x;if(x>=240)v=((x&7)<<18)|((a[i++]&63)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=224)v=((x&15)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=192)v=((x&31)<<6)|(a[i++]&63);s+=String.fromCodePoint(v);}return s;};
 const digestBytes=a=>hash(a,64),blob=a=>hash(a,40),digestText=s=>digestBytes(encode(s)),canonical=S.canonical;
 const large="第1章\n"+"小說正文😀。\n".repeat(29000)+"第2章\n"+"後續正文。\n".repeat(4000);
 function fixture(){
  const f={head:"a".repeat(40),seq:0,files:new Map(),history:new Set(),states:new Map(),heads:new Map(),ids:0,writes:0,approved:true,indexApproved:true,update:true,lose:false,stopBeforeWrite:false,treeTruncated:false};
  const binding={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const io={digest:digestText,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="o"+(++f.ids);f.states.set(k,v);return k;},get:k=>f.states.get(k)};
  const open=()=>journalFactory(S,io,binding);
  const file=(path,raw)=>{const bytes=encode(raw);return {path,bytes,blob:blob(bytes),sha256:digestBytes(bytes)};};
  const advance=()=>{f.head=hash(encode(String(++f.seq)),40);};
  f.edit=(p,raw)=>{f.files.set(p,file(p,raw));f.history.add(p);advance();};f.edit(sourcePath,large);
  const profile=()=>f.approved?{repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,ownerApproved:true,managedUpdateApproved:f.update,revision:1,kind:"chapter",roles:[]}:null;
  const readAt=(h,p)=>{if(h!==f.head)throw Error("un-pinned test read");const x=f.files.get(p);return x?{...x,commit:h}:null;};
  const w={head:()=>f.head,readAt,inspectAt:(h,p)=>{const x=readAt(h,p);return x?{path:x.path,blob:x.blob,commit:h,mode:"100644",bytes:x.bytes.length}:null;},pathHasHistory:p=>f.history.has(p),gitBlob:blob};
  function write(x,g,update){
   if(x.expectedHead!==f.head||!g()||(update?f.files.get(x.path)?.blob!==x.expectedBlob:f.files.has(x.path)))throw Error("CAS");
   if(f.stopBeforeWrite){f.stopBeforeWrite=false;throw Error("budget before dispatch");}
   f.writes++;f.files.set(x.path,{path:x.path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)});f.history.add(x.path);advance();
   if(f.lose){f.lose=false;throw Error("lost response");}
   return readAt(f.head,x.path);
  }
  w.createOnly=(x,g)=>write(x,g,false);w.updateOnly=(x,g)=>write(x,g,true);
  const treeAt=h=>{if(h!==f.head)throw Error("tree race");return {truncated:f.treeTruncated,tree:[...f.files.values()].map(x=>({path:x.path,type:"blob",mode:"100644",sha:x.blob,size:x.bytes.length}))};};
  const indexProfile=()=>f.indexApproved?{folder,path:indexPath,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true,rules:[{sourcePath,path,kind:"chapter",publicDerivativeApproved:f.approved}]}:null;
  const env=()=>({journal:open(),writer:w,profile,indexProfile,treeAt,canonical,encode,decode,digestBytes});
  f.step=()=>E.step(env(),sourcePath);f.index=()=>E.indexStep(env(),folder);f.read=p=>decode(f.files.get(p).bytes);f.volumes=()=>[...f.files.keys()].filter(x=>x.includes(".vol-"));
  f.complete=()=>{let r;for(let i=0;i<20;i++){r=f.step();if(r.status!=="GIT_READING_VOLUME_PROGRESS")return r;}throw Error("too many mock invocations");};
  return f;
 }
 let f=fixture(),first=f.step();ok("one verified volume per invocation; stable entry not yet published",first.status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1&&!f.files.has(path));
 ok("stable entry only published after all volumes verified",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.has(path)&&f.volumes().length>=2);
 const old=f.files.get(path).blob,oldVolumes=f.volumes(),oldContents=oldVolumes.map(p=>f.files.get(p).blob),writes=f.writes;
 ok("unchanged generation no repeated write",f.step().status==="GIT_READING_CURRENT"&&f.writes===writes);
 f.edit(sourcePath,large+"\n新增內容。");ok("old stable entry preserved during new generation",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.files.get(path).blob===old);
 ok("new generation switches stable entry; older volumes unchanged",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.get(path).blob!==old&&oldVolumes.every((p,i)=>f.files.get(p).blob===oldContents[i]));
 ok("fixed catalog lists verified current entry",f.index().entries===1&&f.read(indexPath).includes("001"));
 const count=f.writes;ok("unchanged catalog no repeated write",f.index().status==="GIT_READING_CURRENT"&&f.writes===count);
 f.edit(sourcePath,"第1章\n短篇新版");ok("stale source excluded from catalog",f.index().entries===0);
 ok("short replacement updates same stable entry; old volumes preserved",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.volumes().length>oldVolumes.length&&!f.read(path).includes("## 分卷"));
 ok("catalog automatically re-adds current verified reading",f.index().entries===1);
 f=fixture();f.lose=true;ok("lost volume response leaves recoverable intent",fails(()=>f.step())&&f.volumes().length===1&&!f.files.has(path));
 ok("recovered volume reuses object without repeat commit",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;ok("intent persisted before budget interruption",fails(()=>f.step())&&f.writes===0);
 ok("unchanged CAS head safely resumes undispatched intent",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;fails(()=>f.step());f.edit(folder+"/別檔.txt","其他提交");ok("intervening head change never blindly rebases pending write",f.step().status==="GIT_READING_PENDING_REVIEW"&&f.writes===0);
 f=fixture();f.step();const v=f.volumes()[0];f.edit(v,"人工改動");ok("edited immutable volume stops stable switch",f.step().status==="GIT_READING_VOLUME_REVIEW"&&!f.files.has(path));
 f=fixture();f.edit(path,"人工入口");ok("unmanaged stable path blocks all volume writes",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.step();f.approved=false;ok("revocation stops further volume writes",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===1);
 f=fixture();f.complete();f.edit(f.volumes()[0],"人工修改");ok("catalog excludes damaged volume generation",f.index().entries===0);
 f=fixture();f.indexApproved=false;ok("catalog independent opt-in",f.index().status==="GIT_READING_INDEX_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();f.treeTruncated=true;ok("truncated tree never used as complete catalog",fails(()=>f.index())&&f.writes===0);
 return out;
}

function testV6ReadingStaticQuality(){
 const R=createV6Reading(),G=createV6GithubReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},p={objectId:"raw",sourceName:"對話",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"系統／AI 回覆",kind:"assistant"},{label:"莉雅",kind:"character"}]},g={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:p.kind,roles:p.roles.map(x=>x.label)};
 const raw="\ufeff第三十六輪｜開始\r\n你：　你好。\r\n\r\n系統／AI 回覆:\t<script> &amp; &#13; 😀\r\n莉雅\r\n【內心】\r\n───\r\n第 三十七 輪\n你不是標籤\n你：第二句\n第37輪\n  結尾  \r";
 const x=R.render(raw,p),a=x.staticAudit;
 ok("Chinese and Arabic turn headers retain duplicate anchors",x.outline.map(z=>z.id).join(",")==="turn-36,turn-37,turn-37-2"&&a.anchors===3);
 ok("inline exact configured speaker recognized, prefix prose not speaker",a.classes["speaker-inline"]===3&&a.classes["speaker-user"]===2&&a.classes["speaker-assistant"]===1&&a.classes["speaker-character"]===1);
 ok("literal HTML entities, CRLF LF CR BOM whitespace emoji reconstruct exactly",a.exactSourceText&&a.staticStructureVerified&&a.sourceUnits===raw.length&&!a.renderVerified);
 ok("dividers, subsection, empty rows preserved",a.classes.divider===1&&a.classes.subsection===1&&a.classes["empty-line"]===2);
 ok("source content edit detected by reconstruction",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","改寫"),raw)));
 ok("hidden or inserted markup fails exact span grammar",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","<b>第二句</b>"),raw)));
 ok("line order or CR removal detected",fail(()=>v6ReadingExactHTML(x.html.replace("&#13;\n",""),raw)));
 ok("outline link corruption detected",fail(()=>v6ReadingExactHTML(x.html.replace('href="#turn-37"','href="#turn-99"'),raw)));
 ok("no source content executes markup",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;"));
 const c=R.render("第一百零七章｜歸途\n正文\n第二百零二章\n末句",{...p,kind:"chapter"});ok("Chinese chapter ordinals and separate chapter profile",c.outline.map(z=>z.number).join(",")==="107,202"&&c.staticAudit.classes["speaker-inline"]===undefined);
 ok("ordinal malformed forms rejected rather than invented",v6ReadingOrdinal("十十")===null&&v6ReadingOrdinal("百百")===null&&v6ReadingOrdinal("一百零")===null&&v6ReadingOrdinal("一〇二")===null);
 const y=G.render(raw,g);ok("Git conversation gets same three headings and inline emphasis without source HTML",y.outline.length===3&&y.markdown.includes("**你&#65306;**")===false&&y.markdown.includes("**你：**")&&!y.markdown.includes("<script>"));
 ok("derivative cannot recursively become source",G.targetPath(y.path)===null);
 ok("source change retains stable Git target and changes content",G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).path===y.path&&G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).markdown!==y.markdown);
 return out;
}


/* novel_sync_v6/reading_store.gs */
/* V6 private immutable reading editions, shared writer lock. */
function buildV6ReadingJournal(S,storage,b,held){
 const scope="v6_reading",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_READING_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);
 function header(){if(!held())throw Error("V6_READING_LOCK");let h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});h=store.loadHeader();p=storage.head(scope+"_binding");}if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_READING_SEAL");return h;}
 function get(k){if(!hex(k))throw Error("V6_READING_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_RACE");return r.state.rows[k]||null;}
 function put(k,v){if(!v||v.key!==k||!hex(k)||!id(v.objectId)||!hex(v.sha256)||!["WRITE_INTENT","VERIFIED"].includes(v.phase)||v.authority!=="DERIVED_ONLY"||!["EDITION","INDEX"].includes(v.kind)||v.name!=="V6_READING_"+k+".html"||v.mime!=="text/html"||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>8*1024*1024||v.phase==="VERIFIED"&&!/^\d+$/.test(v.destinationVersion||"")||S.canonical(v).length>131072)throw Error("V6_READING_ROW");
 const h=header(),old=get(k),base=r=>{const x={...r};delete x.phase;delete x.destinationVersion;return S.canonical(x);};
 if(!old&&v.phase!=="WRITE_INTENT"||old&&base(old)!==base(v)||old&&old.phase==="VERIFIED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_READING_IMMUTABLE");
 if(old&&S.canonical(old)===S.canonical(v))return;store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_READING_READBACK");}
 function snapshot(){const h=header(),r=store.load();if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_SNAPSHOT_RACE");return {revision:r.state.revision,rows:Object.values(r.state.rows)};}
 return {get,put,snapshot,canonical:S.canonical};
}

function createV6ReadingStore(reader){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",...extra});
 function save(env,b,key,template,bytes,current){
  const io=env.targetIO,journal=env.journal,same=(a,b)=>journal.canonical(a)===journal.canonical(b);
  if(!hex(key)||!hex(template.sha256)||!bytes||bytes.length<1||bytes.length>b.maxBytes)return out("READING_SIZE_OR_DIGEST_REVIEW");
  function read(j){const r=io.readPrivate(j.objectId,b),m=r&&r.meta;if(!r)return null;if(env.targetOwnerOnly&&env.targetOwnerOnly(j.objectId)!==true)return false;if(!m||m.id!==j.objectId||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==key||!r.bytes||r.bytes.length!==j.bytes||io.digestBytes(r.bytes)!==j.sha256||!/^\d+$/.test(m.version||"")||j.phase==="VERIFIED"&&j.destinationVersion!==m.version)return false;return {...j,phase:"VERIFIED",destinationVersion:m.version};}
  const old=journal.get(key);
  if(old){if(Object.keys(template).some(k=>!same(old[k],template[k]))||!id(old.objectId))return out("READING_INTENT_CHANGED_REVIEW");const r=read(old);if(!r)return out(r===null?"READING_MISSING_NO_OVERWRITE":"READING_HUMAN_EDIT_OR_LOCATION_REVIEW",{objectId:old.objectId});if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,r);return out("READING_"+template.kind+"_BYTES_VERIFIED",{receipt:r,renderVerified:false});}
  const j={...template,objectId:io.allocateId(b),phase:"WRITE_INTENT"};if(!id(j.objectId)||[b.rootId,b.folderId,template.sourceStageId,template.sourceId].includes(j.objectId))throw Error("V6_READING_ID");
  if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,j);if(!current())return out("READING_SOURCE_CHANGED");env.reserve();io.createPrivate(j,bytes,b);const r=read(j);if(!r)return out("READING_READBACK_REVIEW");journal.put(key,r);return out(current()?"READING_"+template.kind+"_BYTES_VERIFIED":"READING_HISTORICAL_ONLY",{receipt:r,renderVerified:false});
 }
 function edition(env,b,stage,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.folderId===env.stageBinding.folderId||b.rootId!==env.stageBinding.rootId||b.writerId!==env.stageBinding.writerId||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)return out("READING_BINDING_REVIEW");
  return env.stageIO.lock(()=>{
   const p=env.profile(stage.sourceId),same=(a,b)=>env.journal.canonical(a)===env.journal.canonical(b);
   if(!p||p.readingApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||![p.projectId,p.lineId,p.editionId].every(id)||p.path!==stage.proposedPath||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.kind)||p.kind==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||!Array.isArray(p.roles||[])||!env.targetIO.checkBinding(b))return out("READING_PROFILE_OR_TARGET_REVIEW");
   const candidate=reader.fromStage({...env.stageIO,lock:fn=>fn()},env.stageBinding,stage,p,codec);if(candidate.status!=="READING_CANDIDATE_FROM_VERIFIED_STAGE")return out(candidate.status);
   const io=env.targetIO,bytes=codec.encode(candidate.rendered.html),sha256=io.digestBytes(bytes),key=io.digestText(env.journal.canonical(["V6_READING",b.writerId,b.folderId,stage.sourceId,stage.sourceVersion,stage.objectId,stage.sha256,p.projectId,p.lineId,p.editionId,p.path,p.kind,p.chapter||null,p.roles||[],reader.REV]));
   const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter||null,category:p.kind,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceStageId:stage.objectId,sourceSha256:stage.sha256,sourceStageVersion:stage.destinationVersion,representation:stage.representation,renderRevision:reader.REV,staticAudit:candidate.rendered.staticAudit||null,outline:candidate.rendered.outline.map(x=>({number:x.number,id:x.id})),name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   function current(){const m=env.stageIO.meta(stage.sourceId),g=env.stageIO.control(stage.sourceId,env.stageBinding),raw=env.stageIO.meta(stage.objectId);return raw&&raw.id===stage.objectId&&raw.version===stage.destinationVersion&&same(p,env.profile(stage.sourceId))&&g&&g.privateApproved===true&&m&&m.id===stage.sourceId&&m.version===stage.sourceVersion&&m.trashed===false&&io.checkBinding(b)&&env.stageIO.checkBinding(env.stageBinding);}
   return save(env,b,key,template,bytes,current);
  });
 }
 function index(env,b,scope,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!env.indexApproved)return out("READING_INDEX_POLICY_REQUIRED");
  return env.stageIO.lock(()=>{
   if(!env.indexApproved(scope)||!env.targetIO.checkBinding(b))return out("READING_INDEX_POLICY_REQUIRED");
   const j=env.journal,plan=v6ReadingIndexPlan(j.snapshot().rows,scope.projectId,scope.lineId,scope.editionId);
   if(plan.entries.length>500)return out("READING_INDEX_REQUIRES_PAGING",{entries:plan.entries.length});
   const signature=env.targetIO.digestText(j.canonical(plan)),key=env.targetIO.digestText(j.canonical(["V6_READING_INDEX",b.writerId,b.folderId,signature])),bytes=codec.encode(v6RenderReadingIndex(plan)),sha256=env.targetIO.digestBytes(bytes);
   const template={key,kind:"INDEX",authority:"DERIVED_ONLY",projectId:scope.projectId,lineId:scope.lineId,editionId:scope.editionId,signature,entryCount:plan.entries.length,highestKnownChapter:plan.highestKnownChapter,name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   return save(env,b,key,template,bytes,()=>env.indexApproved(scope)&&env.targetIO.checkBinding(b)&&env.targetIO.digestText(j.canonical(v6ReadingIndexPlan(j.snapshot().rows,scope.projectId,scope.lineId,scope.editionId)))===signature);
  });
 }
 function nativeEdition(env,b,grant,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!env.evidenceBinding||b.rootId!==env.evidenceBinding.rootId||b.writerId!==env.evidenceBinding.writerId||new Set([b.rootId,b.folderId,b.journalFolderId,env.evidenceBinding.folderId,env.evidenceBinding.journalFolderId]).size!==5||!env.targetOwnerOnly)return out("NATIVE_READING_TARGET_BINDING_REVIEW");
  if(!v6NativeReadingGrantValid(grant)||!env.authorize(grant)||!env.targetIO.checkBinding(b))return out("NATIVE_READING_GRANT_REVIEW");
  const v=env.evidence(grant);
  if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return out(v?.status||"NATIVE_READING_EVIDENCE_REQUIRED");
  const s=v.source,p=grant,io=env.targetIO,j=env.journal;
  if(v.kind!==p.sourceKind||s.sourceId!==p.sourceId||s.sourceVersion!==p.sourceVersion||!id(s.objectId)||!hex(s.sha256)||!hex(s.key)||!/^\d+$/.test(s.version)||!Array.isArray(v.refs)||v.refs.length>8||!v.fresh())return out("NATIVE_READING_LINEAGE_REVIEW");
  const R=createV6NativeReading(),r=R.render(v.doc,s,v.images,{kind:p.category,roles:p.roles}),bytes=codec.encode(r.html),sha256=io.digestBytes(bytes);
  const key=io.digestText(j.canonical(["V6_NATIVE_READING",b.writerId,b.folderId,p,s.key,s.objectId,s.version,s.sha256,v.refs,R.REV,sha256]));
  const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter,category:p.category,sourceId:p.sourceId,sourceVersion:p.sourceVersion,sourceStageId:s.objectId,sourceSha256:s.sha256,sourceStageVersion:s.version,representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:v.kind,sourceEvidenceKey:s.key,sourceCurrentVerified:false,evidenceRefs:v.refs,renderRevision:R.REV,staticAudit:r.staticAudit,nativeLayoutVerified:false,attachmentsVerified:false,outline:r.outline,name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
  if(j.canonical(template).length>120000)return out("NATIVE_READING_RECEIPT_SIZE_REVIEW");
  const current=()=>env.authorize(grant)&&v.fresh()&&io.checkBinding(b);
  return save(env,b,key,template,bytes,current);
 }
 return {edition,index,nativeEdition};
}

function testV6ReadingStore(make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},digest=x=>{let h=2166136261;for(const c of JSON.stringify(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const b={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000,allowInitialize:true},stage={sourceId:"source",sourceVersion:"1",objectId:"raw",destinationVersion:"1",sha256:"a".repeat(64),representation:"RAW",proposedPath:"小說/作品/01_章節/001.txt"},p={readingApproved:true,revision:1,projectId:"project",lineId:"line",editionId:"parallel",path:stage.proposedPath,kind:"chapter",chapter:1,roles:[]};
  let held=false,seq=0;const heads=new Map(),objects=new Map(),files=new Map(),f={b,stage,p,writes:0,version:"1",allowed:true,files};
  const storage={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  const journal=build(S,storage,b,()=>held),reader={REV:"v3",fromStage:()=>({status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",rendered:{html:"<html>測試</html>",outline:[{number:1,id:"chapter-1"}]}})};
  const stageIO={lock:fn=>{if(held)throw Error("nested");held=true;try{return fn()}finally{held=false}},meta:k=>k==="raw"?{id:"raw",version:"1",trashed:false}:{id:"source",version:f.version,trashed:false},control:()=>({privateApproved:f.allowed}),checkBinding:()=>true};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:digest,allocateId:()=>"file"+(++seq),readPrivate:k=>files.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;files.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,ownedByMe:true,shared:false,trashed:false,parents:["reading"],appProperties:{novelV6Writer:"writer",novelV6Intent:j.key},version:"1"},bytes});}};
  f.env={stageIO,stageBinding:{...b,folderId:"rawfolder"},targetIO,journal,profile:()=>f.p,reserve:()=>{}};f.step=()=>make(reader).edition(f.env,b,f.stage,{encode:s=>Array.from(s).map(c=>c.charCodeAt(0))});return f;
 }
 let f=fixture(),r=f.step();ok("durable edition readback",r.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt.phase==="VERIFIED"&&f.writes===1);
 ok("rerun reuses exact edition after canonical reload",f.step().receipt?.objectId===r.receipt.objectId&&f.writes===1);
 f.files.get(r.receipt.objectId).meta.version="2";ok("human edit never overwritten",f.step().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();r=f.step();f.files.delete(r.receipt.objectId);ok("deleted edition not recreated silently",f.step().status==="READING_MISSING_NO_OVERWRITE"&&f.writes===1);
 f=fixture();const write=f.env.targetIO.createPrivate;f.env.targetIO.createPrivate=(...a)=>{write(...a);throw Error("lost response")};ok("lost write recovered from reserved ID",fail(()=>f.step())&&f.step().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f=fixture();f.p={...f.p,readingApproved:false};ok("unapproved profile no writes",f.step().status==="READING_PROFILE_OR_TARGET_REVIEW"&&f.writes===0);
 f=fixture();f.version="2";ok("changed source held",f.step().status==="READING_SOURCE_CHANGED"&&f.writes===0);
 f=fixture();f.step();f.env.indexApproved=()=>true;const engine=make({REV:"v3"}),codec={encode:s=>Array.from(s).map(c=>c.charCodeAt(0))},scope={projectId:"project",lineId:"line",editionId:"parallel"};const ix=engine.index(f.env,f.b,scope,codec);ok("index saved from fixed edition receipts",ix.status==="READING_INDEX_BYTES_VERIFIED"&&ix.receipt.entryCount===1&&f.writes===2);ok("index rerun stable despite its own journal row",engine.index(f.env,f.b,scope,codec).receipt?.objectId===ix.receipt.objectId&&f.writes===2);
 return out;
}

function v6ReadingIndexPlan(rows,projectId,lineId,editionId){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(![projectId,lineId,editionId].every(id)||!Array.isArray(rows)||rows.length>50000)throw Error("V6_INDEX_SCOPE");
 const entries=rows.filter(r=>r.kind==="EDITION"&&r.projectId===projectId&&r.lineId===lineId&&r.editionId===editionId),keys=new Set(),objects=new Set();
 for(const r of entries){if(!hex(r.key)||keys.has(r.key)||!id(r.objectId)||objects.has(r.objectId)||!id(r.sourceId)||!id(r.sourceStageId)||!hex(r.sourceSha256)||!hex(r.sha256)||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||r.authority!=="DERIVED_ONLY"||!/^[0-9]{1,40}$/.test(r.sourceVersion)||!r.path.startsWith("小說/")||r.chapter!==null&&(!Number.isSafeInteger(r.chapter)||r.chapter<1))throw Error("V6_INDEX_ENTRY");keys.add(r.key);objects.add(r.objectId);}
 const cmp=(a,b)=>a===b?0:a<b?-1:1,versionCmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||cmp(a,b);};
 const max=new Map();for(const r of entries){const v=max.get(r.sourceId);if(!v||versionCmp(v,r.sourceVersion)<0)max.set(r.sourceId,r.sourceVersion);}
 const distinct=new Map();for(const r of entries){if(r.chapter===null||versionCmp(r.sourceVersion,max.get(r.sourceId))!==0)continue;const s=distinct.get(r.chapter)||new Set();s.add(r.sourceId);distinct.set(r.chapter,s);}
 const generations=new Map();for(const r of entries){const k=JSON.stringify([r.sourceId,r.sourceVersion]);generations.set(k,(generations.get(k)||0)+1);}
 const sorted=entries.sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||cmp(a.path,b.path)||cmp(a.sourceId,b.sourceId)||versionCmp(b.sourceVersion,a.sourceVersion)||cmp(a.key,b.key)).map(r=>({key:r.key,path:r.path,chapter:r.chapter,category:r.category,sourceId:r.sourceId,sourceVersion:r.sourceVersion,sourceStageId:r.sourceStageId,sourceSha256:r.sourceSha256,objectId:r.objectId,phase:r.phase,sha256:r.sha256,destinationVersion:r.destinationVersion||null,latestKnown:versionCmp(r.sourceVersion,max.get(r.sourceId))===0,representation:r.representation||null,sourceCurrentVerified:r.sourceCurrentVerified===true,alternateDerivations:generations.get(JSON.stringify([r.sourceId,r.sourceVersion]))>1,chapterConflict:r.chapter!==null&&distinct.get(r.chapter)?.size>1}));
 const chapters=sorted.filter(r=>r.latestKnown&&r.phase==="VERIFIED"&&r.chapter!==null).map(r=>r.chapter);
 return {projectId,lineId,editionId,entries:sorted,highestKnownChapter:chapters.length?Math.max(...chapters):null,authority:"DERIVED_ONLY",coverage:"READING_JOURNAL_ONLY_NOT_FULL_LIBRARY"};
}

function v6RenderReadingIndex(plan){
 const e=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),link=(id,label)=>'<a href="https://drive.google.com/open?id='+e(id)+'">'+label+'</a>';
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;"><title>作品閱讀索引</title><style>body{max-width:52rem;margin:2rem auto;padding:0 1rem;font:16px/1.8 sans-serif;overflow-wrap:anywhere}li{margin:1rem 0}small{opacity:.8}</style></head><body><h1>'+e(plan.projectId)+' / '+e(plan.lineId)+' / '+e(plan.editionId)+'</h1><p>私人衍生索引。最高已保存章號：'+e(plan.highestKnownChapter??"無")+'。此索引只涵蓋閱讀日誌，不代表完整作品或目前來源版本，不具Canon權限。人工修改與當前可讀性需重核。</p><ol>'+plan.entries.map(r=>'<li>'+e(r.path)+'<br><small>版本 '+e(r.sourceVersion)+'｜'+(r.latestKnown?"日誌最新":"歷史")+(r.chapterConflict?"｜同章多來源，待核":"")+(r.alternateDerivations?"｜同來源版本多份衍生閱讀":"")+(r.representation==="NATIVE_STRUCTURE_READING"?"｜原生結構歷史投影":"")+'｜'+e(r.phase)+'</small><br>'+link(r.sourceStageId,"保存原件")+(r.phase==="VERIFIED"?" · "+link(r.objectId,"曾核驗閱讀版"):" · 閱讀版尚未驗證")+'</li>').join("")+'</ol></body></html>';
}

function testV6ReadingIndex(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},r={kind:"EDITION",projectId:"p",lineId:"l",editionId:"e",authority:"DERIVED_ONLY",key:"a".repeat(64),objectId:"one",sourceId:"src",sourceStageId:"raw",sourceSha256:"b".repeat(64),sha256:"c".repeat(64),phase:"VERIFIED",destinationVersion:"1",sourceVersion:"9",path:"小說/作品/第2章.txt",chapter:2,category:"chapter"};
 const rows=[r,{...r,key:"d".repeat(64),objectId:"two",sourceVersion:"10"},{...r,key:"e".repeat(64),objectId:"three",sourceId:"other",chapter:2,sourceVersion:"1"},{...r,key:"f".repeat(64),objectId:"four",chapter:10,sourceId:"new",phase:"WRITE_INTENT",path:"小說/作品/第10章.txt"},{...r,key:"1".repeat(64),objectId:"five",editionId:"other",chapter:99}];
 const p=v6ReadingIndexPlan(rows,"p","l","e"),html=v6RenderReadingIndex(p);
 ok("separate branch and edition",p.entries.length===4&&p.highestKnownChapter===2);
 ok("numeric revision, not lexical",p.entries.find(x=>x.objectId==="two").latestKnown&&!p.entries.find(x=>x.objectId==="one").latestKnown);
 ok("same chapter different sources retained",p.entries.filter(x=>x.chapterConflict).length===3);
 ok("pending edition no reading link",!html.includes("id=four")&&html.includes("尚未驗證"));
 ok("stable numerical chapter order",p.entries[3].chapter===10);
 return out;
}

function novelV6ReadingStore_(stageBinding,b,stageControl,profileControl,indexControl,budget,job){
 if(!b||!stageBinding||b.writerId!==ScriptApp.getScriptId()||b.writerId!==stageBinding.writerId||b.rootId!==stageBinding.rootId||new Set([b.rootId,b.folderId,b.journalFolderId,stageBinding.folderId,stageBinding.journalFolderId]).size!==5)throw Error("V6_READING_FACTORY_BINDING");
 const sourceJournal=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(stageBinding.journalFolderId,b.writerId),stageBinding);
 const sourceIO=novelV6GasPrivateIO_(stageControl,sourceJournal,budget),targetIO=novelV6GasPrivateIO_({read:()=>null},{lock:()=>{throw Error("V6_READING_TARGET_LOCK");}},budget);
 let held=false;
 const stageIO={...sourceIO,lock:fn=>sourceIO.lock(()=>{
  // The stage writer holds the actual ScriptLock. Explicitly verify the other
  // private checkpoint folder, whose storage lock is not reacquired.
  const m=novelV5Call_("drive",()=>Drive.Files.get(b.journalFolderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
  const p=novelV5Call_("drive",()=>Drive.Permissions.list(b.journalFolderId,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==b.journalFolderId||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_READING_JOURNAL_PRIVATE");
  held=true;try{return fn();}finally{held=false;}
 })};
 const journal=buildV6ReadingJournal(NovelV5Store,novelV5PrivateIO_(b.journalFolderId,b.writerId),b,()=>held),codec={encode:s=>Utilities.newBlob(s,"text/plain").getBytes(),decode:bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8")};
 const env={stageIO,stageBinding,targetIO,journal,profile:sourceId=>{
  const p=profileControl.read(sourceId),g=sourceIO.control(sourceId,stageBinding),r=g&&g.route;
  if(!p||!g||g.privateApproved!==true||!r||r.status!=="ROUTED"||r.path!==p.path||r.projectId!==p.projectId||r.lineId!==p.lineId||r.chapter!==p.chapter&&p.kind==="chapter")return null;
  return p;
 },indexApproved:scope=>indexControl.read(scope)===true,reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
 const engine=createV6ReadingStore(createV6Reading());
 if(job.kind==="EDITION")return engine.edition(env,b,job.stage,codec);
 if(job.kind==="INDEX")return engine.index(env,b,job.scope,codec);
 throw Error("V6_READING_JOB");
}


/* novel_sync_v6/library_audit.gs */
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
   if(!j||j.objectId!==oid||!id(j.sourceId)||!ver(j.sourceVersion)||!hex(j.key)||!hex(j.sha256)||!int(j.bytes)||typeof j.path!=="string"||typeof j.mime!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.representation))throw Error("V6_AUDIT_STAGE_RECEIPT");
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
   emit("PRIVATE_STAGE",stageStatus(j),{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,representation:j.representation,path:j.path,sha256:j.sha256,bytes:j.bytes,currentSourceVersion:!!current,freshByteReadback:false});
  }
  for(const [group,bind,tag] of [[v.nativeReceipts||{},bindings.native,"novelV6Native"],[v.evidenceReceipts||{},bindings.nativeEvidence,"novelV6Intent"]])for(const j of Object.values(group)){
   const current=live(l.rows[j.sourceId])&&l.rows[j.sourceId].version===j.sourceVersion;
   emit("NATIVE_ARTIFACT",j.phase==="WRITE_INTENT"?"ARTIFACT_INTENT_PENDING":receiptObject(j,bind,tag),{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,artifactKind:j.kind||"COPY",currentSourceVersion:!!current,binaryDiagnostic:j.summary?.binaryDiagnostic?.status||null,freshByteReadback:false});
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


/* novel_sync_v6/byte_audit.gs */
/* Fresh byte verification. A separate diagnostic, never a write/adoption grant.
 * No original bytes in the report; no transfer or placement mutations. */
function v6ByteAuditCandidates(core,format,snap,routes,tree,plan,table,bindings,excluded,context=null){
 const l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),key=(...x)=>JSON.stringify(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000||!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY")throw Error("V6_BYTE_AUDIT_POLICY");
 const shared=context?.plan===plan&&context.snapshot===snap&&context.tree===tree&&context.core===core&&context.format===format&&context.table===routes;
 const rows=new Map(),git=shared?context.git:new Map(tree.tree.map(e=>[e.path,e])),exact=new Map(),mirror=new Map(),jobs=[],seen=new Set(),deny=new Set(excluded),folders=shared?context.folders:Object.create(null),stageMap=shared?context.stages:new Map();
 if(!shared)for(const [k,r] of Object.entries(l.rows))if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 for(const r of plan.rows)if(r.kind==="DRIVE_REPRESENTATION")rows.set(key(r.sourceId,r.representation),r);
 const gitRows=new Map(plan.rows.filter(r=>r.kind==="GIT_PATH").map(r=>[r.path,r]));
 for(const j of table.jobs){
  if(!j||!["DRIVE","MIRROR"].includes(j.lane))continue;
  const m=j.lane==="DRIVE"?exact:mirror,k=j.lane==="DRIVE"?key(j.sourceId,j.representation):j.path;
  if(m.has(k)||j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined)throw Error("V6_BYTE_AUDIT_EXPLICIT_COLLISION");
  m.set(k,j);
 }
 if(!shared)for(const j of Object.values(snap.artifactView?.receipts||{})){
  const k=key(j.sourceId,j.sourceVersion,j.representation,j.path);
  if(!stageMap.has(k))stageMap.set(k,[]);stageMap.get(k).push(j);
 }
 function add(j){if(seen.has(j.key))throw Error("V6_BYTE_AUDIT_JOB_COLLISION");seen.add(j.key);jobs.push(j);}
 function routeJob(g){
  const k=key(g.sourceId,g.representation),r=l.rows[g.sourceId],report=rows.get(k);
  if(g.privateApproved!==true||g.privateOnly===true||!id(g.sourceId)||!live(r)||!report||report.status==="ROUTE_CLAIM_REVIEW"||!safe(report.path)||deny.has(r.id)||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||r.driveId||r.name!==g.sourceName||r.parents.length!==1||r.parents[0]!==g.sourceParentId)return;
  const candidateStage=stageMap.get(key(r.id,r.version,g.representation,report.path))||[],stage=candidateStage.length===1&&candidateStage[0].status==="PRIVATE_VERIFIED"?candidateStage[0]:null,entry=git.get(report.path)||null;
  // Current full report already rejected global conflicts. Only a previous
  // positive candidate with unchanged shard closure, policy, artifact pins,
  // exact current descriptor, stage, Git entry and priority may be reused.
  const reused=context?.memo?.reuseCandidate(g,r,report,entry,stage);
  if(reused){add(reused);return;}
  let parent=r.parents[0],visited=new Set([r.id]);
  while(parent!==snap.binding.rootId){const f=folders[parent];if(deny.has(parent)||visited.has(parent)||visited.size>32||!f||f.originMeta?.ownedByMe!==true||f.originMeta?.shared!==false||f.originMeta?.trashed!==false||f.driveId||f.parents.length!==1)return;visited.add(parent);parent=f.parents[0];}
  if(core.managedArtifact(r,snap.artifactView))return;
  const route=core.resolve(routes,r,folders),p=format.plan(r,route),rep=p.status==="PLANNED"&&p.representations.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  if(!rep||g.autoRouteKey!==undefined&&(g.sourceVersion!==r.version||g.autoPath!==rep.path||g.autoRouteKey!==route.routeKey||g.autoRouteRevision!==routes.revision))return;
  const job={kind:"ROUTE",key:key("ROUTE",r.id,rep.key),source:{id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null},rep,stage,gitEntry:entry,priority:report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0};
  context?.memo?.computedCandidate(g,job);add(job);
 }
 for(const g of exact.values())routeJob(g);
 if(table.autoDrive!==undefined)for(const g of v6AutomaticDriveJobs(core,format,snap,routes,table.autoDrive,excluded,context).jobs)if(!exact.has(key(g.sourceId,g.representation)))routeJob(g);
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
/* One validated/sorted current catalog per invocation. A successful commit
 * advances the durable cursor; the invocation-local exclusion set avoids
 * measuring one job twice in the same batch. */
function v6PrepareByteAuditSelection(jobs,pin){
 if(!Array.isArray(jobs)||jobs.length>100000||typeof pin!=="string"||!/^[a-f0-9]{64}$/.test(pin))throw Error("V6_BYTE_AUDIT_SELECTION");
 const by=new Map();for(const j of jobs){if(!j||typeof j.key!=="string"||by.has(j.key)||![0,1].includes(j.priority))throw Error("V6_BYTE_AUDIT_JOB");by.set(j.key,j);}
 const keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
 function after(pool,last,seen){
  if(!pool.length)return null;
  let lo=0,hi=pool.length;
  if(last!==null)while(lo<hi){const mid=(lo+hi)>>>1;if(pool[mid]<=last)lo=mid+1;else hi=mid;}
  for(let i=0;i<pool.length;i++){const k=pool[(lo+i)%pool.length];if(!seen.has(k))return k;}
  return null;
 }
 return {size:keys.length,choose(prior,seen=new Set()){
  if(!(seen instanceof Set))throw Error("V6_BYTE_AUDIT_BATCH_SEEN");
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null};
  if(!Number.isSafeInteger(state.dispatches)||state.dispatches<0||![state.all,state.review].every(x=>x===null||typeof x==="string"))throw Error("V6_BYTE_AUDIT_CURSOR");
  let lane=state.dispatches%4===3?"all":"review",k=lane==="review"?after(review,state.review,seen):null;
  if(k===null){lane="all";k=after(keys,state.all,seen);}
  if(k===null)return null;
  if(!Number.isSafeInteger(state.dispatches+1))throw Error("V6_BYTE_AUDIT_CURSOR");
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }};
}
function v6ByteAuditSelect(jobs,prior,pin){return v6PrepareByteAuditSelection(jobs,pin).choose(prior);}
function v6ByteAuditBatchLimit(cfg){
 const n=cfg.byteAuditBatchSize===undefined?1:cfg.byteAuditBatchSize;
 if(!Number.isSafeInteger(n)||n<1||n>8)throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 return n;
}
/* No second journal or batch commit. Each successful record uses the existing
 * journal/index joint publication. Stop at the first uncertain outcome;
 * an interrupted job is never claimed complete by this invocation. */
function v6RunByteAuditBatch(journal,jobs,pin,limit,env){
 if(!Number.isSafeInteger(limit)||limit<1||limit>8||!env||["reserve","measure","now","witnessFor","guard"].some(k=>typeof env[k]!=="function"))throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 const next=journal.prepare(jobs,pin),seen=new Set();let last=null,attempted=0,measured=0,reviewed=0,firstSequence=null;
 const summary=(status,stop,retryAt=0)=>({status,overall:"PARTIAL",...(last?{byteAudit:last.byteAudit}:{}),...(retryAt>0?{retryAt}:{}),byteBatch:{limit,candidates:jobs.length,attempted,committed:seen.size,measured,reviewed,firstSequence,lastSequence:last?.byteAudit?.sequence??null,stop}});
 if(!jobs.length)return summary("NO_APPROVED_BYTE_AUDIT_JOBS","NO_JOBS");
 while(seen.size<limit&&seen.size<jobs.length){
  try{
   // Fresh journal head (and previous event integrity) for every dispatch.
   const chosen=next(seen);if(!chosen)break;
   env.reserve();
   const job={...chosen.job};job.witness=env.witnessFor(job);
   attempted++;
   const result=env.measure(job);
   if(!result||/CHANGED$/.test(result.status))return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const committed=journal.record({...chosen,job},result,env.now(),env.guard);
   if(committed.status!=="BYTE_AUDIT_RECORDED")return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const seq=committed.byteAudit?.sequence;
   if(!Number.isSafeInteger(seq)||seq<1||last&&seq!==last.byteAudit.sequence+1)throw Error("V6_BYTE_AUDIT_BATCH_SEQUENCE");
   if(firstSequence===null)firstSequence=seq;
   last=committed;seen.add(job.key);
   if(result.freshByteReadback===true)measured++;else reviewed++;
  }catch(e){
   if(!seen.size)throw e;
   // Prior records are durable; never retry an ambiguous current publication.
   if(e?.v5Deferred)return summary("BYTE_AUDIT_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(e.retryAt)||0);
   return summary("BYTE_AUDIT_BATCH_REVIEW_REQUIRED","EXECUTION_REVIEW");
  }
 }
 return summary(seen.size?"BYTE_AUDIT_RECORDED":"NO_APPROVED_BYTE_AUDIT_JOBS",seen.size===jobs.length?"ALL_CANDIDATES_VISITED":"BATCH_LIMIT");
}
function verifyV6FreshBytes(env,job,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>env.canonical(JSON.parse(JSON.stringify(x)))===env.canonical(JSON.parse(JSON.stringify(y))),path=job.kind==="ROUTE"?job.rep.path:job.path;
 if(!blob(head)||!["ROUTE","MIRROR"].includes(job.kind)||typeof path!=="string")throw Error("V6_BYTE_AUDIT_INPUT");
 const base={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false},out=(status,extra={})=>({...base,status,...extra}),invalid=status=>out(status,{source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,observed:false});
 const validBytes=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes;
 const measure=bytes=>{if(!validBytes(bytes))throw Error("V6_BYTE_AUDIT_LIMIT");const sha256=env.digestBytes(bytes);if(!hex(sha256))throw Error("V6_BYTE_AUDIT_HASH");return {sha256,bytes:bytes.length};};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>(x&255)===(b[i]&255));
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&ver(m.version);
 const sourceMatches=m=>owner(m)&&m.id===job.source.id&&m.version===job.source.version&&m.name===job.source.name&&m.mime===job.source.mime&&same(m.parents,job.source.parents)&&(job.rep.method!=="DOWNLOAD"||job.source.size===null||String(m.size)===job.source.size);
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 let raw=null,gitBytes=null,stageBytes=null,mirrorBytes=null,nativeMirrorBytes=null,sourceBefore=null,stageBefore=null,mirrorBefore=null,stageStatus="STAGE_RECEIPT_REQUIRED",gitStatus="GIT_DESTINATION_NOT_OBSERVED",mirrorStatus=null;
 if(job.kind==="ROUTE"){
  sourceBefore=env.sourceMeta(job.source.id);
  if(!sourceMatches(sourceBefore))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  if(!env.ownerOnly(sourceBefore.id))return invalid("BYTE_AUDIT_SOURCE_PERMISSION_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(sourceBefore.size))||Number(sourceBefore.size)>env.maxBytes))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  raw=env.readSource(sourceBefore,job.rep);
  if(!validBytes(raw))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&raw.length!==Number(sourceBefore.size))throw Error("V6_BYTE_AUDIT_SOURCE_SIZE");
  if(!same(sourceBefore,env.sourceMeta(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  base.source=measure(raw);
  const st=job.stage;
  if(st){
   if(st.bytes>env.maxBytes)stageStatus="STAGE_SIZE_REVIEW";
   else if(!env.privateBindingValid())stageStatus="STAGE_BINDING_REVIEW";
   else {
    const m=env.sourceMeta(st.objectId),eligible=m&&owner(m)&&m.id===st.objectId&&m.version===st.destinationVersion&&m.name===st.name&&m.mime===st.mime&&same(m.parents,[env.privateFolderId])&&m.appProperties?.novelV6Intent===st.key&&m.appProperties?.novelV6Writer===env.writerId&&/^[0-9]+$/.test(String(m.size))&&Number(m.size)<=env.maxBytes&&env.ownerOnly(m.id);
    const r=eligible?env.readStage(st.objectId):null;
    if(!r)stageStatus=m?"STAGE_IDENTITY_REVIEW":"STAGE_NOT_OBSERVED";
    else if(!same(m,r.meta)||!owner(r.meta)||!env.ownerOnly(r.meta.id)||r.meta.id!==st.objectId||r.meta.version!==st.destinationVersion||r.meta.name!==st.name||r.meta.mime!==st.mime||!same(r.meta.parents,[env.privateFolderId])||r.meta.appProperties?.novelV6Intent!==st.key||r.meta.appProperties?.novelV6Writer!==env.writerId||!validBytes(r.bytes))stageStatus="STAGE_IDENTITY_REVIEW";
    else{stageBytes=r.bytes;stageBefore=r.meta;base.stage={objectId:st.objectId,version:r.meta.version,...measure(stageBytes),receiptSha256:st.sha256,receiptMatches:stageBytes.length===st.bytes&&env.digestBytes(stageBytes)===st.sha256};stageStatus=base.stage.receiptMatches?"STAGE_RECEIPT_BYTES_MATCH":"STAGE_RECEIPT_BYTES_DIFFER";}
   }
  }
 }
 const e=job.gitEntry;
 if(e&&e.type==="blob"&&["100644","100755"].includes(e.mode)&&blob(e.sha)&&Number.isSafeInteger(e.size)&&e.size>=0){
  if(e.size>env.maxBytes)gitStatus="GIT_SIZE_REVIEW";
  else {
   const p=env.locateGit(head,path);
   if(!p||p.commit!==head||p.path!==path||p.blob!==e.sha||p.mode!==e.mode||p.bytes!==e.size)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
   gitBytes=env.readGit(p);
   if(!validBytes(gitBytes)||gitBytes.length!==p.bytes||env.gitBlob(gitBytes)!==p.blob)throw Error("V6_BYTE_AUDIT_GIT_READBACK");
   base.git={blob:p.blob,mode:p.mode,...measure(gitBytes)};gitStatus="GIT_BYTES_READ";
  }
 }else if(e)gitStatus="GIT_TYPE_REVIEW";
 else if(env.locateGit(head,path)!==null)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
 if(job.kind==="MIRROR"){
  const loc=env.locateMirror(path);mirrorStatus=loc.status;
  if(loc.status==="EXISTS"){
   const m=loc.meta;
   if(owner(m)&&m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(job.mime)&&typeof env.readNativeMirror==="function"){
    if(!env.ownerOnly(m.id))mirrorStatus="NATIVE_MIRROR_PERMISSION_REVIEW";
    else{
     const bytes=env.readNativeMirror(m);
     if(!validBytes(bytes))mirrorStatus="NATIVE_MIRROR_SIZE_REVIEW";
     else{nativeMirrorBytes=bytes;mirrorBefore=loc;mirrorStatus="NATIVE_MIRROR_EXPORT_READ";}
    }
   }else if(!owner(m)||m.mime!==job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)mirrorStatus="MIRROR_IDENTITY_OR_SIZE_REVIEW";
   else{
    const r=env.readMirror(m.id);
    if(!r||!same(m,r.meta)||!validBytes(r.bytes)||r.bytes.length!==Number(m.size))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
    mirrorBefore=loc;mirrorBytes=r.bytes;base.mirror={objectId:m.id,version:m.version,parentId:loc.parentId,...measure(mirrorBytes)};mirrorStatus="MIRROR_BYTES_READ";
   }
  }
 }
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 if(sourceBefore&&(!same(sourceBefore,env.sourceMeta(job.source.id))||!env.ownerOnly(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
 if(stageBefore&&(!same(stageBefore,env.sourceMeta(stageBefore.id))||!env.ownerOnly(stageBefore.id)||!env.privateBindingValid()))return invalid("BYTE_AUDIT_STAGE_CHANGED");
 if(mirrorBefore){const now=env.locateMirror(path);if(!same(now,mirrorBefore)||!env.ownerOnly(mirrorBefore.meta.id))return invalid("BYTE_AUDIT_MIRROR_CHANGED");}
 else if(job.kind==="MIRROR"&&env.locateMirror(path).status!==mirrorStatus&&!["MIRROR_IDENTITY_OR_SIZE_REVIEW","NATIVE_MIRROR_PERMISSION_REVIEW","NATIVE_MIRROR_SIZE_REVIEW"].includes(mirrorStatus))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
 if(env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 const native=job.rep?.method==="EXPORT",cmp=(a,b,match,diff)=>a&&b?(equal(a,b)?match:diff):null;
 base.routeComparison=cmp(raw,gitBytes,"ROUTE_BYTES_EQUAL",native?"NATIVE_EXPORT_BYTES_DIFFER":"ROUTE_BYTES_DIFFER");
 base.stageComparison=cmp(raw,stageBytes,"STAGE_SOURCE_BYTES_EQUAL",native?"NATIVE_STAGE_EXPORT_BYTES_DIFFER":"STAGE_SOURCE_BYTES_DIFFER");
 base.mirrorComparison=cmp(gitBytes,mirrorBytes,"MIRROR_BYTES_EQUAL","MIRROR_BYTES_DIFFER");
 // Keep export measurements separate from the raw mirror measurement.
 if(nativeMirrorBytes&&gitBytes){
  base.nativeMirror={objectId:mirrorBefore.meta.id,version:mirrorBefore.meta.version,parentId:mirrorBefore.parentId,mime:"application/vnd.google-apps.document",exportMime:"text/plain",...measure(nativeMirrorBytes)};
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path,blob:base.git.blob,git:gitBytes,other:nativeMirrorBytes});
 }else if(job.kind==="MIRROR"&&base.mirrorComparison==="MIRROR_BYTES_DIFFER"&&["text/plain","text/markdown"].includes(job.mime)){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:base.git.blob,git:gitBytes,other:mirrorBytes});
 }else if(job.kind==="ROUTE"&&job.rep.key==="NATIVE_TEXT"&&job.rep.method==="EXPORT"&&raw&&gitBytes){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_ROUTE_TEXT",path,blob:base.git.blob,git:gitBytes,other:raw});
 }
 base.freshByteReadback=!!(base.routeComparison||base.stageComparison||base.mirrorComparison);
 return out(base.routeComparison||base.mirrorComparison||(job.kind==="ROUTE"?gitStatus:mirrorStatus)||"BYTE_AUDIT_REVIEW",{gitStatus,stageStatus:job.kind==="ROUTE"?stageStatus:null,mirrorStatus,observed:true});
}

function v6ByteAuditSeal(S,io,b){
 if(!b||![b.writerId,b.rootId,b.journalFolderId].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x))||b.rootId===b.journalFolderId)throw Error("V6_BYTE_AUDIT_BINDING");
 const h=io.digest(S.canonical(["V6_BYTE_AUDIT_V1",b.writerId,b.rootId,b.journalFolderId]));if(!/^[a-f0-9]{64}$/.test(h||""))throw Error("V6_BYTE_AUDIT_SEAL");return h;
}
function v6ByteAuditHead(S,io,b){
 const scope="v6_byte_audit",h=io.head(scope),s=io.head(scope+"_binding"),binding=v6ByteAuditSeal(S,io,b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!h&&!s)return null;
 if(!h||!s||S.canonical(s)!==S.canonical({digest:binding})||h.schema!==1||h.binding!==binding||!Number.isSafeInteger(h.sequence)||h.sequence<0)throw Error("V6_BYTE_AUDIT_POINTER");
 if(h.sequence===0){if(S.canonical(h)!==S.canonical({schema:1,binding,sequence:0,cursor:null,ref:null}))throw Error("V6_BYTE_AUDIT_EMPTY");return h;}
 if(h.indexRef!==undefined&&!ref(h.indexRef))throw Error("V6_BYTE_AUDIT_INDEX_POINTER");
 if(!ref(h.ref)||!h.cursor||!hex(h.cursor.pin)||!Number.isSafeInteger(h.cursor.dispatches)||h.cursor.dispatches<1||![h.cursor.all,h.cursor.review].every(x=>x===null||hex(x)))throw Error("V6_BYTE_AUDIT_CURSOR_POINTER");
 return h;
}
function v6ValidateByteAuditResult(r,job=null,head=null){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(x),keys=(x,allowed)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k)),measure=(x,extras=[])=>keys(x,["sha256","bytes",...extras])&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=8*1024*1024;
 if(!keys(r,["authority","overall","kind","path","gitCommit","sourceId","sourceVersion","representation","mime","source","git","stage","mirror","routeComparison","stageComparison","mirrorComparison","freshByteReadback","publicationAuthority","nativeBundleComplete","status","gitStatus","stageStatus","mirrorStatus","observed","nativeMirror","formatEvidence"])||r.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.overall!=="PARTIAL"||r.publicationAuthority!=="NOT_ASSESSED"||r.nativeBundleComplete!==false||!["ROUTE","MIRROR"].includes(r.kind)||typeof r.path!=="string"||!r.path.startsWith("小說/")||r.path.length>1800||!blob(r.gitCommit)||!token(r.status)||typeof r.mime!=="string"||typeof r.freshByteReadback!=="boolean"||typeof r.observed!=="boolean")throw Error("V6_BYTE_AUDIT_RESULT");
 if(r.kind==="ROUTE"?(!id(r.sourceId)||!ver(r.sourceVersion)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(r.representation)||r.mirror!==null||r.mirrorComparison!==null):(r.sourceId!==null||r.sourceVersion!==null||r.representation!=="DIRECT"||r.source!==null||r.stage!==null||r.routeComparison!==null||r.stageComparison!==null))throw Error("V6_BYTE_AUDIT_RESULT_KIND");
 if(r.source!==null&&!measure(r.source)||r.git!==null&&(!measure(r.git,["blob","mode"])||!blob(r.git.blob)||!["100644","100755"].includes(r.git.mode))||r.stage!==null&&(!measure(r.stage,["objectId","version","receiptSha256","receiptMatches"])||!id(r.stage.objectId)||!ver(r.stage.version)||!hex(r.stage.receiptSha256)||typeof r.stage.receiptMatches!=="boolean")||r.mirror!==null&&(!measure(r.mirror,["objectId","version","parentId"])||!id(r.mirror.objectId)||!ver(r.mirror.version)||!id(r.mirror.parentId)))throw Error("V6_BYTE_AUDIT_RESULT_MEASUREMENT");
 function pair(c,a,b,equal,diffs){if(c===null)return true;return !!(a&&b&&[equal,...diffs].includes(c)&&(c!==equal||a.sha256===b.sha256&&a.bytes===b.bytes));}
 if(!pair(r.routeComparison,r.source,r.git,"ROUTE_BYTES_EQUAL",["ROUTE_BYTES_DIFFER","NATIVE_EXPORT_BYTES_DIFFER"])||!pair(r.stageComparison,r.source,r.stage,"STAGE_SOURCE_BYTES_EQUAL",["STAGE_SOURCE_BYTES_DIFFER","NATIVE_STAGE_EXPORT_BYTES_DIFFER"])||!pair(r.mirrorComparison,r.git,r.mirror,"MIRROR_BYTES_EQUAL",["MIRROR_BYTES_DIFFER"])||r.freshByteReadback!==!!(r.routeComparison||r.stageComparison||r.mirrorComparison)||r.freshByteReadback&&!r.observed)throw Error("V6_BYTE_AUDIT_RESULT_COMPARISON");
 if(r.nativeMirror!==undefined){
  const n=r.nativeMirror;
  if(r.kind!=="MIRROR"||r.mirror!==null||r.mirrorComparison!==null||!r.git||!r.observed||r.mirrorStatus!=="NATIVE_MIRROR_EXPORT_READ"||!["text/plain","text/markdown"].includes(r.mime)||!measure(n,["objectId","version","parentId","mime","exportMime"])||!id(n.objectId)||!ver(n.version)||!id(n.parentId)||n.mime!=="application/vnd.google-apps.document"||n.exportMime!=="text/plain"||!r.formatEvidence)throw Error("V6_BYTE_AUDIT_NATIVE_MIRROR");
 }
 if(r.formatEvidence!==undefined){
  const k=r.nativeMirror?"NATIVE_MIRROR_TEXT":r.kind==="MIRROR"&&r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&["text/plain","text/markdown"].includes(r.mime)?"WRAPPED_RAW":r.kind==="ROUTE"&&r.representation==="NATIVE_TEXT"&&r.mime==="text/plain"?"NATIVE_ROUTE_TEXT":null;
  if(!k||!r.observed||!r.git)throw Error("V6_BYTE_AUDIT_FORMAT_EVIDENCE");
  v6ValidateRepresentationEvidence(r.formatEvidence,r.git,r.nativeMirror||r.mirror||r.source,k);
 }
 if(job&&(r.kind!==job.kind||r.path!==(job.rep?.path||job.path)||r.sourceId!==(job.source?.id||null)||r.sourceVersion!==(job.source?.version||null)||r.representation!==(job.rep?.key||"DIRECT")||r.mime!==(job.rep?.mime||job.mime)||head&&r.gitCommit!==head||r.git&&r.git.blob!==job.gitEntry?.sha||r.stage&&r.stage.objectId!==job.stage?.objectId))throw Error("V6_BYTE_AUDIT_RESULT_JOB");
 return true;
}
function buildV6ByteAuditJournal(S,io,b){
 const scope="v6_byte_audit",binding=v6ByteAuditSeal(S,io,b),same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),index=buildV6FreshIndex(S,io,binding);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!hex(ref.sha256))throw Error("V6_BYTE_AUDIT_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>24000||io.digest(raw)!==ref.sha256)throw Error("V6_BYTE_AUDIT_RECORD_DIGEST");
  const r=JSON.parse(raw);
  if(r.schema!==1||r.binding!==binding||!Number.isSafeInteger(r.sequence)||r.sequence<1||!hex(r.jobKey)||!hex(r.policyPin)||!Number.isSafeInteger(r.observedAt)||r.observedAt<0||r.result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.result.overall!=="PARTIAL"||r.result.publicationAuthority!=="NOT_ASSESSED"||r.result.nativeBundleComplete!==false||typeof r.result.freshByteReadback!=="boolean")throw Error("V6_BYTE_AUDIT_RECORD");
  if(r.jobWitness!==undefined&&!hex(r.jobWitness))throw Error("V6_BYTE_AUDIT_WITNESS");
  v6ValidateByteAuditResult(r.result);return r;
 }
 function head(){const h=v6ByteAuditHead(S,io,b);if(h?.ref){const r=load(h.ref);if(r.sequence!==h.sequence||r.policyPin!==h.cursor.pin||![h.cursor.all,h.cursor.review].includes(r.jobKey))throw Error("V6_BYTE_AUDIT_HEAD_RECORD");}return h;}
 function init(allow,guard){
  const h=head();if(h)return false;
  if(allow!==true||guard()!==true)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");
  const n={schema:1,binding,sequence:0,cursor:null,ref:null};io.setHead(scope+"_binding",{digest:binding});io.setHead(scope,n);
  if(!same(head(),n))throw Error("V6_BYTE_AUDIT_INIT_READBACK");return true;
 }
 function prepare(jobs,pin){const prepared=v6PrepareByteAuditSelection(jobs,pin);return (seen=new Set())=>{const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");const chosen=prepared.choose(h.cursor,seen);return chosen?{...chosen,previous:h}:null;};}
 function select(jobs,pin){return prepare(jobs,pin)();}
 function record(selected,result,observedAt,guard){
  const h=head();
  if(!selected||!same(h,selected.previous)||!h||!hex(selected.job.key)||!hex(selected.cursor.pin)||![selected.cursor.all,selected.cursor.review].includes(selected.job.key)||result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||result.overall!=="PARTIAL"||result.publicationAuthority!=="NOT_ASSESSED"||result.nativeBundleComplete!==false||!Number.isSafeInteger(observedAt)||observedAt<0)throw Error("V6_BYTE_AUDIT_COMMIT_INPUT");
  v6ValidateByteAuditResult(result,selected.job,selected.job.gitHead||null);
  if(!hex(selected.job.witness))throw Error("V6_BYTE_AUDIT_JOB_WITNESS");
  if(!Number.isSafeInteger(h.sequence+1))throw Error("V6_BYTE_AUDIT_SEQUENCE");
  if(guard()!==true)return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const r={schema:1,binding,sequence:h.sequence+1,jobKey:selected.job.key,jobWitness:selected.job.witness,policyPin:selected.cursor.pin,observedAt,result,previous:h.ref};
  const raw=S.canonical(r);if(raw.length>24000)throw Error("V6_BYTE_AUDIT_RECORD_LIMIT");
  const ref={id:io.put(scope,raw),sha256:io.digest(raw)};
  if(!same(load(ref),r))throw Error("V6_BYTE_AUDIT_RECORD_READBACK");
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const indexRef=index.update(h.indexRef||null,h.sequence,r,ref);
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const n={schema:1,binding,sequence:r.sequence,cursor:selected.cursor,ref,indexRef};io.setHead(scope,n);if(!same(head(),n))throw Error("V6_BYTE_AUDIT_COMMIT_READBACK");
  return {status:"BYTE_AUDIT_RECORDED",overall:"PARTIAL",byteAudit:{sequence:n.sequence,kind:result.kind,resultStatus:result.status,freshByteReadback:result.freshByteReadback,routeComparison:result.routeComparison,stageComparison:result.stageComparison,mirrorComparison:result.mirrorComparison,stageStatus:result.stageStatus||null,gitStatus:result.gitStatus||null,mirrorStatus:result.mirrorStatus||null,formatStatus:result.formatEvidence?.status||null,nativeExportMeasured:!!result.nativeMirror}};
 }
 function latest(){const h=head();return h?.ref?{ref:h.ref,record:load(h.ref)}:null;}
 function previous(ref){const r=load(ref);if(!r.previous){if(r.sequence!==1)throw Error("V6_BYTE_AUDIT_CHAIN");return null;}const p=load(r.previous);if(p.sequence!==r.sequence-1)throw Error("V6_BYTE_AUDIT_CHAIN");return {ref:r.previous,record:p};}
 function latestFor(key){const h=head(),entry=h&&index.lookup(h.indexRef||null,h.sequence,key);if(!entry)return null;const r=load(entry.record);if(r.jobKey!==key||r.jobWitness!==entry.witness||r.policyPin!==entry.policyPin||r.sequence!==entry.sequence||r.observedAt!==entry.observedAt||r.result.kind!==entry.kind||r.result.freshByteReadback!==entry.freshByteReadback||v6FreshIndexedClass(r.result)!==entry.classification)throw Error("V6_FRESH_INDEX_EVENT_MISMATCH");return {entry,record:r,authority:"PRIVATE_HISTORICAL_EVIDENCE_ONLY",freshReadbackNow:false};}
 function coverage(jobs,pin,denominators,guard,limit,context,witnessFor){const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");return buildV6FreshCoverage(S,io,binding,index).step(h,jobs,pin,denominators,guard,limit,context,witnessFor);}
 function coverageLatest(){const h=head(),r=buildV6FreshCoverage(S,io,binding,index).load()?.record;if(!r)return null;return {authority:"PRIVATE_HISTORICAL_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,currentCatalogRechecked:false,indexAdvanced:h?.sequence!==r.indexSequence,record:r};}
 return {init,select,prepare,record,latest,previous,latestFor,coverage,coverageLatest,head};
}

function novelV6ByteAuditLane_(cfg,budget,coverageOnly=false){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 if(cfg.byteAuditApproved!==true||cfg.auditApproved!==true)return out("BYTE_AUDIT_APPROVAL_REQUIRED");
 if(coverageOnly&&cfg.freshCoverageApproved!==true)return out("FRESH_COVERAGE_APPROVAL_REQUIRED");
 const batchLimit=coverageOnly?1:v6ByteAuditBatchLimit(cfg);
 if(!b.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_BYTE_AUDIT_BINDINGS");
 const limit=Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_BYTE_AUDIT_BUDGET");
 const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=buildV6ByteAuditJournal(S,store,b.placement),name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 let held=false;
 return store.lock(()=>{held=true;try{
  const configCurrent=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
  if(!configCurrent())return out("BYTE_AUDIT_INPUT_CHANGED");
  if(journal.init(cfg.byteAuditInitialize===true,configCurrent))return out("BYTE_AUDIT_STORE_INITIALIZED");
  const table=novelV6FixedControl_(name,budget,()=>held),route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),excluded=v6RuntimeExcludedIds(b,inv,props);
  if(git.head()!==head)return out("BYTE_AUDIT_INPUT_CHANGED");
  const pin=store.digest(S.canonical(["V6_FRESH_POLICY_V1",cfg,inv,table.digest,route.seal,maxBytes,[...excluded].sort()])),catalogPin=v6FreshCatalogPin(S,store,snap.catalogIdentity,pin,head),reusePin=cfg.freshCatalogEnabled===true&&cfg.freshCatalogShardIdentityEnabled===true?v6FreshCatalogReusePin(S,store,snap.catalogIdentity,pin,head,snap.inventoryShards):catalogPin;
  const guard=()=>{
   budget.check();if(!configCurrent())return false;
   const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return git.head()===head;
  };
  let deltaMetrics=null;
  const buildCatalog=()=>{
   let tree,core=createRuleCore(),format=createV6FormatPolicy(),memo=null,routeStore=null,routePrior=null,routePin=null,treeStore=null,treePrior=null,treePin=null,delta=null,shardDiff=null,affected=null;
   if(cfg.freshDeltaCatalogEnabled===true){
    const ttl=cfg.freshDeltaCatalogMaxAgeMs===undefined?21600000:cfg.freshDeltaCatalogMaxAgeMs,now=Date.now(),binding=v6ByteAuditSeal(S,store,b.placement);
    const maxChanged=cfg.freshDeltaGitMaxChangedTrees===undefined?24:cfg.freshDeltaGitMaxChangedTrees;
    treePin=store.digest(S.canonical(["V6_DELTA_GIT_V1",pin]));
    treeStore=buildV6DeltaGitTreeStore(S,store,binding);treePrior=treeStore.load(treePin,now,ttl);
    delta=v6ResolveDeltaGitTree(nsGh_,head,treePrior.tree,maxChanged);tree=delta.tree;
    routePin=v6DeltaRoutePolicyPin(S,store,snap,pin);
    routeStore=buildV6DeltaRouteStore(S,store,binding);routePrior=routeStore.load(routePin,now,ttl);
    if(cfg.freshDeltaShardEnabled===true&&routePrior.inventory){
     const maxBuckets=cfg.freshDeltaMaxChangedBuckets===undefined?4:cfg.freshDeltaMaxChangedBuckets,maxIds=cfg.freshDeltaMaxAffectedIds===undefined?2048:cfg.freshDeltaMaxAffectedIds;
     if(!Number.isSafeInteger(maxBuckets)||maxBuckets<1||maxBuckets>16||!Number.isSafeInteger(maxIds)||maxIds<1||maxIds>200000)throw Error("V6_DELTA_SHARD_LIMIT");
     shardDiff=snap.diffInventory(routePrior.inventory,maxBuckets,maxIds);
     affected=v6DeltaAffectedIds(snap.ledger.rows,shardDiff,maxIds);
    }
    memo=createV6DeltaRouteMemo(S,store,core,format,route.table,routePrior.rows,affected,cfg.freshDeltaShardEnabled===true&&cfg.freshDeltaCandidateReuseEnabled===true);core=memo.core;format=memo.format;
   }else tree=novelV6ReadingTreeAt_(head);
   const context={memo};
   const planner=createV6LibraryAudit(core,format),input={snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded};
   const plan=cfg.freshCandidateProjectionEnabled===true?planner.candidatePlan(input,context):planner.plan(input,context);
   const jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded,context).map(j=>({...j,key:store.digest(j.key),gitHead:head}));
   const catalog=v6FreshCatalogFromPlan(plan,jobs);
   if(memo){
    const a=routeStore.publish(routePrior,routePin,memo.rows(),guard,cfg.freshDeltaShardEnabled===true?snap.catalogIdentity.inventory:null);if(a.status==="INPUT_CHANGED")return null;
    const t=treeStore.publish(treePrior,treePin,tree,guard);if(t.status==="INPUT_CHANGED")return null;
    deltaMetrics={...memo.stats,routeCache:a.status,routeBuckets:a.writtenBuckets,candidateOmittedBuckets:a.candidateOmittedBuckets||0,candidateOmittedRows:a.candidateOmittedRows||0,gitCache:t.status,gitBuckets:t.writtenBuckets,gitStatus:delta.status,changedPaths:delta.changedPaths,changedTreeReads:delta.changedTreeReads,reusedSubtrees:delta.reusedSubtrees,shardStatus:shardDiff?(affected?"DELTA":"FULL_FALLBACK"):"NOT_USED",changedBuckets:shardDiff?.changedBuckets||0,affectedIds:affected?.size||0};
   }
   deltaMetrics={...(deltaMetrics||{}),reportRows:plan.rows.length,metadataRows:plan.metadataRows??plan.rows.length,reportMode:plan.projection||"FULL"};
   return catalog;
  };
  const cache=cfg.freshCatalogEnabled===true?buildV6FreshCatalog(S,store,v6ByteAuditSeal(S,store,b.placement)):null;
  let catalog,catalogStatus="DISABLED";
  if(cache){
   const ttl=cfg.freshCatalogMaxAgeMs===undefined?21600000:cfg.freshCatalogMaxAgeMs,now=Date.now(),prior=cache.load(reusePin,head,now,ttl);
   if(prior.status==="HIT"){catalog=prior.catalog;catalogStatus="HIT";}
   else{
    catalog=buildCatalog();if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
    const published=cache.publish(prior.previous,reusePin,head,now,catalog,guard);
    if(published.status==="CATALOG_INPUT_CHANGED")return out("BYTE_AUDIT_INPUT_CHANGED");
    catalogStatus=published.status;
   }
  }else catalog=buildCatalog();
  if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
  const jobs=catalog.rows.map(x=>x.job),byPath=new Map(catalog.rows.filter(x=>x.job.kind==="MIRROR").map(x=>[x.job.path,x.report])),witnessFor=j=>v6FreshJobWitness(S,store,j,snap,byPath.get(j.path),head,pin);
  if(coverageOnly){
   const context={gitCommit:head,inventoryEpoch:snap.ledger.epoch,metadataSnapshotDigest:catalogPin};
   const buckets=cfg.freshCoverageBucketsPerStep===undefined?16:cfg.freshCoverageBucketsPerStep;
   if(!Number.isSafeInteger(buckets)||buckets<1||buckets>16)throw Error("V6_FRESH_COVERAGE_BATCH");
   return {...journal.coverage(jobs,pin,catalog.denominators,guard,buckets,context,witnessFor),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
  }
  if(!jobs.length)return {...out("NO_APPROVED_BYTE_AUDIT_JOBS"),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
  // Mutation methods exist on reused adapters but the verifier receives only
  // explicitly selected read methods and a journal that rejects writes.
  const readOnly={lock:()=>{throw Error("V6_BYTE_AUDIT_NESTED_LOCK");},get:()=>{throw Error("V6_BYTE_AUDIT_NO_JOURNAL");},put:()=>{throw Error("V6_BYTE_AUDIT_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},readOnly,budget),mirrorIO=novelV6DrivePlacementIO_(b.placement,{read:()=>null},readOnly,budget,git);
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  const locateMirror=path=>{
   // Check all traversed mirror folders, not just the leaf; no write-capability requirement.
   for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};
   const io={rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{
    const q=mirrorIO.children(parent,name);
    if(q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id)))return {complete:false,items:[]};
    return q;
   }};
   return createV6Placement().locate(io,b.placement,path);
  };
  const env={canonical:S.canonical,maxBytes,writerId:cfg.writerId,privateFolderId:b.transfer.folderId,digestBytes:privateIO.digestBytes,head:git.head,authorized:guard,sourceMeta:id=>privateIO.meta(id,true),ownerOnly,readSource:(m,rep)=>privateIO.readSource(m,rep,{...b.transfer,maxBytes}),privateBindingValid:()=>privateIO.checkBinding(b.transfer),readStage:id=>privateIO.readPrivate(id,{...b.transfer,maxBytes}),locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,locateMirror,readMirror:mirrorIO.readDestination,...(cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
  const measure=job=>{
  let result;
  try{result=verifyV6FreshBytes(env,job,head);}
  catch(e){if(e?.v5Deferred)throw e;if(!guard())return null;result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path:job.rep?.path||job.path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,status:"BYTE_AUDIT_READ_REVIEW",observed:false};}
  if(/CHANGED$/.test(result.status)||!v6FreshMeasuredIdentityMatches(job,snap,byPath.get(job.path),result))return null;
  return result;
  };
  return {...v6RunByteAuditBatch(journal,jobs,pin,batchLimit,{reserve:()=>budget.reserve({fetch:30,drive:30,blob:9},12000),measure,witnessFor,now:()=>Date.now(),guard}),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
 }finally{held=false;}});
}
function novelV6FreshEvidenceLatest(jobKey){return novelV6ByteAuditRead_(j=>j.latestFor(jobKey));}
function novelV6FreshCoverageLatest(){return novelV6ByteAuditRead_((j,cfg)=>{if(cfg.freshCoverageApproved!==true)throw Error("V6_FRESH_COVERAGE_AUTHORITY");return j.coverageLatest();});}
function novelV6FreshCoverageStep(){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.bootstrapApproved===true||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||cfg.freshCoverageApproved!==true||novelV5ActiveBudget_)throw Error("V6_FRESH_COVERAGE_AUTHORITY");
 const retry="NOVEL_V6_FRESH_COVERAGE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 novelV5ActiveBudget_=budget;try{return novelV6ByteAuditLane_(cfg,budget,true);}finally{novelV5ActiveBudget_=null;}
}
function novelV6ByteAuditLatest(){return novelV6ByteAuditRead_(j=>j.latest());}
function novelV6ByteAuditPrevious(ref){return novelV6ByteAuditRead_(j=>j.previous(ref));}
function novelV6ByteAuditRead_(read){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_BYTE_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_BYTE_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;try{const io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId);return io.lock(()=>read(buildV6ByteAuditJournal(NovelV5Store,io,b),cfg));}
 finally{novelV5ActiveBudget_=null;}
}

function testV6FreshByteAudit(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),sha="c".repeat(64),path="小說/Test/章節/原稿.txt",raw=[0,255,13,10],dg=bytes=>{let h=2166136261;for(const x of bytes)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const meta=(id,name,parent,version="1",mime="text/plain",tags={})=>({id,name,parents:[parent],version,mime,size:"4",ownedByMe:true,shared:false,trashed:false,canDownload:true,appProperties:tags,driveId:undefined});
 const src=meta("doc","原稿.txt","src","7"),stage=meta("stage","raw.txt","private","1","text/plain",{novelV6Intent:sha,novelV6Writer:"writer"}),dest=meta("mirror","原稿.txt","folder"),rep={key:"RAW",path,mime:"text/plain",method:"DOWNLOAD"},entry={path,type:"blob",mode:"100644",sha:blob,size:4},receipt={objectId:"stage",destinationVersion:"1",name:"raw.txt",mime:"text/plain",key:sha,bytes:4,sha256:dg(raw)};
 function fixture(){
  const f={head,approved:true,src:{...src},stage:{...stage},dest:{...dest},raw:raw.slice(),stageBytes:raw.slice(),gitBytes:raw.slice(),mirrorBytes:raw.slice(),sourceReads:0,stageReads:0,gitReads:0,mirrorReads:0,permission:true,stagePermission:true,locStatus:"EXISTS",binding:true,gitPresent:true};
  f.route={kind:"ROUTE",source:{id:"doc",version:"7",name:src.name,mime:src.mime,parents:["src"],size:"4"},rep,stage:receipt,gitEntry:entry};
  f.mirror={kind:"MIRROR",path,mime:"text/plain",gitEntry:entry};
  f.env={canonical:S.canonical,maxBytes:1024,writerId:"writer",privateFolderId:"private",digestBytes:dg,head:()=>f.head,authorized:()=>f.approved,sourceMeta:k=>k==="doc"?f.src:f.stage,ownerOnly:k=>f.permission&&(k!=="stage"||f.stagePermission),readSource:()=>{f.sourceReads++;return f.raw;},privateBindingValid:()=>f.binding,readStage:()=>{f.stageReads++;return {meta:f.stage,bytes:f.stageBytes};},locateGit:(c,p)=>f.gitPresent?{commit:c,path:p,blob,mode:"100644",bytes:4}:null,readGit:()=>{f.gitReads++;return f.gitBytes;},gitBlob:()=>blob,locateMirror:()=>f.locStatus==="EXISTS"?{status:"EXISTS",parentId:"folder",meta:f.dest}:{status:f.locStatus},readMirror:()=>{f.mirrorReads++;return {meta:f.dest,bytes:f.mirrorBytes};}};
  f.run=(j=f.route)=>verifyV6FreshBytes(f.env,j,head);return f;
 }
 let f=fixture(),r=f.run();
 ok("fresh route bytes and private stage bytes equal independently",r.routeComparison==="ROUTE_BYTES_EQUAL"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage.receiptMatches&&r.freshByteReadback&&r.nativeBundleComplete===false&&r.overall==="PARTIAL"&&f.sourceReads===1&&f.gitReads===1&&f.stageReads===1);
 f=fixture();f.gitBytes=[0,254,13,10];r=f.run();ok("equal length different raw bytes detected",r.routeComparison==="ROUTE_BYTES_DIFFER"&&r.source.sha256!==r.git.sha256&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL");
 f=fixture();f.stageBytes=[0,253,13,10];r=f.run();ok("tampered stage differs despite matching metadata",r.stageStatus==="STAGE_RECEIPT_BYTES_DIFFER"&&r.stageComparison==="STAGE_SOURCE_BYTES_DIFFER"&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stage.version="2";r=f.run();ok("modified stage version never downloaded as original receipt",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stagePermission=false;r=f.run();ok("stage permission checked before any stage download",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0);
 f=fixture();f.permission=false;r=f.run();ok("source permission checked before download",r.status==="BYTE_AUDIT_SOURCE_PERMISSION_REVIEW"&&f.sourceReads===0&&!r.freshByteReadback);
 f=fixture();f.src.version="8";ok("source version mismatch no download",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.sourceReads===0);
 f=fixture();f.approved=false;ok("revocation blocks all reads",f.run().status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&f.sourceReads===0&&f.gitReads===0);
 f=fixture();f.env.readSource=()=>{f.src={...f.src,version:"8"};return raw;};ok("source changes during read discard all measurements",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.gitReads===0);
 f=fixture();f.env.readGit=()=>{f.head="d".repeat(40);return raw;};r=f.run();ok("branch advances during read discard comparisons and hashes",r.status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&r.source===null&&r.git===null&&!r.freshByteReadback);
 f=fixture();f.env.gitBlob=()=>"d".repeat(40);ok("invalid Git blob content rejected",fails(()=>f.run()));
 f=fixture();f.gitPresent=false;r=f.run({...f.route,gitEntry:null});ok("missing destination has measured source not fabricated equality",r.gitStatus==="GIT_DESTINATION_NOT_OBSERVED"&&r.routeComparison===null&&r.git===null);
 f=fixture();f.env.maxBytes=3;r=f.run();ok("oversized raw source rejected before download",r.status==="BYTE_AUDIT_SIZE_REVIEW"&&f.sourceReads===0);
 f=fixture();f.src.mime="application/vnd.google-apps.document";f.gitBytes=[0,253,13,10];r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native re-export mismatch separate from raw corruption",r.routeComparison==="NATIVE_EXPORT_BYTES_DIFFER"&&r.nativeBundleComplete===false);
 f=fixture();r=f.run(f.mirror);ok("fresh Git and unique mirror exact bytes equal",r.mirrorComparison==="MIRROR_BYTES_EQUAL"&&f.mirrorReads===1&&r.mirror.objectId==="mirror");
 f=fixture();f.mirrorBytes=[0,253,13,10];ok("mirror difference independent from source route",f.run(f.mirror).mirrorComparison==="MIRROR_BYTES_DIFFER");
 f=fixture();f.locStatus="DESTINATION_COLLISION";r=f.run(f.mirror);ok("duplicate mirror path no ambiguous download",r.mirrorStatus==="DESTINATION_COLLISION"&&f.mirrorReads===0&&!r.freshByteReadback);
 f=fixture();f.env.readMirror=()=>{const before=f.dest;f.dest={...before,version:"2"};return {meta:before,bytes:raw};};r=f.run(f.mirror);ok("mirror version changes during read no proof",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&!r.freshByteReadback&&r.git===null);
 f=fixture();f.raw=[0,-1,13,10];ok("signed Apps Script bytes and unsigned Git bytes compare identically",f.run().routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>raw; r=f.run(f.mirror);ok("native mirror export kept separate from raw receipt",r.nativeMirror?.objectId==="mirror"&&r.mirror===null&&r.mirrorComparison===null&&!r.freshByteReadback&&r.formatEvidence.status==="NATIVE_UTF8_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.dest.mime="application/vnd.google-apps.document";r=f.run(f.mirror);ok("native mirror without explicit export scope remains review",r.nativeMirror===undefined&&f.mirrorReads===0);
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.permission=false;let nr=0;f.env.readNativeMirror=()=>{nr++;return raw;};r=f.run(f.mirror);ok("native mirror permission before export",nr===0&&r.mirrorStatus==="NATIVE_MIRROR_PERMISSION_REVIEW");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>{f.dest={...f.dest,version:"2"};return raw;};r=f.run(f.mirror);ok("native export race discards measurements",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&r.nativeMirror===undefined&&r.formatEvidence===undefined);
 f=fixture();f.mirrorBytes=[1,2,3,4];r=f.run(f.mirror);ok("raw mismatch has independent wrapper diagnostic",r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&r.formatEvidence.status==="WRAPPER_HEADER_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.src.mime="application/vnd.google-apps.document";r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native route text result remains export diagnostic",r.formatEvidence.kind==="NATIVE_ROUTE_TEXT"&&r.nativeBundleComplete===false&&v6ValidateByteAuditResult(r));
 ok("format evidence cannot fabricate raw equality or authority",fails(()=>v6ValidateByteAuditResult({...r,formatEvidence:{...r.formatEvidence,repairApproved:true}})));
  const v=fixture().run();ok("actual readback result satisfies persisted witness schema",v6ValidateByteAuditResult(v));
 ok("receipt validation rejects fabricated equality or raw payload",fails(()=>v6ValidateByteAuditResult({...v,source:{...v.source,raw}}))&&fails(()=>v6ValidateByteAuditResult({...v,source:null}))&&fails(()=>v6ValidateByteAuditResult({...v,git:{...v.git,sha256:"f".repeat(64)}})));
 return out;
}
function testV6ByteAuditJournal(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",journalFolderId:"pj"},pin="a".repeat(64),path="小說/Test/原稿.txt",gitHead="f".repeat(40),body={sha256:"c".repeat(64),bytes:4},job={kind:"ROUTE",source:{id:"doc",version:"1"},rep:{key:"RAW",path,mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead,witness:"9".repeat(64)},jobs=[{...job,key:"b".repeat(64),priority:0},{...job,key:"c".repeat(64),priority:0},{...job,key:"d".repeat(64),priority:1}],result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path,gitCommit:gitHead,sourceId:"doc",sourceVersion:"1",representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true};
 function fixture(){const f={h:new Map(),o:new Map(),seq:0};f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};f.open=()=>buildV6ByteAuditJournal(S,f.io,b);f.step=()=>{const j=f.open();return j.record(j.select(jobs,pin),result,1000,()=>true);};return f;}
 let f=fixture(),j=f.open();ok("explicit initialization required",fails(()=>j.init(false,()=>true)));
 ok("seal before first private record",j.init(true,()=>true)&&f.seq===0&&j.latest()===null);
 let selected=j.select(jobs,pin);ok("review priority first",selected.job.key===jobs[0].key);
 ok("journal refuses evidence for a different source or Git head",fails(()=>j.record(selected,{...result,sourceId:"other"},1000,()=>true))&&fails(()=>j.record(selected,{...result,gitCommit:"e".repeat(40)},1000,()=>true))&&f.seq===0);
 ok("observation committed with cursor",j.record(selected,result,1000,()=>true).byteAudit.sequence===1&&j.latest().record.result.freshByteReadback===true);
 ok("latest by job reads durable witness",f.open().latestFor(jobs[0].key).record.jobWitness===job.witness&&f.open().latestFor(jobs[1].key)===null);
 ok("cursor resumes after new invocation",f.open().select(jobs,pin).job.key===jobs[1].key);
 let first=j.latest();f.step();ok("historical chain readback",j.previous(j.latest().ref).ref.id===first.ref.id&&j.previous(first.ref)===null);
 ok("stale selection cannot advance",fails(()=>j.record(selected,result,1000,()=>true)));
 let cursor=null,seen=new Set();for(let i=0;i<12;i++){const x=v6ByteAuditSelect(jobs,cursor,pin);cursor=x.cursor;seen.add(x.job.key);}ok("regular fairness reaches matching candidates despite review backlog",seen.size===3);
 ok("changed policy resets scheduling cursor",v6ByteAuditSelect(jobs,cursor,"e".repeat(64)).cursor.dispatches===1);
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let calls=0;ok("lost authority after evidence write leaves cursor unchanged",j.record(selected,result,1000,()=>++calls===1).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&f.seq===1);
 f.step();const h=j.latest();f.o.set(h.ref.id,"changed");ok("tampered evidence blocks subsequent selection",fails(()=>j.select(jobs,pin)));
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let n=0;ok("index objects orphaned if authority changes before joint publication",j.record(selected,result,1000,()=>++n<3).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&j.latestFor(jobs[0].key)===null&&f.seq===3);
 f=fixture();j=f.open();j.init(true,()=>true);f.step();const oldHead=f.h.get("v6_byte_audit");delete oldHead.indexRef;ok("old schema head remains readable without asserting indexed history",j.latest().record.sequence===1&&j.latestFor(jobs[0].key)===null);
 f.step();ok("new index starts after legacy history without inventing previous proof",j.latest().record.sequence===2&&j.latestFor(jobs[0].key)===null&&j.latestFor(jobs[1].key).record.sequence===2);
 f=fixture();j=f.open();j.init(true,()=>true);f.h.delete("v6_byte_audit_binding");ok("partial seal rejected",fails(()=>j.select(jobs,pin)));
 return out;
}

function testV6ByteAuditBatch(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},same=(a,b)=>S.canonical(a)===S.canonical(b),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},pin="a".repeat(64),head="f".repeat(40),b={writerId:"writer",rootId:"root",journalFolderId:"pj"},body={sha256:"c".repeat(64),bytes:4};
 const jobs=Array.from({length:6},(_,i)=>({kind:"ROUTE",key:(i+1).toString(16).repeat(64),priority:i<2?0:1,source:{id:"doc"+i,version:"1"},rep:{key:"RAW",path:"小說/Test/原稿"+i+".txt",mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead:head}));
 const measure=job=>({authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path:job.rep.path,gitCommit:job.gitHead,sourceId:job.source.id,sourceVersion:job.source.version,representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true});
 function fixture(){
  const f={h:new Map(),o:new Map(),seq:0,measures:[],reserves:0,guardCalls:0,prepared:0,now:1000};
  f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};
  f.open=()=>{const j=buildV6ByteAuditJournal(S,f.io,b);return {...j,prepare:(...args)=>{f.prepared++;return j.prepare(...args)}}};
  f.open().init(true,()=>true);
  f.env={reserve:()=>{f.reserves++},measure:j=>{f.measures.push(j.key);return measure(j)},now:()=>++f.now,witnessFor:j=>digest(j.key+j.source.version),guard:()=>{f.guardCalls++;return true}};
  f.run=(n=4,list=jobs,p=pin)=>v6RunByteAuditBatch(f.open(),list,p,n,f.env);return f;
 }
 function oldChoose(jobs,prior,pin){
  const by=new Map(jobs.map(j=>[j.key,j])),keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null},lane=state.dispatches%4===3||!review.length?"all":"review",pool=lane==="all"?keys:review,k=pool.find(k=>state[lane]===null||k>state[lane])||pool[0];
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }
 let cursor=null;for(let i=0;i<100;i++){const a=oldChoose(jobs,cursor,pin),b=v6ByteAuditSelect(jobs,cursor,pin);if(!same(a,b))throw Error("single selector regression");cursor=b.cursor;}
 ok("single-job selector equals old fairness over 100 dispatches",true);
 ok("single-job default and bounded explicit batch limit",v6ByteAuditBatchLimit({})===1&&v6ByteAuditBatchLimit({byteAuditBatchSize:8})===8&&[0,9,1.5,"4",null].every(n=>fails(()=>v6ByteAuditBatchLimit({byteAuditBatchSize:n}))));
 let f=fixture(),r=f.run(4);ok("four unique jobs selected from one prepared catalog",r.byteBatch.committed===4&&r.byteBatch.attempted===4&&r.byteBatch.measured===4&&new Set(f.measures).size===4&&f.prepared===1&&f.reserves===4);
 ok("batch preserves per-record sequence and durable cursor",r.byteBatch.firstSequence===1&&r.byteBatch.lastSequence===4&&f.open().head().sequence===4&&f.open().head().cursor.dispatches===4&&f.guardCalls===12);
 const index=f.open();ok("all four records independently indexed",f.measures.every(k=>index.latestFor(k)?.record.jobKey===k));
 let chain=[],entry=index.latest();while(entry){chain.push(entry.record.sequence);entry=index.previous(entry.ref)}
 ok("history chain preserved across entire batch",same(chain,[4,3,2,1]));
 f=fixture();r=f.run(8,jobs.slice(0,2));ok("small pool stops without repeated measurement",r.byteBatch.committed===2&&r.byteBatch.stop==="ALL_CANDIDATES_VISITED"&&new Set(f.measures).size===2);
 f=fixture();r=f.run(4,[]);ok("empty pool no reservation or measurement",r.status==="NO_APPROVED_BYTE_AUDIT_JOBS"&&r.byteBatch.committed===0&&f.reserves===0&&f.measures.length===0);
 f=fixture();const initial=f.env.measure;f.env.measure=j=>f.measures.length===2?null:initial(j);r=f.run();ok("input change on third work preserves first two only",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===2&&r.byteBatch.attempted===3&&f.open().head().sequence===2);
 const pending=f.open().select(jobs,pin).job.key;f.env.measure=initial;r=f.run(1);ok("restart resumes persistent cursor without losing interrupted job",r.byteBatch.firstSequence===3&&f.measures[2]===pending&&f.open().head().sequence===3);
 f=fixture();let n=0;f.env.reserve=()=>{if(++n===3){const e=Error("budget");e.v5Deferred=true;throw e;}};r=f.run();ok("reserve exhaustion stops before third measurement",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.byteBatch.attempted===2&&r.byteBatch.committed===2&&f.measures.length===2);
 f=fixture();f.env.measure=j=>{if(f.measures.length===1){const e=Error("rate");e.v5Deferred=true;e.retryAt=9000;throw e;}f.measures.push(j.key);return measure(j);};r=f.run();ok("provider cooldown after first record preserved",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.retryAt===9000&&r.byteBatch.committed===1&&r.byteBatch.attempted===2);
 f=fixture();f.env.reserve=()=>{const e=Error("budget");e.v5Deferred=true;throw e;};ok("first job budget deferral retains old scheduler exception semantics",fails(()=>f.run())&&f.open().head().sequence===0);
 f=fixture();f.env.guard=()=>++f.guardCalls<6;r=f.run();ok("revocation after second index object write cannot publish second head",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===1&&f.open().head().sequence===1&&f.seq===6);
 f=fixture();const put=f.io.put;f.io.put=(scope,raw)=>{if(f.seq===3)throw Error("uncertain storage");return put(scope,raw);};r=f.run();ok("unexpected publication error halts rather than retries",r.status==="BYTE_AUDIT_BATCH_REVIEW_REQUIRED"&&r.byteBatch.committed===1&&r.byteBatch.attempted===2&&f.open().head().sequence===1);
 f=fixture();f.env.measure=j=>({...measure(j),source:null,git:null,routeComparison:null,freshByteReadback:false,observed:false,status:"BYTE_AUDIT_READ_REVIEW"});r=f.run(2);ok("review outcomes indexed separately from measured ones",r.byteBatch.committed===2&&r.byteBatch.reviewed===2&&r.byteBatch.measured===0);
 f=fixture();r=f.run(1);const previous=f.open().head();r=f.run(1,jobs,"e".repeat(64));ok("changed policy restarts scheduling but preserves historical sequence",f.open().head().cursor.dispatches===1&&f.open().head().sequence===previous.sequence+1&&r.byteBatch.firstSequence===2);
 f=fixture();ok("duplicate catalog rejected before any measurement",fails(()=>f.run(4,[jobs[0],jobs[0]]))&&f.measures.length===0);
 f=fixture();r=f.run(4);ok("summary contains no source path ID or witness",!JSON.stringify(r).includes("小說/")&&!JSON.stringify(r).includes("doc0")&&!JSON.stringify(r).includes("witness"));
 return out;
}

function testV6ByteAuditCandidates(S,core,format){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),folder="小說/Test/01_章節/GEMINI_120章起",path=folder+"/121_章_Gemini版.txt",route={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:folder,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:1,rules:[route]},b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}]},bindings={placement:b,transfer:{writerId:"writer",rootId:"root",folderId:"raw"},git:{maxBytes:1024}},owner={ownedByMe:true,shared:false,trashed:false,size:"4",tags:{}},f=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",version:"1",epoch:"e",originMeta:owner}),source={id:"doc",name:"121_章.txt",parents:["src"],mime:"text/plain",version:"7",epoch:"e",originMeta:owner},explicit={lane:"DRIVE",sourceId:"doc",sourceName:source.name,sourceParentId:"src",representation:"RAW",privateApproved:true,publicPlacementRequested:false},m={lane:"MIRROR",path,mime:"text/plain",privateMirrorApproved:true},autoDrive=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],autoMirror=[{prefix:folder,privateMirrorApproved:true,versionArchiveApproved:false,extensions:["txt"]}];
 function fixture(){
  const rows={src:f("src","Gemini","root"),mirror:f("mirror","小說","root"),doc:{...source}},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},snapshot={ledger,binding:b,observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},tree={truncated:false,tree:[{path,type:"blob",mode:"100644",sha:blob,size:4}]},table={schema:1,revision:1,ownerApproved:true,jobs:[]};
  return {snapshot,tree,table,excluded:["raw","mirror","pj"]};
 }
 function run(x){const plan=createV6LibraryAudit(core,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded);}
 let x=fixture();ok("routing and audit report do not grant content read",run(x).length===0);
 x.table.jobs=[explicit,m];let p=run(x);ok("approved exact source and mirror independently scheduled",p.length===2&&p.some(j=>j.kind==="ROUTE"&&j.rep.path===path&&j.source.version==="7")&&p.some(j=>j.kind==="MIRROR"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;ok("approved automatic scopes discover eligible source and mirror",run(x).length===2);
 x.table.jobs=[{...explicit,privateApproved:false},{...m,privateMirrorApproved:false}];ok("explicit denial overrides automatic grants",run(x).length===0);
 x.table.jobs=[{...explicit,privateOnly:true}];ok("private-only grant never becomes public route comparison",run(x).every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.jobs=[{...explicit,sourceName:"舊名.txt"}];ok("stale source name prevents read",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};ok("shared ancestor excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.excluded.push("src");ok("control ancestry excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};ok("ambiguous chapter claim excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit,explicit];ok("duplicate approvals fail closed",fails(()=>run(x)));
 x=fixture();x.table.jobs=[explicit];x.tree.tree=[];ok("approved source with missing Git still eligible for measurement",run(x)[0].gitEntry===null);
 x=fixture();x.table.jobs=[{...m,path:"小說/Test/衍生閱讀/原件.txt.md"}];x.tree.tree=[{path:x.table.jobs[0].path,type:"blob",mode:"100644",sha:blob,size:4}];ok("derived reading path not used as source mirror target",run(x).length===0);
 // Run the production plan and candidate generation through the delta wrappers,
 // and independently compare every report row and job against the base functions.
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},full=(x,cc=core,ff=format)=>{const plan=createV6LibraryAudit(cc,ff).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return {plan,jobs:v6ByteAuditCandidates(cc,ff,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded)};};
 const compare=(x,prior)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior),delta=full(x,memo.core,memo.format),base=full(x);if(S.canonical(delta)!==S.canonical(base))throw Error("delta catalog diverged from full");return {memo,...delta};};
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 let cold=compare(x,{});ok("delta full-plan and candidate cold equivalence",cold.jobs.length===2&&cold.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc.version="8";let warm=compare(x,cold.memo.rows());ok("changed Drive source version survives exact catalog comparison",warm.jobs.some(j=>j.kind==="ROUTE"&&j.source.version==="8")&&warm.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="c".repeat(40);let gitDelta=compare(x,warm.memo.rows());ok("Git blob change recomputes current candidate while reusing Drive resolution",gitDelta.jobs.every(j=>j.gitEntry.sha==="c".repeat(40))&&gitDelta.memo.stats.routeComputed===0);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};let collision=compare(x,gitDelta.memo.rows());ok("new conflicting chapter invalidates unchanged candidate globally",collision.jobs.every(j=>j.kind!=="ROUTE")&&collision.memo.stats.routeReused>=1);
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.doc.originMeta={...owner,shared:true};let permission=compare(x,collision.memo.rows());ok("permission change excludes source in complete candidate generation",permission.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;const many=x.snapshot.ledger.rows;delete many.doc;
 for(let i=0;i<1000;i++){const id="doc"+i;many[id]={...source,id,name:String(120+i)+"_章.txt"};}
 cold=compare(x,{});x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="8";warm=compare(x,cold.memo.rows());
 ok("1000-file catalog recomputes one route and one format, full result equal",cold.jobs.length===1000&&warm.jobs.length===1000&&warm.memo.stats.routeComputed===1&&warm.memo.stats.routeReused===999&&warm.memo.stats.formatComputed===1&&warm.memo.stats.formatReused===999);
 const shard=(x,prior,affected)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior,affected,true),context={memo},plan=createV6LibraryAudit(memo.core,memo.format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},context),jobs=v6ByteAuditCandidates(memo.core,memo.format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded,context);if(S.canonical({plan,jobs})!==S.canonical(full(x)))throw Error("shard candidate differs from independent full");return {memo,plan,jobs};};
 cold=shard(x,{},null);ok("cold shard candidate cache seeded from complete independent plan",cold.memo.stats.candidateComputed===1000);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="9";
 let affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["doc500"]},2048);
 warm=shard(x,cold.memo.rows(),affected);
 ok("single changed source reuses 999 route and candidate computations",warm.memo.stats.shardReused===999&&warm.memo.stats.routeComputed===1&&warm.memo.stats.candidateReused===999&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="d".repeat(40);
 let g=shard(x,warm.memo.rows(),new Set());ok("changed Git entry invalidates one otherwise unchanged positive candidate",g.memo.stats.candidateReused===999&&g.memo.stats.candidateComputed===1&&g.jobs.find(j=>j.source?.id==="doc1").gitEntry.sha==="d".repeat(40));
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.duplicate={...source,id:"duplicate",name:"121_重複.txt"};
 let c=shard(x,g.memo.rows(),new Set(["duplicate"]));
 ok("new chapter collision drops previous untouched candidate and never persists stale positive",c.jobs.length===999&&!c.jobs.some(j=>j.source?.id==="doc1")&&!c.memo.rows().doc1.candidates);
 delete x.snapshot.ledger.rows.duplicate;let resolved=shard(x,c.memo.rows(),new Set(["duplicate"]));
 ok("removed competing source recomputes restored candidate",resolved.jobs.length===1000&&resolved.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};
 affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["src"]},2048);
 let revoked=shard(x,resolved.memo.rows(),affected);ok("ancestor sharing invalidates all descendants without positive reuse",revoked.jobs.length===0&&revoked.memo.stats.candidateReused===0);
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 cold=shard(x,{},null);warm=shard(x,cold.memo.rows(),null);ok("uncertain shard fallback recomputes candidate, preserves full equivalence",warm.memo.stats.candidateReused===0&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.table.jobs=[{...explicit,privateApproved:false}];warm=shard(x,cold.memo.rows(),new Set());ok("current explicit denial cannot be bypassed by positive cache",warm.jobs.every(j=>j.kind!=="ROUTE"));
 let calls=0;const cc={...core,resolve:(...a)=>{calls++;return core.resolve(...a);}},ctx={};x=fixture();x.table.autoDrive=autoDrive;
 const pp=createV6LibraryAudit(cc,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},ctx);
 calls=0;const shared=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded,ctx),sharedCalls=calls;
 calls=0;const separate=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded);
 ok("same invocation claim graph reused instead of rebuilding and output equal",sharedCalls<calls&&S.canonical(shared)===S.canonical(separate));
 // Exercise the actual immutable inventory store and the actual route memo store
 // across simulated invocations; the full planner is still the independent oracle.
 const objects=new Map(),heads=new Map();let seq=0;
 const privateIO={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),get:k=>objects.get(k),put:(scope,v)=>{const id="p"+(++seq);objects.set(id,v);return id;},lock:f=>f()};
 const inventory=S.build(privateIO,"inventory_user"),binding="a".repeat(64),pin="e".repeat(64),cache=buildV6DeltaRouteStore(S,privateIO,binding);
 x=fixture();x.table.autoDrive=autoDrive;
 const saveInventory=(expected,next)=>inventory.transaction(expected,()=>({schema:1,scope:"inventory_user",revision:expected===null?0:expected+1,epoch:"e",phase:"LIVE",complete:true,rows:next,receipts:{}}));
 saveInventory(null,x.snapshot.ledger.rows);let inv=inventory.load();
 const useInventory=inv=>{x.snapshot.ledger={...inv.state,scope:"user"};x.snapshot.observed={...x.snapshot.observed,inventoryRevision:inv.state.revision};};
 useInventory(inv);cold=shard(x,{},null);let cacheBase=cache.load(pin,1000,60000);
 ok("cold persistent cache publishes with exact inventory base",cache.publish(cacheBase,pin,cold.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,2000,60000);
 ok("persisted cache readback retains exact inventory pointer and positive job",S.canonical(cacheBase.inventory)===S.canonical(inv.ptr)&&!!cacheBase.rows.doc.candidates.RAW.job);
 saveInventory(0,{...inv.state.rows,doc:{...inv.state.rows.doc,version:"10"}});inv=inventory.load();useInventory(inv);
 let dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("persistent shard change recomputes current version",dd.changedIds.length===1&&warm.memo.stats.candidateComputed===1&&warm.jobs[0].source.version==="10");
 ok("updated candidate cache commits new exact base",cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,3000,60000);dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("next invocation reads immutable cache and reuses unchanged candidate",dd.changedIds.length===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED");
 const newer=inventory.transaction(1,()=>({...inv.state,revision:2,changeCursor:"new-cursor"}));inv=inventory.load();useInventory(inv);
 dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("header-only manifest change safely retains prior immutable base without new cache writes",!!newer.pointer&&dd.changedBuckets===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED"&&S.canonical(cache.load(pin,4000,60000).inventory)===S.canonical(cacheBase.inventory));
 ok("changed policy cannot load prior positive candidate",cache.load("f".repeat(64),4000,60000).status==="POLICY_CHANGED");
 const projectionCompare=x=>{
  const base=full(x),context={},input={snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},projection=createV6LibraryAudit(core,format).candidatePlan(input,context);
  const jobs=v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,projection,x.table,bindings,x.excluded,context);
  const baseCatalog=v6FreshCatalogFromPlan(base.plan,base.jobs),nextCatalog=v6FreshCatalogFromPlan(projection,jobs);
  if(S.canonical(baseCatalog)!==S.canonical(nextCatalog)||S.canonical(jobs)!==S.canonical(base.jobs))throw Error("projection candidate/catalog divergence");
  return {base,projection,jobs,catalog:nextCatalog};
 };
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;let q=projectionCompare(x);
 ok("projection and independent full planner produce identical candidate catalog",q.jobs.length===2);
 x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};q=projectionCompare(x);ok("projected collision still invalidates prior candidate",q.jobs.every(j=>j.kind!=="ROUTE"));
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};q=projectionCompare(x);ok("projected ancestor revocation still blocks source",q.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;x.table.jobs=[{...explicit,privateApproved:false}];q=projectionCompare(x);ok("explicit deny preserved under projection",q.jobs.length===1&&q.jobs[0].kind==="MIRROR");
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;for(let i=0;i<1000;i++){const id="history"+i;x.snapshot.ledger.rows[id]={id,status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"};}
 q=projectionCompare(x);ok("1000 discarded history details preserve complete catalog metadata denominator",q.projection.rows.length===2&&q.catalog.denominators.metadataRows===q.base.plan.rows.length&&q.catalog.denominators.metadataRows>=1002);
 return out;
}


/* novel_sync_v6/runtime.gs */
/* V6 isolated runtime: one fair bounded lane per invocation; explicit installation only. */
// Only numeric progress and known stop reasons leave the private byte journal.
function v6SafeWorkBatch(m,safe){
 if(!m||!["limit","attempted","settled","verified"].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)||m.limit<2||m.limit>4||m.verified>m.settled||m.settled>m.attempted||m.attempted>m.limit||!["BATCH_LIMIT","NO_DUE_WORK","INDEX_REFRESHED","WORK_REVIEW","INPUT_CHANGED","UNSETTLED_ATTEMPT","BUDGET_OR_PROVIDER","EXECUTION_REVIEW"].includes(m.stop))return null;
 return {limit:m.limit,attempted:m.attempted,settled:m.settled,verified:m.verified,lastStatus:m.lastStatus===null?null:safe(m.lastStatus),stop:m.stop};
}
function v6SafeByteBatch(m,safe){
 if(!m)return null;
 const int=x=>Number.isSafeInteger(x)&&x>=0,seq=x=>Number.isSafeInteger(x)&&x>0;
 if(!["limit","candidates","attempted","committed","measured","reviewed"].every(k=>int(m[k]))||m.limit<1||m.limit>8||m.attempted>Math.min(m.limit,m.candidates)||m.committed>m.attempted||m.measured+m.reviewed!==m.committed||!(m.committed===0?m.firstSequence===null&&m.lastSequence===null:seq(m.firstSequence)&&seq(m.lastSequence)&&m.lastSequence-m.firstSequence+1===m.committed)||!["NO_JOBS","ALL_CANDIDATES_VISITED","BATCH_LIMIT","INPUT_CHANGED","BUDGET_OR_PROVIDER","EXECUTION_REVIEW"].includes(m.stop))return null;
 return {limit:m.limit,candidates:m.candidates,attempted:m.attempted,committed:m.committed,measured:m.measured,reviewed:m.reviewed,firstSequence:m.firstSequence,lastSequence:m.lastSequence,stop:safe(m.stop)};
}
function v6SafeDeltaMetrics(m,safe){
 const out={};for(const k of ["routeComputed","routeReused","formatComputed","formatReused","uncacheable","routeBuckets","gitBuckets","changedPaths","changedTreeReads","reusedSubtrees","shardReused","candidateReused","candidateComputed","candidateOmittedBuckets","candidateOmittedRows","changedBuckets","affectedIds","reportRows","metadataRows"])if(Number.isSafeInteger(m[k])&&m[k]>=0)out[k]=m[k];for(const k of ["routeCache","gitCache","gitStatus","shardStatus","reportMode"])if(typeof m[k]==="string")out[k]=safe(m[k]);return out;
}
function v6SafeSharedProgress(m){
 if(!m||!["round","observed","historical","live","review"].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)||m.round<1||m.observed+m.historical>2000||m.live+m.review>m.observed||typeof m.rosterComplete!=="boolean")return null;
 return {round:m.round,rosterComplete:m.rosterComplete,observed:m.observed,historical:m.historical,live:m.live,review:m.review,freshWholeScope:false};
}
function v6SafeVisibleProgress(m){
 if(!m||!Number.isSafeInteger(m.revision)||m.revision<0||!["LIST","REPLAY","LIVE","CHANGE_REPLAY","RESCAN_REQUIRED"].includes(m.phase)||typeof m.snapshotObserved!=="boolean")return null;
 return {revision:m.revision,phase:m.phase,snapshotObserved:m.phase==="LIVE"&&m.snapshotObserved===true,freshWholeScope:false};
}
function v6SafeSharedPreservationProgress(m){
 if(!m||!["RAW","NATIVE_TEXT","NATIVE_DOCX","NATIVE_PDF","NATIVE_XLSX","NATIVE_PPTX","NATIVE_SVG","NATIVE_COPY","DOCS_STRUCTURE","DOCS_IMAGE","DOCS_REVISION_INDEX","DOCS_REVISION_DOCX","DOCS_EVIDENCE_BUNDLE"].includes(m.representation)||typeof m.privateReadbackVerified!=="boolean"||typeof m.currentSourceVerified!=="boolean")return null;
 return {representation:m.representation,privateReadbackVerified:m.privateReadbackVerified===true,currentSourceVerified:m.privateReadbackVerified===true&&m.currentSourceVerified===true,nativeOriginalVerified:false};
}
function v6SafeNativeReadingProgress(m){
 if(!m||typeof m.attempted!=="boolean"||typeof m.bytesVerified!=="boolean"||m.bytesVerified&&!m.attempted)return null;
 return {attempted:m.attempted,bytesVerified:m.bytesVerified,historyOnly:true,currentSourceVerified:false};
}
function createV6Runtime(env){
 const lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING","NATIVE","NATIVE_READING","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","SHARED_INVENTORY","SHARED_VISIBILITY","SHARED_PRESERVATION"],out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),safe=s=>typeof s==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(s)?s:"REVIEW_REQUIRED";
 function tick(cfg){
  if(!cfg||cfg.bootstrapApproved===true||cfg.readingSetupApproved===true||cfg.enabled!==true||cfg.isolated!==true||cfg.writerId!==env.writerId()||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.lanes)||!cfg.lanes.length||new Set(cfg.lanes).size!==cfg.lanes.length||cfg.lanes.some(x=>!lanes.includes(x))||cfg.lanes.includes("NATIVE_READING")&&(cfg.nativeReadingApproved!==true||cfg.nativeReadingScheduleApproved!==true)||cfg.lanes.includes("SHARED_INVENTORY")&&cfg.sharedMetadataApproved!==true||cfg.lanes.includes("SHARED_VISIBILITY")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true)||cfg.lanes.includes("SHARED_PRESERVATION")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.sharedPreservationApproved!==true))return out("RUNTIME_CONFIG_REQUIRED");
  const now=env.now(),day=env.day(now),lease=env.uuid();
  const selected=env.atomic(()=>{
   let s=env.read();
   if(!s){if(cfg.initializeHealth!==true)return out("RUNTIME_HEALTH_INITIALIZATION_REQUIRED");s={schema:1,revision:cfg.revision,day,chargedMs:0,next:0,lanes:{},lease:null};}
   if(s.schema!==1||s.revision>cfg.revision||!Number.isSafeInteger(s.next)||s.next<0||!Number.isSafeInteger(s.chargedMs)||s.chargedMs<0||!s.lanes||typeof s.lanes!=="object")throw Error("V6_RUNTIME_HEALTH_INVALID");
   if(s.lease&&s.lease.until>now)return out("RUNTIME_BUSY");
   if(s.lease){const x=s.lanes[s.lease.lane]||{};s.lanes[s.lease.lane]={...x,lastStatus:"INTERRUPTED_REVIEW",lastEnd:now,failures:(x.failures||0)+1};s.lease=null;}
   if(s.day!==day){s.day=day;s.chargedMs=0;}
   // Reserve elapsed allowance even for crashes; never report this as Google quota.
   if(s.chargedMs+120000>3600000){env.write(s);return out("RUNTIME_DAILY_ALLOWANCE");}
   // Catch-up adds slots, never removes the ordinary lanes. Completion is only
   // a scheduling hint; the actual legacy lane revalidates the bound snapshot.
   const wheel=cfg.lanes.flatMap(k=>k==="LEGACY"&&cfg.catchUpLegacy===true&&s.lanes.LEGACY?.lastStatus!=="LEGACY_IMPORT_COMPLETE"?[k,k,k]:[k]);
   let lane=null;
   for(let n=0;n<wheel.length;n++){
    const i=(s.next+n)%wheel.length,k=wheel[i],x=s.lanes[k]||{};
    if((x.retryAt||0)<=now){lane=k;s.next=(i+1)%wheel.length;break;}
   }
   if(!lane){env.write(s);return out("RUNTIME_ALL_LANES_COOLDOWN");}
   s.revision=cfg.revision;s.chargedMs+=120000;s.lease={id:lease,lane,until:now+10*60*1000};
   const x=s.lanes[lane]||{};s.lanes[lane]={...x,lastStart:now,attempts:(x.attempts||0)+1};env.write(s);
   return {lane};
  });
  if(!selected.lane)return selected;
  const lane=selected.lane;let result,status,failed=false,retryAt=0;
  try{result=env.run(lane);status=safe(result&&result.status);retryAt=Number(result&&result.retryAt)||0;}
  catch(e){failed=true;status=e&&e.v5Deferred?"PROVIDER_DEFERRED":"EXECUTION_REVIEW_REQUIRED";retryAt=Number(e&&e.retryAt)||0;}
  const ended=env.now();
  return env.atomic(()=>{
   const s=env.read();if(!s||!s.lease||s.lease.id!==lease)throw Error("V6_RUNTIME_LEASE_LOST");
   const x=s.lanes[lane],review=failed||/REVIEW|REQUIRED|DEFERRED|PENDING|CHANGED|COOLDOWN|MISSING|BLOCKED|ERROR|UNCERTAIN|COLLISION|INCOMPLETE/.test(status);
   const nativeReadingProgress=lane==="NATIVE_READING"?v6SafeNativeReadingProgress(result?.nativeReadingProgress):null;
   const individual=(!!result?.workIndex||nativeReadingProgress?.attempted===true)&&!failed&&!/DEFERRED|COOLDOWN/.test(status);
   const byteBatch=lane==="BYTE_AUDIT"?v6SafeByteBatch(result?.byteBatch,safe):null;
   const workBatch=["DRIVE","MIRROR"].includes(lane)?v6SafeWorkBatch(result?.workBatch,safe):null;
   const count=review?(x.failures||0)+1:0;
   s.lanes[lane]={...x,lastEnd:ended,lastStatus:status,lastDurationMs:Math.max(0,ended-now),failures:count,retryAt:Math.max(retryAt,review&&!individual?ended+Math.min(3600000,60000*2**Math.min(count,5)):0),lastNonReview:review?x.lastNonReview||null:ended,...(lane==="LEGACY"&&result?.progress&&["next","total","imported","skipped"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)?{progress:result.progress}:{}),...(["DRIVE","MIRROR"].includes(lane)&&result?.discovery?{discovery:result.discovery}:{}),...(lane==="NATIVE"&&result?.nativeProgress?{nativeProgress:{task:safe(result.nativeProgress.task),plannedItems:Number(result.nativeProgress.plannedItems)||0,historyOnly:true}}:{}),...(lane==="NATIVE_READING"?{nativeReadingProgress}:{}),...(lane==="DRIVE"&&result?.binaryAudit?{binaryDiagnosticStatus:safe(result.binaryAudit.status)}:{}),...(lane==="AUDIT"&&result?.progress&&["next","total"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)&&result.progress.next<=result.progress.total?{auditProgress:{next:result.progress.next,total:result.progress.total,snapshotComplete:result.progress.snapshotComplete===true&&result.progress.next===result.progress.total,freshByteReadback:false}}:{}),...(["DRIVE","MIRROR"].includes(lane)?{workBatch}:{}),...(lane==="BYTE_AUDIT"?{byteBatch}:{}),...(lane==="SHARED_INVENTORY"?{sharedProgress:v6SafeSharedProgress(result?.sharedProgress)}:{}),...(lane==="SHARED_VISIBILITY"?{visibleProgress:v6SafeVisibleProgress(result?.visibleProgress)}:{}),...(lane==="SHARED_PRESERVATION"?{sharedPreservationProgress:v6SafeSharedPreservationProgress(result?.sharedPreservationProgress)}:{}),...(lane==="BYTE_AUDIT"&&result?.byteAudit&&Number.isSafeInteger(result.byteAudit.sequence)&&result.byteAudit.sequence>0?{byteAudit:{sequence:result.byteAudit.sequence,kind:safe(result.byteAudit.kind),resultStatus:safe(result.byteAudit.resultStatus),freshByteReadback:result.byteAudit.freshByteReadback===true,routeComparison:result.byteAudit.routeComparison?safe(result.byteAudit.routeComparison):null,stageComparison:result.byteAudit.stageComparison?safe(result.byteAudit.stageComparison):null,mirrorComparison:result.byteAudit.mirrorComparison?safe(result.byteAudit.mirrorComparison):null,formatStatus:result.byteAudit.formatStatus?safe(result.byteAudit.formatStatus):null,nativeExportMeasured:result.byteAudit.nativeExportMeasured===true}}:{}),...(lane==="FRESH_COVERAGE"&&result?.coverage&&["next","totalBuckets","processed","total","indexSequence","latestSequence"].every(k=>Number.isSafeInteger(result.coverage[k])&&result.coverage[k]>=0)&&result.coverage.next<=result.coverage.totalBuckets&&result.coverage.processed<=result.coverage.total?{freshCoverage:{next:result.coverage.next,totalBuckets:result.coverage.totalBuckets,processed:result.coverage.processed,total:result.coverage.total,indexSequence:result.coverage.indexSequence,latestSequence:result.coverage.latestSequence,snapshotComplete:result.coverage.complete===true&&result.coverage.next===result.coverage.totalBuckets&&result.coverage.processed===result.coverage.total,indexAdvanced:result.coverage.indexAdvanced===true,freshReadbackNow:false}}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&typeof result?.catalogStatus==="string"?{catalogStatus:safe(result.catalogStatus)}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&result?.deltaMetrics?{deltaMetrics:v6SafeDeltaMetrics(result.deltaMetrics,safe)}:{})};
   // On a completed invocation replace reservation with measured elapsed time
   // plus conservative overhead. Interrupted runs retain their full reserve.
   const elapsed=Math.max(0,ended-now),charged=Math.max(10000,elapsed+5000);
   if(s.day===day)s.chargedMs=Math.max(0,s.chargedMs-120000)+charged;
   s.lease=null;env.write(s);
   return out(status,{lane,health:s.lanes[lane],chargedMs:s.chargedMs,allowanceMs:3600000});
  });
 }
 return {tick};
}

function novelV6FixedControl_(name,budget,held){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty(name),b=JSON.parse(raw||"null");
 if(!b||b.writerId!==ScriptApp.getScriptId()||!held()||b.bytes>1024*1024)return null;
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const r=readV6LegacySnapshot({held,writerId:()=>ScriptApp.getScriptId(),meta:k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},read:k=>{const x=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=x.getBytes();return {text:x.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())},b);
 if(props.getProperty(name)!==raw||!held())throw Error("V6_RUNTIME_CONTROL_CHANGED");
 return {...JSON.parse(r.text),digest:r.digest};
}

function novelV6RuntimeTick(){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(raw||"null");
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");try{return fn();}finally{l.releaseLock();}};
 const healthKey="NOVEL_V6_RUNTIME_HEALTH",setup=JSON.parse(props.getProperty("NOVEL_V6_BOOTSTRAP_PROGRESS")||"null");
 if(setup&&(setup.schema!==1||setup.next!==8))return {status:"BOOTSTRAP_REVIEW_REQUIRED",overall:"PARTIAL"};
 const nativeSetup=JSON.parse(props.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")||"null");
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4))return {status:"NATIVE_SETUP_REQUIRED",overall:"PARTIAL"};
 if(!v6ReadingSetupReady(cfg,JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),JSON.parse(props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null")))return {status:"READING_SETUP_REQUIRED",overall:"PARTIAL"};
 const env={now:()=>Date.now(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),uuid:()=>Utilities.getUuid(),writerId:()=>ScriptApp.getScriptId(),atomic,read:()=>JSON.parse(props.getProperty(healthKey)||"null"),write:s=>{const v=JSON.stringify(s);props.setProperty(healthKey,v);if(props.getProperty(healthKey)!==v)throw Error("V6_RUNTIME_HEALTH_READBACK");},run:lane=>{
  if(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_RUNTIME_CONFIG_CHANGED");
  const key="NOVEL_V6_RUNTIME_RETRY_"+lane,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),t=>props.setProperty(key,String(t)),["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)?{ms:75000,fetch:220,drive:300,blob:180}:lane==="AUDIT"?{ms:75000,fetch:20,drive:240,blob:160}:lane==="NATIVE_READING"?{ms:75000,fetch:260,drive:190,blob:100}:{ms:75000,fetch:180,drive:150,blob:80});
  if(novelV5ActiveBudget_)throw Error("V6_RUNTIME_NESTED_BUDGET");
  novelV5ActiveBudget_=budget;
  try{return novelV6RunLane_(cfg,lane,budget,atomic);}finally{novelV5ActiveBudget_=null;}
 }};
 return createV6Runtime(env).tick(cfg);
}

function novelV6RuntimeHealth(){
 const p=PropertiesService.getScriptProperties(),s=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId())return {status:"RUNTIME_CONFIG_REQUIRED",overall:"PARTIAL"};
 return {status:s?"HEALTH_OBSERVED":"HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:s,enabled:c.enabled===true,matchingTriggers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick").length,coverage:c.sharedMetadataApproved===true&&c.sharedVisibilityApproved===true&&c.lanes?.includes("SHARED_VISIBILITY")?"REVIEWED_SCOPES_AND_OPTIONAL_VISIBLE_METADATA_ONLY":c.sharedMetadataApproved===true&&c.lanes?.includes("SHARED_INVENTORY")?"REVIEWED_SCOPES_USER_AND_OPTIONAL_SHARED_METADATA_ONLY":"REVIEWED_SCOPES_AND_USER_INVENTORY_ONLY"};
}

function novelV6RuntimeInstallSchedule(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.bootstrapApproved===true||c.readingSetupApproved===true||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true||c.enabled!==true||c.scheduleApproved!==true||![5,10,15,30].includes(c.intervalMinutes))throw Error("V6_SCHEDULE_EXPLICIT_APPROVAL_REQUIRED");
 const setup=JSON.parse(p.getProperty("NOVEL_V6_BOOTSTRAP_PROGRESS")||"null");
 if(setup&&(setup.schema!==1||setup.next!==8))throw Error("V6_BOOTSTRAP_INCOMPLETE");
 const nativeSetup=JSON.parse(p.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")||"null");
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4)||c.lanes?.includes("NATIVE")&&!nativeSetup)throw Error("V6_NATIVE_SETUP_INCOMPLETE");
 const readingInv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),readingProgress=JSON.parse(p.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null");
 if(!v6ReadingSetupReady(c,readingInv,readingProgress))throw Error("V6_READING_SETUP_INCOMPLETE");
 if(c.lanes?.includes("NATIVE_READING")&&(!v6NativeReadingScheduleEnabled(c,readingInv)||!c.bindings?.reading||!readingProgress))throw Error("V6_NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");
 try{
  const matches=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick");
  if(matches.length>1)throw Error("V6_DUPLICATE_TRIGGER_REVIEW");
  if(matches.length===1)return {status:"SCHEDULE_ALREADY_PRESENT",overall:"PARTIAL"};
  ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(c.intervalMinutes).create();
  return {status:"SCHEDULE_CREATED",overall:"PARTIAL"};
 }finally{l.releaseLock();}
}

function testV6Runtime(make){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 function fixture(){const f={now:1000,s:null,ran:[],calls:0};const cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,lanes:["INVENTORY","DRIVE","GITHUB_READING"]},env={writerId:()=>"writer",now:()=>f.now,day:t=>String(Math.floor(t/86400000)),uuid:()=>String(++f.calls),atomic:fn=>fn(),read:()=>f.s,write:s=>{f.s=JSON.parse(JSON.stringify(s));},run:k=>{f.ran.push(k);return {status:"STEP_OK"}}};f.cfg=cfg;f.env=env;f.tick=()=>make(env).tick(cfg);return f;}
 let f=fixture();ok("round robin executes all enabled lanes",f.tick().lane==="INVENTORY"&&f.tick().lane==="DRIVE"&&f.tick().lane==="GITHUB_READING");
 f=fixture();f.env.run=k=>{if(k==="INVENTORY")throw Error("secret data");return {status:"STEP_OK"}};ok("failure isolated and no private exception text",f.tick().status==="EXECUTION_REVIEW_REQUIRED"&&f.tick().lane==="DRIVE"&&!JSON.stringify(f.s).includes("secret data"));
 f=fixture();f.tick();f.s.lease={id:"previous",lane:"DRIVE",until:2000};ok("active lease prevents overlap",f.tick().status==="RUNTIME_BUSY");f.now=3000;ok("expired lease records interruption",f.tick().lane==="DRIVE"&&f.s.lanes.DRIVE.attempts===1);
 f=fixture();f.tick();f.s.chargedMs=3600000;ok("daily allowance blocks new work",f.tick().status==="RUNTIME_DAILY_ALLOWANCE");f.now=86400001;ok("day rollover resumes",f.tick().lane==="DRIVE");
 f=fixture();f.cfg.initializeHealth=false;ok("missing health requires explicit init",f.tick().status==="RUNTIME_HEALTH_INITIALIZATION_REQUIRED");
 f=fixture();f.cfg.bootstrapApproved=true;ok("bootstrap configuration cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f=fixture();f.cfg.readingSetupApproved=true;ok("reading setup configuration cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f=fixture();f.env.run=()=>{f.now+=2000;return {status:"STEP_OK"}};ok("successful execution settles reserve conservatively",f.tick().chargedMs===10000);
 f=fixture();f.cfg.lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING"];f.cfg.catchUpLegacy=true;for(let i=0;i<7;i++)f.tick();ok("catch-up grants extra legacy slots without starving other lanes",f.ran.join(",")==="INVENTORY,LEGACY,LEGACY,LEGACY,DRIVE,MIRROR,GITHUB_READING");
 f=fixture();f.cfg.lanes=["LEGACY","DRIVE"];f.cfg.catchUpLegacy=true;f.env.run=k=>({status:k==="LEGACY"?"LEGACY_IMPORT_COMPLETE":"STEP_OK",progress:{next:10,total:10,imported:9,skipped:1}});f.tick();ok("completed import records progress and ordinary wheel resumes",f.s.lanes.LEGACY.progress.next===10&&f.tick().lane==="DRIVE");
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"SOURCE_REVIEW_REQUIRED",workIndex:{status:"REVIEW"}});f.tick();ok("individual review does not cool whole indexed lane",f.tick().lane==="DRIVE");
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:4000,workIndex:{status:"REVIEW"}});f.tick();ok("provider cooldown remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 f=fixture();f.cfg.lanes=["NATIVE"];f.env.run=()=>({status:"EVIDENCE_VERIFIED",nativeProgress:{task:"IMAGE",plannedItems:5,historyOnly:true}});let n=f.tick();ok("native lane independent with bounded health metrics",n.lane==="NATIVE"&&n.health.nativeProgress.plannedItems===5);
 f=fixture();f.cfg.lanes=["NATIVE_READING"];ok("native reading lane requires explicit runtime approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f.cfg.nativeReadingApproved=true;ok("native reading schedule is separate from private edition approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED");
 f.cfg.nativeReadingScheduleApproved=true;f.cfg.lanes=["NATIVE_READING","INVENTORY"];f.env.run=k=>k==="NATIVE_READING"?{status:"READING_EDITION_BYTES_VERIFIED",nativeReadingProgress:{attempted:true,bytesVerified:true,sourceId:"secret",currentSourceVerified:true}}:{status:"STEP_OK"};
 const nr=f.tick();ok("scheduled native reading redacted and historical only",nr.lane==="NATIVE_READING"&&nr.health.nativeReadingProgress.bytesVerified===true&&nr.health.nativeReadingProgress.currentSourceVerified===false&&!JSON.stringify(f.s).includes("secret"));
 ok("reading does not starve inventory",f.tick().lane==="INVENTORY"&&f.tick().lane==="NATIVE_READING");
 f=fixture();Object.assign(f.cfg,{lanes:["NATIVE_READING"],nativeReadingApproved:true,nativeReadingScheduleApproved:true});f.env.run=()=>({status:"NATIVE_READING_JOB_REVIEW",nativeReadingProgress:{attempted:true,bytesVerified:false}});f.tick();ok("individual reading failure does not block next reviewed source",f.tick().lane==="NATIVE_READING");
 f=fixture();Object.assign(f.cfg,{lanes:["NATIVE_READING"],nativeReadingApproved:true,nativeReadingScheduleApproved:true});f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:4000,nativeReadingProgress:{attempted:true,bytesVerified:false}});f.tick();ok("native reading provider deferral remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 ok("invalid reading progress cannot assert byte verification",v6SafeNativeReadingProgress({attempted:false,bytesVerified:true})===null);
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",binaryAudit:{status:"OFFICE_PACKAGE_REVIEW"}});ok("binary diagnostic is separate from transfer result",f.tick().health.binaryDiagnosticStatus==="OFFICE_PACKAGE_REVIEW");
 f=fixture();f.cfg.lanes=["AUDIT"];f.env.run=()=>({status:"AUDIT_SNAPSHOT_RECORDED",progress:{next:10,total:10,snapshotComplete:true,privatePath:"secret"}});const a=f.tick();ok("audit health tracks snapshot coverage only, no private rows",a.lane==="AUDIT"&&a.health.auditProgress.snapshotComplete===true&&a.health.auditProgress.freshByteReadback===false&&!JSON.stringify(f.s).includes("secret"));
 f=fixture();f.cfg.lanes=["BYTE_AUDIT"];f.env.run=()=>({status:"BYTE_AUDIT_RECORDED",byteAudit:{sequence:1,kind:"ROUTE",resultStatus:"ROUTE_BYTES_DIFFER",freshByteReadback:true,routeComparison:"ROUTE_BYTES_DIFFER",sourceId:"secret",formatStatus:"NATIVE_TEXT_EXACT",nativeExportMeasured:true}});const q=f.tick();ok("fresh byte diagnostic health independent and redacted",q.lane==="BYTE_AUDIT"&&q.health.byteAudit.routeComparison==="ROUTE_BYTES_DIFFER"&&q.health.byteAudit.formatStatus==="NATIVE_TEXT_EXACT"&&q.health.byteAudit.nativeExportMeasured&&!JSON.stringify(f.s).includes("secret"));
 f=fixture();f.cfg.lanes=["BYTE_AUDIT","INVENTORY"];f.env.run=k=>k==="BYTE_AUDIT"?{status:"BYTE_AUDIT_BATCH_DEFERRED",retryAt:9000,byteBatch:{limit:4,candidates:10,attempted:3,committed:2,measured:1,reviewed:1,firstSequence:10,lastSequence:11,stop:"BUDGET_OR_PROVIDER",secret:"private"},byteAudit:{sequence:11,kind:"ROUTE",resultStatus:"BYTE_AUDIT_READ_REVIEW",freshByteReadback:false}}:{status:"STEP_OK"};
 let batch=f.tick();ok("partial byte batch preserves committed count and provider cooldown with redacted health",batch.health.byteBatch.committed===2&&batch.health.byteBatch.reviewed===1&&batch.health.byteAudit.sequence===11&&batch.health.retryAt>=9000&&!JSON.stringify(f.s).includes("private"));
 ok("batch yields to next ordinary lane",f.tick().lane==="INVENTORY");
 f.now=1000000;f.env.run=()=>({status:"STEP_OK",byteBatch:{limit:4,candidates:1,attempted:9,committed:9,measured:9,reviewed:0,firstSequence:1,lastSequence:9,stop:"BATCH_LIMIT"}});batch=f.tick();ok("invalid batch counts not retained as health",batch.lane==="BYTE_AUDIT"&&batch.health.byteBatch===null);
 f=fixture();f.cfg.lanes=["DRIVE","INVENTORY"];f.env.run=k=>k==="DRIVE"?{status:"WORK_BATCH_DEFERRED",retryAt:9000,workBatch:{limit:4,attempted:3,settled:2,verified:1,lastStatus:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stop:"BUDGET_OR_PROVIDER",secret:"private"}}:{status:"STEP_OK"};
 let work=f.tick();ok("write batch health preserves settled counts and redacts identities",work.health.workBatch.settled===2&&work.health.workBatch.verified===1&&work.health.retryAt>=9000&&!JSON.stringify(f.s).includes("private"));
 ok("write batch yields to inventory lane",f.tick().lane==="INVENTORY");
 f.now=1000000;f.env.run=()=>({status:"STEP_OK",workBatch:{limit:4,attempted:1,settled:2,verified:2,lastStatus:"BAD",stop:"BATCH_LIMIT"}});work=f.tick();ok("invalid batch counts rejected in runtime health",work.lane==="DRIVE"&&work.health.workBatch===null);
 f=fixture();f.cfg.lanes=["BYTE_AUDIT","FRESH_COVERAGE","INVENTORY"];f.env.run=k=>k==="FRESH_COVERAGE"?{status:"FRESH_COVERAGE_PAGE_RECORDED",coverage:{next:8,totalBuckets:256,processed:3,total:20,indexSequence:5,latestSequence:7,complete:false,indexAdvanced:true,privatePath:"secret"},catalogStatus:"HIT",deltaMetrics:{routeComputed:1,routeReused:999,shardReused:999,candidateReused:999,candidateOmittedBuckets:1,candidateOmittedRows:4,changedBuckets:1,affectedIds:1,reportRows:2,metadataRows:1002,reportMode:"BYTE_CANDIDATE_ONLY",shardStatus:"DELTA",gitStatus:"ROOT_REUSED",privatePath:"secret"}}:{status:"STEP_OK"};f.tick();const cv=f.tick();ok("fresh coverage has independent fair slot and redacted historical progress",cv.lane==="FRESH_COVERAGE"&&cv.health.freshCoverage.processed===3&&cv.health.freshCoverage.indexAdvanced===true&&cv.health.catalogStatus==="HIT"&&cv.health.deltaMetrics.routeReused===999&&cv.health.deltaMetrics.candidateReused===999&&cv.health.deltaMetrics.candidateOmittedBuckets===1&&cv.health.deltaMetrics.candidateOmittedRows===4&&cv.health.deltaMetrics.changedBuckets===1&&cv.health.deltaMetrics.reportRows===2&&cv.health.deltaMetrics.metadataRows===1002&&cv.health.deltaMetrics.reportMode==="BYTE_CANDIDATE_ONLY"&&cv.health.deltaMetrics.shardStatus==="DELTA"&&cv.health.deltaMetrics.gitStatus==="ROOT_REUSED"&&!cv.health.freshCoverage.freshReadbackNow&&!JSON.stringify(f.s).includes("secret")&&f.tick().lane==="INVENTORY");
 return out;
}

function v6WorkBatchLimit(cfg,lane){
 if(!["DRIVE","MIRROR"].includes(lane))return 1;
 const value=cfg[lane==="DRIVE"?"driveBatchSize":"mirrorBatchSize"],n=value===undefined?1:value;
 if(!Number.isSafeInteger(n)||n<1||n>4||n>1&&cfg.workIndexEnabled!==true)throw Error("V6_WORK_BATCH_CONFIG");
 // Never carry a public placement grant into a multi-work invocation.
 return lane==="DRIVE"&&cfg.publicWritesEnabled===true?1:n;
}
function v6WorkBatchVerified(lane,r){
 if(lane==="DRIVE")return ["PRIVATE_VERIFIED_PLACEMENT_PENDING","UNCLASSIFIED_PRIVATE_PRESERVED"].includes(r.status)&&r.stage?.status==="PRIVATE_VERIFIED"&&r.stage.currentSourceVerified===true&&["PRIVATE_STAGE_ONLY","PRIVATE_UNCLASSIFIED_ONLY"].includes(r.stage.authority)&&!r.auditProof&&!r.placement;
 return r.status==="REPRESENTATION_AT_ROUTE"&&r.auditProof?.readbackVerified===true&&r.auditProof.representation==="DIRECT"&&r.placement?.receipt?.destinationReadbackVerified===true&&r.placement.receipt.destinationLocationVerified===true;
}
/* No batch write transaction: each existing worker owns its own intent,
 * reservation, live authority checks, and queue completion. */
function v6RunWorkBatch(lane,limit,env){
 if(!["DRIVE","MIRROR"].includes(lane)||!Number.isSafeInteger(limit)||limit<2||limit>4||["step","reserve","current"].some(k=>typeof env[k]!=="function"))throw Error("V6_WORK_BATCH_INPUT");
 const seen=new Set();let attempted=0,settled=0,verified=0,last=null,lastStatus=null,picked=null;
 const context={...env.context,seen,selected:key=>{if(picked!==null||typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key)||seen.has(key))throw Error("V6_WORK_BATCH_DUPLICATE");picked=key;seen.add(key);attempted++;}};
 const summary=(status,stop,retryAt=0,individual=false)=>({status,overall:"PARTIAL",...(last?.discovery?{discovery:last.discovery}:{}),...(individual&&last?.workIndex?{workIndex:last.workIndex}:{}),...(retryAt>0?{retryAt}:{}),workBatch:{limit,attempted,settled,verified,lastStatus,stop}});
 while(attempted<limit){
  picked=null;
  try{
   if(env.current()!==true)return summary("WORK_BATCH_INPUT_CHANGED","INPUT_CHANGED");
   env.reserve();
   const result=env.step(context);if(!result||typeof result.status!=="string")throw Error("V6_WORK_BATCH_RESULT");
   lastStatus=result.status;last=result;
   if(picked!==null&&result.workIndex&&["LAST_VERIFIED","EXPLICIT_RECHECK","REVIEW"].includes(result.workIndex.status)){
    settled++;
    if(v6WorkBatchVerified(lane,result))verified++;
    if(Number(result.retryAt)>0||/DEFERRED|COOLDOWN/.test(result.binaryAudit?.status||""))return summary("WORK_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(result.retryAt)||0);
    if(!v6WorkBatchVerified(lane,result))return summary(result.status,"WORK_REVIEW",0,true);
    continue;
   }
   if(picked!==null)return summary("WORK_BATCH_INPUT_CHANGED","UNSETTLED_ATTEMPT");
   if(result.status==="WORK_INDEX_REFRESHED")return summary(result.status,"INDEX_REFRESHED");
   if(["NO_DUE_WORK","NO_REVIEWED_JOBS"].includes(result.status))return summary(settled?"WORK_BATCH_RECORDED":result.status,"NO_DUE_WORK");
   return summary(result.status,"INPUT_CHANGED");
  }catch(e){
   if(e?.v5Deferred)return summary("WORK_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(e.retryAt)||0);
   if(e?.v6WorkBatchChanged===true)return summary("WORK_BATCH_INPUT_CHANGED","INPUT_CHANGED");
   return summary("WORK_BATCH_REVIEW_REQUIRED","EXECUTION_REVIEW");
  }
 }
 return summary("WORK_BATCH_RECORDED","BATCH_LIMIT",0,true);
}
function novelV6RunLane_(cfg,lane,budget,atomic){
 const limit=v6WorkBatchLimit(cfg,lane);
 if(limit===1)return novelV6RunLaneOnce_(cfg,lane,budget,atomic);
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING"];
 const pinned=keys.map(k=>props.getProperty(k)),current=()=>same(JSON.parse(pinned[0]||"null"),cfg)&&keys.every((k,i)=>props.getProperty(k)===pinned[i]);
 let tablePin=null,gitPin=null;
 const pin=(value,old,valid,set)=>{if(!valid(value)||old!==null&&value!==old){const e=Error("V6_WORK_BATCH_INPUT_CHANGED");e.v6WorkBatchChanged=true;throw e;}set(value);return value;};
 const context={current,table:d=>pin(d,tablePin,x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),x=>tablePin=x),head:h=>pin(h,gitPin,x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),x=>gitPin=x)};
 return v6RunWorkBatch(lane,limit,{context,current,reserve:()=>budget.reserve({fetch:12,drive:10,blob:6},8000),step:c=>novelV6RunLaneOnce_(cfg,lane,budget,atomic,c)});
}
function novelV6RunLaneOnce_(cfg,lane,budget,atomic,batch=null){
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),out=status=>({status,overall:"PARTIAL"});
 if(!cfg.bindings||!cfg.bindings.placement||!cfg.bindings.transfer)throw Error("V6_RUNTIME_BINDINGS");
 const b=cfg.bindings,writer=ScriptApp.getScriptId();
 const current=()=>same(JSON.parse(props.getProperty('NOVEL_V6_RUNTIME_CONFIG')||'null'),cfg)&&(!batch||batch.current());
 if([b.placement,b.transfer].some(x=>x.writerId!==writer)||b.placement.rootId!==b.transfer.rootId||new Set([b.placement.journalFolderId,b.transfer.journalFolderId,b.transfer.folderId,b.placement.mirrorId,b.transfer.rootId]).size!==5)throw Error("V6_RUNTIME_BINDING_COLLISION");
 const pj=()=>buildV6PlacementJournal(NovelV5Store,novelV5PrivateIO_(b.placement.journalFolderId,writer),b.placement);
 if(lane==="INVENTORY"){
  const c=nsRuleInventoryConfig_(),config=c.cfg;
  if(config.rootId!==b.transfer.rootId||!same(config.v6TransferBinding,b.transfer)||!same(config.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_INVENTORY_BINDING");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  return NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,{tick:c.core.tick},nsRuleInventoryIO_(c),c.core.provider(api,config),Utilities.getUuid());
 }
 if(lane==="SHARED_INVENTORY")return novelV6SharedInventoryLane_(cfg);
 if(lane==="SHARED_VISIBILITY")return novelV6SharedVisibilityLane_(cfg);
 if(lane==="SHARED_PRESERVATION")return novelV6SharedPreservationLane_(cfg,budget);
 if(lane==="LEGACY"){const limit=cfg.legacyBatchSize===undefined?(cfg.catchUpLegacy===true?128:64):cfg.legacyBatchSize;if(!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_BATCH_CONFIG");const r=novelV6ImportLegacyBatch_(pj(),limit);return {...r,status:r.complete?"LEGACY_IMPORT_COMPLETE":"LEGACY_IMPORT_PROGRESS",progress:{next:r.next,total:r.total,imported:r.imported,skipped:r.skipped}};}
 if(lane==="NATIVE")return novelV6NativeLane_(cfg,budget,atomic);
 if(lane==="NATIVE_READING")return novelV6NativeReadingLane_(cfg,budget,atomic);
 if(lane==="AUDIT")return novelV6LibraryAuditLane_(cfg,budget);
 if(lane==="BYTE_AUDIT")return novelV6ByteAuditLane_(cfg,budget);
 if(lane==="FRESH_COVERAGE")return novelV6ByteAuditLane_(cfg,budget,true);
 // Job lists are fixed approved private control files, not public source grants.
 // Select by persisted cursor; don't advance it until a job is selected.
 let held=false;
 const indexed=cfg.workIndexEnabled===true&&["DRIVE","MIRROR"].includes(lane),queueIO=indexed?novelV5PrivateIO_(b.placement.journalFolderId,writer):null;
 const attemptKey="NOVEL_V6_WORK_ATTEMPT_"+lane;
 const reservation=indexed&&lane==="DRIVE"?{read:()=>JSON.parse(props.getProperty(attemptKey)||"null"),write:v=>{const raw=JSON.stringify(v);props.setProperty(attemptKey,raw);if(props.getProperty(attemptKey)!==raw)throw Error("V6_WORK_RESERVATION_READBACK");},clear:()=>{props.deleteProperty(attemptKey);if(props.getProperty(attemptKey)!==null)throw Error("V6_WORK_RESERVATION_CLEAR");}}:null;
 const queue=indexed?buildV6WorkIndex(NovelV5Store,queueIO,b.placement,lane,reservation):null;
 function controlLock(fn){return (indexed?queueIO.lock:atomic)(()=>{held=true;try{return fn()}finally{held=false;}});}
 const name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const selection=controlLock(()=>{
  if(batch&&!current()){const e=Error("V6_WORK_BATCH_INPUT_CHANGED");e.v6WorkBatchChanged=true;throw e;}
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000)throw Error("V6_RUNTIME_JOBS");
  if(batch)batch.table(table.digest);
  const batchHead=batch&&lane==="MIRROR"?batch.head(nsGh_("/git/ref/heads/main").object.sha):null;
  const jobs=table.jobs.filter(j=>j&&j.lane===lane);
  if(jobs.some(j=>j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined))throw Error("V6_RUNTIME_RESERVED_JOB_FIELDS");
  let discovery=null;
  if(lane==="GITHUB_READING"&&cfg.publicWritesEnabled===true&&table.autoReading===true){
   const R=createV6GithubReading(),snap=novelV6ReadingSnapshot_(()=>held),p=readV6GithubReadingPolicy(R,snap);if(!p)throw Error("V6_READING_POLICY_REQUIRED");
   let tree=null;
   if(p.chapterFolders.length){const head=nsGh_("/git/ref/heads/main").object.sha;tree=novelV6ReadingTreeAt_(head);if(nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_READING_DISCOVERY_HEAD_CHANGED");}
   const automatic=v6AutomaticReadingJobs(R,snap,tree),key=j=>j.indexFolder!==undefined?"INDEX:"+j.indexFolder:"SOURCE:"+j.sourcePath,explicit=new Set(jobs.map(key));
   jobs.push(...automatic.filter(j=>!explicit.has(key(j))));
  }
  if(lane==="DRIVE"&&table.autoDrive!==undefined){
   const routes=novelV6ReadRouteTable_(()=>held,false).table,inv=nsRuleInventoryConfig_().cfg;
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement);
   discovery=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,table.autoDrive,v6RuntimeExcludedIds(b,inv,props));
   const explicit=new Set(jobs.map(j=>JSON.stringify([j.sourceId,j.representation])));
   jobs.push(...discovery.jobs.filter(j=>!explicit.has(JSON.stringify([j.sourceId,j.representation]))));
  }
  let cachedDiscovery=null;
  if(lane==="MIRROR"&&table.autoMirror!==undefined){
   const head=batchHead||nsGh_("/git/ref/heads/main").object.sha;
   if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_AUTO_MIRROR_HEAD");
   const discover=()=>{
    const commit=nsGh_("/git/commits/"+head);
    if(commit.sha!==head||!/^[a-f0-9]{40}$/.test(commit.tree?.sha||""))throw Error("V6_AUTO_MIRROR_COMMIT");
    const tree=nsGh_("/git/trees/"+commit.tree.sha+"?recursive=1");
    if(tree.sha!==commit.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_AUTO_MIRROR_HEAD_CHANGED");
    const plan=v6AutomaticMirrorJobs(tree,table.autoMirror,b.git.maxBytes),explicit=new Set(jobs.map(j=>j.path));
    return {jobs:[...jobs,...plan.jobs.filter(j=>!explicit.has(j.path))],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.held}};
   };
   if(indexed)cachedDiscovery={head,maxBytes:b.git.maxBytes,discover};
   else{const d=discover();jobs.splice(0,jobs.length,...d.jobs);discovery={reviews:d.reviews,inventoryRevision:null};}
  }
  if(indexed){
   const picked=queue.select(jobs,table.digest,cfg.revision,cfg.publicWritesEnabled===true,Date.now(),Utilities.getUuid(),cfg.initializeWorkIndex===true,cachedDiscovery,batch?.seen||null);
   if(batch&&picked.job)batch.selected(picked.key);
   return {job:picked.job,digest:table.digest,revision:table.revision,work:picked,discovery:{candidates:picked.stats.candidates,reviews:picked.reviews||discovery?.reviews||{},inventoryRevision:discovery?.inventoryRevision??null,workIndex:picked.stats}};
  }
  const k="NOVEL_V6_RUNTIME_CURSOR_"+lane,old=JSON.parse(props.getProperty(k)||"null"),picked=v6RuntimeSelectJob(jobs,old,table.digest);
  if(!picked)return null;
  props.setProperty(k,JSON.stringify({digest:table.digest,lastKey:picked.lastKey}));
  return {job:picked.job,digest:table.digest,revision:table.revision,discovery:discovery?{candidates:jobs.length,reviews:discovery.reviews,inventoryRevision:discovery.inventoryRevision}:null};
 });
 if(!selection)return out("NO_REVIEWED_JOBS");
 if(!selection.job)return {...out(selection.work?.refreshed?"WORK_INDEX_REFRESHED":"NO_DUE_WORK"),discovery:selection.discovery};
 function finishWork(result){
  if(!indexed)return result;
  const workIndex=queueIO.lock(()=>{
   if(batch){
    held=true;
    try{
     if(!current())return null;
     const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==selection.digest)return null;
     batch.table(t.digest);if(lane==="MIRROR")batch.head(nsGh_("/git/ref/heads/main").object.sha);
    }finally{held=false;}
   }
   return queue.finish(selection.work,result,cfg.publicWritesEnabled===true,Date.now());
  });
  if(!workIndex)return out("WORK_BATCH_INPUT_CHANGED");
  return {...result,discovery:selection.discovery,workIndex};
 }
 const job=selection.job,token=()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN"),pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
 if(lane==="GITHUB_READING"&&cfg.publicWritesEnabled!==true)return out("PUBLIC_WRITES_DISABLED");
 if(lane==="GITHUB_READING")return pipe.githubReadingStep({githubReading:j=>novelV6GithubReadingFromGas_(b,pj(),budget,token,j,isHeld=>{
  const live=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
  if(!same(live,cfg)||live.publicWritesEnabled!==true)return false;
  const t=novelV6FixedControl_(name,budget,isHeld);
  return !!(t&&t.digest===selection.digest&&(t.autoReading===true||t.jobs.some(x=>same(x,j))));
 })},job);
 const j=pj(),tj=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(b.transfer.journalFolderId,writer),b.transfer);
 let io,transferHeld=false;
 const transferJournal={...tj,lock:fn=>tj.lock(()=>{transferHeld=true;try{return fn();}finally{transferHeld=false;}})};
 function privateRead(sourceId,bind){
  // Called under transfer/placement writer lock. Require exact source opt-in,
  // and resolve destination from a separate sealed route table, never the job.
  const isHeld=()=>transferHeld||j.isHeld();
  if(!current())return null;
  const t=novelV6FixedControl_(name,budget,isHeld);
  if(!t||t.digest!==selection.digest||!Array.isArray(t.jobs))return null;
  const list=t.jobs.filter(x=>x.lane==="DRIVE"&&x.sourceId===sourceId&&x.privateApproved===true);
  if(!list.length&&job.autoRouteKey===undefined)return null;
  if(job.autoRouteKey!==undefined&&sourceId!==job.sourceId)return null;
  const g=job.autoRouteKey!==undefined?job:list[0];if(list.some(x=>x.sourceParentId!==g.sourceParentId||x.sourceName!==g.sourceName||x.privateOnly!==g.privateOnly))return null;
  const m=io.meta(sourceId);if(!m||m.name!==g.sourceName||!same(m.parents,[g.sourceParentId])||m.trashed!==false)return null;
  const tags=m.appProperties||{},meta={...m,originMeta:{tags}};
  const inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
  if(!inv||inv.writerId!==writer||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_ARTIFACT_BINDING");
  const av=nsV6InventoryArtifactView_(inv,true).artifactView;
  if(createRuleCore().managedArtifact(meta,av)||[b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId].includes(g.sourceParentId))return null;
  const exclusions=new Set(v6RuntimeExcludedIds(b,inv,props));
  if(exclusions.has(sourceId))return null;
  const folders=Object.create(null),seen=new Set([sourceId]);let k=g.sourceParentId;
  for(let i=0;k!==bind.rootId;i++){
   if(i>=32||seen.has(k)||exclusions.has(k))return null;seen.add(k);const f=io.meta(k);if(!f||f.trashed!==false||!Array.isArray(f.parents)||f.parents.length!==1||f.mime!=="application/vnd.google-apps.folder")return null;folders[k]=f;k=f.parents[0];
  }
  if(g.privateOnly===true)return {privateApproved:true,unclassifiedPrivateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId};
  const table=novelV6ReadRouteTable_(isHeld,false).table,route=createRuleCore().resolve(table,meta,folders);
  if(route.status!=="ROUTED")return null;
  if(g.autoRouteKey!==undefined){const p=Array.isArray(t.autoDrive)&&t.autoDrive.find(x=>x.routeKey===g.autoRouteKey);const plan=createV6FormatPolicy().plan(meta,route);if(!p||p.privateApproved!==true||p.routeRevision!==route.revision||route.routeKey!==g.autoRouteKey||route.revision!==g.autoRouteRevision||m.version!==g.sourceVersion||p.publicPlacementRequested!==g.publicPlacementRequested||!p.representations.includes(g.representation)||plan.status!=="PLANNED"||!plan.representations.some(x=>x.key===g.representation&&x.path===g.autoPath))return null;}
  return {privateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId,route};
 }
 io=novelV6GasPrivateIO_({read:privateRead},transferJournal,budget);
 if(lane==="DRIVE"){
  if(job.privateApproved!==true)return finishWork(out("PRIVATE_APPROVAL_REQUIRED"));
  const m=io.meta(job.sourceId);if(!m||m.trashed!==false)return finishWork(out("SOURCE_REVIEW_REQUIRED"));
  const transferJob={sourceId:job.sourceId,sourceVersion:m.version,representation:job.representation,privateOnly:job.privateOnly===true};
  const env={privateIO:io,privateBinding:b.transfer};
  if(job.publicPlacementRequested===true&&cfg.publicWritesEnabled===true)env.placementIO=novelV6BuildGitPlacementIO_(b,j,io,budget,token);
  const result=pipe.driveStep(env,transferJob);
  if(cfg.binaryAuditEnabled===true&&result.stage?.status==="PRIVATE_VERIFIED"&&v6BinaryAuditEligible(result.stage.mime)){
   try{result.binaryAudit=novelV6BinaryAuditStage_(result.stage,io,b.transfer,j,budget,()=>same(JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),cfg));}
   catch(e){result.binaryAudit={status:e?.v5Deferred?"BINARY_AUDIT_DEFERRED":"BINARY_AUDIT_REVIEW_REQUIRED",overall:"PARTIAL",authority:"PRIVATE_DIAGNOSTIC_ONLY"};if(e?.v5Deferred&&Number(e.retryAt)>0)result.retryAt=Math.max(Number(result.retryAt)||0,Number(e.retryAt));}
  }
  return finishWork({...result,discovery:selection.discovery});
 }
 if(lane==="MIRROR"){
  if(job.privateMirrorApproved!==true||!job.path||job.path.includes("/衍生閱讀/"))return finishWork(out("MIRROR_APPROVAL_REQUIRED"));
  const git=novelV6PinnedGitFromV3_(b.git.maxBytes,budget);
  const s=j.lock(()=>{
   if(!current())return null;
   const c=git.head();if(batch)batch.head(c);const e=git.locate(c,job.path);if(!e||e.bytes>b.git.maxBytes||job.autoMirrorPrefix!==undefined&&(e.blob!==job.autoMirrorBlob||e.bytes!==job.autoMirrorSize))return null;
   const bytes=nsGitBytes_(e.blob);if(bytes.length!==e.bytes||git.gitBlob(bytes)!==e.blob||git.head()!==c)return null;
   return {provider:"github",repository:"Secileya/Novel",branch:"main",commit:c,blob:e.blob,mode:e.mode,path:e.path,sha256:io.digestBytes(bytes),bytes:e.bytes,mime:job.mime};
  });
  if(!s)return finishWork(out("MIRROR_SOURCE_REVIEW"));
  const control={read:path=>{
   if(!current())return null;
   if(batch)batch.head(git.head());
   const t=novelV6FixedControl_(name,budget,j.isHeld);
   if(!t||t.digest!==selection.digest||git.currentGitBlob(s.path)!==s.blob)return null;
   if(job.autoMirrorPrefix!==undefined){
    const h=git.head(),e=git.locate(h,s.path),candidate=e&&v6MirrorScopeJob(s.path,t.autoMirror,b.git.maxBytes,{path:e.path,type:"blob",mode:e.mode,sha:e.blob,size:e.bytes});
    if(!candidate||!same(candidate,job))return null;
   }else if(!t.jobs.some(x=>same(x,job)))return null;
   return path===s.path?{privateMirrorApproved:true,path,commit:s.commit,blob:s.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes,versionArchiveApproved:job.versionArchiveApproved===true}:null;
  }};
  const mirrorIO=novelV6DrivePlacementIO_(b.placement,control,j,budget,git);
  const placed=pipe.githubStep({placementIO:mirrorIO,mirrorBinding:b.placement},s);
  if(placed.status==="PARENT_MISSING"){
   const grant=j.lock(()=>control.read(s.path));
   if(grant){const folder=mirrorIO.ensureOneFolder(s.path,grant,()=>current()&&(!batch||batch.head(git.head())===s.commit)&&git.currentGitBlob(s.path)===s.blob);return finishWork({...folder,overall:"PARTIAL",discovery:selection.discovery});}
  }
  return finishWork({...placed,discovery:selection.discovery});
 }
 throw Error("V6_RUNTIME_LANE");
}
var NS={repo:"Secileya/Novel"};
function nsGh_(path){
 if(typeof path!=="string"||!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}(?:\?recursive=1)?|blobs\/[a-f0-9]{40})$/.test(path))throw Error("V6_GIT_READ_PATH");
 const token=PropertiesService.getScriptProperties().getProperty("NOVEL_V6_GITHUB_TOKEN");
 if(!token||!novelV5ActiveBudget_)throw Error("V6_GIT_READ_AUTH");
 const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));
 novelV5ActiveBudget_.http(r.getResponseCode(),r.getAllHeaders());
 if(r.getResponseCode()!==200)throw Error("V6_GIT_READ_HTTP_"+r.getResponseCode());
 return JSON.parse(r.getContentText());
}

function nsSha_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes))).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");}

function nsGitBytes_(sha){const r=nsGh_("/git/blobs/"+sha);if(!r||r.sha!==sha||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(bytes.length!==r.size||nsSha_(bytes)!==sha)throw Error("V6_GIT_BLOB_READBACK");return bytes;}

function v6AutomaticDriveJobs(core,format,snapshot,routes,policy,excluded,context=null){
 const ledger=snapshot&&snapshot.ledger,root=snapshot?.binding?.rootId,mirror=snapshot?.binding?.mirrorId;
 if(!ledger||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.scope!=="user"||!snapshot.observed||snapshot.observed.inventoryRevision!==ledger.revision||snapshot.observed.epoch!==ledger.epoch||snapshot.observed.sharedRosterEmpty!==true||!root||!mirror||!Array.isArray(policy)||policy.length>1000)throw Error("V6_AUTO_DRIVE_SNAPSHOT");
 core.validate(routes);
 const active=new Map(),denied=new Set(excluded||[]);denied.add(mirror);
 for(const p of policy){
  if(!p||typeof p.routeKey!=="string"||active.has(p.routeKey)||p.routeRevision!==routes.revision||p.privateApproved!==true||typeof p.publicPlacementRequested!=="boolean"||!Array.isArray(p.representations)||!p.representations.length||new Set(p.representations).size!==p.representations.length||p.representations.some(x=>!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(x))||!routes.rules.some(r=>r.key===p.routeKey))throw Error("V6_AUTO_DRIVE_POLICY");
  active.set(p.routeKey,p);
 }
 const folders=Object.create(null),jobs=[],reviews=Object.create(null),live=r=>r&&r.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 const hold=s=>{reviews[s]=(reviews[s]||0)+1;};
 for(const [k,r] of Object.entries(ledger.rows)){
  if(k!==r.id)throw Error("V6_AUTO_LEDGER_ID");
  if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 }
 const claims=context&&context.ledger===ledger&&context.table===routes&&context.binding===snapshot.binding&&context.artifactView===snapshot.artifactView&&context.core===core&&context.format===format?context.claim:buildV6ClaimIndex(core,format,ledger,routes,snapshot.binding,snapshot.artifactView);
 for(const r of Object.values(ledger.rows)){
  if(!live(r)||r.mime==="application/vnd.google-apps.folder")continue;
  if(denied.has(r.id)||core.managedArtifact(r,snapshot.artifactView)){hold("MANAGED_OR_EXCLUDED");continue;}
  if(r.driveId||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||!Array.isArray(r.parents)||r.parents.length!==1){hold("SOURCE_SCOPE_REVIEW");continue;}
  let k=r.parents[0],seen=new Set([r.id]),ok=true;
  while(k!==root){if(denied.has(k)||seen.has(k)||seen.size>32||!folders[k]||folders[k].parents.length!==1){ok=false;break;}seen.add(k);k=folders[k].parents[0];}
  if(!ok){hold("ANCESTRY_REVIEW");continue;}
  const route=core.resolve(routes,r,folders),p=active.get(route.routeKey);
  if(route.status!=="ROUTED"){hold(route.status);continue;}
  if(!p){hold("ROUTE_NOT_PRIVATE_APPROVED");continue;}
  const plan=format.plan(r,route);
  if(plan.status!=="PLANNED"){hold("FORMAT_REVIEW");continue;}
  for(const rep of plan.representations){
   if(!p.representations.includes(rep.key)){hold("REPRESENTATION_NOT_APPROVED");continue;}
   const claim=claims.claim(rep.path,{path:rep.path,sourceId:r.id,sourceVersion:r.version,representation:rep.key,mime:rep.mime});
   if(!claim||claim.conflict){hold("DESTINATION_CLAIM_REVIEW");continue;}
   jobs.push({lane:"DRIVE",sourceId:r.id,sourceName:r.name,sourceParentId:r.parents[0],sourceVersion:r.version,privateApproved:true,privateOnly:false,representation:rep.key,publicPlacementRequested:p.publicPlacementRequested,autoRouteKey:route.routeKey,autoRouteRevision:route.revision,autoPath:rep.path});
  }
 }
 if(jobs.length>100000)throw Error("V6_AUTO_JOB_LIMIT");
 return {jobs,reviews,inventoryRevision:ledger.revision,coverage:"USER_INVENTORY_ONLY"};
}

function v6RuntimeSelectJob(jobs,old,digest){
 const key=j=>JSON.stringify(j.lane==="DRIVE"?[j.sourceId,j.representation]:j.lane==="GITHUB_READING"?j.indexFolder!==undefined?["INDEX",j.indexFolder]:["SOURCE",j.sourcePath]:[j.path]),byKey=new Map();
 for(const j of jobs){const k=key(j);if(byKey.has(k))throw Error("V6_RUNTIME_JOB_DUPLICATE");byKey.set(k,j);}
 const keys=[...byKey.keys()].sort();if(!keys.length)return null;
 const previous=old&&old.digest===digest&&typeof old.lastKey==="string"?old.lastKey:null;
 const k=keys.find(x=>previous===null||x>previous)||keys[0];
 return {job:byKey.get(k),lastKey:k};
}

function v6RuntimeExcludedIds(b,inv,props){
 const e=new Set([b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId]);
 for(const prop of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING"]){const v=JSON.parse(props.getProperty(prop)||"null");if(v)for(const k of [v.fileId,v.folderId,v.controlFolderId])if(k)e.add(k);}
 for(const v of [inv.v6NativeBinding,inv.v6NativeEvidenceBinding,inv.v6ReadingBinding])if(v)for(const k of [v.folderId,v.journalFolderId])if(k)e.add(k);
 return [...e];
}

function v6MirrorScopeResolver(policy,maxBytes){
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(s=>s&&s!=="."&&s!==".."&&!s.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(s))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 const mimes={txt:"text/plain",md:"text/markdown",markdown:"text/markdown",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",zip:"application/zip"};
 if(!Array.isArray(policy)||policy.length>1000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_AUTO_MIRROR_POLICY");
 const seen=new Set();
 for(const p of policy){
  if(!p||typeof p.prefix!=="string"||!safe(p.prefix+"/x.txt")||p.prefix.endsWith("/")||seen.has(p.prefix)||p.privateMirrorApproved!==true||typeof p.versionArchiveApproved!=="boolean"||!Array.isArray(p.extensions)||!p.extensions.length||new Set(p.extensions).size!==p.extensions.length||p.extensions.some(e=>!Object.prototype.hasOwnProperty.call(mimes,e)))throw Error("V6_AUTO_MIRROR_SCOPE");
  seen.add(p.prefix);
 }
 return function(path,entry){
 if(!safe(path)||!entry||entry.path!==path||entry.type!=="blob"||!["100644","100755"].includes(entry.mode)||!/^[a-f0-9]{40}$/.test(entry.sha||"")||!Number.isSafeInteger(entry.size)||entry.size<0||entry.size>maxBytes)return null;
 const ext=path.split(".").pop().toLowerCase(),matches=policy.filter(p=>path.startsWith(p.prefix+"/")&&p.extensions.includes(ext));
 if(matches.length!==1)return null;
 return {lane:"MIRROR",path,mime:mimes[ext],privateMirrorApproved:true,versionArchiveApproved:matches[0].versionArchiveApproved,autoMirrorPrefix:matches[0].prefix,autoMirrorBlob:entry.sha,autoMirrorSize:entry.size};
 };
}
function v6MirrorScopeJob(path,policy,maxBytes,entry){return v6MirrorScopeResolver(policy,maxBytes)(path,entry);}

function v6AutomaticMirrorJobs(tree,policy,maxBytes){
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_AUTO_MIRROR_TREE_INCOMPLETE");
 const jobs=[],paths=new Set(),resolve=v6MirrorScopeResolver(policy,maxBytes);let held=0;
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||paths.has(e.path))throw Error("V6_AUTO_MIRROR_TREE_ENTRY");
  paths.add(e.path);if(e.type==="tree")continue;
  if(!e.path.startsWith("小說/"))continue;
  const j=resolve(e.path,e);
  if(j)jobs.push(j);else held++;
 }
 return {jobs,held,coverage:"PINNED_GIT_TREE"};
}

function testV6AutomaticJobs(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),source=(id,name,parent="src",version="1")=>({id,name,mime:"text/plain",version,parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}});
 const routes={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),doc:source("doc","121_章.txt")},ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},snapshot={ledger,binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},policy=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}];
 const plan=(s=snapshot,p=policy,ex=[])=>v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),s,routes,p,ex);
 let p=plan();ok("reviewed folder yields automatic work without per-file jobs",p.jobs.length===1&&p.jobs[0].autoPath.endsWith("121_章_Gemini版.txt")&&!p.jobs[0].publicPlacementRequested);
 let newer={...snapshot,ledger:{...ledger,rows:{...rows,doc:source("doc","121_章.txt","src","2"),next:source("next","122_次章.txt")}}};
 p=plan(newer);ok("new source and new version discovered",p.jobs.length===2&&p.jobs.find(x=>x.sourceId==="doc").sourceVersion==="2");
 ok("no scope no transfer",plan(snapshot,[]).jobs.length===0);
 ok("route revision changes require renewed scope",fail(()=>plan(snapshot,[{...policy[0],routeRevision:2}])));
 ok("incomplete inventory not treated as full",fail(()=>plan({...snapshot,ledger:{...ledger,complete:false}})));
 ok("new shared drive holds automatic source authority",fail(()=>plan({...snapshot,observed:{...snapshot.observed,sharedRosterEmpty:false}})));
 ok("private control ancestor excluded",plan(snapshot,policy,["src"]).jobs.length===0);
 ok("managed artifact cannot enter work",plan({...snapshot,ledger:{...ledger,rows:{...rows,doc:{...rows.doc,originMeta:{...rows.doc.originMeta,tags:{novelV6Writer:"writer"}}}}}}).jobs.length===0);
 ok("same chapter collision held",plan({...snapshot,ledger:{...ledger,rows:{...rows,other:source("other","121_另一章.txt")}}}).jobs.length===0);
 const d="a".repeat(64),first=v6RuntimeSelectJob(p.jobs,null,d),second=v6RuntimeSelectJob([...p.jobs,sourceJob("aaa")],{digest:d,lastKey:first.lastKey},d);
 function sourceJob(id){return {lane:"DRIVE",sourceId:id,representation:"RAW"};}
 ok("stable cursor not shifted by insertion before current key",second.job.sourceId==="next");
 ok("duplicate jobs rejected",fail(()=>v6RuntimeSelectJob([sourceJob("a"),sourceJob("a")],null,d)));
 const readingJobs=[{lane:"GITHUB_READING",indexFolder:"小說/Test"},{lane:"GITHUB_READING",indexFolder:"小說/Other"},{lane:"GITHUB_READING",sourcePath:"小說/Test/a.txt"}],readFirst=v6RuntimeSelectJob(readingJobs,null,d),readSecond=v6RuntimeSelectJob(readingJobs,{digest:d,lastKey:readFirst.lastKey},d);
 ok("separate catalog jobs have distinct stable cursor keys",readFirst.job.indexFolder!==readSecond.job.indexFolder&&readFirst.job.indexFolder&&readSecond.job.indexFolder);
 const m=[{prefix:"小說/Test",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt","png"]}],blob=(path)=>({path,type:"blob",mode:"100644",sha:"a".repeat(40),size:3}),tree={truncated:false,tree:[blob("小說/Test/原稿.txt"),blob("小說/Test/圖.png"),blob("小說/Test/衍生閱讀/原稿.txt.md"),blob("小說/Test/99_歷史版本/舊.txt"),blob("小說/Test/secret.txt"),blob("小說/Other/原稿.txt")]};
 const mp=v6AutomaticMirrorJobs(tree,m,1024);
 ok("independent Git tree includes only approved ordinary source types",mp.jobs.length===2&&mp.held===4&&mp.jobs.find(x=>x.path.endsWith(".png")).mime==="image/png");
 ok("truncated tree never treated as complete",fail(()=>v6AutomaticMirrorJobs({...tree,truncated:true},m,1024)));
 ok("overlapping scope held",v6MirrorScopeJob("小說/Test/子/原稿.txt",[...m,{...m[0],prefix:"小說/Test/子"}],1024,blob("小說/Test/子/原稿.txt"))===null);
 ok("symlinks and oversized blobs held",v6MirrorScopeJob("小說/Test/原稿.txt",m,2,tree.tree[0])===null&&v6MirrorScopeJob("小說/Test/原稿.txt",m,1024,{...tree.tree[0],mode:"120000"})===null);
 return out;
}

/* Persistent scheduling hints, not authority or live audit evidence.
 * Caller holds the owner-only private-store lock throughout each operation.
 * Drive is independently discovered on each pass. Mirror may reuse a
 * sealed, complete pinned-tree plan; each transfer still revalidates live Git.
 */
function buildV6WorkIndex(S,io,b,lane,reservation=null){
 if(!["DRIVE","MIRROR"].includes(lane)||!b||!b.writerId||!b.rootId||!b.journalFolderId)throw Error("V6_WORK_INDEX_BINDING");
 const scope="v6_work_index_"+lane.toLowerCase(),sealScope=scope+"_binding",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const hash=x=>{const h=io.digest(S.canonical(x));if(!hex(h))throw Error("V6_WORK_INDEX_DIGEST");return h;};
 const seal=hash([b.writerId,b.rootId,b.journalFolderId,lane]),store=S.build({...io,lock:fn=>fn()},scope);
 if(reservation&&(lane!=="DRIVE"||["read","write","clear"].some(k=>typeof reservation[k]!=="function")))throw Error("V6_WORK_RESERVATION_CONFIG");
 const key=j=>hash(lane==="DRIVE"?[j.sourceId,j.representation]:[j.path]);
 const fp=(j,d,revision,pub)=>hash([d,revision,pub,j]);
 const order=(a,z)=>a.due-z.due||(a.key<z.key?-1:a.key>z.key?1:0);
 function checked(h){
  if(!h||h.state.binding!==seal||io.head(sealScope)?.digest!==seal||!Number.isSafeInteger(h.state.dispatches)||h.state.dispatches<0)throw Error("V6_WORK_INDEX_POINTER_OR_SEAL");
  return h;
 }
 function select(jobs,digest,revision,pub,now,attempt,initialize,cacheRequest=null,excludedAttempts=null){
  if(!Array.isArray(jobs)||jobs.length>100000||!hex(digest)||!Number.isSafeInteger(revision)||revision<1||typeof pub!=="boolean"||!Number.isSafeInteger(now)||now<0||typeof attempt!=="string"||!attempt)throw Error("V6_WORK_INDEX_INPUT");
  if(excludedAttempts!==null&&(!(excludedAttempts instanceof Set)||excludedAttempts.size>4||[...excludedAttempts].some(k=>!hex(k))))throw Error('V6_WORK_BATCH_EXCLUSIONS');
  const h=store.load(),prior=io.head(sealScope);
  if(reservation){
   const pending=reservation.read();
   if(pending){
    if(pending.seal!==seal||!hex(pending.key)||!hex(pending.fingerprint)||typeof pending.attempt!=="string"||!Number.isSafeInteger(pending.until))throw Error("V6_WORK_RESERVATION_INVALID");
    if(pending.until>now)throw Error("V6_WORK_RESERVATION_ACTIVE");
    reservation.clear();
   }
  }
  if(h||prior)checked(h);
  else if(initialize!==true)throw Error("V6_WORK_INDEX_INITIALIZATION_REQUIRED");
  let cache=null,cacheHit=false;
  if(cacheRequest){
   if(lane!=="MIRROR"||!blob(cacheRequest.head)||!Number.isSafeInteger(cacheRequest.maxBytes)||cacheRequest.maxBytes<1||typeof cacheRequest.discover!=="function")throw Error("V6_WORK_INDEX_CACHE_INPUT");
   const pin=hash(["MIRROR_DISCOVERY_V1",cacheRequest.head,cacheRequest.maxBytes,digest,revision,pub]);
   const previous=h?.state.cache;
   if(previous?.pin===pin&&Number.isSafeInteger(previous.checkedAt)&&now>=previous.checkedAt&&now-previous.checkedAt<6*60*60*1000){
    const saved=Object.values(h.state.rows);
    if(saved.length!==previous.count||saved.some(r=>!r.job||key(r.job)!==r.key||fp(r.job,digest,revision,pub)!==r.fingerprint))throw Error("V6_WORK_INDEX_CACHE_INTEGRITY");
    jobs=saved.map(r=>r.job);cache=previous;cacheHit=true;
   }else{
    const plan=cacheRequest.discover();
    if(!plan||!Array.isArray(plan.jobs)||!plan.reviews||!Number.isSafeInteger(plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW)||plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW<0)throw Error("V6_WORK_INDEX_DISCOVERY");
    jobs=plan.jobs;cache={pin,checkedAt:now,count:jobs.length,reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW}};
   }
  }
  if(jobs.length>100000)throw Error("V6_AUTO_JOB_LIMIT");
  const by=new Map();
  for(const j of jobs){
   if(!j||j.lane!==lane||lane==="DRIVE"&&(!j.sourceId||!j.representation)||lane==="MIRROR"&&!j.path)throw Error("V6_WORK_INDEX_JOB");
   const k=key(j);if(by.has(k))throw Error("V6_RUNTIME_JOB_DUPLICATE");by.set(k,{job:j,fingerprint:fp(j,digest,revision,pub)});
  }
  const old=h?h.state.rows:Object.create(null),rows=Object.create(null),changed=new Set(),dispatches=h?h.state.dispatches:0;
  for(const [k,v] of by){
   const p=old[k];
   if(p&&p.fingerprint===v.fingerprint){
    if(p.key!==k||!Number.isSafeInteger(p.due)||!Number.isSafeInteger(p.priority)||p.priority<0||p.priority>3||!Number.isSafeInteger(p.attempts)||p.attempts<0||!["NEW","BACKLOG","ATTEMPT_PENDING","REVIEW","LAST_VERIFIED","EXPLICIT_RECHECK"].includes(p.status))throw Error("V6_WORK_INDEX_ROW");
    rows[k]=p;
   }else{rows[k]={key:k,fingerprint:v.fingerprint,priority:h?0:1,due:now,attempts:0,status:h?"NEW":"BACKLOG",attempt:null,evidence:null};changed.add(k);}
   if(cache&&!rows[k].job){rows[k]={...rows[k],job:v.job};changed.add(k);}
   else if(!cache&&rows[k].job){rows[k]={...rows[k]};delete rows[k].job;changed.add(k);}
  }
  for(const k of Object.keys(old))if(!by.has(k))changed.add(k);
  const due=Object.values(rows).filter(r=>r.due<=now);
  // Every fourth dispatch services the oldest eligible non-new item if any.
  const eligible=excludedAttempts?due.filter(r=>!excludedAttempts.has(r.key)):due;
  const fair=dispatches%4===3&&eligible.some(r=>r.priority!==0);
  const picked=(fair?eligible.filter(r=>r.priority!==0).sort(order):eligible.sort((a,z)=>a.priority-z.priority||order(a,z)))[0]||null;
  // A Drive checkpoint written before placement would itself appear in
  // the user changes feed. Reconcile separately; dispatch on the next fresh
  // inventory. Reserve the actual attempt only in small Script Properties.
  const refreshed=!!reservation&&(!h||changed.size>0);
  const selected=refreshed?null:picked;
  if(selected&&!reservation){rows[selected.key]={...selected,priority:2,due:now+10*60*1000,attempts:selected.attempts+1,status:"ATTEMPT_PENDING",attempt};changed.add(selected.key);}
  if(!h){
   store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,dispatches:selected?1:0,cache,rows,receipts:{}}));
   io.setHead(sealScope,{digest:seal});checked(store.loadHeader());
  }else if(changed.size||S.canonical(h.state.cache||null)!==S.canonical(cache)){
   store.transactionKeys(h.state.revision,[...changed],state=>{
    for(const k of changed){if(rows[k])state.rows[k]=rows[k];else delete state.rows[k];}
    state.dispatches+=selected&&!reservation?1:0;state.cache=cache;state.revision++;return state;
   });
  }
  if(selected&&reservation)reservation.write({seal,key:selected.key,fingerprint:selected.fingerprint,attempt,until:now+10*60*1000});
  const stats={candidates:by.size,due:due.length,newOrChanged:Object.values(rows).filter(x=>x.priority===0).length,lastVerified:Object.values(rows).filter(x=>x.status==="LAST_VERIFIED").length,cacheHit};
  return selected?{job:by.get(selected.key).job,key:selected.key,fingerprint:selected.fingerprint,attempt,stats,reviews:cache?.reviews}: {job:null,stats,reviews:cache?.reviews,refreshed};
 }
 function outcome(job,result,pub){
  const status=result?.status,s=result?.stage,p=result?.auditProof;
  if(lane==="DRIVE"&&job.autoRouteKey!==undefined&&s?.status==="PRIVATE_VERIFIED"&&s.currentSourceVerified===true&&s.authority==="PRIVATE_STAGE_ONLY"&&s.sourceId===job.sourceId&&s.sourceVersion===job.sourceVersion&&s.representation===job.representation&&s.proposedPath===job.autoPath&&hex(s.sha256)&&version(s.destinationVersion)&&typeof s.objectId==="string"&&s.objectId&&Number.isSafeInteger(s.bytes)&&s.bytes>=0){
   const base={sourceVersion:s.sourceVersion,sha256:s.sha256,bytes:s.bytes,objectId:s.objectId,destinationVersion:s.destinationVersion};
   if(job.publicPlacementRequested===false&&status==="PRIVATE_VERIFIED_PLACEMENT_PENDING")return {kind:"PRIVATE_STAGE_LAST_VERIFIED",...base};
   if(pub&&job.publicPlacementRequested===true&&status==="REPRESENTATION_AT_ROUTE"&&p?.readbackVerified===true&&p.sourceId===job.sourceId&&p.version===job.sourceVersion&&p.representation===job.representation&&p.path===job.autoPath&&p.sha256===s.sha256&&p.bytes===s.bytes&&blob(p.blob)&&blob(p.gitCommit))return {kind:"PUBLIC_ROUTE_LAST_VERIFIED",...base,blob:p.blob,commit:p.gitCommit};
  }
  if(lane==="MIRROR"&&job.autoMirrorBlob!==undefined&&status==="REPRESENTATION_AT_ROUTE"&&p?.readbackVerified===true&&p.representation==="DIRECT"&&p.path===job.path&&p.blob===job.autoMirrorBlob&&p.bytes===job.autoMirrorSize&&version(p.version)&&typeof p.sourceId==="string"&&p.sourceId){
   const r=result.placement?.receipt;
   if(r?.destinationReadbackVerified===true&&r.destinationLocationVerified===true&&r.id===p.sourceId&&r.version===p.version&&r.path===p.path&&r.blob===p.blob&&r.bytes===p.bytes&&hex(r.sha256))return {kind:"MIRROR_ROUTE_LAST_VERIFIED",blob:p.blob,bytes:p.bytes,sha256:r.sha256,objectId:p.sourceId,destinationVersion:p.version};
  }
  return null;
 }
 function finish(selection,result,pub,now){
  if(!selection?.job||!hex(selection.key)||!Number.isSafeInteger(now)||now<0)throw Error("V6_WORK_INDEX_FINISH");
  const h=checked(store.loadHeader()),x=store.loadKeys([selection.key]),row=x.state.rows[selection.key];
  const pending=reservation?reservation.read():row;
  if(x.state.revision!==h.state.revision||!row||row.fingerprint!==selection.fingerprint||!pending||pending.attempt!==selection.attempt||reservation&&(pending.seal!==seal||pending.key!==selection.key||pending.fingerprint!==selection.fingerprint)||!reservation&&row.status!=="ATTEMPT_PENDING"||key(selection.job)!==selection.key)throw Error("V6_WORK_INDEX_STALE_ATTEMPT");
  const attempts=row.attempts+(reservation?1:0),evidence=outcome(selection.job,result,pub),explicit=selection.job.autoRouteKey===undefined&&selection.job.autoMirrorBlob===undefined;
  const next={...row,status:evidence?"LAST_VERIFIED":explicit?"EXPLICIT_RECHECK":"REVIEW",priority:evidence?3:2,due:now+(evidence?24*60*60*1000:explicit?15*60*1000:Math.min(60*60*1000,5*60*1000*2**Math.min(attempts,4))),attempt:null,attempts:evidence?0:attempts,evidence:evidence||null};
  // A provider cooldown remains a lane-wide concern; never bypass a supplied deadline.
  if(Number.isSafeInteger(result?.retryAt)&&result.retryAt>next.due)next.due=result.retryAt;
  store.transactionKeys(h.state.revision,[selection.key],state=>{state.rows[selection.key]=next;if(reservation)state.dispatches++;state.revision++;return state;});
  if(reservation)reservation.clear();
  return {status:next.status,nextDue:next.due};
 }
 return {select:(...args)=>store.withPinnedManifest(()=>select(...args)),finish:(...args)=>store.withPinnedManifest(()=>finish(...args))};
}

function testV6WorkIndex(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=fn=>{try{fn();return false}catch(e){return true}};
 // Deterministic mock digest, not cryptographic evidence.
 const digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return ((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const D="a".repeat(64),B="b".repeat(40),bind={writerId:"writer",rootId:"root",journalFolderId:"journal"};
 function fixture(lane="DRIVE",twoPhase=false){
  const heads=new Map(),objects=new Map();let seq=0,attempt=0,pending=null;
  const reservation=twoPhase?{read:()=>pending,write:v=>{pending=JSON.parse(JSON.stringify(v));},clear:()=>{pending=null;}}:null;
  const io={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
  const open=()=>buildV6WorkIndex(S,io,bind,lane,reservation);
  return {heads,objects,open,select:(jobs,now=1000,d=D,rev=1,pub=false,init=true,cache=null)=>open().select(jobs,d,rev,pub,now,"attempt"+(++attempt),init,cache),finish:(s,r,pub=false,now=1001)=>open().finish(s,r,pub,now)};
 }
 const job=(id,v="1",pub=false)=>({lane:"DRIVE",sourceId:id,sourceVersion:v,representation:"RAW",autoRouteKey:"r",autoPath:"小說/Test/"+id+".txt",publicPlacementRequested:pub});
 const receipt=j=>({status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stage:{status:"PRIVATE_VERIFIED",currentSourceVerified:true,authority:"PRIVATE_STAGE_ONLY",sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,proposedPath:j.autoPath,sha256:D,bytes:3,objectId:"obj",destinationVersion:"1"}});
 let f=fixture(),jobs=Array.from({length:5276},(_,i)=>job("old"+i)),p=f.select(jobs);
 ok("5276 initial jobs recorded as backlog",p.stats.candidates===5276&&p.stats.newOrChanged===0);
 f.finish(p,receipt(p.job));
 let n=f.select([...jobs,job("newchapter")],1002);ok("new chapter ahead of thousands of old jobs",n.job.sourceId==="newchapter");
 f.finish(n,receipt(n.job),false,1003);
 let changed=jobs.map(j=>j.sourceId===p.job.sourceId?job(j.sourceId,"2"):j),q=f.select([...changed,job("newchapter")],1004);
 ok("changed source version preempts backlog",q.job.sourceId===p.job.sourceId&&q.job.sourceVersion==="2");
 f.finish(q,receipt(q.job),false,1005);
 let fair=f.select([...changed,job("newchapter"),job("latest")],1006);ok("fourth dispatch prevents backlog starvation",fair.job.sourceId!=="latest");
 f=fixture();let j=job("a");p=f.select([j]);ok("private exact stage recorded",f.finish(p,receipt(j)).status==="LAST_VERIFIED");
 ok("verified work not immediately repeated",f.select([j],1002).job===null);
 ok("verified work periodically rechecked",f.select([j],86401002).job.sourceId==="a");
 f=fixture();p=f.select([j]);ok("crashed dispatch retained across invocation",f.select([j],1001).job===null&&f.select([j],601001).job.sourceId==="a");
 ok("stale attempt cannot finish newer claim",fails(()=>f.finish(p,receipt(j))));
 f=fixture();p=f.select([j]);ok("wrong version never considered completed",f.finish(p,receipt(job("a","2"))).status==="REVIEW");
 f=fixture();j=job("a","1",true);p=f.select([j]);ok("disabled publication not complete",f.finish(p,receipt(j)).status==="REVIEW");
 f=fixture();p=f.select([j],1000,D,1,true);let rr=receipt(j);rr.status="REPRESENTATION_AT_ROUTE";rr.auditProof={sourceId:"a",version:"1",representation:"RAW",path:j.autoPath,sha256:D,bytes:3,blob:B,gitCommit:B,readbackVerified:true};
 ok("public route needs matching proof",f.finish(p,rr,true).status==="LAST_VERIFIED");
 ok("policy change invalidates scheduling hint",f.select([j],1002,"c".repeat(64),2,true).job.sourceId==="a");
 f=fixture();p=f.select([job("a")]);f.finish(p,receipt(p.job));ok("removed scope stops queued dispatch",f.select([],1002).job===null);
 f=fixture();ok("initialization explicit",fails(()=>f.select([job("a")],1000,D,1,false,false)));
 f=fixture();p=f.select([job("a")]);f.heads.delete("v6_work_index_drive");ok("lost pointer fails closed",fails(()=>f.select([job("a")])));
 f=fixture();ok("duplicate keys rejected",fails(()=>f.select([job("a"),job("a","2")])));
 f=fixture("MIRROR");const m={lane:"MIRROR",path:"小說/Test/a.txt",autoMirrorBlob:B,autoMirrorSize:3};p=f.select([m]);
 const mr={status:"REPRESENTATION_AT_ROUTE",auditProof:{sourceId:"obj",version:"1",representation:"DIRECT",path:m.path,blob:B,bytes:3,readbackVerified:true},placement:{receipt:{id:"obj",version:"1",path:m.path,blob:B,bytes:3,sha256:D,destinationReadbackVerified:true,destinationLocationVerified:true}}};
 ok("mirror exact readback recorded",f.finish(p,mr).status==="LAST_VERIFIED");
 ok("new Git blob invalidates previous version",f.select([{...m,autoMirrorBlob:"c".repeat(40)}],1002).job.autoMirrorBlob!==B);
 f=fixture("MIRROR");p=f.select([m]);ok("adjacent version not route success",f.finish(p,{status:"GIT_VERSION_AT_ADJACENT_DRIVE_PATH"}).status==="REVIEW");
 f=fixture();const explicit={lane:"DRIVE",sourceId:"a",representation:"RAW"};p=f.select([explicit]);ok("unversioned explicit job not marked verified",f.finish(p,receipt(job("a"))).status==="EXPLICIT_RECHECK");
 f=fixture("MIRROR");let scans=0;const request={head:B,maxBytes:1024,discover:()=>{scans++;return {jobs:[m],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:2}};}};
 p=f.select([],1000,D,1,false,true,request);f.finish(p,mr);
 let cached=f.select([],1002,D,1,false,true,request);ok("unchanged pinned head and policy reuse persistent plan",scans===1&&cached.stats.cacheHit&&cached.job===null&&cached.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW===2);
 cached=f.select([],1003,D,1,false,true,{...request,head:"c".repeat(40)});ok("head change requires new complete discovery",scans===2&&!cached.stats.cacheHit);
 cached=f.select([],1004,"d".repeat(64),2,false,true,{...request,head:"c".repeat(40)});ok("policy change invalidates pinned plan",scans===3&&!cached.stats.cacheHit&&cached.job!==null);
 cached=f.select([],21601005,"d".repeat(64),2,false,true,{...request,head:"c".repeat(40)});ok("periodic discovery refresh even with unchanged head",scans===4&&!cached.stats.cacheHit);
 ok("discovery failure not replaced with stale plan",fails(()=>f.select([],21601006,D,1,false,true,{...request,discover:()=>{throw Error("truncated");}})));
 f=fixture("DRIVE",true);j=job("a");p=f.select([j]);ok("Drive reconciliation creates only index not transfer",p.refreshed===true&&p.job===null);
 const count=f.objects.size;p=f.select([j],1002);ok("Drive dispatch writes no new Drive checkpoint",p.job.sourceId==="a"&&f.objects.size===count);
 ok("active property reservation blocks duplicate dispatch",fails(()=>f.select([j],1003)));
 ok("Drive completion persisted after transfer",f.finish(p,receipt(j),false,1004).status==="LAST_VERIFIED"&&f.objects.size>count);
 p=f.select([job("a","2")],1005);ok("Drive version change reconciled before new attempt",p.refreshed&&p.job===null);
 p=f.select([job("a","2")],1006);const oldAttempt=p;ok("Drive interruption keeps retryable reservation",fails(()=>f.select([job("a","2")],1007)));
 p=f.select([job("a","2")],601007);ok("Drive expired reservation can retry, old completion rejected",p.job.sourceVersion==="2"&&fails(()=>f.finish(oldAttempt,receipt(oldAttempt.job),false,601008)));
 f=fixture("DRIVE",true);f.select([job("a")]);p=f.select([job("a")],1001);f.finish(p,receipt(p.job),false,1002);ok("Drive removed scope never dispatched",f.select([],1003).refreshed&&f.select([],1004).job===null);
 return out;
}

function testV6PinnedManifestSession(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},heads=new Map(),objects=new Map();let seq=0,reads=[];
 const io={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="o"+(++seq);objects.set(id,v);return id},get:k=>{reads.push(k);return objects.get(k)}};
 const scope="session",store=S.build(io,scope);store.transaction(null,()=>({schema:1,scope,revision:0,rows:{doc:{version:1}},receipts:{}}));const original=store.loadHeader(),manifest=original.ptr.id;
 reads=[];store.withPinnedManifest(()=>{store.loadHeader();store.loadKeys(["doc"]);store.loadKeys(["doc"]);store.loadHeader()});
 ok("one manifest read per lock session but selected shard reads are never cached",reads.filter(k=>k===manifest).length===1&&reads.length===3);
 reads=[];store.withPinnedManifest(()=>store.loadHeader());ok("next lock session rereads immutable manifest",reads.length===1&&reads[0]===manifest);
 store.withPinnedManifest(()=>{const x=store.loadHeader();x.manifest.shards[0]={id:"fake",sha256:"a".repeat(64)};ok("external header mutation cannot alter internal pinned manifest",S.canonical(store.loadHeader().manifest)===S.canonical(original.manifest));});
 const pointer=io.head(scope);ok("changed pointer during session fails closed",fails(()=>store.withPinnedManifest(()=>{store.loadHeader();io.setHead(scope,{id:"other",sha256:"a".repeat(64)});store.loadKeys(["doc"])})));io.setHead(scope,pointer);
 let ref=original.manifest.shards.find(r=>JSON.parse(objects.get(r.id)).rows.doc),raw=objects.get(ref.id);
 ok("tampered selected shard after earlier successful read is still rejected",fails(()=>store.withPinnedManifest(()=>{store.loadKeys(["doc"]);objects.set(ref.id,"bad");store.loadKeys(["doc"])})));objects.set(ref.id,raw);
 ok("nested sessions refused",fails(()=>store.withPinnedManifest(()=>store.withPinnedManifest(()=>{}))));
 store.withPinnedManifest(()=>{store.loadHeader();const r=store.transactionKeys(0,["doc"],state=>{state.rows.doc.version=2;state.revision++;return state;});reads=[];ok("own verified commit advances trusted session head",store.loadHeader().state.revision===1&&store.loadKeys(["doc"]).state.rows.doc.version===2&&reads.length===1&&io.head(scope).id===r.pointer.id);});
 const now=io.head(scope),nowRaw=objects.get(now.id);objects.set(now.id,"corrupt");ok("manifest corruption across locks cannot use old cached header",fails(()=>store.withPinnedManifest(()=>store.loadHeader())));objects.set(now.id,nowRaw);
 ok("session exception does not poison next invocation",store.withPinnedManifest(()=>store.loadKeys(["doc"]).state.rows.doc.version)===2);
 const raceIO={...io,get:id=>{const v=io.get(id);if(id!==now.id)io.setHead(scope,pointer);return v;}},race=S.build(raceIO,scope);
 ok("mid-shard external pointer replacement rejected at read completion",fails(()=>race.withPinnedManifest(()=>race.loadKeys(["doc"]))));io.setHead(scope,now);
 return out;
}
function testV6WorkBatch(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);},raw=[0,255,13,10,228,184,173],H=digest(JSON.stringify(raw)),D="a".repeat(64),G="b".repeat(40),C="c".repeat(40),mime="text/plain",b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},t={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"transfer",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true};
 const path=id=>"小說/Test/"+id+".txt",folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false,version:"1"});
 const makeJobs=lane=>Array.from({length:4},(_,i)=>lane==="DRIVE"?{lane,sourceId:"doc"+i,sourceVersion:"1",representation:"RAW",autoRouteKey:"r",autoPath:path("doc"+i),publicPlacementRequested:false,privateApproved:true}:{lane,path:path("doc"+i),mime,autoMirrorBlob:G,autoMirrorSize:raw.length,privateMirrorApproved:true});
 function fixture(lane){
  const f={now:1000,heads:new Map(),objects:new Map(),raws:new Map(),items:{mirror:folder("mirror","小說","root"),p:folder("p","Test","mirror")},data:{},seq:0,alloc:0,attempt:0,pending:null,locked:false,jobs:makeJobs(lane),active:true,approved:true,head:C,policy:D,privateWrites:0,mirrorWrites:0,publicWrites:0,discoveries:0,reserves:0,steps:0,selected:[],settled:[],controls:0,breakAfter:null,failWriteAt:null,failReserveAt:null,sourceChangeAt:null,revokedAt:null,staleHeadAt:null,finishBlockedAt:null,forceDue:false};
  f.sources=Object.fromEntries(makeJobs("DRIVE").map(j=>[j.sourceId,{id:j.sourceId,version:"1",name:j.sourceId+".txt",mime,parents:["src"],trashed:false,ownedByMe:true,shared:false,canDownload:true,size:String(raw.length)}]));
  const storage={digest,lock:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(scope,v)=>{const id="obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  const reservation=lane==="DRIVE"?{read:()=>f.pending,write:v=>{f.pending=JSON.parse(JSON.stringify(v))},clear:()=>{f.pending=null}}:null;
  const queue=()=>buildV6WorkIndex(S,storage,b,lane,reservation);
  const cache=()=>lane==="MIRROR"?{head:f.head,maxBytes:1024,discover:()=>{f.discoveries++;return {jobs:f.jobs,reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:0}}}}:null;
  const select=ctx=>storage.lock(()=>queue().select(lane==="DRIVE"?f.jobs:[],f.policy,1,false,f.now,"attempt"+(++f.attempt),true,cache(),ctx?.seen||null));
  f.select=select;
  const pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
  if(lane==="DRIVE"){const first=select();if(!first.refreshed||first.job)throw Error("DRIVE_INDEX_REFRESH");}
  f.step=ctx=>{
   f.steps++;const picked=select(ctx);if(!picked.job)return {status:picked.refreshed?"WORK_INDEX_REFRESHED":"NO_DUE_WORK",overall:"PARTIAL"};
   const j=picked.job;ctx.selected(picked.key);f.selected.push(j.sourceId||j.path);
   let result;
   if(lane==="DRIVE"){
    const journal=buildV6TransferJournal(S,storage,t),io={lock:journal.lock,getJournal:journal.get,putJournal:journal.put,checkBinding:()=>true,control:id=>{f.controls++;return f.approved&&f.active?{privateApproved:true,revision:1,route:{status:"ROUTED",authority:"ROUTING_ONLY",path:path(id),representation:"RAW"}}:null;},meta:id=>({...f.sources[id]}),digestBytes:x=>digest(JSON.stringify(x)),digestText:digest,reserve:()=>{},readSource:m=>{if(f.selected.length===f.sourceChangeAt)f.sources[m.id].version="2";if(f.selected.length===f.revokedAt)f.approved=false;return raw.slice();},allocateId:()=>"raw"+(++f.alloc),readPrivate:id=>f.raws.get(id)||null,createPrivate:(j,bytes)=>{if(f.raws.has(j.objectId))throw Error("duplicate private write");f.privateWrites++;f.raws.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[t.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:t.writerId}},bytes:bytes.slice()});if(f.privateWrites===f.failWriteAt)throw Error("lost private response");}};
    result=pipe.driveStep({privateIO:io,privateBinding:t},{sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation});
   }else{
    const journal=buildV6PlacementJournal(S,storage,b),source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:f.head,blob:G,mode:"100644",path:j.path,sha256:H,bytes:raw.length,mime};
    const io={lock:journal.lock,rootMatches:id=>id==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:true,items:Object.values(f.items).filter(x=>x.parents[0]===p&&x.name===n)}),control:()=>{f.controls++;return f.approved&&f.active?{...source,privateMirrorApproved:true}:null;},readPinnedGit:()=>{if(f.selected.length===f.revokedAt)f.approved=false;if(f.selected.length===f.staleHeadAt)f.head="e".repeat(40);return {bytes:raw.slice()};},currentGitBlob:()=>f.head===source.commit?G:"f".repeat(40),digestBytes:x=>digest(JSON.stringify(x)),gitBlob:x=>digest(JSON.stringify(x))===H?G:"f".repeat(40),digestText:digest,readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:journal.get,putIntent:journal.put,allocateId:()=>"mirrorfile"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes,m)=>{if(f.items[j.objectId])throw Error("duplicate mirror write");f.mirrorWrites++;f.items[j.objectId]={id:j.objectId,name:j.name,parents:[j.parentId],mime:m,trashed:false,ownedByMe:true,shared:false,version:"1"};f.data[j.objectId]=bytes.slice();if(f.mirrorWrites===f.failWriteAt)throw Error("lost mirror response");},rememberMirrorPath:journal.rememberMirrorPath,mirrorPathKnown:journal.mirrorPathKnown,mirrorPathHistory:journal.mirrorPathHistory};
    result=pipe.githubStep({placementIO:io,mirrorBinding:b},source);
   }
   if(f.selected.length===f.finishBlockedAt)return {status:"WORK_BATCH_INPUT_CHANGED",overall:"PARTIAL"};
   const workIndex=storage.lock(()=>queue().finish(picked,result,false,++f.now));
   f.settled.push(j.sourceId||j.path);
   if(f.breakAfter===f.settled.length)f.active=false;
   return {...result,workIndex,discovery:{candidates:picked.stats.candidates}};
  };
  f.run=(limit=4)=>v6RunWorkBatch(lane,limit,{current:()=>f.active,reserve:()=>{if(++f.reserves===f.failReserveAt){const e=Error("quota");e.v5Deferred=true;e.retryAt=9000;throw e;}},step:f.step});
  f.queueRows=()=>S.build(storage,"v6_work_index_"+lane.toLowerCase()).load().state.rows;
  return f;
 }
 ok("batch opt-in is bounded and requires durable work index",v6WorkBatchLimit({},"DRIVE")===1&&v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:4},"DRIVE")===4&&v6WorkBatchLimit({workIndexEnabled:true,mirrorBatchSize:3},"MIRROR")===3&&v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:4,publicWritesEnabled:true},"DRIVE")===1&&[null,0,5,"2",2.5].every(n=>fails(()=>v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:n},"DRIVE")))&&fails(()=>v6WorkBatchLimit({driveBatchSize:2},"DRIVE")));
 let f=fixture("DRIVE"),r=f.run();
 ok("actual private transfer pipeline and durable queue settle four unique jobs",r.status==="WORK_BATCH_RECORDED"&&r.workBatch.verified===4&&r.workBatch.settled===4&&f.privateWrites===4&&f.raws.size===4&&new Set(f.selected).size===4&&f.pending===null);
 ok("private stage results persisted as current version evidence",Object.values(f.queueRows()).every(x=>x.status==="LAST_VERIFIED"&&x.evidence.kind==="PRIVATE_STAGE_LAST_VERIFIED"));
 r=f.run();ok("already verified due work not reissued immediately",r.workBatch.attempted===0&&r.workBatch.stop==="NO_DUE_WORK"&&f.privateWrites===4);
 f.now+=86400001;r=f.run();ok("private scheduled recheck reuses original durable IDs without creating again",r.workBatch.verified===4&&f.privateWrites===4&&f.alloc===4);
 f=fixture("DRIVE");f.failWriteAt=2;r=f.run();
 ok("lost second private create response stops batch and retains reservation",r.status==="WORK_BATCH_REVIEW_REQUIRED"&&r.workBatch.settled===1&&r.workBatch.attempted===2&&f.privateWrites===2&&f.pending!==null);
 const before=f.privateWrites;f.failWriteAt=null;f.now+=600001;r=f.run(4);ok("expired reservation recovers existing private object without duplicate publication",r.workBatch.verified===3&&f.privateWrites===before+2&&f.raws.size===4&&f.alloc===4&&f.pending===null);
 f=fixture("DRIVE");f.revokedAt=2;r=f.run();ok("revocation during second source read blocks create and later dispatch",r.status==="WRITE_RECHECK_REQUIRED"&&r.workBatch.attempted===2&&r.workBatch.settled===2&&r.workBatch.verified===1&&f.privateWrites===1);
 f=fixture("DRIVE");f.sourceChangeAt=2;r=f.run();ok("source version changes during second read stop private batch",r.status==="SOURCE_CHANGED_DURING_READ"&&r.workBatch.verified===1&&f.privateWrites===1&&f.selected.length===2);
 f=fixture("DRIVE");f.breakAfter=1;r=f.run();ok("live config revoked between jobs stops before new reserve or selection",r.status==="WORK_BATCH_INPUT_CHANGED"&&r.workBatch.settled===1&&f.steps===1&&f.reserves===1);
 f=fixture("DRIVE");f.failReserveAt=3;r=f.run();ok("budget exhausted before third job retains two settled receipts and cooldown",r.status==="WORK_BATCH_DEFERRED"&&r.retryAt===9000&&r.workBatch.settled===2&&f.privateWrites===2&&f.pending===null);
 f=fixture("DRIVE");f.finishBlockedAt=2;r=f.run();ok("verified bytes with unsettled queue attempt not counted as committed batch work",r.workBatch.stop==="UNSETTLED_ATTEMPT"&&r.workBatch.verified===1&&f.privateWrites===2&&f.pending!==null);
 f=fixture("DRIVE");f.jobs=[...f.jobs,{...f.jobs[0],sourceId:"newdoc",autoPath:path("newdoc")}];r=f.run();ok("Drive changed catalog reconciles separately without dispatch",r.status==="WORK_INDEX_REFRESHED"&&r.workBatch.attempted===0&&f.privateWrites===0);
 f=fixture("MIRROR");r=f.run();ok("actual mirror placement pipeline and durable queue settle four unique paths",r.workBatch.verified===4&&f.mirrorWrites===4&&f.alloc===4&&f.discoveries===1&&new Set(f.selected).size===4);
 ok("persistent mirror tree discovery reused through all four work steps",f.steps===4&&f.discoveries===1&&Object.values(f.queueRows()).every(x=>x.status==="LAST_VERIFIED"&&x.evidence.kind==="MIRROR_ROUTE_LAST_VERIFIED"));
 f.now+=86400001;r=f.run();ok("mirror recheck after expiry keeps exact objects and no duplicate writes",r.workBatch.verified===4&&f.mirrorWrites===4&&f.discoveries===2);
 f=fixture("MIRROR");f.failWriteAt=2;r=f.run();ok("ambiguous second mirror write stops and leaves durable pending row",r.status==="WORK_BATCH_REVIEW_REQUIRED"&&r.workBatch.verified===1&&f.mirrorWrites===2&&Object.values(f.queueRows()).some(x=>x.status==="ATTEMPT_PENDING"));
 f.failWriteAt=null;f.now+=600001;r=f.run();ok("mirror restart reads existing exact object, never duplicates lost response",r.workBatch.verified===3&&f.mirrorWrites===4&&f.alloc===4);
 f=fixture("MIRROR");f.staleHeadAt=2;r=f.run();ok("Git source advance during second mirror job stops before write",r.status==="SOURCE_ADVANCED"&&r.workBatch.verified===1&&f.mirrorWrites===1);
 f=fixture("MIRROR");f.revokedAt=2;r=f.run();ok("mirror approval revoked during read prevents second create",r.status==="WRITE_RECHECK_REQUIRED"&&r.workBatch.verified===1&&f.mirrorWrites===1);
 f=fixture("MIRROR");f.jobs=f.jobs.slice(0,1);r=f.run();ok("small due pool terminates instead of looping",r.workBatch.stop==="NO_DUE_WORK"&&r.workBatch.verified===1&&f.steps===2&&f.mirrorWrites===1);
 // Force a mock clock advance past the ordinary recheck interval. The
 // per-invocation exclusion must not remove the durable candidate row.
 f=fixture("MIRROR");f.jobs=f.jobs.slice(0,1);const step=f.step;f.step=ctx=>{const r=step(ctx);f.now+=86400001;return r;};r=f.run();ok("batch excludes already attempted key even if it becomes due again",r.workBatch.verified===1&&r.workBatch.attempted===1&&Object.keys(f.queueRows()).length===1&&f.mirrorWrites===1);
 ok("batch progress redacts private job identity and paths",!JSON.stringify(r.workBatch).includes("小說/")&&!JSON.stringify(r.workBatch).includes("doc0"));
 return out;
}

/* Explicit, disabled-project bootstrap. No source reads, Git writes, trigger
 * creation, folder creation, migration or production activation. */
function validateV6BootstrapConfig(c,inv,controls,writer){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),max=x=>Number.isSafeInteger(x)&&x>=1&&x<=20*1024*1024,eq=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 if(!c||c.bootstrapApproved!==true||c.isolated!==true||c.enabled!==false||c.publicWritesEnabled!==false||c.scheduleApproved!==false||c.writerId!==writer||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.lanes)||c.lanes.length!==1||c.lanes[0]!=="INVENTORY")throw Error("V6_BOOTSTRAP_DISABLED_CONFIG");
 const t=c.bindings?.transfer,p=c.bindings?.placement,g=c.bindings?.git;
 if(!id(writer)||!t||!p||!g||t.writerId!==writer||p.writerId!==writer||!id(t.rootId)||p.rootId!==t.rootId||t.scope!=="PRIVATE_ISOLATED"||t.approved!==true||p.isolated!==true||!max(t.maxBytes)||!max(p.maxBytes)||!max(g.maxBytes)||g.repository!=="Secileya/Novel"||g.branch!=="main"||g.enabled!==false||g.ownerApproved!==false||t.allowInitialize!==false||p.allowInitialize!==false)throw Error("V6_BOOTSTRAP_BINDINGS");
 if(!inv||inv.writerId!==writer||inv.rootId!==t.rootId||inv.ownerApproved!==true||inv.separateStorageConfirmed!==true||inv.mode!=="RULE_METADATA_ONLY"||!Number.isSafeInteger(inv.pageSize)||inv.pageSize<1||inv.pageSize>1000||!eq(inv.v6TransferBinding,t)||!eq(inv.v6PlacementBinding,p)||inv.v6NativeBinding||inv.v6NativeEvidenceBinding||inv.v6ReadingBinding||inv.verifiedArtifactBindings||inv.publishPrivateReportApproved===true)throw Error("V6_BOOTSTRAP_INVENTORY");
 const anchor=p.anchor;
 if(!Array.isArray(anchor)||!anchor.length||anchor.length>24||anchor.some(x=>!x||!id(x.id)||typeof x.name!=="string"||!x.name||x.name==="."||x.name===".."||x.name.includes(String.fromCharCode(92))||x.name.includes("/"))||anchor[anchor.length-1].id!==p.mirrorId||anchor[anchor.length-1].name!=="小說")throw Error("V6_BOOTSTRAP_ANCHOR");
 const folders=[t.folderId,t.journalFolderId,p.journalFolderId,inv.folderId],fixed=["jobs","route","scope"];
 if(!controls||fixed.some(k=>!controls[k]||controls[k].writerId!==writer||!id(controls[k].fileId)))throw Error("V6_BOOTSTRAP_CONTROLS");
 const controlFolders=fixed.map(k=>k==="route"?controls[k].controlFolderId:controls[k].folderId),controlFiles=fixed.map(k=>controls[k].fileId);
 if(!id(controlFolders[0])||controlFolders.some(k=>k!==controlFolders[0]))throw Error("V6_BOOTSTRAP_CONTROL_FOLDER");
 const all=[t.rootId,...anchor.map(x=>x.id),...folders,controlFolders[0],...controlFiles];
 if(all.some(x=>!id(x))||new Set(all).size!==all.length)throw Error("V6_BOOTSTRAP_ID_COLLISION");
 for(const k of fixed){const j=controls[k];if(j.folderId!==controlFolders[0]||j.ownerApproved!==true||!Number.isSafeInteger(j.bytes)||j.bytes<2||j.bytes>1024*1024||!/^[a-f0-9]{64}$/.test(j.digest||""))throw Error("V6_BOOTSTRAP_FIXED_CONTROL_BINDING");}
 return {t,p,g,inv,controlFolder:controlFolders[0],controlFiles,folders,anchor};
}
function createV6Bootstrap(env){
 const phases=["LAYOUT","TRANSFER","PLACEMENT","ROUTE","SCOPE","JOBS","INVENTORY_BINDING","VERIFY"];
 function step(input){
  const v=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_BOOTSTRAP_DIGEST");
  let state=env.read();
  if(!state){
   if(!env.fresh())throw Error("V6_BOOTSTRAP_EXISTING_STATE");
   state={schema:1,pin,next:0};env.write(state);
  }
  if(state.schema!==1||state.pin!==pin||!Number.isSafeInteger(state.next)||state.next<0||state.next>phases.length)throw Error("V6_BOOTSTRAP_STATE_CHANGED");
  if(state.next===phases.length){
   env.run("VERIFY",v);
   return {status:"BOOTSTRAP_PRIVATE_READY",overall:"PARTIAL",completed:state.next,total:phases.length,activated:false};
  }
  const phase=phases[state.next];env.run(phase,v);
  if(env.digest(env.current())!==pin||env.read()?.next!==state.next||env.read()?.pin!==pin)throw Error("V6_BOOTSTRAP_RACE");
  state={...state,next:state.next+1};env.write(state);
  return {status:state.next===phases.length?"BOOTSTRAP_PRIVATE_READY":"BOOTSTRAP_PROGRESS",overall:"PARTIAL",phase,completed:state.next,total:phases.length,activated:false};
 }
 return {step};
}
function novelV6BootstrapStep(){
 const props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),key="NOVEL_V6_BOOTSTRAP_PROGRESS";
 const names={jobs:"NOVEL_V6_RUNTIME_JOBS_BINDING",route:"NOVEL_V6_ROUTE_TABLE_BINDING",scope:"NOVEL_V6_SCOPE_POLICY_BINDING"};
 const readJSON=k=>JSON.parse(props.getProperty(k)||"null");
 const current=()=>({config:readJSON("NOVEL_V6_RUNTIME_CONFIG"),inventory:readJSON("NOVEL_RULE_INVENTORY_CONFIG"),controls:Object.fromEntries(Object.entries(names).map(([k,n])=>[k,readJSON(n)]))});
 const input=current(),digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,NovelV5Store.canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
 const validate=x=>validateV6BootstrapConfig(x.config,x.inventory,x.controls,writer);
 const v=validate(input);
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length)throw Error("V6_BOOTSTRAP_PROJECT_NOT_IDLE");
 const retry="NOVEL_V6_BOOTSTRAP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:0,drive:100,blob:40});
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_BOOTSTRAP_BUSY");
 let held=true;
 function meta(id){return novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));}
 function folder(id,parent,name,empty){
  const m=meta(id),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&JSON.stringify(m.parents)!==JSON.stringify([parent])||name&&m.name!==name||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_BOOTSTRAP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_BOOTSTRAP_FOLDER_NOT_EMPTY");}
 }
 const io=f=>novelV5PrivateIO_(f,writer);
 const scopes={TRANSFER:["v6_transfer_journal","v6_transfer_binding"],PLACEMENT:["v6_placement_intents","v6_placement_binding"]};
 function journal(phase){
  const b=phase==="TRANSFER"?v.t:v.p,f=b.journalFolderId,base=io(f),[scope,seal]=scopes[phase];
  folder(f,b.rootId,null,false);
  const head=base.head(scope),binding=base.head(seal);
  if(!head&&!binding)folder(f,b.rootId,null,true);
  else if(!head||!binding)throw Error("V6_BOOTSTRAP_JOURNAL_PARTIAL");
  // The outer script lock already guards all state; avoid nested ScriptLock.
  const local={...base,lock:fn=>{if(!held)throw Error("V6_BOOTSTRAP_LOCK");return fn();}};
  const j=phase==="TRANSFER"?buildV6TransferJournal(NovelV5Store,local,{...b,allowInitialize:!head}):buildV6PlacementJournal(NovelV5Store,local,{...b,allowInitialize:!head});
  j.lock(()=>{});
 }
 function run(phase){
  if(!held||digest(current())!==digest(input)||ScriptApp.getProjectTriggers().length)throw Error("V6_BOOTSTRAP_RACE");
  if(phase==="LAYOUT"){
   if(meta("root").id!==v.t.rootId)throw Error("V6_BOOTSTRAP_ROOT");
   for(const f of v.folders)folder(f,v.t.rootId,null,true);
   folder(v.controlFolder,v.t.rootId,null,false);
   let parent=v.t.rootId;for(const a of v.anchor){folder(a.id,parent,a.name,a.id===v.p.mirrorId);parent=a.id;}
  }else if(phase==="TRANSFER"||phase==="PLACEMENT")journal(phase);
  else if(phase==="ROUTE"){
   const fixed=novelV6FixedControl_(names.route,budget,()=>held);if(!fixed||!Array.isArray(fixed.rules)||fixed.rules.length)throw Error("V6_BOOTSTRAP_EMPTY_ROUTE_REQUIRED");
   createRuleCore().validate(fixed);
   const r=novelV6ReadRouteTable_(()=>held,!props.getProperty("NOVEL_V6_ROUTE_TABLE_SEAL"));if(r.table.rules.length||r.seal.digest!==fixed.digest)throw Error("V6_BOOTSTRAP_ROUTE_CHANGED");
  }
  else if(phase==="SCOPE"){
   const fixed=novelV6FixedControl_(names.scope,budget,()=>held);if(!fixed||!Array.isArray(fixed.rules)||fixed.rules.length)throw Error("V6_BOOTSTRAP_EMPTY_SCOPE_REQUIRED");
   createV6ScopeAuthority().validate(fixed);
   const r=novelV6ReadScopePolicy_(()=>held,!props.getProperty("NOVEL_V6_PUBLIC_SCOPE_SEAL"));if(r.policy.rules.length||r.seal.digest!==fixed.digest)throw Error("V6_BOOTSTRAP_SCOPE_CHANGED");
  }
  else if(phase==="JOBS"){
   const j=novelV6FixedControl_(names.jobs,budget,()=>held);if(!j||j.schema!==1||j.ownerApproved!==true||!Number.isSafeInteger(j.revision)||j.revision<1||!Array.isArray(j.jobs)||j.jobs.length||j.autoDrive!==undefined||j.autoMirror!==undefined)throw Error("V6_BOOTSTRAP_EMPTY_JOBS_REQUIRED");
  }else if(phase==="INVENTORY_BINDING"){
   folder(v.inv.folderId,v.t.rootId,null,true);
   const c=nsRuleInventoryConfig_(),k="NOVEL_RULE_INVENTORY_STORAGE_BINDING",prior=props.getProperty(k);
   if(prior&&prior!==c.storageSeal||props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"))throw Error("V6_BOOTSTRAP_INVENTORY_EXISTING");
   nsV6InventoryArtifactView_(c.cfg,false);props.setProperty(k,c.storageSeal);if(props.getProperty(k)!==c.storageSeal)throw Error("V6_BOOTSTRAP_INVENTORY_SEAL");
  }else if(phase==="VERIFY"){
   if(meta("root").id!==v.t.rootId)throw Error("V6_BOOTSTRAP_ROOT");
   const c=nsRuleInventoryConfig_();if(props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_BOOTSTRAP_INVENTORY_SEAL");
   const artifact=nsV6InventoryArtifactView_(c.cfg,false);if(!artifact.verified.transfer||!artifact.verified.placement)throw Error("V6_BOOTSTRAP_JOURNAL_VERIFY");
   const route=novelV6ReadRouteTable_(()=>held,false),scope=novelV6ReadScopePolicy_(()=>held,false);
   if(route.table.rules.length||scope.policy.rules.length||route.seal.digest!==input.controls.route.digest||scope.seal.digest!==input.controls.scope.digest)throw Error("V6_BOOTSTRAP_POLICY_NOT_EMPTY_OR_CHANGED");
   const jobs=novelV6FixedControl_(names.jobs,budget,()=>held);if(!jobs||!Array.isArray(jobs.jobs)||jobs.jobs.length||jobs.autoDrive!==undefined||jobs.autoMirror!==undefined)throw Error("V6_BOOTSTRAP_JOBS_NOT_EMPTY");
   if(props.getProperty("NOVEL_V6_RUNTIME_HEALTH")||props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"))throw Error("V6_BOOTSTRAP_RUNTIME_ALREADY_STARTED");
  }else throw Error("V6_BOOTSTRAP_PHASE");
 }
 novelV5ActiveBudget_=budget;
 try{
  const env={validate,digest,current,read:()=>readJSON(key),write:x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_BOOTSTRAP_PROGRESS_READBACK");},fresh:()=>!props.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&!props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")&&!props.getProperty("NOVEL_V6_ROUTE_TABLE_SEAL")&&!props.getProperty("NOVEL_V6_PUBLIC_SCOPE_SEAL")&&!Object.values(scopes).flat().some(k=>props.getProperty("NOVEL_V5_HEAD_"+k))&&!props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"),run};
  return createV6Bootstrap(env).step(input);
 }catch(e){return {status:e?.v5Deferred?"BOOTSTRAP_DEFERRED":"BOOTSTRAP_REVIEW_REQUIRED",reason:e?.v5Deferred?"PROVIDER_BUDGET_OR_COOLDOWN":/^V6_BOOTSTRAP_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_SETUP_REVIEW",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6Bootstrap(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},writer="writer";
 const t={writerId:writer,rootId:"root",folderId:"raw",journalFolderId:"transfer",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId:"root",folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},controls={jobs:{writerId:writer,fileId:"jobs",folderId:"control",bytes:2,digest:"a".repeat(64),ownerApproved:true},route:{writerId:writer,fileId:"route",controlFolderId:"control",folderId:"control",bytes:2,digest:"b".repeat(64),ownerApproved:true},scope:{writerId:writer,fileId:"scope",folderId:"control",bytes:2,digest:"c".repeat(64),ownerApproved:true}},input={config,inventory,controls};
 const validate=x=>validateV6BootstrapConfig(x.config,x.inventory,x.controls,writer);
 ok("disabled isolated bootstrap configuration accepted",validate(input).folders.length===4);
 ok("enabled runtime rejected",fails(()=>validate({...input,config:{...config,enabled:true}})));
 ok("public writes rejected",fails(()=>validate({...input,config:{...config,publicWritesEnabled:true}})));
 ok("trigger installation approval rejected",fails(()=>validate({...input,config:{...config,scheduleApproved:true}})));
 ok("wrong writer rejected",fails(()=>validateV6BootstrapConfig(config,inventory,controls,"wrong")));
 ok("storage collision rejected",fails(()=>validate({...input,inventory:{...inventory,folderId:"raw"}})));
 ok("inventory binding must be identical",fails(()=>validate({...input,inventory:{...inventory,v6TransferBinding:{...t,maxBytes:99}}})));
 ok("distinct control files required",fails(()=>validate({...input,controls:{...controls,scope:{...controls.scope,fileId:"jobs"}}})));
 ok("all initial control files pinned to exact bytes",fails(()=>validate({...input,controls:{...controls,route:{...controls.route,digest:null}}})));
 ok("route control parent aliases must agree",fails(()=>validate({...input,controls:{...controls,route:{...controls.route,folderId:"else"}}})));
 ok("native lane bootstrap cannot assume existing seals",fails(()=>validate({...input,inventory:{...inventory,v6NativeBinding:{}}})));
 ok("bootstrap cannot authorize Git writes",fails(()=>validate({...input,config:{...config,bindings:{...config.bindings,git:{...g,enabled:true}}}})));
 ok("journal normal runtime cannot auto initialize",fails(()=>validate({...input,config:{...config,bindings:{...config.bindings,transfer:{...t,allowInitialize:true}}}})));
 const hash=x=>NovelV5Store.canonical(x)===NovelV5Store.canonical(input)?"a".repeat(64):"b".repeat(64);
 function fixture(){let f={state:null,fresh:true,input,ran:[],failure:null};f.env={validate,digest:hash,current:()=>f.input,read:()=>f.state,write:s=>{f.state=JSON.parse(JSON.stringify(s));},fresh:()=>f.fresh,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("simulated");}};f.step=()=>createV6Bootstrap(f.env).step(f.input);return f;}
 let f=fixture();let first=f.step();ok("one phase per invocation no activation",first.phase==="LAYOUT"&&first.completed===1&&!first.activated);
 for(let i=1;i<8;i++)f.step();ok("ordered journal before inventory bootstrap",f.ran.join(",")==="LAYOUT,TRANSFER,PLACEMENT,ROUTE,SCOPE,JOBS,INVENTORY_BINDING,VERIFY");
 ok("completed setup rechecks without reinitializing",f.step().status==="BOOTSTRAP_PRIVATE_READY"&&f.ran.filter(k=>k==="TRANSFER").length===1);
 f=fixture();f.fresh=false;ok("existing state requires recovery not new bootstrap",fails(()=>f.step())&&f.ran.length===0);
 f=fixture();f.step();f.failure="TRANSFER";ok("failed phase leaves progress unchanged",fails(()=>f.step())&&f.state.next===1);f.failure=null;ok("same phase can resume after interruption",f.step().phase==="TRANSFER");
 f=fixture();f.step();f.input={...input,config:{...config,revision:2}};ok("configuration mutation stops pinned bootstrap",fails(()=>f.step())&&f.state.next===1);
 f=fixture();f.env.run=()=>{f.input={...input,config:{...config,revision:2}};};ok("midphase config mutation does not advance progress",fails(()=>f.step())&&f.state.next===0);
 return out;
}

/* Actual provider acceptance entry. The owner supplies only the fixed synthetic
 * fixture inside the already excluded control folder. Never publishes. */
var V6_PRIVATE_FIXTURE_TEXT="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE_V1\n";
function verifyV6SyntheticFixture(m,b,expected,ownerOnly){
 if(!b||b.ownerApproved!==true||typeof b.fileId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(b.fileId)||!m||m.id!==b.fileId||m.name!=="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt"||m.mimeType!=="text/plain"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!Number.isSafeInteger(expected.bytes)||String(m.size)!==String(expected.bytes)||!/^[a-f0-9]{64}$/.test(expected.sha256||"")||m.sha256Checksum!==expected.sha256||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||m.capabilities?.canDownload!==true||ownerOnly!==true)throw Error("V6_SYNTHETIC_FIXTURE_REVIEW");
 return m.version;
}
function verifyV6SyntheticResult(r,sourceId,version,expected){
 const s=r?.stage;
 if(r?.status!=="UNCLASSIFIED_PRIVATE_PRESERVED"||r.auditProof||r.placement||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_UNCLASSIFIED_ONLY"||s.currentSourceVerified!==true||s.sourceId!==sourceId||s.sourceVersion!==version||s.representation!=="RAW"||s.sha256!==expected.sha256||s.bytes!==expected.bytes||s.destinationLocationVerified!==false||!s.objectId||s.objectId===sourceId||!/^[0-9]{1,40}$/.test(s.destinationVersion||"")||!/^[a-f0-9]{64}$/.test(s.key||""))throw Error("V6_SYNTHETIC_RESULT_REVIEW");
 return s;
}
function novelV6SyntheticPrivateAcceptance(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId();
 const cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),controls={jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")};
 const v=validateV6BootstrapConfig(cfg,inv,controls,writer),key="NOVEL_V6_SYNTHETIC_FIXTURE_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null"),state=read("NOVEL_V6_BOOTSTRAP_PROGRESS");
 const dg=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=x=>Utilities.newBlob(x,"text/plain").getBytes(),pin=dg(encode(NovelV5Store.canonical({config:cfg,inventory:inv,controls})));
 if(!state||state.schema!==1||state.next!==8||state.pin!==pin||!b||b.writerId!==writer||b.folderId!==v.controlFolder||v.controlFiles.includes(b.fileId)||b.ownerApproved!==true||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)throw Error("V6_SYNTHETIC_SETUP_REQUIRED");
 const expectedBytes=encode(V6_PRIVATE_FIXTURE_TEXT),expected={bytes:expectedBytes.length,sha256:dg(expectedBytes)},retry="NOVEL_V6_SYNTHETIC_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:100,drive:100,blob:40});
 const exact=bytes=>bytes.length===expectedBytes.length&&Array.from(bytes).every((x,i)=>(x&255)===(expectedBytes[i]&255));
 function guard(){
  if(props.getProperty(key)!==raw||ScriptApp.getProjectTriggers().length||dg(encode(NovelV5Store.canonical({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}})))!==pin)throw Error("V6_SYNTHETIC_CONFIG_CHANGED");
  const fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,capabilities(canDownload)";
  const folder=novelV5Call_("drive",()=>Drive.Files.get(b.folderId,{fields,supportsAllDrives:true})),ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  if(!folder||folder.id!==b.folderId||folder.mimeType!=="application/vnd.google-apps.folder"||folder.ownedByMe!==true||folder.shared!==false||folder.trashed!==false||folder.driveId||JSON.stringify(folder.parents)!==JSON.stringify([v.t.rootId])||!ownerOnly(b.folderId))throw Error("V6_SYNTHETIC_CONTROL_FOLDER");
  const m=novelV5Call_("drive",()=>Drive.Files.get(b.fileId,{fields,supportsAllDrives:true}));return verifyV6SyntheticFixture(m,b,expected,ownerOnly(b.fileId));
 }
 novelV5ActiveBudget_=budget;
 try{
  const version=guard(),j=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(v.t.journalFolderId,writer),v.t);
  const base=novelV6GasPrivateIO_({read:id=>id===b.fileId&&guard()===version?{privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:b.folderId}:null},j,budget);
  const io={...base,readSource:(m,r,bind)=>{if(m.id!==b.fileId||m.version!==version||guard()!==version)throw Error("V6_SYNTHETIC_SOURCE_CHANGED");const bytes=base.readSource(m,r,bind);if(!exact(bytes)||guard()!==version)throw Error("V6_SYNTHETIC_BYTES_CHANGED");return bytes;}};
  const pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
  const result=pipe.driveStep({privateIO:io,privateBinding:v.t},{sourceId:b.fileId,sourceVersion:version,representation:"RAW",privateOnly:true}),receipt=verifyV6SyntheticResult(result,b.fileId,version,expected);
  return j.lock(()=>{
   const saved=j.get(receipt.key),obj=base.readPrivate(receipt.objectId,v.t);
   if(!saved||saved.status!=="PRIVATE_VERIFIED"||saved.objectId!==receipt.objectId||saved.destinationVersion!==receipt.destinationVersion||saved.sha256!==expected.sha256||!obj||obj.meta.version!==receipt.destinationVersion||obj.meta.id!==receipt.objectId||obj.meta.appProperties?.novelV6Intent!==receipt.key||obj.meta.appProperties?.novelV6Writer!==writer||!exact(obj.bytes)||guard()!==version)throw Error("V6_SYNTHETIC_INDEPENDENT_READBACK");
   const evidenceKey="NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE",old=read(evidenceKey),next={pin,sourceId:b.fileId,version,key:receipt.key,objectId:receipt.objectId,destinationVersion:receipt.destinationVersion,sha256:expected.sha256,bytes:expected.bytes};
   if(old&&NovelV5Store.canonical(old)!==NovelV5Store.canonical(next))throw Error("V6_SYNTHETIC_EVIDENCE_CHANGED");
   props.setProperty(evidenceKey,JSON.stringify(next));if(NovelV5Store.canonical(read(evidenceKey))!==NovelV5Store.canonical(next))throw Error("V6_SYNTHETIC_EVIDENCE_READBACK");
   return {status:old?"SYNTHETIC_PRIVATE_REPEAT_VERIFIED":"SYNTHETIC_PRIVATE_FIRST_VERIFIED",overall:"PARTIAL",bytes:expected.bytes,sourceUnchanged:true,privateReadbackVerified:true,sameRecordedObject:!!old,publicWrites:false,activated:false};
  });
 }catch(e){return {status:e?.v5Deferred?"SYNTHETIC_PRIVATE_DEFERRED":"SYNTHETIC_PRIVATE_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6SyntheticAcceptanceGuards(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},sha="a".repeat(64),expected={sha256:sha,bytes:V6_PRIVATE_FIXTURE_TEXT.length},b={fileId:"fixture",folderId:"control",ownerApproved:true},m={id:"fixture",name:"NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt",mimeType:"text/plain",ownedByMe:true,shared:false,trashed:false,parents:["control"],version:"1",size:String(expected.bytes),sha256Checksum:sha,capabilities:{canDownload:true}};
 ok("exact synthetic fixture metadata accepted",verifyV6SyntheticFixture(m,b,expected,true)==="1");
 ok("unapproved fixture rejected",fails(()=>verifyV6SyntheticFixture(m,{...b,ownerApproved:false},expected,true)));
 ok("different source id or name rejected",fails(()=>verifyV6SyntheticFixture({...m,id:"other"},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,name:"小說.txt"},b,expected,true)));
 ok("changed bytes or missing provider checksum rejected",fails(()=>verifyV6SyntheticFixture({...m,sha256Checksum:"b".repeat(64)},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,sha256Checksum:undefined},b,expected,true)));
 ok("shared or moved fixture rejected",fails(()=>verifyV6SyntheticFixture({...m,shared:true},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,parents:["other"]},b,expected,true)));
 ok("owner-only permissions required",fails(()=>verifyV6SyntheticFixture(m,b,expected,false)));
 const stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_UNCLASSIFIED_ONLY",currentSourceVerified:true,sourceId:"fixture",sourceVersion:"1",representation:"RAW",sha256:sha,bytes:expected.bytes,destinationLocationVerified:false,objectId:"copy",destinationVersion:"1",key:sha},r={status:"UNCLASSIFIED_PRIVATE_PRESERVED",stage};
 ok("exact private preservation receipt accepted",verifyV6SyntheticResult(r,"fixture","1",expected).objectId==="copy");
 ok("public or ordinary placement proof rejected",fails(()=>verifyV6SyntheticResult({...r,auditProof:{}}, "fixture","1",expected)));
 ok("source changed during transfer rejected",fails(()=>verifyV6SyntheticResult({...r,stage:{...stage,currentSourceVerified:false}},"fixture","1",expected)));
 ok("wrong saved hash rejected",fails(()=>verifyV6SyntheticResult({...r,stage:{...stage,sha256:"b".repeat(64)}},"fixture","1",expected)));
 return out;
}

/* Native scheduling is private-only, independent of the public Drive lane.
 * Journal records are historical hints for work selection, never proof of
 * present completeness. Each selected engine independently rechecks source.
 */
function validateV6NativeBindings(cfg,inv,excluded,writer){
 const b=cfg?.bindings,n=b?.native,e=b?.nativeEvidence,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),eq=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y);
 if(!b||!b.transfer||!b.placement||!inv||cfg.writerId!==writer||cfg.isolated!==true||inv.writerId!==writer||inv.rootId!==b.transfer.rootId||!eq(inv.v6TransferBinding,b.transfer)||!eq(inv.v6PlacementBinding,b.placement)||!eq(inv.v6NativeBinding,n)||!eq(inv.v6NativeEvidenceBinding,e))throw Error("V6_NATIVE_RUNTIME_BINDINGS");
 const root=inv.rootId;
 for(const x of [n,e])if(!x||x.writerId!==writer||x.rootId!==root||x.scope!=="PRIVATE_ISOLATED"||x.approved!==true||x.allowInitialize!==false||!id(x.folderId)||!id(x.journalFolderId)||!Number.isSafeInteger(x.maxBytes)||x.maxBytes<1||x.maxBytes>8*1024*1024)throw Error("V6_NATIVE_RUNTIME_PRIVATE_BINDING");
 const ids=[n.folderId,n.journalFolderId,e.folderId,e.journalFolderId],base=[root,b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId,...(b.placement.anchor||[]).map(x=>x.id),...excluded];
 if(new Set(ids).size!==4||ids.some(x=>base.includes(x)))throw Error("V6_NATIVE_RUNTIME_COLLISION");
 return {native:n,evidence:e};
}
function v6NativeSourcePolicy(table,routes){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),flags=x=>typeof x.captureImages==="boolean"&&typeof x.captureRevisionExports==="boolean",exact=table.nativeSources===undefined?[]:table.nativeSources,auto=table.autoNative===undefined?[]:table.autoNative,seen=new Set(),keys=new Set();
 if(!Array.isArray(exact)||exact.length>10000||!Array.isArray(auto)||auto.length>1000)throw Error("V6_NATIVE_SOURCE_POLICY");
 for(const x of exact){
  if(!x||!id(x.sourceId)||seen.has(x.sourceId)||typeof x.privateApproved!=="boolean"||x.privateApproved===true&&(!id(x.sourceParentId)||typeof x.sourceName!=="string"||!x.sourceName||!flags(x)))throw Error("V6_NATIVE_SOURCE_RULE");
  seen.add(x.sourceId);
 }
 for(const x of auto){
  if(!x||typeof x.routeKey!=="string"||keys.has(x.routeKey)||x.privateApproved!==true||!flags(x)||!routes||x.routeRevision!==routes.revision||!routes.rules.some(r=>r.key===x.routeKey))throw Error("V6_NATIVE_AUTO_RULE");
  keys.add(x.routeKey);
 }
 return {exact,auto};
}
function v6NativeDiscover(core,format,table,snapshot,routes,excluded){
 const p=v6NativeSourcePolicy(table,routes),jobs=p.exact.filter(x=>x.privateApproved===true).map(x=>({...x,lane:"NATIVE"})),explicit=new Set(p.exact.map(x=>x.sourceId));
 if(p.auto.length){
  const policies=p.auto.map(x=>({routeKey:x.routeKey,routeRevision:x.routeRevision,privateApproved:true,publicPlacementRequested:false,representations:["NATIVE_TEXT"]}));
  const d=v6AutomaticDriveJobs(core,format,snapshot,routes,policies,excluded);
  for(const x of d.jobs){if(explicit.has(x.sourceId))continue;const grant=p.auto.find(g=>g.routeKey===x.autoRouteKey);jobs.push({lane:"NATIVE",sourceId:x.sourceId,sourceVersion:x.sourceVersion,sourceName:x.sourceName,sourceParentId:x.sourceParentId,privateApproved:true,autoRouteKey:x.autoRouteKey,autoRouteRevision:x.autoRouteRevision,captureImages:grant.captureImages,captureRevisionExports:grant.captureRevisionExports});}
 }
 if(jobs.length>100000)throw Error("V6_NATIVE_JOB_LIMIT");
 return jobs;
}
function v6NativeSourceCursor(jobs,prior,digest){
 const by=new Map();for(const j of jobs){if(by.has(j.sourceId))throw Error("V6_NATIVE_DUPLICATE_SOURCE");by.set(j.sourceId,j);}
 const keys=[...by.keys()].sort();if(!keys.length)return null;
 const valid=prior&&prior.digest===digest&&Number.isSafeInteger(prior.round)&&prior.round>=0&&typeof prior.last==="string",next=valid?keys.find(k=>k>prior.last):keys[0],key=next||keys[0],round=valid?prior.round+(next?0:1):0;
 if(!Number.isSafeInteger(round))throw Error("V6_NATIVE_CURSOR");
 return {job:by.get(key),cursor:{digest,last:key,round}};
}
function v6NativeEvidenceKey(digest,b,sourceId,sourceVersion,kind,item=""){
 const k=digest(v6NativeCanonical(["V6_NATIVE_EVIDENCE",b.writerId,b.rootId,b.folderId,sourceId,sourceVersion,kind,item]));
 if(!/^[a-f0-9]{64}$/.test(k))throw Error("V6_NATIVE_TASK_KEY");return k;
}
function v6NativeTaskPlan(digest,b,job,version,structure,index){
 const key=(kind,item="")=>v6NativeEvidenceKey(digest,b,job.sourceId,version,kind,item),tasks=[{kind:"COPY"},{kind:"STRUCTURE",key:key("STRUCTURE")},{kind:"REVISION_INDEX",key:key("REVISION_INDEX")}],valid=(r,kind)=>r&&r.phase==="VERIFIED"&&r.sourceId===job.sourceId&&r.sourceVersion===version&&r.kind===kind&&r.key===key(kind);
 const str=valid(structure,"STRUCTURE")?structure.summary:null,ri=valid(index,"REVISION_INDEX")?index.summary:null;
 function add(items,kind,check){
  if(!Array.isArray(items)||new Set(items).size!==items.length||items.some(x=>!check(x)))throw Error("V6_NATIVE_TASK_MANIFEST");
  if(tasks.length+items.length>1024)throw Error("V6_NATIVE_TASK_LIMIT");
  for(const x of items.slice().sort())tasks.push({kind,key:key(kind,x),...(kind==="IMAGE"?{locator:x}:{revisionId:x})});
 }
 if(job.captureImages===true&&str)add(str.imageLocators,"IMAGE",x=>typeof x==="string"&&x.length>0&&x.length<=4096);
 if(job.captureRevisionExports===true&&ri&&ri.apiPagesComplete===true&&ri.providerHistoryMayBeIncomplete===true)add(ri.revisionIds,"REVISION_DOCX",x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x));
 return tasks;
}
function v6NativeChooseTask(tasks,receipts,copy,round){
 if(!Array.isArray(tasks)||!tasks.length||!Array.isArray(receipts)||receipts.length!==tasks.length-1||!Number.isSafeInteger(round)||round<0)throw Error("V6_NATIVE_TASK_SELECTION");
 const pending=tasks.filter((t,i)=>i===0?copy?.phase!=="COPY_OBSERVED":receipts[i-1]?.phase!=="VERIFIED");
 // Keep visiting observed copies and evidence as well; no completion flag.
 if(!pending.length)return tasks[round%tasks.length];
 const fair=round%4===3,pool=fair?tasks:pending,ordinal=fair?Math.floor(round/4):round-Math.floor(round/4);
 return pool[ordinal%pool.length];
}
function novelV6NativeLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y),writer=ScriptApp.getScriptId(),b=cfg.bindings,name="NOVEL_V6_RUNTIME_JOBS_BINDING",inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 const otherIds=[];
 for(const k of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const x=read(k);if(x)otherIds.push(...[x.fileId,x.folderId,x.controlFolderId].filter(Boolean));}
 if(inv?.v6ReadingBinding)otherIds.push(inv.v6ReadingBinding.folderId,inv.v6ReadingBinding.journalFolderId);
 const bind=validateV6NativeBindings(cfg,inv,otherIds,writer),setup=read("NOVEL_V6_NATIVE_SETUP_PROGRESS");
 if(!setup||setup.schema!==1||setup.next!==4||!same(setup.bindings,bind))return out("NATIVE_SETUP_REQUIRED");
 let held=false,view=null;
 const excluded=v6RuntimeExcludedIds(b,inv,props),cursorKey="NOVEL_V6_NATIVE_CURSOR";
 const selected=atomic(()=>{held=true;try{
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs))throw Error("V6_NATIVE_CONTROL");
  let routes=null,snapshot=null;
  if(Array.isArray(table.autoNative)&&table.autoNative.length){
   routes=novelV6ReadRouteTable_(()=>held,false).table;snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement);view=snapshot.artifactView;
  }else view=nsV6InventoryArtifactView_(inv,true).artifactView;
  const jobs=v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),table,snapshot,routes,excluded),p=v6NativeSourceCursor(jobs,read(cursorKey),table.digest);
  if(!p)return null;
  const raw=JSON.stringify(p.cursor);props.setProperty(cursorKey,raw);if(props.getProperty(cursorKey)!==raw)throw Error("V6_NATIVE_CURSOR_READBACK");
  return {job:p.job,round:p.cursor.round,digest:table.digest};
 }finally{held=false;}});
 if(!selected)return out("NO_REVIEWED_NATIVE_SOURCES");
 const job=selected.job,core=createRuleCore(),deny=new Set([...excluded,...otherIds]);
 const nc=buildV6NativeJournal(NovelV5Store,novelV5PrivateIO_(bind.native.journalFolderId,writer),bind.native),ec=buildV6NativeEvidenceJournal(NovelV5Store,novelV5PrivateIO_(bind.evidence.journalFolderId,writer),bind.evidence);
 const wrap=j=>({...j,lock:fn=>j.lock(()=>{held=true;try{return fn();}finally{held=false;}})}),nj=wrap(nc),ej=wrap(ec);
 let io,version=null;
 function control(id,target){
  if(!held||id!==job.sourceId||deny.has(id)||!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)||!same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv)||!same(read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),setup))return null;
  if(!same(target,bind.native)&&!same(target,bind.evidence))return null;
  const table=novelV6FixedControl_(name,budget,()=>held);if(!table||table.digest!==selected.digest)return null;
  const routes=job.autoRouteKey!==undefined?novelV6ReadRouteTable_(()=>held,false).table:null;
  // Validate all automatic policies only when their route table is present.
  const p=v6NativeSourcePolicy(routes?table:{...table,autoNative:[]},routes),explicit=p.exact.find(x=>x.sourceId===id);
  if(job.autoRouteKey===undefined){if(!explicit||explicit.privateApproved!==true||!same({...explicit,lane:"NATIVE"},job))return null;}
  else if(explicit)return null;
  const m=io.meta(id);
  if(!m||m.id!==id||m.mime!=="application/vnd.google-apps.document"||m.name!==job.sourceName||!same(m.parents,[job.sourceParentId])||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||version&&m.version!==version||job.autoRouteKey!==undefined&&m.version!==job.sourceVersion||core.managedArtifact({...m,originMeta:{tags:m.appProperties||{}}},view))return null;
  let k=job.sourceParentId;const folders=Object.create(null),seen=new Set([id]);
  while(k!==target.rootId){
   if(seen.size>32||seen.has(k)||deny.has(k))return null;seen.add(k);
   const f=io.meta(k);if(!f||f.id!==k||f.mime!=="application/vnd.google-apps.folder"||f.trashed!==false||f.ownedByMe!==true||f.shared!==false||f.driveId||!Array.isArray(f.parents)||f.parents.length!==1)return null;
   folders[k]=f;k=f.parents[0];
  }
  if(job.autoRouteKey!==undefined){
   const g=p.auto.find(x=>x.routeKey===job.autoRouteKey),route=core.resolve(routes,m,folders);
   if(!g||g.routeRevision!==job.autoRouteRevision||route.status!=="ROUTED"||route.routeKey!==g.routeKey||route.revision!==g.routeRevision||g.captureImages!==job.captureImages||g.captureRevisionExports!==job.captureRevisionExports)return null;
  }
  return {privateApproved:true,revision:table.revision,sourceParentId:job.sourceParentId};
 }
 io=novelV6GasPrivateIO_({read:control},nj,budget);
 const m=io.meta(job.sourceId);if(!m||m.trashed!==false||m.mime!=="application/vnd.google-apps.document"||!/^[0-9]{1,40}$/.test(m.version||""))return out("NATIVE_SOURCE_REVIEW");
 version=m.version;
 const copyKey=io.digestText(JSON.stringify(["V6_NATIVE_COPY",bind.native.writerId,bind.native.rootId,bind.native.folderId,job.sourceId,version]));
 const cp=nj.lock(()=>{if(!io.control(job.sourceId,bind.native))return null;return {receipt:nj.get(copyKey)};});
 if(!cp)return out("NATIVE_SOURCE_REVIEW");
 const plan=ej.lock(()=>{
  const base=ej.getMany(["STRUCTURE","REVISION_INDEX"].map(k=>v6NativeEvidenceKey(io.digestText,bind.evidence,job.sourceId,version,k)));
  const tasks=v6NativeTaskPlan(io.digestText,bind.evidence,job,version,base[0],base[1]),records=ej.getMany(tasks.slice(1).map(x=>x.key));
  return {tasks,task:v6NativeChooseTask(tasks,records,cp.receipt,selected.round)};
 });
 const task=plan.task,work={sourceId:job.sourceId,sourceVersion:version,...(task.kind==="COPY"?{}:{kind:task.kind,...(task.locator!==undefined?{locator:task.locator}:{}),...(task.revisionId!==undefined?{revisionId:task.revisionId}:{})})},pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
 const result=task.kind==="COPY"?pipe.nativeStep({nativePreserve:j=>novelV6NativePreserve_(bind.native,io,nj,budget,j)},work):pipe.nativeEvidenceStep({nativeEvidence:j=>novelV6NativeEvidence_(bind.evidence,io,ej,budget,j)},work);
 return {...result,nativeProgress:{task:task.kind,plannedItems:plan.tasks.length,historyOnly:true}};
}
function testV6NativeScheduling(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},dg=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",folderId:"evidence",journalFolderId:"ej",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},source={sourceId:"doc",sourceName:"章",sourceParentId:"src",privateApproved:true,captureImages:true,captureRevisionExports:true},version="7",key=k=>v6NativeEvidenceKey(dg,b,"doc",version,k);
 const table={nativeSources:[source,{sourceId:"deny",privateApproved:false}]};
 ok("explicit native approvals only",v6NativeDiscover(null,null,table,null,null,[]).length===1);
 ok("duplicate source approvals refused",fails(()=>v6NativeSourcePolicy({nativeSources:[source,source]},null)));
 ok("capture policy requires explicit booleans",fails(()=>v6NativeSourcePolicy({nativeSources:[{...source,captureImages:undefined}]},null)));
 const sources=[{...source,sourceId:"a"},{...source,sourceId:"b"}],p=v6NativeSourceCursor(sources,null,"digest"),q=v6NativeSourceCursor(sources,p.cursor,"digest"),z=v6NativeSourceCursor(sources,q.cursor,"digest");
 ok("source cursor completes one pass before next round",p.job.sourceId==="a"&&q.job.sourceId==="b"&&z.job.sourceId==="a"&&z.cursor.round===1);
 let tasks=v6NativeTaskPlan(dg,b,source,version,null,null);
 ok("first pass selects native copy",tasks.length===3&&v6NativeChooseTask(tasks,[null,null],null,0).kind==="COPY");
 const manifest={key:key("STRUCTURE"),kind:"STRUCTURE",phase:"VERIFIED",sourceId:"doc",sourceVersion:version,summary:{imageLocators:["a","b"],unresolved:[]}},index={key:key("REVISION_INDEX"),kind:"REVISION_INDEX",phase:"VERIFIED",sourceId:"doc",sourceVersion:version,summary:{revisionIds:["rev1"],apiPagesComplete:true,providerHistoryMayBeIncomplete:true}};
 tasks=v6NativeTaskPlan(dg,b,source,version,manifest,index);
 ok("verified manifests expand image and revision jobs",tasks.length===6&&tasks.filter(x=>x.kind==="IMAGE").length===2&&tasks.at(-1).revisionId==="rev1");
 ok("old source version does not authorize child work",v6NativeTaskPlan(dg,b,source,"8",manifest,index).length===3);
 ok("unverified manifest does not authorize child work",v6NativeTaskPlan(dg,b,source,version,{...manifest,phase:"WRITE_INTENT"},index).length===4);
 ok("image and revision export permission independent",v6NativeTaskPlan(dg,b,{...source,captureImages:false,captureRevisionExports:false},version,manifest,index).length===3);
 ok("duplicate manifest locators fail closed",fails(()=>v6NativeTaskPlan(dg,b,source,version,{...manifest,summary:{imageLocators:["a","a"]}},index)));
 const records=[manifest,index,null,null,null];
 ok("pending task takes priority over historical receipt",["IMAGE","REVISION_DOCX"].includes(v6NativeChooseTask(tasks,records,{phase:"COPY_OBSERVED"},2).kind));
 ok("rechecks include previously observed items",tasks.includes(v6NativeChooseTask(tasks,records,{phase:"COPY_OBSERVED"},3)));
 const four=tasks.slice(0,4),observed=[manifest,index,null],visited=new Set();
 for(let i=3;i<16;i+=4)visited.add(v6NativeChooseTask(four,observed,{phase:"COPY_OBSERVED"},i).kind);
 ok("fair slots rotate rather than repeating same item on multiple-of-four task count",visited.size===4);
 const t={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"tj"},pbind={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror"}]},n={...b,folderId:"native",journalFolderId:"nj"},cfg={writerId:"writer",isolated:true,bindings:{transfer:t,placement:pbind,native:n,nativeEvidence:b}},inv={writerId:"writer",rootId:"root",folderId:"inventory",v6TransferBinding:t,v6PlacementBinding:pbind,v6NativeBinding:n,v6NativeEvidenceBinding:b};
 ok("native storage distinct and exactly bound",validateV6NativeBindings(cfg,inv,[],"writer").native.folderId==="native");
 ok("private storage collision denied",fails(()=>validateV6NativeBindings(cfg,inv,["native"],"writer")));
 ok("inventory binding disagreement denied",fails(()=>validateV6NativeBindings(cfg,{...inv,v6NativeBinding:{...n,maxBytes:2}},[],"writer")));
 const routes={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),rows={src:folder("src","Gemini","root"),mirror:folder("mirror","小說","root"),doc:{id:"doc",name:"121_章",version:"7",mime:"application/vnd.google-apps.document",parents:["src"],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}},ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},snapshot={ledger,binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},auto={autoNative:[{routeKey:"r",routeRevision:1,privateApproved:true,captureImages:true,captureRevisionExports:false}]};
 const discover=t=>v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),t,snapshot,routes,[]);
 ok("approved native route discovers Docs without per-file task",discover(auto).length===1&&discover(auto)[0].sourceVersion==="7"&&discover(auto)[0].captureImages===true);
 ok("explicit deny wins over approved route",discover({...auto,nativeSources:[{sourceId:"doc",privateApproved:false}]}).length===0);
 ok("stale route revision denied",fails(()=>discover({autoNative:[{...auto.autoNative[0],routeRevision:2}]})));
 return out;
}

/* A separate setup extension, pinned to the already completed base bootstrap.
 * It may create only empty journal checkpoints, never source copies or triggers.
 */
function validateV6NativeSetup(input,base,digest,writer,otherIds=[]){
 const {config,inventory,controls}=input||{};
 if(!config||config.nativeSetupApproved!==true)throw Error("V6_NATIVE_SETUP_APPROVAL");
 const b=validateV6NativeBindings(config,inventory,otherIds,writer),c={...config,bindings:{...config.bindings}},inv={...inventory};
 delete c.nativeSetupApproved;delete c.bindings.native;delete c.bindings.nativeEvidence;delete inv.v6NativeBinding;delete inv.v6NativeEvidenceBinding;
 const old={config:c,inventory:inv,controls},v=validateV6BootstrapConfig(c,inv,controls,writer);
 if(!base||base.schema!==1||base.next!==8||base.pin!==digest(old))throw Error("V6_NATIVE_SETUP_BASE_PIN");
 validateV6NativeBindings(config,inventory,[v.controlFolder,...v.controlFiles],writer);
 return b;
}
function createV6NativeSetup(env){
 const phases=["LAYOUT","NATIVE_JOURNAL","EVIDENCE_JOURNAL","VERIFY"];
 return {step(input){
  const bindings=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_NATIVE_SETUP_PIN");
  let state=env.read();
  if(!state){if(!env.fresh())throw Error("V6_NATIVE_SETUP_EXISTING");state={schema:1,pin,bindings,next:0};env.write(state);}
  if(state.schema!==1||state.pin!==pin||env.canonical(state.bindings)!==env.canonical(bindings)||!Number.isSafeInteger(state.next)||state.next<0||state.next>4)throw Error("V6_NATIVE_SETUP_CHANGED");
  const phase=state.next===4?"VERIFY":phases[state.next];env.run(phase,bindings);
  if(env.digest(env.current())!==pin||env.canonical(env.read())!==env.canonical(state))throw Error("V6_NATIVE_SETUP_RACE");
  if(state.next<4){state={...state,next:state.next+1};env.write(state);}
  return {status:state.next===4?"NATIVE_SETUP_PRIVATE_READY":"NATIVE_SETUP_PROGRESS",phase,completed:state.next,total:4,activated:false,overall:"PARTIAL"};
 }};
}
function novelV6NativeSetupStep(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_NATIVE_SETUP_PROGRESS",base=read("NOVEL_V6_BOOTSTRAP_PROGRESS");
 const current=()=>({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}});
 const input=current(),canonical=NovelV5Store.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),otherIds=[];
 for(const k of ["NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const b=read(k);if(b)otherIds.push(...[b.fileId,b.folderId,b.controlFolderId].filter(Boolean));}
 const validate=x=>validateV6NativeSetup(x,base,digest,writer,otherIds),bindings=validate(input);
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length||props.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_NATIVE_SETUP_NOT_IDLE");
 const retry="NOVEL_V6_NATIVE_SETUP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:0,drive:120,blob:50}),lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))throw Error("V6_NATIVE_SETUP_BUSY");
 const scopes={NATIVE_JOURNAL:["v6_native_copy","v6_native_copy_binding"],EVIDENCE_JOURNAL:["v6_native_evidence","v6_native_evidence_binding"]};
 let held=true;
 function folder(id,empty){
  const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canonical(m.parents)!==canonical([bindings.native.rootId])||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_NATIVE_SETUP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed=false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_NATIVE_SETUP_NONEMPTY");}
 }
 function run(phase){
  if(!held||digest(current())!==digest(input)||canonical(read("NOVEL_V6_BOOTSTRAP_PROGRESS"))!==canonical(base)||ScriptApp.getProjectTriggers().length||props.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_NATIVE_SETUP_RACE");
  if(novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==bindings.native.rootId)throw Error("V6_NATIVE_SETUP_ROOT");
  if(phase==="LAYOUT"){for(const x of Object.values(bindings)){folder(x.folderId,true);folder(x.journalFolderId,true);}return;}
  if(phase==="VERIFY"){
   for(const x of Object.values(bindings)){folder(x.folderId,true);folder(x.journalFolderId,false);}
   const v=nsV6InventoryArtifactView_(input.inventory,false).verified;
   if(!v.native||!v.evidence||!v.transfer||!v.placement)throw Error("V6_NATIVE_SETUP_VERIFY");
   return;
  }
  const b=phase==="NATIVE_JOURNAL"?bindings.native:bindings.evidence,[scope,seal]=scopes[phase],io=novelV5PrivateIO_(b.journalFolderId,writer),head=io.head(scope),prior=io.head(seal);
  folder(b.folderId,true);folder(b.journalFolderId,!head&&!prior);
  if(!!head!==!!prior)throw Error("V6_NATIVE_SETUP_PARTIAL_SEAL");
  const local={...io,lock:fn=>{if(!held)throw Error("V6_NATIVE_SETUP_LOCK");return fn();}},factory=phase==="NATIVE_JOURNAL"?buildV6NativeJournal:buildV6NativeEvidenceJournal;
  factory(NovelV5Store,local,{...b,allowInitialize:!head}).lock(()=>{});
 }
 novelV5ActiveBudget_=budget;
 try{return createV6NativeSetup({validate,digest,canonical,current,read:()=>read(key),write:x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_NATIVE_SETUP_READBACK");},fresh:()=>!Object.values(scopes).flat().some(x=>props.getProperty("NOVEL_V5_HEAD_"+x)),run}).step(input);}
 catch(e){return {status:e?.v5Deferred?"NATIVE_SETUP_DEFERRED":"NATIVE_SETUP_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6NativeSetup(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},canonical=NovelV5Store.canonical,dg=x=>{let h=2166136261;for(const c of canonical(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",rootId="root",t={writerId:writer,rootId,folderId:"raw",journalFolderId:"tj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId,mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024},n={...t,folderId:"native",journalFolderId:"nj"},e={...t,folderId:"evidence",journalFolderId:"ej"};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId,folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},fixed=id=>({writerId:writer,fileId:id,folderId:"control",ownerApproved:true,bytes:2,digest:"a".repeat(64)}),controls={jobs:fixed("jobs"),route:{...fixed("route"),controlFolderId:"control"},scope:fixed("scope")},base={schema:1,next:8,pin:dg({config,inventory,controls})};
 const input={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},validate=x=>validateV6NativeSetup(x,base,dg,writer);
 ok("extension pinned to completed disabled base bootstrap",validate(input).native.folderId==="native");
 ok("incomplete base never extends",fails(()=>validateV6NativeSetup(input,{...base,next:7},dg,writer)));
 ok("changed original base configuration refused",fails(()=>validate({...input,config:{...input.config,revision:2}})));
 ok("native layout cannot alias existing control folders",fails(()=>validateV6NativeSetup(input,base,dg,writer,["evidence"])));
 function fixture(){let f={state:null,input,ran:[],failure:null};f.env={validate,digest:dg,canonical,current:()=>f.input,read:()=>f.state,write:x=>{f.state=JSON.parse(JSON.stringify(x));},fresh:()=>true,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("failure");}};f.step=()=>createV6NativeSetup(f.env).step(f.input);return f;}
 let f=fixture();ok("one setup stage per invocation",f.step().phase==="LAYOUT"&&f.state.next===1);
 f.failure="NATIVE_JOURNAL";ok("failed journal setup not advanced",fails(()=>f.step())&&f.state.next===1);
 f.failure=null;f.step();f.step();ok("both journals precede verification and no activation",f.step().status==="NATIVE_SETUP_PRIVATE_READY"&&f.state.next===4&&f.ran.at(-1)==="VERIFY");
 ok("completed extension verifies without reinitializing journals",f.step().phase==="VERIFY");
 return out;
}

function testV6SharedRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let s=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,lanes:["SHARED_INVENTORY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>s,write:v=>s=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"SHARED_SCOPE_PAGE_RECORDED",sharedProgress:{round:2,rosterComplete:true,observed:3,historical:1,live:1,review:1,privateId:"SECRET",freshWholeScope:true}};}};
 ok("shared lane explicit opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedMetadataApproved=true;
 const x=make(env).tick(cfg);
 ok("shared lane health redacts private metadata and refuses global freshness",x.lane==="SHARED_INVENTORY"&&x.health.sharedProgress.live===1&&x.health.sharedProgress.freshWholeScope===false&&!JSON.stringify(s).includes("SECRET"));
 ok("shared census preserves ordinary lane fairness",make(env).tick(cfg).lane==="INVENTORY");
 ok("invalid census counts rejected",v6SafeSharedProgress({round:1,observed:1,historical:0,live:1,review:1,rosterComplete:true})===null);
 return out;
}

function testV6VisibleRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let s=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,sharedMetadataApproved:true,lanes:["SHARED_VISIBILITY","SHARED_INVENTORY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>s,write:v=>s=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"VISIBLE_PAGE_RECORDED",visibleProgress:{revision:2,phase:"CHANGE_REPLAY",snapshotObserved:true,freshWholeScope:true,privateId:"SECRET"}};}};
 ok("inclusive visibility lane needs additional explicit opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedVisibilityApproved=true;cfg.sharedMetadataApproved=false;
 ok("inclusive visibility cannot bypass shared metadata opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedMetadataApproved=true;const x=make(env).tick(cfg);
 ok("visible health redacts private metadata and refuses nonterminal/global completeness",x.lane==="SHARED_VISIBILITY"&&x.health.visibleProgress.phase==="CHANGE_REPLAY"&&!x.health.visibleProgress.snapshotObserved&&!x.health.visibleProgress.freshWholeScope&&!JSON.stringify(s).includes("SECRET"));
 ok("independent scope wheels retain fairness",make(env).tick(cfg).lane==="SHARED_INVENTORY"&&make(env).tick(cfg).lane==="INVENTORY"&&make(env).tick(cfg).lane==="SHARED_VISIBILITY");
 ok("invalid visible health input rejected",v6SafeVisibleProgress({revision:-1,phase:"LIVE",snapshotObserved:true})===null&&v6SafeVisibleProgress({revision:1,phase:"SECRET",snapshotObserved:true})===null);
 return out;
}

/* 39-A: disabled private reading journal registration, after native setup.
 * No source read, public placement, schedule, folder creation or activation. */
function validateV6ReadingSetup(input,base,nativeProgress,digest,writer,extraIds=[]){
 const {config,inventory,controls}=input||{},S=NovelV5Store;
 if(!config||!inventory||config.readingSetupApproved!==true||config.nativeReadingApproved===true||inventory.nativeReadingApproved===true)throw Error("V6_READING_SETUP_APPROVAL");
 const c={...config,bindings:{...config.bindings}},inv={...inventory};
 delete c.readingSetupApproved;delete c.bindings.reading;delete inv.v6ReadingBinding;
 const prior={config:c,inventory:inv,controls},n=validateV6NativeSetup(prior,base,digest,writer,extraIds);
 if(!nativeProgress||nativeProgress.schema!==1||nativeProgress.next!==4||nativeProgress.pin!==digest(prior)||S.canonical(nativeProgress.bindings)!==S.canonical(n))throw Error("V6_READING_SETUP_NATIVE_PIN");
 const ids=[...extraIds,...Object.values(controls).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean))];
 // Reuse edition binding validation; temporary flags are never persisted.
 return v6NativeReadingBinding(S,{...config,nativeReadingApproved:true},{...inventory,nativeReadingApproved:true},writer,ids);
}
function v6ReadingSetupReady(cfg,inv,state){
 const b=cfg?.bindings?.reading,i=inv?.v6ReadingBinding,S=NovelV5Store;
 if(cfg?.readingSetupApproved===true)return false;
 if(!b&&!i&&!state)return true;
 return !!(b&&i&&state?.schema===1&&state.next===3&&/^[a-f0-9]{64}$/.test(state.pin||"")&&b.allowInitialize===false&&S.canonical(b)===S.canonical(i)&&S.canonical(b)===S.canonical(state.binding||null));
}
function createV6ReadingSetup(env){
 const phases=["LAYOUT","JOURNAL","VERIFY"];
 return {step(input){
  const b=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_READING_SETUP_PIN");
  let state=env.read();
  if(!state){if(!env.fresh())throw Error("V6_READING_SETUP_EXISTING");state={schema:1,pin,binding:b,next:0};env.write(state);}
  const check=()=>{if(env.digest(env.current())!==pin||env.canonical(env.read())!==env.canonical(state))throw Error("V6_READING_SETUP_RACE");};
  if(state.schema!==1||state.pin!==pin||env.canonical(state.binding)!==env.canonical(b)||!Number.isSafeInteger(state.next)||state.next<0||state.next>3)throw Error("V6_READING_SETUP_CHANGED");
  const phase=state.next===3?"VERIFY":phases[state.next];check();env.run(phase,b);check();
  if(state.next<3){state={...state,next:state.next+1};env.write(state);}
  return {status:state.next===3?"READING_SETUP_PRIVATE_READY":"READING_SETUP_PROGRESS",phase,completed:state.next,total:3,activated:false,sourceAccessApproved:false,overall:"PARTIAL"};
 }};
}
function novelV6ReadingSetupStep(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_READING_SETUP_PROGRESS",baseKey="NOVEL_V6_BOOTSTRAP_PROGRESS",nativeKey="NOVEL_V6_NATIVE_SETUP_PROGRESS";
 const S=NovelV5Store,canonical=S.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
 const names=["NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING"],raw=Object.fromEntries(names.map(k=>[k,props.getProperty(k)])),extraIds=Object.values(raw).filter(Boolean).map(s=>JSON.parse(s)).filter(Boolean).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean));
 const current=()=>({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}});
 const base=read(baseKey),native=read(nativeKey),input=current(),validate=x=>validateV6ReadingSetup(x,base,native,digest,writer,extraIds),b=validate(input);
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(novelV5ActiveBudget_||!idle())throw Error("V6_READING_SETUP_NOT_IDLE");
 const retry="NOVEL_V6_READING_SETUP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:0,drive:120,blob:50}),lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))throw Error("V6_READING_SETUP_BUSY");
 let held=true;
 const guard=()=>{if(!held||!idle()||digest(current())!==digest(input)||canonical(read(baseKey))!==canonical(base)||canonical(read(nativeKey))!==canonical(native)||!names.every(k=>props.getProperty(k)===raw[k]))throw Error("V6_READING_SETUP_RACE");};
 function folder(id,empty){
  const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canonical(m.parents)!==canonical([b.rootId])||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_READING_SETUP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed=false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_READING_SETUP_NONEMPTY");}
 }
 function run(phase){
  guard();
  if(novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==b.rootId)throw Error("V6_READING_SETUP_ROOT");
  const priorInv={...input.inventory};delete priorInv.v6ReadingBinding;
  const prior=nsV6InventoryArtifactView_(priorInv,false);
  if(!["transfer","placement","native","evidence"].every(k=>prior.verified?.[k]?.verifiedBinding===true))throw Error("V6_READING_SETUP_BASE_ARTIFACT");
  folder(b.folderId,true);
  const io=novelV5PrivateIO_(b.journalFolderId,writer),head=io.head("v6_reading"),seal=io.head("v6_reading_binding");
  if(phase==="LAYOUT"){if(head||seal)throw Error("V6_READING_SETUP_EXISTING");folder(b.journalFolderId,true);guard();prior.recheck();return;}
  if(!!head!==!!seal)throw Error("V6_READING_SETUP_PARTIAL_SEAL");
  if(phase==="VERIFY"&&!head)throw Error("V6_READING_SETUP_MISSING_SEAL");
  folder(b.journalFolderId,!head);guard();prior.recheck();
  const local={...io,lock:fn=>{guard();return fn();}},snapshot=buildV6ReadingJournal(S,local,{...b,allowInitialize:phase==="JOURNAL"&&!head},()=>held).snapshot();
  if(snapshot.revision!==0||snapshot.rows.length)throw Error("V6_READING_SETUP_NOT_EMPTY_JOURNAL");
  if(phase==="VERIFY"){const checked=nsV6InventoryArtifactView_(input.inventory,false);if(checked.verified?.reading?.verifiedBinding!==true)throw Error("V6_READING_SETUP_VERIFY");checked.recheck();}
  folder(b.folderId,true);folder(b.journalFolderId,false);guard();prior.recheck();
 }
 novelV5ActiveBudget_=budget;
 try{return createV6ReadingSetup({validate,digest,canonical,current,read:()=>read(key),write:x=>{guard();const s=JSON.stringify(x);props.setProperty(key,s);if(props.getProperty(key)!==s)throw Error("V6_READING_SETUP_READBACK");},fresh:()=>!["v6_reading","v6_reading_binding"].some(k=>props.getProperty("NOVEL_V5_HEAD_"+k)),run}).step(input);}
 catch(e){return {status:e?.v5Deferred?"READING_SETUP_DEFERRED":"READING_SETUP_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false,sourceAccessApproved:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6ReadingSetup(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},canonical=NovelV5Store.canonical,dg=x=>{let h=2166136261;for(const c of canonical(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",rootId="root",t={writerId:writer,rootId,folderId:"raw",journalFolderId:"tj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId,mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024},n={...t,folderId:"native",journalFolderId:"nj"},e={...t,folderId:"evidence",journalFolderId:"ej"},b={...t,folderId:"reading",journalFolderId:"rj"};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId,folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},fixed=id=>({writerId:writer,fileId:id,folderId:"control",ownerApproved:true,bytes:2,digest:"a".repeat(64)}),controls={jobs:fixed("jobs"),route:{...fixed("route"),controlFolderId:"control"},scope:fixed("scope")},base={schema:1,next:8,pin:dg({config,inventory,controls})};
 const prior={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},native={schema:1,next:4,pin:dg(prior),bindings:{native:n,evidence:e}};
 const input={config:{...prior.config,readingSetupApproved:true,bindings:{...prior.config.bindings,reading:b}},inventory:{...prior.inventory,v6ReadingBinding:b},controls},validate=x=>validateV6ReadingSetup(x,base,native,dg,writer);
 ok("exact disabled base and native pins",validate(input).folderId==="reading");
 ok("native incomplete rejected",fails(()=>validateV6ReadingSetup(input,base,{...native,next:3},dg,writer)));
 ok("native binding changed rejected",fails(()=>validateV6ReadingSetup(input,base,{...native,bindings:{native:e,evidence:n}},dg,writer)));
 ok("no source access while registering",fails(()=>validate({...input,config:{...input.config,nativeReadingApproved:true}}))&&fails(()=>validate({...input,inventory:{...input.inventory,nativeReadingApproved:true}})));
 ok("no enablement or scheduling",fails(()=>validate({...input,config:{...input.config,enabled:true}}))&&fails(()=>validate({...input,config:{...input.config,scheduleApproved:true}})));
 ok("explicit setup approval",fails(()=>validate({...input,config:{...input.config,readingSetupApproved:false}})));
 ok("extra control collision",fails(()=>validateV6ReadingSetup(input,base,native,dg,writer,["rj"])));
 const active={...input.config,readingSetupApproved:false},done={schema:1,next:3,pin:dg(input),binding:b};
 ok("legacy no reading binding remains eligible",v6ReadingSetupReady(config,inventory,null));
 ok("configured reading requires completed setup",!v6ReadingSetupReady(active,input.inventory,null)&&!v6ReadingSetupReady(active,input.inventory,{...done,next:2}));
 ok("setup flag must be retired before use",!v6ReadingSetupReady(input.config,input.inventory,done));
 ok("completed matching binding eligible",v6ReadingSetupReady(active,input.inventory,done));
 ok("changed or orphaned binding blocked",!v6ReadingSetupReady(active,{...input.inventory,v6ReadingBinding:e},done)&&!v6ReadingSetupReady(config,inventory,done));
 function fixture(){let f={state:null,input,ran:[],failure:null,fresh:true};f.env={validate,digest:dg,canonical,current:()=>f.input,read:()=>f.state,write:x=>{f.state=JSON.parse(JSON.stringify(x));},fresh:()=>f.fresh,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("failure");}};f.step=()=>createV6ReadingSetup(f.env).step(f.input);return f;}
 let f=fixture();f.fresh=false;ok("unregistered pre-existing journal refused",fails(()=>f.step())&&f.state===null);
 f=fixture();ok("one phase at a time",f.step().phase==="LAYOUT"&&f.state.next===1);
 f.failure="JOURNAL";ok("failed write never advances",fails(()=>f.step())&&f.state.next===1);
 f.failure=null;ok("journal before verify",f.step().phase==="JOURNAL"&&f.state.next===2);
 const v=f.step();ok("verified without activation or source grant",v.status==="READING_SETUP_PRIVATE_READY"&&v.activated===false&&v.sourceAccessApproved===false);
 ok("rerun only verifies",f.step().phase==="VERIFY"&&f.state.next===3);
 f=fixture();f.step();f.input={...input,inventory:{...input.inventory,v6ReadingBinding:{...b,folderId:"changed"}}};ok("changed binding rejected",fails(()=>f.step())&&f.state.next===1);
 f=fixture();f.env.run=()=>{f.state={...f.state,next:2};};ok("concurrent progress change rejected",fails(()=>f.step()));
 return out;
}


/* novel_sync_v6/legacy_review.gs */
/* V6 legacy review: read-only candidate evidence. No adoption, repair, public
 * grant, move, deletion, creation or placement-journal mutation. */
function v6LegacyReviewPlan(plan,placementRows,approvedJobs){
 const safe=p=>typeof p==="string"&&p.startsWith("小說/")&&p.length<=1800&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:secret|credential|password|token|私密|密碼|金鑰|衍生閱讀|歷史版本|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(p);
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!blob(plan.head)||!Array.isArray(plan.rows)||plan.rows.length>200000||!placementRows||!Array.isArray(approvedJobs)||approvedJobs.length>100000)throw Error("V6_LEGACY_REVIEW_SCOPE");
 const jobs=new Map(),hints=new Map(),byId=new Map(),byPath=new Map(),git=new Map();
 const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
 for(const j of approvedJobs)if(j.kind==="MIRROR"){if(jobs.has(j.path))throw Error("V6_LEGACY_REVIEW_DUP_JOB");jobs.set(j.path,j);}
 for(const r of Object.values(placementRows))if(r.kind==="LEGACY_PATH_HINT"){
  if(r.authority!=="HISTORY_ONLY"||!blob(r.legacyCommit)||!blob(r.legacyBlob)||!id(r.objectId)||typeof r.path!=="string"||hints.has(r.path))throw Error("V6_LEGACY_REVIEW_HINT");
  hints.set(r.path,r);add(byId,r.objectId,r.path);
 }
 for(const r of plan.rows){
  if(r.kind==="GIT_PATH"){if(git.has(r.path))throw Error("V6_LEGACY_REVIEW_DUP_PATH");git.set(r.path,r);}
  if(["GIT_PATH","DRIVE_MIRROR"].includes(r.kind)&&typeof r.path==="string"&&Array.isArray(r.driveIds)){
   if(!Number.isSafeInteger(r.driveCount)||r.driveCount<r.driveIds.length||r.driveIds.some(x=>!id(x)))throw Error("V6_LEGACY_REVIEW_MIRROR");
   for(const oid of r.driveIds)add(byPath,oid,{path:r.path,count:r.driveCount});
  }
 }
 const out=[];
 for(const [path,hint] of hints){
  const job=jobs.get(path),g=git.get(path);if(!job||!safe(path)||!g||!job.gitEntry||job.gitEntry.sha!==g.blob||job.gitEntry.size!==g.bytes)continue;
  const observed=byPath.get(hint.objectId)||[],unique=observed.length===1&&observed[0].count===1&&safe(observed[0].path),other=unique?observed[0].path:null;
  const reason=byId.get(hint.objectId).length!==1?"LEGACY_ID_REUSED_REVIEW":hint.legacyBlob!==g.blob?"LEGACY_GIT_VERSION_CHANGED_REVIEW":observed.length&&!unique?"LEGACY_LOCATION_AMBIGUOUS_REVIEW":other===path?"LEGACY_EXPECTED_LOCATION_CANDIDATE":other?"LEGACY_OTHER_LOCATION_CANDIDATE":"LEGACY_ID_NOT_OBSERVED_REVIEW";
  out.push({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path,head:plan.head,hint,job,observedPath:other,reason});
 }
 return out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
function verifyV6LegacyReview(env,c,repairIntent=null){
 const same=(a,b)=>env.canonical(a)===env.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=b=>b&&Number.isSafeInteger(b.length)&&b.length>=0&&b.length<=env.maxBytes;
 const out=(status,extra={})=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path:c.path,observedPath:c.observedPath,gitCommit:c.head,legacyCommit:c.hint.legacyCommit,legacyBlob:c.hint.legacyBlob,objectId:c.hint.objectId,status,freshByteReadback:false,adoptionApproved:false,repairApproved:false,publicationAuthority:"NOT_ASSESSED",...extra});
 const guard=()=>env.authorized()===true&&env.head()===c.head;
 if(!guard())return out("LEGACY_INPUT_CHANGED");
 if(!["LEGACY_EXPECTED_LOCATION_CANDIDATE","LEGACY_OTHER_LOCATION_CANDIDATE","LEGACY_ID_NOT_OBSERVED_REVIEW"].includes(c.reason))return out(c.reason);
 const dest=env.locateMirror(c.path),reserved=repairIntent&&repairIntent.operation==="G2D_LEGACY_REPAIR"&&repairIntent.path===c.path&&repairIntent.originalId===c.hint.objectId&&repairIntent.originalPath===c.observedPath&&dest.status==="EXISTS"&&dest.meta.id===repairIntent.objectId&&dest.parentId===repairIntent.parentId&&dest.meta.appProperties?.novelV6Placement===repairIntent.key&&dest.meta.appProperties?.novelV6Writer===env.writerId;
 if(dest.status==="EXISTS"&&dest.meta.id!==c.hint.objectId&&!reserved)return out("LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 if(dest.status!=="EXISTS"&&dest.status!=="ABSENT")return out("LEGACY_DESTINATION_"+dest.status+"_REVIEW");
 const actualPath=c.observedPath||c.path,loc=actualPath===c.path?dest:env.locateMirror(actualPath);
 if(loc.status!=="EXISTS"||loc.meta.id!==c.hint.objectId)return out("LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 if(actualPath!==c.path&&dest.status!=="ABSENT"&&!reserved)return out("LEGACY_DESTINATION_OCCUPIED_REVIEW");
 const m=loc.meta,owner=m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 const native=m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(c.job.mime)&&typeof env.readNativeMirror==="function"&&!repairIntent;
 if(!owner||!env.ownerOnly(m.id)||!native&&(m.mime!==c.job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes))return out("LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 const e=c.job.gitEntry,p=env.locateGit(c.head,c.path);
 if(!p||p.commit!==c.head||p.path!==c.path||p.blob!==c.hint.legacyBlob||p.blob!==e.sha||p.bytes!==e.size||p.mode!==e.mode||!["100644","100755"].includes(p.mode)||p.bytes>env.maxBytes)return out("LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 const g=env.readGit(p);
 if(native){
  const bytes=env.readNativeMirror(m);
  if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!valid(bytes))return out("LEGACY_NATIVE_EXPORT_READBACK_REVIEW");
  if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
  const formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path:c.path,blob:p.blob,git:g,other:bytes});
  return out("LEGACY_NATIVE_REPRESENTATION_REVIEW",{formatEvidence,nativeExport:{objectId:m.id,version:m.version,parentId:loc.parentId,mime:m.mime,exportMime:"text/plain",...formatEvidence.other},nativeBundleComplete:false});
 }
 const r=env.readMirror(m.id);
 if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!r||!same(r.meta,m)||!valid(r.bytes)||r.bytes.length!==Number(m.size))return out("LEGACY_READBACK_REVIEW");
 const gs=env.digestBytes(g),ds=env.digestBytes(r.bytes);
 if(!hex(gs)||!hex(ds))throw Error("V6_LEGACY_REVIEW_HASH");
 const equal=g.length===r.bytes.length&&g.every((v,i)=>(v&255)===(r.bytes[i]&255))&&gs===ds;
 if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
 const status=!equal?"LEGACY_RAW_BYTES_DIFFER_REVIEW":actualPath===c.path?"LEGACY_EXACT_ADOPTION_CANDIDATE":"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE";
 return out(status,{freshByteReadback:true,comparison:equal?"EXACT_RAW_BYTES":"RAW_BYTES_DIFFER",git:{blob:p.blob,sha256:gs,bytes:g.length},drive:{id:m.id,version:m.version,parentId:loc.parentId,sha256:ds,bytes:r.bytes.length},expectedParentId:dest.parentId,...(!equal&&["text/plain","text/markdown"].includes(c.job.mime)?{formatEvidence:v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path:c.path,blob:p.blob,git:g,other:r.bytes})}:{})});
}
function testV6LegacyReview(){
 const H="a".repeat(40),G="b".repeat(40),P="小說/作品/章.txt",Q="小說/錯位/章.txt",id="legacy",job={kind:"MIRROR",path:P,mime:"text/plain",gitEntry:{sha:G,size:2,mode:"100644",type:"blob"}},hint={kind:"LEGACY_PATH_HINT",authority:"HISTORY_ONLY",path:P,legacyCommit:H,legacyBlob:G,objectId:id};
 const meta={id,version:"1",mime:"text/plain",size:"2",ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:["parent"]},loc={status:"EXISTS",meta,parentId:"parent"},absent={status:"ABSENT",parentId:"expected"},make=(p=P,h=hint,rows=null)=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:rows||[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:p===P?1:0,driveIds:p===P?[id]:[]},...(p===Q?[{kind:"DRIVE_MIRROR",path:Q,driveCount:1,driveIds:[id]}]:[])]},{h},[job])[0];
 const env=(p=P)=>({canonical:JSON.stringify,maxBytes:100,authorized:()=>true,head:()=>H,locateMirror:x=>x===p?loc:absent,ownerOnly:()=>true,locateGit:()=>({commit:H,path:P,blob:G,mode:"100644",bytes:2}),readGit:()=>[1,255],gitBlob:()=>G,readMirror:()=>({meta,bytes:[1,-1]}),digestBytes:x=>(x[1]&255)===255?"c".repeat(64):"d".repeat(64)});
 const tests=[],test=(name,f)=>{let pass=false;try{pass=f()===true;}catch(e){}tests.push({name,pass});};
 test("exact identity and signed byte equality",()=>verifyV6LegacyReview(env(),make()).status==="LEGACY_EXACT_ADOPTION_CANDIDATE");
 test("wrong location remains review candidate",()=>{const x=verifyV6LegacyReview(env(Q),make(Q));return x.status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&x.adoptionApproved===false&&x.repairApproved===false&&x.expectedParentId==="expected";});
 test("raw differences are not normalized",()=>verifyV6LegacyReview({...env(),readMirror:()=>({meta,bytes:[1,2]})},make()).status==="LEGACY_RAW_BYTES_DIFFER_REVIEW");
 test("same name different ID is not adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,id:"other"}})},make()).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 test("legacy blob changed",()=>verifyV6LegacyReview(env(),make(P,{...hint,legacyBlob:H})).status==="LEGACY_GIT_VERSION_CHANGED_REVIEW");
 test("missing legacy ID is not recreation",()=>verifyV6LegacyReview({...env(),locateMirror:()=>absent},make()).status==="LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 test("missing parent blocks repair",()=>verifyV6LegacyReview({...env(Q),locateMirror:p=>p===P?{status:"PARENT_MISSING"}:loc},make(Q)).status==="LEGACY_DESTINATION_PARENT_MISSING_REVIEW");
 test("permission revoked",()=>verifyV6LegacyReview({...env(),ownerOnly:()=>false},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("native conversion not raw adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,mime:"application/vnd.google-apps.document"}})},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("size limited",()=>verifyV6LegacyReview({...env(),maxBytes:1},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("head changed",()=>verifyV6LegacyReview({...env(),head:()=>G},make()).status==="LEGACY_INPUT_CHANGED");
 test("late authority revoked",()=>{let n=0;return verifyV6LegacyReview({...env(),authorized:()=>++n===1},make()).status==="LEGACY_INPUT_CHANGED";});
 test("late location changed",()=>{let n=0;return verifyV6LegacyReview({...env(),locateMirror:()=>++n===1?loc:absent},make()).status==="LEGACY_INPUT_CHANGED";});
 test("duplicate location is held",()=>make(P,hint,[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:2,driveIds:[id,"other"]}]).reason==="LEGACY_LOCATION_AMBIGUOUS_REVIEW");
 test("wrong Git pin held",()=>verifyV6LegacyReview({...env(),locateGit:()=>({commit:H,path:Q,blob:G,mode:"100644",bytes:2})},make()).status==="LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 test("only reserved tagged repair copy allows reverify original",()=>{const j={operation:"G2D_LEGACY_REPAIR",path:P,originalPath:Q,originalId:id,objectId:"new",parentId:"expected",key:"e".repeat(64)},dst={status:"EXISTS",parentId:"expected",meta:{id:"new",appProperties:{novelV6Placement:j.key,novelV6Writer:"writer"}}},io={...env(Q),writerId:"writer",locateMirror:p=>p===P?dst:loc};return verifyV6LegacyReview(io,make(Q),j).status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&verifyV6LegacyReview(io,make(Q)).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW";});
 test("wrapped evidence cannot become legacy raw repair candidate",()=>{const x=verifyV6LegacyReview({...env(Q),readMirror:()=>({meta,bytes:[1,2]})},make(Q));return x.status==="LEGACY_RAW_BYTES_DIFFER_REVIEW"&&x.formatEvidence.kind==="WRAPPED_RAW"&&x.repairApproved===false;});
 test("native legacy preview explicit export not raw adoption",()=>{const m={...meta,mime:"application/vnd.google-apps.document"},io={...env(),locateMirror:()=>({...loc,meta:m}),readNativeMirror:()=>[65,66],readGit:()=>[65,66]},x=verifyV6LegacyReview(io,make());return x.status==="LEGACY_NATIVE_REPRESENTATION_REVIEW"&&x.formatEvidence.status==="NATIVE_TEXT_EXACT"&&x.nativeExport.objectId===id&&!x.freshByteReadback&&!x.repairApproved&&x.drive===undefined;});
 test("native export permission denied before read",()=>{let n=0;const m={...meta,mime:"application/vnd.google-apps.document"},x=verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:m}),ownerOnly:()=>false,readNativeMirror:()=>{n++;return [65,66];}},make());return n===0&&x.status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW";});
 test("no authorization from hints alone",()=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:[]},{h:hint},[]).length===0);
 return {passed:tests.filter(t=>t.pass).length,total:tests.length,tests};
}

/* Explicit private owner entry; no trigger, no journal mutation.
 * legacyReviewApproved extends read scope only to the exact imported legacy
 * ID at its independently observed private mirror path, never ordinary sources. */
function novelV6LegacyReviewPreview(path){return novelV6LegacyReviewRun_(path,"PREVIEW",null);}
function novelV6LegacyRepairCandidate(path){return novelV6LegacyReviewRun_(path,"CANDIDATE",null);}
function novelV6LegacyRepairStep(path,candidateKey){return novelV6LegacyReviewRun_(path,"REPAIR",candidateKey);}
function novelV6LegacyReviewRun_(path,mode,candidateKey){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),b=cfg?.bindings;
 if(typeof path!=="string"||path.length>1800||!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.auditApproved!==true||cfg.byteAuditApproved!==true||cfg.legacyReviewApproved!==true||novelV5ActiveBudget_||!b?.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_LEGACY_REVIEW_AUTHORITY");
 if(!["PREVIEW","CANDIDATE","REPAIR"].includes(mode)||mode!=="PREVIEW"&&cfg.legacyRepairApproved!==true||mode==="REPAIR"&&!/^[a-f0-9]{64}$/.test(candidateKey||""))throw Error("V6_LEGACY_REPAIR_AUTHORITY");
 const limit=Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_LEGACY_REVIEW_LIMIT");
 const retry="NOVEL_V6_LEGACY_REVIEW_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 const out=status=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",status,freshByteReadback:false,adoptionApproved:false,repairApproved:false});
 novelV5ActiveBudget_=budget;
 try{
  const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=mode==="PREVIEW"?null:buildV6PlacementJournal(S,store,{...b.placement,allowInitialize:false}),lock=journal||store;let held=false;
  return lock.lock(()=>{held=true;try{
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",current=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
   if(!current())return out("LEGACY_INPUT_CHANGED");
   const table=novelV6FixedControl_(name,budget,()=>held);
   let saved=null;
   if(mode!=="PREVIEW"&&!journal.legacyImportComplete(read("NOVEL_V6_LEGACY_INDEX_BINDING")))return out("LEGACY_IMPORT_INCOMPLETE");
   if(mode==="REPAIR"){
    if(!v6LegacyRepairApproval(table,path,candidateKey))return out("LEGACY_REPAIR_APPROVAL_REQUIRED");
    saved=journal.get(candidateKey);
    if(!saved||saved.kind!=="LEGACY_REPAIR_CANDIDATE"||saved.key!==candidateKey||saved.evidence?.path!==path||store.digest(S.canonical(["V6_LEGACY_REPAIR_CANDIDATE",saved.evidence]))!==candidateKey)return out("LEGACY_REPAIR_CANDIDATE_REQUIRED");
    const prior=journal.getLegacyRepairReceipt(path);
    if(prior)return out(prior.candidateKey===candidateKey?"LEGACY_REPAIR_HISTORICAL_RECEIPT_EXISTS":"LEGACY_REPAIR_OTHER_RECEIPT_REVIEW");
   }
   const route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),tree=novelV6ReadingTreeAt_(head),excluded=v6RuntimeExcludedIds(b,inv,props);
   const core=createRuleCore(),format=createV6FormatPolicy(),plan=createV6LibraryAudit(core,format).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded}),jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded),candidate=v6LegacyReviewPlan(plan,snap.placementRows,jobs).find(c=>c.path===path);
   if(!candidate)return out("NO_APPROVED_LEGACY_REVIEW_CANDIDATE");
   const denied=new Set(excluded),r=snap.ledger.rows[candidate.hint.objectId];
   // Independently reject control/managed objects, not merely sensitive names.
   if(!r||denied.has(r.id)||core.managedArtifact(r,snap.artifactView))return out("LEGACY_OBJECT_SCOPE_REVIEW");
   const seen=new Set([r.id]);let q=r;
   while(q.id!==b.placement.mirrorId){
    if(seen.size>32||!Array.isArray(q.parents)||q.parents.length!==1||q.originMeta?.ownedByMe!==true||q.originMeta?.shared!==false||q.originMeta?.trashed!==false||q.driveId)return out("LEGACY_OBJECT_SCOPE_REVIEW");
    const parent=q.parents[0];if(seen.has(parent)||denied.has(parent)&&parent!==b.placement.mirrorId)return out("LEGACY_OBJECT_SCOPE_REVIEW");seen.add(parent);q=snap.ledger.rows[parent];if(!q)return out("LEGACY_OBJECT_SCOPE_REVIEW");
   }
   const guard=()=>{budget.check();if(!current())return false;const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;snap.recheck();return git.head()===head;};
   const ro={lock:()=>{throw Error("V6_LEGACY_REVIEW_NESTED_LOCK");},get:()=>{throw Error("V6_LEGACY_REVIEW_NO_JOURNAL");},put:()=>{throw Error("V6_LEGACY_REVIEW_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},ro,budget),approved=(p,k)=>p===path&&k===candidateKey&&current()&&v6LegacyRepairApproval(table,p,k),control={read:p=>mode==="REPAIR"&&approved(p,candidateKey)&&git.head()===head&&saved.evidence.gitCommit===head?{privateMirrorApproved:true,path:p,blob:saved.evidence.blob,sha256:saved.evidence.sha256,bytes:saved.evidence.bytes,mime:saved.evidence.mime,commit:head}:null},mirrorIO=novelV6DrivePlacementIO_(b.placement,control,journal||ro,budget,git);
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
   const locateMirror=p=>{for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};return createV6Placement().locate({rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{const q=mirrorIO.children(parent,name);return q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id))?{complete:false,items:[]}:q;}},b.placement,p);};
   const env={canonical:S.canonical,maxBytes,writerId:cfg.writerId,authorized:guard,head:git.head,locateMirror,ownerOnly,locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,readMirror:mirrorIO.readDestination,digestBytes:privateIO.digestBytes,...(mode==="PREVIEW"&&cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
   budget.reserve({fetch:30,drive:30,blob:9},12000);
   if(mode==="PREVIEW")return verifyV6LegacyReview(env,candidate);
   if(mode==="CANDIDATE"){
    const report=verifyV6LegacyReview(env,candidate);
    if(report.status!=="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"||!guard())return report;
    const persisted=journal.saveLegacyCandidate(report,candidate.job.mime);
    return {...report,candidateKey:persisted.key,candidatePersisted:true};
   }
   const io={canonical:S.canonical,digest:store.digest,digestBytes:privateIO.digestBytes,gitBlob:git.gitBlob,writerId:cfg.writerId,approved,guard,get:journal.get,put:journal.put,putDispatch:journal.putLegacyDispatch,record:journal.recordLegacyRepair,fresh:j=>verifyV6LegacyReview(env,candidate,j),locate:locateMirror,meta:mirrorIO.meta,ownerOnly,allocate:mirrorIO.allocateId,gitBytes:e=>nsGitBytes_(e.blob),read:mirrorIO.readDestination,create:mirrorIO.createOnly};
   return runV6LegacyRepair(io,saved);
  }finally{held=false;}});
 }finally{novelV5ActiveBudget_=null;}
}


/* novel_sync_v6/legacy_repair.gs */
/* V6 legacy repair: private create-only copy, original kept. Immutable candidate,
 * one reserved intent per path, separate dispatch and verified receipt.
 * No move, delete, update, public write or automatic authority. */
function v6LegacyRepairEvidence(r,mime){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:secret|credential|password|token|私密|密碼|金鑰|衍生閱讀|歷史版本|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(p);
 if(!r||r.authority!=="PRIVATE_LEGACY_REVIEW_ONLY"||r.status!=="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"||r.freshByteReadback!==true||r.comparison!=="EXACT_RAW_BYTES"||r.adoptionApproved!==false||r.repairApproved!==false||!safe(r.path)||!safe(r.observedPath)||r.path===r.observedPath||!blob(r.gitCommit)||!blob(r.legacyCommit)||!blob(r.legacyBlob)||!id(r.objectId)||!id(r.expectedParentId)||!r.git||r.git.blob!==r.legacyBlob||!hex(r.git.sha256)||!Number.isSafeInteger(r.git.bytes)||r.git.bytes<0||r.git.bytes>8*1024*1024||!r.drive||r.drive.id!==r.objectId||!id(r.drive.parentId)||typeof r.drive.version!=="string"||!/^[0-9]{1,40}$/.test(r.drive.version)||r.drive.sha256!==r.git.sha256||r.drive.bytes!==r.git.bytes||typeof mime!=="string"||mime.startsWith("application/vnd.google-apps.")||!mime.includes("/"))throw Error("V6_LEGACY_REPAIR_EVIDENCE");
 return {path:r.path,observedPath:r.observedPath,gitCommit:r.gitCommit,legacyCommit:r.legacyCommit,blob:r.legacyBlob,originalId:r.objectId,originalVersion:r.drive.version,originalParentId:r.drive.parentId,parentId:r.expectedParentId,sha256:r.git.sha256,bytes:r.git.bytes,mime};
}
function v6LegacyRepairApproval(table,path,candidateKey){
 if(!table||table.schema!==1||table.ownerApproved!==true||!Array.isArray(table.legacyRepairs)||table.legacyRepairs.length>1000)return false;
 const seen=new Set();for(const x of table.legacyRepairs){
  if(!x||Object.keys(x).sort().join(",")!=="candidateKey,createOnlyApproved,path"||typeof x.path!=="string"||!/^[a-f0-9]{64}$/.test(x.candidateKey||"")||x.createOnlyApproved!==true||seen.has(x.path))throw Error("V6_LEGACY_REPAIR_APPROVAL");
  seen.add(x.path);
 }
 return table.legacyRepairs.some(x=>x.path===path&&x.candidateKey===candidateKey);
}
function runV6LegacyRepair(io,candidate){
 const e=candidate.evidence,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>io.canonical(a)===io.canonical(b),out=status=>({status,overall:"PARTIAL",authority:"PRIVATE_LEGACY_REPAIR_ONLY",originalMutationAttempted:false,canonSelected:false});
 if(candidate.kind!=="LEGACY_REPAIR_CANDIDATE"||!hex(candidate.key)||!e||io.digest(io.canonical(["V6_LEGACY_REPAIR_CANDIDATE",e]))!==candidate.key)throw Error("V6_LEGACY_REPAIR_CANDIDATE");
 if(!io.approved(e.path,candidate.key))return out("LEGACY_REPAIR_APPROVAL_REQUIRED");
 const key=io.digest(io.canonical(["V6_LEGACY_REPAIR_INTENT",e.path]));
 if(!hex(key)||key===candidate.key)throw Error("V6_LEGACY_REPAIR_INTENT_KEY");
 let j=io.get(key);
 const expected={key,operation:"G2D_LEGACY_REPAIR",candidateKey:candidate.key,path:e.path,name:e.path.split("/").pop(),parentId:e.parentId,originalId:e.originalId,originalVersion:e.originalVersion,originalPath:e.observedPath,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime};
 if(j&&(!j.objectId||j.objectId===e.originalId||!same(j,{...expected,objectId:j.objectId})))return out("LEGACY_REPAIR_INTENT_CONFLICT_REVIEW");
 const proof=()=>{const r=io.fresh(j);try{return same(v6LegacyRepairEvidence(r,e.mime),e);}catch(err){return false;}};
 const allowed=()=>io.approved(e.path,candidate.key)&&io.guard()===true;
 if(!allowed()||!proof())return out("LEGACY_REPAIR_INPUT_CHANGED");
 const dispatchKey=io.digest(io.canonical(["V6_LEGACY_REPAIR_DISPATCH",key]));
 if(!hex(dispatchKey)||dispatchKey===key||dispatchKey===candidate.key)throw Error("V6_LEGACY_REPAIR_DISPATCH_KEY");
 const dispatch={kind:"LEGACY_REPAIR_DISPATCH",key:dispatchKey,intentKey:key,candidateKey:candidate.key};
 const dst=io.locate(e.path);
 if(dst.status==="EXISTS"){
  if(!j||dst.meta.id!==j.objectId)return out("LEGACY_REPAIR_DESTINATION_OCCUPIED_REVIEW");
  if(!same(io.get(dispatchKey),dispatch))return out("LEGACY_REPAIR_DISPATCH_MISSING_REVIEW");
  const m=dst.meta,r=io.read(j.objectId);
  if(!r||!same(m,r.meta)||m.id!==j.objectId||m.mime!==e.mime||m.appProperties?.novelV6Placement!==key||m.appProperties?.novelV6Writer!==io.writerId||dst.parentId!==e.parentId||!io.ownerOnly(m.id)||!r.bytes||r.bytes.length!==e.bytes||io.digestBytes(r.bytes)!==e.sha256||io.gitBlob(r.bytes)!==e.blob||!same(io.locate(e.path),dst)||!allowed()||!proof())return out("LEGACY_REPAIR_READBACK_REVIEW");
  const receipt={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey:candidate.key,path:e.path,id:j.objectId,parentId:e.parentId,version:m.version,originalId:e.originalId,originalPath:e.observedPath,originalVersion:e.originalVersion,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,gitCommit:e.gitCommit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};
  if(io.record(j,candidate,receipt)!==true)return out("LEGACY_REPAIR_RECEIPT_PENDING");
  return {...out("LEGACY_REPAIR_VERIFIED"),receipt};
 }
 if(dst.status!=="ABSENT"||dst.parentId!==e.parentId)return out("LEGACY_REPAIR_LOCATION_REVIEW");
 if(j&&io.meta(j.objectId))return out("LEGACY_REPAIR_RESERVED_ID_LOCATION_REVIEW");
 if(io.get(dispatchKey))return out("LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW");
 if(!j){const oid=io.allocate();if(typeof oid!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(oid)||oid===e.originalId)throw Error("V6_LEGACY_REPAIR_ID");j={...expected,objectId:oid};io.put(key,j);}
 const bytes=io.gitBytes(e);
 if(!bytes||bytes.length!==e.bytes||io.digestBytes(bytes)!==e.sha256||io.gitBlob(bytes)!==e.blob)return out("LEGACY_REPAIR_GIT_READBACK_REVIEW");
 if(!allowed()||!same(io.get(key),j)||io.meta(j.objectId)||!same(io.locate(e.path),dst))return out("LEGACY_REPAIR_INPUT_CHANGED");
 // Persist dispatch before the create. Missing ID after an ambiguous dispatch
 // is held for review rather than attempting to recreate an externally deleted file.
 io.putDispatch(dispatchKey,dispatch);
 if(!same(io.get(dispatchKey),dispatch)||!allowed()||!same(io.locate(e.path),dst)||io.meta(j.objectId))return out("LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW");
 io.create(j,bytes,e.mime,()=>allowed()&&proof()&&same(io.get(key),j)&&same(io.get(dispatchKey),dispatch)&&!io.meta(j.objectId)&&same(io.locate(e.path),dst));
 // Refresh inventory before final verification; do not treat create response as proof.
 return out("LEGACY_REPAIR_CREATED_PENDING_READBACK");
}
function testV6LegacyRepair(){
 const H="a".repeat(40),B="b".repeat(40),D="d".repeat(64),P="小說/作品/章.txt",Q="小說/錯位/章.txt",mime="text/plain",raw=[1,2],r={authority:"PRIVATE_LEGACY_REVIEW_ONLY",status:"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE",freshByteReadback:true,comparison:"EXACT_RAW_BYTES",adoptionApproved:false,repairApproved:false,path:P,observedPath:Q,gitCommit:H,legacyCommit:H,legacyBlob:B,objectId:"old",expectedParentId:"target",git:{blob:B,sha256:D,bytes:2},drive:{id:"old",parentId:"origin",version:"1",sha256:D,bytes:2}};
 const digest=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return (x>>>0).toString(16).padStart(8,"0").repeat(8);},e=v6LegacyRepairEvidence(r,mime),c={kind:"LEGACY_REPAIR_CANDIDATE",evidence:e,key:digest(JSON.stringify(["V6_LEGACY_REPAIR_CANDIDATE",e]))},fixture=()=>{
  const f={rows:new Map(),dst:{status:"ABSENT",parentId:"target"},writes:0,authorized:true,approved:true,recorded:null,raw,report:r};
  f.io={canonical:JSON.stringify,digest,digestBytes:x=>x.length===2&&x[0]===1&&x[1]===2?D:"f".repeat(64),gitBlob:()=>B,writerId:"writer",approved:()=>f.approved,guard:()=>f.authorized,get:k=>f.rows.get(k)||null,put:(k,j)=>f.rows.set(k,j),putDispatch:(k,j)=>f.rows.set(k,j),fresh:()=>f.report,locate:()=>f.dst,meta:id=>f.dst.meta?.id===id?f.dst.meta:null,ownerOnly:()=>true,allocate:()=>"new",gitBytes:()=>raw,read:()=>({meta:f.dst.meta,bytes:f.raw}),record:(j,c,r)=>{f.recorded=r;return true;},create:(j,bytes,m,g)=>{if(!g())throw Error("guard");f.writes++;f.dst={status:"EXISTS",parentId:"target",meta:{id:j.objectId,version:"1",mime:m,appProperties:{novelV6Writer:"writer",novelV6Placement:j.key}}};}};return f;
 };
 const tests=[],test=(n,fn)=>{if(!fn())throw Error(n);tests.push(n);},run=f=>runV6LegacyRepair(f.io,c),fail=f=>{try{f();return false;}catch(e){return true;}};
 test("candidate exact proof contains no raw",()=>e.originalId==="old"&&e.bytes===2&&!Object.hasOwn(e,"raw"));
 test("wrong location required",()=>fail(()=>v6LegacyRepairEvidence({...r,observedPath:P},mime)));
 test("approval exact and duplicate fails",()=>v6LegacyRepairApproval({schema:1,ownerApproved:true,legacyRepairs:[{path:P,candidateKey:c.key,createOnlyApproved:true}]},P,c.key)&&fail(()=>v6LegacyRepairApproval({schema:1,ownerApproved:true,legacyRepairs:[{path:P,candidateKey:c.key,createOnlyApproved:true},{path:P,candidateKey:c.key,createOnlyApproved:true}]},P,c.key)));
 test("approval absent no intent",()=>{let f=fixture();f.approved=false;return run(f).status==="LEGACY_REPAIR_APPROVAL_REQUIRED"&&!f.rows.size;});
 test("fresh source change no intent",()=>{let f=fixture();f.report={...r,drive:{...r.drive,version:"2"}};return run(f).status==="LEGACY_REPAIR_INPUT_CHANGED"&&!f.rows.size;});
 test("create then independent readback",()=>{let f=fixture();return run(f).status==="LEGACY_REPAIR_CREATED_PENDING_READBACK"&&!f.recorded&&run(f).status==="LEGACY_REPAIR_VERIFIED"&&f.writes===1&&f.recorded.originalId==="old";});
 test("response lost after create recovers without duplicate",()=>{let f=fixture(),create=f.io.create;f.io.create=(...x)=>{create(...x);throw Error("lost");};return fail(()=>run(f))&&run(f).status==="LEGACY_REPAIR_VERIFIED"&&f.writes===1;});
 test("ambiguous dispatch missing never retries",()=>{let f=fixture();f.io.create=()=>{throw Error("lost");};return fail(()=>run(f))&&run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("copy deleted before readback never recreates",()=>{let f=fixture();run(f);f.dst={status:"ABSENT",parentId:"target"};return run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===1;});
 test("wrong reserved object held",()=>{let f=fixture();run(f);f.dst.meta.id="stranger";return run(f).status==="LEGACY_REPAIR_DESTINATION_OCCUPIED_REVIEW"&&f.writes===1;});
 test("modified copy held",()=>{let f=fixture();run(f);f.raw=[2,2];return run(f).status==="LEGACY_REPAIR_READBACK_REVIEW"&&!f.recorded;});
 test("no marker no recovery",()=>{let f=fixture();run(f);delete f.dst.meta.appProperties;return run(f).status==="LEGACY_REPAIR_READBACK_REVIEW";});
 test("approval revoked after dispatch no create",()=>{let f=fixture(),put=f.io.putDispatch;f.io.putDispatch=(...x)=>{put(...x);f.approved=false;};return run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("new head before recovery held",()=>{let f=fixture();run(f);f.report={...r,gitCommit:B};return run(f).status==="LEGACY_REPAIR_INPUT_CHANGED"&&!f.recorded;});
 return tests;
}


/* novel_sync_v6/representation_audit.gs */
/* V3 wrapper grammar adapted from V5 mirror_readback_audit.cjs (1a285e4)
 * and mirror_raw_audit.cjs (7b55cf2). Diagnostic only; never a write grant.
 * Bytes are not normalized for wrapped RAW payload verification. */
function v6StrictUtf8(bytes){
 let out="",chunk=[];const push=n=>{chunk.push(n);if(chunk.length>=4096){out+=String.fromCharCode.apply(null,chunk);chunk=[];}};
 for(let i=0;i<bytes.length;){
  const a=bytes[i++]&255;if(a<128){push(a);continue;}
  let n,k,min;
  if(a>=194&&a<=223){n=a&31;k=1;min=128;}
  else if(a>=224&&a<=239){n=a&15;k=2;min=2048;}
  else if(a>=240&&a<=244){n=a&7;k=3;min=65536;}
  else throw Error("V6_REP_UTF8");
  if(i+k>bytes.length)throw Error("V6_REP_UTF8");
  while(k--){const b=bytes[i++]&255;if((b&192)!==128)throw Error("V6_REP_UTF8");n=n*64+(b&63);}
  if(n<min||n>0x10ffff||n>=0xd800&&n<=0xdfff)throw Error("V6_REP_UTF8");
  if(n<65536)push(n);else{n-=65536;push(0xd800+(n>>10));push(0xdc00+(n&1023));}
 }
 return out+String.fromCharCode.apply(null,chunk);
}
function v6RepresentationEvidence(env,input){
 const {kind,path,blob,git,other}=input||{},hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes&&x.length<=8*1024*1024,eq=(a,b)=>a.length===b.length&&a.every((v,i)=>(v&255)===(b[i]&255));
 if(!["WRAPPED_RAW","NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)||typeof path!=="string"||!path.startsWith("小說/")||/[\r\n\0]/.test(path)||path.split("/").some(x=>!x||x==="."||x==="..")||!/^[a-f0-9]{40}$/.test(blob||"")||!valid(git)||!valid(other)||env.gitBlob(git)!==blob)throw Error("V6_REP_INPUT");
 const measure=b=>{const sha256=env.digestBytes(b);if(!hex(sha256))throw Error("V6_REP_HASH");return {sha256,bytes:b.length};};
 const result={kind,status:"REPRESENTATION_REVIEW",git:measure(git),other:measure(other),header:null,payload:null,sourceCommitClaim:null,payloadBlob:null,sourceEligible:false,adoptionApproved:false,repairApproved:false,nativeBundleComplete:false};
 const out=(status,extra={})=>({...result,status,...extra});
 const headerStart="[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]",marker="----- BEGIN EXACT UTF-8 SOURCE TEXT -----",authority="Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.";
 const normalize=s=>s.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
 function header(lines){
  if(lines[0]!==headerStart)return null;
  if(lines.length<8||lines[1]!=="Repository: Secileya/Novel"||lines[2]!=="Original path: "+path||lines[3]!=="Source Git blob SHA: "+blob||!/^Source commit SHA: [a-f0-9]{40}$/.test(lines[4])||lines[6]!==authority||lines[7]!==marker)return false;
  const commit=lines[4].slice(19),prefix="Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/";
  try{if(!lines[5].startsWith(prefix)||decodeURIComponent(lines[5].slice(prefix.length))!==path)return false;}catch(e){return false;}
  return commit;
 }
 if(kind==="WRAPPED_RAW"){
  // Locate exactly eight LF-terminated header lines, not a marker found inside prose.
  let n=0,end=0;for(;end<Math.min(8192,other.length)&&n<8;end++)if((other[end]&255)===10)n++;
  if(n!==8)return out("WRAPPER_HEADER_REVIEW");
  let lines;try{lines=v6StrictUtf8(other.slice(0,end)).split("\n");}catch(e){return out("WRAPPER_HEADER_REVIEW");}
  const claim=header(lines);if(!claim)return out("WRAPPER_IDENTITY_REVIEW");
  const payload=other.slice(end),payloadBlob=env.gitBlob(payload),exact=eq(payload,git)&&payloadBlob===blob;
  return out(exact?"WRAPPED_PAYLOAD_BYTES_EXACT":"WRAPPED_PAYLOAD_BYTES_DIFFERENT",{header:measure(other.slice(0,end)),payload:measure(payload),sourceCommitClaim:claim,payloadBlob});
 }
 let a,b;try{a=normalize(v6StrictUtf8(git));b=normalize(v6StrictUtf8(other));}catch(e){return out("NATIVE_UTF8_REVIEW");}
 let claim=null;
 if(kind==="NATIVE_MIRROR_TEXT"){
  const lines=b.split("\n"),h=header(lines);
  if(h===false)return out("WRAPPER_IDENTITY_REVIEW");
  if(h){if(lines.slice(0,8).join("\n").length>8192||lines.length<9)return out("WRAPPER_HEADER_REVIEW");claim=h;b=lines.slice(8).join("\n");}
 }
 const x=a.split("\n").filter(s=>s.trim()!==""),y=b.split("\n").filter(s=>s.trim()!==""),status=a===b?"NATIVE_TEXT_EXACT":x.length===y.length&&x.every((v,i)=>v===y[i])?"NATIVE_NONBLANK_LINES_EXACT":"NATIVE_TEXT_DIFFERENT";
 return out(status,{sourceCommitClaim:claim,sourceNonblankLines:x.length,otherNonblankLines:y.length});
}
function v6ValidateRepresentationEvidence(e,git,other,kind){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),measure=x=>x&&Object.keys(x).sort().join(",")==="bytes,sha256"&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=8*1024*1024,match=(x,y)=>measure(x)&&y&&x.sha256===y.sha256&&x.bytes===y.bytes,lines=x=>Number.isSafeInteger(x)&&x>=0&&x<=8*1024*1024+1;
 if(!e||Object.keys(e).some(k=>!["kind","status","git","other","header","payload","sourceCommitClaim","payloadBlob","sourceEligible","adoptionApproved","repairApproved","nativeBundleComplete","sourceNonblankLines","otherNonblankLines"].includes(k))||e.kind!==kind||!match(e.git,git)||!match(e.other,other)||e.sourceEligible!==false||e.adoptionApproved!==false||e.repairApproved!==false||e.nativeBundleComplete!==false)throw Error("V6_REP_EVIDENCE");
 if(kind==="WRAPPED_RAW"){
  if(e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||!["WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW","WRAPPED_PAYLOAD_BYTES_EXACT","WRAPPED_PAYLOAD_BYTES_DIFFERENT"].includes(e.status))throw Error("V6_REP_RAW_STATUS");
  if(e.status.startsWith("WRAPPED_PAYLOAD_")){
   if(!measure(e.header)||e.header.bytes<1||e.header.bytes>8192||!measure(e.payload)||e.header.bytes+e.payload.bytes!==e.other.bytes||!blob(e.sourceCommitClaim)||!blob(e.payloadBlob)||e.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&(!match(e.payload,git)||e.payloadBlob!==git.blob))throw Error("V6_REP_PAYLOAD");
  }else if(e.header!==null||e.payload!==null||e.sourceCommitClaim!==null||e.payloadBlob!==null)throw Error("V6_REP_UNMEASURED");
 }else if(["NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)){
  if(e.header!==null||e.payload!==null||e.payloadBlob!==null||e.sourceCommitClaim!==null&&(!blob(e.sourceCommitClaim)||kind!=="NATIVE_MIRROR_TEXT"))throw Error("V6_REP_NATIVE");
  if(["NATIVE_TEXT_EXACT","NATIVE_NONBLANK_LINES_EXACT","NATIVE_TEXT_DIFFERENT"].includes(e.status)){
   if(!lines(e.sourceNonblankLines)||!lines(e.otherNonblankLines)||e.status!=="NATIVE_TEXT_DIFFERENT"&&e.sourceNonblankLines!==e.otherNonblankLines)throw Error("V6_REP_NATIVE_LINES");
  }else if(!["NATIVE_UTF8_REVIEW","WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW"].includes(e.status)||e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||e.sourceCommitClaim!==null)throw Error("V6_REP_NATIVE_STATUS");
 }else throw Error("V6_REP_KIND");
 return true;
}
function testV6RepresentationEvidence(){
 const utf=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},dg=a=>{let h=2166136261;for(const x of a)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},gb=a=>dg(a).slice(0,40),path="小說/測試/章.txt",commit="b".repeat(40),source="甲 乙\n\n末行😀\n",git=utf(source),blob=gb(git),head=["[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]","Repository: Secileya/Novel","Original path: "+path,"Source Git blob SHA: "+blob,"Source commit SHA: "+commit,"Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/"+path.split("/").map(encodeURIComponent).join("/"),"Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.","----- BEGIN EXACT UTF-8 SOURCE TEXT -----",""].join("\n"),env={maxBytes:65536,digestBytes:dg,gitBlob:gb},run=(s,kind="WRAPPED_RAW",g=git)=>v6RepresentationEvidence(env,{kind,path,blob:gb(g),git:g,other:typeof s==="string"?utf(s):s}),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const r=run(head+source);
 ok("strict V3 wrapper exact raw payload not whole-file equality",r.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&r.header.bytes+r.payload.bytes===r.other.bytes&&r.other.sha256!==r.git.sha256&&!r.adoptionApproved&&!r.sourceEligible);
 ok("signed input stable",run(utf(head+source).map(x=>x>127?x-256:x)).status==="WRAPPED_PAYLOAD_BYTES_EXACT");
 ok("body whitespace difference not normalized",run(head+source.replace("\n\n","\n")).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("trailing LF significant",run(head+source.slice(0,-1)).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("wrong path",run(head.replace(path,"小說/別處/章.txt")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong URL",run(head.replace("github.com","example.com")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong authority",run(head.replace("Mirrored source only","Approved")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong header SHA",run(head.replace(blob,"a".repeat(40))+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("raw BOM and CRLF not silently normalized",run("\uFEFF"+head+source).status==="WRAPPER_IDENTITY_REVIEW"&&run((head+source).replace(/\n/g,"\r\n")).status==="WRAPPER_IDENTITY_REVIEW");
 ok("bad UTF8 header held",run([255,...utf(head+source)]).status==="WRAPPER_HEADER_REVIEW");
 ok("native wrapped text normalized only for diagnostic",run("\uFEFF"+(head+source).replace(/\n/g,"\r\n"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native added blank lines separately classified",run(head+source.replace("甲"," \n甲"),"NATIVE_MIRROR_TEXT").status==="NATIVE_NONBLANK_LINES_EXACT");
 ok("native changed within-line whitespace differs",run(head+source.replace("甲 乙","甲乙"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("native unwrapped export separate comparison",run(source,"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native malformed wrapper never downgraded to unwrapped match",run(head.replace("Secileya/Novel","other/Novel")+source,"NATIVE_MIRROR_TEXT").status==="WRAPPER_IDENTITY_REVIEW");
 ok("route native does not strip wrapper",run(head+source,"NATIVE_ROUTE_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("invalid native UTF8 held",run([0xc0,0x80],"NATIVE_ROUTE_TEXT").status==="NATIVE_UTF8_REVIEW");
 ok("UTF8 rejects surrogate and overlong",fails(()=>v6StrictUtf8([0xed,0xa0,0x80]))&&fails(()=>v6StrictUtf8([0xf0,0x80,0x80,0x80])));
 ok("Git content pinned",fails(()=>v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:"a".repeat(40),git,other:utf(head+source)})));
 ok("journal validator binds measured header and payload",v6ValidateRepresentationEvidence(r,{...r.git,blob},r.other,"WRAPPED_RAW")&&fails(()=>v6ValidateRepresentationEvidence({...r,payload:{...r.payload,bytes:r.payload.bytes+1}},{...r.git,blob},r.other,"WRAPPED_RAW")));
 ok("journal rejects raw leakage and fake grant",fails(()=>v6ValidateRepresentationEvidence({...r,raw:git},{...r.git,blob},r.other,"WRAPPED_RAW"))&&fails(()=>v6ValidateRepresentationEvidence({...r,repairApproved:true},{...r.git,blob},r.other,"WRAPPED_RAW")));
 return out;
}


/* novel_sync_v6/fresh_index.gs */
/* Latest per-job diagnostic evidence, atomically published by the byte-audit
 * journal head. No original bytes, no source/write/adoption authority.
 * A matching snapshot is historical evidence, not a new readback. */
function v6FreshJobWitness(S,io,j,snap,report,head,policyPin){
 const clean=x=>JSON.parse(JSON.stringify(x)),l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 const lineage=id=>{
  const a=[],seen=new Set();let p=id;
  while(p!==snap.binding.rootId){
   const r=l.rows[p];if(!live(r)||seen.has(p)||seen.size>=128||!Array.isArray(r.parents)||r.parents.length!==1)return null;
   seen.add(p);a.push(clean({id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,driveId:r.driveId||null,originMeta:r.originMeta||null}));p=r.parents[0];
  }
  return a;
 };
 const source=j.kind==="ROUTE"?lineage(j.source.id):null,stage=j.stage?lineage(j.stage.objectId):null,ids=j.kind==="MIRROR"?(report?.driveIds||[]):[],mirrors=ids.map(lineage);
 const descriptor=clean({kind:j.kind,source:j.source||null,rep:j.rep||null,path:j.path||null,mime:j.mime||null,stage:j.stage||null,gitEntry:j.gitEntry||null,sourceLineage:source,stageLineage:stage,mirrorCount:j.kind==="MIRROR"?report?.driveCount??null:null,mirrorLineages:mirrors,head,policyPin});
 return io.digest(S.canonical(descriptor));
}
function v6FreshMeasuredIdentityMatches(j,snap,report,r){
 const rows=snap.ledger.rows,live=x=>x&&x.epoch===snap.ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 const match=(m,expectedMime,raw)=>{const x=rows[m.objectId];return live(x)&&x.id===m.objectId&&x.version===m.version&&x.mime===expectedMime&&Array.isArray(x.parents)&&x.parents.length===1&&x.parents[0]===m.parentId&&x.originMeta?.ownedByMe===true&&x.originMeta?.shared===false&&x.originMeta?.trashed===false&&!x.driveId&&(!raw||String(x.originMeta.size)===String(m.bytes));};
 if(r.kind!==j.kind)return false;
 if(r.kind==="MIRROR"){
  const m=r.nativeMirror||r.mirror;
  return !m||report?.driveCount===1&&Array.isArray(report.driveIds)&&report.driveIds.length===1&&report.driveIds[0]===m.objectId&&match(m,r.nativeMirror?"application/vnd.google-apps.document":j.mime,!r.nativeMirror);
 }
 if(r.source){
  const x=rows[j.source.id];if(!live(x)||x.version!==j.source.version||x.name!==j.source.name||x.mime!==j.source.mime||JSON.stringify(x.parents)!==JSON.stringify(j.source.parents))return false;
 }
 return !r.stage||j.stage&&r.stage.objectId===j.stage.objectId&&match({...r.stage,parentId:j.stageParentId||snap.artifactView?.folderId},j.stage.mime,true);
}
function v6FreshIndexedClass(r){
 if(!r.observed)return "REVIEW";
 if(r.kind==="ROUTE"){
  if(r.routeComparison==="ROUTE_BYTES_EQUAL")return r.representation==="RAW"?"RAW_EQUAL":"EXPORT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
  if(r.routeComparison)return "DIFFERENCE";
  return "REVIEW";
 }
 if(r.mirrorComparison==="MIRROR_BYTES_EQUAL")return "RAW_EQUAL";
 if(r.formatEvidence?.status==="WRAPPED_PAYLOAD_BYTES_EXACT")return "WRAPPED_PAYLOAD_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
 if(r.mirrorComparison||r.formatEvidence?.status==="NATIVE_TEXT_DIFFERENT")return "DIFFERENCE";
 return "REVIEW";
}
function buildV6FreshIndex(S,io,binding){
 const scope="v6_byte_audit",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b),bucket=k=>parseInt(k.slice(0,2),16),classes=["RAW_EQUAL","EXPORT_EQUAL","WRAPPED_PAYLOAD_EQUAL","NATIVE_TEXT_EQUAL","NATIVE_NONBLANK_EQUAL","DIFFERENCE","REVIEW"];
 function get(r,max){if(!ref(r))throw Error("V6_FRESH_INDEX_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_FRESH_INDEX_DIGEST");return JSON.parse(raw);}
 function put(value,max){const raw=S.canonical(value);if(raw.length>max)throw Error("V6_FRESH_INDEX_LIMIT");const r={id:io.put(scope,raw),sha256:io.digest(raw)};if(!same(get(r,max),value))throw Error("V6_FRESH_INDEX_READBACK");return r;}
 function manifest(r,sequence){
  if(r===null||r===undefined)return {schema:1,binding,sequence:0,shards:Array(256).fill(null)};
  const m=get(r,65536);if(m.schema!==1||m.binding!==binding||!int(m.sequence)||m.sequence!==sequence||!Array.isArray(m.shards)||m.shards.length!==256||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_FRESH_INDEX_MANIFEST");return m;
 }
 function shard(m,i){
  if(!int(i)||i>=256)throw Error("V6_FRESH_INDEX_BUCKET");
  const r=m.shards[i];if(!r)return {};
  const s=get(r,1024*1024);
  if(s.schema!==1||s.binding!==binding||s.bucket!==i||!s.rows||typeof s.rows!=="object"||Array.isArray(s.rows)||Object.keys(s.rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD");
  for(const [k,x] of Object.entries(s.rows))if(!hex(k)||bucket(k)!==i||!x||!hex(x.witness)||!hex(x.policyPin)||!int(x.sequence)||x.sequence<1||x.sequence>m.sequence||!int(x.observedAt)||!ref(x.record)||!classes.includes(x.classification)||!["ROUTE","MIRROR"].includes(x.kind)||!["STAGE_EQUAL","STAGE_DIFFERENCE","STAGE_REVIEW","NOT_APPLICABLE"].includes(x.stage)||typeof x.freshByteReadback!=="boolean")throw Error("V6_FRESH_INDEX_ROW");
  return s.rows;
 }
 function update(oldRef,oldSequence,record,recordRef){
  if(!hex(record.jobKey)||!hex(record.jobWitness)||!hex(record.policyPin)||record.sequence!==oldSequence+1||!ref(recordRef))throw Error("V6_FRESH_INDEX_UPDATE");
  const m=manifest(oldRef,oldSequence),i=bucket(record.jobKey),rows=shard(m,i),r=record.result;
  const stage=r.kind!=="ROUTE"?"NOT_APPLICABLE":r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage?.receiptMatches?"STAGE_EQUAL":r.stageComparison&&r.stageComparison!=="STAGE_SOURCE_BYTES_EQUAL"?"STAGE_DIFFERENCE":"STAGE_REVIEW";
  rows[record.jobKey]={witness:record.jobWitness,policyPin:record.policyPin,sequence:record.sequence,observedAt:record.observedAt,record:recordRef,kind:r.kind,classification:v6FreshIndexedClass(r),stage,freshByteReadback:r.freshByteReadback};
  if(Object.keys(rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD_CAPACITY");
  const next={...m,sequence:record.sequence,shards:m.shards.slice()};next.shards[i]=put({schema:1,binding,bucket:i,rows},1024*1024);
  return put(next,65536);
 }
 function lookup(indexRef,sequence,key){if(!hex(key))throw Error("V6_FRESH_INDEX_KEY");return shard(manifest(indexRef,sequence),bucket(key))[key]||null;}
 // All approved jobs are counted, even if there is no index entry.
 // A fixed immutable index snapshot can be examined in bounded bucket pages.
 function page(indexRef,sequence,jobs,pin,start,limit,witnessFor=j=>j.witness){
  if(!hex(pin)||!int(start)||start>256||!int(limit)||limit<1||limit>16||!Array.isArray(jobs)||jobs.length>100000)throw Error("V6_FRESH_INDEX_PAGE");
  const m=manifest(indexRef,sequence),end=Math.min(256,start+limit),groups=Array.from({length:end-start},()=>[]),seen=new Set();
  for(const j of jobs){if(!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind))throw Error("V6_FRESH_INDEX_JOB");seen.add(j.key);const i=bucket(j.key);if(i>=start&&i<end)groups[i-start].push(j);}
  const counts={},stageCounts={};let processed=0;
  const add=(m,k)=>m[k]=(m[k]||0)+1;
  for(let i=start;i<end;i++){
   if(!groups[i-start].length)continue;
   const rows=shard(m,i);
   for(const j of groups[i-start]){
    const x=rows[j.key],w=x&&witnessFor(j);if(x&&!hex(w))throw Error("V6_FRESH_INDEX_JOB_WITNESS");const matched=x&&x.witness===w&&x.policyPin===pin&&x.kind===j.kind,c=!x?"NOT_INDEXED":!matched?"STALE":x.classification;
    add(counts,j.kind+"_"+c);
    if(j.kind==="ROUTE")add(stageCounts,!x?"NOT_INDEXED":!matched?"STALE":x.stage);
    processed++;
   }
  }
  return {next:end,processed,counts,stageCounts};
 }
 return {manifest,update,lookup,page,get,put};
}
function buildV6FreshCoverage(S,io,binding,index){
 const scope="v6_byte_audit_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 function load(){
  const p=io.head(scope);if(!p)return null;
  const r=index.get(p,65536);
  if(r.schema!==1||r.binding!==binding||!hex(r.catalogPin)||!int(r.indexSequence)||!int(r.next)||r.next>256||!int(r.processed)||!int(r.total)||r.processed>r.total||r.complete!==(r.next===256)||r.complete&&r.processed!==r.total||!r.counts||!r.stageCounts||!r.denominators||Object.values(r.counts).some(x=>!int(x))||Object.values(r.stageCounts).some(x=>!int(x))||Object.values(r.counts).reduce((a,b)=>a+b,0)!==r.processed)throw Error("V6_FRESH_COVERAGE_RECORD");
  return {pointer:p,record:r};
 }
 function step(current,jobs,pin,denominators,guard,limit=8,context=null,witnessFor=j=>j.witness){
  if(!current||!int(current.sequence)||!hex(pin)||!Array.isArray(jobs)||jobs.length>100000||!denominators||Object.values(denominators).some(x=>!int(x)))throw Error("V6_FRESH_COVERAGE_INPUT");
  if(context!==null&&(!context||!hex(context.metadataSnapshotDigest)||!/^[a-f0-9]{40}$/.test(context.gitCommit||"")||typeof context.inventoryEpoch!=="string"||!context.inventoryEpoch))throw Error("V6_FRESH_COVERAGE_CONTEXT");
  const catalogPin=io.digest(S.canonical([pin,denominators,context,jobs.map(j=>context?[j.key,j.kind]:[j.key,j.kind,j.witness]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]));
  const prior=load(),old=prior?.record;
  // Keep a fixed index generation during a bounded pass. A newer index
  // does not erase in-progress counts; mark the completed result historical.
  const restart=!old||old.catalogPin!==catalogPin||old.complete&&old.indexSequence!==current.sequence;
  const r=restart?{schema:1,binding,catalogPin,indexRef:current.indexRef||null,indexSequence:current.sequence,context,next:0,processed:0,total:jobs.length,counts:{},stageCounts:{},denominators,complete:false}:old;
  const output=x=>({authority:"PRIVATE_SNAPSHOT_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,catalogPin:x.catalogPin,context:x.context||null,indexSequence:x.indexSequence,latestSequence:current.sequence,indexAdvanced:x.indexSequence!==current.sequence,next:x.next,totalBuckets:256,processed:x.processed,total:x.total,complete:x.complete,counts:x.counts,stageCounts:x.stageCounts,denominators:x.denominators});
  if(guard()!==true)return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  if(r.complete)return {status:"FRESH_COVERAGE_SNAPSHOT_COMPLETE",coverage:output(r)};
  const page=index.page(r.indexRef,r.indexSequence,jobs,pin,r.next,limit,witnessFor),merge=(a,b)=>{const n={...a};for(const [k,v] of Object.entries(b))n[k]=(n[k]||0)+v;return n;},next={...r,next:page.next,processed:r.processed+page.processed,counts:merge(r.counts,page.counts),stageCounts:merge(r.stageCounts,page.stageCounts),complete:page.next===256};
  if(next.processed>next.total||next.complete&&next.processed!==next.total)throw Error("V6_FRESH_COVERAGE_COUNT");
  const ref=index.put(next,65536);
  if(guard()!==true||!same(io.head(scope),prior?.pointer||null))return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  io.setHead(scope,ref);
  if(!same(load()?.record,next))throw Error("V6_FRESH_COVERAGE_READBACK");
  return {status:next.complete?"FRESH_COVERAGE_SNAPSHOT_COMPLETE":"FRESH_COVERAGE_PAGE_RECORDED",overall:"PARTIAL",coverage:output(next)};
 }
 return {step,load};
}
function testV6FreshIndex(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},dg=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest:dg,put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)},binding="a".repeat(64),index=buildV6FreshIndex(S,io,binding),pin="b".repeat(64),w="c".repeat(64),k="00"+"1".repeat(62),k2="ff"+"2".repeat(62),recordRef={id:"event",sha256:"d".repeat(64)},base={kind:"MIRROR",observed:true,mirrorComparison:"MIRROR_BYTES_EQUAL",freshByteReadback:true};
 const make=(key,sequence,result=base,witness=w)=>({jobKey:key,jobWitness:witness,policyPin:pin,sequence,observedAt:1000+sequence,result});
 const r1=index.update(null,0,make(k,1),recordRef),r2=index.update(r1,1,make(k2,2,{...base,mirrorComparison:"MIRROR_BYTES_DIFFER",formatEvidence:{status:"WRAPPED_PAYLOAD_BYTES_EXACT"}}),recordRef);
 ok("immutable previous generation preserved",index.lookup(r1,1,k2)===null&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 ok("only relevant shard updated",index.manifest(r1,1).shards[0].id===index.manifest(r2,2).shards[0].id);
 ok("wrapper proof separate",index.lookup(r2,2,k2).classification==="WRAPPED_PAYLOAD_EQUAL");
 const r3=index.update(r2,2,make(k,3,{...base,observed:false,freshByteReadback:false}),recordRef);
 ok("latest review supersedes earlier equality",index.lookup(r3,3,k).classification==="REVIEW"&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 const jobs=[{key:k,witness:w,kind:"MIRROR"},{key:k2,witness:"e".repeat(64),kind:"MIRROR"},{key:"00"+"3".repeat(62),witness:w,kind:"ROUTE"}];
 let p=index.page(r2,2,jobs,pin,0,1);ok("page includes unindexed approved job",p.processed===2&&p.counts.MIRROR_RAW_EQUAL===1&&p.counts.ROUTE_NOT_INDEXED===1);
 p=index.page(r2,2,jobs,pin,255,1);ok("changed witness stale",p.counts.MIRROR_STALE===1);
 ok("changed policy stale",index.page(r2,2,jobs,"f".repeat(64),0,1).counts.MIRROR_STALE===1);
 ok("no historical index is not proof",index.page(null,9,jobs,pin,0,1).counts.MIRROR_NOT_INDEXED===1);
 ok("duplicate job refused",fails(()=>index.page(r2,2,[jobs[0],jobs[0]],pin,0,1)));
 ok("native exports cannot classify raw equal",v6FreshIndexedClass({kind:"ROUTE",observed:true,representation:"NATIVE_DOCX",routeComparison:"ROUTE_BYTES_EQUAL"})==="EXPORT_EQUAL");
 ok("native text distinct",v6FreshIndexedClass({kind:"MIRROR",observed:true,formatEvidence:{status:"NATIVE_NONBLANK_LINES_EXACT"}})==="NATIVE_NONBLANK_EQUAL");
 const coverage=buildV6FreshCoverage(S,io,binding,index),d={gitPaths:3,routeRows:2,approvedMirror:2,approvedRoute:1},h={sequence:2,indexRef:r2};
 let c=coverage.step(h,jobs,pin,d,()=>true,16);ok("persistent coverage bounded first step",c.coverage.next===16&&c.coverage.processed===2&&!c.coverage.complete);
 for(let i=1;i<16;i++)c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);
 ok("fixed generation finishes despite advancing index",c.coverage.complete&&c.coverage.processed===3&&c.coverage.indexAdvanced&&c.coverage.counts.MIRROR_STALE===1&&!c.coverage.freshReadbackNow);
 c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);ok("completed older generation restarts",c.coverage.next===16&&c.coverage.indexSequence===3&&c.coverage.counts.MIRROR_REVIEW===1);
 const ctx={gitCommit:"a".repeat(40),inventoryEpoch:"e",metadataSnapshotDigest:"f".repeat(64)};let measured=0;const lazy=coverage.step(h,jobs.map(({witness,...j})=>j),pin,d,()=>true,16,ctx,j=>{measured++;return w;});ok("lazy witness only calculated for indexed rows in page",measured===1&&lazy.coverage.context.gitCommit===ctx.gitCommit);
 const before=coverage.load();let calls=0;c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>++calls===1,16);ok("revocation before coverage publication retains old pointer",c.status==="FRESH_COVERAGE_INPUT_CHANGED"&&coverage.load().pointer.id===before.pointer.id);
 c=coverage.step({sequence:3,indexRef:r3},jobs,"f".repeat(64),d,()=>true,16);ok("policy change restarts counts",c.coverage.next===16&&c.coverage.counts.MIRROR_STALE===1);
 const m=index.manifest(r2,2),old=objects.get(m.shards[0].id);objects.set(m.shards[0].id,"tampered");ok("tampered shard rejected",fails(()=>index.lookup(r2,2,k)));objects.set(m.shards[0].id,old);
 const snap={binding:{rootId:"root"},ledger:{epoch:"e",rows:{doc:{id:"doc",epoch:"e",version:"1",name:"a",mime:"text/plain",parents:["root"],originMeta:{shared:false}}}}},j={kind:"MIRROR",path:"小說/作品/a.txt",mime:"text/plain",gitEntry:{sha:"f".repeat(40)}},report={driveIds:["doc"],driveCount:1},head="a".repeat(40),w1=v6FreshJobWitness(S,io,j,snap,report,head,pin);
 snap.ledger.rows.doc.version="2";ok("mirror version change invalidates witness",w1!==v6FreshJobWitness(S,io,j,snap,report,head,pin));
 ok("head or policy change invalidates witness",v6FreshJobWitness(S,io,j,snap,report,head,pin)!==v6FreshJobWitness(S,io,j,snap,report,"b".repeat(40),pin));
 Object.assign(snap.ledger.rows.doc.originMeta,{ownedByMe:true,shared:false,trashed:false,size:"2"});
 const rr={kind:"MIRROR",mirror:{objectId:"doc",version:"2",parentId:"root",bytes:2}};
 ok("measured mirror identity must agree with current ledger",v6FreshMeasuredIdentityMatches(j,snap,report,rr)&&!v6FreshMeasuredIdentityMatches(j,snap,report,{...rr,mirror:{...rr.mirror,version:"1"}}));
 ok("collision cannot become indexed proof",!v6FreshMeasuredIdentityMatches(j,snap,{driveCount:2,driveIds:["doc","other"]},rr));
 return out;
}


/* novel_sync_v6/fresh_catalog.gs */
/* Private reusable candidate catalog. A cache is never a grant or fresh proof.
 * The caller still loads and rechecks the complete authoritative claim snapshot,
 * fixed controls and Git head, and revalidates measured identity on each readback.
 * Store in the already sealed byte-audit control namespace, not a source folder. */
function v6FreshCatalogPin(S,io,identity,policyPin,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!identity||!ref(identity.inventory)||typeof identity.epoch!=="string"||!identity.epoch||!identity.artifactPins||!["transfer","placement"].every(k=>identity.artifactPins[k])||!hex(policyPin)||!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_CATALOG_IDENTITY");
 for(const [k,x] of Object.entries(identity.artifactPins))if(!["transfer","placement","native","evidence","reading","sharedPreservation","sharedNative"].includes(k)||!x||!ref(x.ptr)||!hex(x.seal)||typeof x.scope!=="string"||!x.scope||k==="sharedPreservation"&&x.scope!=="v6_shared_preservation"||k==="sharedNative"&&x.scope!=="v6_shared_native_copy")throw Error("V6_CATALOG_ARTIFACT_PIN");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_V1",identity,policyPin,head]));
}
/* Reuse identity only: full current snapshot and original exact catalog pin
 * remain mandatory for freshness/coverage. Receipts keep exact pointers. */
function v6FreshCatalogReusePin(S,io,identity,policyPin,head,shards){
 // Validate exact identity even though a header-only inventory revision
 // is deliberately ignored in the separate cache identity.
 v6FreshCatalogPin(S,io,identity,policyPin,head);
 if(!Array.isArray(shards)||shards.length!==16||shards.some(x=>typeof x!=="string"||!/^[a-f0-9]{64}$/.test(x)))throw Error("V6_CATALOG_SHARD_IDENTITY");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_SHARD_V1",identity.epoch,shards,identity.artifactPins,policyPin,head]));
}
function v6FreshCatalogFromPlan(plan,jobs){
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!Array.isArray(plan.rows)||!Array.isArray(jobs))throw Error("V6_CATALOG_PLAN");
 let metadataRows=plan.rows.length;
 if(plan.projection!==undefined){
  const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=200000;
  if(plan.projection!=="BYTE_CANDIDATE_ONLY"||!validCount(plan.metadataRows)||!plan.kinds||!plan.counts||![...Object.values(plan.kinds),...Object.values(plan.counts)].every(validCount)||Object.values(plan.kinds).reduce((a,b)=>a+b,0)!==plan.metadataRows||Object.values(plan.counts).reduce((a,b)=>a+b,0)!==plan.metadataRows||plan.rows.some(r=>!["DRIVE_REPRESENTATION","GIT_PATH"].includes(r.kind))||plan.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length!==(plan.kinds.DRIVE_REPRESENTATION||0)||plan.rows.filter(r=>r.kind==="GIT_PATH").length!==(plan.kinds.GIT_PATH||0))throw Error("V6_CATALOG_PROJECTION");
  metadataRows=plan.metadataRows;
 }
 const paths=new Set(jobs.filter(j=>j.kind==="MIRROR").map(j=>j.path)),reports=new Map();
 for(const r of plan.rows)if(r.kind==="GIT_PATH"&&paths.has(r.path)){
  if(reports.has(r.path))throw Error("V6_CATALOG_REPORT_DUPLICATE");
  reports.set(r.path,{driveCount:r.driveCount,driveIds:r.driveIds});
 }
 const approvedRoute=jobs.filter(j=>j.kind==="ROUTE").length,approvedMirror=jobs.length-approvedRoute,routeRows=plan.kinds.DRIVE_REPRESENTATION||0,gitPaths=plan.kinds.GIT_PATH||0;
 if(approvedRoute>routeRows||approvedMirror>gitPaths||reports.size!==approvedMirror)throw Error("V6_CATALOG_DENOMINATOR");
 return {rows:jobs.map(j=>({job:JSON.parse(JSON.stringify(j)),report:j.kind==="MIRROR"?reports.get(j.path):null})),denominators:{routeRows,gitPaths,approvedRoute,approvedMirror,unapprovedRoute:routeRows-approvedRoute,unapprovedGitPaths:gitPaths-approvedMirror,metadataRows}};
}
function buildV6FreshCatalog(S,io,binding){
 const scope="v6_byte_audit_catalog",storage="v6_byte_audit",maxChars=768*1024,maxPages=8,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 function read(r,limit){if(!ref(r))throw Error("V6_CATALOG_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_CATALOG_DIGEST");return JSON.parse(raw);}
 function put(value,limit){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_CATALOG_SIZE");const r={id:io.put(storage,raw),sha256:io.digest(raw)};if(!same(read(r,limit),value))throw Error("V6_CATALOG_READBACK");return r;}
 function validHeader(h){return h&&h.schema===1&&h.binding===binding&&hex(h.pin)&&sha(h.gitHead)&&int(h.createdAt)&&ref(h.ref);}
 function validate(c,head){
  const d=c.denominators,keys=["routeRows","gitPaths","approvedRoute","approvedMirror","unapprovedRoute","unapprovedGitPaths","metadataRows"];
  if(!d||Object.keys(d).sort().join(",")!==keys.sort().join(",")||Object.values(d).some(x=>!int(x)||x>200000)||d.approvedRoute+d.unapprovedRoute!==d.routeRows||d.approvedMirror+d.unapprovedGitPaths!==d.gitPaths||!Array.isArray(c.rows)||c.rows.length>100000||c.rows.length!==d.approvedRoute+d.approvedMirror)throw Error("V6_CATALOG_COUNTS");
  const seen=new Set();let routes=0;
  for(const x of c.rows){
   const j=x?.job,r=x?.report;
   if(!j||!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind)||![0,1].includes(j.priority)||j.gitHead!==head)throw Error("V6_CATALOG_JOB");
   seen.add(j.key);
   const p=j.kind==="ROUTE"?j.rep?.path:j.path;
   if(typeof p!=="string"||!p.startsWith("小說/")||p.length>1800||p.split("/").some(t=>!t||t==="."||t===".."||t.startsWith("."))||/[\\\u0000-\u001f\u007f]/.test(p))throw Error("V6_CATALOG_PATH");
   if(j.gitEntry&&(!sha(j.gitEntry.sha)||j.gitEntry.path!==p||j.gitEntry.type==="blob"&&!int(j.gitEntry.size)||j.gitEntry.size!==undefined&&j.gitEntry.size!==null&&!int(j.gitEntry.size)))throw Error("V6_CATALOG_GIT_ENTRY");
   if(j.kind==="ROUTE"){
    routes++;
    if(r!==null||!j.source||!id(j.source.id)||typeof j.source.version!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.rep.key)||j.key!==io.digest(JSON.stringify(["ROUTE",j.source.id,j.rep.key])))throw Error("V6_CATALOG_ROUTE");
   }else if(!r||!int(r.driveCount)||!Array.isArray(r.driveIds)||r.driveIds.length!==Math.min(r.driveCount,20)||new Set(r.driveIds).size!==r.driveIds.length||r.driveIds.some(k=>!id(k))||j.key!==io.digest(JSON.stringify(["MIRROR",p]))||!j.gitEntry||j.gitEntry.type!=="blob"||!["100644","100755"].includes(j.gitEntry.mode))throw Error("V6_CATALOG_MIRROR");
  }
  if(routes!==d.approvedRoute)throw Error("V6_CATALOG_KIND_COUNTS");
  return c;
 }
 function load(pin,head,now,ttl){
  if(!hex(pin)||!sha(head)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_CATALOG_REQUEST");
  const h=io.head(scope);if(!h)return {status:"MISS",previous:null};
  if(!validHeader(h))throw Error("V6_CATALOG_POINTER");
  if(h.pin!==pin||h.gitHead!==head)return {status:"INPUT_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.gitHead!==head||m.createdAt!==h.createdAt||!int(m.total)||m.total>100000||!Array.isArray(m.pages)||m.pages.length>maxPages||m.pages.length<1||m.pages.some(r=>!ref(r)))throw Error("V6_CATALOG_MANIFEST");
  const rows=[];
  for(let i=0;i<m.pages.length;i++){
   const p=read(m.pages[i],maxChars);
   if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.index!==i||!Array.isArray(p.rows)||rows.length+p.rows.length>m.total)throw Error("V6_CATALOG_PAGE");
   rows.push(...p.rows);
  }
  if(rows.length!==m.total)throw Error("V6_CATALOG_LENGTH");
  return {status:"HIT",previous:h,catalog:validate({rows,denominators:m.denominators},head)};
 }
 function publish(previous,pin,head,now,catalog,guard){
  validate(catalog,head);
  if(!hex(pin)||!sha(head)||!int(now)||previous!==null&&!validHeader(previous))throw Error("V6_CATALOG_PUBLISH");
  const pages=[];let current=[],chars=512;
  for(const row of catalog.rows){
   const n=S.canonical(row).length+1;
   if(n+512>maxChars)return {status:"BYPASS_CAPACITY"};
   if(chars+n>maxChars){pages.push(current);current=[];chars=512;}
   if(pages.length>=maxPages)return {status:"BYPASS_CAPACITY"};
   current.push(row);chars+=n;
  }
  pages.push(current);
  if(pages.length>maxPages)return {status:"BYPASS_CAPACITY"};
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const refs=pages.map((rows,index)=>put({schema:1,binding,pin,index,rows},maxChars));
  const m={schema:1,binding,pin,gitHead:head,createdAt:now,total:catalog.rows.length,pages:refs,denominators:catalog.denominators};
  const r=put(m,16384);
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const h={schema:1,binding,pin,gitHead:head,createdAt:now,ref:r};
  io.setHead(scope,h);
  if(!same(io.head(scope),h))throw Error("V6_CATALOG_POINTER_READBACK");
  return {status:"BUILT",pages:pages.length};
 }
 return {load,publish};
}
function testV6FreshCatalog(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0,reads=0,writes=0;
 const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{if(k!=="v6_byte_audit")throw Error("scope");writes++;const id="o"+(++seq);objects.set(id,v);return id;},get:k=>{reads++;return objects.get(k);}},binding="a".repeat(64),head="b".repeat(40),policy="c".repeat(64),ref={id:"manifest",sha256:"d".repeat(64)},identity={inventory:ref,artifactPins:{transfer:{scope:"v6_transfer_journal",seal:policy,ptr:ref},placement:{scope:"v6_placement_intents",seal:policy,ptr:ref}},epoch:"epoch"},pin=v6FreshCatalogPin(S,io,identity,policy,head),path="小說/作品/章.txt",job={kind:"MIRROR",key:digest(JSON.stringify(["MIRROR",path])),path,mime:"text/plain",priority:0,gitEntry:{path,type:"blob",mode:"100644",sha:"e".repeat(40),size:3},gitHead:head},route={kind:"ROUTE",key:digest(JSON.stringify(["ROUTE","doc","RAW"])),source:{id:"doc",version:"1"},rep:{key:"RAW",path},priority:0,gitEntry:job.gitEntry,gitHead:head},plan={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",rows:[{kind:"GIT_PATH",path,driveCount:1,driveIds:["copy"]},{kind:"DRIVE_REPRESENTATION"}],kinds:{GIT_PATH:1,DRIVE_REPRESENTATION:1}},c=v6FreshCatalogFromPlan(plan,[job,route]),cache=buildV6FreshCatalog(S,io,binding);
 ok("cold catalog missing",cache.load(pin,head,0,60000).status==="MISS");
 ok("publish bounded immutable catalog",cache.publish(null,pin,head,0,c,()=>true).status==="BUILT"&&writes===2);
 const warm=cache.load(pin,head,1000,60000);
 ok("warm catalog reconstructs exact approved job and mirror identity rows",S.canonical(warm.catalog)===S.canonical(c)&&warm.status==="HIT");
 let fetches=0,plans=0;const resolve=(p,t)=>{const x=cache.load(p,head,t,60000);if(x.status==="HIT")return x.catalog;fetches++;plans++;return c;};
 reads=0;for(let i=1;i<=20;i++)resolve(pin,i);ok("twenty unchanged iterations skip all tree fetches and plan recomputations",fetches===0&&plans===0&&reads===40);
 ok("head change invalidates cache",cache.load(pin,"f".repeat(40),1,60000).status==="INPUT_CHANGED");
 ok("policy change invalidates cache",cache.load(v6FreshCatalogPin(S,io,identity,"f".repeat(64),head),head,1,60000).status==="INPUT_CHANGED");
 ok("inventory pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,inventory:{...ref,sha256:"f".repeat(64)}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("artifact receipt pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("periodic full rebuild deadline and clock rollback",cache.load(pin,head,60000,60000).status==="EXPIRED"&&cache.load(pin,head,59999,60000).status==="HIT");
 const old=warm.previous;let calls=0;ok("lost authority after cache write preserves old pointer",cache.publish(old,pin,head,60000,c,()=>++calls===1).status==="CATALOG_INPUT_CHANGED"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("CAS rejects stale pointer",cache.publish(null,pin,head,60000,c,()=>true).status==="CATALOG_INPUT_CHANGED");
 ok("duplicate job refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],c.rows[0]]},()=>true)));
 ok("wrong source hash rejected",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,key:job.key.slice(0,-1)+"0"}}]},()=>true)));
 ok("missing or malformed report refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],report:{driveCount:2,driveIds:["copy"]}},c.rows[1]]},()=>true)));
 ok("oversize row safely bypassed without pointer mutation",cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],job:{...job,extra:"x".repeat(768*1024)}},c.rows[1]]},()=>true).status==="BYPASS_CAPACITY"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("unsupported route Git tree remains a diagnostic rather than blocking the cache",cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,gitEntry:{path,type:"tree",mode:"040000",sha:"e".repeat(40)}}}]},()=>true).status==="BUILT");
 const m=JSON.parse(objects.get(heads.get("v6_byte_audit_catalog").ref.id));objects.set(m.pages[0].id,"tampered");ok("tampered cache payload fails closed",fails(()=>cache.load(pin,head,1,60000)));
 ok("missing required authoritative identity rejected",fails(()=>v6FreshCatalogPin(S,io,{...identity,artifactPins:{}},policy,head)));
 const sharedPin={scope:"v6_shared_preservation",seal:policy,ptr:ref},sharedIdentity={...identity,artifactPins:{...identity.artifactPins,sharedPreservation:sharedPin}},sp=v6FreshCatalogPin(S,io,sharedIdentity,policy,head);
 ok("shared preservation activation invalidates ordinary catalog identity",sp!==pin);
 ok("shared receipt pointer changes invalidate exact and shard-reuse catalog pins",v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,ptr:{...ref,id:"shared_new"}}}},policy,head)!==sp&&v6FreshCatalogReusePin(S,io,sharedIdentity,policy,head,Array(16).fill(policy))!==v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill(policy)));
 ok("shared preservation pin cannot impersonate ordinary transfer namespace",fails(()=>v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,scope:"v6_transfer_journal"}}},policy,head)));

 const shards=Array(16).fill("a".repeat(64)),reuse=v6FreshCatalogReusePin(S,io,identity,policy,head,shards),headerOnly={...identity,inventory:{id:"new_manifest",sha256:"f".repeat(64)}};
 ok("header-only inventory update changes exact coverage pin but not cache reuse identity",v6FreshCatalogPin(S,io,headerOnly,policy,head)!==pin&&v6FreshCatalogReusePin(S,io,headerOnly,policy,head,shards)===reuse);
 const changed=[...shards];changed[7]="b".repeat(64);
 ok("any changed inventory shard changes cache reuse identity",v6FreshCatalogReusePin(S,io,identity,policy,head,changed)!==reuse);
 ok("artifact pointer and policy and Git and epoch independently change reuse identity",v6FreshCatalogReusePin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,"f".repeat(64),head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,policy,"f".repeat(40),shards)!==reuse&&v6FreshCatalogReusePin(S,io,{...identity,epoch:"next"},policy,head,shards)!==reuse);
 ok("missing or malformed shard identity rejected",fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,[]))&&fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill("bad"))));
 const current=heads.get("v6_byte_audit_catalog");ok("new identity can publish cache without reading invalid old generation",cache.publish(current,reuse,head,1000,c,()=>true).status==="BUILT");
 reads=0;let rebuilt=0;for(let i=0;i<20;i++){const ident={...identity,inventory:{id:"revision"+i,sha256:digest("revision"+i)}};if(cache.load(v6FreshCatalogReusePin(S,io,ident,policy,head,shards),head,1001+i,60000).status!=="HIT")rebuilt++;}
 ok("20 header-only revisions reuse fixed catalog, no new plan or tree needed",rebuilt===0&&reads===40);
 ok("header-only reuse cannot extend expiry or survive shard change",cache.load(reuse,head,61000,60000).status==="EXPIRED"&&cache.load(v6FreshCatalogReusePin(S,io,identity,policy,head,changed),head,2000,60000).status==="INPUT_CHANGED");
 const projection={...plan,projection:"BYTE_CANDIDATE_ONLY",metadataRows:7,counts:{A:2,B:5},kinds:{...plan.kinds,OTHER:5}};
 ok("projection preserves complete denominator despite omitted rows",v6FreshCatalogFromPlan(projection,[job,route]).denominators.metadataRows===7);
 ok("projection mismatched kind or status count rejected",fails(()=>v6FreshCatalogFromPlan({...projection,metadataRows:6},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,counts:{A:2}},[job,route])));
 ok("projection omitted candidate row and extraneous kind rejected",fails(()=>v6FreshCatalogFromPlan({...projection,rows:[plan.rows[0]]},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,rows:[...plan.rows,{kind:"OTHER"}]},[job,route])));
 return out;
}


/* novel_sync_v6/delta_catalog.gs */
/* Incremental pure route/format resolution. The complete current claim graph
 * and global collisions are always rebuilt. No cached authority or bytes. */
function v6DeltaRoutePolicyPin(S,io,snapshot,policyPin){
 if(!snapshot?.catalogIdentity||!snapshot.ledger||typeof snapshot.ledger.epoch!=="string"||!/^[a-f0-9]{64}$/.test(policyPin||""))throw Error("V6_DELTA_POLICY");
 return io.digest(S.canonical(["V6_DELTA_ROUTE_V1",policyPin,snapshot.ledger.epoch,snapshot.catalogIdentity.artifactPins,snapshot.binding]));
}
/* Conservative closure over current parent edges. Deleted/missing parents
 * are keys too; a newly present ancestor invalidates its dependent sources.
 * Affected includes every changed ID and every current descendant. */
function v6DeltaAffectedIds(rows,diff,maxIds){
 if(!diff||diff.status!=="DELTA"||!Array.isArray(diff.changedIds)||!Number.isSafeInteger(maxIds)||maxIds<1)return null;
 const affected=new Set(diff.changedIds);
 if(affected.size>maxIds)return null;
 if(!affected.size)return affected;
 const children=new Map();
 for(const [id,r] of Object.entries(rows)){
  if(!r||r.id!==id||!Array.isArray(r.parents))return null;
  for(const parent of r.parents){if(typeof parent!=="string")return null;if(!children.has(parent))children.set(parent,[]);children.get(parent).push(id);}
 }
 const queue=[...affected];
 for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])||[]){if(affected.has(child))continue;affected.add(child);if(affected.size>maxIds)return null;queue.push(child);}
 return affected;
}
function createV6DeltaRouteMemo(S,io,core,format,routes,prior={},affected=null,cacheCandidates=false){
 core.validate(routes);
 const same=(a,b)=>S.canonical(a)===S.canonical(b),clean=x=>JSON.parse(JSON.stringify(x)),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),validId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),next=Object.create(null),metaMemo=new WeakMap(),folderMaps=new WeakMap(),stats={routeComputed:0,routeReused:0,formatComputed:0,formatReused:0,uncacheable:0,shardReused:0,candidateReused:0,candidateComputed:0};
 // Callers supply immutable rows from a single verified snapshot.
 function metaKey(m){
  if(!m||typeof m!=="object"||!validId(m.id))return null;
  if(!metaMemo.has(m))metaMemo.set(m,io.digest(S.canonical(clean(m))));
  return metaMemo.get(m);
 }
 function lineage(m,folders){
  if(!folders||typeof folders!=="object"||own(folders,m.id)||!Array.isArray(m.parents)||m.parents.length!==1||!validId(m.parents[0]))return null;
  let memo=folderMaps.get(folders);if(!memo){memo=new Map();folderMaps.set(folders,memo);}
  const root=m.parents[0];if(memo.has(root))return memo.get(root);
  const chain=[],seen=new Set([m.id]);let p=root;
  while(true){
   if(!validId(p)||seen.has(p)||seen.size>=128){memo.set(root,null);return null;}
   seen.add(p);
   if(!own(folders,p)){chain.push([p,null]);break;}
   const f=folders[p],k=metaKey(f);
   if(!k||f.id!==p||!Array.isArray(f.parents)||f.parents.length!==1){memo.set(root,null);return null;}
   chain.push([p,k]);p=f.parents[0];
  }
  const value=io.digest(S.canonical(chain));memo.set(root,value);return value;
 }
 function resolve(table,m,folders){
  if(table!==routes){stats.uncacheable++;return core.resolve(table,m,folders);}
  // The shard diff is bound to the exact prior inventory of this memo.
  // It covers all current descendants; never use it for an unknown prior row.
  if(affected instanceof Set&&m&&validId(m.id)&&!affected.has(m.id)&&own(prior,m.id)){
   if(next[m.id])return next[m.id].route;
   const old=prior[m.id];
   if(old&&hex(old.metaKey)&&hex(old.ancestorKey)&&hex(old.key)){
    next[m.id]=clean(old);delete next[m.id].candidates;metaMemo.set(m,old.metaKey);stats.routeReused++;stats.shardReused++;return next[m.id].route;
   }
  }
  const mk=metaKey(m),ak=mk&&lineage(m,folders);
  if(!hex(mk)||!hex(ak)){stats.uncacheable++;return core.resolve(table,m,folders);}
  const key=io.digest(S.canonical([mk,ak])),id=m.id,current=next[id];
  if(current&&current.key===key)return current.route;
  const old=own(prior,id)?prior[id]:null;
  if(old&&old.key===key&&old.metaKey===mk&&old.ancestorKey===ak){
   next[id]=clean(old);delete next[id].candidates;stats.routeReused++;return next[id].route;
  }
  const route=core.resolve(table,m,folders);stats.routeComputed++;
  next[id]={id,key,metaKey:mk,ancestorKey:ak,route:clean(route),format:null};
  return next[id].route;
 }
 const planned=new Set();
 function plan(m,route){
  const row=m&&next[m.id],mk=metaKey(m);
  if(!row||row.metaKey!==mk||!same(row.route,route)){stats.uncacheable++;return format.plan(m,route);}
  if(row.format!==null){
   if(!planned.has(row.id)){stats.formatReused++;planned.add(row.id);}return row.format;
  }
  row.format=clean(format.plan(m,route));stats.formatComputed++;planned.add(row.id);return row.format;
 }
 function rememberCandidate(g,job){
  if(!cacheCandidates)return;
  const row=next[g.sourceId];if(!row)return;
  if(!row.candidates)row.candidates=Object.create(null);
  row.candidates[g.representation]={g:clean(g),job:clean(job)};
 }
 function reuseCandidate(g,r,report,gitEntry,stage){
  if(!cacheCandidates||!(affected instanceof Set)||affected.has(r.id)||!next[r.id])return null;
  const row=next[r.id],old=prior[r.id]?.candidates?.[g.representation],j=old?.job;
  if(!old||!old.g||!j||Object.keys(j).sort().join(",")!=="gitEntry,key,kind,priority,rep,source,stage"||!same(old.g,g))return null;
  const rep=row.format?.representations?.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  const src={id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null};
  const priority=report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0;
  if(!rep||j.kind!=="ROUTE"||j.key!==JSON.stringify(["ROUTE",r.id,rep.key])||!same(j.rep,rep)||!same(j.source,src)||!same(j.stage,stage)||!same(j.gitEntry,gitEntry)||j.priority!==priority)return null;
  const job=clean(j);rememberCandidate(g,job);stats.candidateReused++;return job;
 }
 function computedCandidate(g,job){if(cacheCandidates){stats.candidateComputed++;rememberCandidate(g,job);}}
 return {core:{...core,resolve},format:{...format,plan},rows:()=>next,stats,reuseCandidate,computedCandidate};
}
function buildV6DeltaRouteStore(S,io,binding){
 const scope="v6_byte_audit_delta_routes",storage="v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%N;};
 function read(r,limit){if(!ref(r))throw Error("V6_DELTA_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_DIGEST");return JSON.parse(raw);}
 function put(value,limit,old=null){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_DELTA_LIMIT");const sha256=io.digest(raw);if(old&&old.sha256===sha256)return old;const r={id:io.put(storage,raw),sha256};if(!same(read(r,limit),value))throw Error("V6_DELTA_READBACK");return r;}
 function validateRow(k,r,i){if(!id(k)||bucket(k)!==i||!r||r.id!==k||!hex(r.key)||!hex(r.metaKey)||!hex(r.ancestorKey)||!r.route||typeof r.route.status!=="string"||r.format!==null&&(!r.format||typeof r.format.status!=="string"))throw Error("V6_DELTA_ROW");}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_REQUEST");
  const h=io.head(scope),empty={rows:Object.create(null),shards:Array(N).fill(null),createdAt:now};
  if(!h)return {...empty,status:"MISS",previous:null};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_POINTER");
  if(h.pin!==pin)return {...empty,status:"POLICY_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.createdAt!==h.createdAt||!int(m.count)||m.count>200000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_MANIFEST");
  const rows=Object.create(null);
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!p.rows||typeof p.rows!=="object"||Array.isArray(p.rows))throw Error("V6_DELTA_SHARD");for(const [k,r] of Object.entries(p.rows)){validateRow(k,r,i);if(rows[k])throw Error("V6_DELTA_DUPLICATE");rows[k]=r;}}
  if(Object.keys(rows).length!==m.count||m.inventory!==undefined&&m.inventory!==null&&!ref(m.inventory))throw Error("V6_DELTA_COUNT");
  return {status:"REUSE",previous:h,rows,shards:m.shards,createdAt:m.createdAt,inventory:m.inventory===undefined?null:m.inventory};
 }
 function publish(prior,pin,rows,guard,inventory=null){
  if(inventory!==null&&!ref(inventory))throw Error("V6_DELTA_INVENTORY_REF");
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N||!rows||Object.keys(rows).length>200000)throw Error("V6_DELTA_PUBLISH");
  const buckets=Array.from({length:N},()=>Object.create(null));
  for(const [k,r] of Object.entries(rows)){const i=bucket(k);validateRow(k,r,i);buckets[i][k]=r;}
  const pages=buckets.map((rows,i)=>Object.keys(rows).length?{schema:1,binding,pin,bucket:i,rows}:null);
  // The optional positive-candidate cache must never crowd out the smaller
  // pure route cache. Prune only oversize buckets, preserving other buckets.
  let candidateOmittedBuckets=0,candidateOmittedRows=0;
  for(const page of pages){
   if(!page||S.canonical(page).length<=MAX)continue;
   let removed=0;
   for(const [id,row] of Object.entries(page.rows))if(row.candidates!==undefined){
    const copy={...row};delete copy.candidates;page.rows[id]=copy;removed++;
   }
   if(removed){candidateOmittedBuckets++;candidateOmittedRows+=removed;}
   if(S.canonical(page).length>MAX)return {status:"BYPASS_CAPACITY",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  }
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&(inventory===null||prior.inventory))return {status:candidateOmittedBuckets?"UNCHANGED_CANDIDATES_PRUNED":"UNCHANGED",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  const m={schema:1,binding,pin,createdAt:prior.createdAt,count:Object.keys(rows).length,shards,...(inventory?{inventory}:{})},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_POINTER_READBACK");
  return {status:candidateOmittedBuckets?"PUBLISHED_CANDIDATES_PRUNED":"PUBLISHED",writtenBuckets:changed,candidateOmittedBuckets,candidateOmittedRows};
 }
 return {load,publish};
}
function testV6DeltaRouteMemo(S,makeCore,makeFormat){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},core=makeCore(),format=makeFormat(),folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),source=(id,name,parent="src",version="1",mime="text/plain")=>({id,name,mime,version,parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}});
 const rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120};
 const table={schema:1,revision:1,rules:[rule,{...rule,key:"plain",sourceId:"plain",sourceName:"設定",destination:"小說/Other/設定",layout:"plain",projectId:"p2",lineId:"l2",descendants:"preserve"}]},binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),plain:folder("plain","設定","root"),sub:folder("sub","子","plain"),a:source("a","121_甲.txt"),b:source("b","122_乙.txt"),c:source("c","原稿","sub","1","application/vnd.google-apps.document")};
 delete table.rules[1].firstChapter;
 const clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>S.canonical(a)===S.canonical(b),ledger=r=>({scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows:r});
 const run=(r,prior={})=>{const memo=createV6DeltaRouteMemo(S,io,core,format,table,prior),index=buildV6ClaimIndex(memo.core,memo.format,ledger(r),table,binding,null),full=buildV6ClaimIndex(core,format,ledger(r),table,binding,null);for(const k of Object.keys(r)){const a=index.source(k),b=full.source(k);if(!same(a,b))throw Error("delta source differs "+k);for(const rep of a?.plan?.representations||[]){const x={path:rep.path,sourceId:k,sourceVersion:a.meta.version,representation:rep.key,mime:rep.mime};if(!same(index.claim(rep.path,x),full.claim(rep.path,x)))throw Error("delta claim differs "+k);}}if(!same(index.reviews,full.reviews))throw Error("delta reviews differ");return {memo,index};};
 let initial=run(rows);ok("cold claims match independent full build",initial.memo.stats.routeComputed===3&&initial.memo.stats.formatComputed===3);
 let warm=run(clone(rows),initial.memo.rows());ok("unchanged snapshot reuses every pure route and format",warm.memo.stats.routeComputed===0&&warm.memo.stats.routeReused===3&&warm.memo.stats.formatReused===3);
 let changed=clone(rows);changed.a.version="2";let x=run(changed,warm.memo.rows());ok("one changed file recomputes one route and one format",x.memo.stats.routeComputed===1&&x.memo.stats.formatComputed===1&&x.memo.stats.routeReused===2);
 changed=clone(rows);changed.sub.name="重新命名";x=run(changed,warm.memo.rows());ok("ancestor rename invalidates only its descendants",x.memo.stats.routeComputed===1&&x.index.source("c").plan.representations[0].path.includes("重新命名"));
 changed=clone(rows);changed.a.name="122_新名.txt";x=run(changed,warm.memo.rows());const b=x.index.source("b"),rep=b.plan.representations[0],claim={path:rep.path,sourceId:"b",sourceVersion:"1",representation:rep.key,mime:rep.mime};ok("changed chapter can invalidate reused peer claim",x.memo.stats.routeComputed===1&&x.index.claim(rep.path,claim).conflict===true);
 changed=clone(rows);changed.a.parents=["mirror"];x=run(changed,warm.memo.rows());ok("move to mirror never keeps old source claim",x.index.source("a")===null);
 changed=clone(rows);changed.a.originMeta.shared=true;x=run(changed,warm.memo.rows());ok("permission metadata invalidates pure cache entry",x.memo.stats.routeComputed===1);
 changed=clone(rows);changed.a.originMeta.tags={novelV6Writer:"writer"};x=run(changed,warm.memo.rows());ok("managed artifact change not reused as source",x.index.source("a")===null);
 changed=clone(rows);delete changed.a;x=run(changed,warm.memo.rows());ok("deleted source drops cached row",!x.memo.rows().a&&x.index.source("a")===null);
 changed=clone(rows);changed.a.status="UNAVAILABLE_KEEP_HISTORY";x=run(changed,warm.memo.rows());ok("unavailable source has no live cache entry",!x.memo.rows().a);
 changed=clone(rows);changed.sub.parents=["sub"];x=run(changed,warm.memo.rows());ok("cyclic ancestor bypasses cache",x.memo.stats.uncacheable>0&&x.index.source("c")===null);
 changed=clone(rows);changed.a.name="無章號.txt";x=run(changed,warm.memo.rows());ok("unresolved route can block previously valid reused peer",x.index.claim(rep.path,claim)===null);
 const snap={ledger:ledger(rows),binding,catalogIdentity:{artifactPins:{transfer:{ptr:"a"}}}},pin="a".repeat(64);ok("artifact state and policy changes invalidate memo generation",v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,{...snap,catalogIdentity:{artifactPins:{transfer:{ptr:"b"}}}},pin)&&v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,snap,"b".repeat(64)));
 const objects=new Map(),heads=new Map();let seq=0;Object.assign(io,{put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)});
 const store=buildV6DeltaRouteStore(S,io,"f".repeat(64)),cold=store.load(pin,1000,60000);ok("cold private memo persisted",store.publish(cold,pin,warm.memo.rows(),()=>true).status==="PUBLISHED");
 let p=store.load(pin,2000,60000);ok("sealed memo round trip",same(p.rows,warm.memo.rows()));
 x=run({...rows,a:{...rows.a,version:"2"}},p.rows);const updated=store.publish(p,pin,x.memo.rows(),()=>true);ok("one file changes one immutable bucket",updated.status==="PUBLISHED"&&updated.writtenBuckets===1);
 p=store.load(pin,3000,60000);ok("unchanged memo avoids all writes",store.publish(p,pin,p.rows,()=>true).status==="UNCHANGED");
 ok("expiry not extended by incremental publication",store.load(pin,61000,60000).status==="EXPIRED"&&store.load("b".repeat(64),3000,60000).status==="POLICY_CHANGED");
 const before=heads.get("v6_byte_audit_delta_routes");let calls=0;ok("revocation preserves prior pointer",store.publish(p,pin,warm.memo.rows(),()=>++calls===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_routes"),before));
 const m=JSON.parse(objects.get(before.ref.id)),first=m.shards.find(Boolean);objects.set(first.id,"tampered");ok("tampered dependency bucket rejected",fails(()=>store.load(pin,3000,60000)));
 return out;
}

function testV6ShardInventoryDelta(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map(),reads=[];
 let seq=0;const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,raw)=>{const id="o"+(++seq);objects.set(id,raw);return id;},get:k=>{reads.push(k);return objects.get(k);},lock:f=>f()};
 const store=S.build(io,"inventory_user"),row=(id,parent="src",version="1")=>({id,parents:[parent],version,epoch:"e"}),rows={src:row("src","root"),sub:row("sub","src"),a:row("a","sub"),b:row("b","src"),other:row("other","root")};
 const state=(revision,r,epoch="e")=>({schema:1,scope:"inventory_user",revision,epoch,phase:"LIVE",complete:true,rows:r,receipts:{}});
 const same=(a,b)=>S.canonical(a)===S.canonical(b);
 store.transaction(null,()=>state(0,rows));const base=store.load();
 store.transaction(0,()=>state(1,{...rows,a:row("a","sub","2")}));let now=store.load();reads.length=0;
 let d=store.diffRows(base.ptr,now,4,100);
 ok("one changed shard reads only old manifest and changed shard",d.status==="DELTA"&&d.changedBuckets===1&&same(d.changedIds,["a"])&&reads.length===2);
 ok("same manifest requires no prior object read",(()=>{reads.length=0;const x=store.diffRows(now.ptr,now,4,100);return x.status==="DELTA"&&x.changedIds.length===0&&reads.length===0;})());
 store.transaction(1,()=>({...state(2,now.state.rows),changeCursor:"later"}));let header=store.load();reads.length=0;
 d=store.diffRows(now.ptr,header,4,100);ok("header-only cursor advancement reads no previous shards",d.status==="DELTA"&&d.changedBuckets===0&&reads.length===1);
 let next={...header.state.rows,sub:row("sub","other","2"),newdoc:row("newdoc","sub")};delete next.b;
 store.transaction(2,()=>state(3,next));let moved=store.load();
 d=store.diffRows(header.ptr,moved,16,100);ok("addition removal and folder move all identified",d.status==="DELTA"&&same(d.changedIds,["b","newdoc","sub"]));
 let affected=v6DeltaAffectedIds(moved.state.rows,d,100);ok("changed folder transitively reaches unchanged descendants only",affected.has("a")&&affected.has("newdoc")&&affected.has("b")&&!affected.has("other")&&!affected.has("src"));
 ok("closure size cap falls back",v6DeltaAffectedIds(moved.state.rows,d,2)===null);
 ok("changed ID cap falls back",store.diffRows(header.ptr,moved,16,1).status==="FULL_REQUIRED");
 ok("changed bucket cap falls back when exceeded",d.changedBuckets>1&&store.diffRows(header.ptr,moved,1,100).status==="FULL_REQUIRED");
 ok("unavailable older manifest falls back",store.diffRows({id:"missing",sha256:"a".repeat(64)},moved,16,100).status==="FULL_REQUIRED");
 ok("stale current pointer rejected",fails(()=>store.diffRows(base.ptr,now,16,100)));
 const bad=moved.manifest.shards.find((r,i)=>r.sha256!==header.manifest.shards[i].sha256);
 const old=header.manifest.shards.find((r,i)=>r.sha256!==moved.manifest.shards[i].sha256),oldRaw=objects.get(old.id);
 objects.set(old.id,"tampered");ok("corrupt older changed shard cannot support reuse",store.diffRows(header.ptr,moved,16,100).status==="FULL_REQUIRED");objects.set(old.id,oldRaw);
 const missing={a:row("a","missing"),b:row("b","a")};
 affected=v6DeltaAffectedIds(missing,{status:"DELTA",changedIds:["missing"]},100);ok("missing or restored parent reaches all dependent descendants",affected.has("a")&&affected.has("b"));
 affected=v6DeltaAffectedIds({a:row("a","b"),b:row("b","a")},{status:"DELTA",changedIds:["a"]},100);ok("cycle closure terminates without dropping members",affected.size===2);
 ok("malformed dependency graph conservatively falls back",v6DeltaAffectedIds({a:{id:"a"}},{status:"DELTA",changedIds:["x"]},100)===null);
 store.transaction(3,()=>state(4,moved.state.rows,"new_epoch"));let newer=store.load();ok("epoch change forces full fallback",store.diffRows(moved.ptr,newer,16,100).status==="FULL_REQUIRED");
 ok("stored old state immutable",same(base.state.rows,rows)&&!!bad);
 reads.length=0;const pinned=store.loadHeader(),pinnedFull=store.loadFromHeader(pinned);
 ok("pinned header full read saves exactly one manifest read and checks all sixteen shards",reads.length===17&&same(pinnedFull.state,newer.state));
 ok("a copied or cross-store header cannot be used as a trusted read token",fails(()=>store.loadFromHeader({...pinned}))&&fails(()=>S.build(io,"inventory_user").loadFromHeader(pinned)));
 const pointerBefore=heads.get("inventory_user");heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});ok("pinned read refuses changed current pointer",fails(()=>store.loadFromHeader(pinned)));heads.set("inventory_user",pointerBefore);
 const pinShard=newer.manifest.shards[0],pinRaw=objects.get(pinShard.id);objects.set(pinShard.id,"tampered");ok("pinned header still rejects current shard corruption",fails(()=>store.loadFromHeader(pinned)));objects.set(pinShard.id,pinRaw);
 pinned.manifest.shards[0]={id:"invented",sha256:"b".repeat(64)};ok("caller mutation of returned header cannot redirect trusted reads",same(store.loadFromHeader(pinned).state,newer.state));
 const racing={...io,get:id=>{const raw=io.get(id);if(id===pinShard.id)heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});return raw;}},raceStore=S.build(racing,"inventory_user"),raceHeader=raceStore.loadHeader();
 ok("pointer changed mid-shard read is rejected",fails(()=>raceStore.loadFromHeader(raceHeader)));heads.set("inventory_user",pointerBefore);
 reads.length=0;const ro=NovelV5InventoryRuntime.withStore(S,io,s=>{const l=s.load();return {l,writeRejected:fails(()=>s.transaction(l.state.revision,x=>x))};},true);
 ok("read-only inventory adapter consumes verified header once and rejects mutation",reads.length===17&&ro.l.state.scope==="user"&&ro.writeRejected);
 const routeCache=buildV6DeltaRouteStore(S,io,"a".repeat(64)),pin="b".repeat(64),hash="c".repeat(64),make=(id,extra={})=>({id,key:hash,metaKey:hash,ancestorKey:hash,route:{status:"ROUTED"},format:{status:"PLANNED"},...extra}),large=make("doc",{candidates:{RAW:{g:{},job:{padding:"x".repeat(768*1024)}}}}),small=make("peer",{candidates:{RAW:{g:{},job:{key:"small"}}}});
 let cp=routeCache.load(pin,1000,60000),rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("oversize optional candidate cache prunes only its bucket and still publishes route memo",rr.status==="PUBLISHED_CANDIDATES_PRUNED"&&rr.candidateOmittedBuckets===1&&rr.candidateOmittedRows===1);
 cp=routeCache.load(pin,2000,60000);
 ok("capacity fallback retains pure route and unaffected candidate bucket",!!cp.rows.doc.route&&!cp.rows.doc.candidates&&cp.rows.peer.candidates.RAW.job.key==="small");
 rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("repeated oversize optional candidate prunes without extra writes",rr.status==="UNCHANGED_CANDIDATES_PRUNED"&&rr.writtenBuckets===0);
 const oldPointer=heads.get("v6_byte_audit_delta_routes");
 rr=routeCache.publish(cp,pin,{doc:make("doc",{route:{status:"ROUTED",padding:"x".repeat(768*1024)}})},()=>true,newer.ptr);
 ok("oversize pure route still fails safely without changing cache pointer",rr.status==="BYPASS_CAPACITY"&&same(heads.get("v6_byte_audit_delta_routes"),oldPointer));
 return out;
}


/* novel_sync_v6/delta_git_tree.gs */
/* Content-addressed Git tree delta for the private audit catalog only.
 * Reuse same-path unchanged subtree SHAs; fetch changed directories only.
 * No blob transfer, publication or authority. Root commit is always re-read. */
function v6DeltaTreeEntries(tree,sha,recursive){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),seen=new Set();
 if(!hash(sha)||!tree||tree.sha!==sha||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_DELTA_TREE_INCOMPLETE");
 const rows=[];
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||!e.path||e.path.length>4096||e.path.split("/").some(p=>!p||p==="."||p==="..")||!recursive&&e.path.includes("/")||/[\u0000]/.test(e.path)||seen.has(e.path)||!hash(e.sha)||!(e.type==="tree"&&e.mode==="040000"||e.type==="blob"&&["100644","100755","120000"].includes(e.mode)||e.type==="commit"&&e.mode==="160000")||e.type==="blob"&&(!Number.isSafeInteger(e.size)||e.size<0))throw Error("V6_DELTA_TREE_ENTRY");
  seen.add(e.path);rows.push({path:e.path,type:e.type,mode:e.mode,sha:e.sha,...(e.type==="blob"?{size:e.size}:{})});
 }
 rows.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 if(recursive){
  const map=new Map(rows.map(r=>[r.path,r]));
  for(const r of rows){const i=r.path.lastIndexOf("/");if(i>=0&&map.get(r.path.slice(0,i))?.type!=="tree")throw Error("V6_DELTA_TREE_PARENT");}
 }
 return rows;
}
function v6ResolveDeltaGitTree(get,head,prior=null,maxChanged=24){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!hash(head)||!Number.isSafeInteger(maxChanged)||maxChanged<1||maxChanged>64)throw Error("V6_DELTA_TREE_REQUEST");
 const commit=get("/git/commits/"+head),root=commit?.tree?.sha;
 if(commit?.sha!==head||!hash(root))throw Error("V6_DELTA_TREE_COMMIT");
 const old=prior?v6DeltaTreeEntries(prior,prior.sha,true):[],byPath=new Map(old.map(x=>[x.path,x])),children=new Map();
 for(const r of old){const parent=r.path.includes("/")?r.path.slice(0,r.path.lastIndexOf("/")):"";if(!children.has(parent))children.set(parent,[]);children.get(parent).push(r);}
 let reads=0,reused=0,rows=[],status="DELTA";
 function emit(r){if(rows.length>=100000)throw Error("V6_DELTA_TREE_LIMIT");rows.push(r);}
 const limit=()=>{const e=Error("V6_DELTA_TREE_BUDGET");e.deltaTreeFallback=true;throw e;};
 function copy(path,depth){if(depth>128)limit();for(const r of children.get(path)||[]){emit(r);if(r.type==="tree")copy(r.path,depth+1);}}
 function walk(path,sha,depth){
  if(depth>128)limit();
  const oldSha=path?byPath.get(path)?.type==="tree"?byPath.get(path).sha:null:prior?.sha;
  if(oldSha===sha){reused++;copy(path,depth);return;}
  if(++reads>maxChanged)limit();
  const entries=v6DeltaTreeEntries(get("/git/trees/"+sha),sha,false);
  for(const e of entries){const p=path?path+"/"+e.path:e.path,r={...e,path:p};emit(r);if(r.type==="tree")walk(p,r.sha,depth+1);}
 }
 if(prior){
  try{walk("",root,0);rows=v6DeltaTreeEntries({sha:root,truncated:false,tree:rows},root,true);if(root===prior.sha)status="ROOT_REUSED";}
  catch(e){if(!e.deltaTreeFallback)throw e;status="FULL_FALLBACK";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 }else{status="FULL";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 const next=new Map(rows.map(x=>[x.path,x]));let changedPaths=0;
 for(const [p,r] of next){const x=byPath.get(p);if(!x||x.sha!==r.sha||x.type!==r.type||x.mode!==r.mode||x.size!==r.size)changedPaths++;}
 for(const p of byPath.keys())if(!next.has(p))changedPaths++;
 return {tree:{sha:root,truncated:false,tree:rows},status,changedPaths,changedTreeReads:Math.min(reads,maxChanged),reusedSubtrees:reused};
}
function buildV6DeltaGitTreeStore(S,io,binding){
 const scope="v6_byte_audit_delta_git",storage="v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256),same=(x,y)=>S.canonical(x)===S.canonical(y);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)%N;};
 function read(r,max){if(!ref(r))throw Error("V6_DELTA_GIT_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_GIT_DIGEST");return JSON.parse(raw);}
 function put(v,max,old=null){const raw=S.canonical(v),digest=io.digest(raw);if(raw.length>max)throw Error("V6_DELTA_GIT_SIZE");if(old?.sha256===digest)return old;const r={id:io.put(storage,raw),sha256:digest};if(!same(read(r,max),v))throw Error("V6_DELTA_GIT_READBACK");return r;}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_GIT_REQUEST");
  const h=io.head(scope),empty={tree:null,shards:Array(N).fill(null),createdAt:now,previous:h};
  if(!h)return {...empty,status:"MISS"};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!sha(h.root)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_GIT_POINTER");
  if(h.pin!==pin||now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED_OR_POLICY_CHANGED"};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.root!==h.root||m.createdAt!==h.createdAt||!int(m.count)||m.count>100000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_GIT_MANIFEST");
  const rows=[];
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!Array.isArray(p.rows)||p.rows.some(x=>!x||typeof x.path!=="string"||bucket(x.path)!==i))throw Error("V6_DELTA_GIT_SHARD");for(const x of p.rows)rows.push(x);}
  if(rows.length!==m.count)throw Error("V6_DELTA_GIT_COUNT");
  const tree={sha:m.root,truncated:false,tree:v6DeltaTreeEntries({sha:m.root,truncated:false,tree:rows},m.root,true)};
  return {status:"REUSE",tree,shards:m.shards,createdAt:m.createdAt,previous:h};
 }
 function publish(prior,pin,tree,guard){
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N)throw Error("V6_DELTA_GIT_PUBLISH");
  const rows=v6DeltaTreeEntries(tree,tree.sha,true),buckets=Array.from({length:N},()=>[]);
  for(const x of rows)buckets[bucket(x.path)].push(x);
  const pages=buckets.map((rows,i)=>rows.length?{schema:1,binding,pin,bucket:i,rows}:null);
  if(pages.some(p=>p&&S.canonical(p).length>MAX))return {status:"BYPASS_CAPACITY",writtenBuckets:0};
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&prior.tree.sha===tree.sha)return {status:"UNCHANGED",writtenBuckets:0};
  const m={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,count:rows.length,shards},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_GIT_POINTER_READBACK");
  return {status:"PUBLISHED",writtenBuckets:changed};
 }
 return {load,publish};
}
function testV6DeltaGitTree(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},h=c=>c.repeat(40),a=h("a"),b=h("b"),c=h("c"),d=h("d"),e=h("e"),f=h("f"),g=h("1"),i=h("2"),j=h("3"),k=h("4"),path="小說",dir=(path,sha)=>({path,type:"tree",mode:"040000",sha}),file=(path,sha)=>({path,type:"blob",mode:"100644",sha,size:4}),T=(sha,tree)=>({sha,truncated:false,tree}),old=T(c,[dir(path,d),dir(path+"/甲",e),file(path+"/甲/a.txt",g),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]),next=T(j,[dir(path,k),dir(path+"/甲",b),file(path+"/甲/a.txt",i),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]);
 const map=new Map([["/git/commits/"+a,{sha:a,tree:{sha:c}}],["/git/commits/"+b,{sha:b,tree:{sha:j}}],["/git/trees/"+c+"?recursive=1",old],["/git/trees/"+j+"?recursive=1",next],["/git/trees/"+j,T(j,[dir(path,k)])],["/git/trees/"+k,T(k,[dir("甲",b),dir("乙",f)])],["/git/trees/"+b,T(b,[file("a.txt",i)])]]);
 const calls=[],get=p=>{calls.push(p);if(!map.has(p))throw Error("unexpected "+p);return map.get(p);},same=(x,y)=>S.canonical(x)===S.canonical(y);
 const cold=v6ResolveDeltaGitTree(get,a);ok("cold full recursive tree",cold.status==="FULL"&&calls.length===2);
 calls.length=0;const warm=v6ResolveDeltaGitTree(get,a,cold.tree);ok("same root uses only commit read",warm.status==="ROOT_REUSED"&&calls.length===1&&same(warm.tree,cold.tree));
 calls.length=0;const delta=v6ResolveDeltaGitTree(get,b,cold.tree);ok("only changed directory chain fetched",delta.status==="DELTA"&&delta.changedTreeReads===3&&delta.reusedSubtrees===1&&!calls.includes("/git/trees/"+f)&&!calls.some(x=>x.includes("recursive")));
 ok("delta result exactly matches full recursive tree",same(delta.tree,{sha:j,truncated:false,tree:v6DeltaTreeEntries(next,j,true)})&&delta.changedPaths===3);
 calls.length=0;const fall=v6ResolveDeltaGitTree(get,b,cold.tree,1);ok("bounded delta falls back to complete recursive tree",fall.status==="FULL_FALLBACK"&&same(fall.tree,delta.tree)&&calls.includes("/git/trees/"+j+"?recursive=1"));
 const original=map.get("/git/trees/"+b);map.set("/git/trees/"+b,{...original,truncated:true});ok("truncated delta never accepted",fails(()=>v6ResolveDeltaGitTree(get,b,cold.tree)));map.set("/git/trees/"+b,original);
 ok("orphaned recursive path rejected",fails(()=>v6DeltaTreeEntries(T(c,[file("missing/a.txt",g)]),c,true)));
 const moved=T(b,[file("new.txt",i)]);map.set("/git/trees/"+b,moved);const mv=v6ResolveDeltaGitTree(get,b,cold.tree);ok("removed and added path tracked without assuming rename",mv.changedPaths===4&&mv.tree.tree.some(x=>x.path.endsWith("new.txt"))&&!mv.tree.tree.some(x=>x.path.endsWith("a.txt")));
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest,head:s=>heads.get(s)||null,setHead:(s,v)=>heads.set(s,v),put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)},pin="a".repeat(64),store=buildV6DeltaGitTreeStore(S,io,"b".repeat(64));
 let prior=store.load(pin,1000,60000);ok("tree store initial publication",store.publish(prior,pin,cold.tree,()=>true).status==="PUBLISHED");
 prior=store.load(pin,2000,60000);ok("tree store roundtrip",same(prior.tree,cold.tree));
 ok("identical tree no new private objects",store.publish(prior,pin,cold.tree,()=>true).status==="UNCHANGED");
 ok("delta tree publishes changed buckets only",store.publish(prior,pin,delta.tree,()=>true).writtenBuckets<16);
 prior=store.load(pin,3000,60000);ok("full refresh expiry not renewed by delta",store.load(pin,61000,60000).tree===null);
 const before=heads.get("v6_byte_audit_delta_git");let n=0;ok("revocation preserves prior tree pointer",store.publish(prior,pin,cold.tree,()=>++n===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_git"),before));
 const m=JSON.parse(objects.get(before.ref.id));objects.set(m.shards.find(Boolean).id,"tampered");ok("tampered cached tree blocked",fails(()=>store.load(pin,3000,60000)));
 return out;
}


/* novel_sync_v6/shared_inventory.gs */
/* V6 independent shared-drive metadata census. No source bytes, routes, grants or public writes. */
function v6SharedDriveId(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,140}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function v6SharedFileId(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function v6SharedToken(x){return typeof x==="string"&&x.length>0&&x.length<=4096;}
function v6SharedCheckpointScope(x){return x==="v6_shared_roster"||x==="v6_shared_visible"||typeof x==="string"&&x.startsWith("v6_shared_drive_")&&v6SharedDriveId(x.slice(16));}
function v6SharedProvider(api,core,b){
 // Require actual envelopes before the historical adapter normalizes omitted arrays.
 const envelope=(r,k)=>{if(!r||r.incompleteSearch===true||r[k]!==undefined&&!Array.isArray(r[k]))throw Error("V6_SHARED_PROVIDER_ENVELOPE");return r;};
 const paged=(r,k)=>{envelope(r,k);if(r.nextPageToken!==undefined&&!v6SharedToken(r.nextPageToken))throw Error("V6_SHARED_PROVIDER_TOKEN");return r;};
 const adapted={
  Drives:{list:o=>{const r=paged(api.Drives.list(o),"drives");for(const d of r.drives||[])if(!d||!v6SharedDriveId(d.id))throw Error("V6_SHARED_DRIVE_ID");return r;}},
  Files:{list:o=>{const r=paged(api.Files.list(o),"files");for(const f of r.files||[])if(!f||f.driveId!==o.driveId||typeof f.trashed!=="boolean")throw Error("V6_SHARED_SCOPE_MISMATCH");return r;}},
  Changes:{getStartPageToken:o=>api.Changes.getStartPageToken(o),list:(t,o)=>{const r=paged(api.Changes.list(t,o),"changes");if(r.newStartPageToken!==undefined&&!v6SharedToken(r.newStartPageToken))throw Error("V6_SHARED_PROVIDER_TOKEN");for(const c of r.changes||[])if(!c||c.changeType!=="drive"&&(!c.removed&&(!c.file||c.file.id!==c.fileId||c.file.driveId!==o.driveId||typeof c.file.trashed!=="boolean")))throw Error("V6_SHARED_CHANGE_SCOPE");return r;}}
 };
 return core.provider(adapted,b);
}
function v6SharedInventoryStep(S,L,D,io,provider,env){
 if(!env||typeof env.current!=="function"||typeof env.epoch!=="function"||!env.current())throw Error("V6_SHARED_METADATA_APPROVAL");
 const scope="v6_shared_roster",same=(a,b)=>S.canonical(a)===S.canonical(b),check=()=>{if(!env.current())throw Error("V6_SHARED_CONTROL_CHANGED");},guarded=fn=>{check();const r=fn();check();return r;};
 return io.lock(()=>{
  check();const local={...io,lock:fn=>fn(),setHead:(k,p)=>{check();io.setHead(k,p);}};
  const roster=S.build(local,scope);
  let load=roster.load(),s=load?.state||{schema:1,scope,revision:-1,round:1,phase:"ROSTER",cursor:null,seen:[],after:null,rows:{},receipts:{}};
  const valid=s.schema===1&&s.scope===scope&&Number.isSafeInteger(s.revision)&&Number.isSafeInteger(s.round)&&s.round>0&&["ROSTER","DISPATCH"].includes(s.phase)&&Array.isArray(s.seen)&&s.seen.length<=256&&s.seen.every(x=>/^[a-f0-9]{64}$/.test(x))&&(s.cursor===null||v6SharedToken(s.cursor))&&(s.after===null||v6SharedDriveId(s.after))&&Object.keys(s.rows).length<=2000&&Object.entries(s.rows).every(([id,r])=>v6SharedDriveId(id)&&r.id===id&&typeof r.visible==="boolean"&&Number.isSafeInteger(r.generation)&&r.generation>0&&Number.isSafeInteger(r.seenRound)&&r.seenRound<=s.round&&["NOT_SCANNED","LIST","REPLAY","CHANGE_REPLAY","LIVE","RESCAN_REQUIRED","ACCESS_REVIEW","PROVIDER_REVIEW","NOT_OBSERVED"].includes(r.status));
  if(!valid)throw Error("V6_SHARED_ROSTER_STATE");
  function commit(n){check();const result=roster.transaction(load?s.revision:null,()=>({...n,revision:s.revision+1}));s=result.state;load={state:s};return s;}
  function summary(status){const a=Object.values(s.rows),active=a.filter(r=>r.visible);return {status,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION",sharedProgress:{round:s.round,rosterComplete:s.phase==="DISPATCH",observed:active.length,historical:a.length-active.length,live:active.filter(r=>r.status==="LIVE").length,review:active.filter(r=>["ACCESS_REVIEW","PROVIDER_REVIEW"].includes(r.status)).length},freshWholeScope:false};}
  function restartRoster(status){commit({...s,round:s.round+1,phase:"ROSTER",cursor:null,seen:[],after:null});return summary(status);}
  const denied=e=>[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code))&&!e?.v5Deferred;
  const expired=e=>{const n=Number(e?.httpStatus||e?.statusCode||e?.code);return !e?.v5Deferred&&(n===410||e?.ruleInventoryCursorExpired===true||((n===400||!Number.isFinite(n))&&/(?:page.?token|change.?token).{0,80}(?:invalid|expired)|(?:invalid|expired).{0,80}(?:page.?token|change.?token)/i.test(String(e?.message||""))));};
  if(s.phase==="ROSTER"){
   let p;try{p=guarded(()=>provider.roster(s.cursor));}catch(e){if(s.cursor&&expired(e))return restartRoster("SHARED_ROSTER_RESTARTED");throw e;}
   if(!p||!Array.isArray(p.drives)||p.drives.length>1000||p.next!==null&&!v6SharedToken(p.next)||p.drives.some(d=>!d||!v6SharedDriveId(d.id)||d.scope!=="shared_"+d.id))throw Error("V6_SHARED_ROSTER_PAGE");
   const nextHash=p.next===null?null:io.digest(p.next),ids=p.drives.map(d=>d.id);
   if(new Set(ids).size!==ids.length||ids.some(id=>s.rows[id]?.seenRound===s.round)||nextHash!==null&&(s.seen.includes(nextHash)||s.seen.length>=256))return restartRoster("SHARED_ROSTER_REVIEW_REQUIRED");
   const rows={...s.rows};
   for(const id of ids){const old=rows[id],rejoin=old&&!old.visible;rows[id]={id,visible:true,seenRound:s.round,generation:old?old.generation+(rejoin?1:0):1,status:!old||rejoin?"NOT_SCANNED":old.status};}
   if(Object.keys(rows).length>2000)throw Error("V6_SHARED_ROSTER_CAPACITY");
   if(p.next===null)for(const id of Object.keys(rows))if(rows[id].seenRound!==s.round)rows[id]={...rows[id],visible:false,status:"NOT_OBSERVED"};
   commit({...s,rows,cursor:p.next,seen:nextHash===null?[]:[...s.seen,nextHash],phase:p.next===null?"DISPATCH":"ROSTER",after:null});
   return summary(p.next===null?"SHARED_ROSTER_OBSERVED":"SHARED_ROSTER_PAGE_COMMITTED");
  }
  const ids=Object.keys(s.rows).filter(id=>s.rows[id].visible&&(s.after===null||id>s.after)).sort();
  if(!ids.length)return restartRoster("SHARED_ROUND_RECORDED");
  const id=ids[0],entry=s.rows[id],providerScope="shared_"+id,storageScope="v6_shared_drive_"+id,store=S.build(local,storageScope);
  const old=store.loadHeader(),generation=entry.generation;
  const unwrap=o=>o&&{...o,state:{...o.state,scope:providerScope}};
  const wrap=n=>({...n,scope:storageScope,membership:generation});
  const adapted={
   loadHeader:()=>unwrap(store.loadHeader()),load:()=>unwrap(store.load()),
   transaction:(r,f)=>store.transaction(r,x=>wrap(f(x&&{...x,scope:providerScope}))),
   transactionKeys:(r,keys,f)=>store.transactionKeys(r,keys,x=>wrap(f({...x,scope:providerScope})))
  };
  function record(status,extra={}){commit({...s,after:id,rows:{...s.rows,[id]:{...entry,status,...extra}}});return summary(status==="ACCESS_REVIEW"?"SHARED_SCOPE_ACCESS_REVIEW":status==="PROVIDER_REVIEW"?"SHARED_SCOPE_PROVIDER_REVIEW":"SHARED_SCOPE_PAGE_RECORDED");}
  if(old&&old.state.membership!==generation){
   store.transactionKeys(old.state.revision,[],x=>wrap(L.invalidate(x,x.revision,"shared membership changed; preserve history")));
   return record("RESCAN_REQUIRED");
  }
  // Remember digests of list/change pagination tokens for this finite traversal;
  // provider failure never advances a cursor. A terminal change token may repeat.
  let observed=null,providerError=null;
  function call(fn){try{return guarded(fn);}catch(e){providerError=e;throw e;}}
  const checkedPage=(p,isList)=>{if(!p||!Array.isArray(p.items)||p.items.some(x=>!x||(!x.removed&&x.driveId!==id))||p.next!==null&&!v6SharedToken(p.next)||!isList&&(p.next===null?!v6SharedToken(p.final):p.final!==null))throw Error("V6_SHARED_PAGE_SCOPE");const next=p.next===null?null:io.digest(p.next),seen=old?.state.pageSeen||[];if(next!==null&&(seen.includes(next)||seen.length>=512)){const e=Error("V6_SHARED_PAGE_CYCLE");e.ruleInventoryCursorExpired=true;throw e;}observed={next,rosterChanged:!isList&&p.rosterChanged===true};return p;};
  const p={start:x=>call(()=>provider.start(x)),list:(x,c)=>call(()=>checkedPage(provider.list(x,c),true)),changes:(x,c)=>call(()=>checkedPage(provider.changes(x,c),false))};
  const decorated={...adapted,transaction:(r,f)=>adapted.transaction(r,x=>{const n=f(x);return {...n,pageSeen:observed?.next?[...(x?.pageSeen||[]),observed.next]:[]};}),transactionKeys:(r,keys,f)=>adapted.transactionKeys(r,keys,x=>{const n=f(x);return {...n,pageSeen:observed?.next?[...(x.pageSeen||[]),observed.next]:[]};})};
  try{D.tick(L,decorated,p,providerScope,env.epoch());}
  catch(e){
   if(e===providerError&&denied(e))return record("ACCESS_REVIEW",{generation:generation+1});
   if(e===providerError&&expired(e)&&old){store.transactionKeys(old.state.revision,[],x=>wrap({...L.invalidate(x,x.revision,"shared provider cursor expired"),pageSeen:[]}));return record("RESCAN_REQUIRED");}
   if(e===providerError&&!e.v5Deferred&&/^V6_SHARED_/.test(String(e.message))&&e.message!=="V6_SHARED_CONTROL_CHANGED")return record("PROVIDER_REVIEW");
   throw e;
  }
  const latest=store.loadHeader();if(!latest||latest.state.membership!==generation)throw Error("V6_SHARED_SCOPE_READBACK");
  if(latest.state.rosterRefreshRequired||observed?.rosterChanged){
   // A membership event invalidates the scope baseline. Reconfirm roster before dispatch.
   if(latest.state.phase!=="RESCAN_REQUIRED")store.transactionKeys(latest.state.revision,[],x=>{const n=L.invalidate(x,x.revision,"shared roster event");delete n.rosterRefreshRequired;return {...n,pageSeen:[]};});
   commit({...s,rows:{...s.rows,[id]:{...entry,status:"RESCAN_REQUIRED"}},round:s.round+1,phase:"ROSTER",cursor:null,seen:[],after:null});
   return summary("SHARED_ROSTER_REFRESH_REQUIRED");
  }
  return record(latest.state.phase==="LIVE"&&latest.state.complete!==true?"CHANGE_REPLAY":latest.state.phase);
 });
}
function novelV6SharedInventoryLane_(cfg){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const c=nsRuleInventoryConfig_(),b=c.cfg,current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&same(JSON.parse(raw||"null"),cfg)&&cfg.sharedMetadataApproved===true&&b.sharedMetadataApproved===true;
 if(!current()||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||b.rootId!==cfg.bindings.transfer.rootId||!same(b.v6TransferBinding,cfg.bindings.transfer)||!same(b.v6PlacementBinding,cfg.bindings.placement))throw Error("V6_SHARED_METADATA_APPROVAL");
 const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 return v6SharedInventoryStep(NovelV5Store,NovelV5Ledger,NovelV5Drive,nsRuleInventoryIO_(c),v6SharedProvider(api,c.core,b),{current,epoch:()=>Utilities.getUuid()});
}

/* Private metadata review; never a current source permission check or claim. */
function v6SharedReviewPage(roster,state,id,request){
 if(!v6SharedDriveId(id)||!roster||roster.scope!=="v6_shared_roster"||!roster.rows[id]||!request||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after))throw Error("V6_SHARED_REVIEW_INPUT");
 const entry=roster.rows[id],revision=state?.revision??null;
 if(request.after!==null&&(request.rosterRevision===undefined||request.inventoryRevision===undefined)||request.rosterRevision!==undefined&&request.rosterRevision!==roster.revision||request.inventoryRevision!==undefined&&request.inventoryRevision!==revision)throw Error("V6_SHARED_REVIEW_REVISION_CHANGED");
 if(state&&state.scope!=="v6_shared_drive_"+id)throw Error("V6_SHARED_REVIEW_SCOPE");
 const rows=state?.rows||{},ids=Object.keys(rows).sort(),live=x=>x&&x.epoch===state?.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 const snapshot=!!(roster.phase==="DISPATCH"&&entry.visible&&entry.status==="LIVE"&&state&&state.membership===entry.generation&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired);
 const counts={},page=[];let remaining=0;
 function describe(x){
  if(!live(x))return {id:x.id,name:x.name||null,status:"UNAVAILABLE_KEEP_HISTORY",ancestry:"HISTORICAL",path:null};
  if(x.driveId!==id)throw Error("V6_SHARED_REVIEW_ROW_SCOPE");
  let p=x.parents||[],names=[],seen=new Set([x.id]),ancestry="ROOT_RESOLVED";
  if(x.id!==id)while(true){
   if(p.length!==1){ancestry=p.length===0?"NO_PARENT_REVIEW":"MULTIPLE_PARENTS_REVIEW";break;}
   if(p[0]===id)break;
   if(seen.has(p[0])||names.length>=256){ancestry="ANCESTRY_REVIEW";break;}
   const a=rows[p[0]];
   if(!live(a)||a.mime!=="application/vnd.google-apps.folder"||a.driveId!==id){ancestry="PARENT_NOT_OBSERVED";break;}
   seen.add(a.id);names.unshift(a.name);p=a.parents||[];
  }
  const tags=x.originMeta?.tags||{},status=x.mime==="application/vnd.google-apps.folder"?"FOLDER_OBSERVED":x.mime==="application/vnd.google-apps.shortcut"?"SHORTCUT_REVIEW":Object.keys(tags).length?"MANAGED_TAG_REVIEW":"SHARED_SOURCE_AI_REVIEW";
  return {id:x.id,name:x.name,mime:x.mime,version:x.version,parents:x.parents,ancestry,path:ancestry==="ROOT_RESOLVED"?[...names,x.name]:null,status,snapshotObserved:snapshot,publicAuthorized:false};
 }
 for(const k of ids){const x=rows[k];if(!x||x.id!==k)throw Error("V6_SHARED_REVIEW_ROW_ID");const d=describe(x);counts[d.status]=(counts[d.status]||0)+1;if(request.after===null||k>request.after){remaining++;if(page.length<request.limit)page.push(d);}}
 return {authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",rosterRevision:roster.revision,inventoryRevision:revision,scopeObserved:entry.visible,scopeStatus:entry.status,snapshotObserved:snapshot,freshWholeScope:false,counts,total:ids.length,page,nextAfter:remaining>page.length?page[page.length-1].id:null};
}
function novelV6SharedInventoryReview(driveId,request){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),ir=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),cfg=JSON.parse(raw||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||!v6SharedDriveId(driveId)||novelV5ActiveBudget_)throw Error("V6_SHARED_REVIEW_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_INVENTORY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const c=nsRuleInventoryConfig_(),b=c.cfg,same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===ir&&b.sharedMetadataApproved===true&&b.rootId===cfg.bindings?.transfer?.rootId&&same(b.v6TransferBinding,cfg.bindings.transfer)&&same(b.v6PlacementBinding,cfg.bindings.placement);
  if(!current())throw Error("V6_SHARED_REVIEW_APPROVAL");
  // Read-only adapter; no seal creation, no mutation of source or checkpoint.
  const base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_SHARED_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:fn=>fn(),put:()=>{throw Error("V6_SHARED_READ_ONLY");},setHead:()=>{throw Error("V6_SHARED_READ_ONLY");}};
   const roster=NovelV5Store.build(io,"v6_shared_roster").load()?.state;
   if(!roster?.rows[driveId])throw Error("V6_SHARED_REVIEW_SCOPE");
   const state=NovelV5Store.build(io,"v6_shared_drive_"+driveId).load()?.state||null,result=v6SharedReviewPage(roster,state,driveId,request);
   if(!current())throw Error("V6_SHARED_CONTROL_CHANGED");return result;
  });
 }finally{novelV5ActiveBudget_=null;}
}
function testV6SharedInventory(S,L,D,R){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const file=(id,drive,parent=drive,mime="text/plain",version="1")=>({id,name:id,mimeType:mime,parents:[parent],driveId:drive,version,trashed:false,ownedByMe:false,shared:true,size:"3",appProperties:{}});
 function fixture(){
  const f={heads:new Map(),objects:new Map(),seq:0,epoch:0,visible:["A","B"],rosterMode:"normal",listMode:"normal",changeMode:"normal",denied:null,current:true,events:[],afterProvider:null};
  f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(k,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id},get:k=>f.objects.get(k)};
  const check=d=>{if(f.denied===d)throw Object.assign(Error("forbidden"),{code:403});};
  const api={Drives:{list:o=>{f.events.push(["roster",o.pageToken||null]);let r;if(f.rosterMode==="pages")r=o.pageToken==="p2"?{drives:[{id:"B"}]}:o.pageToken==="p1"?{nextPageToken:"p2",drives:[]}:{nextPageToken:"p1",drives:[{id:"A"}]};else if(f.rosterMode==="cycle")r={nextPageToken:"p",drives:[]};else if(f.rosterMode==="duplicate")r={drives:[{id:"A"},{id:"A"}]};else r={drives:f.visible.map(id=>({id}))};if(f.afterProvider)f.afterProvider();return r;}},
   Files:{list:o=>{f.events.push(["list",o.driveId,o.pageToken||null,o]);check(o.driveId);let r={files:[file("doc"+o.driveId,o.driveId)]};if(f.listMode==="pages"&&o.driveId==="A")r=o.pageToken?{files:[file("deep","A","folder")]}:{files:[file("folder","A","A","application/vnd.google-apps.folder")],nextPageToken:"l2"};if(f.listMode==="wrong")r={files:[file("wrong","OTHER")]};if(f.listMode==="incomplete")r={incompleteSearch:true,files:[]};if(f.listMode==="cycle")r={nextPageToken:o.pageToken==="x"?"y":"x",files:[]};if(f.listMode==="expired"&&o.pageToken)throw Object.assign(Error("page token expired"),{code:400});if(f.afterProvider)f.afterProvider();return r;}},
   Changes:{getStartPageToken:o=>{f.events.push(["start",o.driveId]);check(o.driveId);return {startPageToken:"c0"}},list:(t,o)=>{f.events.push(["change",o.driveId,t,o]);check(o.driveId);if(f.changeMode==="expired")throw Object.assign(Error("expired"),{code:410});if(f.changeMode==="event")return {changes:[{changeType:"drive",driveId:o.driveId}],newStartPageToken:"c1"};if(f.changeMode==="pages"&&o.driveId==="A"&&t==="c1")return {changes:[{fileId:"docA",file:file("docA","A","A","text/plain","2")}],nextPageToken:"c2"};if(f.changeMode==="pages"&&t==="c2")return {changes:[{fileId:"deep",removed:true}],newStartPageToken:"c3"};return {changes:[],newStartPageToken:"c1"};} }};
  const b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100};
  const p=v6SharedProvider(api,R,b);
  f.step=()=>v6SharedInventoryStep(S,L,D,f.io,p,{current:()=>f.current,epoch:()=>"e"+(++f.epoch)});
  f.roster=()=>S.build(f.io,"v6_shared_roster").load()?.state;
  f.drive=id=>S.build(f.io,"v6_shared_drive_"+id).load()?.state;
  f.until=pred=>{for(let i=0;i<80;i++){if(pred())return;f.step();}throw Error("fixture did not converge")};
  return f;
 }
 let f=fixture();f.rosterMode="pages";ok("first roster page not complete",f.step().sharedProgress.rosterComplete===false&&f.events.length===1);ok("empty nonterminal roster page preserved",f.step().sharedProgress.rosterComplete===false&&f.roster().cursor==="p2");ok("terminal roster contains both drives",f.step().sharedProgress.observed===2&&f.roster().phase==="DISPATCH");f.listMode="pages";f.step();f.step();ok("independent start tokens before listing",f.events.filter(e=>e[0]==="start").map(e=>e[1]).join(",")==="A,B");f.until(()=>f.drive("A")?.complete&&f.drive("B")?.complete);ok("all pages plus replay required",f.drive("A").rows.deep&&f.drive("B").rows.docB&&f.drive("A").scope!==f.drive("B").scope);
 const calls=f.events.filter(e=>e[0]==="list");ok("explicit shared drive corpus and metadata only",calls.every(e=>e[3].corpora==="drive"&&e[3].driveId===e[1]&&e[3].includeItemsFromAllDrives===true&&e[3].supportsAllDrives===true&&e[3].fields.includes("appProperties")));ok("change requests scoped",f.events.filter(e=>e[0]==="change").every(e=>e[3].driveId===e[1]&&e[3].includeRemoved===true));
 f.changeMode="pages";f.until(()=>f.drive("A")?.changeCursor==="c2");ok("nonterminal live changes not reported live complete",f.drive("A").complete===false&&f.roster().rows.A.status==="CHANGE_REPLAY");f.until(()=>f.drive("A")?.changeCursor==="c3");ok("incremental rename/version and removal retained",f.drive("A").rows.docA.version==="2"&&f.drive("A").rows.deep.status==="UNAVAILABLE_KEEP_HISTORY");
 f.changeMode="normal";f.rosterMode="normal";f.visible=["B"];f.until(()=>f.roster().rows.A.visible===false);ok("lost membership retains old private metadata",f.roster().rows.A.status==="NOT_OBSERVED"&&f.drive("A").rows.docA.version==="2");const gen=f.roster().rows.A.generation;f.visible=["A","B"];f.until(()=>f.roster().rows.A.visible===true);ok("reappearing drive requires new generation",f.roster().rows.A.generation===gen+1&&f.roster().rows.A.status==="NOT_SCANNED");f.until(()=>f.drive("A").membership===gen+1);ok("old ledger invalidated not discarded",f.drive("A").phase==="RESCAN_REQUIRED"&&f.drive("A").rows.docA.version==="2");
 f=fixture();f.denied="A";f.step();ok("denied scope explicit review",f.step().status==="SHARED_SCOPE_ACCESS_REVIEW"&&f.roster().rows.A.status==="ACCESS_REVIEW");f.step();ok("denial does not starve other scopes",f.drive("B").phase==="LIST"&&!f.drive("A"));f.denied=null;f.until(()=>f.drive("A")?.complete);ok("access recovery restarts safely",f.drive("A").membership===f.roster().rows.A.generation);
 f=fixture();f.rosterMode="cycle";f.step();ok("roster cursor cycle restarts incomplete",f.step().status==="SHARED_ROSTER_REVIEW_REQUIRED"&&f.roster().phase==="ROSTER");f=fixture();f.rosterMode="duplicate";ok("duplicate roster page rejected",f.step().status==="SHARED_ROSTER_REVIEW_REQUIRED"&&f.roster().phase==="ROSTER");
 f=fixture();f.afterProvider=()=>{f.current=false};ok("control revoked after provider read prevents pointer",fails(f.step)&&!f.roster());
 f=fixture();f.visible=["A"];f.step();f.step();f.listMode="wrong";f.until(()=>f.roster().rows.A.status==="PROVIDER_REVIEW");ok("cross scope file never enters ledger",!f.drive("A").rows.wrong&&f.drive("A").phase==="LIST");f.listMode="incomplete";f.until(()=>f.roster().phase==="DISPATCH"&&f.roster().after===null);const rev=f.drive("A").revision;ok("incomplete search cannot advance",f.step().status==="SHARED_SCOPE_PROVIDER_REVIEW"&&f.drive("A").revision===rev);
 f=fixture();f.visible=["A"];f.listMode="cycle";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("multi page cycle invalidates ledger",f.drive("A").complete===false);
 f=fixture();f.visible=["A"];f.until(()=>f.drive("A")?.complete);f.changeMode="expired";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("410 keeps prior inventory and invalidates",f.drive("A").rows.docA&&f.drive("A").complete===false);
 f=fixture();f.visible=["A"];f.until(()=>f.drive("A")?.complete);f.changeMode="event";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("drive change event forces roster reconfirmation",f.roster().phase==="ROSTER"&&!f.drive("A").rosterRefreshRequired);
 f=fixture();f.visible=[];ok("empty terminal roster only observed metadata",f.step().sharedProgress.observed===0&&f.roster().phase==="DISPATCH");ok("empty roster refreshes rather than permanently complete",f.step().freshWholeScope===false&&f.roster().phase==="ROSTER");
 f=fixture();f.visible=["A"];f.listMode="pages";f.until(()=>f.drive("A")?.complete);let rr=v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:null,limit:1});ok("bounded private review preserves unknown source and ancestry",rr.page[0].status==="SHARED_SOURCE_AI_REVIEW"&&rr.page[0].path.join("/")==="folder/deep"&&rr.page[0].publicAuthorized===false&&rr.nextAfter==="deep");ok("review page continuation pinned",fails(()=>v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:"deep",limit:1}))&&v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:"deep",limit:1,rosterRevision:rr.rosterRevision,inventoryRevision:rr.inventoryRevision}).page[0].status==="FOLDER_OBSERVED");
 ok("scope checkpoint tags restricted",v6SharedCheckpointScope("v6_shared_roster")&&v6SharedCheckpointScope("v6_shared_visible")&&v6SharedCheckpointScope("v6_shared_drive_A")&&!v6SharedCheckpointScope("v6_shared_drive_constructor")&&!v6SharedCheckpointScope("v6_shared_anything"));
 return out;
}


/* novel_sync_v6/shared_visibility.gs */
/* V6 user-visible corpus (including shared-drive items) and private ID reconciliation.
 * This diagnostic never feeds the owner-only claim or write pipeline. */
function v6VisibleMetadataProvider(api,core,b){
 const envelope=(r,k)=>{if(!r||r.incompleteSearch===true||r[k]!==undefined&&!Array.isArray(r[k])||r.nextPageToken!==undefined&&!v6SharedToken(r.nextPageToken))throw Error("V6_VISIBLE_PROVIDER_PAGE");return r;};
 const file=f=>{if(!f||!v6SharedFileId(f.id)||typeof f.name!=="string"||typeof f.mimeType!=="string"||typeof f.trashed!=="boolean"||f.driveId!=null&&!v6SharedDriveId(f.driveId)||f.parents!==undefined&&(!Array.isArray(f.parents)||f.parents.some(x=>!v6SharedFileId(x))))throw Error("V6_VISIBLE_PROVIDER_FILE");};
 let removals=new Map();
 const adapted={
  Files:{list:o=>{if(o.corpora!=="user"||o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=envelope(api.Files.list({...o,includeItemsFromAllDrives:true,supportsAllDrives:true}),"files");for(const f of r.files||[])file(f);return r;}},
  Changes:{getStartPageToken:o=>{if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=api.Changes.getStartPageToken({...o,supportsAllDrives:true});if(!r||!v6SharedToken(r.startPageToken))throw Error("V6_VISIBLE_START_TOKEN");return r;},list:(t,o)=>{
   if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");
   const r=envelope(api.Changes.list(t,{...o,supportsAllDrives:true,includeItemsFromAllDrives:true,restrictToMyDrive:false,includeRemoved:true,includeCorpusRemovals:true}),"changes");
   if(r.newStartPageToken!==undefined&&!v6SharedToken(r.newStartPageToken))throw Error("V6_VISIBLE_CHANGE_TOKEN");
   removals=new Map();
   for(const c of r.changes||[]){
    if(!c||c.changeType!==undefined&&!["file","drive"].includes(c.changeType))throw Error("V6_VISIBLE_CHANGE_TYPE");
    if(c.changeType==="drive"){if(!v6SharedDriveId(c.driveId))throw Error("V6_VISIBLE_DRIVE_CHANGE");continue;}
    if(!v6SharedFileId(c.fileId)||c.removed!==undefined&&typeof c.removed!=="boolean"||c.file&&c.file.id!==c.fileId)throw Error("V6_VISIBLE_CHANGE_ID");
    if(c.removed===true){removals.set(c.fileId,c.file?"CORPUS_REMOVAL_WITH_FILE_METADATA":"CORPUS_REMOVAL_REASON_UNKNOWN");continue;}
    if(!c.file)throw Error("V6_VISIBLE_CHANGE_UNRESOLVED");file(c.file);
    if(c.file.trashed)removals.set(c.fileId,"TRASHED_OBSERVED");else removals.delete(c.fileId);
   }
   return r;
  }},
  Drives:{list:o=>api.Drives.list(o)}
 };
 // Original core filters only independently bound private persistence artifacts.
 const p=core.provider(adapted,b);
 return {...p,changes:(s,c)=>{const r=p.changes(s,c);return {...r,items:r.items.map(x=>x.removed?{...x,visibilityEvent:removals.get(x.id)||"CORPUS_REMOVAL_REASON_UNKNOWN"}:x)};}};
}
function v6VisibleInventoryStep(S,L,core,io,provider,env){
 const scope="v6_shared_visible",sideKey=scope+"_empty_cursor",same=(a,b)=>S.canonical(a)===S.canonical(b),check=()=>{if(!env.current())throw Error("V6_VISIBLE_CONTROL_CHANGED");};
 check();
 return io.lock(()=>{
  check();
  const local={...io,lock:f=>f(),setHead:(k,v)=>{check();io.setHead(k,v);}};
  const store=S.build(local,scope);
  let header=store.loadHeader(),side=io.head(sideKey),observed=null;
  const seal=v=>io.digest(S.canonical([v.manifest,v.revision,v.cursor])),usable=h=>!!(h&&side&&side.manifest===h.ptr.sha256&&side.revision===h.state.revision&&h.state.phase==="LIVE"&&h.state.complete===true&&v6SharedToken(side.cursor)&&side.checksum===seal(side));
  const unwrap=(s,h)=>s&&{...s,scope:"user",...(usable(h)?{changeCursor:side.cursor}:{})};
  const read=o=>o&&{...o,state:unwrap(o.state,header)};
  const wrap=(n,prev)=>{const next={...n,scope,pageSeen:observed?.next?[...(prev?.pageSeen||[]),observed.next]:[]};if(observed?.events)for(const [id,event] of observed.events){if(next.rows[id]?.status==="UNAVAILABLE_KEEP_HISTORY")next.rows[id]={...next.rows[id],visibilityEvent:event};}if(next.phase==="LIST"&&prev?.phase==="RESCAN_REQUIRED")delete next.rosterRefreshRequired;return next;};
  const accept=r=>{header=store.loadHeader();if(!header||!same(header.ptr,r.pointer))throw Error("V6_VISIBLE_POINTER_READBACK");return read(r);};
  const mutate=(r,keys,f)=>{check();const apply=s=>wrap(f(unwrap(s,header)),s);return accept(keys===null?store.transaction(r,apply):store.transactionKeys(r,keys,apply));};
  const adapted={loadHeader:()=>read(header),load:()=>read(store.load()),transaction:(r,f)=>mutate(r,null,f),transactionKeys:(r,keys,f)=>mutate(r,keys,f),advanceEmpty:(r,previous,next)=>{
   check();if(!header||header.state.revision!==r||header.state.phase!=="LIVE"||!header.state.complete||!same(io.head(scope),header.ptr)||unwrap(header.state,header).changeCursor!==previous||!v6SharedToken(next))throw Error("V6_VISIBLE_CURSOR_CAS");
   const v={manifest:header.ptr.sha256,revision:r,cursor:next};v.checksum=seal(v);local.setHead(sideKey,v);if(!same(io.head(sideKey),v))throw Error("V6_VISIBLE_CURSOR_READBACK");side=v;return {status:"EMPTY_CURSOR_ADVANCED"};
  }};
  const summary=status=>{const s=header?.state;if(!s)throw Error("V6_VISIBLE_HEADER");return {status,overall:"PARTIAL",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",visibleProgress:{revision:s.revision,phase:s.phase==="LIVE"&&!s.complete?"CHANGE_REPLAY":s.phase,snapshotObserved:s.phase==="LIVE"&&s.complete===true&&!s.rosterRefreshRequired,freshWholeScope:false}};};
  // Membership events can change which individually visible files are listed.
  // Re-scan instead of silently assuming a user change cursor contains them all.
  const resetRoster=()=>{const rev=header.state.revision;mutate(rev,[],s=>{const n=L.invalidate(s,rev,"visible corpus membership changed; retain history");delete n.rosterRefreshRequired;return n;});return summary("VISIBLE_MEMBERSHIP_RESCAN_REQUIRED");};
  if(header?.state.rosterRefreshRequired)return resetRoster();
  const guarded=fn=>{check();const r=fn();check();return r;};
  const page=(p,isList)=>{
   if(!p||!Array.isArray(p.items)||p.items.some(x=>!x||!v6SharedFileId(x.id)||!x.removed&&x.driveId!=null&&!v6SharedDriveId(x.driveId))||p.next!==null&&!v6SharedToken(p.next)||!isList&&(p.next===null?!v6SharedToken(p.final):p.final!==null))throw Error("V6_VISIBLE_PAGE");
   const next=p.next===null?null:io.digest(p.next),seen=header?.state.pageSeen||[];
   if(next!==null&&(seen.includes(next)||seen.length>=2048)){const e=Error("V6_VISIBLE_PAGE_CYCLE_OR_LIMIT");e.ruleInventoryCursorExpired=true;throw e;}
   const events=new Map();if(!isList)for(const x of p.items){if(x.removed)events.set(x.id,["CORPUS_REMOVAL_WITH_FILE_METADATA","CORPUS_REMOVAL_REASON_UNKNOWN","TRASHED_OBSERVED"].includes(x.visibilityEvent)?x.visibilityEvent:"CORPUS_REMOVAL_REASON_UNKNOWN");else events.delete(x.id);}
   observed={next,events};return p;
  };
  const p={start:s=>guarded(()=>provider.start(s)),list:(s,c)=>guarded(()=>page(provider.list(s,c),true)),changes:(s,c)=>guarded(()=>page(provider.changes(s,c),false))};
  const r=core.tick(L,adapted,p,"user",env.epoch());
  if(header?.state.rosterRefreshRequired){observed=null;return resetRoster();}
  check();return summary(header.state.phase==="RESCAN_REQUIRED"?"VISIBLE_RESCAN_REQUIRED":r.status==="NO_CHANGE"||r.status==="EMPTY_CURSOR_ADVANCED"?"VISIBLE_CURSOR_OBSERVED":"VISIBLE_PAGE_RECORDED");
 });
}
/* The join is a private, fixed set of independent snapshots. No claim or
 * inference of current access. Exact IDs coalesce, separate versions survive.
 * Each selected scope contributes a verified shard; no whole-library assertion. */
function v6VisibleScopeEvidence(state,scope,roster){
 if(scope==="inventory_user"||scope==="v6_shared_visible"){
  if(state&&state.scope!==scope)throw Error("V6_VISIBLE_JOIN_SCOPE");
  return {eligible:!!state,complete:!!state&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired};
 }
 const id=scope.slice(16),entry=roster?.rows?.[id];
 if(!v6SharedDriveId(id)||scope!=="v6_shared_drive_"+id||!entry||state&&state.scope!==scope)throw Error("V6_VISIBLE_JOIN_MEMBER");
 const eligible=!!(state&&entry.visible&&state.membership===entry.generation);
 return {eligible,complete:eligible&&roster.phase==="DISPATCH"&&entry.status==="LIVE"&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired};
}
function v6VisibleJoinPage(S,roster,scopes,request,pin,rootId){
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after)||request.after!==null&&request.pin!==pin||request.pin!==undefined&&request.pin!==pin||!Array.isArray(scopes)||scopes.length<2||scopes.length>18||new Set(scopes.map(x=>x.scope)).size!==scopes.length||!scopes.some(x=>x.scope==="inventory_user")||!scopes.some(x=>x.scope==="v6_shared_visible"))throw Error("V6_VISIBLE_JOIN_REQUEST");
 const found=new Map(),statuses=[],rosterKnown=!!(roster&&roster.scope==="v6_shared_roster"&&roster.phase==="DISPATCH");
 const history=r=>["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 for(const {scope,state} of scopes){
  const e=v6VisibleScopeEvidence(state,scope,roster);
  statuses.push({scope,revision:state?.revision??null,snapshotObserved:e.complete,eligible:e.eligible});
  for(const [id,row] of Object.entries(state?.rows||{})){
   if(!v6SharedFileId(id)||!row||row.id!==id)throw Error("V6_VISIBLE_JOIN_ROW_ID");
   const member=scope.startsWith("v6_shared_drive_"),observed=e.eligible&&row.epoch===state.epoch&&!history(row);
   if(observed&&member&&row.driveId!==scope.slice(16))throw Error("V6_VISIBLE_JOIN_ROW_SCOPE");
   const x={scope,observed,snapshotObserved:e.complete,status:row.status,epoch:row.epoch??null,version:row.version??null,name:row.name??null,mime:row.mime??null,parents:row.parents||[],driveId:row.driveId||null,shortcut:row.shortcut||null,originMeta:row.originMeta||null,visibilityEvent:row.visibilityEvent||null};
   if(!found.has(id))found.set(id,[]);found.get(id).push(x);
  }
 }
 const known=Object.keys(roster?.rows||{}).sort(),members=scopes.filter(x=>x.scope.startsWith("v6_shared_drive_")).map(x=>x.scope.slice(16)).sort(),allKnown=!!roster&&known.length===members.length&&known.every((k,i)=>k===members[i]);
 const metadataIdentity=x=>S.canonical([x.version,x.name,x.mime,x.parents.slice().sort(),x.driveId,x.shortcut,x.originMeta]);
 const counts=Object.create(null),dispositions=Object.create(null),page=[];let observedIds=0,remaining=0;
 for(const id of [...found.keys()].sort()){
  const observations=found.get(id),live=observations.filter(x=>x.observed),direct=live.find(x=>x.scope==="v6_shared_visible"),baseline=live.find(x=>x.scope==="inventory_user"),member=live.find(x=>x.scope.startsWith("v6_shared_drive_"));
  if(live.length)observedIds++;
  const status=live.length===0?"HISTORY_ONLY":live.length===1?"SINGLE_CORPUS_OBSERVED":new Set(live.map(metadataIdentity)).size===1?"MULTI_CORPUS_SAME_METADATA":"METADATA_CONFLICT_REVIEW";
  const x=direct||member||baseline||observations[0],drive=x.driveId,entry=drive&&roster?.rows?.[drive],visibility=!live.length?"HISTORICAL":direct&&drive?rosterKnown?(entry?.visible?"VISIBLE_IN_MEMBER_ROSTER":"VISIBLE_OUTSIDE_MEMBER_ROSTER"):"VISIBLE_ROSTER_UNCONFIRMED":direct?"VISIBLE_NON_DRIVE_CORPUS":member?"MEMBER_SCOPE_OBSERVED":"USER_BASELINE_OBSERVED";
  const tags=live.some(o=>Object.keys(o.originMeta?.tags||{}).length>0),disposition=!live.length?"HISTORY_KEEP":status==="METADATA_CONFLICT_REVIEW"?"CONFLICT_AI_REVIEW":live.some(o=>o.mime==="application/vnd.google-apps.shortcut")?"SHORTCUT_REVIEW":tags?"MANAGED_TAG_REVIEW":live.every(o=>o.mime==="application/vnd.google-apps.folder")?"FOLDER_OBSERVED":live.some(o=>o.driveId||o.originMeta?.ownedByMe!==true||o.originMeta?.shared!==false||o.originMeta?.trashed!==false)?"SHARED_OR_UNCERTAIN_AI_REVIEW":"OWNER_METADATA_ONLY_REVIEW";
  counts[status]=(counts[status]||0)+1;dispositions[disposition]=(dispositions[disposition]||0)+1;
  if(request.after===null||id>request.after){remaining++;if(page.length<request.limit)page.push({id,status,disposition,visibility,observations,publicAuthorized:false,contentReadAuthorized:false,sourceParentIsRoot:x.parents.length===1&&x.parents[0]===(drive||rootId)});}
 }
 return {status:"VISIBLE_JOIN_PAGE_OBSERVED",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",bucket:request.bucket,pin,totalUniqueIds:found.size,observedUniqueIds:observedIds,counts,dispositions,rosterObserved:rosterKnown,allKnownMemberScopesIncluded:allKnown,unselectedMemberScopes:known.length-members.length,allSelectedSnapshotsObserved:statuses.every(x=>x.snapshotObserved),freshWholeScope:false,scopes:statuses,page,nextAfter:remaining>page.length?page[page.length-1].id:null};
}
function v6VisibleJoinRead(S,io,request,rootId,current){
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after))throw Error("V6_VISIBLE_JOIN_INPUT");
 if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
 const rosterScope="v6_shared_roster",rosterStore=S.build(io,rosterScope),r=rosterStore.load(),roster=r?.state||null;
 const all=Object.keys(roster?.rows||{}).sort();
 let ids=request.driveIds===undefined?all:request.driveIds;
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!v6SharedDriveId(id)||!all.includes(id)))throw Error("V6_VISIBLE_JOIN_DRIVES");
 if(ids.length>16){
  if(request.driveIds!==undefined)throw Error("V6_VISIBLE_JOIN_SCOPE_LIMIT");
  const after=request.scopeAfter??null;if(after!==null&&!v6SharedDriveId(after))throw Error("V6_VISIBLE_JOIN_SCOPE_CURSOR");
  const rosterPin=io.digest(S.canonical(r?.ptr||null));if(after!==null&&request.rosterPin!==rosterPin)throw Error("V6_VISIBLE_JOIN_ROSTER_CHANGED");
  const rest=all.filter(x=>after===null||x>after),page=rest.slice(0,16);
  if(!current()||S.canonical(io.head(rosterScope))!==S.canonical(r?.ptr||null))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");
  return {status:"VISIBLE_JOIN_SCOPE_LIMIT_REVIEW",overall:"PARTIAL",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",scopeCount:all.length,driveIds:page,rosterPin,nextScopeAfter:rest.length>page.length?page[page.length-1]:null,freshWholeScope:false};
 }
 ids=ids.slice().sort();
 const names=["inventory_user","v6_shared_visible",...ids.map(id=>"v6_shared_drive_"+id)],same=(a,b)=>S.canonical(a)===S.canonical(b);
 const before=names.map(n=>io.head(n)),side=[io.head("inventory_user_empty_cursor"),io.head("v6_shared_visible_empty_cursor")];
 const snapshotPin=io.digest(S.canonical([rootId,r?.ptr||null,names,before,side])),pin=io.digest(S.canonical([snapshotPin,request.bucket]));
 if(request.snapshotPin!==undefined&&request.snapshotPin!==snapshotPin)throw Error("V6_VISIBLE_JOIN_SNAPSHOT_CHANGED");
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_VISIBLE_JOIN_PIN_CHANGED");
 const scopes=names.map((scope,i)=>{const x=S.build(io,scope).loadShard(request.bucket);if(!same(x?.ptr||null,before[i]))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");return {scope,state:x?.state||null};});
 const result={...v6VisibleJoinPage(S,roster,scopes,request,pin,rootId),snapshotPin};
 if(!current()||!same(io.head(rosterScope),r?.ptr||null)||names.some((n,i)=>!same(io.head(n),before[i]))||!same([io.head("inventory_user_empty_cursor"),io.head("v6_shared_visible_empty_cursor")],side))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");
 return result;
}
function v6VisibleConfigContext_(cfg){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),ir=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),c=nsRuleInventoryConfig_(),b=c.cfg;
 const current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===ir&&same(JSON.parse(raw||"null"),cfg)&&cfg.sharedMetadataApproved===true&&cfg.sharedVisibilityApproved===true&&b.sharedMetadataApproved===true&&b.sharedVisibilityApproved===true&&cfg.isolated===true&&cfg.writerId===ScriptApp.getScriptId()&&b.rootId===cfg.bindings?.transfer?.rootId&&same(b.v6TransferBinding,cfg.bindings.transfer)&&same(b.v6PlacementBinding,cfg.bindings.placement);
 if(!current())throw Error("V6_VISIBLE_METADATA_APPROVAL");
 return {c,b,current,props};
}
function novelV6SharedVisibilityLane_(cfg){
 const {c,b,current}=v6VisibleConfigContext_(cfg),api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 return v6VisibleInventoryStep(NovelV5Store,NovelV5Ledger,c.core,nsRuleInventoryIO_(c),v6VisibleMetadataProvider(api,c.core,b),{current,epoch:()=>Utilities.getUuid()});
}
function novelV6SharedVisibilityReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_)throw Error("V6_VISIBLE_REVIEW_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_VISIBILITY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const {c,b,current}=v6VisibleConfigContext_(cfg),base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_VISIBLE_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_VISIBLE_READ_ONLY");},setHead:()=>{throw Error("V6_VISIBLE_READ_ONLY");}};
   return v6VisibleJoinRead(NovelV5Store,io,request,b.rootId,current);
  });
 }finally{novelV5ActiveBudget_=null;}
}

/* Current single-file metadata probe tied to a previously enumerated private page.
 * A removal event is not a proof of global deletion or a publication grant. */
function v6VisibleProbe(row,read,current,S){
 if(!row||!v6SharedFileId(row.id)||!Array.isArray(row.observations)||!row.observations.length||!current())throw Error("V6_VISIBLE_PROBE_INPUT");
 const base={id:row.id,authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",publicAuthorized:false,contentReadAuthorized:false};
 let f;try{f=read(row.id);}catch(e){
  if(e?.v5Deferred)throw e;
  if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
  if([403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {...base,status:"ITEM_ACCESS_UNVERIFIED",currentMetadataObserved:false,removalCause:"UNKNOWN"};
  throw e;
 }
 if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
 if(!f||f.id!==row.id||typeof f.name!=="string"||typeof f.mimeType!=="string"||typeof f.trashed!=="boolean"||!(typeof f.version==="string"&&/^[0-9]+$/.test(f.version)||Number.isSafeInteger(f.version)&&f.version>=0)||f.driveId!=null&&!v6SharedDriveId(f.driveId)||f.parents!==undefined&&(!Array.isArray(f.parents)||f.parents.some(x=>!v6SharedFileId(x))))throw Error("V6_VISIBLE_PROBE_METADATA");
 const metadata={id:f.id,name:f.name,mime:f.mimeType,version:String(f.version),parents:f.parents||[],driveId:f.driveId||null,trashed:f.trashed,ownedByMe:typeof f.ownedByMe==="boolean"?f.ownedByMe:null,shared:typeof f.shared==="boolean"?f.shared:null,shortcut:f.shortcutDetails||null,capabilities:Object.fromEntries(["canDownload","canCopy","canListChildren"].map(k=>[k,typeof f.capabilities?.[k]==="boolean"?f.capabilities[k]:null]))};
 const identity=o=>S.canonical([o.name,o.mime,String(o.version),o.parents.slice().sort(),o.driveId||null,o.shortcut||null]),matches=row.observations.filter(o=>o.observed&&identity(o)===identity(metadata)).map(o=>o.scope);
 return {...base,status:metadata.trashed?"ITEM_TRASHED_OBSERVED":matches.length?"ITEM_METADATA_MATCH_OBSERVED":"ITEM_METADATA_CHANGED_OR_NEWLY_VISIBLE",currentMetadataObserved:true,metadata,matchingObservedScopes:matches,permissionsVerified:false};
}
function novelV6SharedVisibilityProbe(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_||!request||!v6SharedFileId(request.id)||typeof request.pin!=="string"||!/^[a-f0-9]{64}$/.test(request.pin))throw Error("V6_VISIBLE_PROBE_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_VISIBILITY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const {c,b,current}=v6VisibleConfigContext_(cfg),base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_VISIBLE_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_VISIBLE_READ_ONLY");},setHead:()=>{throw Error("V6_VISIBLE_READ_ONLY");}};
   const page=v6VisibleJoinRead(NovelV5Store,io,request,b.rootId,current),row=page.page?.find(x=>x.id===request.id);
   if(!row)throw Error("V6_VISIBLE_PROBE_NOT_IN_PINNED_PAGE");
   return v6VisibleProbe(row,id=>novelV5Call_("drive",()=>Drive.Files.get(id,{supportsAllDrives:true,fields:"id,name,mimeType,version,parents,driveId,trashed,ownedByMe,shared,shortcutDetails(targetId,targetMimeType),capabilities(canDownload,canCopy,canListChildren)"})),current,NovelV5Store);
  });
 }finally{novelV5ActiveBudget_=null;}
}

function testV6SharedVisibility(S,L,D,R){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const file=(id,drive=null,version="1",extra={})=>({id,name:id,mimeType:"text/plain",parents:[drive||"root"],...(drive?{driveId:drive}:{}),version,trashed:false,ownedByMe:!drive,shared:!!drive,size:"3",appProperties:{},...extra});
 function fixture(){
  const f={heads:new Map(),objects:new Map(),seq:0,epoch:0,events:[],current:true,mode:"normal",change:"normal",hook:null};
  f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(k,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id},get:k=>f.objects.get(k)};
  const api={Files:{list:o=>{f.events.push(["list",o]);let r;
   if(f.mode==="incomplete")r={incompleteSearch:true,files:[]};else if(f.mode==="invalid")r={files:[{id:"x",name:"x"}]};else if(f.mode==="cycle")r={files:[],nextPageToken:o.pageToken==="x"?"y":"x"};else if(f.mode==="expired"&&o.pageToken)throw Object.assign(Error("page token expired"),{code:400});
   else r=o.pageToken==="p2"?{files:[file("outside","Z"),file("individual",null,"1",{ownedByMe:false,shared:true})]}:o.pageToken==="p1"?{files:[],nextPageToken:"p2"}:{files:[file("owner"),file("member","A")],nextPageToken:"p1"};
   if(f.hook)f.hook();return r;
  }},Changes:{getStartPageToken:o=>{f.events.push(["start",o]);return {startPageToken:"c0"};},list:(t,o)=>{f.events.push(["changes",t,o]);if(f.change==="expired")throw Object.assign(Error("expired"),{code:410});if(f.change==="unresolved")return {changes:[{fileId:"outside"}],newStartPageToken:"c2"};if(f.change==="member")return {changes:[{changeType:"drive",driveId:"A"}],newStartPageToken:"c2"};
   if(f.change==="update"&&t==="c1")return {changes:[{fileId:"outside",file:file("outside","Z","2")},{fileId:"individual",removed:true}],nextPageToken:"c2"};
   if(f.change==="update"&&t==="c2")return {changes:[{fileId:"member",removed:true,file:{id:"member"}},{fileId:"owner",file:file("owner",null,"2",{trashed:true})}],newStartPageToken:"c3"};
   if(f.change==="restore")return {changes:[{fileId:"individual",file:file("individual",null,"3",{ownedByMe:false,shared:true})}],newStartPageToken:"c4"};
   if(f.change==="emptyAdvance")return {changes:[],newStartPageToken:"c9"};
   return {changes:[],newStartPageToken:"c1"};
  }},Drives:{list:()=>{throw Error("visible census must not need membership roster")}}};
  const b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true};
  const provider=v6VisibleMetadataProvider(api,R,b);
  f.step=()=>v6VisibleInventoryStep(S,L,R,f.io,provider,{current:()=>f.current,epoch:()=>"e"+(++f.epoch)});
  f.state=()=>S.build(f.io,"v6_shared_visible").load()?.state;
  f.until=pred=>{for(let i=0;i<20;i++){if(pred())return;f.step();}throw Error("fixture convergence")};
  f.put=(scope,rows,header={})=>{const store=S.build(f.io,scope),old=store.load();return store.transaction(old?.state.revision??null,()=>({schema:1,scope,revision:old?old.state.revision+1:0,epoch:"e",phase:"LIVE",complete:true,rows,receipts:{},...header}));};
  f.bucket=id=>{const st=S.build(f.io,"v6_shared_visible"),full=st.load();if(!full)return null;for(let i=0;i<16;i++)if(st.loadShard(i).state.rows[id])return i;return null;};
  return f;
 }
 let f=fixture();ok("visibility baseline acquired before enumeration",f.step().visibleProgress.phase==="LIST"&&f.events[0][0]==="start"&&f.events[0][1].supportsAllDrives===true);
 f.step();ok("first user corpus page incomplete",f.state().phase==="LIST"&&!f.state().complete);f.step();ok("empty nonterminal user page preserved",f.state().listCursor==="p2"&&!f.state().complete);f.step();ok("terminal list requires replay",f.state().phase==="REPLAY"&&!f.state().complete);
 f.step();ok("full replay includes nonmember drive file and ordinary direct share",f.state().complete&&f.state().rows.outside.driveId==="Z"&&f.state().rows.individual.originMeta.ownedByMe===false&&f.state().rows.owner);
 ok("user corpus explicitly includes shared drives and no known-folder filter",f.events.filter(e=>e[0]==="list").every(e=>e[1].corpora==="user"&&!e[1].driveId&&e[1].includeItemsFromAllDrives===true&&e[1].supportsAllDrives===true&&e[1].q==="trashed = false"&&e[1].fields.includes("appProperties")));
 ok("user changes include direct shares outside My Drive and corpus removals",f.events.filter(e=>e[0]==="changes").every(e=>e[2].restrictToMyDrive===false&&e[2].includeItemsFromAllDrives&&e[2].includeRemoved&&e[2].includeCorpusRemovals&&!e[2].driveId));
 const before=f.seq,rev=f.state().revision;f.change="emptyAdvance";ok("empty replay advances bound sidecar without self-generated checkpoint",f.step().status==="VISIBLE_CURSOR_OBSERVED"&&f.seq===before&&f.state().revision===rev&&f.io.head("v6_shared_visible_empty_cursor").cursor==="c9");f.step();ok("next invocation reads effective cursor",f.events.at(-1)[1]==="c9"&&f.seq===before);
 f=fixture();f.until(()=>f.state()?.complete);f.change="update";ok("nonterminal live changes never marked complete",f.step().visibleProgress.phase==="CHANGE_REPLAY"&&!f.state().complete);
 ok("version and removal reason persisted",f.state().rows.outside.version==="2"&&f.state().rows.individual.visibilityEvent==="CORPUS_REMOVAL_REASON_UNKNOWN");
 f.step();ok("corpus removal with accessible metadata distinct from trash",f.state().rows.member.visibilityEvent==="CORPUS_REMOVAL_WITH_FILE_METADATA"&&f.state().rows.owner.visibilityEvent==="TRASHED_OBSERVED"&&f.state().complete);
 f.change="restore";f.step();ok("re-observed file gets new metadata without old tombstone",f.state().rows.individual.version==="3"&&f.state().rows.individual.status==="DISCOVERED_UNCLASSIFIED"&&!f.state().rows.individual.visibilityEvent);
 f.change="member";ok("membership event forces independent rescan",f.step().status==="VISIBLE_MEMBERSHIP_RESCAN_REQUIRED"&&f.state().phase==="RESCAN_REQUIRED"&&!f.state().complete&&f.state().rows.individual.version==="3");f.change="normal";f.step();ok("restart new epoch retains prior rows",f.state().phase==="LIST"&&f.state().rows.individual.version==="3"&&!f.state().rosterRefreshRequired);
 f=fixture();f.step();f.mode="incomplete";const h=f.io.head("v6_shared_visible");ok("incomplete search rejected without cursor advance",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));f.mode="invalid";ok("invalid live metadata rejected",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));
 f.mode="normal";f.hook=()=>{f.current=false};ok("late control revocation prevents commit",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));
 f=fixture();f.mode="cycle";f.until(()=>f.state()?.phase==="RESCAN_REQUIRED");ok("multi-page token cycle detected",!f.state().complete);
 f=fixture();f.step();f.step();f.mode="expired";ok("expired list token invalidates and retains history",f.step().visibleProgress.phase==="RESCAN_REQUIRED"&&f.state().rows.owner);
 f=fixture();f.until(()=>f.state()?.complete);f.change="expired";ok("expired change token invalidates without discarding sources",f.step().visibleProgress.phase==="RESCAN_REQUIRED"&&f.state().rows.outside);
 f=fixture();f.until(()=>f.state()?.complete);f.change="unresolved";const old=f.io.head("v6_shared_visible");ok("unresolved live change cannot advance",fails(f.step)&&S.canonical(old)===S.canonical(f.io.head("v6_shared_visible")));
 const row=(id,drive=null,v="1",extra={})=>({id,name:id,mime:"text/plain",version:v,parents:[drive||"root"],driveId:drive,shortcut:null,epoch:"e",status:"DISCOVERED_UNCLASSIFIED",originMeta:{ownedByMe:!drive,shared:!!drive,trashed:false,size:"3",tags:{}},...extra});
 const entry=(id,visible=true,generation=1)=>({id,visible,generation,seenRound:1,status:visible?"LIVE":"NOT_OBSERVED"});
 const roster={scope:"v6_shared_roster",phase:"DISPATCH",rows:{A:entry("A"),B:entry("B",false)}},visible={scope:"v6_shared_visible",phase:"LIVE",complete:true,revision:3,epoch:"e",rows:{same:row("same","A"),conflict:row("conflict","A","3"),outside:row("outside","Z"),individual:row("individual",null,"1",{originMeta:{ownedByMe:false,shared:true,trashed:false,tags:{}}}),tag:row("tag",null,"1",{originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{novelV6Writer:"fake"}}}),gone:row("gone","B","1",{status:"UNAVAILABLE_KEEP_HISTORY",visibilityEvent:"CORPUS_REMOVAL_REASON_UNKNOWN"})}},user={scope:"inventory_user",phase:"LIVE",complete:true,revision:4,epoch:"e",rows:{individual:visible.rows.individual,owner:row("owner")}},member={scope:"v6_shared_drive_A",membership:1,phase:"LIVE",complete:true,revision:5,epoch:"e",rows:{same:row("same","A"),conflict:row("conflict","A","2"),memberOnly:row("memberOnly","A")}},lost={scope:"v6_shared_drive_B",membership:1,phase:"LIVE",complete:true,revision:6,epoch:"e",rows:{gone:row("gone","B")}};
 const scopes=[user,visible,member,lost].map(state=>({scope:state.scope,state})),req={bucket:0,after:null,limit:200},pin="a".repeat(64);
 const joined=v6VisibleJoinPage(S,roster,scopes,req,pin,"root"),by=id=>joined.page.find(x=>x.id===id);
 ok("union uses file ID once, with all origin observations",joined.totalUniqueIds===8&&by("same").observations.length===2&&by("same").status==="MULTI_CORPUS_SAME_METADATA"&&by("individual").observations.length===2);
 ok("version conflict remains two versions, not overwritten",by("conflict").status==="METADATA_CONFLICT_REVIEW"&&by("conflict").observations.map(x=>x.version).join(",")==="3,2");
 ok("nonmember item explicitly visible outside roster",by("outside").visibility==="VISIBLE_OUTSIDE_MEMBER_ROSTER"&&by("outside").disposition==="SHARED_OR_UNCERTAIN_AI_REVIEW");
 ok("member-only observation does not imply direct share",by("memberOnly").visibility==="MEMBER_SCOPE_OBSERVED");
 ok("lost member metadata historical even if old ledger was LIVE",by("gone").status==="HISTORY_ONLY"&&by("gone").observations.some(o=>o.visibilityEvent==="CORPUS_REMOVAL_REASON_UNKNOWN")&&by("gone").observations.every(o=>!o.observed));
 ok("managed tags and owner metadata cannot grant publication or content reads",by("tag").disposition==="MANAGED_TAG_REVIEW"&&joined.page.every(x=>!x.publicAuthorized&&!x.contentReadAuthorized)&&joined.freshWholeScope===false);
 ok("partial roster not called complete membership visibility",v6VisibleJoinPage(S,{...roster,phase:"ROSTER"},scopes,req,pin,"root").page.find(x=>x.id==="outside").visibility==="VISIBLE_ROSTER_UNCONFIRMED");
 ok("scope subset explicitly non-global",v6VisibleJoinPage(S,roster,scopes.slice(0,3),req,pin,"root").unselectedMemberScopes===1&&!v6VisibleJoinPage(S,roster,scopes.slice(0,3),req,pin,"root").allKnownMemberScopesIncluded);
 const p1=v6VisibleJoinPage(S,roster,scopes,{...req,limit:2},pin,"root");ok("pagination bound to fixed pointer pin",p1.page.length===2&&fails(()=>v6VisibleJoinPage(S,roster,scopes,{...req,after:p1.nextAfter},pin,"root"))&&v6VisibleJoinPage(S,roster,scopes,{...req,after:p1.nextAfter,pin},pin,"root").page.length===6);
 const altered={...member,rows:{bad:row("bad","Z")}};ok("corrupt cross-drive member observation rejected",fails(()=>v6VisibleJoinPage(S,roster,[...scopes.slice(0,2),{scope:member.scope,state:altered}],req,pin,"root")));
 f=fixture();f.put("v6_shared_roster",roster.rows,{phase:"DISPATCH",round:1});f.put(user.scope,user.rows);f.put(visible.scope,visible.rows);f.put(member.scope,member.rows,{membership:1});f.put(lost.scope,lost.rows,{membership:1});
 const q={bucket:f.bucket("same"),limit:1,after:null},result=v6VisibleJoinRead(S,f.io,q,"root",()=>true);
 ok("actual sharded union read retains matching ID",result.totalUniqueIds>=1&&result.scopes.length===4&&result.allKnownMemberScopesIncluded);
 f.put(visible.scope,{...visible.rows,same:row("same","A","8")});
 ok("readback pointer change invalidates prior pin",fails(()=>v6VisibleJoinRead(S,f.io,{...q,pin:result.pin},"root",()=>true)));
 ok("private report control revocation rejected",fails(()=>v6VisibleJoinRead(S,f.io,q,"root",()=>false)));
 f=fixture();const big=Object.fromEntries(Array.from({length:17},(_,i)=>["D"+i,entry("D"+i)]));f.put("v6_shared_roster",big,{phase:"DISPATCH",round:1});
 const list=v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null},"root",()=>true);
 ok("too many scopes explicit review and bounded private scope list",list.status==="VISIBLE_JOIN_SCOPE_LIMIT_REVIEW"&&list.driveIds.length===16&&list.scopeCount===17&&list.nextScopeAfter);
 const tail=v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null,scopeAfter:list.nextScopeAfter,rosterPin:list.rosterPin},"root",()=>true);
 ok("scope list continuation fixed roster",tail.driveIds.length===1&&tail.nextScopeAfter===null);
 ok("explicit subset never claims complete union",v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null,driveIds:list.driveIds},"root",()=>true).unselectedMemberScopes===1);
 // Cross-bucket pages must be aggregatable only under the same exact metadata snapshot.
 f=fixture();f.put("v6_shared_roster",roster.rows,{phase:"DISPATCH",round:1});f.put(user.scope,user.rows);f.put(visible.scope,visible.rows);f.put(member.scope,member.rows,{membership:1});f.put(lost.scope,lost.rows,{membership:1});
 let total=0,seen=new Set(),fixed=null;
 for(let i=0;i<16;i++){const x=v6VisibleJoinRead(S,f.io,{bucket:i,limit:200,after:null,...(fixed?{snapshotPin:fixed}:{})},"root",()=>true);fixed=x.snapshotPin;total+=x.totalUniqueIds;for(const r of x.page){if(seen.has(r.id))throw Error("duplicate across buckets");seen.add(r.id);}}
 ok("all sixteen buckets same snapshot deduplicate exact file IDs",total===8&&seen.size===8&&typeof fixed==="string");
 f.put(user.scope,{...user.rows,added:row("added")});
 ok("cross-bucket snapshot pin rejects later ledger changes",fails(()=>v6VisibleJoinRead(S,f.io,{bucket:15,limit:200,after:null,snapshotPin:fixed},"root",()=>true)));
 const ctl={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true};
 const own=file("self",null,"1",{name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",parents:["control"],ownedByMe:true,shared:false,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_shared_visible"}});
 const other={...own,id:"foreign",appProperties:{...own.appProperties,novelV5Writer:"other"}},shared={...own,id:"shared",shared:true},spoof={...own,id:"spoof",parents:["elsewhere"]};
 const checkpointApi={Files:{list:()=>({files:[own,other,shared,spoof]})},Changes:{getStartPageToken:()=>({startPageToken:"c"}),list:()=>({changes:[{fileId:"self",file:own},{fileId:"foreign",file:other}],newStartPageToken:"d"})},Drives:{list:()=>({drives:[]})}};
 const cp=v6VisibleMetadataProvider(checkpointApi,R,ctl);
 ok("own sealed visibility checkpoint excluded; foreign shared and spoof tags retained",cp.list("user",null).items.map(x=>x.id).join(",")==="foreign,shared,spoof"&&cp.changes("user","c").items.map(x=>x.id).join(",")==="foreign");
 ok("visibility opt-out cannot silently filter unapproved checkpoint scope",v6VisibleMetadataProvider(checkpointApi,R,{...ctl,sharedMetadataApproved:false}).list("user",null).items.some(x=>x.id==="self"));
 const probeRow=by("outside"),liveFile=file("outside","Z");
 const probe=v6VisibleProbe(probeRow,()=>({...liveFile,capabilities:{canDownload:false}}),()=>true,S);
 ok("pinned item probe matches current metadata without granting download or publication",probe.status==="ITEM_METADATA_MATCH_OBSERVED"&&probe.metadata.capabilities.canDownload===false&&probe.metadata.capabilities.canCopy===null&&!probe.contentReadAuthorized&&!probe.publicAuthorized&&!probe.permissionsVerified);
 ok("item move or version change explicitly reviewable",v6VisibleProbe(probeRow,()=>file("outside","Y","9"),()=>true,S).status==="ITEM_METADATA_CHANGED_OR_NEWLY_VISIBLE");
 ok("403 and 404 never asserted global deletion", [403,404].every(code=>{const r=v6VisibleProbe(probeRow,()=>{throw Object.assign(Error("denied"),{code});},()=>true,S);return r.status==="ITEM_ACCESS_UNVERIFIED"&&r.removalCause==="UNKNOWN"&&!r.currentMetadataObserved;}));
 ok("provider deferral preserved",fails(()=>v6VisibleProbe(probeRow,()=>{throw Object.assign(Error("quota"),{code:403,v5Deferred:true});},()=>true,S)));
 ok("wrong returned file and unsafe version rejected",fails(()=>v6VisibleProbe(probeRow,()=>file("other","Z"),()=>true,S))&&fails(()=>v6VisibleProbe(probeRow,()=>({...liveFile,version:9007199254740992}),()=>true,S)));
 ok("trash observation explicit",v6VisibleProbe(probeRow,()=>({...liveFile,trashed:true}),()=>true,S).status==="ITEM_TRASHED_OBSERVED");
 let valid=true;ok("late control change during item probe rejected",fails(()=>v6VisibleProbe(probeRow,()=>{valid=false;return liveFile;},()=>valid,S)));
 return out;
}


/* novel_sync_v6/shared_preservation.gs */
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


/* novel_sync_v6/shared_native_candidate.gs */
/* V6 batch 37-2 candidate: provider-native copy, strict private scope, no runtime registration.
 * Shared and owned source authorities deliberately distinct. Native copy has no reserved blob ID.
 * API structure evidence is conservative; never claims attachments, revision history or render completeness.
 */
function v6NativeCopyKind(mime){
 const kinds={"application/vnd.google-apps.document":"DOCS","application/vnd.google-apps.spreadsheet":"SHEETS","application/vnd.google-apps.presentation":"SLIDES"};
 return Object.prototype.hasOwnProperty.call(kinds,mime)?kinds[mime]:null;
}
function v6NativeCopyCandidateApproval(S,j){
 const fields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!j||Object.keys(j).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||j.representation!=="NATIVE_COPY"||j.privateApproved!==true||j.publicPlacementRequested!==false||!v6NativeCopyKind(j.sourceMime))throw Error("V6_NATIVE_CANDIDATE_APPROVAL");
 const m=v6SharedPreservationApprovalIdentity(j);
 if(j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId)||j.sourceScope!=="v6_shared_visible"&&(!m.driveId||j.sourceScope!=="v6_shared_drive_"+m.driveId)&&j.sourceScope!=="OWNER_ONLY")throw Error("V6_NATIVE_CANDIDATE_SCOPE");
 if(j.sourceScope==="OWNER_ONLY"&&(m.driveId||m.parents.length!==1))throw Error("V6_NATIVE_CANDIDATE_OWNER_SCOPE");
 return m;
}
function v6NativeCopyCandidateObservation(S,j,snapshot,meta,ownerOnly){
 const exact=v6NativeCopyCandidateApproval(S,j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 if(!meta||meta.trashed!==false||meta.canCopy!==true)return null;
 if(j.sourceScope==="OWNER_ONLY"){
  if(meta.ownedByMe!==true||meta.shared!==false||meta.driveId||ownerOnly!==true)return null;
 }else if(!(meta.driveId||meta.ownedByMe===false||meta.shared===true))return null;
 if(!same(exact,v6SharedPreservationIdentity(snapshot.row))||!same(exact,v6SharedPreservationIdentity({...meta,parents:meta.parents||[]})))return null;
 return {identity:exact,canCopy:true,canDownload:meta.canDownload===true,modifiedTime:meta.modifiedTime||null,ownedByMe:typeof meta.ownedByMe==="boolean"?meta.ownedByMe:null,shared:typeof meta.shared==="boolean"?meta.shared:null};
}
function v6NativeCopyCandidateStructure(m,doc,digest){
 const kind=v6NativeCopyKind(m.mime),id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!kind||!id(m.id)||!doc||typeof doc!=="object"||Array.isArray(doc))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE");
 let tabs=0,objects=0,linked=0,nodes=0,textUnits=0,temporaryUris=0;
 const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!v6NativeDocsTabId(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!Array.isArray(t.documentTab.body?.content))throw Error("V6_NATIVE_CANDIDATE_TABS");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CANDIDATE_CHILD_TABS");
  for(const q of t.childTabs||[])tab(q,depth+1);
 }
 function walk(v,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
  if(v===null||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map(x=>walk(x,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(v).sort()){
   const x=v[k];
   if((k==="contentUri"||k==="contentUrl")&&typeof x==="string"){temporaryUris++;out[k]="TEMPORARY_URI_OMITTED";continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&x&&typeof x==="object")objects+=Object.keys(x).length;
   if(["image","embeddedObject","embeddedChart","chart","charts","sheetsChart","video","drawingProperties","embeddedDrawingProperties","dataSource","dataSources","dataSourceTable","linkedContentReference","link","richLink","person","equation"].includes(k))linked++;
   if(k==="textRun"&&x&&typeof x.content==="string")textUnits+=x.content.length;
   out[k]=walk(x,depth+1);
  }
  return out;
 }
 let input={...doc},units=0;
 if(kind==="DOCS"){
  if(doc.documentId!==m.id||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_CANDIDATE_DOC_ID_OR_TABS");
  for(const t of doc.tabs)tab(t,0);
  delete input.documentId;delete input.revisionId;delete input.title;units=tabs;
 }else if(kind==="SHEETS"){
  if(doc.spreadsheetId!==m.id||!doc.properties||!Array.isArray(doc.sheets)||!doc.sheets.length)throw Error("V6_NATIVE_CANDIDATE_SHEET_ID_OR_SHEETS");
  for(const s of doc.sheets){
   const k=s?.properties?.sheetId;
   if(!Number.isSafeInteger(k)||k<0||seen.has(k))throw Error("V6_NATIVE_CANDIDATE_SHEET_ID");
   seen.add(k);
   if(s.properties.sheetType==="GRID"&&(!Array.isArray(s.data)||!s.data.length))throw Error("V6_NATIVE_CANDIDATE_GRID_DATA_REQUIRED");
  }
  delete input.spreadsheetId;delete input.spreadsheetUrl;input.properties={...input.properties};delete input.properties.title;units=doc.sheets.length;
 }else{
  if(doc.presentationId!==m.id||!Array.isArray(doc.slides)||!doc.pageSize)throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID_OR_PAGES");
  for(const s of doc.slides){if(!id(s?.objectId)||seen.has(s.objectId))throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID");seen.add(s.objectId);}
  delete input.presentationId;delete input.revisionId;delete input.title;units=doc.slides.length;
 }
 const normalized=v6NativeCanonical(walk(input,0));
 if(normalized.length>8*1024*1024)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
 const sha256=digest(normalized);if(!hex(sha256))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_DIGEST");
 return {kind,sha256,units,tabs,textUnits,objects,linked,temporaryUris,...(kind==="DOCS"&&doc.suggestionsViewMode==="PREVIEW_WITHOUT_SUGGESTIONS"?{docsViewMode:"PREVIEW_WITHOUT_SUGGESTIONS"}:{}),attachmentReviewRequired:objects>0||linked>0||temporaryUris>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_TOP_LEVEL_FILE_ID_TITLE_REVISION_URL_AND_TEMPORARY_CONTENT_URI",completeAttachmentProof:false,completeRevisionProof:false,renderProof:false};
}
function v6NativeCopyCandidateRevisionIndex(io,id,maxPages=16){
 if(!v6SharedFileId(id)||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>32)throw Error("V6_NATIVE_CANDIDATE_REVISION_INPUT");
 const rows=[],seen=new Set(),tokens=new Set();let token=null;
 for(let n=0;n<maxPages;n++){
  const page=io.revisions(id,token);
  if(!page||!Array.isArray(page.revisions))throw Error("V6_NATIVE_CANDIDATE_REVISION_PAGE");
  for(const r of page.revisions){
   if(!v6SharedFileId(r?.id)||seen.has(r.id)||rows.length>=4096)throw Error("V6_NATIVE_CANDIDATE_REVISION_ROW");
   seen.add(r.id);rows.push({id:r.id,modifiedTime:typeof r.modifiedTime==="string"?r.modifiedTime:null,mimeType:typeof r.mimeType==="string"?r.mimeType:null});
  }
  if(page.nextPageToken===undefined||page.nextPageToken===null||page.nextPageToken==="")return {rows,apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  token=page.nextPageToken;
  if(typeof token!=="string"||token.length>8192||tokens.has(token))throw Error("V6_NATIVE_CANDIDATE_REVISION_CURSOR");
  tokens.add(token);
 }
 return {rows,apiPagesComplete:false,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
}
function buildV6NativeCopyCandidateJournal(S,storage,b){
 const scope="v6_shared_native_copy",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=v6SharedFileId,same=(a,z)=>S.canonical(a)===S.canonical(z),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!hex(seal))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_DIGEST");
 const store=S.build({...storage,lock:f=>f()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_LOCK");const h=store.loadHeader();if(!h||h.state.binding!==seal||!same(storage.head(scope+"_binding"),{digest:seal}))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_SEAL");return h;}
 function lock(f){if(held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_NESTED");return storage.lock(()=>store.withPinnedManifest(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return f();}finally{held=false;}}));}
 function get(key){if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_KEY");const h=header(),v=store.loadKeys([key]);if(!v||v.state.revision!==h.state.revision)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_RACE");return v.state.rows[key]||null;}
 function put(key,row){
  const phases=["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"];
  if(!hex(key)||!row||row.key!==key||!phases.includes(row.phase)||!hex(row.sourceStructure?.sha256)||!id(row.sourceIdentity?.id)||!ver(row.sourceIdentity?.version)||row.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||row.name!=="V6_SHARED_NATIVE_"+key)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_ROW");
  const n=phases.indexOf(row.phase);
  if((n===0||n===3)&&("objectId" in row||"destinationVersion" in row||"copyStructure" in row)||[1,2].includes(n)&&(!id(row.objectId)||[row.sourceIdentity.id,b.rootId,b.folderId,b.journalFolderId].includes(row.objectId))||n===1&&("destinationVersion" in row||"copyStructure" in row)||n===2&&(!ver(row.destinationVersion)||!hex(row.copyStructure?.sha256)||typeof row.sourceCurrentAtReadback!=="boolean")||n===3&&row.notSentReason!=="PRE_CALL_RECHECK_FAILED"||n!==3&&"notSentReason" in row)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_PHASE");
  const h=header(),old=get(key),base=r=>{const x={...r};for(const k of ["phase","objectId","destinationVersion","copyStructure","sourceCurrentAtReadback","notSentReason"])delete x[k];return x;};
  if(!old&&n!==0||old&&(!same(base(old),base(row))||!(old.phase===row.phase||old.phase==="DISPATCHED"&&["ID_OBSERVED","NOT_SENT"].includes(row.phase)||old.phase==="ID_OBSERVED"&&row.phase==="COPY_READBACK")||old.objectId&&old.objectId!==row.objectId||["COPY_READBACK","NOT_SENT"].includes(old.phase)&&!same(old,row)))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_IMMUTABLE");
  if(old&&same(old,row))return;
  store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=row;s.revision++;return s;});
  if(!same(get(key),row))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}
function v6NativeCopyCandidateStep(S,io,b,j){
 const id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6NativeCopyCandidateApproval(S,j);
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4)throw Error("V6_NATIVE_CANDIDATE_BINDING");
 const key=io.digestText(S.canonical(["V6_NATIVE_CANDIDATE",b.writerId,b.rootId,b.folderId,m.id,m.version])),name="V6_SHARED_NATIVE_"+key,authority="PRIVATE_NATIVE_CANDIDATE_ONLY";
 if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_KEY");
 const out=(status,x={})=>({status,overall:"PARTIAL",authority,publicAuthorized:false,canonSelected:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,sourceRetained:true,...x});
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!allowed())return null;
  const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6NativeCopyCandidateObservation(S,j,snap,meta,j.sourceScope==="OWNER_ONLY"?io.ownerOnly(m.id):false);
 }
 function candidates(){
  const r=io.find(key,b);
  if(!r||r.complete!==true||!Array.isArray(r.items)||r.items.length>1)return null;
  if(r.items.some(x=>!id(x?.id)||[b.rootId,b.folderId,b.journalFolderId,m.id].includes(x.id)))throw Error("V6_NATIVE_CANDIDATE_FOUND_ID");
  return r.items;
 }
 function getStructure(meta){
  const data=io.structure(meta);
  return v6NativeCopyCandidateStructure(meta,data,io.digestText);
 }
 function target(k){
  if(!allowed())return null;
  let t;try{t=io.meta(k);}catch(e){if(access(e))return null;throw e;}
  if(!t||t.id!==k||t.name!==name||t.mime!==m.mime||!ver(t.version)||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6NativeCandidate!==key||io.ownerOnly(k)!==true)return null;
  return t;
 }
 return io.lock(()=>{
  if(!allowed())return out("NATIVE_CANDIDATE_APPROVAL_REVIEW");
  let prior=io.get(key);
  if(prior&&(prior.key!==key||prior.name!==name||prior.authority!==authority||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(prior.phase)||!hex(prior.sourceStructure?.sha256)))throw Error("V6_NATIVE_CANDIDATE_INTENT_MISMATCH");
  if(prior?.phase==="NOT_SENT")return out("NATIVE_CANDIDATE_NOT_SENT_REVIEW");
  let initial=observe();
  if(!prior){
   if(!initial)return out("NATIVE_CANDIDATE_SOURCE_REVIEW");
   let proof;try{proof=getStructure(m);}catch(e){if(access(e))return out("NATIVE_CANDIDATE_STRUCTURE_ACCESS_REVIEW");throw e;}
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const list=candidates();if(!list||list.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   io.reserve();
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const again=candidates();if(!again||again.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   prior={key,name,authority,sourceIdentity:m,sourceScope:j.sourceScope,sourceStructure:proof,sourceObservation:initial,phase:"DISPATCHED"};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_INTENT_READBACK");
   if(!same(initial,observe())){
    const stopped={...prior,phase:"NOT_SENT",notSentReason:"PRE_CALL_RECHECK_FAILED"};
    io.put(key,stopped);if(!same(io.get(key),stopped))throw Error("V6_NATIVE_CANDIDATE_NOT_SENT_READBACK");
    return out("NATIVE_CANDIDATE_NOT_SENT_REVIEW");
   }
   // The provider allocates the copy ID. Never call copy again after DISPATCHED.
   const copied=io.copy(m.id,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6NativeCandidate:key}});
   if(!copied||!id(copied.id)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(copied.id))return out("NATIVE_CANDIDATE_COPY_RESPONSE_UNCERTAIN");
   prior={...prior,phase:"ID_OBSERVED",objectId:copied.id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }else if(prior.phase==="DISPATCHED"){
   const list=candidates();
   if(!list||list.length!==1)return out("NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY");
   prior={...prior,phase:"ID_OBSERVED",objectId:list[0].id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }
  if(!id(prior.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(prior.objectId))throw Error("V6_NATIVE_CANDIDATE_INTENT_ID");
  const t=target(prior.objectId);
  if(!t||prior.phase==="COPY_READBACK"&&prior.destinationVersion!==t.version)return out("NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW",{objectId:prior.objectId});
  let proof;try{proof=getStructure({id:t.id,mime:t.mime,...(prior.sourceStructure.docsViewMode?{docsViewMode:prior.sourceStructure.docsViewMode}:{})});}catch(e){if(access(e))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_ACCESS_REVIEW",{objectId:t.id});throw e;}
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const now=observe(),current=!!now&&same(prior.sourceObservation,now)&&(!initial||same(initial,now));
  if(prior.phase==="COPY_READBACK"&&!same(prior.copyStructure,proof))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED",{objectId:t.id});
  if(prior.phase!=="COPY_READBACK"){
   prior={...prior,phase:"COPY_READBACK",destinationVersion:t.version,copyStructure:proof,sourceCurrentAtReadback:current};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_RECEIPT_READBACK");
  }
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const last=observe(),stable=current&&!!last&&same(now,last)&&prior.sourceCurrentAtReadback===true,match=proof.sha256===prior.sourceStructure.sha256;
  return out(!stable?"NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED":!match?"NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW":"NATIVE_CANDIDATE_STRUCTURE_MATCH",{objectId:t.id,destinationVersion:t.version,nativeCopyLocationVerified:true,privateStructureReadbackVerified:true,apiStructureMatch:match,currentSourceVerified:stable&&match,nativeOriginalVerified:false,sourceStructure:prior.sourceStructure,copyStructure:proof});
 });
}
function testV6NativeCopyCandidate(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",SHEET="application/vnd.google-apps.spreadsheet",SLIDE="application/vnd.google-apps.presentation",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",allowInitialize:true};
 const job={sourceId:"source",sourceVersion:"7",sourceName:"chapter",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"NATIVE_COPY",privateApproved:true,publicPlacementRequested:false};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const structure=(id,mime)=>mime===DOC?{documentId:id,title:id,tabs:[{...tab("tabA","第一分頁\n"),childTabs:[tab("tabB","第二分頁\n")]}]}:mime===SHEET?{spreadsheetId:id,spreadsheetUrl:"https://example.invalid/"+id,properties:{title:id,locale:"en_US"},sheets:[{properties:{sheetId:0,sheetType:"GRID",title:"A"},data:[{rowData:[{values:[{userEnteredValue:{formulaValue:"=1+1"},effectiveValue:{numberValue:2}}]}]}]}]}:{presentationId:id,title:id,pageSize:{width:{magnitude:720,unit:"PT"}},slides:[{objectId:"page",pageElements:[{objectId:"element",shape:{text:{textElements:[{textRun:{content:"slide"}}]}}}]}]};
 function fixture(j=job){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,copies:0,reads:0,locked:false,approved:true,current:true,bound:true,managed:false,complete:true,owner:true,sourceAccess:true,findComplete:true,failCopy:false,hook:null,copyHook:null,targetHook:null};
  f.storage={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(j),ownedByMe:j.sourceScope==="OWNER_ONLY",shared:j.sourceScope!=="OWNER_ONLY",trashed:false,canCopy:true,canDownload:false,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(j),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.doc=structure(j.sourceId,j.sourceMime);
  f.make=()=>{
   const journal=buildV6NativeCopyCandidateJournal(S,f.storage,b);
   f.io={lock:journal.lock,get:journal.get,put:journal.put,current:()=>f.current,checkBinding:()=>f.bound,authorize:()=>f.approved,managed:()=>f.managed,snapshot:()=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),ownerOnly:()=>f.owner,digestText:digest,reserve:()=>{},meta:k=>{if(k===j.sourceId){if(!f.sourceAccess)throw Object.assign(Error("denied"),{httpStatus:403});return clone(f.meta);}return f.dest.has(k)?clone(f.dest.get(k).meta):null;},structure:m=>{f.reads++;if(m.id===j.sourceId){if(f.hook)f.hook();return clone(f.doc);}if(f.targetHook)f.targetHook();return clone(f.dest.get(m.id).doc);},find:(key)=>({complete:f.findComplete,items:[...f.dest.values()].filter(x=>x.meta.appProperties.novelV6NativeCandidate===key).map(x=>({id:x.meta.id}))}),copy:(id,p)=>{f.copies++;const k="copied"+f.copies;f.dest.set(k,{meta:{...p,id:k,mime:j.sourceMime,version:"1",ownedByMe:true,shared:false,trashed:false},doc:structure(k,j.sourceMime)});if(f.copyHook)f.copyHook(k);if(f.failCopy)throw Error("lost response");return {id:k};}};
   return f.io;
  };
  f.step=()=>v6NativeCopyCandidateStep(S,f.make(),b,j);
  f.records=()=>S.build(f.storage,"v6_shared_native_copy").load()?.state.rows||{};
  return f;
 }
 let f=fixture(),r=f.step();
 ok("direct shared reader with canCopy and no canDownload",r.status==="NATIVE_CANDIDATE_STRUCTURE_MATCH"&&r.currentSourceVerified&&r.nativeCopyLocationVerified&&f.copies===1&&!r.nativeOriginalVerified);
 ok("no claim for attachments revisions render or public",!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.renderVerified&&!r.publicAuthorized&&!r.nativeBundleComplete);
 ok("native copy uses provider ID and exact receipt",Object.values(f.records())[0].objectId==="copied1"&&Object.values(f.records())[0].phase==="COPY_READBACK");
 ok("repeat reads same native copy",f.step().currentSourceVerified&&f.copies===1);
 for(const mime of [SHEET,SLIDE]){f=fixture({...job,sourceMime:mime});r=f.step();ok("native format "+mime+" structure matched",r.apiStructureMatch&&r.currentSourceVerified&&f.copies===1);}
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});ok("owner only independent proof",f.step().currentSourceVerified);
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});f.owner=false;ok("owner only permission proof required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.canCopy=false;ok("provider canCopy required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.approved=false;ok("explicit approval required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.bound=false;ok("private binding required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies);
 f=fixture();f.complete=false;ok("complete live inventory required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.managed=true;ok("managed artifact rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.version="8";ok("stale version rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.parents=["other"];ok("moved source rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.sourceAccess=false;ok("access loss review",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.findComplete=false;ok("incomplete search prevents copy",f.step().status==="NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW"&&!f.copies);
 f=fixture();{const original=f.make();const put=original.put;original.put=(k,v)=>{put(k,v);if(v.phase==="DISPATCHED")f.meta.version="8";};r=v6NativeCopyCandidateStep(S,original,b,job);ok("live pre-call rejection durably records known not sent",r.status==="NATIVE_CANDIDATE_NOT_SENT_REVIEW"&&f.copies===0&&Object.values(f.records())[0].phase==="NOT_SENT");f.meta.version="7";ok("known not sent terminal record never auto retries",f.step().status==="NATIVE_CANDIDATE_NOT_SENT_REVIEW"&&f.copies===0);}
 f=fixture();f.failCopy=true;ok("lost response keeps dispatched journal",fail(f.step)&&Object.values(f.records())[0].phase==="DISPATCHED"&&f.copies===1);
 f.failCopy=false;r=f.step();ok("lost response recovered only existing copy",r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.dest.clear();ok("uncertain absent never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.findComplete=false;ok("uncertain incomplete search never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);const z=clone(f.dest.get("copied1"));z.meta.id="another";f.dest.set("another",z);ok("duplicate candidates held",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.copyHook=()=>{f.meta.version="8";};r=f.step();ok("source changes after copy do not claim exact version",r.status==="NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED"&&r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.meta.version="8";r=f.step();ok("lost response can recover private ID after source edit without exact-version claim",r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).meta.shared=true;};ok("unexpected sharing fails private guard but retains ID",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&Object.values(f.records())[0].objectId==="copied1");
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.parents=["other"];ok("moved known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.version="2";ok("modified known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.clear();ok("missing known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).doc.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="wrong";};r=f.step();ok("nested tab difference detected",r.status==="NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW"&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.targetHook=()=>{f.dest.get("copied1").meta.version="2";};ok("destination race prevents readback",f.step().status==="NATIVE_CANDIDATE_COPY_CHANGED");
 f=fixture();r=f.step();f.dest.get(r.objectId).doc.tabs[0].tabProperties.title="altered";ok("same metadata but structure corruption detected on retry",f.step().status==="NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED");
 const m={id:"source",mime:DOC},d=structure("source",DOC);d.tabs[0].documentTab.inlineObjects={img:{imageProperties:{contentUri:"https://example.invalid/token"}}};
 const evidence=v6NativeCopyCandidateStructure(m,d,digest);ok("attachment presence distinct from byte proof",evidence.attachmentReviewRequired&&!evidence.completeAttachmentProof&&evidence.temporaryUris===1);
 const d2=clone(d);d2.tabs[0].documentTab.inlineObjects.img.imageProperties.contentUri="https://example.invalid/other";ok("temporary URLs do not enter exact structure digest",v6NativeCopyCandidateStructure(m,d2,digest).sha256===evidence.sha256);
 ok("Docs shared viewer missing revisionId may still compare observed structure",v6NativeCopyCandidateStructure(m,structure("source",DOC),digest).tabs===2);
 const sh=structure("source",SHEET),shm={id:"source",mime:SHEET};const changed=clone(sh);changed.sheets[0].data[0].rowData[0].values[0].userEnteredValue.formulaValue="=2";ok("formula mutation detected",v6NativeCopyCandidateStructure(shm,sh,digest).sha256!==v6NativeCopyCandidateStructure(shm,changed,digest).sha256);
 delete changed.sheets[0].data;ok("metadata-only sheet cannot pass grid evidence",fail(()=>v6NativeCopyCandidateStructure(shm,changed,digest)));
 const sl=structure("source",SLIDE),slm={id:"source",mime:SLIDE},sl2=clone(sl);sl2.slides[0].pageElements[0].shape.text.textElements[0].textRun.content="changed";ok("slide text mutation detected",v6NativeCopyCandidateStructure(slm,sl,digest).sha256!==v6NativeCopyCandidateStructure(slm,sl2,digest).sha256);
 ok("incorrect provider file ID refused",fail(()=>v6NativeCopyCandidateStructure(m,structure("wrong",DOC),digest)));
 ok("invalid native MIME or extra route refused",fail(()=>v6NativeCopyCandidateApproval(S,{...job,sourceMime:"text/plain"}))&&fail(()=>v6NativeCopyCandidateApproval(S,{...job,route:"fiction"}))&&v6NativeCopyKind("constructor")===null);
 f=fixture({...job,sourceDriveId:"A",sourceParents:["A"]});r=f.step();ok("cross-corpus same ID and version cannot dispatch a second copy",fail(()=>v6NativeCopyCandidateStep(S,f.make(),b,{...job,sourceDriveId:"A",sourceParents:["A"],sourceScope:"v6_shared_drive_A"}))&&f.copies===1);
 ok("public placement impossible through private job",fail(()=>v6NativeCopyCandidateApproval(S,{...job,publicPlacementRequested:true})));
 const ri=v6NativeCopyCandidateRevisionIndex({revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]}},"source");
 ok("empty nonterminal revision page followed",ri.apiPagesComplete&&ri.rows.length===1&&ri.providerHistoryMayBeIncomplete&&!ri.revisionContentVerified);
 ok("revision page cap remains incomplete",!v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source",1).apiPagesComplete);
 ok("revision token cycles rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source")));
 ok("duplicate revision IDs rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[{id:"r"},{id:"r"}]})},"source")));
 f=fixture();r=f.step();const jr=buildV6NativeCopyCandidateJournal(S,f.storage,b),rec=Object.values(f.records())[0];
 ok("known ID immutable",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,objectId:"other"}))));
 ok("native journal cannot regress",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,phase:"DISPATCHED"}))));
 f.heads.delete("v6_shared_native_copy_binding");ok("missing seal cannot bootstrap over journal",fail(f.step));
 return out;
}

/* Fixed API transport. No generated IDs, arbitrary endpoints, external links or redirects. */
function createV6NativeCopyCandidateTransport(s,budget){
 const id=x=>{if(!v6SharedFileId(x))throw Error("V6_NATIVE_TRANSPORT_ID");return encodeURIComponent(x);},root="https://www.googleapis.com/drive/v3/files";
 function get(url){
  const r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false})),code=r.getResponseCode();
  budget.http(code,r.getAllHeaders());
  if(code!==200){const e=Error("V6_NATIVE_TRANSPORT_HTTP_"+code);e.httpStatus=code;throw e;}
  if(r.getContent().length>8*1024*1024)throw Error("V6_NATIVE_TRANSPORT_RESPONSE_LIMIT");
  return JSON.parse(r.getContentText());
 }
 function structure(m){
  const k=id(m.id),kind=v6NativeCopyKind(m.mime);
  if(kind==="DOCS"){
   const base="https://docs.googleapis.com/v1/documents/"+k+"?includeTabsContent=true&suggestionsViewMode=",preview="PREVIEW_WITHOUT_SUGGESTIONS";
   if(m.docsViewMode!==undefined&&m.docsViewMode!==preview)throw Error("V6_NATIVE_TRANSPORT_DOCS_VIEW_MODE");
   const readPreview=()=>{const d=get(base+preview);if(d?.suggestionsViewMode!==preview)throw Error("V6_NATIVE_TRANSPORT_DOCS_VIEW_MODE_UNVERIFIED");return d;};
   if(m.docsViewMode===preview)return readPreview();
   try{return get(base+"SUGGESTIONS_INLINE");}
   catch(e){if(e?.v5Deferred||e?.httpStatus!==403)throw e;return readPreview();}
  }
  if(kind==="SHEETS")return get("https://sheets.googleapis.com/v4/spreadsheets/"+k+"?includeGridData=true");
  if(kind==="SLIDES")return get("https://slides.googleapis.com/v1/presentations/"+k);
  throw Error("V6_NATIVE_TRANSPORT_FORMAT");
 }
 function find(key){
  if(typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key))throw Error("V6_NATIVE_TRANSPORT_KEY");
  const q="trashed=false and appProperties has { key='novelV6NativeCandidate' and value='"+key+"' }";
  const x=get(root+"?q="+encodeURIComponent(q)+"&corpora=user&spaces=drive&includeItemsFromAllDrives=true&supportsAllDrives=true&pageSize=2&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files(id)"));
  return {complete:!!x&&(x.incompleteSearch===undefined||x.incompleteSearch===false)&&!x.nextPageToken&&Array.isArray(x.files),items:x?.files};
 }
 function copy(k,p){
  id(k);
  if(!p||Object.keys(p).sort().join(",")!=="appProperties,name,parents"||!/^V6_SHARED_NATIVE_[a-f0-9]{64}$/.test(p.name)||!Array.isArray(p.parents)||p.parents.length!==1||!v6SharedFileId(p.parents[0])||p.parents[0]===k||!p.appProperties||Object.keys(p.appProperties).sort().join(",")!=="novelV6NativeCandidate,novelV6Writer"||!v6SharedFileId(p.appProperties.novelV6Writer)||p.appProperties.novelV6NativeCandidate!==p.name.slice(17))throw Error("V6_NATIVE_TRANSPORT_COPY_GUARD");
  return budget.call("drive",()=>s.copy(p,k,{fields:"id",supportsAllDrives:true}));
 }
 function revisions(k,token){
  if(token!==null&&(typeof token!=="string"||!token||token.length>8192))throw Error("V6_NATIVE_TRANSPORT_REVISION_TOKEN");
  return get(root+"/"+id(k)+"/revisions?pageSize=100&fields="+encodeURIComponent("nextPageToken,revisions(id,modifiedTime,mimeType)")+(token===null?"":"&pageToken="+encodeURIComponent(token)));
 }
 return {structure,find,copy,revisions};
}
function novelV6NativeCopyCandidateTransport_(budget){
 return createV6NativeCopyCandidateTransport({token:()=>ScriptApp.getOAuthToken(),fetch:(url,opts)=>UrlFetchApp.fetch(url,opts),copy:(p,k,o)=>Drive.Files.copy(p,k,o)},budget);
}
function v6NativeCopyCandidateReceiptPage(S,io,b,request){
 const scope="v6_shared_native_copy",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>15||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!hex(request.after)||request.auditKey!==undefined)throw Error("V6_NATIVE_CANDIDATE_PAGE");
 const ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return {status:"NATIVE_CANDIDATE_RECEIPTS_NOT_INITIALIZED",overall:"PARTIAL",page:[],nextAfter:null};
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_NATIVE_CANDIDATE_PAGE_SEAL");
 const pin=io.digest(S.canonical([scope,expected,ptr]));
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_NATIVE_CANDIDATE_PAGE_PIN");
 const h=S.build(io,scope).loadShard(request.bucket);
 if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_NATIVE_CANDIDATE_PAGE_POINTER");
 const keys=Object.keys(h.state.rows).sort().filter(k=>request.after===null||k>request.after),selected=keys.slice(0,request.limit),page=selected.map(k=>{
  const r=h.state.rows[k];
  if(!hex(k)||r?.key!==k||r.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(r.phase)||!v6SharedFileId(r.sourceIdentity?.id)||!hex(r.sourceStructure?.sha256)||["ID_OBSERVED","COPY_READBACK"].includes(r.phase)&&!v6SharedFileId(r.objectId)||r.phase==="NOT_SENT"&&(r.notSentReason!=="PRE_CALL_RECHECK_FAILED"||r.objectId!==undefined))throw Error("V6_NATIVE_CANDIDATE_PAGE_ROW");
  return {...r,currentSourceVerified:false,privateStructurePreviouslyRead:r.phase==="COPY_READBACK",publicAuthorized:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,nativeBundleComplete:false};
 });
 if(!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal))throw Error("V6_NATIVE_CANDIDATE_PAGE_POINTER");
 return {status:"NATIVE_CANDIDATE_RECEIPT_PAGE",overall:"PARTIAL",pin,revision:h.state.revision,bucket:request.bucket,page,nextAfter:keys.length>selected.length?selected.at(-1):null,freshWholeScope:false};
}
function testV6NativeCandidateTransport(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},calls=[],key="a".repeat(64);
 let payload={},code=200,size=2,copy=null;
 const io=createV6NativeCopyCandidateTransport({token:()=>"synthetic",fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getAllHeaders:()=>({}),getContent:()=>({length:size}),getContentText:()=>JSON.stringify(payload)};},copy:(p,k,o)=>{copy={p,k,o};return {id:"copy"};}},{call:(k,f)=>f(),http:()=>{}});
 for(const [mime,expected] of [["document","https://docs.googleapis.com/v1/documents/source?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"],["spreadsheet","https://sheets.googleapis.com/v4/spreadsheets/source?includeGridData=true"],["presentation","https://slides.googleapis.com/v1/presentations/source"]]){
  io.structure({id:"source",mime:"application/vnd.google-apps."+mime});
  ok("fixed "+mime+" API route",calls.at(-1).u===expected&&calls.at(-1).o.followRedirects===false&&calls.at(-1).o.headers.Authorization==="Bearer synthetic");
 }
 payload={files:[],incompleteSearch:false};ok("complete user corpus discovery",io.find(key).complete&&calls.at(-1).u.includes("includeItemsFromAllDrives=true")&&decodeURIComponent(calls.at(-1).u).includes("novelV6NativeCandidate"));
 payload={files:[],nextPageToken:"next"};ok("partial copy search held",!io.find(key).complete);
 payload={files:[],incompleteSearch:true};ok("incomplete provider search held",!io.find(key).complete);
 const req={name:"V6_SHARED_NATIVE_"+key,parents:["private"],appProperties:{novelV6NativeCandidate:key,novelV6Writer:"writer"}};
 ok("provider generates native copy ID",io.copy("source",req).id==="copy"&&copy.o.supportsAllDrives===true&&!Object.prototype.hasOwnProperty.call(copy.p,"id"));
 ok("preallocated ID injection refused",fail(()=>io.copy("source",{...req,id:"reserved"})));
 ok("copy key mismatch refused",fail(()=>io.copy("source",{...req,appProperties:{...req.appProperties,novelV6NativeCandidate:"b".repeat(64)}})));
 payload={revisions:[]};io.revisions("source","a+b/");ok("revision cursor encoded",calls.at(-1).u.endsWith("pageToken=a%2Bb%2F"));
 ok("arbitrary endpoint or id refused",fail(()=>io.structure({id:"../../x",mime:"application/vnd.google-apps.document"}))&&fail(()=>io.structure({id:"source",mime:"text/plain"})));
 code=403;let denied=false;try{io.structure({id:"source",mime:"application/vnd.google-apps.document"});}catch(e){denied=e.httpStatus===403;}ok("provider denial stays error",denied);code=200;
 const fallbackCalls=[],preview="PREVIEW_WITHOUT_SUGGESTIONS",DOC="application/vnd.google-apps.document";let fallbackCode=403,previewMode=preview,quota=false;
 const fallback=createV6NativeCopyCandidateTransport({token:()=>"synthetic",fetch:(u,o)=>{fallbackCalls.push(u);if(quota)throw Object.assign(Error("quota"),{v5Deferred:true});return {getResponseCode:()=>u.endsWith(preview)?200:fallbackCode,getAllHeaders:()=>({}),getContent:()=>({length:2}),getContentText:()=>JSON.stringify({documentId:"source",suggestionsViewMode:previewMode,tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[]}}}]})};}},{call:(k,f)=>f(),http:()=>{}});
 const doc=fallback.structure({id:"source",mime:DOC});ok("403 inline reader falls back only to verified base preview",doc.suggestionsViewMode===preview&&fallbackCalls.length===2&&fallbackCalls[0].endsWith("SUGGESTIONS_INLINE")&&fallbackCalls[1].endsWith(preview));
 const proof=v6NativeCopyCandidateStructure({id:"source",mime:DOC},doc,s=>"a".repeat(64));ok("preview proof records actual visibility mode",proof.docsViewMode===preview&&!proof.completeAttachmentProof);
 fallbackCalls.length=0;fallback.structure({id:"source",mime:DOC,docsViewMode:preview});ok("matching copy read uses exact source preview mode",fallbackCalls.length===1&&fallbackCalls[0].endsWith(preview));
 fallbackCode=404;fallbackCalls.length=0;ok("404 does not trigger fallback",fail(()=>fallback.structure({id:"source",mime:DOC}))&&fallbackCalls.length===1);
 quota=true;fallbackCalls.length=0;ok("quota deferral does not trigger fallback",fail(()=>fallback.structure({id:"source",mime:DOC}))&&fallbackCalls.length===1);quota=false;fallbackCode=403;previewMode="UNREPORTED";
 ok("unverified preview mode not accepted",fail(()=>fallback.structure({id:"source",mime:DOC})));
 ok("arbitrary suggestions view mode rejected",fail(()=>fallback.structure({id:"source",mime:DOC,docsViewMode:"PREVIEW_SUGGESTIONS_ACCEPTED"})));
 size=9*1024*1024;
 ok("bounded response before parse",fail(()=>io.structure({id:"source",mime:"application/vnd.google-apps.document"})));
 return out;
}

function testV6NativeCandidateArtifact(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",allowInitialize:true},cfg={writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},env={privateFolder:()=>true,io:()=>storage},key="a".repeat(64),m={id:"source",version:"7",name:"chapter",mime:"application/vnd.google-apps.document",parents:[],driveId:null},row={key,name:"V6_SHARED_NATIVE_"+key,authority:"PRIVATE_NATIVE_CANDIDATE_ONLY",sourceIdentity:m,sourceScope:"v6_shared_visible",sourceStructure:{sha256:"b".repeat(64)},sourceObservation:{identity:m},phase:"DISPATCHED"};
 buildV6TransferJournal(S,storage,b).lock(()=>{});
 const before=readV6ArtifactBindings(S,cfg,env,true),j=buildV6NativeCopyCandidateJournal(S,storage,b);
 j.lock(()=>j.put(key,row));
 ok("journal appearance invalidates prior absence snapshot",fail(before.recheck));
 const a=readV6ArtifactBindings(S,cfg,env,true);
 ok("unknown native copy blocks claim freshness and index",a.artifactView.sharedNativePending===1&&fail(()=>verifyV6ClaimFreshness({},null,null,a.artifactView))&&fail(()=>buildV6ClaimIndex(null,null,null,null,null,a.artifactView)));
 ok("separate sealed shared native pin",a.catalogPins.sharedNative.scope==="v6_shared_native_copy"&&a.verified.sharedNative.verifiedBinding);
 const policy="c".repeat(64),head="d".repeat(40),ip={inventory:{id:"inv",sha256:"e".repeat(64)},epoch:"epoch",artifactPins:{transfer:a.catalogPins.transfer,placement:{scope:"v6_placement_intents",seal:"f".repeat(64),ptr:{id:"placement",sha256:"1".repeat(64)}}}},id2={...ip,artifactPins:{...ip.artifactPins,sharedNative:a.catalogPins.sharedNative}};
 ok("new native journal invalidates exact and reusable catalog pins",v6FreshCatalogPin(S,storage,ip,policy,head)!==v6FreshCatalogPin(S,storage,id2,policy,head)&&v6FreshCatalogReusePin(S,storage,ip,policy,head,Array(16).fill("a".repeat(64)))!==v6FreshCatalogReusePin(S,storage,id2,policy,head,Array(16).fill("a".repeat(64))));
 ok("new native journal invalidates delta route pin",v6DeltaRoutePolicyPin(S,storage,{ledger:{epoch:"epoch"},catalogIdentity:ip,binding:b},policy)!==v6DeltaRoutePolicyPin(S,storage,{ledger:{epoch:"epoch"},catalogIdentity:id2,binding:b},policy));
 j.lock(()=>j.put(key,{...row,phase:"ID_OBSERVED",objectId:"copy"}));
 ok("ID observation invalidates pending snapshot",fail(a.recheck));
 const v=readV6ArtifactBindings(S,cfg,env,true),core=createRuleCore(),moved={id:"copy",name:"renamed",mime:m.mime,version:"9",parents:["outside"],originMeta:{tags:{}}};
 ok("known native copy excluded even when moved and tags stripped",v.artifactView.sharedNativePending===0&&core.managedArtifact(moved,v.artifactView)?.status==="MANAGED_ARTIFACT_REVIEW"&&!v.artifactView.receipts.copy);
 ok("unrecorded tagged native copy is managed",core.managedArtifact({...moved,id:"other",originMeta:{tags:{novelV6NativeCandidate:key}}},null)?.status==="MANAGED_ARTIFACT_REVIEW");
 const census=createRuleInventory(NovelV5Drive,NovelRuleUpgrade),conf={folderId:"inventory",writerId:b.writerId,rootId:b.rootId,ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,verifiedArtifactBindings:v.verified},checkpoint={id:"ck",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.journalFolderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"v6_shared_native_copy"}};
 ok("checkpoint exclusion requires exact bound private identity",census.checkpoint(checkpoint,conf)&&!census.checkpoint({...checkpoint,shared:true},conf)&&!census.checkpoint({...checkpoint,parents:["outside"]},conf));
 const page=v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:10,limit:200,after:null});
 let found=null;for(let i=0;i<16;i++){const r=v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:i,limit:200,after:null});if(r.page.length)found=r;}
 ok("private receipt shows historical ID without live or complete proof",!!found&&found.page[0].objectId==="copy"&&!found.page[0].currentSourceVerified&&!found.page[0].nativeBundleComplete);
 j.lock(()=>j.put(key,{...row,phase:"COPY_READBACK",objectId:"copy",destinationVersion:"1",copyStructure:{sha256:"b".repeat(64)},sourceCurrentAtReadback:true}));
 ok("private review pin invalidated by readback transition",fail(()=>v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:found.bucket,limit:200,after:null,pin:found.pin})));
 const stoppedKey="2".repeat(64),stopped={...row,key:stoppedKey,name:"V6_SHARED_NATIVE_"+stoppedKey,sourceIdentity:{...m,id:"source2"},phase:"DISPATCHED"};
 j.lock(()=>{j.put(stoppedKey,stopped);j.put(stoppedKey,{...stopped,phase:"NOT_SENT",notSentReason:"PRE_CALL_RECHECK_FAILED"});});
 const stoppedView=readV6ArtifactBindings(S,cfg,env,true);ok("proven not-sent row does not block claim and has no artifact ID",stoppedView.artifactView.sharedNativePending===0&&Object.keys(stoppedView.artifactView.sharedNativeReceipts).length===1);
 ok("not-sent row cannot be altered to observed ID",j.lock(()=>fail(()=>j.put(stoppedKey,{...stopped,phase:"ID_OBSERVED",objectId:"madeUp"}))));
 heads.delete("v6_shared_native_copy_binding");ok("missing seal refuses artifact view",fail(()=>readV6ArtifactBindings(S,cfg,env,true)));
 return out;
}


/* novel_sync_v6/shared_native_evidence.gs */
/* Explicit shared Docs evidence jobs. Reuses the private shared blob journal,
 * never a public stage. Provider-rendered image bytes are not original uploads.
 * Revision index completeness is API pagination only, not full history. */
function v6SharedEvidenceKind(k){return ["DOCS_STRUCTURE","DOCS_IMAGE","DOCS_REVISION_INDEX","DOCS_REVISION_DOCX"].includes(k);}
function v6SharedEvidenceItem(kind,item){
 if(!v6SharedEvidenceKind(kind))return false;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_REVISION_INDEX")return item===undefined||item==="";
 if(kind==="DOCS_REVISION_DOCX")return v6SharedFileId(item);
 if(typeof item!=="string"||item.length>4096)return false;
 try{const p=JSON.parse(item);return Array.isArray(p)&&p.length>3&&p.length<=101&&p.every(x=>typeof x==="string"&&x.length<=1024)&&JSON.stringify(p)===item&&p.at(-1)==="contentUri"&&p.at(-2)==="imageProperties"&&p.some(x=>x==="inlineObjects"||x==="positionedObjects");}catch(e){return false;}
}
function v6SharedEvidenceMime(kind,mime){
 const map={DOCS_STRUCTURE:["application/json"],DOCS_REVISION_INDEX:["application/json"],DOCS_REVISION_DOCX:["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],DOCS_IMAGE:["image/png","image/jpeg","image/gif","image/webp"]};
 return Object.prototype.hasOwnProperty.call(map,kind)&&map[kind].includes(mime);
}
function v6SharedEvidenceExt(mime){return ({"application/json":"json","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp"})[mime];}
function v6SharedEvidenceKey(S,digest,b,j){
 return digest(S.canonical(["V6_SHARED_DOCS_EVIDENCE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,j.representation,j.item||""]));
}
function v6SharedEvidenceRecordValid(S,b,r){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),m=v6SharedPreservationIdentity(r?.sourceIdentity),ext=v6SharedEvidenceExt(r.mime);
 if(!r||!hex(r.key)||r.sourceId!==m.id||r.sourceVersion!==m.version||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,r.sourceScope)||r.sourceScope==="OWNER_ONLY"||r.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(r.status)||!v6SharedEvidenceItem(r.representation,r.item)||!v6SharedEvidenceMime(r.representation,r.mime)||r.name!=="V6_SHARED_EVIDENCE_"+r.key+"."+ext||r.path!=="PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+r.representation+"_"+r.key+"."+ext||!v6SharedFileId(r.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary||S.canonical(r.summary).length>131072||r.status==="PRIVATE_VERIFIED"&&!/^[0-9]{1,40}$/.test(r.destinationVersion||""))return false;
 return true;
}
function v6SharedEvidenceRead(S,io,j,m,max){
 const kind=j.representation,item=j.item||"",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",out=(status,more={})=>({status,...more});
 let bytes,mime,summary;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_IMAGE"){
  const doc=io.structure(m),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),plan=v6NativeEvidencePlan(doc,true);
  // No provider content capability URI in the persisted JSON or summary.
  summary={structureSha256:proof.sha256,docsRevision:typeof doc.revisionId==="string"&&doc.revisionId?doc.revisionId:null,apiTabs:proof.tabs,docsViewMode:["SUGGESTIONS_INLINE","PREVIEW_WITHOUT_SUGGESTIONS","PREVIEW_SUGGESTIONS_ACCEPTED"].includes(doc.suggestionsViewMode)?doc.suggestionsViewMode:"UNREPORTED",suggestionHistoryVerified:false};
  if(kind==="DOCS_STRUCTURE"){
   summary={...summary,imageLocators:plan.images.map(x=>x.locator),unresolved:plan.unresolved,representation:"SANITIZED_ALL_TABS_API_JSON_NOT_RENDER_OR_NATIVE_HISTORY"};
   mime="application/json";bytes=io.encode(S.canonical(plan.sanitized));
  }else{
   const images=plan.images.filter(x=>x.locator===item);
   if(images.length!==1||!v6NativeEvidenceImageUrl(images[0].uri))return out("SHARED_EVIDENCE_IMAGE_URI_REVIEW");
   const image=io.image(images[0].uri,max);
   if(!image||!v6SharedEvidenceMime(kind,image.mime)||!image.bytes||v6ImageSignature(image.bytes,image.mime)!==true)return out("SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW");
   mime=image.mime;bytes=image.bytes;summary={...summary,locator:item,representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD",signatureVerified:true};
  }
 }else if(kind==="DOCS_REVISION_INDEX"){
  const index=v6NativeCopyCandidateRevisionIndex(io,m.id);
  if(index.apiPagesComplete!==true)return out("SHARED_EVIDENCE_REVISION_PAGES_REVIEW");
  summary={revisionIds:index.rows.map(r=>r.id),apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  mime="application/json";bytes=io.encode(S.canonical({sourceId:m.id,sourceVersion:m.version,...index}));
 }else if(kind==="DOCS_REVISION_DOCX"){
  const revision=io.revision(m.id,item),url=revision?.exportLinks?.[DOCX];
  if(!revision||revision.id!==item||!v6NativeRevisionUrl(url,m.id,item))return out("SHARED_EVIDENCE_REVISION_LINK_REVIEW");
  bytes=io.revisionBytes(url,m.id,item,max);mime=DOCX;
  if(!bytes||bytes.length<4||[80,75,3,4].some((v,i)=>(bytes[i]&255)!==v))return out("SHARED_EVIDENCE_REVISION_FORMAT_REVIEW");
  summary={revisionId:item,representation:"AVAILABLE_REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY",providerHistoryMayBeIncomplete:true};
 }else throw Error("V6_SHARED_EVIDENCE_KIND");
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<1||bytes.length>max||S.canonical(summary).length>131072)return out("SHARED_EVIDENCE_SIZE_REVIEW");
 const sha256=io.digestBytes(bytes);if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_SHARED_EVIDENCE_HASH");
 if(kind==="DOCS_IMAGE"||kind==="DOCS_REVISION_DOCX"){
  const d=io.auditBinary(bytes,mime);
  if(!d||d.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||d.complete!==false||d.sha256!==sha256||d.bytes!==bytes.length||d.mime!==mime||typeof d.status!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(d.status))throw Error("V6_SHARED_EVIDENCE_BINARY_DIAGNOSTIC");
  summary.binaryDiagnostic={status:d.status,sha256,bytes:bytes.length,mime,complete:false,crcVerified:d.crcVerified===true,signatureVerified:d.signatureVerified===true};
 }
 return out("SHARED_EVIDENCE_CAPTURED",{bytes,mime,summary,sha256});
}
function v6SharedNativeEvidenceStep(S,io,b,j){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(j),item=j.item||"",kind=j.representation,out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",publicAuthorized:false,canonSelected:false,nativeOriginalVerified:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!b||b.approved!==true||b.scope!=="PRIVATE_ISOLATED"||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||j.privateApproved!==true||j.publicPlacementRequested!==false||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,j.sourceScope)||j.sourceScope==="OWNER_ONLY"||!v6SharedEvidenceItem(kind,j.item))throw Error("V6_SHARED_EVIDENCE_APPROVAL");
 const max=Math.min(b.maxBytes,8*1024*1024),key=v6SharedEvidenceKey(S,io.digestText,b,j);
 if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_SHARED_EVIDENCE_KEY");
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 function observe(){
  if(!allowed())return null;const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6SharedPreservationObservation(S,j,snap,meta);
 }
 function target(r){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const o=io.readPrivate(r.objectId,b);
  if(o===null)return null;const t=o?.meta;
  if(!t||t.id!==r.objectId||t.name!==r.name||t.mime!==r.mime||!/^[0-9]{1,40}$/.test(t.version||"")||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6Intent!==key||io.ownerOnly(t.id)!==true||!o.bytes||o.bytes.length!==r.bytes||io.digestBytes(o.bytes)!==r.sha256||r.status==="PRIVATE_VERIFIED"&&r.destinationVersion!==t.version)throw Error("V6_SHARED_EVIDENCE_READBACK_MISMATCH");
  return t;
 }
 function finish(r,t,first,recovered){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const next={...r,status:"PRIVATE_VERIFIED",destinationVersion:t.version};io.putJournal(key,next);
  if(!same(io.getJournal(key),next))throw Error("V6_SHARED_EVIDENCE_RECEIPT_READBACK");
  const last=observe(),currentSourceVerified=!!last&&same(first,last);
  return out(currentSourceVerified?"SHARED_EVIDENCE_PRIVATE_VERIFIED":"SHARED_EVIDENCE_HISTORICAL_REVIEW",{key,objectId:next.objectId,representation:kind,privateReadbackVerified:true,currentSourceVerified,recovered,receipt:next});
 }
 return io.lock(()=>{
  const first=observe();if(!first)return out("SHARED_EVIDENCE_SOURCE_REVIEW");
  let prior=io.getJournal(key);
  if(prior){
   if(!v6SharedEvidenceRecordValid(S,b,prior)||prior.key!==key||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||prior.representation!==kind||prior.item!==item||prior.bytes>max)throw Error("V6_SHARED_EVIDENCE_INTENT_MISMATCH");
   const t=target(prior);if(t)return finish(prior,t,first,true);
   if(prior.status==="PRIVATE_VERIFIED")throw Error("V6_SHARED_EVIDENCE_VERIFIED_MISSING");
  }
  io.reserve("SOURCE_READ");let data;
  try{data=v6SharedEvidenceRead(S,io,j,m,max);}catch(e){if(access(e))return out("SHARED_EVIDENCE_ACCESS_REVIEW");throw e;}
  if(data.status!=="SHARED_EVIDENCE_CAPTURED")return out(data.status);
  if(!same(first,observe()))return out("SHARED_EVIDENCE_SOURCE_CHANGED");
  const {bytes,mime,summary,sha256}=data,ext=v6SharedEvidenceExt(mime);
  if(prior&&(prior.mime!==mime||prior.sha256!==sha256||prior.bytes!==bytes.length||!same(prior.summary,summary)))return out("SHARED_EVIDENCE_INTENT_BYTES_CHANGED_REVIEW");
  if(!prior){
   const objectId=io.allocateId(b);
   prior={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:j.sourceScope,representation:kind,item,mime,path:"PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+kind+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256,bytes:bytes.length,summary,status:"WRITE_INTENT"};
   if(!v6SharedEvidenceRecordValid(S,b,prior))throw Error("V6_SHARED_EVIDENCE_INTENT");
   io.putJournal(key,prior);if(!same(io.getJournal(key),prior))throw Error("V6_SHARED_EVIDENCE_INTENT_READBACK");
  }
  if(!same(first,observe()))return out("SHARED_EVIDENCE_WRITE_RECHECK");
  io.reserve("WRITE_AND_READBACK");io.createPrivate(prior,bytes,b);
  const t=target(prior);if(!t)return out("SHARED_EVIDENCE_READBACK_PENDING");
  return finish(prior,t,first,false);
 });
}
function createV6SharedEvidenceTransport(s,budget){
 const id=x=>{if(!v6SharedFileId(x))throw Error("V6_SHARED_EVIDENCE_TRANSPORT_ID");return encodeURIComponent(x);},root="https://www.googleapis.com/drive/v3/files/";
 function get(url,auth,cap){
  let r;try{r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:auth?{Authorization:"Bearer "+s.token()}:{},followRedirects:false,muteHttpExceptions:true}));}catch(e){if(e?.v5Deferred)throw e;throw Error("V6_SHARED_EVIDENCE_TRANSPORT_FAILED");}
  const code=r.getResponseCode(),headers=r.getAllHeaders();budget.http(code,headers);
  if(code!==200){const e=Error("V6_SHARED_EVIDENCE_HTTP_"+code);e.httpStatus=code;throw e;}
  const bytes=r.getContent();if(!bytes||bytes.length>cap)throw Error("V6_SHARED_EVIDENCE_TRANSPORT_LIMIT");
  return {bytes,headers,response:r};
 }
 return {
  image:(u,max)=>{if(!v6NativeEvidenceImageUrl(u))throw Error("V6_SHARED_EVIDENCE_IMAGE_HOST");const r=get(u,false,max),k=Object.keys(r.headers).find(x=>x.toLowerCase()==="content-type");return {bytes:r.bytes,mime:String(r.headers[k]||"").split(";")[0].trim().toLowerCase()};},
  revision:(k,v)=>JSON.parse(get(root+id(k)+"/revisions/"+id(v)+"?fields=id%2CexportLinks",true,8*1024*1024).response.getContentText()),
  revisionBytes:(u,k,v,max)=>{if(!v6NativeRevisionUrl(u,k,v))throw Error("V6_SHARED_EVIDENCE_REVISION_HOST");return get(u,true,max).bytes;}
 };
}
function novelV6SharedEvidenceTransport_(budget){
 return {...novelV6NativeCopyCandidateTransport_(budget),...createV6SharedEvidenceTransport({token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o)},budget),encode:s=>Utilities.newBlob(s,"application/json").getBytes(),auditBinary:(bytes,mime)=>auditV6BinaryPackage(bytes,mime,novelV6BinaryAuditEnvironment_(budget))};
}
function testV6SharedNativeEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",url="https://lh3.googleusercontent.com/private-capability",rev="https://docs.google.com/document/d/source/export?format=docx&revision=r1",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_STRUCTURE",privateApproved:true,publicPlacementRequested:false};
 const doc={documentId:"source",title:"doc",tabs:[{tabProperties:{tabId:"tab1"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第一段\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:url}}}}}},childTabs:[{tabProperties:{tabId:"tab2"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第二段\n"}}]}}]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,imageJob={...job,representation:"DOCS_IMAGE",item:locator},indexJob={...job,representation:"DOCS_REVISION_INDEX"},revJob={...job,representation:"DOCS_REVISION_DOCX",item:"r1"},encode=s=>Array.from(s).map(x=>x.charCodeAt(0)),decode=b=>String.fromCharCode(...b),hash=b=>digest(JSON.stringify(Array.from(b)));
 function fixture(){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,alloc:0,writes:0,reads:0,images:0,revisionReads:0,approved:true,current:true,complete:true,owner:true,managed:false,failWrite:false,hook:null,writeHook:null,doc:clone(doc)};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(job),ownedByMe:false,shared:true,trashed:false,canDownload:true,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(job),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.make=()=>{const j=buildV6TransferJournal(S,f.storage,b,"v6_shared_preservation");f.j=j;return {lock:j.lock,getJournal:j.get,putJournal:j.put,current:()=>f.current,checkBinding:()=>true,authorize:()=>f.approved,snapshot:j=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),meta:()=>clone(f.meta),managed:()=>f.managed,ownerOnly:()=>f.owner,digestText:digest,digestBytes:hash,encode,reserve:()=>{},structure:()=>{f.reads++;if(f.hook)f.hook();return clone(f.doc);},image:()=>{f.images++;return {mime:"image/png",bytes:[137,80,78,71,13,10,26,10,1]};},revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]},revision:()=>({id:"r1",exportLinks:{[DOCX]:rev}}),revisionBytes:()=>{f.revisionReads++;return [80,75,3,4,1];},auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:hash(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_REVIEW"}),allocateId:()=> "reserved"+(++f.alloc),readPrivate:id=>f.dest.has(id)?clone(f.dest.get(id)):null,createPrivate:(r,bytes)=>{f.writes++;if(f.dest.has(r.objectId))throw Error("duplicate");f.dest.set(r.objectId,{meta:{id:r.objectId,name:r.name,mime:r.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:r.key}},bytes:bytes.slice()});if(f.writeHook)f.writeHook();if(f.failWrite)throw Error("lost response");}};};
  f.step=(j=job,override={})=>v6SharedNativeEvidenceStep(S,{...f.make(),...override},b,j);
  return f;
 }
 let f=fixture(),r=f.step(),raw=decode(f.dest.get(r.objectId).bytes);
 ok("shared viewer all tabs structure without Docs revision ID",r.status==="SHARED_EVIDENCE_PRIVATE_VERIFIED"&&r.receipt.summary.docsRevision===null&&r.receipt.summary.apiTabs===2&&raw.includes("第一段")&&raw.includes("第二段"));
 ok("capability URL removed from complete structure and manifest",!raw.includes(url)&&!JSON.stringify(r.receipt).includes(url)&&r.receipt.summary.imageLocators[0]===locator);
 ok("structure receipt is not native original or history or attachment proof",!r.nativeOriginalVerified&&!r.nativeBundleComplete&&!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.publicAuthorized);
 ok("rerun revalidates same receipt without re-read/write",f.step().recovered&&f.writes===1&&f.reads===1);
 r=f.step(imageJob);ok("exact image locator bytes and representation recorded",r.privateReadbackVerified&&r.receipt.summary.representation==="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"&&f.images===1&&f.writes===2&&!JSON.stringify(r.receipt).includes(url));
 r=f.step(indexJob);ok("empty nonterminal revision pages followed",r.receipt.summary.apiPagesComplete&&r.receipt.summary.revisionIds[0]==="r1"&&r.receipt.summary.providerHistoryMayBeIncomplete&&!r.receipt.summary.revisionContentVerified);
 r=f.step(revJob);ok("individual available revision bytes recorded separately",r.privateReadbackVerified&&r.receipt.summary.revisionId==="r1"&&r.receipt.summary.binaryDiagnostic.status==="OFFICE_PACKAGE_REVIEW"&&f.writes===4&&!r.revisionHistoryVerified);
 const page=[];for(let i=0;i<16;i++)page.push(...v6SharedPreservationReceiptPage(S,f.storage,b,{bucket:i,limit:200,after:null}).page);
 ok("all four evidence receipts visible privately through existing sealed review",page.length===4&&page.every(x=>x.privateReadbackPreviouslyVerified&&!x.currentSourceVerified&&!x.publicAuthorized));
 const artifact=(()=>{buildV6TransferJournal(S,f.storage,b).lock(()=>{});return readV6ArtifactBindings(S,{writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},{privateFolder:()=>true,io:()=>f.storage},true).artifactView;})();
 ok("evidence ID remains managed after moved and stripped",!!artifact.sharedReceipts[r.objectId]&&!artifact.receipts[r.objectId]&&createRuleCore().managedArtifact({id:r.objectId,name:"renamed",mime:DOCX,parents:["outside"],originMeta:{tags:{}}},artifact)?.status==="MANAGED_ARTIFACT_REVIEW");
 f=fixture();f.doc.suggestionsViewMode="PREVIEW_WITHOUT_SUGGESTIONS";r=f.step();ok("viewer-only structure explicitly marks hidden suggestions",r.receipt.summary.docsViewMode==="PREVIEW_WITHOUT_SUGGESTIONS"&&!r.receipt.summary.suggestionHistoryVerified);
 f=fixture();{const parent={...job,representation:"DOCS_EVIDENCE_BUNDLE",captureImages:true,captureRevisionExports:true},tasks=new Set();for(let cycle=0;cycle<12;cycle++){const io=f.make(),child=io.lock(()=>v6SharedEvidenceBundleSelect(S,io,b,parent,cycle)).job;const result=f.step(child,{authorize:q=>S.canonical(q)===S.canonical(child)&&f.approved});if(result.privateReadbackVerified)tasks.add(child.representation);}ok("bundle with actual sealed journals automatically captures four evidence kinds without duplicate writes",tasks.size===4&&f.writes===4&&f.dest.size===4);}
 f=fixture();f.approved=false;ok("no approval no content read",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads&&!f.writes);
 f=fixture();f.meta.canDownload=false;ok("canDownload required independently of copy",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.meta.version="8";ok("exact source version required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.complete=false;ok("complete census required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.managed=true;ok("managed source rejected",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source changes during read prevent writes",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes&&!f.alloc);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval withdrawal before write prevents bytes persistence",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes);
 f=fixture();f.failWrite=true;ok("lost blob write leaves reserved receipt",fail(()=>f.step())&&f.writes===1&&f.alloc===1);f.failWrite=false;ok("lost response uses reserved ID without duplicate",f.step().recovered&&f.writes===1&&f.alloc===1);
 f=fixture();r=f.step();f.dest.delete(r.objectId);ok("verified missing never recreated",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).bytes[0]=0;ok("corrupt destination blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.shared=true;ok("permission change blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();f.writeHook=()=>{f.meta.version="8";};r=f.step();ok("after-write source change only historical",r.status==="SHARED_EVIDENCE_HISTORICAL_REVIEW"&&r.privateReadbackVerified&&!r.currentSourceVerified);
 f=fixture();f.doc.tabs[0].documentTab.inlineObjects.a.inlineObjectProperties.embeddedObject.imageProperties.contentUri="https://evil.example/x";ok("external attachment URI not fetched",f.step(imageJob).status==="SHARED_EVIDENCE_IMAGE_URI_REVIEW"&&!f.images&&!f.writes);
 f=fixture();ok("signature mismatch rejected",f.step(imageJob,{image:()=>({mime:"image/png",bytes:[0,1]})}).status==="SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("revision export URL bound to source and ID",f.step(revJob,{revision:()=>({id:"r1",exportLinks:{[DOCX]:rev.replace("source","other")}})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.revisionReads);
 f=fixture();ok("missing revision export link remains review",f.step(revJob,{revision:()=>({id:"r1"})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.writes);
 f=fixture();ok("revision export signature checked",f.step(revJob,{revisionBytes:()=>[0,1,2,3]}).status==="SHARED_EVIDENCE_REVISION_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("provider denial distinct from absence",f.step(job,{structure:()=>{throw Object.assign(Error("denied"),{httpStatus:403});}}).status==="SHARED_EVIDENCE_ACCESS_REVIEW"&&!f.writes);
 f=fixture();ok("quota deferral propagated",fail(()=>f.step(job,{structure:()=>{throw Object.assign(Error("quota"),{httpStatus:403,v5Deferred:true});}}))&&!f.writes);
 f=fixture();ok("partial or cyclic revision index never written as complete",fail(()=>f.step(indexJob,{revisions:()=>({revisions:[],nextPageToken:"same"})}))&&!f.writes);
 f=fixture();ok("unapproved external location cannot substitute image locator",fail(()=>f.step({...imageJob,item:"https://evil.example/x"}))&&!f.writes);
 f=fixture();ok("invalid binary proof cannot declare completeness",fail(()=>f.step(imageJob,{auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:true,sha256:hash(bytes),bytes:bytes.length,mime,status:"IMAGE_SIGNATURE_VERIFIED"})}))&&!f.writes);
 const table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job,imageJob,indexJob,revJob]};
 ok("four independent exact approved evidence jobs accepted",v6SharedPreservationJobs(S,table).length===4);
 ok("duplicate child rejected across scopes",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[imageJob,imageJob]})));
 const second={...imageJob,item:locator.replace('"a"','"b"')};ok("distinct exact child jobs independently scheduled",v6SharedPreservationJobs(S,{...table,jobs:[imageJob,second]}).length===2&&v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).job.item!==v6SharedPreservationSelect(S,[imageJob,second],table,v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).cursor,digest).job.item);
 ok("non Docs evidence and smuggled item denied",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceMime:"text/plain"}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,representation:"NATIVE_DOCX",item:"r1"}]})));
 const calls=[];let bytes=[1,2],code=200,payload={};
 const transport=createV6SharedEvidenceTransport({token:()=>"synthetic",fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getAllHeaders:()=>({"Content-Type":"image/png; x=y"}),getContent:()=>bytes,getContentText:()=>JSON.stringify(payload)};}},{call:(k,f)=>f(),http:()=>{}});
 ok("capability image transport sends no OAuth or redirect",transport.image(url,10).mime==="image/png"&&!Object.keys(calls.at(-1).o.headers).length&&calls.at(-1).o.followRedirects===false);
 ok("external lookalike URI refused before fetch",fail(()=>transport.image("https://googleusercontent.com.evil.example/x",10))&&calls.length===1);
 payload={id:"r1",exportLinks:{[DOCX]:rev}};ok("revision metadata fixed official endpoint",transport.revision("source","r1").id==="r1"&&calls.at(-1).u==="https://www.googleapis.com/drive/v3/files/source/revisions/r1?fields=id%2CexportLinks");
 ok("exact revision export auth constrained",transport.revisionBytes(rev,"source","r1",10).length===2&&calls.at(-1).o.headers.Authorization==="Bearer synthetic"&&calls.at(-1).o.followRedirects===false);
 ok("oversized evidence transport refused",fail(()=>transport.image(url,1)));
 return out;
}

/* An approved exact-version bundle expands only from already sealed evidence
 * manifests. Independent flags authorize rendered images and revision exports.
 * One child per fair visit, no unbounded scan or implicit next-version grant. */
function v6SharedEvidenceBundleSelect(S,io,b,parent,cycle){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(parent),baseFields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested","captureImages","captureRevisionExports"];
 if(!parent||parent.representation!=="DOCS_EVIDENCE_BUNDLE"||Object.keys(parent).length!==baseFields.length||baseFields.some(k=>!Object.prototype.hasOwnProperty.call(parent,k))||parent.privateApproved!==true||parent.publicPlacementRequested!==false||typeof parent.captureImages!=="boolean"||typeof parent.captureRevisionExports!=="boolean"||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,parent.sourceScope)||parent.sourceScope==="OWNER_ONLY"||!Number.isSafeInteger(cycle)||cycle<0)throw Error("V6_SHARED_EVIDENCE_BUNDLE");
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),structure=make("DOCS_STRUCTURE"),index=make("DOCS_REVISION_INDEX");
 function manifest(j){
  const key=v6SharedEvidenceKey(S,io.digestText,b,j),r=io.getJournal(key);
  if(!r)return null;
  if(r.key!==key||!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==parent.sourceScope||r.representation!==j.representation||r.item!=="")throw Error("V6_SHARED_EVIDENCE_BUNDLE_MANIFEST");
  return r.status==="PRIVATE_VERIFIED"?r.summary:null;
 }
 const s=manifest(structure),i=manifest(index),children=[];
 if(s&&captureImages){
  const loc=s.imageLocators;
  if(!Array.isArray(loc)||loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_IMAGE_LIST");
  for(const item of loc)children.push(make("DOCS_IMAGE",item));
 }
 if(i&&captureRevisionExports){
  const rev=i.revisionIds;
  if(i.apiPagesComplete!==true||!Array.isArray(rev)||rev.length>4096||new Set(rev).size!==rev.length||rev.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_REVISION_LIST");
  for(const item of rev)children.push(make("DOCS_REVISION_DOCX",item));
 }
 // Rotate the two manifest visits and the child visits independently. Inaccessible
 // manifests cannot permanently starve the other evidence. Source version is fixed.
 const phase=cycle%4;
 const job=phase===0?structure:phase===1?index:children.length?children[(Math.floor(cycle/4)*2+phase-2)%children.length]:phase===2?structure:index;
 return {job,plannedChildren:children.length,structureManifestObserved:!!s,revisionIndexObserved:!!i,overall:"PARTIAL"};
}
function testV6SharedEvidenceBundle(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true;}},digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return(a>>>0).toString(16).padStart(8,"0").repeat(8)};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal"},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},rows=new Map(),io={digestText:digest,getJournal:k=>rows.get(k)||null},table={schema:1,revision:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",digest:"a".repeat(64),jobs:[parent]};
 const make=(representation,item)=>{const {captureImages,captureRevisionExports,...base}=parent;return {...base,representation,...(item===undefined?{}:{item})};};
 const loc=n=>JSON.stringify(["tabs","0","documentTab","inlineObjects",n,"imageProperties","contentUri"]),locs=[loc("a"),loc("b"),loc("c")],revs=["r1","r2","r3"],add=(kind,summary,status="PRIVATE_VERIFIED",version="7")=>{
  const j={...make(kind),sourceVersion:version},key=v6SharedEvidenceKey(S,digest,b,j);
  const r={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:v6SharedPreservationApprovalIdentity(j),sourceScope:j.sourceScope,representation:kind,item:"",mime:"application/json",path:"PRIVATE_SHARED/source/"+version+"/EVIDENCE/"+kind+"_"+key+".json",name:"V6_SHARED_EVIDENCE_"+key+".json",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId:"obj"+rows.size,sha256:"b".repeat(64),bytes:10,summary,status,...(status==="PRIVATE_VERIFIED"?{destinationVersion:"1"}:{})};rows.set(key,r);return r;
 };
 const pick=(n,p=parent)=>v6SharedEvidenceBundleSelect(S,io,b,p,n);
 ok("explicit bundle with independent grants accepted",v6SharedPreservationJobs(S,table).length===1&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,captureImages:"true"}]})));
 ok("no implicit bundle child without manifests",pick(0).job.representation==="DOCS_STRUCTURE"&&pick(1).job.representation==="DOCS_REVISION_INDEX"&&pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs},"WRITE_INTENT");ok("unverified manifest cannot authorize child",pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs});add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});
 const visited=new Set();for(let n=0;n<20;n++){const q=pick(n);if(q.job.item)visited.add(q.job.item);}
 ok("fair bundle cycles reach every discovered image and revision",visited.size===6&&locs.concat(revs).every(x=>visited.has(x)));
 ok("image grant independent of revision grant",pick(2,{...parent,captureImages:false}).job.representation==="DOCS_REVISION_DOCX"&&pick(2,{...parent,captureRevisionExports:false}).job.representation==="DOCS_IMAGE");
 ok("both grants false keep only structure and index",pick(2,{...parent,captureImages:false,captureRevisionExports:false}).plannedChildren===0);
 ok("new version cannot inherit child approval",pick(2,{...parent,sourceVersion:"8"}).plannedChildren===0);
 ok("bundle conflicts with manually listed child of same version",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[parent,make("DOCS_IMAGE",locs[0])]})));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:false,revisionIds:revs});ok("partial revision index cannot expand",fail(()=>pick(2)));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});add("DOCS_STRUCTURE",{imageLocators:[locs[0],locs[0]]});ok("duplicated child locator rejected",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:["https://example.invalid/a"]});ok("manifest cannot smuggle arbitrary URL",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:locs});const sourceKey=v6SharedEvidenceKey(S,digest,b,make("DOCS_STRUCTURE")),row=rows.get(sourceKey);rows.set(sourceKey,{...row,sourceScope:"OWNER_ONLY"});ok("manifest identity scope cannot be substituted",fail(()=>pick(2)));rows.set(sourceKey,row);
 let cursor=null;const cycles=[];for(let n=0;n<5;n++){const s=v6SharedPreservationSelect(S,[parent],table,cursor,digest);cycles.push(s.cursor.cycle);cursor=s.cursor;}
 ok("durable cycle advances single job and resets on control revision",cycles.join(",")==="0,1,2,3,4"&&v6SharedPreservationSelect(S,[parent],{...table,revision:2},cursor,digest).cursor.cycle===0);
 ok("bundle never authorizes owner Docs or public destination",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,sourceScope:"OWNER_ONLY",sourceParents:["p"]}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,publicPlacementRequested:true}]})));
 return out;
}


/* novel_sync_v6/shared_evidence_coverage.gs */
/* Private, read-only, fixed-pin bundle coverage. This is a page of actual
 * preserved object readbacks, not a live source or complete history claim. */
function v6SharedEvidenceCoveragePage(S,io,b,table,parent,request){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),scope="v6_shared_preservation",out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>8||request.offset>8194||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||!v6SharedPreservationJobs(S,table).some(j=>same(j,parent))||parent.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_SHARED_COVERAGE_REQUEST");
 if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_BINDING");
 const m=v6SharedPreservationApprovalIdentity(parent),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return out("SHARED_COVERAGE_NO_JOURNAL",{rows:[],nextOffset:null});
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_COVERAGE_SEAL");
 const store=S.build(io,scope),header=store.loadHeader();
 if(!header||!same(header.ptr,ptr)||header.state.binding!==expected)throw Error("V6_SHARED_COVERAGE_POINTER");
 const pin=io.digestText(S.canonical(["V6_SHARED_EVIDENCE_COVERAGE",table.digest,table.revision,parent,ptr,expected]));
 if(!hex(pin)||request.pin!==undefined&&request.pin!==pin)throw Error("V6_SHARED_COVERAGE_PIN");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal);
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),sj=make("DOCS_STRUCTURE"),ij=make("DOCS_REVISION_INDEX");
 const key=j=>v6SharedEvidenceKey(S,io.digestText,b,j);
 function read(j){
  if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
  const k=key(j),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==header.state.revision)throw Error("V6_SHARED_COVERAGE_POINTER");
  const r=load.state.rows[k],base={key:k,representation:j.representation,item:j.item||""};
  if(!r)return {row:{...base,status:"MISSING_RECEIPT"},receipt:null,bytes:null};
  if(!v6SharedEvidenceRecordValid(S,b,r)||r.key!==k||!same(r.sourceIdentity,m)||r.sourceScope!==j.sourceScope||r.representation!==j.representation||r.item!==(j.item||""))throw Error("V6_SHARED_COVERAGE_ROW");
  if(r.status!=="PRIVATE_VERIFIED")return {row:{...base,status:"WRITE_INTENT_ONLY"},receipt:r,bytes:null};
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===r.destinationVersion&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
   const t=io.meta(r.objectId,true);
   if(!t)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(t)||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_LOCATION_OR_PERMISSION_REVIEW"},receipt:r,bytes:null};
   const x=io.readPrivate(r.objectId,b);
   if(!x)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_BYTES_OR_VERSION_REVIEW"},receipt:r,bytes:null};
   if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
   return {row:{...base,status:"PRIVATE_BYTES_RECHECKED",sha256:r.sha256,bytes:r.bytes},receipt:r,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {row:{...base,status:"PRIVATE_ACCESS_REVIEW"},receipt:r,bytes:null};throw e;}
 }
 const s=read(sj),i=read(ij),children=[];
 let structureManifestVerified=false,revisionManifestVerified=false,unresolvedCount=null;
 if(s.bytes){
  const doc=JSON.parse(v6StrictUtf8(s.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),summary=s.receipt.summary,loc=plan.images.map(x=>x.locator);
  if(proof.sha256!==summary.structureSha256||!same(loc,summary.imageLocators)||!same(plan.unresolved,summary.unresolved)||doc.documentId!==m.id||proof.tabs!==summary.apiTabs||plan.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_SHARED_COVERAGE_STRUCTURE_MANIFEST");
  if(loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_COVERAGE_IMAGE_LIST");
  structureManifestVerified=true;unresolvedCount=plan.unresolved.length;if(captureImages)for(const x of loc)children.push(make("DOCS_IMAGE",x));
 }
 if(i.bytes){
  const z=JSON.parse(v6StrictUtf8(i.bytes)),summary=i.receipt.summary;
  if(z.sourceId!==m.id||z.sourceVersion!==m.version||z.apiPagesComplete!==true||z.providerHistoryMayBeIncomplete!==true||z.revisionContentVerified!==false||!Array.isArray(z.rows)||z.rows.length>4096)throw Error("V6_SHARED_COVERAGE_REVISION_MANIFEST");
  const ids=z.rows.map(r=>r.id);
  if(new Set(ids).size!==ids.length||ids.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x))||!same(ids,summary.revisionIds)||summary.apiPagesComplete!==true)throw Error("V6_SHARED_COVERAGE_REVISION_LIST");
  revisionManifestVerified=true;if(captureRevisionExports)for(const x of ids)children.push(make("DOCS_REVISION_DOCX",x));
 }
 // An unreadable manifest means the denominator is unknown, so cannot page a
 // changing partial child list as if it were complete.
 const manifests=[s.row,i.row],known=structureManifestVerified&&revisionManifestVerified;
 if(!known){if(request.offset!==0)throw Error("V6_SHARED_COVERAGE_DENOMINATOR");if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");return out("SHARED_COVERAGE_MANIFEST_REVIEW",{pin,manifests,denominatorKnown:false,rows:[],nextOffset:null,unresolvedCount});}
 if(request.offset>children.length)throw Error("V6_SHARED_COVERAGE_OFFSET");
 const selected=children.slice(request.offset,request.offset+request.limit),rows=selected.map(j=>read(j).row),counts={};
 for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
 if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
 return out("SHARED_COVERAGE_PAGE_RECHECKED",{pin,manifests,denominatorKnown:true,approvedChildren:children.length,imagesApproved:captureImages,revisionsApproved:captureRevisionExports,unresolvedCount,offset:request.offset,rows,counts,nextOffset:request.offset+rows.length<children.length?request.offset+rows.length:null,wholeBundleVerified:false,providerHistoryMayBeIncomplete:true});
}
function testV6SharedEvidenceCoverage(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",maxBytes:1024*1024,allowInitialize:true},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[parent]},m=v6SharedPreservationApprovalIdentity(parent),{captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})});
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,reads:0,current:true,owner:true};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const j=buildV6TransferJournal(S,storage,b,"v6_shared_preservation");
  f.add=(job,mime,bytes,summary,verified=true)=>{
   const key=v6SharedEvidenceKey(S,digest,b,job),ext=v6SharedEvidenceExt(mime),objectId="object"+(++seq),row={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:parent.sourceScope,representation:job.representation,item:job.item||"",mime,path:"PRIVATE_SHARED/source/7/EVIDENCE/"+job.representation+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256:hash(bytes),bytes:bytes.length,summary,status:"WRITE_INTENT"};
   j.lock(()=>{j.put(key,row);if(verified)j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.manifests=()=>{
   const doc={documentId:"source",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"甲\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/private"}}}}}}}]};
   const plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,digest);f.loc=plan.images[0].locator;
   f.structure=f.add(make("DOCS_STRUCTURE"),"application/json",encode(S.canonical(plan.sanitized)),{structureSha256:proof.sha256,apiTabs:proof.tabs,imageLocators:[f.loc],unresolved:plan.unresolved});
   const index={sourceId:m.id,sourceVersion:m.version,rows:[{id:"r1"},{id:"r2"}],apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
   f.index=f.add(make("DOCS_REVISION_INDEX"),"application/json",encode(S.canonical(index)),{apiPagesComplete:true,revisionIds:["r1","r2"]});
  };
  f.page=(request={offset:0,limit:8},p=parent,t=table)=>v6SharedEvidenceCoveragePage(S,f.io,b,t,p,request);return f;
 }
 let f=fixture();ok("absent journal explicit no denominator",f.page().status==="SHARED_COVERAGE_NO_JOURNAL");
 f.manifests();let r=f.page();ok("verified manifests measure three approved children, missing are counted",r.denominatorKnown&&r.approvedChildren===3&&r.counts.MISSING_RECEIPT===3&&!r.wholeBundleVerified);
 ok("manifest bytes re-read rather than trusting summary",f.reads===2);
 const pin=r.pin;f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{});
 ok("changed journal invalidates previous page pin",fail(()=>f.page({offset:0,limit:1,pin})));
 f.rev=f.add(make("DOCS_REVISION_DOCX","r1"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{},false);
 r=f.page({offset:0,limit:1});ok("page reports exact bytes and continuation",r.rows[0].status==="PRIVATE_BYTES_RECHECKED"&&r.nextOffset===1);
 const next=f.page({offset:r.nextOffset,limit:2,pin:r.pin});ok("intent and missing distinguished",next.counts.WRITE_INTENT_ONLY===1&&next.counts.MISSING_RECEIPT===1&&next.nextOffset===null);
 ok("no global proof even with measured page",!next.currentSourceVerified&&!next.attachmentsVerified&&!next.revisionHistoryVerified&&!next.publicAuthorized);
 ok("continuation requires pin",fail(()=>f.page({offset:1,limit:2})));
 f.dest.get(f.image).meta.shared=true;const reads=f.reads;r=f.page();ok("changed permission prevents object byte read",r.rows[0].status==="PRIVATE_LOCATION_OR_PERMISSION_REVIEW"&&f.reads===reads+2);
 f.dest.get(f.image).meta.shared=false;f.dest.get(f.image).bytes[0]=0;r=f.page();ok("changed bytes detected",r.rows[0].status==="PRIVATE_BYTES_OR_VERSION_REVIEW");
 f.dest.delete(f.image);r=f.page();ok("verified object missing separate from missing receipt",r.rows[0].status==="VERIFIED_OBJECT_MISSING");
 f.dest.delete(f.structure);r=f.page();ok("unreadable manifest denominator unknown",r.status==="SHARED_COVERAGE_MANIFEST_REVIEW"&&!r.denominatorKnown&&!r.rows.length);
 ok("unknown denominator cannot continue",fail(()=>f.page({offset:1,limit:2,pin:r.pin})));
 f=fixture();f.manifests();const restricted={...parent,captureImages:false,captureRevisionExports:false};r=f.page({offset:0,limit:8},restricted,{...table,jobs:[restricted]});ok("withheld child classes are not implicitly approved",r.approvedChildren===0&&!r.imagesApproved&&!r.revisionsApproved&&!r.wholeBundleVerified);
 ok("arbitrary unapproved parent denied",fail(()=>f.page({offset:0,limit:8},{...parent,sourceVersion:"8"})));
 f.current=false;ok("control change blocks reads",fail(()=>f.page()));
 return out;
}


/* novel_sync_v6/native_reading.gs */
/* Docs NestingLevel glyphFormat: %0..%8, per-list level counter.
 * Only explicit, known numbering rules are projected, never guessed values. */
function v6NativeReadingListLabel(levels,level,state){
 if(!Array.isArray(levels)||!Array.isArray(state)||!Number.isSafeInteger(level)||level<0||level>8||!levels[level])return null;
 const l=levels[level],start=x=>Number.isSafeInteger(x?.startNumber)&&x.startNumber>=0&&x.startNumber<=1000000?x.startNumber:null;
 const letter=n=>{if(n===0)n=1;if(n<1||n>1000000)return null;let s="";for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
 const roman=n=>{if(n===0)n=1;if(n<1||n>3999)return null;let s="";for(const [v,k] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(n>=v){s+=k;n-=v;}return s;};
 const normalStart=x=>{const n=start(x);return n===0&&["ALPHA","UPPER_ALPHA","ROMAN","UPPER_ROMAN"].includes(x.glyphType)?1:n;};
 const glyph=(x,n)=>{
  if(!x)return null;if(typeof x.glyphSymbol==="string"&&x.glyphSymbol.length<=16)return x.glyphSymbol;if(x.glyphType==="NONE")return "";
  if(!Number.isSafeInteger(n)||n<0||n>1000000)return null;
  if(x.glyphType==="DECIMAL")return String(n);if(x.glyphType==="ZERO_DECIMAL")return String(n).padStart(2,"0");
  if(x.glyphType==="UPPER_ALPHA"||x.glyphType==="ALPHA"){const s=letter(n);return s===null?null:x.glyphType==="ALPHA"?s.toLowerCase():s;}
  if(x.glyphType==="UPPER_ROMAN"||x.glyphType==="ROMAN"){const s=roman(n);return s===null?null:x.glyphType==="ROMAN"?s.toLowerCase():s;}return null;
 };
 const unordered=typeof l.glyphSymbol==="string"||l.glyphType==="NONE",first=normalStart(l);
 if(!unordered&&first===null)return null;
 state[level]=unordered?0:state[level]===undefined?first:state[level]+1;state.length=level+1;
 if(typeof l.glyphFormat!=="string")return unordered?glyph(l,state[level]):null;
 if(l.glyphFormat.length>80||!/%[0-8]/.test(l.glyphFormat)||/%(?:[^0-8]|[0-8][0-9])/.test(l.glyphFormat))return null;
 let valid=true;const label=l.glyphFormat.replace(/%([0-8])/g,(_,i)=>{i=Number(i);if(i>level||state[i]===undefined){valid=false;return "";}const g=glyph(levels[i],state[i]);if(g===null){valid=false;return "";}return g;});
 return valid?label:null;
}
function testV6NativeReadingList(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},L=(glyphType,startNumber,glyphFormat)=>({glyphType,startNumber,glyphFormat}),ls=[L("DECIMAL",1,"%0."),L("DECIMAL",1,"%0.%1.")],s=[];
 ok("known parent nested format follows source sequence",[[0,"1."],[0,"2."],[1,"2.1."],[1,"2.2."],[0,"3."],[1,"3.1."]].every(([l,w])=>v6NativeReadingListLabel(ls,l,s)===w));
 ok("missing parent numbering not invented",v6NativeReadingListLabel(ls,1,[])===null);
 ok("zero-decimal explicit start",v6NativeReadingListLabel([L("ZERO_DECIMAL",3,"(%0)")],0,[])==="(03)");
 ok("letter starts zero treated one and next advances",(()=>{const s=[],l=[L("ALPHA",0,"%0)")];return v6NativeReadingListLabel(l,0,s)==="a)"&&v6NativeReadingListLabel(l,0,s)==="b)";})());
 ok("Roman numbering supported",v6NativeReadingListLabel([L("UPPER_ROMAN",9,"%0.")],0,[])==="IX.");
 ok("unsupported or malformed formats explicit pending",v6NativeReadingListLabel([L("UNSUPPORTED",1,"%0.")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",1,"%10")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",undefined,"%0.")],0,[])===null);
 ok("bullet symbol preserves explicit glyph",v6NativeReadingListLabel([{glyphSymbol:"○",glyphFormat:"%0"}],0,[])==="○");
 return out;
}
/* Private native Docs projection. Only the preserved, sanitized all-tabs API
 * response is used. No live source mutation, executable source markup, remote
 * images, or claim of page-layout/original native fidelity. */
function createV6NativeReading(){
 const REV="native-reading-html-v4",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k),esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;"),loc=p=>JSON.stringify(p),link=k=>"https://drive.google.com/open?id="+k;
 function render(doc,r,images={},profile={kind:"mixed",roles:[]}){
  if(!doc||!id(doc.documentId)||!r||doc.documentId!==r.sourceId||!id(r.objectId)||!hex(r.sha256)||!/^[0-9]{1,40}$/.test(r.sourceVersion||"")||typeof r.sourceName!=="string"||!Array.isArray(doc.tabs)||!doc.tabs.length||doc.body||!obj(images))throw Error("V6_NATIVE_READING_INPUT");
  if(!profile||!["chapter","conversation","setting","research","character","planning","mixed"].includes(profile.kind)||!Array.isArray(profile.roles)||profile.roles.length>32||profile.roles.some(x=>!x||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(profile.roles.map(x=>x.label)).size!==profile.roles.length)throw Error("V6_NATIVE_READING_PROFILE");
  const roles=new Map(profile.roles.map(x=>[x.label,x.kind])),headings=[],listCounters=new Map();
  const evidence=v6NativeEvidencePlan(doc,true);
  if(evidence.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_NATIVE_READING_UNSANITIZED");
  const imageSet=new Set(evidence.images.map(x=>x.locator));
  if(imageSet.size!==evidence.images.length||Object.keys(images).some(x=>!imageSet.has(x)))throw Error("V6_NATIVE_READING_IMAGE_BINDING");
  const runs=[],seen=new Set(),notes=[],imageDetails=[],used=new Set(),tabs=[],counts={paragraphs:0,tables:0,cells:0,listItems:0,headings:0,breaks:0,images:0,verifiedImageLinks:0,unresolvedImages:0,footnoteRefs:0},limit=15000;let units=0,blocks=0;
  const step=()=>{if(++blocks>limit)throw Error("V6_NATIVE_READING_BLOCK_LIMIT");};
  function recordNote(kind,p){step();const n=notes.length+1;notes.push({kind,locator:loc(p)});return n;}
  function reviewLink(n){return '<a href="#review-'+n+'">核對 #'+n+'</a>';}
  function note(kind,p){const n=recordNote(kind,p);return '<span class="notice">〔'+esc(kind)+'；'+reviewLink(n)+'〕</span>';}
  function run(v,p,style={},suggestion={}){
   step();if(typeof v!=="string"||v.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||seen.has(loc(p)))throw Error("V6_NATIVE_READING_TEXT");
   units+=v.length;if(units>2*1024*1024)throw Error("V6_NATIVE_READING_TEXT_LIMIT");seen.add(loc(p));runs.push({locator:loc(p),text:v});
   const cls=["native-run"];if(style.bold===true)cls.push("bold");if(style.italic===true)cls.push("italic");if(style.underline===true)cls.push("underline");if(style.strikethrough===true)cls.push("strike");if(style.baselineOffset==="SUPERSCRIPT")cls.push("sup");if(style.baselineOffset==="SUBSCRIPT")cls.push("sub");if(Array.isArray(suggestion.suggestedInsertionIds)&&suggestion.suggestedInsertionIds.length)cls.push("suggestedinsertion");if(Array.isArray(suggestion.suggestedDeletionIds)&&suggestion.suggestedDeletionIds.length)cls.push("suggesteddeletion");
   return '<span class="'+cls.join(" ")+'" data-run="'+runs.length+'">'+esc(v)+'</span>';
  }
  function image(t,path,kind){
   counts.images++;const key=loc(path.concat("imageProperties","contentUri")),img=images[key];used.add(key);
   if(!t||!obj(t.imageProperties)){counts.unresolvedImages++;return note("未支援嵌入物件",path);}
   const alt=[t.title,t.description].filter(x=>typeof x==="string"&&x).join("／");imageDetails.push({locator:key,status:img?.status||"NO_VERIFIED_IMAGE_RECEIPT"});
   if(img&&img.status==="PRIVATE_BYTES_RECHECKED"&&id(img.objectId)&&hex(img.sha256)&&v6SharedEvidenceMime("DOCS_IMAGE",img.mime)&&img.signatureVerified===true){
    counts.verifiedImageLinks++;return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜<a href="'+link(img.objectId)+'">已核驗私人圖片</a>〕</span>';
   }
   counts.unresolvedImages++;const issue=recordNote("圖片待核："+(img?.status||"NO_VERIFIED_IMAGE_RECEIPT"),path.concat("imageProperties","contentUri"));return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜圖片待核；'+reviewLink(issue)+'〕</span>';
  }
  function embedded(d,dp,idv,type,p){
   const map=type==="inline"?"inlineObjects":"positionedObjects",property=type==="inline"?"inlineObjectProperties":"positionedObjectProperties";
   if(typeof idv!=="string"||!obj(d[map])||!own(d[map],idv))return note("缺少"+map+"定義",p);
   const ep=dp.concat(map,idv,property,"embeddedObject"),t=d[map][idv]?.[property]?.embeddedObject;
   return image(t,ep,type==="inline"?"行內圖片":"定位圖片");
  }
  function content(arr,p,d,dp,depth){
   if(!Array.isArray(arr)||depth>40)throw Error("V6_NATIVE_READING_CONTENT");
   let out="";
   for(let i=0;i<arr.length;i++){
    step();const x=arr[i],q=p.concat(String(i));if(!obj(x))throw Error("V6_NATIVE_READING_ELEMENT");
    const keys=Object.keys(x).filter(k=>!["startIndex","endIndex"].includes(k));
    if(keys.length!==1){out+=note("未解析結構元素",q);continue;}
    if(x.paragraph){
     counts.paragraphs++;const t=x.paragraph,pp=q.concat("paragraph"),st=t.paragraphStyle||{},named=st.namedStyleType||"NORMAL_TEXT",h=/^HEADING_([1-6])$/.exec(named),classes=["paragraph"];
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     const plain=t.elements.every(e=>e&&e.textRun&&typeof e.textRun.content==="string")?t.elements.map(e=>e.textRun.content).join("").trim():"",prefix=t.elements.reduce((a,e)=>a.closed?a:e?.textRun&&typeof e.textRun.content==="string"?{text:a.text+e.textRun.content,closed:false}:{text:a.text,closed:true},{text:"",closed:false}).text.trim(),speakerPrefix=plain||(/^[^：:\r\n]{1,80}[：:]/.test(prefix)?prefix:""),explicit=plain&&!/[\r\n]/.test(plain)&&v6ReadingHeading(plain,profile.kind),literalHeader=plain.length<=300&&plain.length>0&&!/[\r\n]/.test(plain)&&/^(?:#{1,6}\s+|【[^】]{1,80}】$)/.test(plain),heading=h||named==="TITLE"||named==="SUBTITLE"||explicit||literalHeader,tag=h?"h"+h[1]:named==="TITLE"?"h1":heading?"h3":"div",speaker=profile.kind==="conversation"&&speakerPrefix?v6ReadingSpeaker(speakerPrefix,roles):null;
     let headingId="";
     if(heading){headingId="heading-"+(headings.length+1);headings.push({id:headingId,label:plain.slice(0,300)||"原生標題",tab:tabs[tabs.length-1].anchor});}
     if(speaker&&!heading)classes.push("speaker","speaker-"+speaker.kind);
     if(heading){counts.headings++;classes.push("heading");}
     if(st.alignment==="CENTER")classes.push("center");else if(st.alignment==="END")classes.push("end");
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     let inner="";
     for(let j=0;j<t.elements.length;j++){
      const e=t.elements[j],ep=pp.concat("elements",String(j));if(!obj(e))throw Error("V6_NATIVE_READING_PARAGRAPH_ELEMENT");
      const k=Object.keys(e).filter(k=>!["startIndex","endIndex","suggestedInsertionIds","suggestedDeletionIds"].includes(k));
      if(k.length!==1){inner+=note("未解析段落元素",ep);continue;}
      if(e.textRun)inner+=run(e.textRun.content,ep.concat("textRun","content"),e.textRun.textStyle||{},{suggestedInsertionIds:[...(e.textRun.suggestedInsertionIds||[]),...(e.suggestedInsertionIds||[])],suggestedDeletionIds:[...(e.textRun.suggestedDeletionIds||[]),...(e.suggestedDeletionIds||[])]});
      else if(e.inlineObjectElement)inner+=embedded(d,dp,e.inlineObjectElement.inlineObjectId,"inline",ep);
      else if(e.horizontalRule){counts.breaks++;inner+='<span class="rule" role="separator"></span>';}
      else if(e.pageBreak||e.columnBreak){counts.breaks++;inner+='<span class="break">'+(e.pageBreak?"〔換頁〕":"〔換欄〕")+'</span>';}
      else if(e.footnoteReference){counts.footnoteRefs++;inner+='<sup>〔註腳 '+esc(e.footnoteReference.footnoteNumber||e.footnoteReference.footnoteId||"未識別")+'〕</sup>';}
      else if(e.richLink||e.person){
       const props=e.richLink?e.richLink.richLinkProperties:e.person.personProperties,label=e.richLink?props?.title:props?.name;
       inner+='<span class="image-ref">〔'+(e.richLink?"連結卡片":"人物標籤")+(typeof label==="string"&&label?"："+esc(label):"")+'〕</span>'+note("原生卡片互動待核",ep.concat(k[0]));
      }else if(e.autoText)inner+=note("原生自動文字："+String(e.autoText.type||"UNKNOWN"),ep.concat("autoText"));
      else inner+=note("未支援："+k[0],ep.concat(k[0]));
     }
     const bullet=t.bullet||st.bullet;
     if(bullet){
      counts.listItems++;classes.push("list-item");
      const level=Number.isSafeInteger(bullet.nestingLevel)&&bullet.nestingLevel>=0&&bullet.nestingLevel<=8?bullet.nestingLevel:0;
      const counterKey=loc([dp,bullet.listId]),state=listCounters.get(counterKey)||[];listCounters.set(counterKey,state);
      const label=v6NativeReadingListLabel(d.lists?.[bullet.listId]?.listProperties?.nestingLevels,level,state);
      inner='<span class="list-label">'+esc(label===null?"〔清單項〕":label)+'</span>'+inner;
      classes.push("indent-"+level);
      if(label===null)inner+=note("清單原生編號／樣式待核",pp.concat(t.bullet?["bullet"]:["paragraphStyle","bullet"]));
      if(t.bullet&&st.bullet&&(t.bullet.listId!==st.bullet.listId||(t.bullet.nestingLevel||0)!==(st.bullet.nestingLevel||0)))inner+=note("清單標記互相矛盾",pp.concat("bullet"));
     }
     out+="<"+tag+' class="'+classes.join(" ")+'"'+(headingId?' id="'+headingId+'"':"")+">"+inner+"</"+tag+">";
     if(t.positionedObjectIds!==undefined){if(!Array.isArray(t.positionedObjectIds))throw Error("V6_NATIVE_READING_POSITIONED");for(const k of t.positionedObjectIds)out+=embedded(d,dp,k,"positioned",pp.concat("positionedObjectIds"));}
    }else if(x.table){
     counts.tables++;const rows=x.table.tableRows;if(!Array.isArray(rows))throw Error("V6_NATIVE_READING_TABLE");
     out+='<div class="table-wrap"><table><tbody>';
     for(let j=0;j<rows.length;j++){
      const cells=rows[j]?.tableCells;if(!Array.isArray(cells))throw Error("V6_NATIVE_READING_CELLS");out+="<tr>";
      for(let k=0;k<cells.length;k++){counts.cells++;const c=cells[k],cs=c.tableCellStyle||{},span=(v,n)=>Number.isSafeInteger(v)&&v>1&&v<=1000?' '+n+'="'+v+'"':"",cp=q.concat("table","tableRows",String(j),"tableCells",String(k),"content");out+="<td"+span(cs.rowSpan,"rowspan")+span(cs.columnSpan,"colspan")+">"+content(c.content,cp,d,dp,depth+1)+"</td>";}
      out+="</tr>";
     }out+="</tbody></table></div>";
    }else if(x.tableOfContents)out+='<section class="toc"><h3>〔原生目錄〕</h3>'+content(x.tableOfContents.content,q.concat("tableOfContents","content"),d,dp,depth+1)+"</section>";
    else if(x.sectionBreak){counts.breaks++;out+='<div class="break">〔區段分隔〕</div>';}
    else out+=note("未支援："+keys[0],q.concat(keys[0]));
   }return out;
  }
  function tab(t,p,depth){
   if(depth>32||tabs.length>=128||!obj(t)||!obj(t.documentTab)||!obj(t.tabProperties)||!v6NativeDocsTabId(t.tabProperties.tabId)||tabs.some(x=>x.tabId===t.tabProperties.tabId))throw Error("V6_NATIVE_READING_TAB");
   const title=typeof t.tabProperties.title==="string"?t.tabProperties.title:"未命名分頁",anchor="tab-"+(tabs.length+1),d=t.documentTab,dp=p.concat("documentTab");
   tabs.push({tabId:t.tabProperties.tabId,title,anchor,depth});let out='<section class="tab" id="'+anchor+'"><h2>'+esc(title)+'</h2>';
   if(!d.body||!Array.isArray(d.body.content))throw Error("V6_NATIVE_READING_TAB_BODY");
   for(const kind of ["headers","body","footers","footnotes"]){
    if(kind==="body"){out+=content(d.body.content,dp.concat("body","content"),d,dp,0);continue;}
    if(d[kind]===undefined)continue;if(!obj(d[kind]))throw Error("V6_NATIVE_READING_SEGMENTS");
    for(const k of Object.keys(d[kind]).sort()){out+='<section class="segment"><h3>'+({headers:"頁首",footers:"頁尾",footnotes:"註腳"})[kind]+" "+esc(k)+'</h3>'+content(d[kind][k].content,dp.concat(kind,k,"content"),d,dp,0)+"</section>";}
   }
   for(const k of Object.keys(d.inlineObjects||{}).sort()){const ep=dp.concat("inlineObjects",k,"inlineObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"inline",ep)+'</div>';}
   for(const k of Object.keys(d.positionedObjects||{}).sort()){const ep=dp.concat("positionedObjects",k,"positionedObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"positioned",ep)+'</div>';}
   out+="</section>";if(t.childTabs!==undefined){if(!Array.isArray(t.childTabs))throw Error("V6_NATIVE_READING_CHILD_TABS");for(let i=0;i<t.childTabs.length;i++)out+=tab(t.childTabs[i],p.concat("childTabs",String(i)),depth+1);}return out;
  }
  let body="";for(let i=0;i<doc.tabs.length;i++)body+=tab(doc.tabs[i],["tabs",String(i)],0);
  // Independent walk: every API textRun.content, even in a future/unknown
  // structural field, must be projected exactly or explicitly retained here.
  // Do not drop text in unsupported elements. Canonical object order is stable.
  const all=new Map();let scanned=0;
  function scan(x,p,depth){if(++scanned>500000||depth>100)throw Error("V6_NATIVE_READING_SCAN");if(!x||typeof x!=="object")return;if(Array.isArray(x)){x.forEach((z,i)=>scan(z,p.concat(String(i)),depth+1));return;}for(const k of Object.keys(x).sort()){const z=x[k],q=p.concat(k);if(k==="textRun"&&obj(z)&&typeof z.content==="string")all.set(loc(q.concat("content")),z.content);scan(z,q,depth+1);}}
  scan(doc,[],0);
  let fallback=0;for(const [k,v] of all)if(!seen.has(k)){fallback++;body+='<section class="segment">'+note("未支援結構中的原文",JSON.parse(k))+run(v,JSON.parse(k))+'</section>';}
  if(all.size!==runs.length||runs.some(x=>all.get(x.locator)!==x.text))throw Error("V6_NATIVE_READING_RUN_COVERAGE");
  // Any image in the sanitized manifest not mapped to a known object must
  // still be explicitly listed; never fetch a source URI.
  for(const k of imageSet)if(!used.has(k))body+='<section class="segment">'+note("未定位圖片",JSON.parse(k))+'</section>';
  const allNotes=[...notes],noteKeys=new Set(notes.map(x=>JSON.stringify([x.kind,x.locator])));for(const x of evidence.unresolved){const k=JSON.stringify([x.kind,x.locator]);if(!noteKeys.has(k)){noteKeys.add(k);allNotes.push(x);}}
  const nav=tabs.map(t=>'<a href="#'+t.anchor+'">'+esc("　".repeat(Math.min(8,t.depth))+t.title)+'</a>'+headings.filter(h=>h.tab===t.anchor).map(h=>'<a class="heading-link" href="#'+h.id+'">'+esc(h.label)+'</a>').join("")).join(""),style=':root{color-scheme:light dark}body{font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei",sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;overflow-wrap:anywhere}header,nav,.segment{border-bottom:1px solid #8886;padding:.6rem 0}header p{margin:.45em 0}details{font-size:.86em;line-height:1.65;padding:.3em 0}summary{cursor:pointer;font-weight:650}details code{overflow-wrap:anywhere}h1{font-size:1.65em}@media(max-width:480px){body{margin:1rem auto;padding:0 .9rem}h1{font-size:1.4em}}nav a{display:block}h1,h2,h3,h4,h5,h6{line-height:1.4}.tab{margin:1.5rem 0}.paragraph{white-space:pre-wrap;min-height:1.2em;margin:.35em 0}.native-run{white-space:pre-wrap}.heading-link{margin-inline-start:1em;font-size:.92em}.speaker{border-inline-start:3px solid #8792a7;padding-inline-start:.6em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.bold{font-weight:700}.italic{font-style:italic}.underline{text-decoration:underline}.strike{text-decoration:line-through}.suggestedinsertion{border-bottom:2px dotted #349967}.suggesteddeletion{text-decoration:line-through;background:#b84b4b24}.sup{vertical-align:super;font-size:.8em}.sub{vertical-align:sub;font-size:.8em}.center{text-align:center}.end{text-align:end}.table-wrap{overflow:auto;margin:1em 0}table{border-collapse:collapse;width:100%}td{border:1px solid #8889;padding:.5em;vertical-align:top;min-width:4em}.notice,.image-ref,.break{display:inline-block;font-size:.85em;color:inherit;border:1px dashed #8888;padding:.15em .35em}.rule{display:block;border-top:1px solid #888;margin:.65em 0}.list-label{margin-right:.45em}.segment{margin:1em 0}'+Array.from({length:9},(_,i)=>'.indent-'+i+'{padding-inline-start:'+(i*1.3+1)+'em}').join("");
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版（保存版本 '+esc(r.sourceVersion)+'）｜<a href="'+link(r.objectId)+'">原生結構證據</a></p><p>保留可見原文；圖片及特殊元素另核。</p><details id="technical-info"><summary>來源版本與技術核對</summary><p>SHA256 <code>'+r.sha256+'</code></p><p>非原生逐頁複製；原生編號、特殊元素與實際排版待核。建議模式：'+esc(doc.suggestionsViewMode||"UNREPORTED")+'，可見建議插入／刪除另作標記，不自動接受。</p></details></header><nav>'+nav+'</nav><main>'+body+'</main><section><details id="review-details"><summary>未完整呈現的結構／原生元素：'+allNotes.length+' 項</summary><p>保留於原生結構證據，以下為核對位置。</p><ol>'+allNotes.map((x,i)=>'<li id="review-'+(i+1)+'">'+esc(x.kind)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>'+(imageDetails.length?'<details><summary>圖片證據定位：'+imageDetails.length+' 項</summary><ol>'+imageDetails.map(x=>'<li>'+esc(x.status)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>':"")+'</section></body></html>';
  if(html.length>8*1024*1024)throw Error("V6_NATIVE_READING_HTML_LIMIT");
  const audit=verify(html,runs);return {revision:REV,html,outline:headings.map((x,i)=>({number:i+1,id:x.id})),tabs:tabs.map(({tabId,anchor,depth})=>({tabId,anchor,depth})),counts,sourceTextRuns:runs.length,sourceUnits:units,unsupportedTextRuns:fallback,unresolvedElements:allNotes.length,manifestImages:imageSet.size,staticAudit:audit,authority:"DERIVED_ONLY",renderVerified:false,nativeLayoutVerified:false,attachmentsVerified:false};
 }
 function verify(html,runs){
  const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]),matches=[...html.matchAll(/<span class="native-run(?: [a-z]+)*" data-run="([0-9]+)">([^<]*)<\/span>/g)];
  if(matches.length!==runs.length||matches.some((m,i)=>Number(m[1])!==i+1||decode(m[2])!==runs[i].text))throw Error("V6_NATIVE_READING_TEXT_READBACK");
  return {exactApiTextRuns:true,textRuns:runs.length,sourceUnits:runs.reduce((n,x)=>n+x.text.length,0),renderVerified:false};
 }
 return {REV,render,verify};
}

/* Read the exact sealed preservation receipt and bytes; the adapter does not
 * trust caller-supplied HTML, JSON, URLs, object IDs or hashes. */
function v6NativeReadingEvidenceView(S,io,b,job,kind){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),shared=kind==="SHARED",owner=kind==="OWNER";
 if(!shared&&!owner||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!job||!v6SharedFileId(job.sourceId)||!/^[0-9]{1,40}$/.test(job.sourceVersion)||!io.current()||!io.checkBinding(b))throw Error("V6_NATIVE_READING_EVIDENCE_BINDING");
 const scope=shared?"v6_shared_preservation":"v6_native_evidence",ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return null;if(!ptr||!seal||seal.digest!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_SEAL");
 const store=S.build(io,scope),h=store.loadHeader();if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal),m=shared?v6SharedPreservationApprovalIdentity(job):null,observed=[];
 function read(type,item="",max=b.maxBytes){
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  const rep="DOCS_"+type,k=shared?v6SharedEvidenceKey(S,io.digestText,b,{...job,representation:rep,item}):v6NativeEvidenceKey(io.digestText,b,job.sourceId,job.sourceVersion,type,item),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
  const r=load.state.rows[k];if(!r)return {status:"MISSING_RECEIPT"};
  if(r.key!==k||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.item!==item||!v6SharedFileId(r.objectId)||[job.sourceId,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary)throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?(!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==job.sourceScope||r.representation!==rep):(r.kind!==type||r.name!=="V6_EVIDENCE_"+k||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||!v6SharedEvidenceMime(rep,r.mime)))throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?r.status!=="PRIVATE_VERIFIED":r.phase!=="VERIFIED")return {status:"WRITE_INTENT_ONLY"};
  if(r.bytes>Math.min(b.maxBytes,max))return {status:"EVIDENCE_OBJECT_SIZE_LIMIT"};
  const version=shared?r.destinationVersion:r.copyVersion;
  if(!/^[0-9]{1,40}$/.test(version))throw Error("V6_NATIVE_READING_EVIDENCE_VERSION");
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===version&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
  if(!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"LOCATION_OR_PERMISSION_REVIEW"};
  const x=io.readPrivate(r.objectId,b);
  if(!x||!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"BYTES_OR_VERSION_REVIEW"};
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  observed.push(()=>exact(io.meta(r.objectId,true))&&io.ownerOnly(r.objectId)===true);
  return {status:"PRIVATE_BYTES_RECHECKED",receipt:r,version,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {status:"PRIVATE_ACCESS_REVIEW"};throw e;}
 }
 const x=read("STRUCTURE");if(x.status!=="PRIVATE_BYTES_RECHECKED")return {status:x.status};
 const doc=JSON.parse(v6StrictUtf8(x.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=shared?v6NativeCopyCandidateStructure(m,doc,io.digestText):inspectV6NativeDocument(doc,io.digestText),s=x.receipt.summary;
 if(doc.documentId!==job.sourceId||proof.sha256!==s.structureSha256||!same(plan.images.map(z=>z.locator),s.imageLocators)||!same(plan.unresolved,s.unresolved)||plan.images.some(z=>z.uri!=="TEMPORARY_URI_OMITTED")||shared&&proof.tabs!==s.apiTabs)throw Error("V6_NATIVE_READING_MANIFEST");
 const images=Object.create(null),refs=[];let checked=0,total=0;
 for(const z of plan.images){
  if(job.captureImages!==true){images[z.locator]={status:"IMAGE_CAPTURE_NOT_APPROVED"};continue;}
  if(checked>=8||total>=4*1024*1024){images[z.locator]={status:"IMAGE_READBACK_BUDGET_PENDING"};continue;}
  checked++;const q=read("IMAGE",z.locator,4*1024*1024-total);if(q.status!=="PRIVATE_BYTES_RECHECKED"){images[z.locator]={status:q.status};continue;}
  total+=q.bytes.length;const r=q.receipt;
  if(r.summary.structureSha256!==s.structureSha256||r.summary.locator!==z.locator||v6ImageSignature(q.bytes,r.mime)!==true){images[z.locator]={status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};continue;}
  images[z.locator]={status:q.status,objectId:r.objectId,sha256:r.sha256,mime:r.mime,signatureVerified:true};refs.push({key:r.key,objectId:r.objectId,version:q.version,sha256:r.sha256});
 }
 if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 const receipt=x.receipt,sourceName=shared?m.name:typeof doc.title==="string"?doc.title:job.sourceId;
 return {status:"NATIVE_READING_EVIDENCE_RECHECKED",doc,images,source:{sourceId:job.sourceId,sourceVersion:job.sourceVersion,sourceName,objectId:receipt.objectId,sha256:receipt.sha256,key:receipt.key,version:x.version},refs,stable,fresh:()=>stable()&&observed.every(fn=>fn())&&stable(),kind,sourceCurrentVerified:false};
}

/* Explicit historical review, not a publication grant or a live source claim.
 * The caller must supply the existing fixed private control, never raw JSON. */
function v6SharedNativeReadingPreview(S,io,b,table,job){
 if(!v6SharedPreservationJobs(S,table).some(j=>S.canonical(j)===S.canonical(job))||job.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_NATIVE_READING_APPROVAL");
 const v=v6NativeReadingEvidenceView(S,io,b,job,"SHARED");
 if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return {status:v?.status||"EVIDENCE_NOT_INITIALIZED",overall:"PARTIAL",authority:"DERIVED_ONLY",persisted:false,renderVerified:false};
 const r=createV6NativeReading().render(v.doc,v.source,v.images);
 if(!v.fresh())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 return {status:"NATIVE_READING_PRIVATE_CANDIDATE",overall:"PARTIAL",authority:"DERIVED_ONLY",source:v.source,evidenceRefs:v.refs,rendered:r,persisted:false,publicAuthorized:false,currentSourceVerified:false,renderVerified:false};
}

function testV6NativeReading(){
 const R=createV6NativeReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},p=t=>({paragraph:{elements:[{textRun:{content:t}}]}}),source={sourceId:"src",sourceVersion:"7",objectId:"proof",sha256:"a".repeat(64),sourceName:"<測試>"},image={inlineObjectProperties:{embeddedObject:{title:"圖<script>",imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}},doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{paragraphStyle:{namedStyleType:"HEADING_2"},elements:[{textRun:{content:"章節\n",textStyle:{bold:true}}}]}},p("原文 & <script> 😀\r\n"),{paragraph:{paragraphStyle:{bullet:{listId:"l",nestingLevel:1}},elements:[{textRun:{content:"清單\n",textStyle:{italic:true}}}]}},{table:{tableRows:[{tableCells:[{tableCellStyle:{columnSpan:2},content:[p("表格內文\n")]}]}]}},{paragraph:{elements:[{inlineObjectElement:{inlineObjectId:"i"}},{footnoteReference:{footnoteId:"f",footnoteNumber:"1"}},{pageBreak:{}},{equation:{}},{textRun:{content:"末句\n"}}]}},{tableOfContents:{content:[p("目錄文字\n")]}},{future:{content:[p("未知結構也有原文\n")]}}]},headers:{h:{content:[p("頁首\n")]}},footers:{f:{content:[p("頁尾\n")]}},footnotes:{f:{content:[p("註腳全文\n")]}},lists:{l:{listProperties:{nestingLevels:[{}, {glyphSymbol:"•"}]}}},inlineObjects:{i:image}},childTabs:[{tabProperties:{tabId:"t.abc123",title:"子頁"},documentTab:{body:{content:[p("子頁內容\n")]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,img={[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:"b".repeat(64),mime:"image/png",signatureVerified:true}},x=R.render(doc,source,img);
 ok("all nested tabs plus navigation",x.tabs.length===2&&x.html.includes('href="#tab-2"')&&x.html.includes("子頁內容"));
 ok("headings bold and escaped exact text runs",x.counts.headings===1&&x.html.includes('<h2 class="paragraph heading" id="heading-1">')&&x.html.includes("native-run bold")&&x.html.includes("&lt;script&gt;")&&!x.html.includes("<script>"));
 ok("actual table semantic markup and merged cell",x.counts.tables===1&&x.counts.cells===1&&x.html.includes('<td colspan="2">')&&x.html.includes("表格內文"));
 ok("list nesting with real bullet, no guessed numbering",x.counts.listItems===1&&x.html.includes("indent-1")&&x.html.includes("•"));
 ok("headers footers footnotes and original toc preserved",["頁首","頁尾","註腳全文","目錄文字"].every(t=>x.html.includes(t))&&x.counts.footnoteRefs===1);
 ok("unsupported future text run kept once",x.unsupportedTextRuns===1&&x.html.split("未知結構也有原文").length===2&&x.unresolvedElements>=2);
 ok("all original API text runs verified",x.sourceTextRuns===11&&x.staticAudit.exactApiTextRuns&&x.staticAudit.sourceUnits===x.sourceUnits&&!x.renderVerified);
 ok("private verified image reference only",x.counts.verifiedImageLinks===1&&x.html.includes("https://drive.google.com/open?id=img")&&!x.html.includes("TEMPORARY_URI_OMITTED")&&!x.html.includes("<img"));
 const missing=R.render(doc,source);ok("missing image explicit, no link or claimed attachment proof",missing.counts.unresolvedImages===1&&missing.html.includes("NO_VERIFIED_IMAGE_RECEIPT")&&!missing.attachmentsVerified);
 ok("missing image counted in review and short body reference",missing.unresolvedElements===x.unresolvedElements+1&&missing.html.includes('id="review-details"')&&missing.html.includes('圖片待核；<a href="#review-')&&!missing.html.slice(missing.html.indexOf("<main>"),missing.html.indexOf("</main>")).includes("NO_VERIFIED_IMAGE_RECEIPT"));
 ok("technical SHA in collapsed details",x.html.includes('<details id="technical-info">')&&x.html.indexOf(source.sha256)>x.html.indexOf('<details id="technical-info">'));
 ok("unrelated image locator rejected",fail(()=>R.render(doc,source,{"unrelated":img[locator]})));
 ok("unsanitized capability URL rejected",fail(()=>R.render(JSON.parse(JSON.stringify(doc).replace("TEMPORARY_URI_OMITTED","https://lh3.googleusercontent.com/private")),source)));
 ok("source ID mismatch rejected",fail(()=>R.render(doc,{...source,sourceId:"other"})));
 ok("text corruption detected by static run verifier",fail(()=>R.verify('<span class="native-run" data-run="1">改寫</span>',[{text:"原文"}])));
 ok("duplicate or reordered text run markers rejected",fail(()=>R.verify('<span class="native-run" data-run="2">甲</span>',[{text:"甲"}])));
 ok("legacy body only rejected instead of claiming all tabs",fail(()=>R.render({documentId:"src",body:{content:[p("原文")]}},source)));
 ok("known unsupported special elements visible",x.html.includes("未支援：equation")&&x.html.includes("〔換頁〕"));
 ok("unsafe target identifier cannot become link",R.render(doc,source,{[locator]:{...img[locator],objectId:'img" onclick="x'}}).counts.verifiedImageLinks===0);
 ok("duplicate tab IDs denied",fail(()=>R.render({...doc,tabs:[doc.tabs[0],doc.tabs[0]]},source)));
 const plain={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"對話"},documentTab:{body:{content:[p("第三十六輪｜續寫\n"),p("使用者：原文\n"),p("莉雅／回覆：回答\n"),p("## 明示標題\n")]}}}]};
 const y=R.render(plain,source,{}, {kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"莉雅／回覆",kind:"assistant"}]});
 ok("normal native paragraphs with explicit turn/Markdown heading get navigable outline",y.outline.length===2&&y.html.includes('href="#heading-1"')&&y.html.includes('href="#heading-2"')&&y.counts.headings===2);
 ok("configured inline native speaker roles without altering text runs",y.html.includes("speaker speaker-user")&&y.html.includes("speaker speaker-assistant")&&y.staticAudit.exactApiTextRuns);
 ok("unconfigured native speaker is not guessed",!R.render(plain,source).html.includes('class="paragraph speaker'));
 ok("duplicate heading anchors are independent",R.render({...plain,tabs:[{...plain.tabs[0],documentTab:{body:{content:[p("## A\n"),p("## A\n")]}}}]},source).outline.map(x=>x.id).join(",")==="heading-1,heading-2");
 return out;
}

function testV6NativeReadingEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},hash=b=>digest(JSON.stringify(Array.from(b))),encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"測試",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:false},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job]},m=v6SharedPreservationApprovalIdentity(job);
 const doc={documentId:"source",revisionId:"r1",title:"測試",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"完整原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/capability"}}}}}}}]};
 const plan=v6NativeEvidencePlan(doc,true),locator=plan.images[0].locator;
 function fixture(kind){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,current:true,owner:true,reads:0};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const shared=kind==="SHARED",journal=shared?buildV6TransferJournal(S,storage,b,"v6_shared_preservation"):buildV6NativeEvidenceJournal(S,storage,b),proof=shared?v6NativeCopyCandidateStructure(m,doc,digest):inspectV6NativeDocument(doc,digest);
  f.add=(type,item,bytes,mime,summary,verified=true)=>{
   const rep="DOCS_"+type,key=shared?v6SharedEvidenceKey(S,digest,b,{...job,representation:rep,item}):v6NativeEvidenceKey(digest,b,job.sourceId,job.sourceVersion,type,item),objectId="obj"+(++seq),ext=v6SharedEvidenceExt(mime),base={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,item,objectId,mime,bytes:bytes.length,sha256:hash(bytes),summary},row=shared?{...base,sourceIdentity:m,sourceScope:job.sourceScope,representation:rep,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",path:"PRIVATE_SHARED/source/7/EVIDENCE/"+rep+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,status:"WRITE_INTENT"}:{...base,kind:type,name:"V6_EVIDENCE_"+key,phase:"WRITE_INTENT"};
   journal.lock(()=>{journal.put(key,row);if(verified)journal.put(key,shared?{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}:{...row,phase:"VERIFIED",copyVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.structure=()=>f.add("STRUCTURE","",encode(S.canonical(plan.sanitized)),"application/json",{structureSha256:proof.sha256,docsRevision:"r1",apiTabs:proof.tabs,imageLocators:[locator],unresolved:plan.unresolved});
  f.image=(summary={},verified=true)=>f.add("IMAGE",locator,[137,80,78,71,13,10,26,10],"image/png",{structureSha256:proof.sha256,locator,...summary},verified);
  f.view=(j=job)=>v6NativeReadingEvidenceView(S,f.io,b,j,kind);
  f.preview=(j=job,t=table)=>v6SharedNativeReadingPreview(S,f.io,b,t,j);
  return f;
 }
 ok("real Google Docs tab identifier accepted by both original and shared evidence paths",v6NativeDocsTabId("t.0")&&v6NativeCopyCandidateStructure(m,doc,digest).tabs===1&&inspectV6NativeDocument(doc,digest).tabs===1);
 ok("tab identifier remains a separate constrained domain",!v6NativeDocsTabId("bad/identifier")&&!v6SharedFileId("t.0"));
 let f=fixture("SHARED");ok("missing journal no native reading",f.preview().status==="EVIDENCE_NOT_INITIALIZED");
 f.structureId=f.structure();let r=f.preview();ok("real sealed structure bytes feed reader; absent image visibly pending",r.status==="NATIVE_READING_PRIVATE_CANDIDATE"&&r.rendered.counts.unresolvedImages===1&&r.rendered.staticAudit.exactApiTextRuns&&r.source.version==="1"&&!r.persisted&&!r.currentSourceVerified);
 f.imageId=f.image();r=f.preview();ok("same version verified attachment produces private evidence link",r.rendered.counts.verifiedImageLinks===1&&r.evidenceRefs[0].objectId===f.imageId&&r.rendered.html.includes("完整原文"));
 ok("link comes only from verified child object; no source URL",!r.rendered.html.includes("googleusercontent.com")&&r.rendered.html.includes("id="+f.imageId));
 ok("unapproved bundle version rejected before reading",fail(()=>f.preview({...job,sourceVersion:"8"})));
 const old=f.view();f.current=false;ok("approval revocation invalidates captured pin",!old.stable()&&fail(()=>f.preview()));f.current=true;
 f.dest.get(f.imageId).meta.version="2";r=f.preview();ok("human modification to image removes usable link",r.rendered.counts.verifiedImageLinks===0&&r.rendered.html.includes("LOCATION_OR_PERMISSION_REVIEW"));
 f.dest.get(f.imageId).meta.version="1";f.dest.get(f.imageId).bytes[0]=0;r=f.preview();ok("child byte mismatch explicit",r.rendered.html.includes("BYTES_OR_VERSION_REVIEW")&&r.evidenceRefs.length===0);
 f.dest.get(f.structureId).meta.shared=true;const n=f.reads;r=f.preview();ok("shared structure copy not read",r.status==="LOCATION_OR_PERMISSION_REVIEW"&&f.reads===n);
 f=fixture("SHARED");f.structure();f.image({structureSha256:"0".repeat(64)});ok("same source ID/version insufficient if structure hash differs",f.preview().rendered.html.includes("IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"));
 f=fixture("SHARED");f.structure();f.image({},false);ok("pending intent cannot produce image link",f.preview().rendered.html.includes("WRITE_INTENT_ONLY"));
 f=fixture("SHARED");f.structure();f.image();const deny={...job,captureImages:false};ok("no image authorization means no child object read",f.preview(deny,{...table,jobs:[deny]}).rendered.html.includes("IMAGE_CAPTURE_NOT_APPROVED")&&f.reads===1);
 f=fixture("OWNER");f.structure();f.image();const v=f.view();ok("owner evidence journal uses independent keys and copyVersion",v.status==="NATIVE_READING_EVIDENCE_RECHECKED"&&v.source.version==="1"&&v.refs.length===1&&createV6NativeReading().render(v.doc,v.source,v.images).counts.verifiedImageLinks===1);
 ok("sanitized contentUrl and contentUri hash normalize consistently for owner",(()=>{const x=clone(doc);x.tabs[0].documentTab.body.content[0].paragraph.elements.push({future:{contentUrl:"https://example.test/x"}});return inspectV6NativeDocument(x,digest).sha256===inspectV6NativeDocument(v6NativeEvidencePlan(x,true).sanitized,digest).sha256;})());
 return out;
}

function v6NativeReadingGrantValid(p){
 const id=v6SharedFileId,keys=["sourceId","sourceVersion","sourceKind","projectId","lineId","editionId","path","chapter","category","roles","privateApproved","publicPlacementRequested"];
 if(!p||Object.keys(p).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(p,k))||![p.sourceId,p.projectId,p.lineId,p.editionId].every(id)||!/^[0-9]{1,40}$/.test(p.sourceVersion||"")||!["OWNER","SHARED"].includes(p.sourceKind)||typeof p.path!=="string"||!p.path.startsWith("小說/")||p.path.length>1600||p.path.split("/").length<3||p.path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||/[\\\u0000-\u001f\u007f]/.test(x))||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.category)||p.category==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||p.category!=="chapter"&&p.chapter!==null||!Array.isArray(p.roles)||p.roles.length>32||p.roles.some(x=>!x||Object.keys(x).length!==2||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(p.roles.map(x=>x.label)).size!==p.roles.length||p.privateApproved!==true||p.publicPlacementRequested!==false)return false;
 return true;
}
function v6NativeReadingGrants(S,table,optional=false){
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!/^[a-f0-9]{64}$/.test(table.digest||""))throw Error("V6_NATIVE_READING_CONTROL");
 const grants=optional&&table.nativeReadingSources===undefined?[]:table.nativeReadingSources;
 if(!Array.isArray(grants)||grants.length>10000)throw Error("V6_NATIVE_READING_CONTROL");
 const seen=new Set();for(const p of grants){if(!v6NativeReadingGrantValid(p))throw Error("V6_NATIVE_READING_GRANT");const k=S.canonical([p.sourceId,p.sourceVersion,p.sourceKind]);if(seen.has(k))throw Error("V6_NATIVE_READING_DUPLICATE");seen.add(k);}
 return grants;
}
function v6NativeReadingGrant(S,table,request){
 if(!request||Object.keys(request).sort().join(",")!=="sourceId,sourceKind,sourceVersion"||!v6SharedFileId(request.sourceId)||!/^[0-9]{1,40}$/.test(request.sourceVersion||"")||!["OWNER","SHARED"].includes(request.sourceKind))throw Error("V6_NATIVE_READING_CONTROL");
 return v6NativeReadingGrants(S,table).find(p=>p.sourceId===request.sourceId&&p.sourceVersion===request.sourceVersion&&p.sourceKind===request.sourceKind)||null;
}
function v6NativeReadingBinding(S,cfg,inv,writer,controlIds){
 const b=cfg?.bindings?.reading,eq=(x,y)=>S.canonical(x)===S.canonical(y),t=cfg?.bindings?.transfer,p=cfg?.bindings?.placement;
 if(!b||!t||!p||!inv||cfg.nativeReadingApproved!==true||inv.nativeReadingApproved!==true||cfg.isolated!==true||cfg.writerId!==writer||inv.writerId!==writer||b.writerId!==writer||b.rootId!==t.rootId||inv.rootId!==b.rootId||!eq(inv.v6TransferBinding,t)||!eq(inv.v6PlacementBinding,p)||!eq(inv.v6ReadingBinding,b)||!eq(inv.v6NativeEvidenceBinding||null,cfg.bindings.nativeEvidence||null)||!eq(inv.v6NativeBinding||null,cfg.bindings.native||null)||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.allowInitialize!==false||![b.folderId,b.journalFolderId,b.rootId].every(v6SharedFileId)||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)throw Error("V6_NATIVE_READING_BINDING");
 const forbidden=[b.rootId,t.folderId,t.journalFolderId,p.mirrorId,p.journalFolderId,inv.folderId,...(p.anchor||[]).map(x=>x.id),...controlIds,...[inv.v6NativeBinding,inv.v6NativeEvidenceBinding].filter(Boolean).flatMap(x=>[x.folderId,x.journalFolderId])];
 if(b.folderId===b.journalFolderId||forbidden.includes(b.folderId)||forbidden.includes(b.journalFolderId))throw Error("V6_NATIVE_READING_BINDING_COLLISION");
 return b;
}
/* Explicit one-edition isolated GAS operation. Requires existing registered,
 * sealed v6_reading folder/journal plus exact approved nativeReadingSources
 * entry in the already-fixed runtime job table. Never self-initializes. */
function novelV6NativeReadingEdition(request){
 if(novelV5ActiveBudget_)throw Error("V6_NATIVE_READING_BUSY");
 const props=PropertiesService.getScriptProperties(),retry="NOVEL_V6_RUNTIME_RETRY_NATIVE_READING",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:110000,fetch:260,drive:190,blob:100});
 novelV5ActiveBudget_=budget;
 try{return novelV6NativeReadingEdition_(request,budget,null);}
 finally{novelV5ActiveBudget_=null;}
}
function novelV6NativeReadingEdition_(request,budget,selection){
 const props=PropertiesService.getScriptProperties(),cfgRaw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),setupRaw=props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS"),cfg=JSON.parse(cfgRaw||"null"),inv=JSON.parse(invRaw||"null"),writer=ScriptApp.getScriptId(),S=NovelV5Store;
 if(!budget||novelV5ActiveBudget_!==budget)throw Error("V6_NATIVE_READING_BUDGET");
 if(!v6ReadingSetupReady(cfg,inv,JSON.parse(setupRaw||"null")))throw Error("V6_NATIVE_READING_SETUP_REQUIRED");
 if(selection&&(!v6NativeReadingScheduleEnabled(cfg,inv)||!selection.current()))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
 const controls=["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(controls.map(k=>[k,props.getProperty(k)])),controlIds=Object.values(raw).filter(Boolean).map(s=>JSON.parse(s)).filter(Boolean).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean)),b=v6NativeReadingBinding(S,cfg,inv,writer,controlIds);
 const storage=novelV5PrivateIO_(b.journalFolderId,writer),same=(x,y)=>S.canonical(x)===S.canonical(y);
  return storage.lock(()=>{
   if(selection&&!selection.current())return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",table=novelV6FixedControl_(name,budget,()=>true);
   if(selection&&(!table||table.digest!==selection.digest||table.revision!==selection.revision))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const grant=v6NativeReadingGrant(S,table,request);
   if(!grant)throw Error("V6_NATIVE_READING_GRANT_REQUIRED");
   const bindingsCurrent=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")===setupRaw&&controls.every(k=>props.getProperty(k)===raw[k])&&(!selection||selection.current());
   if(!bindingsCurrent())throw Error("V6_NATIVE_READING_CONTROL_CHANGED");
   // Check the existing sealed artifact binding, not an arbitrary new folder.
   const artifact=nsV6InventoryArtifactView_(inv,false);if(artifact.verified?.reading?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_JOURNAL_REQUIRED");
   const shared=grant.sourceKind==="SHARED",sourceBinding=shared?cfg.bindings.transfer:cfg.bindings.nativeEvidence;
   let job=null,sharedTable=null,visible=null;
   if(shared){
    visible=v6VisibleConfigContext_(cfg);
    if(cfg.sharedPreservationApproved!==true||inv.sharedPreservationApproved!==true||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal)throw Error("V6_NATIVE_READING_SHARED_APPROVAL");
    sharedTable=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);
    const list=v6SharedPreservationJobs(S,sharedTable).filter(j=>j.sourceId===grant.sourceId&&j.sourceVersion===grant.sourceVersion&&j.representation==="DOCS_EVIDENCE_BUNDLE");
    if(list.length!==1)throw Error("V6_NATIVE_READING_SHARED_BUNDLE");job=list[0];
   }else{
    if(!sourceBinding||sourceBinding.scope!=="PRIVATE_ISOLATED"||sourceBinding.approved!==true||sourceBinding.writerId!==writer||sourceBinding.rootId!==b.rootId||artifact.verified?.evidence?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_OWNER_BINDING");
    const rules=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.filter(x=>x.sourceId===grant.sourceId&&x.privateApproved===true);
    if(rules.length!==1)throw Error("V6_NATIVE_READING_OWNER_APPROVAL");
    job={sourceId:grant.sourceId,sourceVersion:grant.sourceVersion,captureImages:rules[0].captureImages};
   }
   const current=()=>{
    if(!bindingsCurrent()||visible&&(!visible.current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal))return false;
    const t=novelV6FixedControl_(name,budget,()=>true);if(!t||t.digest!==table.digest||!same(v6NativeReadingGrant(S,t,request),grant))return false;
    if(shared){const x=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);if(!x||x.digest!==sharedTable.digest||!v6SharedPreservationJobs(S,x).some(j=>same(j,job)))return false;}
    return true;
   };
   const noWrites={lock:()=>{throw Error("V6_NATIVE_READING_NESTED");},get:()=>null,put:()=>{throw Error("V6_NATIVE_READING_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},noWrites,budget),sourceStorage=novelV5PrivateIO_(sourceBinding.journalFolderId,writer),ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   const journal=buildV6ReadingJournal(S,storage,b,()=>true),codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes(),decode:a=>v6StrictUtf8(a)};
   const env={evidenceBinding:sourceBinding,targetIO:io,targetOwnerOnly:ownerOnly,journal,authorize:p=>same(p,grant)&&current(),evidence:p=>v6NativeReadingEvidenceView(S,{...sourceStorage,...io,current,ownerOnly},sourceBinding,job,p.sourceKind),reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
   return createV6ReadingStore(createV6Reading()).nativeEdition(env,b,grant,codec);
  });
}

function testV6NativeReadingPersistence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},enc=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const grant={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[{label:"使用者",kind:"user"}],privateApproved:true,publicPlacementRequested:false},request={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[grant]},b={rootId:"root",writerId:"writer",folderId:"reading",journalFolderId:"rj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},e={...b,folderId:"evidence",journalFolderId:"ej"};
 ok("exact approved native reading grant, no public rights",v6NativeReadingGrant(S,table,request).publicPlacementRequested===false);
 ok("unapproved version not automatically promoted",v6NativeReadingGrant(S,table,{...request,sourceVersion:"8"})===null);
 ok("arbitrary source grant and public or traversal refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,publicPlacementRequested:true}]},request))&&fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,path:"小說/../外部/a.txt"}]},request)));
 ok("duplicate grant refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[grant,grant]},request)));
 const realB={...b,allowInitialize:false},t={writerId:"writer",rootId:"root",folderId:"transfer",journalFolderId:"tj"},p={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[]},cfg={writerId:"writer",isolated:true,nativeReadingApproved:true,bindings:{transfer:t,placement:p,reading:realB,nativeEvidence:e}},inv={writerId:"writer",rootId:"root",folderId:"inv",nativeReadingApproved:true,v6TransferBinding:t,v6PlacementBinding:p,v6ReadingBinding:realB,v6NativeEvidenceBinding:e};
 ok("registered isolated binding only",v6NativeReadingBinding(S,cfg,inv,"writer",[])===realB);
 ok("no self-initialization or target collision",fail(()=>v6NativeReadingBinding(S,{...cfg,bindings:{...cfg.bindings,reading:b}},{...inv,v6ReadingBinding:b},"writer",[]))&&fail(()=>v6NativeReadingBinding(S,cfg,inv,"writer",["reading"])));
 const R=createV6ReadingStore(createV6Reading()),doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"使用者：原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}}}}}]},locator=v6NativeEvidencePlan(doc,true).images[0].locator;
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,allowed:true,fresh:true,owner:true,writes:0,image:false,version:"7",loss:false};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:hash,allocateId:()=>"reading"+(++seq),readPrivate:k=>dest.has(k)?clone(dest.get(k)):null,createPrivate:(j,bytes)=>{f.writes++;dest.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes});if(f.loss){f.loss=false;throw Error("lost response");}}};
  const source=()=>({sourceId:"src",sourceVersion:f.version,sourceName:"測試",objectId:"proof"+f.version,sha256:digest("source"+f.version),key:digest("key"+f.version),version:"1"});
  const evidence=()=>({status:"NATIVE_READING_EVIDENCE_RECHECKED",kind:"SHARED",doc,source:source(),refs:f.image?[{key:digest("img"),objectId:"img",version:"1",sha256:digest("image")}]:[],images:f.image?{[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:digest("image"),mime:"image/png",signatureVerified:true}}:{},fresh:()=>f.fresh});
  f.journal=()=>buildV6ReadingJournal(S,storage,b,()=>true);
  f.run=(p=grant)=>R.nativeEdition({evidenceBinding:e,targetIO,targetOwnerOnly:()=>f.owner,journal:f.journal(),authorize:()=>f.allowed,evidence,reserve:()=>{}},b,p,{encode:enc});return f;
 }
 let f=fixture(),r=f.run(),first=r.receipt;ok("immutable reading file stored and read back with exact evidence identity",r.status==="READING_EDITION_BYTES_VERIFIED"&&first.sourceStageId==="proof7"&&first.sourceEvidenceKind==="SHARED"&&!first.sourceCurrentVerified&&first.staticAudit.exactApiTextRuns&&f.writes===1);
 ok("repeated same generation returns same actual object",f.run().receipt.objectId===first.objectId&&f.writes===1);
 f.image=true;r=f.run();ok("new verified image generates new immutable edition, previous preserved",r.receipt.objectId!==first.objectId&&r.receipt.evidenceRefs.length===1&&f.dest.has(first.objectId)&&f.writes===2);
 let index=v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition");ok("same version distinct derivations explicitly marked",index.entries.length===2&&index.entries.every(x=>x.alternateDerivations));
 f.version="8";r=f.run({...grant,sourceVersion:"8"});ok("new version distinct key, old editions stay historical",r.receipt.sourceVersion==="8"&&f.writes===3&&v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition").entries.filter(x=>x.latestKnown).every(x=>x.sourceVersion==="8"));
 ok("new generation cannot be reused by older version grant",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===3);
 f=fixture();f.loss=true;ok("lost write recovered by durable reserved ID without duplicate",fail(()=>f.run())&&f.run().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f.owner=false;ok("target owner permission checked on readback",f.run().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();f.fresh=false;ok("changed evidence before write blocked",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===0);
 f=fixture();f.allowed=false;ok("revoked grant blocks before evidence or write",f.run().status==="NATIVE_READING_GRANT_REVIEW"&&f.writes===0);
 // End-to-end offline composition: real reading journal/store + scheduled grants.
 f=fixture();let cursor=null,scheduledTable=table,last=null;
 const step=()=>v6NativeReadingScheduleStep(S,{current:()=>true,select:fn=>fn(),table:()=>scheduledTable,read:()=>cursor,write:v=>cursor=clone(v),edition:x=>{const p=v6NativeReadingGrant(S,scheduledTable,x.request);if(!p)throw Error("revoked");last=f.run(p);return last;}});
 let result=step(),original=last.receipt.objectId;
 ok("scheduled engine persists actual mock journal and bytes",result.nativeReadingProgress.bytesVerified&&f.writes===1);
 ok("scheduled repeat reuses same immutable edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId===original&&f.writes===1);
 f.image=true;ok("scheduled attachment completion preserves old edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId!==original&&f.dest.has(original)&&f.writes===2);
 f.version="8";ok("unapproved source version never gets synthesized",!step().nativeReadingProgress.bytesVerified&&f.writes===2);
 scheduledTable={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[{...grant,sourceVersion:"8"}]};
 ok("new explicitly approved version scheduled and old data retained",step().nativeReadingProgress.bytesVerified&&last.receipt.sourceVersion==="8"&&f.dest.has(original)&&f.writes===3);
 scheduledTable={...scheduledTable,revision:3,digest:"c".repeat(64),nativeReadingSources:[]};ok("revoked scheduled grant no more writes",step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.writes===3);
 return out;
}

/* 39-B: exact-version, private-only, fair bounded native reading work.
 * A successful historical edition is not a statement about the live source. */
function v6NativeReadingScheduleEnabled(cfg,inv){
 return !!(cfg&&cfg.enabled===true&&cfg.isolated===true&&cfg.bootstrapApproved!==true&&cfg.readingSetupApproved!==true&&cfg.nativeReadingApproved===true&&cfg.nativeReadingScheduleApproved===true&&cfg.lanes?.includes("NATIVE_READING")&&inv?.nativeReadingApproved===true&&inv?.nativeReadingScheduleApproved===true);
}
function v6NativeReadingSchedulePick(S,table,cursor){
 const jobs=v6NativeReadingGrants(S,table,true);
 if(cursor!==null&&cursor!==undefined){
  if(cursor.schema!==1||!Number.isSafeInteger(cursor.revision)||cursor.revision<1||!/^[a-f0-9]{64}$/.test(cursor.digest||"")||!Number.isSafeInteger(cursor.next)||cursor.next<0||!Number.isSafeInteger(cursor.round)||cursor.round<0||!Number.isSafeInteger(cursor.total)||cursor.total<0||cursor.total>10000||cursor.total===0&&cursor.next!==0||cursor.total>0&&cursor.next>=cursor.total)throw Error("V6_NATIVE_READING_CURSOR");
  if(cursor.revision>table.revision||cursor.revision===table.revision&&cursor.digest!==table.digest)throw Error("V6_NATIVE_READING_CONTROL_ROLLBACK_OR_CHANGE");
  if(cursor.digest===table.digest&&(cursor.revision!==table.revision||cursor.total!==jobs.length))throw Error("V6_NATIVE_READING_CURSOR_MISMATCH");
 }
 const same=cursor?.digest===table.digest,next=same?cursor.next:0,round=same?cursor.round:0;
 if(!jobs.length)return {request:null,cursor:{schema:1,revision:table.revision,digest:table.digest,next:0,round:0,total:0}};
 if(round>=Number.MAX_SAFE_INTEGER-1)throw Error("V6_NATIVE_READING_ROUND");
 const p=jobs[next],after=(next+1)%jobs.length;
 return {request:{sourceId:p.sourceId,sourceVersion:p.sourceVersion,sourceKind:p.sourceKind},cursor:{schema:1,revision:table.revision,digest:table.digest,next:after,round:round+(after===0?1:0),total:jobs.length}};
}
function v6NativeReadingScheduleStep(S,env){
 const out=(status,attempted=false,bytesVerified=false,retryAt=0)=>({status,overall:"PARTIAL",nativeReadingProgress:{attempted,bytesVerified,historyOnly:true,currentSourceVerified:false},...(retryAt>0?{retryAt}:{})});
 if(!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 const selected=env.select(()=>{
  if(!env.current())return null;
  const table=env.table(),pick=v6NativeReadingSchedulePick(S,table,env.read());
  if(!env.current())return null;
  env.write(pick.cursor);
  return {request:pick.request,digest:table.digest,revision:table.revision};
 });
 if(!selected||!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 if(!selected.request)return out("NO_REVIEWED_NATIVE_READING_SOURCES");
 // Advance before the worker so a failed source cannot starve the next one.
 // The immutable edition receipt, not the cursor, is the write/retry authority.
 try{
  const result=env.edition(selected);
  const status=typeof result?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(result.status)?result.status:"NATIVE_READING_RESULT_REVIEW";
  const verified=status==="READING_EDITION_BYTES_VERIFIED"&&result?.receipt?.phase==="VERIFIED"&&result.receipt.authority==="DERIVED_ONLY"&&result.receipt.representation==="NATIVE_STRUCTURE_READING"&&result.receipt.sourceId===selected.request.sourceId&&result.receipt.sourceVersion===selected.request.sourceVersion&&result.receipt.sourceEvidenceKind===selected.request.sourceKind;
  if(status==="READING_EDITION_BYTES_VERIFIED"&&!verified)return out("NATIVE_READING_RESULT_REVIEW",true);
  return out(status,true,verified,Number(result?.retryAt)||0);
 }catch(e){return out(e?.v5Deferred?"PROVIDER_DEFERRED":"NATIVE_READING_JOB_REVIEW",true,false,Number(e?.retryAt)||0);}
}
function novelV6NativeReadingLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_NATIVE_READING_CURSOR";
 const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_RULE_INVENTORY_STORAGE_BINDING","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(names.map(k=>[k,props.getProperty(k)])),inv=JSON.parse(raw.NOVEL_RULE_INVENTORY_CONFIG||"null"),setup=JSON.parse(raw.NOVEL_V6_READING_SETUP_PROGRESS||"null");
 const current=()=>novelV5ActiveBudget_===budget&&S.canonical(JSON.parse(raw.NOVEL_V6_RUNTIME_CONFIG||"null"))===S.canonical(cfg)&&names.every(k=>props.getProperty(k)===raw[k]);
 if(!v6NativeReadingScheduleEnabled(cfg,inv)||!cfg.bindings?.reading||!setup||!v6ReadingSetupReady(cfg,inv,setup)||!current())return {status:"NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED",overall:"PARTIAL"};
 let held=false;
 return v6NativeReadingScheduleStep(S,{current,select:fn=>atomic(()=>{held=true;try{return fn();}finally{held=false;}}),table:()=>novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>held),read:()=>JSON.parse(props.getProperty(key)||"null"),write:v=>{if(!held||!current())throw Error("V6_NATIVE_READING_CURSOR_RACE");const s=JSON.stringify(v);props.setProperty(key,s);if(props.getProperty(key)!==s)throw Error("V6_NATIVE_READING_CURSOR_READBACK");},edition:selected=>novelV6NativeReadingEdition_(selected.request,budget,{digest:selected.digest,revision:selected.revision,current})});
}
function testV6NativeReadingSchedule(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),p={sourceId:"a",sourceVersion:"7",sourceKind:"OWNER",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},q={...p,sourceVersion:"8"},z={...p,sourceId:"b",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[p,q,z]},cfg={enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingScheduleApproved:true,lanes:["NATIVE_READING"]},inv={nativeReadingApproved:true,nativeReadingScheduleApproved:true};
 ok("explicit dual schedule opt in",v6NativeReadingScheduleEnabled(cfg,inv)&&!v6NativeReadingScheduleEnabled({...cfg,nativeReadingScheduleApproved:false},inv)&&!v6NativeReadingScheduleEnabled(cfg,{...inv,nativeReadingScheduleApproved:false}));
 ok("disabled setup cannot schedule",!v6NativeReadingScheduleEnabled({...cfg,enabled:false},inv)&&!v6NativeReadingScheduleEnabled({...cfg,readingSetupApproved:true},inv));
 let a=v6NativeReadingSchedulePick(S,table,null),b=v6NativeReadingSchedulePick(S,table,a.cursor),c=v6NativeReadingSchedulePick(S,table,b.cursor),d=v6NativeReadingSchedulePick(S,table,c.cursor);
 ok("one exact grant per turn in fair repeatable order",a.request.sourceVersion==="7"&&b.request.sourceVersion==="8"&&c.request.sourceKind==="SHARED"&&d.request.sourceVersion==="7"&&c.cursor.round===1);
 ok("no version synthesis",Object.keys(a.request).sort().join(",")==="sourceId,sourceKind,sourceVersion"&&v6NativeReadingGrant(S,table,{...a.request,sourceVersion:"9"})===null);
 ok("duplicate and public grants fail before selecting",fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[p,p]},null))&&fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[{...p,publicPlacementRequested:true}]},null)));
 ok("same revision different digest rejected",fails(()=>v6NativeReadingSchedulePick(S,{...table,digest:"b".repeat(64)},a.cursor)));
 const newer={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[z,q]};
 const n=v6NativeReadingSchedulePick(S,newer,a.cursor);
 ok("new control revision restarts at newly reviewed grants",n.request.sourceId==="b"&&n.cursor.total===2&&n.cursor.round===0);
 ok("control rollback rejected",fails(()=>v6NativeReadingSchedulePick(S,table,n.cursor)));
 ok("invalid cursor rejected",fails(()=>v6NativeReadingSchedulePick(S,table,{...a.cursor,next:3})));
 const empty=v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[]},null);
 ok("empty list has explicit zero cursor and no job",empty.request===null&&empty.cursor.total===0);
 function fixture(){
  const f={state:null,table,live:true,held:false,calls:[],writes:0};
  f.env={current:()=>f.live,select:fn=>{f.held=true;try{return fn();}finally{f.held=false;}},table:()=>{if(!f.held)throw Error("not held");return f.table;},read:()=>clone(f.state),write:v=>{if(!f.held)throw Error("not held");f.writes++;f.state=clone(v);},edition:s=>{if(f.held)throw Error("nested lock");f.calls.push(s.request);return {status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:s.request.sourceId,sourceVersion:s.request.sourceVersion,sourceEvidenceKind:s.request.sourceKind,objectId:"SECRET",html:"SECRET"}};}};
  f.step=()=>v6NativeReadingScheduleStep(S,f.env);return f;
 }
 let f=fixture(),x=f.step();ok("one private edition outside selection lock and sanitized result",f.calls.length===1&&f.writes===1&&x.nativeReadingProgress.bytesVerified===true&&!JSON.stringify(x).includes("SECRET")&&!x.nativeReadingProgress.currentSourceVerified);
 f=fixture();f.env.edition=()=>{throw Error("SECRET")};x=f.step();ok("failed job advances cursor for fairness without leaking error",x.status==="NATIVE_READING_JOB_REVIEW"&&f.state.next===1&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.edition=()=>{const e=Error("quota");e.v5Deferred=true;e.retryAt=5000;throw e;};x=f.step();ok("provider cooldown retained",x.status==="PROVIDER_DEFERRED"&&x.retryAt===5000);
 f=fixture();f.env.edition=()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED"}});ok("unsubstantiated success rejected",f.step().status==="NATIVE_READING_RESULT_REVIEW");
 f=fixture();f.env.edition=()=>({status:"MISSING_RECEIPT",privatePath:"SECRET"});x=f.step();ok("missing evidence not counted as success",!x.nativeReadingProgress.bytesVerified&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.write=()=>{f.live=false;};ok("control change after selection prevents edition",f.step().status==="NATIVE_READING_SELECTION_CHANGED"&&f.calls.length===0);
 f=fixture();f.table={...table,nativeReadingSources:[]};ok("empty approval list never invokes edition",f.step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.calls.length===0);
 f=fixture();f.env.edition=()=>({status:"READING_HISTORICAL_ONLY",receipt:{phase:"VERIFIED"}});ok("historical-only not counted as verified current job",!f.step().nativeReadingProgress.bytesVerified);
 return out;
}

/* Provider-observed paragraph.bullet regression; no real document data. */
function testV6NativeReadingRealShape(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},R=createV6NativeReading(),p=(elements,extra={})=>({paragraph:{elements,...extra}}),run=content=>({textRun:{content}}),b={listId:"list"},levels=[{glyphType:"DECIMAL",startNumber:1,glyphFormat:"%0."}],doc={documentId:"synthetic",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[p([run("甲\n")],{bullet:b}),p([run("乙\n")],{bullet:b}),p([run("使用者：原文"),{footnoteReference:{footnoteId:"note",footnoteNumber:"1"}},run("\n")]),p([{...run("建議文字\n"),suggestedInsertionIds:["s"]}]),p([run("回覆"),{footnoteReference:{footnoteId:"note"}},run("：不能拼接角色\n")])]},lists:{list:{listProperties:{nestingLevels:levels}}},footnotes:{note:{content:[p([run("註腳原文\n")])]}}}}]},r={sourceId:"synthetic",sourceName:"測試",sourceVersion:"1",objectId:"proof",sha256:"a".repeat(64)},profile={kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"回覆",kind:"assistant"}]};
 const v=R.render(doc,r,{},profile);
 ok("provider paragraph bullet recognized",v.counts.listItems===2&&v.html.includes('class="list-label">1.</span>')&&v.html.includes('class="list-label">2.</span>'));
 ok("speaker prefix before inline footnote recognized",v.html.includes('speaker speaker-user')&&v.counts.footnoteRefs===2);
 ok("speaker across special element is not guessed",!v.html.includes('speaker speaker-assistant'));
 ok("element-level suggestion text retained in original location",v.html.includes('native-run suggestedinsertion')&&v.unsupportedTextRuns===0&&v.staticAudit.exactApiTextRuns);
 ok("footnote content not dropped",v.html.includes("註腳原文"));
 const other=JSON.parse(JSON.stringify(doc));other.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle={bullet:{listId:"other"}};
 ok("conflicting list representations explicitly noted",R.render(other,r,{},profile).html.includes("清單標記互相矛盾"));
 return out;
}
