/* V6 independent shared-drive metadata census. No source bytes, routes, grants or public writes. */
function v6SharedDriveId(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,140}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function v6SharedToken(x){return typeof x==="string"&&x.length>0&&x.length<=4096;}
function v6SharedCheckpointScope(x){return x==="v6_shared_roster"||typeof x==="string"&&x.startsWith("v6_shared_drive_")&&v6SharedDriveId(x.slice(16));}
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
  const valid=s.schema===1&&s.scope===scope&&Number.isSafeInteger(s.revision)&&Number.isSafeInteger(s.round)&&s.round>0&&["ROSTER","DISPATCH"].includes(s.phase)&&Array.isArray(s.seen)&&s.seen.length<=256&&s.seen.every(x=>/^[a-f0-9]{64}$/.test(x))&&(s.cursor===null||v6SharedToken(s.cursor))&&(s.after===null||v6SharedDriveId(s.after))&&Object.keys(s.rows).length<=2000&&Object.entries(s.rows).every(([id,r])=>v6SharedDriveId(id)&&r.id===id&&typeof r.visible==="boolean"&&Number.isSafeInteger(r.generation)&&r.generation>0&&Number.isSafeInteger(r.seenRound)&&r.seenRound<=s.round&&["NOT_SCANNED","LIST","REPLAY","LIVE","RESCAN_REQUIRED","ACCESS_REVIEW","PROVIDER_REVIEW","NOT_OBSERVED"].includes(r.status));
  if(!valid)throw Error("V6_SHARED_ROSTER_STATE");
  function commit(n){check();const result=roster.transaction(load?s.revision:null,()=>({...n,revision:s.revision+1}));s=result.state;load={state:s};return s;}
  function summary(status){const a=Object.values(s.rows),active=a.filter(r=>r.visible);return {status,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION",sharedProgress:{round:s.round,rosterComplete:s.phase==="DISPATCH",observed:active.length,historical:a.length-active.length,live:active.filter(r=>r.status==="LIVE").length,review:active.filter(r=>["ACCESS_REVIEW","PROVIDER_REVIEW"].includes(r.status)).length},freshWholeScope:false};}
  function restartRoster(status){commit({...s,round:s.round+1,phase:"ROSTER",cursor:null,seen:[],after:null});return summary(status);}
  const denied=e=>[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code))&&!e?.v5Deferred;
  const expired=e=>Number(e?.httpStatus||e?.statusCode||e?.code)===410||e?.ruleInventoryCursorExpired===true;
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
  return record(latest.state.phase);
 });
}
function novelV6SharedInventoryLane_(cfg){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const c=nsRuleInventoryConfig_(),b=c.cfg,current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&same(JSON.parse(raw||"null"),cfg)&&cfg.sharedMetadataApproved===true&&b.sharedMetadataApproved===true;
 if(!current()||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||b.rootId!==cfg.bindings.transfer.rootId||!same(b.v6TransferBinding,cfg.bindings.transfer)||!same(b.v6PlacementBinding,cfg.bindings.placement))throw Error("V6_SHARED_METADATA_APPROVAL");
 const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 return v6SharedInventoryStep(NovelV5Store,NovelV5Ledger,NovelV5Drive,nsRuleInventoryIO_(c),v6SharedProvider(api,c.core,b),{current,epoch:()=>Utilities.getUuid()});
}
