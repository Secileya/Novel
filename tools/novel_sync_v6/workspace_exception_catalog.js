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
 return {pin,groups,active,heads,rosterObserved:roster?.phase==="DISPATCH",directFresh,direct,pairPtr:pair?.ptr||null};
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
  const empty={generation:ctx.pin,group:0,bucket:0,after:null,pagePin:null,snapshotPin:null,complete:false,coverageObserved:ctx.rosterObserved===true,counts:{},uniqueIds:0,pages:0};
  if(prior&&prior.rootId!==rootId)return out("WORKSPACE_EXCEPTION_ROOT_CHANGED");
  if(!prior||prior.progress?.generation!==ctx.pin){
   if(!io.current(ctx))return out("WORKSPACE_EXCEPTION_PIN_CHANGED");
   if(!prior)store.transaction(null,()=>({schema:1,scope,rootId,revision:0,progress:empty,rows:{},receipts:{}}));
   else store.transactionKeys(prior.revision,[],s=>({...s,revision:s.revision+1,progress:empty}));
   return out("WORKSPACE_EXCEPTION_GENERATION_PINNED",{groups:ctx.groups.length,priorHistoryRetained:!!prior,directPairMetadataCurrent:ctx.directFresh});
  }
  const p=prior.progress;
  if(!Number.isSafeInteger(p.group)||p.group<0||p.group>ctx.groups.length||!Number.isSafeInteger(p.bucket)||p.bucket<0||p.bucket>=16||p.after!==null&&!v6SharedFileId(p.after)||typeof p.complete!=="boolean"||p.complete!==(p.group===ctx.groups.length)||!Number.isSafeInteger(p.uniqueIds)||p.uniqueIds<0||!p.counts||Object.values(p.counts).some(x=>!Number.isSafeInteger(x)||x<0)||Object.values(p.counts).reduce((s,x)=>s+x,0)!==p.uniqueIds)throw Error("WORKSPACE_EXCEPTION_PROGRESS");
  if(p.complete)return out(p.coverageObserved?"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE":"WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_PARTIAL",{groups:ctx.groups.length,pages:p.pages,uniqueIds:p.uniqueIds,counts:p.counts,olderGenerationsRetained:true,directPairMetadataCurrent:ctx.directFresh});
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
  return out("WORKSPACE_EXCEPTION_PAGE_SAVED",{group:next.group,bucket:next.bucket,groups:ctx.groups.length,pages:next.pages,uniqueIds:next.uniqueIds,counts:next.counts,coverageObserved:next.coverageObserved});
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
  const pair=S.build(storage,"v6_workspace_pair_plan").load();if(runtime!==null&&(!pair||pair.state.binding!==runtime.binding||pair.state.policyPin!==runtime.policyPin||S.canonical(pair.state.workspaceRoot)!==S.canonical(runtime.workspaceRoot)))return out("WORKSPACE_EXCEPTION_RUNTIME_SCOPE_CHANGED");
  const ctx=v6WorkspaceExceptionContext(S,inventory,pair),same=(a,z)=>S.canonical(a)===S.canonical(z);
  const current=x=>{budget.check();return x===ctx&&valid()&&scope.privateFolder(b.folderId)&&scope.privateFolder(t.journalFolderId)&&same(storage.head("v6_workspace_pair_plan"),ctx.pairPtr)&&Object.entries(ctx.heads).every(([k,v])=>same(inventory.head(k),v));};
  return {...runV6WorkspaceExceptionSweep(S,{...storage,context:()=>ctx,current,page:(x,request)=>v6VisibleJoinRead(S,inventory,request,b.rootId,()=>current(x))},b.rootId,100),logicalCalls:budget.counts()};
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
 return a;
}
