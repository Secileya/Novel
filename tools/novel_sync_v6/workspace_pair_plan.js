/* Unified workspace metadata pairing. This is a private planning catalog,
 * not an execution authorization, deletion plan, or byte equality claim.
 * Normal direct paths use the verified write root; legacy/outside sources
 * remain in the global inventory, not auto02 archives or public writes.
 */
// Reconstruct the immutable preview plan from its private journal. No
// Script Property stores a file list. An incomplete or revoked index cannot
// silently disappear and turn a known original into a Git-to-Drive create.
// Legacy route discovery is evidence gathering, never a publication grant.
// Exact old path hints are distinct from reviewed source associations.
function v6WorkspaceLegacyAssociationPath(p,folder=false){
 const reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","衍生閱讀","核驗清冊","同步維護原件"].map(x=>x.normalize("NFC").toLowerCase()));
 return typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=(folder?2:3)&&p.split("/").every(x=>x&&x.length<=255&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\x00-\x1f\x7f]/.test(x)&&!reserved.has(x.normalize("NFC").toLowerCase())&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x));
}
function v6WorkspaceLegacyAssociationHints(state,controls={mappings:{},roots:[]}){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x),record=x=>!!x&&typeof x==="object"&&!Array.isArray(x),map=(s,k)=>{if(!record(s[k])||Object.keys(s[k]).length>100000)throw Error("LEGACY_ASSOCIATION_MAP");return Object.entries(s[k]);},rows=new Map();
 if(!record(state)||state.schema!==1||state.repo!=="Secileya/Novel"||!record(controls.mappings)||!Array.isArray(controls.roots))throw Error("LEGACY_ASSOCIATION_STATE");
 const row=k=>{if(!id(k))throw Error("LEGACY_ASSOCIATION_ID");if(!rows.has(k))rows.set(k,{sourceId:k,hints:[],reviewed:[],flags:[]});return rows.get(k);};
 const flag=(x,f)=>{if(!x.flags.includes(f))x.flags.push(f);};
 function hint(k,p,kind){const x=row(k);if(!v6WorkspaceLegacyAssociationPath(p)){if(typeof p==="string"&&p)flag(x,"OUTSIDE_OR_RESERVED_PATH");return;}if(!x.hints.some(y=>y.path===p&&y.kind===kind))x.hints.push({path:p,kind});}
 function route(k,m,kind){
  if(!record(m))throw Error("LEGACY_ASSOCIATION_ROUTE");
  const x=row(k);hint(k,m.path,kind);
  if(m.archiveOnly||m.inboxId||m.allowMain===false){flag(x,"LEGACY_ARCHIVE_OR_INTAKE");return;}
  if(m.reviewed!==true||typeof m.purpose!=="string"||!m.purpose.trim()||!v6WorkspaceLegacyAssociationPath(m.path)||m.managedParent!==undefined&&!id(m.managedParent)){flag(x,"UNREVIEWED_OR_UNSAFE_ROUTE");return;}
  x.reviewed.push({path:m.path,kind,parentId:m.managedParent||null,exportMime:m.export||null});
 }
 for(const [p,m] of map(state,"files")){if(!record(m)||!id(m.id))throw Error("LEGACY_ASSOCIATION_FILE");hint(m.id,p,"FILE_MAPPING");}
 for(const [k,w] of map(state,"watch")){
  if(!record(w))throw Error("LEGACY_ASSOCIATION_WATCH");const x=row(k);hint(k,w.path,"WATCH");
  if(w.retired)flag(x,"RETIRED_SOURCE");if(w.aliasOnly)flag(x,"ALIAS_ONLY");if(w.missing)flag(x,"PREVIOUSLY_MISSING");
  if(w.dirty||w.heldSha||w.unbaselined||w.lastStagedSha&&w.lastReview?.main!==true)flag(x,"LEGACY_UNRESOLVED_VERSION");
  if(w.nativeExport)flag(x,"NATIVE_EXPORT_WATCH");
 }
 for(const [k,m] of map(state,"routes"))route(k,m,"STATE_REVIEWED_ROUTE");
 for(const [k,m] of map(state,"candidates")){
  if(!record(m)||m.id!==undefined&&m.id!==k)throw Error("LEGACY_ASSOCIATION_CANDIDATE");
  const x=row(k);hint(k,m.path,"CANDIDATE_PATH_HINT");if(m.mime==="application/vnd.google-apps.document")flag(x,"NATIVE_CANDIDATE");
  // logicalPath is discovery-relative, not a Git path. archivePath and
  // formatMatch describe past preservation/equality, never source routing.
  if(m.archivePath||m.archiveProof||m.archiveAttempt||m.formatMatch)flag(x,"HISTORICAL_PRESERVATION_HINT");
  if(m.awaitingReadback||m.archiveAttempt)flag(x,"LEGACY_UNRESOLVED_VERSION");
 }
 for(const [k,v] of map(state,"reversePending")){if(v!==true)throw Error("LEGACY_ASSOCIATION_PENDING");flag(row(k),"LEGACY_PENDING");}
 for(const [k,m] of map(controls,"mappings"))route(k,m,"PROPERTY_REVIEWED_MAPPING");
 return [...rows.values()].map(x=>({...x,hints:x.hints.sort((a,b)=>a.path.localeCompare(b.path)||a.kind.localeCompare(b.kind)),reviewed:x.reviewed.sort((a,b)=>a.path.localeCompare(b.path)||a.kind.localeCompare(b.kind)),flags:x.flags.sort()})).sort((a,b)=>a.sourceId.localeCompare(b.sourceId));
}

// These two property strings must come from an actual observed legacy
// project. A backup source literal or discovery.routeByFolder is not proof.
function v6WorkspaceLegacyAssociationControls(S,io,principal,properties){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),keys=["NOVEL_REVERSE_MAPPINGS","NOVEL_REVERSE_ROOTS"],fields=["v3ReverseMappingsSha256","v3ReverseRootsSha256"],now=io.now();
 if(!principal||!properties||C(Object.keys(properties).sort())!==C(keys.slice().sort())||principal.kind!=="WORKSPACE_LOCAL_PRINCIPAL_OBSERVATION_V1"||principal.coverage!=="CURRENT_PROJECT_AND_PRINCIPAL_ONLY"||!H(principal.seal)||!Number.isSafeInteger(principal.observedAt)||principal.observedAt>now||now-principal.observedAt>120000||io.current()!==true)return null;
 const b={...principal};for(const k of ["seal","coverage","pendingPreservation","releaseAuthorized"])delete b[k];
 if(io.digest(C(b))!==principal.seal)return null;
 for(let i=0;i<keys.length;i++){
  const v=properties[keys[i]],h=principal.legacyControls?.[fields[i]];
  if(!Object.prototype.hasOwnProperty.call(principal.legacyControls||{},fields[i])||v!==null&&(typeof v!=="string"||v.length>500000)||h!==(v===null?null:io.digest(C([keys[i],v]))))return null;
 }
 const mappings=JSON.parse(properties[keys[0]]||"{}"),roots=JSON.parse(properties[keys[1]]||"[]"),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
 if(!mappings||Array.isArray(mappings)||typeof mappings!=="object"||Object.keys(mappings).length>100000||!Array.isArray(roots)||roots.length>10000||new Set(roots.map(x=>x?.folderId)).size!==roots.length||roots.some(x=>!x||!id(x.folderId)||x.reviewed!==true||typeof x.purpose!=="string"||!x.purpose.trim()||typeof x.prefix!=="string"||!v6WorkspaceLegacyAssociationPath(x.prefix.replace(/\/$/,""),true)))return null;
 return io.current()===true?{mappings,roots,principalSeal:principal.seal,propertiesSha256:io.digest(C(properties))}:null;
}

// Join a complete private user inventory and a completed coverage snapshot.
// This is metadata-only: no file/export download, no basename guessing, no
// public writes. Held rows retain every plausible path for later reservation
// review, not just the eventual unique preview entries.
function v6WorkspaceBuildLegacyAssociationProposal(S,io,state,controls,snapshot,census,coverage,policy){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x),norm=x=>x.normalize("NFC").toLowerCase(),F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",out=reason=>({status:"LEGACY_ASSOCIATION_HOLD",reason,publicationAuthorized:false,sourceWrites:0,releaseAuthorized:false});
 const L=snapshot?.ledger,rows=L?.rows,root=snapshot?.binding?.rootId,workspace=policy?.workspaceId,writeRoot=policy?.writeRootId,ex=new Set(policy?.excludedIds||[]);
 if(!rows||L.scope!=="user"||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||snapshot.observed?.inventoryRevision!==L.revision||snapshot.observed?.epoch!==L.epoch||![root,workspace,writeRoot].every(id)||new Set([root,workspace,writeRoot]).size!==3||!controls||!H(controls.principalSeal)||!H(controls.propertiesSha256)||!H(coverage?.pin)||!H(coverage?.censusSha256)||!Array.isArray(census?.objects)||coverage.censusSha256!==io.digest(C(census))||!coverage.rows||io.current()!==true)return out("ASSOCIATION_INPUT_PINS_REQUIRED");
 const live=m=>m?.epoch===L.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(m.status),owner=m=>m?.originMeta?.ownedByMe===true&&m.originMeta.shared===false&&m.originMeta.trashed===false&&!m.driveId,one=m=>Array.isArray(m?.parents)&&m.parents.length===1&&id(m.parents[0]),artifact=m=>ex.has(m.id)||Object.keys(m.originMeta?.tags||{}).some(k=>/^novelV[56]/.test(k)),safeName=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".")&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x);
 const kids=new Map();
 for(const [k,m] of Object.entries(rows)){
  if(!id(k)||m?.id!==k||!Array.isArray(m.parents)||m.parents.some(p=>!id(p)))return out("ASSOCIATION_INVENTORY_ROW_REVIEW");
  for(const p of m.parents){if(!kids.has(p))kids.set(p,[]);kids.get(p).push(m);}
 }
 const matches=(p,name)=>(kids.get(p)||[]).filter(m=>live(m)&&typeof m.name==="string"&&norm(m.name)===norm(name));
 const folder=(m,parent,name)=>live(m)&&owner(m)&&one(m)&&m.parents[0]===parent&&m.name===name&&m.mime===F&&!artifact(m);
 function exactFolder(parent,name,k){const a=matches(parent,name);return a.length===1&&a[0].id===k&&folder(a[0],parent,name);}
 if(!exactFolder(root,"Novel_小說工作區",workspace)||!exactFolder(workspace,"小說",writeRoot))return out("ASSOCIATION_WORKSPACE_ROOT_UNPROVEN");
 const destFolders=new Map([["小說",writeRoot]]),stack=[["小說",writeRoot,0]],seen=new Set([writeRoot]),physical=new Map();
 while(stack.length){
  const [p,k,depth]=stack.pop(),groups=new Map();
  if(depth>64)return out("ASSOCIATION_DESTINATION_DEPTH");
  for(const m of kids.get(k)||[]){if(!live(m)||!safeName(m.name))continue;const key=norm(m.name),g=groups.get(key)||[];g.push(m);groups.set(key,g);}
  for(const g of groups.values())for(const m of g){
   const q=p+"/"+m.name,kn=norm(q),a=physical.get(kn)||[];a.push(m.id);physical.set(kn,a);
   if(m.mime===F&&g.length===1&&folder(m,k,m.name)&&v6WorkspaceLegacyAssociationPath(q,true)&&!seen.has(m.id)){seen.add(m.id);destFolders.set(q,m.id);stack.push([q,m.id,depth+1]);}
  }
 }
 const directFolders=new Set(destFolders.values()),rootRoutes=new Map(controls.roots.map(r=>[r.folderId,r])),allowedParents=new Set(policy.sourceParentIds||[]),objects=new Map(census.objects.map((x,i)=>[x.id,{item:x,index:i}]));
 if(objects.size!==census.objects.length)return out("ASSOCIATION_CENSUS_DUPLICATE");
 const hints=new Map(v6WorkspaceLegacyAssociationHints(state,controls).map(x=>[x.sourceId,x]));
 const nativeIds=new Set(Object.values(rows).filter(m=>m.mime===D&&live(m)).map(m=>m.id));
 // Also retain tracked but inaccessible native candidates/reviewed exports.
 for(const h of hints.values())if(h.flags.includes("NATIVE_CANDIDATE")||h.flags.includes("NATIVE_EXPORT_WATCH")||h.reviewed.some(r=>["text/plain","text/markdown"].includes(r.exportMime)))nativeIds.add(h.sourceId);
 const ancestorCache=new Map();
 function ancestry(parent){
  if(ancestorCache.has(parent))return ancestorCache.get(parent);
  let at=parent,chain=[],visited=new Set();
  while(at!==root){
   const m=rows[at];
   if(!m||visited.has(at)||chain.length>=64||!live(m)||!owner(m)||!one(m)||m.mime!==F||artifact(m)||!safeName(m.name)){ancestorCache.set(parent,null);return null;}
   visited.add(at);chain.push(m);at=m.parents[0];
  }
  ancestorCache.set(parent,chain);return chain;
 }
 function rooted(m,chain){
  if(!chain)return [];
  const out=[];
  for(let i=0;i<chain.length;i++){
   const r=rootRoutes.get(chain[i].id);if(!r||r.nativeText!==true||r.purpose==="New original in an existing managed Git-relative folder")continue;
   const p=r.prefix.replace(/\/$/,"")+"/"+[...chain.slice(0,i).reverse().map(x=>x.name),m.name.endsWith(".txt")?m.name:m.name+".txt"].join("/");
   if(v6WorkspaceLegacyAssociationPath(p))out.push({path:p,kind:"PROPERTY_REVIEWED_ROOT",parentId:m.parents[0],exportMime:"text/plain"});
  }return out;
 }
 const result=[],owners=new Map(),aliases=p=>[...new Set([p,p.replace(/\.(md|txt)$/i,""),p.replace(/\.(md|txt)$/i,p.endsWith(".md")?".txt":".md")].map(norm))];
 for(const k of [...nativeIds].sort()){
  const m=rows[k],h=hints.get(k)||{sourceId:k,hints:[],reviewed:[],flags:[]},chain=one(m)?ancestry(m.parents[0]):null,reviewed=[...h.reviewed,...(m&&safeName(m.name)?rooted(m,chain):[])],paths=[...new Set([...h.hints.map(x=>x.path),...reviewed.map(x=>x.path)].filter(p=>/\.(md|txt)$/.test(p)))].sort();
  let status="ASSOCIATION_READY_PRIVATE_PREVIEW",entry=null;
  const reviewPaths=[...new Set(reviewed.map(x=>x.path))],p=reviewPaths.length===1?reviewPaths[0]:null;
  if(!m||!live(m)||!owner(m)||!one(m)||m.mime!==D||!chain||!safeName(m.name)||!(/^[0-9]{1,40}$/).test(m.version||""))status="ORIGINAL_ACCESS_OR_ANCESTRY_REVIEW";
  else if(artifact(m)||h.flags.includes("RETIRED_SOURCE")||h.flags.includes("ALIAS_ONLY")||h.flags.includes("LEGACY_ARCHIVE_OR_INTAKE"))status="NONCURRENT_OR_ARTIFACT_REVIEW";
  else if(!reviewPaths.length&&!paths.length&&directFolders.has(m.parents[0]))status="ALREADY_DIRECT_KEEP_ORIGINAL";
  else if(reviewPaths.length!==1||paths.length!==1||p!==paths[0])status=reviewPaths.length>1||paths.length>1?"MULTIPLE_PATHS_REVIEW":"UNMAPPED_NATIVE_ORIGINAL_REVIEW";
  else if(reviewed.some(x=>x.parentId&&x.parentId!==m.parents[0]||x.exportMime&&x.exportMime!==(p.endsWith(".txt")?"text/plain":"text/markdown")))status="LEGACY_ROUTE_PARENT_OR_PROFILE_REVIEW";
  else{
   const ext=p.endsWith(".txt")?"txt":"md",leaf=m.name.endsWith("."+ext)?m.name:m.name+"."+ext,parent=destFolders.get(p.slice(0,p.lastIndexOf("/"))),c=objects.get(k),v=c&&coverage.rows[k];
   if(leaf!==p.split("/").pop()||/\.(md|txt)$/i.test(m.name)&&!m.name.endsWith("."+ext)||policy.nativeBindings?.[k]?.extension&&policy.nativeBindings[k].extension!==ext)status="DESTINATION_NAME_OR_PROFILE_REVIEW";
   else if(!parent)status="DESTINATION_FOLDER_REVIEW";
   else if(parent===m.parents[0])status="ALREADY_DIRECT_KEEP_ORIGINAL";
   else if(aliases(p).some(a=>(physical.get(a)||[]).some(x=>x!==k)))status="DESTINATION_COLLISION_REVIEW";
   else if(!allowedParents.has(m.parents[0]))status="SOURCE_PARENT_NOT_APPROVED_REVIEW";
   else if(!c||!v||v.index!==c.index||v.itemPin!==io.digest(C(c.item))||v.classification!=="NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID"||v.sourceVersion!==m.version||v.originalIdMustRemain!==true||v.originalHistoryVerified!==false)status="COVERAGE_OR_VERSION_REVIEW";
   else entry={sourceId:k,sourceParentId:m.parents[0],destinationParentId:parent,relativePath:p,coverageRowSha256:io.digest(C(v))};
  }
  // Only independently identified technical artifacts are excluded from
  // reservations. Retired/alias records alone cannot prove a native is a copy.
  const reserve=!m||!artifact(m);
  if(reserve)for(const p of paths)for(const a of aliases(p)){if(!owners.has(a))owners.set(a,new Set());owners.get(a).add(k);}
  result.push({sourceId:k,status,paths,flags:h.flags,reviewed,entry,reservationRequired:reserve&&paths.length>0});
 }
 for(const r of result)if(r.entry&&aliases(r.entry.relativePath).some(k=>owners.get(k)?.size>1)){r.entry=null;r.status="MULTIPLE_ORIGINALS_FOR_PATH_REVIEW";}
 const entries=result.filter(r=>r.entry).map(r=>r.entry),counts={};
 for(const r of result)counts[r.status]=(counts[r.status]||0)+1;
 const draft={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:false,workspaceRootId:writeRoot,coveragePin:coverage.pin,entries};
 if(io.current()!==true)return out("ASSOCIATION_INPUT_CHANGED");
 return {status:"LEGACY_ASSOCIATION_PRIVATE_PROPOSAL",inventoryRevision:L.revision,inventoryEpoch:L.epoch,coveragePin:coverage.pin,principalSeal:controls.principalSeal,propertiesSha256:controls.propertiesSha256,counts,rows:result,draft,approvalBodySha256:io.digest(C({...draft,ownerApproved:true})),publicationAuthorized:false,sourceWrites:0,releaseAuthorized:false};
}

