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
function v6VisibleJoinRead(S,io,request,rootId,current,verifiedRoster=undefined){
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after))throw Error("V6_VISIBLE_JOIN_INPUT");
 if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
 const rosterScope="v6_shared_roster";
 // Only an internal invocation-local context may supply this already
 // digest-verified full roster. The public review request has no such
 // parameter; all pointers are still compared before and after the join.
 const r=verifiedRoster===undefined?S.build(io,rosterScope).load():verifiedRoster,roster=r?.state||null;
 if(verifiedRoster!==undefined&&(r&&(!roster||r.partial!==false||roster.scope!==rosterScope||r.manifest?.scope!==rosterScope||roster.revision!==r.manifest.revision)||S.canonical(io.head(rosterScope))!==S.canonical(r?.ptr||null)))throw Error("V6_VISIBLE_JOIN_ROSTER_CHANGED");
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
