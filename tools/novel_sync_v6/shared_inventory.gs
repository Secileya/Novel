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