function v6WorkspaceLogicalIndex(S,io,grant,rawGrant,nativeGrant,policy,writer){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=reason=>({status:"HOLD",reason,publicationAuthorized:false,writes:[]});
 const scope="v6_native_relocation_plan_"+(grant?.planSeal||"");
 if(!grant||!rawGrant||!nativeGrant||!policy||io.current()!==true)return out("LOGICAL_INDEX_GRANT_REQUIRED");
 const sealed=(g,kind)=>{const {seal,...b}=g;return H(seal)&&seal===io.digest(C(b))&&g.schema===1&&g.kind===kind&&g.ownerApproved===true&&g.writerId===writer&&H(g.planSeal);};
 if(!sealed(grant,"WORKSPACE_NATIVE_RELOCATION_PREVIEW_GRANT_V1")||!sealed(rawGrant,"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1")||!sealed(nativeGrant,"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1")||!H(grant.coveragePin)||grant.policySha256!==io.digest(C(policy))||policy.writerId!==writer||policy.routingOnly!==true||!id(policy.workspaceId)||!id(policy.writeRootId))return out("LOGICAL_INDEX_GRANT_REQUIRED");
 const coverageScope="v6_legacy_coverage_"+io.digest(C([rawGrant.planSeal,nativeGrant.planSeal])),coverage=io.head(coverageScope);
 if(!coverage||io.digest(C(coverage))!==grant.coveragePin)return out("LOGICAL_INDEX_COVERAGE_CHANGED");
 const st=S.build({...io,lock:f=>f()},scope),loaded=st.load(),h=loaded?.state;
 if(!h||h.planSeal!==grant.planSeal||h.coveragePin!==grant.coveragePin||!Number.isSafeInteger(h.total)||h.total<0||h.total>100000||h.cursor!==h.total||Object.keys(h.rows||{}).length!==h.total)return out("LOGICAL_INDEX_PREVIEW_INCOMPLETE");
 const entries=[],claims=[],seen=new Set(),paths=new Set(),n=x=>x.normalize("NFC").toLowerCase();
 for(const [key,r] of Object.entries(h.rows)){
  if(!r||!Number.isSafeInteger(r.index)||r.index<0||r.index>=h.total||entries[r.index]||![r.sourceId,r.sourceParentId,r.destinationParentId].every(id)||!H(r.coverageRowSha256)||typeof r.relativePath!=="string"||!r.relativePath.startsWith("小說/")||seen.has(r.sourceId)||paths.has(n(r.relativePath))||r.originalIdMustRemain!==true||r.originalHistoryVerified!==false)return out("LOGICAL_INDEX_ROW_REVIEW");
  const e={sourceId:r.sourceId,sourceParentId:r.sourceParentId,destinationParentId:r.destinationParentId,relativePath:r.relativePath,coverageRowSha256:r.coverageRowSha256};
  if(key!==io.digest(C([grant.planSeal,r.index,r.sourceId]))||r.entryPin!==io.digest(C(e)))return out("LOGICAL_INDEX_ROW_REVIEW");
  entries[r.index]=e;seen.add(e.sourceId);paths.add(n(e.relativePath));
  const eligible=r.classification==="KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN"&&r.logicalIndexOnly===true;
  if(eligible&&(!r.before||r.before.sourceId!==e.sourceId||r.before.parentId!==e.sourceParentId||!H(r.before.metadataSha256)||!H(r.before.aclSha256)||!H(r.before.ancestrySha256)||!H(r.destinationAncestrySha256)||!H(r.routeSha256)||typeof r.before.name!=="string"||!/^[0-9]{1,40}$/.test(r.before.version||"")))return out("LOGICAL_INDEX_ROW_REVIEW");
  claims.push({...e,eligible,classification:r.classification,before:r.before||null,destinationAncestrySha256:r.destinationAncestrySha256||null,routeSha256:r.routeSha256||null,previewRowSha256:io.digest(C(r))});
 }
 const plan={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:policy.writeRootId,coveragePin:grant.coveragePin,entries};
 if(io.digest(C(plan))!==grant.planSeal||io.current()!==true||C(io.head(scope))!==C(loaded.ptr)||C(io.head(coverageScope))!==C(coverage))return out("LOGICAL_INDEX_PIN_CHANGED");
 return {status:"LOGICAL_INDEX_PRIVATE_ONLY",pin:io.digest(C(loaded.ptr)),planSeal:grant.planSeal,coveragePin:grant.coveragePin,workspaceId:policy.workspaceId,writeRootId:policy.writeRootId,claims,publicationAuthorized:false,writes:[]};
}

// Live original observation is deliberately separate from the historical
// capture version. A newer version can be read privately only if identity,
// name, actual parent, ACL, ancestry and logical destination still match.
function v6WorkspaceLogicalOriginalCurrent(S,io,reader,claim,version,root){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),e=claim,b=e?.before;
 if(!e||e.eligible!==true||!b||!H(e.previewRowSha256)||io.current()!==true)return null;
 const m=io.meta(e.sourceId,true),a=io.acl(e.sourceId),f=reader.folder(e.sourceParentId),d=reader.folder(e.destinationParentId),r=reader.route(e,root);
 if(!m||m.id!==e.sourceId||m.mime!=="application/vnd.google-apps.document"||m.name!==b.name||m.version!==version||!/^[0-9]{1,40}$/.test(version||"")||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.canDownload!==true||C(m.parents)!==C([e.sourceParentId])||io.derived(m.id,m)!==false||a?.complete!==true||a.ownerOnly!==true||a.sha256!==b.aclSha256||f?.ancestrySha256!==b.ancestrySha256||d?.ancestrySha256!==e.destinationAncestrySha256||r?.verified!==true||r.sha256!==e.routeSha256||reader.destinationAbsent(e,m.name)!==true||C(io.meta(e.sourceId,true))!==C(m)||io.current()!==true)return null;
 return m;
}

