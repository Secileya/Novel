/* Unified workspace core: GAS-compatible pure planner. No I/O or publication grant.
   Provider adapters must prove inventory completeness, root ownership and pinned observations.
   A managed editable file is not a generated derivative. Content decisions use a common
   representation and verified baseline, never a mirror tag or modified time alone. */
function createV6WorkspaceCore(){
 const F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",S="application/vnd.google-apps.shortcut";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const name=x=>typeof x==="string"&&x.length>0&&x!=="."&&x!==".."&&!/[\/\\\x00-\x1f\x7f]/.test(x);
 const path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(name);
 const own=x=>x&&id(x.id)&&x.originMeta?.ownedByMe===true&&x.originMeta?.shared===false&&x.originMeta?.trashed===false&&!x.driveId;
 const one=x=>Array.isArray(x?.parents)&&x.parents.length===1&&id(x.parents[0]);
 const reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出"]);
 const hold=reason=>({status:"HOLD",reason,publicationAuthorized:false,writes:[]});
 const route=(r,rows,root,workspace,options)=>{
  if(!own(r)||!one(r)||!name(r.name)||typeof r.mime!=="string"||!ver(r.version)||r.mime===F||r.mime===S)return hold("SOURCE_METADATA");
  if(options.derivedIds.has(r.id))return hold("VERIFIED_DERIVATIVE");
  const parts=[],seen=new Set([r.id]);let k=r.parents[0];
  while(k!==root.id){
   const f=rows[k];if(seen.has(k)||seen.size>=64||!own(f)||f.id!==k||f.mime!==F||!one(f)||!name(f.name))return hold("ANCESTRY_UNPROVEN");
   seen.add(k);parts.unshift(f.name);k=f.parents[0];
  }
  if(!parts.length)return hold("NO_PROJECT");
  if(parts.some(x=>reserved.has(x)))return hold("EXCEPTION_OR_DERIVED");
  let n=r.name,profile="RAW_BYTES";
  if(r.mime===D){
   const bound=options.nativeBindings[r.id];const ext=bound?.extension||options.defaultNativeExtension;
   if(!["md","txt"].includes(ext))return hold("NATIVE_FORMAT_UNSELECTED");
   if(/\.(md|txt)$/i.test(n)&&!n.endsWith("."+ext))return hold("NATIVE_EXTENSION_CONFLICT");
   if(!n.endsWith("."+ext))n+="."+ext;
   profile=ext==="md"?"DOC_MARKDOWN_V1":"DOC_TEXT_V1";
  }else if(r.mime.startsWith("application/vnd.google-apps."))return hold("NATIVE_TYPE_REVIEW");
  const dest=["小說",...parts,n].join("/");
  if(!path(dest))return hold("INVALID_DESTINATION");
  return {status:"LOCATED_NOT_AUTHORIZED",sourceId:r.id,sourceVersion:r.version,sourceParentId:r.parents[0],path:dest,profile,publicationAuthorized:false,writes:[]};
 };
 function locateSnapshot(snapshot,policy){
  const L=snapshot?.ledger,O=snapshot?.observed,rows=L?.rows;
  if(!rows||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||L.scope!=="user"||O?.inventoryRevision!==L.revision||O?.epoch!==L.epoch||!policy||policy.routingOnly!==true||!id(policy.workspaceId)||!id(policy.writeRootId)||!id(snapshot.binding?.rootId))return hold("INVENTORY_OR_POLICY");
  const live=r=>r&&r.epoch===L.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
  const workspace=rows[policy.workspaceId],root=rows[policy.writeRootId];
  if(!live(workspace)||!live(root)||!own(workspace)||!own(root)||workspace.name!=="Novel_小說工作區"||root.name!=="小說"||workspace.mime!==F||root.mime!==F||!one(workspace)||!one(root)||workspace.parents[0]!==snapshot.binding.rootId||root.parents[0]!==workspace.id||workspace.id!==policy.workspaceId||root.id!==policy.writeRootId||root.id===snapshot.binding?.mirrorId)return hold("WORKSPACE_ROOT_UNPROVEN");
  // Only enumerate descendants of the verified write root; outside files belong to the
  // independent global inventory, not this direct-path planner.
  const children=new Map;
  for(const [k,r] of Object.entries(rows)){if(k!==r.id)return hold("LEDGER_ID_MISMATCH");if(live(r)&&one(r)){const a=children.get(r.parents[0])||[];a.push(r);children.set(r.parents[0],a);}}
  const opt={derivedIds:new Set(policy.verifiedDerivedIds||[]),nativeBindings:policy.nativeBindings||Object.create(null),defaultNativeExtension:policy.defaultNativeExtension};
  const candidates=[],review=[],claims=new Map,seen=new Set([root.id]),stack=[root];
  while(stack.length){const parent=stack.pop(),siblings=children.get(parent.id)||[],names=new Map;
   for(const r of siblings){const k=String(r.name).normalize("NFC").toLowerCase(),a=names.get(k)||[];a.push(r);names.set(k,a);}
   for(const r of siblings){if(seen.has(r.id)){review.push({sourceId:r.id,reason:"ANCESTRY_CYCLE"});continue;}seen.add(r.id);
    if(names.get(String(r.name).normalize("NFC").toLowerCase()).length!==1){review.push({sourceId:r.id,reason:"SIBLING_NAME_COLLISION"});continue;}
    if(r.mime===F){if(!own(r)||!name(r.name)||reserved.has(r.name)||opt.derivedIds.has(r.id)){review.push({sourceId:r.id,reason:"FOLDER_HELD"});continue;}stack.push(r);continue;}
    const q=route(r,rows,root,workspace,opt);if(q.status!=="LOCATED_NOT_AUTHORIZED"){review.push({sourceId:r.id,reason:q.reason});continue;}
    const key=q.path.normalize("NFC").toLowerCase(),a=claims.get(key)||[];a.push(q);claims.set(key,a);candidates.push(q);
   }
  }
  const routes=candidates.filter(q=>{if(claims.get(q.path.normalize("NFC").toLowerCase()).length===1)return true;review.push({sourceId:q.sourceId,reason:"DESTINATION_CLAIM_COLLISION",path:q.path});return false;});
  return {status:"PLANNED_NOT_AUTHORIZED",routes,review,inventoryRevision:L.revision,publicationAuthorized:false,writes:[]};
 }
 // Observations explicitly distinguish unavailable from proven absence. Baseline stores
 // same representation digest, exact Git blob and Drive version/ID after both readbacks.
 function decide(input){
  const {drive:d,git:g,baseline:b}=input||{};
  const decision=(action,reason,extra={})=>({action,reason,...extra,publicationAuthorized:false,writes:[]});
  const available=x=>x?.state==="PRESENT"&&x.verified===true&&hash(x.contentSha256)&&typeof x.profile==="string"&&path(x.path);
  const absent=x=>x?.state==="ABSENT"&&x.verified===true;
  if(!available(d)&&!absent(d)||!available(g)&&!absent(g))return decision("HOLD","OBSERVATION_INCOMPLETE");
  if(available(d)&&(!id(d.id)||!ver(d.version)||d.derived===true))return decision("HOLD","DRIVE_ID_VERSION_OR_DERIVATIVE");
  if(available(g)&&(!/^[a-f0-9]{40}$/.test(g.blob)||!/^[a-f0-9]{40}$/.test(g.commit)))return decision("HOLD","GIT_PIN_REQUIRED");
  if(available(d)&&available(g)&&d.profile!==g.profile)return decision("HOLD","REPRESENTATION_MISMATCH");
  const precondition={drive:available(d)?{id:d.id,version:d.version,path:d.path,contentSha256:d.contentSha256}:{state:"ABSENT"},git:available(g)?{commit:g.commit,blob:g.blob,path:g.path,contentSha256:g.contentSha256}:{state:"ABSENT"}};
  const go=(action,reason)=>decision(action,reason,{precondition});
  if(!b){
   if(absent(d)&&absent(g))return go("NOOP","BOTH_ABSENT");
   if(absent(d))return go("G2D_CREATE_CANDIDATE","NEW_GIT_FILE");
   if(absent(g))return go("D2G_CREATE_CANDIDATE","NEW_DRIVE_FILE");
   if(d.path!==g.path)return go("HOLD","PATH_PAIR_UNPROVEN");
   return d.contentSha256===g.contentSha256?go("ESTABLISH_BASELINE","EQUAL_READBACK"):go("CONFLICT_KEEP_BOTH","UNRELATED_INITIAL_CONTENT");
  }
  if(b.verified!==true||!id(b.driveId)||!ver(b.driveVersion)||!path(b.path)||!hash(b.contentSha256)||!/^[a-f0-9]{40}$/.test(b.gitBlob)||typeof b.profile!=="string")return go("HOLD","BASELINE_INVALID");
  if(available(d)&&(d.id!==b.driveId||d.profile!==b.profile)||available(g)&&g.profile!==b.profile)return go("CONFLICT_KEEP_BOTH","IDENTITY_OR_PROFILE_CHANGED");
  if(absent(d)||absent(g))return go("DELETE_OR_MOVE_REVIEW","BASELINE_SIDE_ABSENT_NO_AUTOMATIC_DELETE");
  if(d.path!==b.path||g.path!==b.path)return go("MOVE_REVIEW","PATH_CHANGED_IDENTITY_AND_CAS_REQUIRED");
  const dc=d.contentSha256!==b.contentSha256,gc=g.contentSha256!==b.contentSha256;
  if(d.contentSha256===g.contentSha256)return go(dc||gc||d.version!==b.driveVersion||g.blob!==b.gitBlob?"REFRESH_BASELINE":"NOOP","EQUAL_READBACK_NO_LOOP");
  if(dc&&gc)return go("CONFLICT_KEEP_BOTH","BOTH_CHANGED");
  if(dc)return go("D2G_UPDATE_CANDIDATE","DRIVE_CHANGED");
  if(gc)return go("G2D_UPDATE_CANDIDATE","GIT_CHANGED");
  return go("HOLD","INCONSISTENT_BASELINE");
 }
 return {locateSnapshot,decide};
}
if(typeof module!=="undefined"&&module.exports)module.exports={createV6WorkspaceCore};
