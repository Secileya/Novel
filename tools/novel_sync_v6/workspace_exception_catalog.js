/* Private global metadata exception census. Merge all enumerated scopes by
 * stable Drive ID, across bounded roster groups and inventory shards.
 * The output is a persisted observation of census snapshots, NOT a fresh
 * whole-Drive query, content-read grant, route approval or deletion authority.
 */
function v6WorkspaceExceptionContext(S,io,pair=null){
 const C=S.canonical,rs="v6_shared_roster",r=S.build(io,rs).load(),roster=r?.state||null,all=Object.keys(roster?.rows||{}).sort();
 if(all.length>2000||all.some(k=>!v6SharedDriveId(k)||roster.rows[k].id!==k))throw Error("WORKSPACE_EXCEPTION_ROSTER");
 const names=["inventory_user","v6_shared_visible",...all.map(k=>"v6_shared_drive_"+k)],side=["inventory_user_empty_cursor","v6_shared_visible_empty_cursor"],heads=Object.fromEntries([rs,...names,...side].map(k=>[k,io.head(k)]));
 if(C(heads[rs])!==C(r?.ptr||null))throw Error("WORKSPACE_EXCEPTION_ROSTER_CHANGED");
 const u=S.build(io,"inventory_user").loadHeader(),directFresh=!!(pair?.state&&u&&pair.state.inventoryRevision===u.state.revision&&pair.state.inventoryEpoch===u.state.epoch&&u.state.phase==="LIVE"&&u.state.complete===true&&!u.state.rosterRefreshRequired);
 if(C(u?.ptr||null)!==C(heads.inventory_user))throw Error("WORKSPACE_EXCEPTION_USER_CHANGED");
 const direct=Object.create(null);
 if(directFresh)for(const x of Object.values(pair.state.rows||{}))if(x.drive?.id){if(direct[x.drive.id])throw Error("WORKSPACE_EXCEPTION_DIRECT_ID_COLLISION");direct[x.drive.id]={...x.drive,path:x.path,profile:x.profile};}
 const groups=[];for(let i=0;i<all.length;i+=16)groups.push(all.slice(i,i+16));if(!groups.length)groups.push([]);
 const active=all.filter(k=>roster.rows[k].visible===true),pin=io.digest(C(["WORKSPACE_EXCEPTION_CENSUS_V1",heads,pair?.ptr||null]));
 if(!/^[a-f0-9]{64}$/.test(pin))throw Error("WORKSPACE_EXCEPTION_PIN");
 return {pin,groups,active,heads,rosterObserved:roster?.phase==="DISPATCH",directFresh,direct,pairPtr:pair?.ptr||null,rosterSnapshot:r||null};
}
// Only the unified maintenance lane may resume a historical immutable
// snapshot. The ordinary paused/interactive census remains live-pinned.
// This view has no source access or mutation interface: it reads the same
// owner-private immutable objects, with normal store digest/identity checks.
function v6WorkspaceExceptionFixedContext(S,inventory,storage,livePair,controlPin,progress){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>C(a)===C(b),ptr=x=>x===null||x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x.id)&&H(x.sha256);
 if(!H(controlPin))throw Error("WORKSPACE_EXCEPTION_CONTROL_PIN");
 const previous=progress?.fixedSnapshot,resume=!!previous&&!progress.complete&&previous.controlPin===controlPin;
 let snap,ctx,view=inventory;
 if(resume){
  const {seal,...body}=previous;
  if(body.schema!==1||!H(body.sourcePin)||!H(seal)||seal!==inventory.digest(C(body))||!ptr(body.pairPtr)||!body.heads||Object.keys(body.heads).length>2005||Object.entries(body.heads).some(([k,v])=>!["inventory_user","inventory_user_empty_cursor","v6_shared_visible_empty_cursor"].includes(k)&&!v6SharedCheckpointScope(k)||!(k.endsWith("_empty_cursor")?v===null||typeof v==="object":ptr(v))))throw Error("WORKSPACE_EXCEPTION_FIXED_SNAPSHOT");
  snap=previous;
  view={...inventory,head:k=>{if(!Object.hasOwn(body.heads,k))throw Error("WORKSPACE_EXCEPTION_FIXED_SCOPE");return JSON.parse(C(body.heads[k]));},put:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");},setHead:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");}};
  const oldPair=body.pairPtr?S.build({...storage,head:k=>{if(k!=="v6_workspace_pair_plan")throw Error("WORKSPACE_EXCEPTION_FIXED_PAIR_SCOPE");return JSON.parse(C(body.pairPtr));},put:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");},setHead:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");}},"v6_workspace_pair_plan").load():null;
  if(oldPair&&(!livePair||oldPair.state.binding!==livePair.state.binding||oldPair.state.policyPin!==livePair.state.policyPin||!same(oldPair.state.workspaceRoot,livePair.state.workspaceRoot)))throw Error("WORKSPACE_EXCEPTION_FIXED_PAIR_CHANGED");
  ctx=v6WorkspaceExceptionContext(S,view,oldPair);
  if(ctx.pin!==body.sourcePin||!same(ctx.heads,body.heads)||!same(ctx.pairPtr,body.pairPtr))throw Error("WORKSPACE_EXCEPTION_FIXED_PIN_CHANGED");
 }else{
  if(livePair?.partial===true)throw Error("WORKSPACE_EXCEPTION_FIXED_PAIR_INCOMPLETE");
  ctx=v6WorkspaceExceptionContext(S,inventory,livePair);
  const body={schema:1,controlPin,sourcePin:ctx.pin,heads:ctx.heads,pairPtr:ctx.pairPtr};
  snap={...body,seal:inventory.digest(C(body))};
 }
 const generation=inventory.digest(C(["WORKSPACE_EXCEPTION_FIXED_V1",controlPin,ctx.pin]));
 if(resume&&progress.generation!==generation)throw Error("WORKSPACE_EXCEPTION_FIXED_GENERATION");
 const matchLive=()=>same(storage.head("v6_workspace_pair_plan"),ctx.pairPtr)&&Object.entries(ctx.heads).every(([k,v])=>same(inventory.head(k),v));
 return {ctx:{...ctx,pin:generation,fixedSnapshot:snap},inventory:view,resume,matchLive};
}
function v6WorkspaceExceptionDisposition(S,ctx,observations,rootId){
 const C=S.canonical,live=observations.filter(x=>x.observed===true),identity=x=>C([x.version,x.name,x.mime,(x.parents||[]).slice().sort(),x.driveId,x.shortcut,x.originMeta]);
 if(!live.length)return "HISTORY_KEEP";
 if(new Set(live.map(identity)).size!==1)return "CROSS_SCOPE_METADATA_CONFLICT";
 if(live.some(x=>x.mime==="application/vnd.google-apps.shortcut"))return "SHORTCUT_REVIEW";
 if(live.some(x=>Object.keys(x.originMeta?.tags||{}).length))return "MANAGED_TAG_REVIEW";
 if(live.some(x=>x.driveId||x.originMeta?.ownedByMe!==true||x.originMeta?.shared!==false||x.originMeta?.trashed!==false))return "SHARED_OR_UNCERTAIN_REVIEW";
 if(live.every(x=>x.mime==="application/vnd.google-apps.folder"))return "FOLDER_METADATA";
 return "OWNER_LOCATION_REVIEW";
}
function v6WorkspaceExceptionRow(S,ctx,old,entry,rootId){
 const C=S.canonical,obs=Object.create(null),current=old?.generation===ctx.pin;
 if(current)for(const x of old.observations)obs[x.scope]=x;
 if(!v6SharedFileId(entry?.id)||!Array.isArray(entry.observations)||!entry.observations.length)throw Error("WORKSPACE_EXCEPTION_ROW");
 for(const x0 of entry.observations){
  const x=JSON.parse(JSON.stringify(x0));
  if(!["inventory_user","v6_shared_visible",...ctx.groups.flat().map(k=>"v6_shared_drive_"+k)].includes(x.scope)||typeof x.observed!=="boolean"||!Array.isArray(x.parents))throw Error("WORKSPACE_EXCEPTION_SCOPE");
  if(obs[x.scope]&&C(obs[x.scope])!==C(x))throw Error("WORKSPACE_EXCEPTION_SAME_SCOPE_CHANGED");
  obs[x.scope]=x;
 }
 const observations=Object.values(obs).sort((a,b)=>a.scope.localeCompare(b.scope)),live=observations.filter(x=>x.observed),direct=ctx.direct[entry.id],kind=v6WorkspaceExceptionDisposition(S,ctx,observations,rootId);
 let disposition=kind;
 if(kind==="OWNER_LOCATION_REVIEW"){
  if(direct&&live.every(x=>x.version===direct.version&&x.name===direct.name&&C(x.parents)===C([direct.parentId])))disposition="DIRECT_PAIR_METADATA_HINT";
  else if(live.some(x=>C(x.parents)===C([rootId])))disposition="ROOT_FILE_REVIEW";
  else disposition=ctx.directFresh?"OUTSIDE_OR_HELD_WORKSPACE_REVIEW":"OWNER_UNCLASSIFIED_STALE_PAIR_REVIEW";
 }
 return {id:entry.id,generation:ctx.pin,observations,disposition,firstSeenGeneration:old?.firstSeenGeneration||ctx.pin,publicationAuthorized:false,contentReadAuthorized:false,deletionAuthorized:false};
}
function runV6WorkspaceExceptionSweep(S,io,rootId,limit=100){
 const C=S.canonical,scope="v6_workspace_exception_catalog",out=(status,extra={})=>({status,overall:"PARTIAL",freshWholeScope:false,publicationAuthorized:false,contentReadAuthorized:false,sourceWrites:0,...extra});
 if(!v6SharedFileId(rootId)||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error("WORKSPACE_EXCEPTION_REQUEST");
 return io.lock(()=>{
  const ctx=io.context();if(!ctx||!io.current(ctx)||!/^[a-f0-9]{64}$/.test(ctx.pin)||!Array.isArray(ctx.groups)||!ctx.groups.length||ctx.groups.some(x=>!Array.isArray(x)||x.length>16||x.some(k=>!v6SharedDriveId(k)))||new Set(ctx.groups.flat()).size!==ctx.groups.flat().length||!Array.isArray(ctx.active)||ctx.active.some(k=>!ctx.groups.flat().includes(k)))return out("WORKSPACE_EXCEPTION_CONTEXT_REVIEW");
  const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!io.current(ctx))throw Error("WORKSPACE_EXCEPTION_PIN_CHANGED");io.setHead(k,v);}},scope),h=store.loadHeader(),prior=h?.state||null;
  const fixed=ctx.fixedSnapshot||null,directCurrent=!fixed&&ctx.directFresh,snapshotMode=fixed?"IMMUTABLE_HISTORICAL_METADATA":"CURRENT_POINTER_METADATA";
  const empty={generation:ctx.pin,group:0,bucket:0,after:null,pagePin:null,snapshotPin:null,complete:false,coverageObserved:ctx.rosterObserved===true,counts:{},uniqueIds:0,pages:0,...(fixed?{fixedSnapshot:fixed}:{})};
  if(prior&&prior.rootId!==rootId)return out("WORKSPACE_EXCEPTION_ROOT_CHANGED");
  if(!prior||prior.progress?.generation!==ctx.pin){
   if(!io.current(ctx))return out("WORKSPACE_EXCEPTION_PIN_CHANGED");
   if(!prior)store.transaction(null,()=>({schema:1,scope,rootId,revision:0,progress:empty,rows:{},receipts:{}}));
   else store.transactionKeys(prior.revision,[],s=>({...s,revision:s.revision+1,progress:empty,...(s.progress?.complete?{lastCompleted:{generation:s.progress.generation,pages:s.progress.pages,uniqueIds:s.progress.uniqueIds,counts:s.progress.counts,coverageObserved:s.progress.coverageObserved,mode:s.progress.fixedSnapshot?"IMMUTABLE_HISTORICAL_METADATA":"CURRENT_POINTER_METADATA"}}:{})}));
   return out("WORKSPACE_EXCEPTION_GENERATION_PINNED",{groups:ctx.groups.length,priorHistoryRetained:!!prior,directPairMetadataCurrent:directCurrent,snapshotMode});
  }
  const p=prior.progress;
  if(C(p.fixedSnapshot||null)!==C(fixed))throw Error("WORKSPACE_EXCEPTION_FIXED_PROGRESS");
  if(!Number.isSafeInteger(p.group)||p.group<0||p.group>ctx.groups.length||!Number.isSafeInteger(p.bucket)||p.bucket<0||p.bucket>=16||p.after!==null&&!v6SharedFileId(p.after)||typeof p.complete!=="boolean"||p.complete!==(p.group===ctx.groups.length)||!Number.isSafeInteger(p.uniqueIds)||p.uniqueIds<0||!p.counts||Object.values(p.counts).some(x=>!Number.isSafeInteger(x)||x<0)||Object.values(p.counts).reduce((s,x)=>s+x,0)!==p.uniqueIds)throw Error("WORKSPACE_EXCEPTION_PROGRESS");
  if(p.complete)return out(p.coverageObserved?"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE":"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL",{groups:ctx.groups.length,pages:p.pages,uniqueIds:p.uniqueIds,counts:p.counts,olderGenerationsRetained:true,directPairMetadataCurrent:directCurrent,snapshotMode});
  const request={bucket:p.bucket,limit,after:p.after,driveIds:ctx.groups[p.group],...(p.pagePin?{pin:p.pagePin}:{}),...(p.snapshotPin?{snapshotPin:p.snapshotPin}:{})},page=io.page(ctx,request);
  if(!io.current(ctx))return out("WORKSPACE_EXCEPTION_PIN_CHANGED");
  if(page?.status!=="VISIBLE_JOIN_PAGE_OBSERVED"||page.bucket!==p.bucket||!Array.isArray(page.page)||page.page.length>limit||!Array.isArray(page.scopes)||!/^[a-f0-9]{64}$/.test(page.pin||"")||!/^[a-f0-9]{64}$/.test(page.snapshotPin||"")||p.pagePin&&page.pin!==p.pagePin||p.snapshotPin&&page.snapshotPin!==p.snapshotPin||page.nextAfter!==null&&(!page.page.length||page.nextAfter!==page.page.at(-1).id))throw Error("WORKSPACE_EXCEPTION_PAGE");
  const names=["inventory_user","v6_shared_visible",...ctx.groups[p.group].map(k=>"v6_shared_drive_"+k)].sort(),actual=page.scopes.map(x=>x.scope).sort();
  if(C(names)!==C(actual))throw Error("WORKSPACE_EXCEPTION_PAGE_SCOPE");
  const keys=page.page.map(x=>x.id);
  if(keys.some((k,i)=>!v6SharedFileId(k)||i>0&&k<=keys[i-1]||p.after!==null&&k<=p.after))throw Error("WORKSPACE_EXCEPTION_PAGE_ORDER");
  const coverage=p.coverageObserved&&page.rosterObserved===true&&page.scopes.every(x=>x.scope.startsWith("v6_shared_drive_")&&!ctx.active.includes(x.scope.slice(16))||x.snapshotObserved===true);
  const next={...p,coverageObserved:coverage,pages:p.pages+1,counts:{...p.counts},snapshotPin:page.snapshotPin,pagePin:page.pin,after:page.nextAfter};
  if(page.nextAfter===null){next.after=null;next.pagePin=null;next.bucket++;if(next.bucket===16){next.bucket=0;next.group++;next.snapshotPin=null;next.complete=next.group===ctx.groups.length;}}
  store.transactionKeys(prior.revision,keys,s=>{
   for(const entry of page.page){
    const old=s.rows[entry.id],row=v6WorkspaceExceptionRow(S,ctx,old,entry,rootId);
    if(old?.generation===ctx.pin){if(!next.counts[old.disposition])throw Error("WORKSPACE_EXCEPTION_COUNT");next.counts[old.disposition]--;}else next.uniqueIds++;
    next.counts[row.disposition]=(next.counts[row.disposition]||0)+1;s.rows[entry.id]=row;
   }
   return {...s,revision:s.revision+1,progress:next};
  });
  return out("WORKSPACE_EXCEPTION_PAGE_SAVED",{group:next.group,bucket:next.bucket,groups:ctx.groups.length,pages:next.pages,uniqueIds:next.uniqueIds,counts:next.counts,coverageObserved:next.coverageObserved,snapshotMode});
 });
}
function novelV6WorkspaceExceptionCatalogStep(){return novelV6WorkspaceExceptionCatalogStep_(null);}
function novelV6WorkspaceExceptionCatalogStep_(runtime){
 const p=PropertiesService.getScriptProperties(),C="NOVEL_V6_RUNTIME_CONFIG",I="NOVEL_RULE_INVENTORY_CONFIG",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",raw=p.getProperty(C),ir=p.getProperty(I),gr=p.getProperty(G),writer=ScriptApp.getScriptId(),out=(status,extra={})=>({status,overall:"PARTIAL",freshWholeScope:false,productionWritesAuthorized:false,...extra});
 if(!raw||!ir||!novelV6WorkspaceContextEntry_(runtime,gr))return out("WORKSPACE_EXCEPTION_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_EXCEPTION_BUSY");
 const retry="NOVEL_V6_WORKSPACE_EXCEPTION_RETRY",budget=runtime?.budget||NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:160000,fetch:0,drive:260,blob:180});novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,cfg=JSON.parse(raw),g=JSON.parse(gr),t=cfg.bindings?.transfer;
  if(!v6WorkspaceContextMode(cfg,writer,runtime)||!t)return out("WORKSPACE_EXCEPTION_SETUP_REQUIRED");
  const {c,b,current:metadataCurrent}=v6VisibleConfigContext_(cfg),{f,scope}=novelV6WorkspaceContextFence_(budget,p,gr,raw,cfg,runtime),valid=()=>f.current()&&metadataCurrent()&&p.getProperty(I)===ir&&p.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
  if(!valid()||!scope.privateFolder(b.folderId)||!scope.privateFolder(t.journalFolderId))return out("WORKSPACE_EXCEPTION_PRIVATE_SETUP_REQUIRED");
  const storage={...novelV5PrivateIO_(t.journalFolderId,writer),lock:fn=>fn()},base=novelV5PrivateIO_(b.folderId,writer),inventory={...base,head:k=>base.head("RULE_UPGRADE_"+k),lock:fn=>fn(),put:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");},setHead:()=>{throw Error("WORKSPACE_EXCEPTION_INVENTORY_READ_ONLY");}};
  const same=(a,z)=>S.canonical(a)===S.canonical(z),unified=runtime?.mode==="UNIFIED_WORKSPACE_V1";
  const progress=unified?S.build(storage,"v6_workspace_exception_catalog").loadHeader()?.state.progress:null,ps=S.build(storage,"v6_workspace_pair_plan"),resume=!!progress?.fixedSnapshot&&!progress.complete&&progress.fixedSnapshot.controlPin===runtime?.controlPin;
  // A resumed historical generation needs only the current pair header
  // for live scope validation, not a second complete pair row inventory.
  const pair=resume?ps.loadHeader():ps.load();if(runtime!==null&&(!pair||pair.state.binding!==runtime.binding||pair.state.policyPin!==runtime.policyPin||!same(pair.state.workspaceRoot,runtime.workspaceRoot)))return out("WORKSPACE_EXCEPTION_RUNTIME_SCOPE_CHANGED");
  const fixed=unified?v6WorkspaceExceptionFixedContext(S,inventory,storage,pair,runtime.controlPin,progress):null;
  const ctx=fixed?fixed.ctx:v6WorkspaceExceptionContext(S,inventory,pair),view=fixed?fixed.inventory:inventory;
  const current=x=>{budget.check();return x===ctx&&valid()&&scope.privateFolder(b.folderId)&&scope.privateFolder(t.journalFolderId)&&(fixed?.resume===true||same(storage.head("v6_workspace_pair_plan"),ctx.pairPtr)&&Object.entries(ctx.heads).every(([k,v])=>same(inventory.head(k),v)));};
  return {...runV6WorkspaceExceptionSweep(S,{...storage,context:()=>ctx,current,page:(x,request)=>v6VisibleJoinRead(S,view,request,b.rootId,()=>current(x),ctx.rosterSnapshot)},b.rootId,100),logicalCalls:budget.counts()};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_EXCEPTION_DEFERRED":"WORKSPACE_EXCEPTION_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts()});}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6WorkspaceExceptionCatalog(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},DOC="application/vnd.google-apps.document",own={ownedByMe:true,shared:false,trashed:false,tags:{},size:null};
 function fixture(){
  let seq=0,heads=new Map(),objects=new Map(),f={current:true,pages:0,change:false,observedGroups:new Set()},io={digest:hash,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="j"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
  const row=(id,name,parent,extra={})=>({id,name,mime:DOC,parents:[parent],version:"1",epoch:"e",status:"OBSERVED",originMeta:own,...extra});
  const make=(scope,rows,extra={})=>S.build(io,scope).transaction(null,()=>({schema:1,scope,revision:0,phase:"LIVE",complete:true,epoch:"e",rows:Object.fromEntries(rows.map(r=>[r.id,r])),receipts:{},...extra}));
  const user=[row("rootDoc","root note","root"),row("direct","chapter","parent"),row("outside","other note","outsideFolder"),row("conflict","original","parent")];
  make("inventory_user",user);make("v6_shared_visible",[...user,row("visible","visible note","external",{originMeta:{...own,ownedByMe:false,shared:true}})]);
  const members=Array.from({length:18},(_,i)=>"d"+String(i).padStart(2,"0")),rosterRows=Object.fromEntries(members.map(id=>[id,{id,visible:id!=="d17",generation:1,status:"LIVE"}]));
  S.build(io,"v6_shared_roster").transaction(null,()=>({schema:1,scope:"v6_shared_roster",revision:0,phase:"DISPATCH",rows:rosterRows,receipts:{}}));
  for(const id of members)make("v6_shared_drive_"+id,id==="d00"?[row("cross","first","d00",{driveId:"d00",originMeta:{...own,ownedByMe:false}})]:id==="d16"?[row("cross","second","d16",{driveId:"d16",originMeta:{...own,ownedByMe:false}}),row("lastShared","late","d16",{driveId:"d16",originMeta:{...own,ownedByMe:false}})]:id==="d17"?[row("oldShared","old","d17",{driveId:"d17"})]:[],{membership:1});
  f.pair={ptr:{id:"pair",sha256:hash("pair")},state:{inventoryRevision:0,inventoryEpoch:"e",rows:{route:{path:"小說/Test/chapter.md",profile:"DOC_MARKDOWN_V1",drive:{id:"direct",version:"1",parentId:"parent",name:"chapter"}}}}};
  f.ctx=()=>v6WorkspaceExceptionContext(S,io,f.pair);
  const current=x=>f.current&&C(x.heads)===C(f.ctx().heads)&&x.pin===f.ctx().pin;
  // The pure runner uses the actual multi-corpus join and checkpoint store.
  const runIO={...io,context:f.ctx,current,page:(x,r)=>{f.pages++;f.observedGroups.add(r.driveIds.join(","));const z=v6VisibleJoinRead(S,io,r,"root",()=>current(x));if(f.change)f.current=false;return z;}};
  f.step=()=>runV6WorkspaceExceptionSweep(S,runIO,"root",2);f.state=()=>S.build(io,"v6_workspace_exception_catalog").load()?.state;f.finish=()=>{for(let i=0;i<100;i++){const z=f.step();if(z.status.includes("SNAPSHOT_"))return z;if(z.status.includes("REVIEW")||z.status.includes("CHANGED"))throw Error(C(z));}throw Error("exception sweep incomplete");};f.io=io;f.members=members;return f;
 }
 let f=fixture(),r=f.finish(),s=f.state();
 ok("all roster groups and buckets automatically traversed including over sixteen drives",r.status==="WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE"&&f.observedGroups.size===2&&r.pages>=32);
 ok("root file, outside file, direct path and individually shared file distinguished",s.rows.rootDoc.disposition==="ROOT_FILE_REVIEW"&&s.rows.outside.disposition==="OUTSIDE_OR_HELD_WORKSPACE_REVIEW"&&s.rows.direct.disposition==="DIRECT_PAIR_METADATA_HINT"&&s.rows.visible.disposition==="SHARED_OR_UNCERTAIN_REVIEW");
 ok("cross-group same ID contradiction preserved as conflict",s.rows.cross.disposition==="CROSS_SCOPE_METADATA_CONFLICT"&&s.rows.cross.observations.length===2);
 ok("last member observed and retired member retained without absence inference",s.rows.lastShared.disposition==="SHARED_OR_UNCERTAIN_REVIEW"&&s.rows.oldShared.disposition==="HISTORY_KEEP");
 ok("unique IDs not double counted across repeated user/visible groups",r.uniqueIds===Object.keys(s.rows).length&&r.uniqueIds===8);
 ok("no source or content permission from census",r.sourceWrites===0&&r.freshWholeScope===false&&Object.values(s.rows).every(x=>!x.publicationAuthorized&&!x.contentReadAuthorized&&!x.deletionAuthorized));
 const n=f.pages;ok("complete snapshot replay does not rescan",f.step().status==="WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE"&&f.pages===n);
 const user=S.build(f.io,"inventory_user");user.transaction(0,x=>({...x,revision:1,rows:{...x.rows,direct:{...x.rows.direct,version:"2"}}}));
 ok("changed metadata generation restarts without deleting old rows",f.step().status==="WORKSPACE_EXCEPTION_GENERATION_PINNED"&&f.state().rows.direct);
 r=f.finish();ok("stale pair cannot auto-admit changed file",f.state().rows.direct.disposition==="CROSS_SCOPE_METADATA_CONFLICT"&&r.directPairMetadataCurrent===false);
 f=fixture();f.step();f.change=true;ok("pointer/control change during page blocks durable cursor advance",f.step().status==="WORKSPACE_EXCEPTION_PIN_CHANGED"&&f.state().progress.pages===0);
 f=fixture();const vis=S.build(f.io,"v6_shared_visible");vis.transaction(0,x=>({...x,revision:1,complete:false}));r=f.finish();ok("partial visible corpus never reports complete coverage",r.status==="WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL"&&r.freshWholeScope===false);
 // Continuous metadata changes must not restart a diagnostic generation.
 f=fixture();
 const ps=S.build(f.io,"v6_workspace_pair_plan"),control=hash("unified control");
 ps.transaction(null,()=>({schema:1,scope:"v6_workspace_pair_plan",revision:0,binding:hash("binding"),policyPin:hash("policy"),workspaceRoot:{writeRootId:"root"},inventoryRevision:0,inventoryEpoch:"e",rows:f.pair.state.rows,receipts:{}}));
 const fixedStep=(pin=control)=>{
  const prior=f.state()?.progress,resume=!!prior?.fixedSnapshot&&!prior.complete&&prior.fixedSnapshot.controlPin===pin,x=v6WorkspaceExceptionFixedContext(S,f.io,f.io,resume?ps.loadHeader():ps.load(),pin,prior),current=ctx=>f.current&&ctx===x.ctx&&(x.resume||x.matchLive());
  return runV6WorkspaceExceptionSweep(S,{...f.io,context:()=>x.ctx,current,page:(ctx,request)=>v6VisibleJoinRead(S,x.inventory,request,"root",()=>current(ctx),ctx.rosterSnapshot)},"root",2);
 };
 ok("unified diagnostic captures exact immutable scope heads",fixedStep().status==="WORKSPACE_EXCEPTION_GENERATION_PINNED"&&!!f.state().progress.fixedSnapshot);
 const gen=f.state().progress.generation,initial=f.state().progress.fixedSnapshot,live=S.build(f.io,"inventory_user");
 for(let i=0;i<80&&!f.state().progress.complete;i++){
  const h=live.load();live.transaction(h.state.revision,x=>({...x,revision:x.revision+1,rows:{...x.rows,direct:{...x.rows.direct,version:String(i+2)}}}));
  f.io.setHead("inventory_user_empty_cursor",{cursor:"c"+i});
  const z=fixedStep();if(z.status!=="WORKSPACE_EXCEPTION_PAGE_SAVED"||f.state().progress.generation!==gen)throw Error("fixed snapshot lost progress");
 }
 ok("global census finishes despite continuously changing live user heads",f.state().progress.complete&&f.state().progress.generation===gen&&f.state().rows.direct.disposition==="DIRECT_PAIR_METADATA_HINT");
 ok("next generation observes new metadata but retains completed historical summary",fixedStep().status==="WORKSPACE_EXCEPTION_GENERATION_PINNED"&&f.state().progress.generation!==gen&&f.state().lastCompleted.generation===gen);
 const cap=v6WorkspaceExceptionFixedContext(S,f.io,f.io,ps.loadHeader(),control,f.state().progress),roster=cap.ctx.rosterSnapshot,refIds=new Set([roster.ptr.id,...roster.manifest.shards.map(z=>z.id)]),get=f.io.get,reads=[];
 // The context has already read and verified the entire roster under
 // this invocation's lock. Reuse it only inside the metadata join.
 cap.inventory.get=k=>{if(refIds.has(k))reads.push(k);return get(k);};
 const req={bucket:0,limit:2,after:null,driveIds:cap.ctx.groups[0]},z=v6VisibleJoinRead(S,cap.inventory,req,"root",()=>true,roster);
 ok("historical join reuses invocation-verified roster rather than fetching its 16 shards again",z.status==="VISIBLE_JOIN_PAGE_OBSERVED"&&reads.length===0);
 const liveRoster=S.build(f.io,"v6_shared_roster");liveRoster.transaction(0,x=>({...x,revision:1}));
 let pointerHeld=false;try{v6VisibleJoinRead(S,f.io,req,"root",()=>true,roster);}catch(_){pointerHeld=true;}
 ok("reused roster cannot masquerade as a different live pointer",pointerHeld);
 const p0=f.state().progress,wrong={...p0,fixedSnapshot:{...p0.fixedSnapshot,sourcePin:hash("fake")}};let rejected=false;
 try{v6WorkspaceExceptionFixedContext(S,f.io,f.io,ps.load(),control,wrong);}catch(e){rejected=true;}
 ok("tampered fixed snapshot fails closed",rejected);
 ok("changed control starts distinct generation rather than reusing old authority",fixedStep(hash("new control")).status==="WORKSPACE_EXCEPTION_GENERATION_PINNED"&&f.state().progress.fixedSnapshot.controlPin===hash("new control"));
 ok("fixed diagnostic never asserts current direct pair or fresh whole scope",fixedStep().snapshotMode==="IMMUTABLE_HISTORICAL_METADATA"&&!fixedStep().freshWholeScope);
 return a;
}