function v6WorkspacePairPlan(S,io,snapshot,tree,head,options={}){return v6WorkspacePairPlanInternal(S,io,snapshot,tree,head,options,null);}
function v6WorkspacePairPlanInternal(S,io,snapshot,tree,head,options,boundary){
 const L=snapshot?.ledger,O=snapshot?.observed,B=snapshot?.binding,rows=L?.rows,F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),norm=x=>x.normalize("NFC").toLowerCase();
 const held=reason=>({status:"HOLD",reason,publicationAuthorized:false,writes:[]});
 if(!rows||L.scope!==(boundary?"W4_LITERAL_SUBTREE":"user")||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||O?.inventoryRevision!==L.revision||O?.epoch!==L.epoch||!id(B?.rootId)||!sha(head)||!sha(tree?.sha))return held("FRESH_INVENTORY_AND_GIT_PIN_REQUIRED");
 const live=r=>r?.epoch===L.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),owner=r=>r&&r.originMeta?.ownedByMe===true&&r.originMeta?.shared===false&&r.originMeta?.trashed===false&&!r.driveId,one=r=>Array.isArray(r?.parents)&&r.parents.length===1&&id(r.parents[0]);
 const safeName=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".")&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x);
 const reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","衍生閱讀"].map(norm));
 const goodPath=p=>p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").slice(1).every(x=>safeName(x)&&!reserved.has(norm(x)));
 const kids=new Map(),derived=new Set(options.derivedIds||[]),visited=new Set();
 for(const [k,r] of Object.entries(rows)){
  if(!id(k)||r?.id!==k||!Array.isArray(r.parents))return held("INVENTORY_ROW_REVIEW");
  for(const parent of r.parents){if(!id(parent))return held("INVENTORY_PARENT_REVIEW");if(!kids.has(parent))kids.set(parent,[]);kids.get(parent).push(r);}
 }
 function unique(parent,name){
  const a=(kids.get(parent)||[]).filter(r=>typeof r.name==="string"&&norm(r.name)===norm(name)&&live(r));
  return a.length===1&&a[0].name===name&&one(a[0])&&owner(a[0])&&a[0].mime===F&&!derived.has(a[0].id)?a[0]:null;
 }
 const workspace=unique(B.rootId,boundary?boundary.workspaceName:"Novel_小說工作區"),root=workspace&&unique(workspace.id,"小說");
 if(!root||root.id===B.mirrorId||root.id===B.rootId||options.workspaceId&&workspace.id!==options.workspaceId||options.writeRootId&&root.id!==options.writeRootId)return held("WORKSPACE_ROOT_UNPROVEN");
 const gt=boundary?tree.entries:v6DeltaTreeEntries(tree,tree.sha,true),gitMap=new Map(gt.map(x=>[x.path,x])),gitByNorm=new Map();
 if(gitMap.get("小說")?.type!=="tree")return held("GIT_NOVEL_ROOT_UNPROVEN");
 for(const x of gt.filter(x=>x.path.startsWith("小說/"))){const k=norm(x.path),a=gitByNorm.get(k)||[];a.push(x);gitByNorm.set(k,a);}
 const folders=new Map([["小說",{id:root.id,path:"小說"}]]),physical=new Map(),blocked=new Set(),blockedParents=new Set(),routes=[],reviews=[],nativeBindings=Object.create(null);
 const review=(reason,path=null,sourceId=null)=>reviews.push({kind:"REVIEW",reason,path,sourceId});
 const isArtifact=r=>derived.has(r.id)||Object.keys(r.originMeta?.tags||{}).some(k=>/^novelV[56]/.test(k));
 function block(p,reason,r){if(p)blocked.add(norm(p));review(reason,p,r?.id||null);}
 function blockedPath(p){const seg=p.split("/");for(let i=2;i<=seg.length;i++)if(blocked.has(norm(seg.slice(0,i).join("/"))))return true;return false;}
 function traverse(parent,p,depth){
  if(depth>64){block(p,"ANCESTRY_LIMIT",parent);return;}
  const siblings=kids.get(parent.id)||[],groups=new Map();
  for(const r of siblings){if(typeof r.name!=="string"||!safeName(r.name)){blockedParents.add(norm(p));review("UNSAFE_NAME",null,r.id);continue;}const k=norm(r.name),a=groups.get(k)||[];a.push(r);groups.set(k,a);}
  for(const group of groups.values()){
   for(const r of group){
    const q=p+"/"+r.name,k=norm(q),a=physical.get(k)||[];a.push({id:r.id,path:q,mime:r.mime});physical.set(k,a);
    if(group.length!==1||visited.has(r.id)||!one(r)){block(q,"DRIVE_NAME_OR_PARENT_COLLISION",r);continue;}
    visited.add(r.id);
    if(!live(r)||!owner(r)||reserved.has(norm(r.name))||isArtifact(r)){block(q,"SOURCE_SCOPE_OR_ARTIFACT_REVIEW",r);continue;}
    if(r.mime===F){folders.set(q,{id:r.id,path:q});traverse(r,q,depth+1);continue;}
    if(p==="小說"||!goodPath(q)||!ver(r.version)||typeof r.mime!=="string"){block(q,"DIRECT_FILE_ROUTE_REVIEW",r);continue;}
    let path=q,profile="RAW_BYTES",mime=r.mime;
    if(r.mime===DOC){
     const explicit=options.nativeBindings?.[r.id]?.extension;
     let ext=/\.(md|txt)$/.exec(r.name)?.[1]||explicit;
     if(!ext){
      const matches=["md","txt"].filter(x=>gitByNorm.has(norm(q+"."+x)));
      if(matches.length>1||gitByNorm.has(k)){block(q,"NATIVE_PROFILE_COLLISION",r);continue;}
      ext=matches[0]||options.defaultNativeExtension||"md";
     }
     if(!["md","txt"].includes(ext)||explicit&&explicit!==ext||/\.(md|txt)$/i.test(r.name)&&!r.name.endsWith("."+ext)){block(q,"NATIVE_PROFILE_REVIEW",r);continue;}
     path=q.endsWith("."+ext)?q:q+"."+ext;profile=ext==="md"?"DOC_MARKDOWN_V1":"DOC_TEXT_V1";mime=ext==="md"?"text/markdown":"text/plain";nativeBindings[r.id]={extension:ext};
    }else if(r.mime.startsWith("application/vnd.google-apps.")||!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(r.mime)){block(q,"SOURCE_FORMAT_REVIEW",r);continue;}
    routes.push({path,profile,mime,drive:{id:r.id,version:r.version,parentId:parent.id,name:r.name}});
   }
  }
 }
 visited.add(root.id);traverse(root,"小說",0);
 // Cross-check the established direct-workspace resolver; never promote an
 // internally invented route the earlier core cannot derive from the same pin.
 const resolver=createV6WorkspaceCore(),routePolicy={routingOnly:true,workspaceId:workspace.id,writeRootId:root.id,nativeBindings,verifiedDerivedIds:[...derived]},core=boundary?resolver.locateLiteralSnapshot(snapshot,routePolicy,boundary):resolver.locateSnapshot(snapshot,routePolicy);
 if(core.status!=="PLANNED_NOT_AUTHORIZED")return held(core.reason||"DIRECT_WORKSPACE_CORE_REVIEW");
 const coreRoutes=new Map(core.routes.map(r=>[r.sourceId,r])),byPath=new Map(),routeGroups=new Map();
 for(const r of routes){const k=norm(r.path),a=routeGroups.get(k)||[];a.push(r);routeGroups.set(k,a);}
 for(const r of routes){
  const x=coreRoutes.get(r.drive.id);
  if(!x||x.path!==r.path||x.profile!==r.profile||routeGroups.get(norm(r.path)).length!==1||blockedPath(r.path)){block(r.path,"DIRECT_ROUTE_COLLISION_OR_CORE_REVIEW",{id:r.drive.id});continue;}
  byPath.set(r.path,r);
 }
 // Reserve both the intended logical path and alternative native basename
 // even if a claim is stale, missing or collides. Never synthesize a
 // physical Drive file in the logical destination.
 const logical=options.logicalIndex||null,logicalClaims=logical?.claims||[],logicalNames=new Map(),logicalIds=new Set();
 if(logical&&(logical.status!=="LOGICAL_INDEX_PRIVATE_ONLY"||logical.workspaceId!==workspace.id||logical.writeRootId!==root.id||!H(logical.pin)||!Array.isArray(logical.claims)))return held("LOGICAL_INDEX_SCOPE_REVIEW");
 const aliases=p=>[...new Set([p,p.replace(/\.(md|txt)$/i,""),p.replace(/\.(md|txt)$/i,p.endsWith(".md")?".txt":".md")].map(norm))];
 const reservation=options.legacyReservations||null,reservedOwners=new Map(),reservedPaths=new Map();
 if(reservation&&(reservation.status!=="LEGACY_RESERVATIONS_PRIVATE_ONLY"||reservation.workspaceRootId!==root.id||!H(reservation.pin)||!Array.isArray(reservation.ancestors)||!Array.isArray(reservation.claims)))return held("LEGACY_RESERVATION_SCOPE_REVIEW");
 for(const c of reservation?.claims||[]){
  if(!c||!id(c.sourceId)||reservedPaths.has(c.sourceId)||!Array.isArray(c.paths)||!c.paths.length||c.paths.some(p=>!goodPath(p)||!/\.(md|txt)$/.test(p)))return held("LEGACY_RESERVATION_ROW_REVIEW");
  reservedPaths.set(c.sourceId,new Set(c.paths));
  for(const p of c.paths)for(const k of aliases(p)){if(!reservedOwners.has(k))reservedOwners.set(k,new Set());reservedOwners.get(k).add(c.sourceId);}
 }
 const reservationConflict=(p,sourceId)=>aliases(p).some(k=>[...(reservedOwners.get(k)||[])].some(id=>id!==sourceId))||reservedPaths.has(sourceId)&&(!reservedPaths.get(sourceId).has(p)||reservedPaths.get(sourceId).size!==1);
 // A hold-only proposal never manufactures a route. A direct/current source
 // may still be privately compared if no other original claims the path.
 for(const x of [...byPath.values()])if(reservationConflict(x.path,x.drive.id)){byPath.delete(x.path);block(x.path,"LEGACY_ORIGINAL_RESERVATION_CONFLICT",{id:x.drive.id});}else if(reservedPaths.has(x.drive.id)){byPath.set(x.path,{...x,legacyReservation:{pin:reservation.pin,privateReadOnly:true,originalIdMustRemain:true}});}
 for(const c of logicalClaims){
  if(!c||!id(c.sourceId)||!id(c.sourceParentId)||!id(c.destinationParentId)||typeof c.relativePath!=="string"||!goodPath(c.relativePath)||!/\.(md|txt)$/.test(c.relativePath)||logicalIds.has(c.sourceId)||!H(c.previewRowSha256))return held("LOGICAL_INDEX_CLAIM_REVIEW");
  logicalIds.add(c.sourceId);for(const k of aliases(c.relativePath)){const a=logicalNames.get(k)||[];a.push(c.sourceId);logicalNames.set(k,a);}
 }
 const directIds=new Map(),directAliases=new Map();
 for(const x of byPath.values()){directIds.set(x.drive.id,x);for(const k of aliases(x.path)){const a=directAliases.get(k)||[];a.push(x);directAliases.set(k,a);}}
 for(const c of logicalClaims){
  const p=c.relativePath,ks=aliases(p),src=rows[c.sourceId],parent=folders.get(p.slice(0,p.lastIndexOf("/"))),ext=p.endsWith(".md")?"md":"txt",profile=ext==="md"?"DOC_MARKDOWN_V1":"DOC_TEXT_V1",mime=ext==="md"?"text/markdown":"text/plain";
  // A direct original already physically at its intended path may only
  // reuse its direct row when the same ID, profile and exact parent agree.
  const direct=[...new Set([directIds.get(c.sourceId),...ks.flatMap(k=>directAliases.get(k)||[])].filter(Boolean))];
  if(direct.length===1&&direct[0].drive.id===c.sourceId&&direct[0].path===p&&direct[0].profile===profile&&direct[0].drive.parentId===c.destinationParentId&&!reservationConflict(p,c.sourceId)&&ks.every(k=>logicalNames.get(k).length===1&&(physical.get(k)||[]).every(v=>v.id===c.sourceId))&&!ks.some(k=>k!==norm(p)&&gitByNorm.has(k))){for(const k of ks)if(k!==norm(p))blocked.add(k);continue;}
  const conflict=reservationConflict(p,c.sourceId)||direct.length>0||ks.some(k=>logicalNames.get(k).length!==1||physical.has(k))||blockedPath(p)||blockedParents.has(norm(p.slice(0,p.lastIndexOf("/"))))||ks.some(k=>k!==norm(p)&&gitByNorm.has(k));
  if(conflict){for(const x of direct){byPath.delete(x.path);block(x.path,"LOGICAL_DIRECT_ID_OR_PATH_COLLISION",{id:x.drive.id});}for(const k of ks)blocked.add(k);review("LOGICAL_ORIGINAL_COLLISION",p,c.sourceId);continue;}
  const expectedName=src?.name?.endsWith("."+ext)?src.name:src?.name+"."+ext;
  if(c.eligible!==true||!live(src)||!owner(src)||!one(src)||src.parents[0]!==c.sourceParentId||src.mime!==DOC||!ver(src.version)||!safeName(src.name)||isArtifact(src)||!parent||parent.id!==c.destinationParentId||expectedName!==p.split("/").pop()||src.name!==c.before?.name){
   for(const k of ks)blocked.add(k);review("LOGICAL_ORIGINAL_STALE_OR_UNRESOLVED",p,c.sourceId);continue;
  }
  const ancestorSeen=new Set([src.id]);let at=c.sourceParentId,ancestryOK=true;
  while(at!==B.rootId){const f=rows[at];if(!f||ancestorSeen.has(at)||ancestorSeen.size>64||!live(f)||!owner(f)||!one(f)||f.mime!==F||isArtifact(f)||!safeName(f.name)){ancestryOK=false;break;}ancestorSeen.add(at);at=f.parents[0];}
  if(!ancestryOK){for(const k of ks)blocked.add(k);review("LOGICAL_ORIGINAL_ANCESTRY_REVIEW",p,c.sourceId);continue;}
  byPath.set(p,{path:p,profile,mime,drive:{id:src.id,version:src.version,parentId:c.sourceParentId,name:src.name},logicalOriginal:{indexPin:logical.pin,previewRowSha256:c.previewRowSha256,destinationParentId:c.destinationParentId,originalIdMustRemain:true,privateReadOnly:true}});
  for(const k of ks)if(k!==norm(p))blocked.add(k);
 }
 const mimeMap={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",svg:"image/svg+xml",pdf:"application/pdf",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",zip:"application/zip"};
 function gitProfile(path){const ext=path.match(/\.([a-z0-9]+)$/i)?.[1];if(ext==="md"||ext==="txt")return {profile:ext==="md"?"DOC_MARKDOWN_V1":"DOC_TEXT_V1",mime:ext==="md"?"text/markdown":"text/plain"};const mime=mimeMap[ext?.toLowerCase()];return mime?{profile:"RAW_BYTES",mime}:null;}
 const output=new Map(),claimed=new Map(),pending=[];
 function put(r){const key=io.digest(C([r.kind==="REVIEW"?"REVIEW":"PATH",r.path,r.kind==="REVIEW"?r.reason:null,r.kind==="REVIEW"?r.sourceId:null]));if(!H(key)||output.has(key)&&C(output.get(key))!==C(r))throw Error("WORKSPACE_PAIR_KEY");output.set(key,r);}
 function gitMeta(x){return {blob:x.sha,mode:x.mode,bytes:x.size};}
 function regular(x){return x.type==="blob"&&["100644","100755"].includes(x.mode);}
 function gitCollision(p){const a=p.split("/");for(let i=2;i<=a.length;i++)if((gitByNorm.get(norm(a.slice(0,i).join("/")))||[]).length!==1)return true;return false;}
 for(const r of byPath.values()){
  if(blockedPath(r.path))continue;
  const k=norm(r.path),g=gitMap.get(r.path),alts=gitByNorm.get(k)||[];
  if(alts.length&&!g||g&&(!regular(g)||gitCollision(r.path))){review("GIT_PATH_COLLISION_OR_TYPE",r.path,r.drive.id);continue;}
  if(!g){const a=r.path.split("/");if(a.slice(1,-1).some((_,i)=>{const p=a.slice(0,i+2).join("/"),q=gitByNorm.get(norm(p));return q&&(!gitMap.has(p)||q.length!==1||q[0].type!=="tree");})){review("GIT_ANCESTOR_COLLISION",r.path,r.drive.id);continue;}}
  put({kind:g?"COMPARE_PINNED_BYTES":"DRIVE_NEW_CANDIDATE",...r,git:g?gitMeta(g):null});
 }
 for(const g of gt){
  if(!g.path.startsWith("小說/")||g.type==="tree")continue;
  if(byPath.has(g.path)&&!blockedPath(g.path))continue;
  if(aliases(g.path).some(k=>reservedOwners.has(k))){review("LEGACY_ORIGINAL_RESERVED_PATH",g.path);continue;}
  if(!regular(g)||!goodPath(g.path)||gitCollision(g.path)||blockedPath(g.path)||routeGroups.has(norm(g.path))){review("GIT_PATH_OR_SOURCE_REVIEW",g.path);continue;}
  const rep=gitProfile(g.path);if(!rep){review("GIT_FORMAT_REVIEW",g.path);continue;}
  const n=v6WorkspaceNewFileName({path:g.path,...rep});if(!n){review("GIT_FORMAT_REVIEW",g.path);continue;}
  const parts=g.path.split("/"),parentPath=parts.slice(0,-1).join("/"),names=[...new Set([n.name,n.sourceName])].map(x=>parentPath+"/"+x);
  if(names.some(q=>physical.has(norm(q))||blockedPath(q))){review("DRIVE_DESTINATION_NAME_OCCUPIED",g.path);continue;}
  const missing=[];let ancestor="小說",blockedParent=false;
  for(let i=1;i<parts.length-1;i++){
   const q=ancestor+"/"+parts[i],k=norm(q);
   if(blockedPath(q)||reservedOwners.has(k)||blockedParents.has(norm(ancestor))||!folders.has(q)&&physical.has(k)){blockedParent=true;break;}
   if(!folders.has(q))missing.push(q);
   ancestor=q;
  }
  if(blockedParent||blockedParents.has(norm(parentPath))){review("DRIVE_ANCESTRY_OR_ABSENCE_REVIEW",g.path);continue;}
  const c={kind:"GIT_NEW_CANDIDATE",path:g.path,...rep,drive:null,git:gitMeta(g),parentPath,existingParentId:folders.get(parentPath)?.id||null,missingFolders:missing};
  pending.push({c,names});
  for(const n of names){const k=norm(n),a=claimed.get(k)||[];a.push(g.path);claimed.set(k,a);}
 }
 for(const {c,names} of pending){
  if(names.some(n=>claimed.get(norm(n)).length!==1)){review("NEW_DRIVE_PHYSICAL_NAME_COLLISION",c.path);continue;}
  for(const p of c.missingFolders){const parentPath=p.slice(0,p.lastIndexOf("/"));put({kind:"FOLDER_CREATE_CANDIDATE",path:p,parentPath,existingParentId:folders.get(parentPath)?.id||null});}
  put(c);
 }
 for(const r of reviews)put(r);
 const binding=io.digest(C([boundary?"W4_LITERAL_PAIR_SCOPE_V1":"WORKSPACE_PAIR_SCOPE_V1",B.rootId,workspace.id,root.id,...(boundary?[boundary.fixtureSeal]:[])])),policyPin=io.digest(C(["WORKSPACE_PAIR_POLICY_V1",binding,options.defaultNativeExtension||"md",options.nativeBindings||{},[...new Set(options.policyExclusionIds||options.derivedIds||[])].sort()]));
 const planRows=Object.fromEntries(output),summary={};for(const r of output.values())summary[r.kind]=(summary[r.kind]||0)+1;
 const pairedLogical=new Set([...byPath.values()].filter(r=>r.logicalOriginal).map(r=>r.drive.id)),outside=Object.values(rows).filter(r=>live(r)&&r.mime!==F&&!visited.has(r.id)&&!pairedLogical.has(r.id)).length;
 return {status:boundary?"W4_LITERAL_PAIR_PLAN_PRIVATE_ONLY":"WORKSPACE_PAIR_PLAN_PRIVATE_ONLY",binding,policyPin,...(boundary?{scope:"W4_LITERAL_SUBTREE",gitSubtree:tree.subtree,fullInventoryVerified:false}:{}),workspaceRoot:{myDriveId:B.rootId,workspaceId:workspace.id,writeRootId:root.id},inventoryRevision:L.revision,inventoryEpoch:L.epoch,gitCommit:head,gitRoot:tree.sha,...(logical?{logicalIndexPin:logical.pin,logicalIndexAncestors:logical.ancestors||[]}:{}),...(reservation?{legacyReservationPin:reservation.pin,legacyReservationAncestors:reservation.ancestors}:{}),rows:planRows,summary,outsideOrUntraversedInventoryFiles:outside,publicationAuthorized:false,writes:[]};
}
function v6WorkspacePairDelta(S,prior,plan){
 const C=S.canonical,old=prior?.binding===plan.binding&&prior.policyPin===plan.policyPin?prior.rows||{}:{},next=plan.rows,ids=new Map(),newIds=new Map();
 let changed=0,unchanged=0,withdrawn=0,movedDriveIds=0;
 for(const [k,r] of Object.entries(next)){if(old[k]&&C(old[k])===C(r))unchanged++;else changed++;if(r.drive?.id)newIds.set(r.drive.id,r.path);}
 for(const [k,r] of Object.entries(old)){if(!next[k])withdrawn++;if(r.drive?.id)ids.set(r.drive.id,r.path);}
 for(const [id,p] of newIds)if(ids.has(id)&&ids.get(id)!==p)movedDriveIds++;
 return {changed,unchanged,withdrawn,movedDriveIds,metadataOnly:true,deletionAuthorized:false};
}
function publishV6WorkspacePairPlan(S,io,plan,guard,replacement=null){
 if(plan.status!=="WORKSPACE_PAIR_PLAN_PRIVATE_ONLY"||plan.publicationAuthorized!==false||plan.writes?.length!==0||!/^[a-f0-9]{64}$/.test(plan.binding||""))throw Error("WORKSPACE_PAIR_PLAN");
 const scope="v6_workspace_pair_plan",store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_PAIR_PIN_CHANGED");io.setHead(k,v);}},scope),prior=store.load();
 const changedRoot=!!prior&&prior.state.binding!==plan.binding;
 if(prior?.state.legacyReservationPin&&prior.state.legacyReservationPin!==plan.legacyReservationPin&&!plan.legacyReservationAncestors?.includes(prior.state.legacyReservationPin))return {status:"WORKSPACE_LEGACY_RESERVATION_REPLACEMENT_REVIEW",publicationAuthorized:false};
 if(prior?.state.logicalIndexPin&&!plan.logicalIndexPin)return {status:"WORKSPACE_LOGICAL_INDEX_WITHDRAWAL_REVIEW",publicationAuthorized:false};
 if(prior?.state.logicalIndexPin&&prior.state.logicalIndexPin!==plan.logicalIndexPin&&!plan.logicalIndexAncestors?.includes(prior.state.logicalIndexPin))return {status:"WORKSPACE_LOGICAL_INDEX_REPLACEMENT_REVIEW",publicationAuthorized:false};
 if(changedRoot&&replacement?.approved!==true)return {status:"WORKSPACE_PAIR_ROOT_CHANGED",publicationAuthorized:false};
 const rootReplacement=changedRoot?v6WorkspaceRootReplacementReceipt(S,io,prior,plan,replacement.now):prior?.state.rootReplacement||null;
 const delta=v6WorkspacePairDelta(S,prior?.state,plan),header={schema:1,scope,binding:plan.binding,policyPin:plan.policyPin,workspaceRoot:plan.workspaceRoot,inventoryRevision:plan.inventoryRevision,inventoryEpoch:plan.inventoryEpoch,gitCommit:plan.gitCommit,gitRoot:plan.gitRoot,summary:plan.summary,outsideOrUntraversedInventoryFiles:plan.outsideOrUntraversedInventoryFiles,...(plan.logicalIndexPin?{logicalIndexPin:plan.logicalIndexPin}:{}),...(plan.legacyReservationPin?{legacyReservationPin:plan.legacyReservationPin}:{}),...(rootReplacement?{rootReplacement}:{})};
 if(!guard())return {status:"WORKSPACE_PAIR_INPUT_CHANGED",publicationAuthorized:false};
 const same=prior&&Object.keys(header).every(k=>prior.state[k]!==undefined&&S.canonical(header[k])===S.canonical(prior.state[k]))&&!delta.changed&&!delta.withdrawn;
 if(!same)store.transaction(prior?.state.revision??null,()=>({...header,revision:prior?prior.state.revision+1:0,rows:plan.rows,receipts:{}}));
 return {status:changedRoot?"WORKSPACE_PAIR_ROOT_REPLACEMENT_SAVED":same?"WORKSPACE_PAIR_PLAN_CURRENT":"WORKSPACE_PAIR_PLAN_SAVED",summary:plan.summary,delta,outsideOrUntraversedInventoryFiles:plan.outsideOrUntraversedInventoryFiles,publicationAuthorized:false,executionAuthorized:false,sourceWrites:0};
}

