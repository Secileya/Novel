/* V6 user-visible corpus (including shared-drive items) and private ID reconciliation.
 * This diagnostic never feeds the owner-only claim or write pipeline. */
function v6VisibleMetadataProvider(api,core,b){
 const envelope=(r,k)=>{if(!r||r.incompleteSearch===true||r[k]!==undefined&&!Array.isArray(r[k])||r.nextPageToken!==undefined&&!v6SharedToken(r.nextPageToken))throw Error("V6_VISIBLE_PROVIDER_PAGE");return r;};
 const file=f=>{if(!f||!v6SharedFileId(f.id)||typeof f.name!=="string"||typeof f.mimeType!=="string"||typeof f.trashed!=="boolean"||f.driveId!=null&&!v6SharedDriveId(f.driveId)||f.parents!==undefined&&(!Array.isArray(f.parents)||f.parents.some(x=>!v6SharedFileId(x))))throw Error("V6_VISIBLE_PROVIDER_FILE");};
 const adapted={
  Files:{list:o=>{if(o.corpora!=="user"||o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=envelope(api.Files.list({...o,includeItemsFromAllDrives:true,supportsAllDrives:true}),"files");for(const f of r.files||[])file(f);return r;}},
  Changes:{getStartPageToken:o=>{if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=api.Changes.getStartPageToken({...o,supportsAllDrives:true});if(!r||!v6SharedToken(r.startPageToken))throw Error("V6_VISIBLE_START_TOKEN");return r;},list:(t,o)=>{
   if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");
   const r=envelope(api.Changes.list(t,{...o,supportsAllDrives:true,includeItemsFromAllDrives:true,restrictToMyDrive:false,includeRemoved:true,includeCorpusRemovals:true}),"changes");
   if(r.newStartPageToken!==undefined&&!v6SharedToken(r.newStartPageToken))throw Error("V6_VISIBLE_CHANGE_TOKEN");
   for(const c of r.changes||[]){if(!c||c.changeType!==undefined&&!["file","drive"].includes(c.changeType))throw Error("V6_VISIBLE_CHANGE_TYPE");if(c.changeType==="drive"){if(!v6SharedDriveId(c.driveId))throw Error("V6_VISIBLE_DRIVE_CHANGE");continue;}if(!v6SharedFileId(c.fileId)||c.removed!==undefined&&typeof c.removed!=="boolean")throw Error("V6_VISIBLE_CHANGE_ID");if(c.file){file(c.file);if(c.file.id!==c.fileId)throw Error("V6_VISIBLE_CHANGE_ID");}else if(c.removed!==true)throw Error("V6_VISIBLE_CHANGE_UNRESOLVED");}
   return r;
  }},
  Drives:{list:o=>api.Drives.list(o)}
 };
 // Original core filters only independently bound private persistence artifacts.
 return core.provider(adapted,b);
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
  const wrap=(n,prev)=>{const next={...n,scope,pageSeen:observed?.next?[...(prev?.pageSeen||[]),observed.next]:[]};if(next.phase==="LIST"&&prev?.phase==="RESCAN_REQUIRED")delete next.rosterRefreshRequired;return next;};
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
   observed={next};return p;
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
   const x={scope,observed,snapshotObserved:e.complete,status:row.status,epoch:row.epoch??null,version:row.version??null,name:row.name??null,mime:row.mime??null,parents:row.parents||[],driveId:row.driveId||null,shortcut:row.shortcut||null,originMeta:row.originMeta||null};
   if(!found.has(id))found.set(id,[]);found.get(id).push(x);
  }
 }
 const known=Object.keys(roster?.rows||{}).sort(),members=scopes.filter(x=>x.scope.startsWith("v6_shared_drive_")).map(x=>x.scope.slice(16)).sort(),allKnown=known.length===members.length&&known.every((k,i)=>k===members[i]);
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
  return {status:"VISIBLE_JOIN_SCOPE_LIMIT_REVIEW",overall:"PARTIAL",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",scopeCount:all.length,driveIds:page,rosterPin,nextScopeAfter:rest.length>page.length?page[page.length-1]:null,freshWholeScope:false};
 }
 ids=ids.slice().sort();
 const names=["inventory_user","v6_shared_visible",...ids.map(id=>"v6_shared_drive_"+id)],same=(a,b)=>S.canonical(a)===S.canonical(b);
 const before=names.map(n=>io.head(n)),side=[io.head("inventory_user_empty_cursor"),io.head("v6_shared_visible_empty_cursor")];
 const pin=io.digest(S.canonical([rootId,request.bucket,r?.ptr||null,names,before,side]));
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_VISIBLE_JOIN_PIN_CHANGED");
 const scopes=names.map((scope,i)=>{const x=S.build(io,scope).loadShard(request.bucket);if(!same(x?.ptr||null,before[i]))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");return {scope,state:x?.state||null};});
 const result=v6VisibleJoinPage(S,roster,scopes,request,pin,rootId);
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