// Uses the already complete private user inventory. Shared/other accessible
// scopes remain in the independent shared census; no public source bytes are
// read or dispatched. No manually supplied workspace/file IDs.
function v6WorkspacePairExcludedIds(initial,rows,isArtifact){
 if(!Array.isArray(initial)||!rows||typeof isArtifact!=="function")throw Error("WORKSPACE_PAIR_EXCLUSION_INPUT");
 const excluded=new Set(initial);for(const r of Object.values(rows))if(isArtifact(r))excluded.add(r.id);
 return excluded;
}
// Read existing owner-approved preview controls; do not create grants.
function v6WorkspaceLogicalIndexContext(S,storage,p,policy,writer,valid,previousPin=null){
 const keys=["NOVEL_V6_NATIVE_RELOCATION_PREVIEW_GRANT","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT"],raw=keys.map(k=>p.getProperty(k)),C=S.canonical;
 const anchorScope="v6_workspace_logical_index_anchor",anchor=S.build({...storage,lock:f=>f()},anchorScope).loadHeader();
 const sameAnchor=()=>C(storage.head(anchorScope))===C(anchor?.ptr||null),current=()=>valid()&&sameAnchor()&&keys.every((k,i)=>p.getProperty(k)===raw[i]);
 if(anchor?.state.pendingExtension)return {status:"HOLD",reason:"LOGICAL_INDEX_EXTENSION_PENDING",current:()=>false};
 if(!raw[0])return previousPin||anchor?{status:"HOLD",reason:"LOGICAL_INDEX_GRANT_WITHDRAWN",current:()=>false}:{status:"NO_LOGICAL_INDEX",current,index:null};
 const [grant,rg,ng]=raw.map(v=>JSON.parse(v||"null"));
 if(!anchor||anchor.state.planSeal!==grant.planSeal||anchor.state.coveragePin!==grant.coveragePin||anchor.state.workspaceRootId!==policy?.writeRootId)return {status:"HOLD",reason:"LOGICAL_INDEX_RESERVATION_REQUIRED",current:()=>false};
 const index=v6WorkspaceLogicalIndex(S,{...storage,current},grant,rg,ng,policy,writer);
 if(index.status!=="LOGICAL_INDEX_PRIVATE_ONLY")return {...index,current:()=>false};
 const lineage=anchor.state.ancestors||[],H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),held=reason=>({status:"HOLD",reason,current:()=>false});
 if(!Array.isArray(lineage)||lineage.length>10000||new Set(lineage.map(x=>x?.indexPin)).size!==lineage.length||lineage.some((x,i)=>!x||![x.indexPin,x.planSeal,x.coveragePin,x.grantSeal,x.nextPlanSeal,x.nextIndexPin].every(H)||!Number.isSafeInteger(x.entryCount)||x.entryCount<0||x.nextPlanSeal!==(lineage[i+1]?.planSeal||index.planSeal)||x.nextIndexPin!==(lineage[i+1]?.indexPin||index.pin)))return held("LOGICAL_INDEX_LINEAGE_REVIEW");
 // A lagging catalog may follow an explicitly completed extension only
 // after independent readback of its old preview and exact retained claims.
 let predecessor=null;
 if(previousPin&&previousPin!==index.pin){
  const prior=lineage.find(x=>x.indexPin===previousPin);
  if(!prior)return held("LOGICAL_INDEX_REPLACEMENT_REVIEW");
  predecessor=v6WorkspaceCompletedPreview(S,storage,{planSeal:prior.planSeal,coveragePin:prior.coveragePin,workspaceRootId:index.writeRootId});
  const next=new Map(index.claims.map(x=>[x.sourceId,x]));
  if(!predecessor||predecessor.pin!==prior.indexPin||predecessor.entries.length!==prior.entryCount||predecessor.entries.some(e=>{const n=next.get(e.sourceId);return !n||n.relativePath!==e.relativePath||n.sourceParentId!==e.sourceParentId||n.destinationParentId!==e.destinationParentId;}))return held("LOGICAL_INDEX_LINEAGE_REVIEW");
 }
 index.ancestors=lineage.map(x=>x.indexPin);
 const scope="v6_native_relocation_plan_"+grant.planSeal,coverageScope="v6_legacy_coverage_"+storage.digest(C([rg.planSeal,ng.planSeal]));
 const pinned=()=>current()&&storage.digest(C(storage.head(scope)))===index.pin&&storage.digest(C(storage.head(coverageScope)))===index.coveragePin&&(!predecessor||C(storage.head(predecessor.scope))===C(predecessor.ptr));
 return {status:index.status,index,current:pinned};
}
function novelV6WorkspacePairDiscoveryStep(){return novelV6WorkspacePairDiscovery_(false);}
function novelV6ApproveWorkspaceRootReplacement(){return novelV6WorkspacePairDiscovery_(true);}
function novelV6WorkspacePairDiscovery_(replaceRoot,runtime=null){
 const p=PropertiesService.getScriptProperties(),C="NOVEL_V6_RUNTIME_CONFIG",I="NOVEL_RULE_INVENTORY_CONFIG",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",T="NOVEL_V6_GITHUB_TOKEN",raw=p.getProperty(C),invRaw=p.getProperty(I),gRaw=p.getProperty(G),token=p.getProperty(T),writer=ScriptApp.getScriptId(),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,...extra});
 if(!raw||!invRaw||!token||!novelV6WorkspaceContextEntry_(runtime,gRaw)||runtime!==null&&replaceRoot===true)return out("WORKSPACE_PAIR_PAUSED_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_PAIR_BUSY");
 const retry="NOVEL_V6_WORKSPACE_PAIR_RETRY",budget=runtime?.budget||NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:100,drive:260,blob:160});
 let held=true;novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,cfg=JSON.parse(raw),inv=JSON.parse(invRaw),g=JSON.parse(gRaw),t=cfg.bindings?.transfer,b=cfg.bindings?.placement;
  if(!v6WorkspaceContextMode(cfg,writer,runtime)||!t||!b)return out("WORKSPACE_PAIR_PAUSED_SETUP_REQUIRED");
  const {f,scope}=novelV6WorkspaceContextFence_(budget,p,gRaw,raw,cfg,runtime);
  const valid=()=>held&&f.current()&&p.getProperty(C)===raw&&p.getProperty(I)===invRaw&&p.getProperty(T)===token;
  if(!valid()||!scope.privateFolder(t.journalFolderId))return out("WORKSPACE_PAIR_PRIVATE_SETUP_REQUIRED");
  const storage={...novelV5PrivateIO_(t.journalFolderId,writer),lock:fn=>{if(!valid()||!scope.privateFolder(t.journalFolderId))throw Error("WORKSPACE_PAIR_STORAGE");return fn();}};
  const get=path=>{if(!valid()||path!=="/git/ref/heads/main"&&!/^\/git\/(?:commits|trees)\/[a-f0-9]{40}(?:\?recursive=1)?$/.test(path))throw Error("WORKSPACE_PAIR_GIT_SCOPE");const r=budget.call("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>32*1024*1024)throw Error("WORKSPACE_PAIR_GIT_RESPONSE");return JSON.parse(r.getContentText());};
  function head(){const r=get("/git/ref/heads/main");if(r?.ref!=="refs/heads/main"||r.object?.type!=="commit"||!/^[a-f0-9]{40}$/.test(r.object.sha||""))throw Error("WORKSPACE_PAIR_GIT_REF");return r.object.sha;}
  const snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b,false,"PRIVATE_USER"),commit=head(),treeBinding=storage.digest(S.canonical(["WORKSPACE_PAIR_GIT_V1",writer,b.rootId])),treeStore=buildV6DeltaGitTreeStore(S,storage,treeBinding,"v6_workspace_pair_git"),now=Date.now(),prior=treeStore.load(treeBinding,now,21600000),delta=v6ResolveDeltaGitTree(get,commit,prior.tree,24);
  const core=createRuleCore(),staticExcluded=v6RuntimeExcludedIds(cfg.bindings,inv,p),excluded=v6WorkspacePairExcludedIds(staticExcluded,snap.ledger.rows,r=>core.managedArtifact(r,snap.artifactView));
  const policyRaw=p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY"),policy=JSON.parse(policyRaw||"null");
  if(policy&&(policy.writerId!==writer||policy.routingOnly!==true))return out("WORKSPACE_PAIR_POLICY_REVIEW");
  const previous=S.build(storage,"v6_workspace_pair_plan").loadHeader()?.state,logical=v6WorkspaceLogicalIndexContext(S,storage,p,policy,writer,valid,previous?.logicalIndexPin||null),reservations=v6WorkspaceLegacyReservationContext(S,storage,valid,policy?.writeRootId,previous?.legacyReservationPin||null);
  if(reservations.status==="HOLD")return out("WORKSPACE_LEGACY_RESERVATION_REVIEW",{reason:reservations.reason});
  if(logical.status==="HOLD")return out("WORKSPACE_LOGICAL_INDEX_REVIEW",{reason:logical.reason});
  const plan=v6WorkspacePairPlan(S,storage,snap,delta.tree,commit,{logicalIndex:logical.index,legacyReservations:reservations.index,derivedIds:[...excluded],policyExclusionIds:staticExcluded,...(policy?{workspaceId:policy.workspaceId,writeRootId:policy.writeRootId,nativeBindings:policy.nativeBindings||{},defaultNativeExtension:policy.defaultNativeExtension||"md"}:{})});
  if(plan.status==="HOLD")return out(plan.status,{reason:plan.reason});
  if(runtime!==null&&(plan.binding!==runtime.binding||plan.policyPin!==runtime.policyPin||S.canonical(plan.workspaceRoot)!==S.canonical(runtime.workspaceRoot)))return out("WORKSPACE_PAIR_RUNTIME_SCOPE_CHANGED");
  const guard=()=>{budget.check();if(!valid()||!logical.current()||!reservations.current()||p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY")!==policyRaw||!scope.privateFolder(t.journalFolderId))return false;snap.recheck();return head()===commit;};
  if(!guard())return out("WORKSPACE_PAIR_INPUT_CHANGED");
  const cache=treeStore.publish(prior,treeBinding,delta.tree,guard);if(cache.status==="INPUT_CHANGED")return out("WORKSPACE_PAIR_INPUT_CHANGED");
  let replacement=null;
  if(replaceRoot===true){
   const previous=S.build(storage,"v6_workspace_pair_plan").loadHeader(),queue=S.build(storage,"v6_workspace_decision_queue").loadHeader();
   if(!previous||previous.state.binding===plan.binding)return out("WORKSPACE_PAIR_ROOT_ALREADY_CURRENT");
   if(queue&&queue.state.binding!==previous.state.binding)return out("WORKSPACE_PAIR_PREVIOUS_ROOT_QUEUE_REBUILD_REQUIRED");
   if(!policy||policy.workspaceId!==plan.workspaceRoot.workspaceId||policy.writeRootId!==plan.workspaceRoot.writeRootId)return out("WORKSPACE_PAIR_EXPLICIT_NEW_ROOT_POLICY_REQUIRED");
   const check=createV6WorkspaceQueueReader({meta:f.meta,ownerOnly:f.ownerOnly,derived:id=>excluded.has(id)},plan,valid),unique=(parent,name,id)=>{const r=f.list(parent);if(r?.complete!==true||!Array.isArray(r.items)||r.items.some(x=>typeof x.name!=="string"))return false;const matches=r.items.filter(x=>x.name.normalize("NFC").toLowerCase()===name.normalize("NFC").toLowerCase());return matches.length===1&&matches[0].id===id&&matches[0].name===name;};
   if(!check.rootCurrent()||!unique(plan.workspaceRoot.myDriveId,"Novel_小說工作區",plan.workspaceRoot.workspaceId)||!unique(plan.workspaceRoot.workspaceId,"小說",plan.workspaceRoot.writeRootId)||!guard())return out("WORKSPACE_PAIR_ROOT_REPLACEMENT_LIVE_REVIEW");
   replacement={approved:true,now};
  }
  return {...publishV6WorkspacePairPlan(S,storage,plan,guard,replacement),overall:"PARTIAL",sharedScope:"INDEPENDENT_CENSUS_NOT_PAIRED",gitDelta:{status:delta.status,changedPaths:delta.changedPaths,reusedSubtrees:delta.reusedSubtrees,cache:cache.status},logicalCalls:budget.counts()};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_PAIR_DEFERRED":"WORKSPACE_PAIR_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts()});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6WorkspacePairPlan(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},sha=x=>x.repeat(40),F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",own={ownedByMe:true,shared:false,trashed:false},r=(id,name,parent,mime=F)=>({id,name,parents:[parent],mime,version:"1",epoch:"epoch",originMeta:{...own}}),folder=(path,h="a")=>({path,type:"tree",mode:"040000",sha:sha(h)}),file=(path,h="b")=>({path,type:"blob",mode:"100644",sha:sha(h),size:10});
 const f=()=>{const rows={ws:r("ws","Novel_小說工作區","root"),novels:r("novels","小說","ws"),old:r("old","Existing","novels"),doc:r("doc","chapter","old",D),local:r("local","new","old",D),outside:r("outside","outside","root",D),raw:r("raw","data.png","old","image/png")},tree={sha:sha("c"),truncated:false,tree:[folder("小說"),folder("小說/Existing"),file("小說/Existing/chapter.txt"),file("小說/Existing/data.png"),folder("小說/New"),folder("小說/New/正文"),file("小說/New/正文/a.md"),file("小說/New/正文/b.png")]},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,epoch:"epoch",revision:1,rows},observed:{inventoryRevision:1,epoch:"epoch"},binding:{rootId:"root",mirrorId:"mirror"}};
  return {rows,tree,snapshot,run:opts=>v6WorkspacePairPlan(S,{digest:hash},snapshot,tree,sha("d"),opts),rowsOf:p=>Object.values(p.rows)};};
 let x=f(),p=x.run(),vals=x.rowsOf(p),by=path=>vals.find(v=>v.path===path&&v.kind!=="REVIEW");
 const policyA=x.run({derivedIds:["outside"],policyExclusionIds:["static"]}),policyB=x.run({derivedIds:["outside","raw"],policyExclusionIds:["static"]});ok("newly detected artifact changes candidates but not explicit policy seal",policyA.policyPin===policyB.policyPin&&!x.rowsOf(policyB).some(r=>r.drive?.id==="raw"));
 const excluded=v6WorkspacePairExcludedIds(["root","raw"],x.rows,r=>r.id==="doc");ok("runtime exclusion array converted to set and artifact added",excluded.size===3&&excluded.has("doc")&&excluded.has("raw"));
 ok("auto root and existing native extension resolved from Git",by("小說/Existing/chapter.txt")?.kind==="COMPARE_PINNED_BYTES"&&by("小說/Existing/chapter.txt").profile==="DOC_TEXT_V1");
 ok("unpaired native file proposes direct Markdown path",by("小說/Existing/new.md")?.kind==="DRIVE_NEW_CANDIDATE"&&by("小說/Existing/new.md").drive.id==="local");
 ok("same raw path compared, not declared equal",by("小說/Existing/data.png")?.kind==="COMPARE_PINNED_BYTES"&&by("小說/Existing/data.png").profile==="RAW_BYTES");
 ok("new project and nested folder candidates automatically deduplicated",vals.filter(r=>r.kind==="FOLDER_CREATE_CANDIDATE").length===2&&by("小說/New/正文/a.md")?.missingFolders.length===2&&by("小說/New/正文/b.png")?.profile==="RAW_BYTES");
 ok("outside root source remains in inventory, not routed",p.outsideOrUntraversedInventoryFiles===1&&!vals.some(r=>r.drive?.id==="outside"));
 ok("plan never authorizes publication or execution",p.publicationAuthorized===false&&p.writes.length===0);
 x=f();x.rows.other=r("other","Chapter","old",D);p=x.run();ok("case-folded Drive duplicate not adopted or overwritten",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path==="小說/Existing/chapter.txt"));
 x=f();x.tree.tree.push(file("小說/Existing/chapter.md"));p=x.run();ok("two native extension claims held",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.includes("/chapter.")));
 x=f();x.tree.tree.push(file("小說/New/正文/a.txt"));p=x.run();ok("two Git imports with same physical basename held",!x.rowsOf(p).some(r=>r.kind==="GIT_NEW_CANDIDATE"&&r.path.includes("/a.")));
 x=f();x.rows.block=r("block","New","novels",D);p=x.run();ok("file occupying missing directory blocks descendant creates",!x.rowsOf(p).some(r=>r.kind==="FOLDER_CREATE_CANDIDATE"&&r.path.startsWith("小說/New")));
 x=f();x.rows.old.originMeta.shared=true;p=x.run();ok("shared ancestor blocks direct publication candidates",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.startsWith("小說/Existing/")));ok("untraversed held subtree included in honest inventory count",p.outsideOrUntraversedInventoryFiles===4);
 x=f();x.rows.old.originMeta.tags={novelV6Technical:"x"};p=x.run();ok("technical ancestor excluded",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.startsWith("小說/Existing/")));
 x=f();x.tree.tree.push(folder("小說/New/衍生閱讀"),file("小說/New/衍生閱讀/a.txt.md"),file("小說/New/衍生閱讀/00_閱讀目錄.md"));p=x.run();ok("Git generated namespace cannot create source or folder candidates",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.includes("/衍生閱讀"))&&x.rowsOf(p).filter(r=>r.kind==="REVIEW"&&r.path.includes("/衍生閱讀/")).length===2);
 x=f();x.rows.reading=r("reading","衍生閱讀","old");x.rows.derived=r("derived","a.txt.md","reading",D);p=x.run();ok("untagged Drive generated namespace is held without deleting originals",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&(r.drive?.id==="derived"||r.path.includes("/衍生閱讀")))&&x.rowsOf(p).some(r=>r.kind==="REVIEW"&&r.path==="小說/Existing/衍生閱讀"));
 x=f();x.tree.tree.push(file("小說/New/衍生閱讀心得.md"));p=x.run();ok("ordinary author filename containing phrase is still eligible",x.rowsOf(p).some(r=>r.kind==="GIT_NEW_CANDIDATE"&&r.path==="小說/New/衍生閱讀心得.md"));
 x=f();x.rows.dup=r("dup","Novel_小說工作區","root");ok("ambiguous workspace root held",x.run().status==="HOLD");
 x=f();x.snapshot.ledger.complete=false;ok("partial inventory not used for absence",x.run().status==="HOLD");
 x=f();x.tree.truncated=true;ok("truncated Git tree rejected",fails(x.run));
 x=f();let old=x.run();x.rows.doc.version="2";let next=x.run(),d=v6WorkspacePairDelta(S,old,next);ok("only changed metadata candidate requeued",d.changed===1&&d.unchanged===Object.keys(old.rows).length-1);
 x.rows.doc.name="renamed";next=x.run();d=v6WorkspacePairDelta(S,old,next);ok("move discovered by stable Drive ID; no deletion",d.movedDriveIds===1&&d.deletionAuthorized===false);
 // Logical index claims come only from the sealed private preview; these
 // fixtures exercise collision/reservation, new-version and same-ID paths.
 const logical=(c,extra=[])=>({status:"LOGICAL_INDEX_PRIVATE_ONLY",workspaceId:"ws",writeRootId:"novels",pin:hash("preview"),claims:[c,...extra]});
 const claim={sourceId:"outside",sourceParentId:"root",destinationParentId:"old",relativePath:"小說/Existing/outside.md",eligible:true,before:{name:"outside",version:"1"},previewRowSha256:hash("row")};
 x=f();x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim)});let lr=x.rowsOf(p).find(r=>r.path===claim.relativePath&&r.kind!=="REVIEW");
 ok("in-place original pairs exact logical Git path without physical copy",lr?.kind==="COMPARE_PINNED_BYTES"&&lr.drive.id==="outside"&&lr.drive.parentId==="root"&&lr.logicalOriginal.privateReadOnly===true&&p.outsideOrUntraversedInventoryFiles===0);
 x.rows.outside.version="2";let p2=x.run({logicalIndex:logical(claim)});ok("later original version is a new private observation candidate, not old content",x.rowsOf(p2).find(r=>r.path===claim.relativePath&&r.kind!=="REVIEW")?.drive.version==="2"&&v6WorkspacePairDelta(S,p,p2).changed===1);
 delete x.rows.outside;p=x.run({logicalIndex:logical(claim)});ok("missing original reserves logical destination instead of creating duplicate",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath));
 x=f();x.tree.tree.push(file(claim.relativePath),file("小說/Existing/outside.txt"));p=x.run({logicalIndex:logical(claim)});ok("alternate native export path collision blocks both",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.includes("/outside.")));
 x=f();x.rows.copy=r("copy","outside","old",D);x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim)});ok("different physical original at virtual path blocks both",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath));
 x=f();x.rows.outside.parents=["old"];x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim)});ok("same original physically located at target is not duplicated",x.rowsOf(p).filter(r=>r.drive?.id==="outside").length===1&&!x.rowsOf(p).find(r=>r.drive?.id==="outside").logicalOriginal);
 x=f();x.rows.outside.parents=["old"];x.rows.outside.name="moved";x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim)});ok("same ID at different direct path blocks both paths",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&(r.drive?.id==="outside"||r.path===claim.relativePath)));
 x=f();x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical({...claim,eligible:false})});ok("held preview row reserves destination",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath));
 x=f();x.rows.other=r("other","outside","root",D);x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim,[{...claim,sourceId:"other",relativePath:"小說/Existing/outside.txt"}])});ok("two logical claims with same native stem cannot pair",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path.includes("/outside.")));
 const reserved=(claims,pin=hash("reservation"),ancestors=[])=>({status:"LEGACY_RESERVATIONS_PRIVATE_ONLY",workspaceRootId:"novels",pin,ancestors,claims});
 x=f();x.tree.tree.push(file(claim.relativePath));p=x.run({legacyReservations:reserved([{sourceId:"outside",paths:[claim.relativePath]}])});
 ok("unapproved bulk association reservation blocks duplicate Git import",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath)&&p.legacyReservationPin===hash("reservation"));
 x=f();x.rows.copy=r("copy","outside","old",D);x.tree.tree.push(file(claim.relativePath));p=x.run({legacyReservations:reserved([{sourceId:"outside",paths:[claim.relativePath]}])});
 ok("physical different ID cannot take reserved original path",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath));
 x=f();x.tree.tree.push(file(claim.relativePath));p=x.run({logicalIndex:logical(claim),legacyReservations:reserved([{sourceId:"outside",paths:[claim.relativePath]}])});
 ok("same original approved logical read still pairs under reservation",x.rowsOf(p).some(r=>r.logicalOriginal&&r.drive.id==="outside"));
 p=x.run({logicalIndex:logical(claim),legacyReservations:reserved([{sourceId:"outside",paths:[claim.relativePath]},{sourceId:"other",paths:[claim.relativePath]}])});
 ok("other unresolved original prevents approved logical path from bypassing collision",!x.rowsOf(p).some(r=>r.kind!=="REVIEW"&&r.path===claim.relativePath));
 const objects=new Map(),heads=new Map();let seq=0,writes=0,guard=true;const storage={digest:hash,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>{heads.set(k,v);writes++;},put:(scope,raw)=>{const k="j"+(++seq);objects.set(k,raw);return k;},get:k=>objects.get(k)};
 x=f();p=x.run();ok("private catalog persist and reentry",publishV6WorkspacePairPlan(S,storage,p,()=>guard).status==="WORKSPACE_PAIR_PLAN_SAVED"&&publishV6WorkspacePairPlan(S,storage,p,()=>guard).status==="WORKSPACE_PAIR_PLAN_CURRENT"&&writes===1);
 x.rows.doc.version="2";next=x.run();guard=false;ok("changed pin prevents catalog pointer update",publishV6WorkspacePairPlan(S,storage,next,()=>guard).status==="WORKSPACE_PAIR_INPUT_CHANGED"&&writes===1);
 guard=true;ok("incremental private catalog uses prior metadata",publishV6WorkspacePairPlan(S,storage,next,()=>guard).delta.changed===1&&writes===2);
 x=f();p=x.run({logicalIndex:logical(claim)});publishV6WorkspacePairPlan(S,storage,p,()=>true);ok("revoked index cannot silently withdraw reservations",publishV6WorkspacePairPlan(S,storage,x.run(),()=>true).status==="WORKSPACE_LOGICAL_INDEX_WITHDRAWAL_REVIEW");
 a.push(...testV6WorkspaceLogicalIndex(S),...testV6WorkspaceLegacyAssociation(S),...testV6WorkspaceLegacyAssociationPersistence(S),...testV6WorkspaceLiteralPairEvidence(S));return a;
}

// Real sharded storage reconstruction: verify the exact approved preview,
// not a manually asserted route list. Held claims remain in the index.
function testV6WorkspaceLogicalIndex(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},C=S.canonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},heads=new Map(),objects=new Map(),props=new Map();let seq=0,active=true;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="logical"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)},writer="writer",policy={writerId:writer,routingOnly:true,workspaceId:"ws",writeRootId:"novels",defaultNativeExtension:"md"},seal=b=>({...b,seal:digest(C(b))});
 const rg=seal({schema:1,kind:"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1",ownerApproved:true,writerId:writer,planSeal:digest("raw")}),ng=seal({schema:1,kind:"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1",ownerApproved:true,writerId:writer,planSeal:digest("native")});
 const coverageScope="v6_legacy_coverage_"+digest(C([rg.planSeal,ng.planSeal]));S.build(storage,coverageScope).transaction(null,()=>({schema:1,scope:coverageScope,revision:0,rows:{},receipts:{}}));
 const coveragePin=digest(C(storage.head(coverageScope))),e={sourceId:"old",sourceParentId:"root",destinationParentId:"p",relativePath:"小說/P/a.md",coverageRowSha256:digest("coverage")},e2={...e,sourceId:"held",relativePath:"小說/P/b.md"},plan=seal({schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:"novels",coveragePin,entries:[e,e2]}),grant=seal({schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_GRANT_V1",ownerApproved:true,writerId:writer,planSeal:plan.seal,coveragePin,policySha256:digest(C(policy))});
 const scope="v6_native_relocation_plan_"+plan.seal,anchorScope="v6_workspace_logical_index_anchor",anchorStore=S.build(storage,anchorScope),preview=S.build(storage,scope);
 anchorStore.transaction(null,()=>({schema:1,scope:anchorScope,revision:0,planSeal:plan.seal,coveragePin,workspaceRootId:"novels",rows:{},receipts:{}}));
 const r={index:0,entryPin:digest(C(e)),...e,classification:"KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN",before:{sourceId:"old",parentId:"root",name:"a",version:"1",metadataSha256:digest("meta"),aclSha256:digest("acl"),ancestrySha256:digest("source")},destinationAncestrySha256:digest("dest"),routeSha256:digest("route"),originalIdMustRemain:true,originalHistoryVerified:false,logicalIndexOnly:true},r2={...e2,index:1,entryPin:digest(C(e2)),classification:"COVERAGE_OR_ROUTE_REVIEW",before:null,destinationAncestrySha256:null,routeSha256:null,originalIdMustRemain:true,originalHistoryVerified:false,logicalIndexOnly:false},k=digest(C([plan.seal,0,e.sourceId])),k2=digest(C([plan.seal,1,e2.sourceId]));
 const get=()=>v6WorkspaceLogicalIndex(S,{...storage,current:()=>active},grant,rg,ng,policy,writer);
 preview.transaction(null,()=>({schema:1,scope,revision:0,planSeal:plan.seal,coveragePin,total:2,cursor:1,counts:{KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN:1},rows:{[k]:r},receipts:{}}));
 ok("incomplete preview cannot route originals or imply missing files",get().reason==="LOGICAL_INDEX_PREVIEW_INCOMPLETE");
 preview.transactionKeys(0,[k2],t=>({...t,revision:1,cursor:2,counts:{KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN:1,COVERAGE_OR_ROUTE_REVIEW:1},rows:{...t.rows,[k2]:r2}}));
 const index=get();ok("complete private journal reconstructs sealed plan including held reservations",index.status==="LOGICAL_INDEX_PRIVATE_ONLY"&&index.claims.length===2&&index.claims.find(c=>c.sourceId==="old").eligible&&!index.claims.find(c=>c.sourceId==="held").eligible);
 const keys=["NOVEL_V6_NATIVE_RELOCATION_PREVIEW_GRANT","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT"];[grant,rg,ng].forEach((v,i)=>props.set(keys[i],JSON.stringify(v)));
 const ctx=pin=>v6WorkspaceLogicalIndexContext(S,storage,{getProperty:k=>props.get(k)||null},policy,writer,()=>active,pin);
 const live=ctx();ok("actual index context pins journal and owner controls",live.status==="LOGICAL_INDEX_PRIVATE_ONLY"&&live.current());
 props.delete(keys[0]);ok("revoked grant blocked even before first pair catalog",ctx().reason==="LOGICAL_INDEX_GRANT_WITHDRAWN"&&!live.current());props.set(keys[0],JSON.stringify(grant));
 ok("different completed index pin cannot silently replace known reservations",ctx(digest("other")).reason==="LOGICAL_INDEX_REPLACEMENT_REVIEW");
 const c=index.claims.find(c=>c.sourceId==="old"),m={id:"old",name:"a",version:"2",mime:"application/vnd.google-apps.document",parents:["root"],ownedByMe:true,shared:false,trashed:false,canDownload:true},io={meta:()=>({...m}),acl:()=>({complete:true,ownerOnly:true,sha256:c.before.aclSha256}),derived:()=>false,current:()=>active},reader={folder:id=>({ancestrySha256:id==="root"?c.before.ancestrySha256:c.destinationAncestrySha256}),route:()=>({verified:true,sha256:c.routeSha256}),destinationAbsent:()=>true};
 ok("new source version may be read after exact identity ACL and ancestry proof",v6WorkspaceLogicalOriginalCurrent(S,io,reader,c,"2","novels")?.version==="2");
 m.parents=["elsewhere"];ok("moved original cannot be silently relabeled",!v6WorkspaceLogicalOriginalCurrent(S,io,reader,c,"2","novels"));m.parents=["root"];reader.destinationAbsent=()=>false;ok("new physical target blocks original read before export",!v6WorkspaceLogicalOriginalCurrent(S,io,reader,c,"2","novels"));reader.destinationAbsent=()=>true;
 io.acl=()=>({complete:true,ownerOnly:true,sha256:digest("different owner")});ok("ACL identity drift holds even if still owner-only",!v6WorkspaceLogicalOriginalCurrent(S,io,reader,c,"2","novels"));
 // Reconstruct an extended plan with a retained held claim and new row.
 const e3={...e,sourceId:"new",relativePath:"小說/P/c.md"},nextPlan=seal({schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:"novels",coveragePin,entries:[e,e2,e3]}),nextGrant=seal({schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_GRANT_V1",ownerApproved:true,writerId:writer,planSeal:nextPlan.seal,coveragePin,policySha256:digest(C(policy))}),nextScope="v6_native_relocation_plan_"+nextPlan.seal;
 const nextRows={};[r,r2,{...r2,...e3,index:2,entryPin:digest(C(e3))}].forEach((v,i)=>nextRows[digest(C([nextPlan.seal,i,v.sourceId]))]=v);
 S.build(storage,nextScope).transaction(null,()=>({schema:1,scope:nextScope,revision:0,planSeal:nextPlan.seal,coveragePin,total:3,cursor:3,counts:{KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN:1,COVERAGE_OR_ROUTE_REVIEW:2},rows:nextRows,receipts:{}}));
 const nextPin=digest(C(storage.head(nextScope))),lineage=[{indexPin:index.pin,planSeal:plan.seal,coveragePin,entryCount:2,grantSeal:digest("extension grant"),nextPlanSeal:nextPlan.seal,nextIndexPin:nextPin}];
 anchorStore.transaction(0,t=>({...t,revision:1,pendingExtension:{previousIndexPin:index.pin,nextPlanSeal:nextPlan.seal}}));
 ok("pending extension blocks both old and new grants before completion",ctx(index.pin).reason==="LOGICAL_INDEX_EXTENSION_PENDING"&&!live.current());
 props.set(keys[0],JSON.stringify(nextGrant));ok("new grant cannot activate while predecessor transition pending",ctx(index.pin).reason==="LOGICAL_INDEX_EXTENSION_PENDING");
 anchorStore.transaction(1,t=>{const {pendingExtension,...rest}=t;return {...rest,revision:2,planSeal:nextPlan.seal,ancestors:lineage};});
 const extended=ctx(index.pin);ok("lagging pair catalog accepts independently read predecessor and full retained claims",extended.status==="LOGICAL_INDEX_PRIVATE_ONLY"&&extended.index.pin===nextPin&&extended.index.ancestors.includes(index.pin)&&extended.index.claims.length===3&&extended.current());
 ok("previous held claim survives index extension",extended.index.claims.some(x=>x.sourceId==="held"&&!x.eligible));
 preview.transactionKeys(1,[k],t=>({...t,revision:2,rows:{...t.rows,[k]:{...r,relativePath:"小說/P/changed.md"}}}));
 ok("tampered journal entry cannot reconstruct approved plan",get().status==="HOLD"&&!live.current());
 ok("changed historical predecessor blocks lagging catalog and invalidates read guard",ctx(index.pin).reason==="LOGICAL_INDEX_LINEAGE_REVIEW"&&!extended.current());
 return out;
}

function testV6WorkspaceLegacyAssociation(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},C=S.canonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",H=digest("h"),G="a".repeat(40),path="小說/P/章節.txt";
 let active=true,now=1000;
 const io={digest,now:()=>now,current:()=>active},empty=()=>({schema:1,repo:"Secileya/Novel",controlFolder:"control",files:{},watch:{},routes:{},candidates:{},reversePending:{},errors:{},discovery:{complete:false,queue:[{}]}}),route=(p=path)=>({path:p,reviewed:true,purpose:"Verified active native source",managedParent:"old",export:"text/plain"});
 const properties={NOVEL_REVERSE_MAPPINGS:JSON.stringify({doc:route()}),NOVEL_REVERSE_ROOTS:null},principal=props=>v6WorkspacePrincipalObservation(S,{...io,writerId:()=>"oldwriter",principal:()=>"fixture@example.invalid",triggers:()=>[],scriptProperties:()=>Object.fromEntries(Object.entries(props).filter(([,v])=>v!==null)),userProperties:()=>({}),lock:f=>f()},"oldwriter",H),pr=principal(properties);
 const controls=v6WorkspaceLegacyAssociationControls(S,io,pr,properties);
 ok("actual principal commits exact raw mappings and explicit absent roots",controls?.mappings.doc.path===path&&controls.roots.length===0);
 ok("modified reverse mappings cannot pass original property commitment",!v6WorkspaceLegacyAssociationControls(S,io,pr,{...properties,NOVEL_REVERSE_MAPPINGS:"{}"}));
 ok("missing property is distinct from absent property",!v6WorkspaceLegacyAssociationControls(S,io,pr,{NOVEL_REVERSE_MAPPINGS:properties.NOVEL_REVERSE_MAPPINGS}));
 const rootProps={NOVEL_REVERSE_MAPPINGS:null,NOVEL_REVERSE_ROOTS:JSON.stringify([{folderId:"old",prefix:"小說/P/",reviewed:true,purpose:"Private original root",nativeText:true}])};
 const rootControls=v6WorkspaceLegacyAssociationControls(S,io,principal(rootProps),rootProps);
 ok("reviewed native root requires exact property commitment",rootControls?.roots.length===1);
 now=121001;ok("stale principal cannot seed bulk associations",!v6WorkspaceLegacyAssociationControls(S,io,pr,properties));now=1000;
 function fixture(){
  const state=empty();state.routes.doc=route();state.files[path]={id:"doc",gitSha:G};state.watch.doc={path,verified:true};state.candidates.doc={id:"doc",logicalPath:"untrusted/relative",mime:D};state.reversePending.doc=true;
  const mk=(id,name,parent,mime=F)=>({id,name,parents:[parent],mime,version:"1",epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false}}),rows={ws:mk("ws","Novel_小說工作區","root"),novels:mk("novels","小說","ws"),p:mk("p","P","novels"),old:mk("old","Legacy","root"),doc:mk("doc","章節","old",D)},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,revision:1,epoch:"e",rows},observed:{inventoryRevision:1,epoch:"e"},binding:{rootId:"root"}},census={objects:[{id:"doc",reasons:["REVERSE_ROUTE"],recordedVersions:["1"]}],holds:[]},coverage={pin:H,censusSha256:digest(C(census)),rows:{doc:{index:0,itemPin:digest(C(census.objects[0])),classification:"NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID",sourceVersion:"1",originalIdMustRemain:true,originalHistoryVerified:false}}},policy={workspaceId:"ws",writeRootId:"novels",sourceParentIds:["old"],excludedIds:[]};
  const f={state,rows,snapshot,census,coverage,policy,controls:{mappings:{},roots:[],principalSeal:H,propertiesSha256:H}};f.run=()=>v6WorkspaceBuildLegacyAssociationProposal(S,io,state,f.controls,snapshot,census,coverage,policy);return f;
 }
 let f=fixture(),p=f.run();ok("reviewed native route joins exact coverage and actual destination without moving original",p.draft.entries.length===1&&p.draft.entries[0].sourceId==="doc"&&p.draft.entries[0].sourceParentId==="old"&&p.draft.entries[0].destinationParentId==="p"&&p.draft.entries[0].coverageRowSha256===digest(C(f.coverage.rows.doc))&&p.rows[0].flags.includes("LEGACY_PENDING")&&p.draft.ownerApproved===false&&p.sourceWrites===0);
 delete f.state.routes.doc;p=f.run();ok("byte equality file mapping and watch are hints, not original route",p.draft.entries.length===0&&p.counts.UNMAPPED_NATIVE_ORIGINAL_REVIEW===1&&p.rows[0].reservationRequired);
 f.controls=controls;p=f.run();ok("reviewed exact property mapping supplies association without per-file manual discovery",p.draft.entries.length===1);
 f.controls=rootControls;p=f.run();ok("reviewed root expands exact native descendant without filename-only matching",p.draft.entries.length===1);
 f=fixture();f.state.candidates.doc.path="小說/P/另一份.txt";p=f.run();ok("conflicting recorded paths remain explicit reservations",p.draft.entries.length===0&&p.counts.MULTIPLE_PATHS_REVIEW===1&&p.rows[0].paths.length===2);
 f=fixture();f.state.watch.doc.aliasOnly=true;p=f.run();ok("alias-only native is not treated as new original",p.draft.entries.length===0&&p.counts.NONCURRENT_OR_ARTIFACT_REVIEW===1&&p.rows[0].reservationRequired);
 f=fixture();f.state.watch.doc.retired=true;ok("retired original remains held",f.run().counts.NONCURRENT_OR_ARTIFACT_REVIEW===1);
 f=fixture();f.rows.doc.version="2";ok("new unpreserved version cannot inherit stale coverage",f.run().counts.COVERAGE_OR_VERSION_REVIEW===1);
 f=fixture();f.rows.old.originMeta.shared=true;ok("shared source ancestor held",f.run().counts.ORIGINAL_ACCESS_OR_ANCESTRY_REVIEW===1);
 f=fixture();f.rows.doc.originMeta.tags={novelV6Writer:"copy"};p=f.run();ok("technical copies excluded without releasing real source reservations",p.counts.NONCURRENT_OR_ARTIFACT_REVIEW===1&&!p.rows[0].reservationRequired);
 f=fixture();f.rows.copy={...f.rows.doc,id:"copy",name:"章節.md",parents:["p"]};ok("alternate native representation destination collision held",f.run().counts.DESTINATION_COLLISION_REVIEW===1);
 f=fixture();f.rows.other={...f.rows.doc,id:"other"};f.state.routes.other=route();p=f.run();ok("two original IDs claiming one logical path cannot choose winner",p.draft.entries.length===0&&p.counts.MULTIPLE_ORIGINALS_FOR_PATH_REVIEW===1);
 f=fixture();f.rows.untracked={...f.rows.doc,id:"untracked",name:"其他"};p=f.run();ok("state-external native source remains visible without invented route",p.rows.some(x=>x.sourceId==="untracked"&&x.status==="UNMAPPED_NATIVE_ORIGINAL_REVIEW"));
 f=fixture();f.snapshot.ledger.complete=false;ok("incomplete full inventory cannot generate proposal",f.run().status==="LEGACY_ASSOCIATION_HOLD");
 f=fixture();f.state.routes.doc={...route(),allowMain:false,inboxId:"inbox"};ok("staged intake does not become direct original route",f.run().counts.NONCURRENT_OR_ARTIFACT_REVIEW===1);
 f=fixture();f.policy.sourceParentIds=[];ok("unapproved original parent retained for review",f.run().counts.SOURCE_PARENT_NOT_APPROVED_REVIEW===1);
 f=fixture();f.rows.p.name="p";ok("destination case mismatch does not infer folder",f.run().counts.DESTINATION_FOLDER_REVIEW===1);
 return out;
}

function testV6WorkspaceLegacyAssociationPersistence(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},H=digest("h"),p="小說/P/a.txt",p2="小說/P/b.md",heads=new Map(),objects=new Map();let seq=0,active=true;
 const io={digest,current:()=>active,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="draft"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)},entry={sourceId:"doc",sourceParentId:"old",destinationParentId:"parent",relativePath:p,coverageRowSha256:H},r={sourceId:"doc",status:"ASSOCIATION_READY_PRIVATE_PREVIEW",paths:[p],flags:[],reviewed:[],entry,reservationRequired:true},hold={sourceId:"held",status:"MULTIPLE_PATHS_REVIEW",paths:[p2],flags:[],reviewed:[],entry:null,reservationRequired:true},draft={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:false,workspaceRootId:"novels",coveragePin:H,entries:[entry]},proposal={status:"LEGACY_ASSOCIATION_PRIVATE_PROPOSAL",inventoryRevision:1,inventoryEpoch:"e",coveragePin:H,principalSeal:H,propertiesSha256:H,counts:{ASSOCIATION_READY_PRIVATE_PREVIEW:1,MULTIPLE_PATHS_REVIEW:1},rows:[r,hold],draft,approvalBodySha256:digest(C({...draft,ownerApproved:true}))},input={stateSha256:H,stateBytesSha256:H,stateComponentSeal:H,policySha256:H};
 let q=v6WorkspacePersistLegacyAssociation(S,io,proposal,input);ok("private sharded proposal and cumulative reservations persisted and exact readback",q.status==="LEGACY_ASSOCIATION_PRIVATE_PROPOSAL_SAVED"&&q.entryCount===1&&q.reservedOriginals===2&&v6WorkspaceLegacyAssociationDraftReadback(S,io,q.scope,q.proposalPin).draft.ownerApproved===false);
 const first=q,ctx=()=>v6WorkspaceLegacyReservationContext(S,io,()=>active,"novels",first.reservationPin);
 const again=v6WorkspacePersistLegacyAssociation(S,io,proposal,{...input,stateComponentSeal:digest("fresh readback")});ok("same inputs with fresh observation seal reuse immutable proposal and reservation",again.proposalPin===q.proposalPin&&again.reservationPin===q.reservationPin);
 const a=v6WorkspaceLegacyAssociationReservations(S,io,"novels",digest("new"),[{sourceId:"doc",paths:["小說/P/renamed.txt"]},{sourceId:"new",paths:["小說/P/c.md"]}]);ok("later proposal adds paths and IDs without releasing old uncertain reservations",a.status==="LEGACY_RESERVATIONS_SAVED"&&ctx().index.claims.length===3&&ctx().index.claims.find(x=>x.sourceId==="doc").paths.includes(p)&&ctx().index.claims.find(x=>x.sourceId==="held").paths.includes(p2));
 ok("old catalog reservation pointer remains in monotonic lineage",ctx().index.ancestors.includes(first.reservationPin));
 const logical={status:"NO_LOGICAL_INDEX",current:()=>active,index:null},fence=createV6WorkspaceLogicalAuthorFence(logical,ctx());
 ok("previous queued create at ambiguous native alternate and old source ID remain fenced",!fence({path:"小說/P/a.md",drive:{state:"ABSENT"}})&&!fence({path:"小說/P/x.md",drive:{id:"held"}})&&fence({path:"小說/P/unrelated.md",drive:{id:"unrelated"}}));
 ok("unapproved root replacement cannot erase reservations",v6WorkspaceLegacyAssociationReservations(S,io,"other",H,[]).status==="LEGACY_RESERVATION_ROOT_REVIEW");
 heads.delete("v6_workspace_legacy_association_reservations");ok("deleted reservation pointer cannot be mistaken for an empty index",ctx().status==="HOLD"&&!fence({path:"小說/P/unrelated.md",drive:{id:"unrelated"}}));
 return out;
}

/* Complete census of the sealed synthetic subtree ONLY. Never represents
 * the user inventory or full repository tree. Uses the same route planner,
 * but has a distinct private scope which cannot publish a production plan.
 */
function v6WorkspaceLiteralPairEvidence(S,io,b,grant,sp,lane=null){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),sha=x=>/^[a-f0-9]{40}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>io.digest(C(x)),F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",out=(status,extra={})=>({status,overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,publicationAuthorized:false,activated:false,...extra});
 const layout=grant?.layout,files=grant?.fixtures,run=b?.ref?.match(/^validation\/novel-v6-workspace-([a-z0-9-]{1,60})$/)?.[1],root=io.root;
 if(!io.current()||!run||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||b.repository!=="Secileya/Novel"||!H(b.fixtureSeal)||C(grant.binding)!==C(b)||grant.ownerApproved!==true||grant.schema!==2||!Array.isArray(layout)||layout.length!==3||!Array.isArray(files)||files.length!==1||hash({layout,fixtures:files})!==b.fixtureSeal||layout[0].id!==b.rootId||layout.some((x,i)=>x.name!==["V6_WORKSPACE_FIXTURE_"+run,"小說","測試"][i])||sp.path!=="小說/測試/V6-fixture-"+run+".txt"||sp.profile!=="DOC_TEXT_V1"||files[0].path!==sp.path||files[0].profile!==sp.profile||files[0].name!==sp.path.split("/").pop().slice(0,-4)||!id(root)||new Set([root,...layout.map(x=>x.id),files[0].documentId]).size!==5)return out("W4_LITERAL_PAIR_SCOPE_REQUIRED");
 if(lane!==null&&(!["METADATA","DISCOVERY","READING","EXCEPTION"].includes(lane)||!run.startsWith("w4a-")))return out("W4_LITERAL_READ_LANE_SCOPE_REQUIRED");
 const reviewOnly=io.reviewOnly===true,reviewEvidence=[];
 const file=files[0],all=[...layout,{id:file.documentId,name:file.name}],guard=()=>io.current()&&io.verify(sp).documentId===file.documentId;
 function captureDrive(){
  if(!guard())throw Error("W4_LITERAL_PAIR_FENCE");
  const rows={},parents=[root,...layout.map(x=>x.id)];
  for(let i=0;i<all.length;i++){
   const x=all[i],m=io.meta(x.id),parent=parents[i];
   if(!id(x.id)||m?.id!==x.id||m.name!==x.name||m.mime!==(i===3?D:F)||C(m.parents)!==C([parent])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!io.ownerOnly(x.id)||!/^\d{1,40}$/.test(m.version||""))throw Error("W4_LITERAL_PAIR_METADATA");
   if(i>0){const q=io.list(parent);if(q?.complete!==true||q.items?.length!==1||q.items[0].id!==x.id||q.items[0].name!==x.name||q.items[0].version!==m.version)throw Error("W4_LITERAL_PAIR_CLOSURE");}
   rows[x.id]={id:x.id,name:m.name,mime:m.mime,parents:m.parents,version:m.version,epoch:"W4_LITERAL",originMeta:{ownedByMe:m.ownedByMe,shared:m.shared,trashed:m.trashed}};
  }
  if(!guard())throw Error("W4_LITERAL_PAIR_FENCE");
  return rows;
 }
 // Fixture-scoped heads and append-only snapshot keys; no global census.
 function laneStore(kind){
  const scope="v6_w4a_"+kind.toLowerCase(),ns=scope+"_"+hash([kind,b.fixtureSeal]),st=io.storage;
  const check=k=>{if(k!==scope||!io.current())throw Error("W4_LITERAL_READ_LANE_FENCE");};
  return {scope,store:S.build({digest:io.digest,lock:fn=>{check(scope);return st.lock(fn);},head:k=>{check(k);return st.head(ns);},setHead:(k,v)=>{check(k);return st.setHead(ns,v);},put:(k,v)=>{check(k);return st.put(ns,v);},get:k=>{check(scope);return st.get(k);}},scope)};
 }
 function metadataRow(rows){
  const proof={schema:1,scope:"W4A_LITERAL_DRIVE_SUBTREE",fixtureSeal:b.fixtureSeal,inputSha256:hash(rows),driveRows:4,fullInventoryVerified:false};
  return {rows,receipt:{...proof,seal:hash(proof)}};
 }
 function append(kind,key,row,validate){
  const {scope,store}=laneStore(kind),old=store.loadKeys([key]),previous=old?.state.rows[key];
  if(old&&old.state.fixtureSeal!==b.fixtureSeal)throw Error("W4_LITERAL_READ_LANE_SCOPE");
  if(previous!==undefined&&C(previous)!==C(row))throw Error("W4_LITERAL_READ_LANE_PRIOR_CHANGED");
  if(!validate())return false;
  if(reviewOnly){if(!old||previous===undefined)return false;const again=store.loadKeys([key]);if(!again||C(again.ptr)!==C(old.ptr)||C(again.state.rows[key])!==C(row)||!validate())return false;reviewEvidence.push(hash([kind,key,old.ptr,row]));return true;}
  if(!old)store.transaction(null,()=>({schema:1,scope,revision:0,fixtureSeal:b.fixtureSeal,rows:{[key]:row},receipts:{}}));
  else if(previous===undefined)store.transactionKeys(old.state.revision,[key],state=>{if(state.fixtureSeal!==b.fixtureSeal)throw Error("W4_LITERAL_READ_LANE_SCOPE");return {...state,revision:state.revision+1,rows:{...state.rows,[key]:row}};});
  const saved=store.loadKeys([key]);
  if(saved?.state.fixtureSeal!==b.fixtureSeal||C(saved.state.rows[key])!==C(row))throw Error("W4_LITERAL_READ_LANE_READBACK");
  return validate();
 }
 if(lane==="METADATA"){
  const rows=captureDrive(),row=metadataRow(rows),key=hash(["METADATA",b.fixtureSeal,rows]);
  if(!append(lane,key,row,()=>C(captureDrive())===C(rows)))return out("W4_LITERAL_METADATA_CHANGED_REVIEW");
  return out("W4_LITERAL_METADATA_WITNESS_VERIFIED",{driveRows:4,fullInventoryVerified:false,unifiedProductionTransportVerified:false,...(reviewOnly?{artifactSha256:hash(reviewEvidence)}:{})});
 }
 function capture(){
  const rows=captureDrive();
  const commit=io.head(),c=io.get("/git/commits/"+commit);if(!sha(commit)||c?.sha!==commit||!sha(c.tree?.sha))throw Error("W4_LITERAL_PAIR_COMMIT");
  function tree(k){const t=io.get("/git/trees/"+k);if(t?.sha!==k||t.truncated!==false||!Array.isArray(t.tree)||new Set(t.tree.map(x=>x.path.normalize("NFC").toLowerCase())).size!==t.tree.length)throw Error("W4_LITERAL_PAIR_GIT_TREE");return t.tree;}
  function folder(entries,n){const a=entries.filter(x=>x.path.normalize("NFC").toLowerCase()===n.normalize("NFC").toLowerCase());if(a.length>1||a.length===1&&(a[0].path!==n||a[0].type!=="tree"||a[0].mode!=="040000"||!sha(a[0].sha)))throw Error("W4_LITERAL_PAIR_GIT_ANCESTOR");return a[0]||null;}
  const top=folder(tree(c.tree.sha),"小說");if(!top)throw Error("W4_LITERAL_PAIR_GIT_NOVELS_REQUIRED");
  const sub=folder(tree(top.sha),"測試"),entries=[{...top,path:"小說"}];
  if(sub){entries.push({...sub,path:"小說/測試"});const kids=tree(sub.sha);if(kids.length!==1||kids[0].path!==sp.path.split("/").pop()||kids[0].type!=="blob"||kids[0].mode!=="100644"||!sha(kids[0].sha)||!Number.isSafeInteger(kids[0].size)||kids[0].size<0)throw Error("W4_LITERAL_PAIR_GIT_CLOSURE");entries.push({...kids[0],path:sp.path});}
  const evidence={scope:"W4_LITERAL_SUBTREE",rows,commit,rootTree:c.tree.sha,subtree:sub?.sha||null,entries};
  if(!guard()||io.head()!==commit)throw Error("W4_LITERAL_PAIR_CHANGED");return evidence;
 }
 const input=capture(),epoch="W4_LITERAL",revision=1,boundary={kind:"W4_LITERAL_SUBTREE",fixtureSeal:b.fixtureSeal,workspaceName:layout[0].name,workspaceId:layout[0].id,writeRootId:layout[1].id},snapshot={ledger:{scope:boundary.kind,phase:"LIVE",complete:true,epoch,revision,rows:input.rows},observed:{inventoryRevision:revision,epoch},binding:{rootId:root,fixtureSeal:b.fixtureSeal}},tree={sha:input.rootTree,subtree:input.subtree,entries:input.entries},plan=v6WorkspacePairPlanInternal(S,io,snapshot,tree,input.commit,{workspaceId:layout[0].id,writeRootId:layout[1].id,defaultNativeExtension:"txt"},boundary),rows=Object.values(plan.rows||{});
 if(plan.status!=="W4_LITERAL_PAIR_PLAN_PRIVATE_ONLY"||plan.fullInventoryVerified!==false||rows.length!==1||rows[0].path!==sp.path||rows[0].drive?.id!==file.documentId||rows[0].kind!==(input.subtree?"COMPARE_PINNED_BYTES":"DRIVE_NEW_CANDIDATE")||rows[0].profile!==sp.profile||C(capture())!==C(input))return out("W4_LITERAL_PAIR_PLAN_REVIEW");
 if(["DISCOVERY","READING","EXCEPTION"].includes(lane)){
  const key=hash(["METADATA",b.fixtureSeal,input.rows]),saved=laneStore("METADATA").store.loadKeys([key]);
  if(!saved||saved.state.fixtureSeal!==b.fixtureSeal||saved.state.rows[key]===undefined)return out("W4_LITERAL_DISCOVERY_METADATA_REQUIRED");
  if(C(saved.state.rows[key])!==C(metadataRow(input.rows)))throw Error("W4_LITERAL_DISCOVERY_METADATA_READBACK");
 }
 const proof={schema:1,scope:"W4_LITERAL_SUBTREE",fixtureSeal:b.fixtureSeal,inputSha256:hash(input),planSha256:hash(plan),gitCommit:input.commit,gitRoot:input.rootTree,gitSubtree:input.subtree,driveRows:4,gitEntries:input.entries.length,kind:rows[0].kind,fullInventoryVerified:false},receipt={...proof,seal:hash(proof)};
 if(lane==="DISCOVERY"){
  if(!append(lane,hash(["DISCOVERY",b.fixtureSeal,input]),{input,plan,receipt},()=>C(capture())===C(input)))return out("W4_LITERAL_DISCOVERY_CHANGED_REVIEW");
  return out("W4_LITERAL_DISCOVERY_WITNESS_VERIFIED",{paired:1,driveRows:4,gitEntries:proof.gitEntries,fullInventoryVerified:false,unifiedProductionTransportVerified:false,...(reviewOnly?{artifactSha256:hash(reviewEvidence)}:{})});
 }
 if(["READING","EXCEPTION"].includes(lane)){
  const dk=hash(["DISCOVERY",b.fixtureSeal,input]),prior=laneStore("DISCOVERY").store.loadKeys([dk]);
  if(!prior||prior.state.fixtureSeal!==b.fixtureSeal||prior.state.rows[dk]===undefined)return out("W4_LITERAL_"+lane+"_DISCOVERY_REQUIRED");
  if(C(prior.state.rows[dk])!==C({input,plan,receipt}))throw Error("W4_LITERAL_DISCOVERY_READBACK");
  const current=()=>guard()&&io.head()===input.commit&&C(captureDrive())===C(input.rows);
  if(lane==="READING"){
   if(!input.subtree)return out("W4_LITERAL_READING_SOURCE_ABSENT");
   const entry=input.entries.find(x=>x.path===sp.path);
   if(!entry||entry.size>4096||!current())return out("W4_LITERAL_READING_SOURCE_REVIEW");
   const source=io.git.capturePinnedSource(input.commit,sp.path,sp.mime);
   if(!source||source.branch!==b.ref||source.commit!==input.commit||source.path!==sp.path||source.blob!==entry.sha||source.mode!==entry.mode||source.bytes!==entry.size||!io.allowedDigest(source.sha256))return out("W4_LITERAL_READING_SOURCE_REVIEW");
   const bytes=io.git.readPinnedGit(source).bytes;
   if(!bytes||bytes.length!==source.bytes||io.digestBytes(bytes)!==source.sha256||!current())return out("W4_LITERAL_READING_SOURCE_REVIEW");
   // The literal fixture allows only exact UTF-8 source strings; do not
   // render unknown bytes or dereference any path outside the sealed leaf.
   const raw=io.texts.find(t=>io.digestBytes(io.encode(t))===source.sha256&&io.encode(t).length===bytes.length&&io.encode(t).every((v,i)=>(v&255)===(bytes[i]&255)));
   if(typeof raw!=="string")return out("W4_LITERAL_READING_SOURCE_REVIEW");
   const R=createV6GithubReading(),rendered=R.render(raw,{sourcePath:sp.path,sourceBlob:source.blob,sourceSha256:source.sha256,kind:"chapter"}),edition=R.paginate(rendered,hash(["W4A_READING",source]),io.encode);
   if(rendered.authority!=="DERIVED_ONLY"||edition.entry.path!==R.targetPath(sp.path)||edition.entry.path===sp.path||edition.parts.length!==0)return out("W4_LITERAL_READING_RENDER_REVIEW");
   // Private checkpoint stores the actual generated bytes, not a public
   // Git path or a writable source association. No claim of browser/cloud.
   const body={schema:1,fixtureSeal:b.fixtureSeal,discoverySeal:receipt.seal,source,revision:R.REV,authority:"DERIVED_ONLY",entry:edition.entry,entrySha256:io.digestBytes(io.encode(edition.entry.markdown)),renderVerified:false,publicationAuthorized:false};
   if(!append(lane,hash(["READING",b.fixtureSeal,input,R.REV]),{...body,seal:hash(body)},current))return out("W4_LITERAL_READING_CHANGED_REVIEW");
   return out("W4_LITERAL_READING_WITNESS_VERIFIED",{sourceBytes:source.bytes,derivativeBytes:io.encode(edition.entry.markdown).length,authority:"DERIVED_ONLY",renderVerified:false,unifiedProductionTransportVerified:false,...(reviewOnly?{artifactSha256:hash(reviewEvidence)}:{})});
  }
  const d=rows[0].drive,ctx={pin:hash(["W4A_EXCEPTION",b.fixtureSeal,input]),groups:[],directFresh:true,direct:{[d.id]:d}};
  // Reuse the real classifier on only the four owner-sealed metadata rows.
  // The internal observation label is a classifier input, not a user census.
  const dispositions=Object.values(input.rows).map(m=>v6WorkspaceExceptionRow(S,ctx,null,{id:m.id,observations:[{scope:"inventory_user",observed:true,version:m.version,name:m.name,mime:m.mime,parents:m.parents,driveId:null,shortcut:null,originMeta:m.originMeta}]},root));
  if(dispositions.length!==4||dispositions.filter(x=>x.disposition==="FOLDER_METADATA").length!==3||dispositions.filter(x=>x.disposition==="DIRECT_PAIR_METADATA_HINT").length!==1||dispositions.some(x=>x.publicationAuthorized||x.contentReadAuthorized||x.deletionAuthorized))return out("W4_LITERAL_EXCEPTION_CLASSIFICATION_REVIEW");
  const body={schema:1,scope:"W4A_LITERAL_SUBTREE_ONLY",fixtureSeal:b.fixtureSeal,discoverySeal:receipt.seal,rows:dispositions,fullInventoryVerified:false,sourceWrites:0};
  if(!append(lane,hash(["EXCEPTION",b.fixtureSeal,input]),{...body,seal:hash(body)},current))return out("W4_LITERAL_EXCEPTION_CHANGED_REVIEW");
  return out("W4_LITERAL_EXCEPTION_WITNESS_VERIFIED",{classified:4,fullInventoryVerified:false,sourceWrites:0,unifiedProductionTransportVerified:false,...(reviewOnly?{artifactSha256:hash(reviewEvidence)}:{})});
 }
 const scope="v6_w4_literal_pair",key=hash(["W4_LITERAL_PAIR",b.fixtureSeal]),ns=scope+"_"+key,st=io.storage,gate=()=>{if(!io.current())throw Error("W4_LITERAL_PAIR_FENCE");},scoped={digest:io.digest,lock:fn=>{gate();return st.lock(fn);},head:k=>{if(k!==scope)throw Error("W4_LITERAL_PAIR_NAMESPACE");gate();return st.head(ns);},setHead:(k,v)=>{if(k!==scope)throw Error("W4_LITERAL_PAIR_NAMESPACE");gate();st.setHead(ns,v);},put:(k,v)=>{if(k!==scope)throw Error("W4_LITERAL_PAIR_NAMESPACE");gate();return st.put(ns,v);},get:k=>{gate();return st.get(k);}},store=S.build(scoped,scope),old=store.loadKeys([key]),row={input,plan,receipt};
 if(old&&C(old.state.rows[key])!==C(row))return out("W4_LITERAL_PAIR_PRIOR_CHANGED_REVIEW");
 if(!old&&reviewOnly)return out("W4_LITERAL_PAIR_PRIOR_REQUIRED");
 if(!old)store.transaction(null,()=>({schema:1,scope,revision:0,binding:plan.binding,policyPin:plan.policyPin,rows:{[key]:row},receipts:{}}));
 const saved=store.loadKeys([key]);if(C(saved?.state.rows[key])!==C(row)||!guard()||io.head()!==input.commit)throw Error("W4_LITERAL_PAIR_READBACK");
 if(reviewOnly&&C(saved.ptr)!==C(old.ptr))return out("W4_LITERAL_PAIR_PRIOR_CHANGED_REVIEW");
 return out("W4_LITERAL_PAIR_WITNESS_VERIFIED",{paired:1,driveRows:4,gitEntries:proof.gitEntries,fullInventoryVerified:false,unifiedProductionTransportVerified:false,...(reviewOnly?{artifactSha256:hash([key,saved.ptr,row])}:{})});
}

function testV6WorkspaceLiteralPairEvidence(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},C=S.canonical,clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},sha=x=>x.repeat(40),F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document";
 function fixture(present=true,run="pair-test"){
  const layout=[{id:"fixture",name:"V6_WORKSPACE_FIXTURE_"+run},{id:"novels",name:"小說"},{id:"tests",name:"測試"}],sp={path:"小說/測試/V6-fixture-"+run+".txt",profile:"DOC_TEXT_V1",mime:"text/plain"},file={documentId:"doc",name:"V6-fixture-"+run,...sp,origin:"SYNTHETIC_BOOTSTRAP_ONLY"},b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,rootId:"fixture",ref:"validation/novel-v6-workspace-"+run,fixtureSeal:digest(C({layout,fixtures:[file]}))},g={schema:2,ownerApproved:true,binding:b,layout,fixtures:[file]},rows={},f={active:true,head:sha("a"),objects:new Map,heads:new Map,seq:0,writes:0};
  [...layout,{id:"doc",name:file.name}].forEach((x,i)=>rows[x.id]={...x,mime:i===3?D:F,version:"1",parents:[["root","fixture","novels","tests"][i]],ownedByMe:true,shared:false,trashed:false});
  // An unrelated real repo subtree and other MyDrive objects must never
  // enter this census; there is no assertion that those are absent.
  rows.outside={id:"outside",name:"private",parents:["root"],mime:D};
  const ent=(path,h,type="tree")=>({path,sha:sha(h),type,mode:type==="tree"?"040000":"100644",...(type==="blob"?{size:30}:{})}),trees={
   [sha("b")]:{sha:sha("b"),truncated:false,tree:[ent("小說","c"),ent("outside","f")]},
   [sha("c")]:{sha:sha("c"),truncated:false,tree:[ent("其他","f"),...(present?[ent("測試","d")]:[])]},
   [sha("d")]:{sha:sha("d"),truncated:false,tree:[ent(file.name+".txt","e","blob")]}
  };
  const storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>{f.heads.set(k,v);f.writes++},put:(k,v)=>{const id="obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  const io={digest,storage,root:"root",current:()=>f.active,verify:()=>({documentId:"doc"}),meta:k=>clone(rows[k]),list:k=>({complete:true,items:Object.values(rows).filter(x=>x.parents?.[0]===k).map(clone)}),ownerOnly:()=>true,head:()=>f.head,get:k=>k.startsWith("/git/commits/")?{sha:sha("a"),tree:{sha:sha("b")}}:clone(trees[k.split("/").pop()])};
  return Object.assign(f,{rows,trees,io,b,g,sp,run:()=>v6WorkspaceLiteralPairEvidence(S,io,b,g,sp),lane:k=>v6WorkspaceLiteralPairEvidence(S,io,b,g,sp,k)});
 }
 const f=fixture(),r=f.run(),w=f.writes;
 ok("actual shared pair planner runs against full sealed subtree, not full user census",r.status==="W4_LITERAL_PAIR_WITNESS_VERIFIED"&&r.paired===1&&r.driveRows===4&&r.gitEntries===3&&r.fullInventoryVerified===false&&f.heads.size===1&&!f.heads.has("v6_workspace_pair_plan"));
 ok("same sealed pair rerun no extra write",f.run().status===r.status&&f.writes===w);
 const ptr=[...f.heads.values()][0],manifest=JSON.parse(f.objects.get(ptr.id)),page=manifest.shards.find(z=>Object.keys(JSON.parse(f.objects.get(z.id)).rows).length),row=Object.values(JSON.parse(f.objects.get(page.id)).rows)[0];
 ok("scoped plan rejected by production publisher and ordinary core",fails(()=>publishV6WorkspacePairPlan(S,f.io.storage,row.plan,()=>true))&&v6WorkspacePairPlan(S,f.io,{ledger:{scope:"W4_LITERAL_SUBTREE",phase:"LIVE",complete:true,rows:row.input.rows},binding:{rootId:"root"}},{sha:sha("b")},sha("a")).status==="HOLD");
 ok("verified absent dedicated Git subtree yields Drive new candidate",fixture(false).run().gitEntries===1);
 f.rows.doc.version="2";ok("existing immutable receipt cannot be silently replaced",f.run().status==="W4_LITERAL_PAIR_PRIOR_CHANGED_REVIEW"&&f.writes===w);
 const x=fixture();x.rows.extra={...x.rows.doc,id:"extra"};ok("extra Drive sibling stops scope before private write",fails(x.run)&&x.writes===0);
 const y=fixture();y.trees[sha("d")].tree.push({path:"unexpected.txt",type:"blob",mode:"100644",sha:sha("e"),size:1});ok("extra Git subtree leaf never treated as filtered complete inventory",fails(y.run)&&y.writes===0);
 const z=fixture();z.trees[sha("c")].truncated=true;ok("truncated ancestor tree held",fails(z.run)&&z.writes===0);
 const q=fixture();q.rows.doc.shared=true;ok("shared fixture rejected",fails(q.run)&&q.writes===0);
 const j=fixture();j.run();const id=[...j.heads.values()][0].id;j.objects.set(id,"tampered");ok("corrupted historical pair checkpoint fails closed",fails(j.run));
 const k=fixture();k.active=false;ok("revoked isolated scope has zero writes",k.run().status==="W4_LITERAL_PAIR_SCOPE_REQUIRED"&&k.writes===0);
 const t=fixture();let n=0;const meta=t.io.meta;t.io.meta=k=>{const r=meta(k);if(k==="doc"&&++n===2){t.rows.doc.version="2";r.version="2";}return r;};ok("metadata drift between two complete observations prevents receipt",t.run().status==="W4_LITERAL_PAIR_PLAN_REVIEW"&&t.writes===0);
 const ml=fixture(true,"w4a-read-test");let gitReads=0;const get=ml.io.get;ml.io.get=k=>{gitReads++;return get(k);};
 ok("discovery cannot advance without durable matching metadata",ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_METADATA_REQUIRED"&&ml.writes===0);
 gitReads=0;
 ok("metadata is Drive-only and private",ml.lane("METADATA").status==="W4_LITERAL_METADATA_WITNESS_VERIFIED"&&gitReads===0&&ml.heads.size===1);
 const mw=ml.writes;
 ok("same metadata is idempotent",ml.lane("METADATA").status==="W4_LITERAL_METADATA_WITNESS_VERIFIED"&&ml.writes===mw);
 ok("discovery reuses real scoped planner and exact checkpoint",ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_WITNESS_VERIFIED"&&ml.heads.size===2&&gitReads>0);
 const dw=ml.writes;
 ok("same discovery snapshot is idempotent",ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_WITNESS_VERIFIED"&&ml.writes===dw);
 ml.rows.doc.version="2";
 ok("changed Drive version holds discovery",ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_METADATA_REQUIRED"&&ml.writes===dw);
 ok("new metadata and discovery append",ml.lane("METADATA").status==="W4_LITERAL_METADATA_WITNESS_VERIFIED"&&ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_WITNESS_VERIFIED"&&ml.heads.size===2&&ml.writes===dw+2);
 const aw=ml.writes;ml.rows.doc.version="1";
 ok("old snapshot preserved across new revision",ml.lane("DISCOVERY").status==="W4_LITERAL_DISCOVERY_WITNESS_VERIFIED"&&ml.writes===aw);
 ml.active=false;ok("revoked read lane cannot write",ml.lane("METADATA").status==="W4_LITERAL_PAIR_SCOPE_REQUIRED"&&ml.writes===aw);
 const tam=fixture(true,"w4a-tamper");tam.lane("METADATA");tam.objects.set([...tam.heads.values()][0].id,"tampered");ok("corrupt metadata blocks discovery",fails(()=>tam.lane("DISCOVERY"))&&tam.heads.size===1);
 ok("non-W4A fixture cannot run read lanes",fixture().lane("METADATA").status==="W4_LITERAL_READ_LANE_SCOPE_REQUIRED");
 const rr=fixture(true,"w4a-reading-test"),raw="V6 isolated workspace alpha\n",bs=Array.from(raw).map(x=>x.charCodeAt(0)),entry=rr.trees[sha("d")].tree[0];entry.size=bs.length;
 const enc=t=>Array.from(t).map(x=>x.charCodeAt(0)),db=x=>digest(String.fromCharCode(...x)),source={provider:"github",repository:"Secileya/Novel",branch:rr.b.ref,commit:rr.head,path:rr.sp.path,blob:entry.sha,mode:entry.mode,bytes:bs.length,mime:rr.sp.mime,sha256:db(bs)};
 let reads=0;Object.assign(rr.io,{texts:[raw],encode:enc,digestBytes:db,allowedDigest:h=>h===source.sha256,git:{capturePinnedSource:()=>{reads++;return source;},readPinnedGit:()=>({bytes:bs.slice()})}});
 ok("reading cannot use an unobserved pair",rr.lane("READING").status==="W4_LITERAL_DISCOVERY_METADATA_REQUIRED"&&reads===0);
 rr.lane("METADATA");ok("reading requires same snapshot discovery",rr.lane("READING").status==="W4_LITERAL_READING_DISCOVERY_REQUIRED"&&reads===0);
 rr.lane("DISCOVERY");const view=rr.lane("READING"),rw=rr.writes;
 ok("real Git reading renderer produces persisted private derivative",view.status==="W4_LITERAL_READING_WITNESS_VERIFIED"&&view.authority==="DERIVED_ONLY"&&view.renderVerified===false&&rr.heads.size===3&&reads===1);
 ok("reading replay no extra writes",rr.lane("READING").status===view.status&&rr.writes===rw);
 rr.io.git.readPinnedGit=()=>({bytes:bs.slice(1)});ok("damaged source bytes cannot produce receipt",rr.lane("READING").status==="W4_LITERAL_READING_SOURCE_REVIEW"&&rr.writes===rw);
 const exc=rr.lane("EXCEPTION"),ew=rr.writes;
 ok("real exception classifier handles scoped direct and folder rows only",exc.status==="W4_LITERAL_EXCEPTION_WITNESS_VERIFIED"&&exc.classified===4&&exc.fullInventoryVerified===false&&rr.heads.size===4);
 ok("exception replay no extra writes",rr.lane("EXCEPTION").status===exc.status&&rr.writes===ew);
 rr.rows.doc.version="2";ok("stale metadata holds downstream lanes",rr.lane("EXCEPTION").status==="W4_LITERAL_DISCOVERY_METADATA_REQUIRED"&&rr.writes===ew);
 rr.rows.doc.version="1";rr.rows.doc.shared=true;ok("ACL drift prevents exception receipt",fails(()=>rr.lane("EXCEPTION"))&&rr.writes===ew);
 const review=fixture();review.io.reviewOnly=true;ok("independent pair review never creates missing checkpoint",review.run().status==="W4_LITERAL_PAIR_PRIOR_REQUIRED"&&review.writes===0&&review.seq===0);review.io.reviewOnly=false;review.run();review.io.reviewOnly=true;const pcount=[review.seq,review.writes];ok("pair readback commits exact original immutable artifact",!!review.run().artifactSha256&&C([review.seq,review.writes])===C(pcount));
 const lr=fixture(true,"w4a-lane-review");lr.io.reviewOnly=true;ok("missing metadata artifact not silently generated by reviewer",lr.lane("METADATA").status==="W4_LITERAL_METADATA_CHANGED_REVIEW"&&lr.seq===0&&lr.writes===0);lr.io.reviewOnly=false;lr.lane("METADATA");lr.lane("DISCOVERY");lr.lane("EXCEPTION");lr.io.reviewOnly=true;const lcount=[lr.seq,lr.writes];ok("metadata discovery and exception independently match existing artifacts",["METADATA","DISCOVERY","EXCEPTION"].every(k=>!!lr.lane(k).artifactSha256)&&C([lr.seq,lr.writes])===C(lcount));
 lr.rows.doc.version="2";ok("new source generation never creates replacement artifact during review",lr.lane("METADATA").status==="W4_LITERAL_METADATA_CHANGED_REVIEW"&&C([lr.seq,lr.writes])===C(lcount));
 rr.rows.doc.shared=false;rr.io.git.readPinnedGit=()=>({bytes:bs.slice()});rr.io.reviewOnly=true;const rcount=[rr.seq,rr.writes];ok("reading re-renders exact fixed bytes and compares original private derivative",!!rr.lane("READING").artifactSha256&&C([rr.seq,rr.writes])===C(rcount));
 const ab=fixture(false,"w4a-no-source");ab.lane("METADATA");ab.lane("DISCOVERY");ok("absent Git source never generates derivative",ab.lane("READING").status==="W4_LITERAL_READING_SOURCE_ABSENT");
 return a;
}
