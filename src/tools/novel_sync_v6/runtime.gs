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
function v6SafeRouteReading60(m,safe){
 const p=m?.pageProgress,extra=p&&Number.isSafeInteger(p.completed)&&Number.isSafeInteger(p.total)&&p.completed>=1&&p.completed<=p.total&&p.total<=512?{pageProgress:{completed:p.completed,total:p.total}}:{};
 if(m?.attempted===false&&m.bytesVerified===false&&["READING_CONFLICT_ROUTE_REVIEW","READING_STAGE_IDENTITY_REVIEW"].includes(m.status))return {attempted:0,bytesVerified:0,renderVerified:false,status:m.status};
 if(m?.attempted===true&&typeof m.bytesVerified==="boolean")return {attempted:1,bytesVerified:m.bytesVerified?1:0,renderVerified:false,status:safe(m.status),...extra};
 if(Number.isSafeInteger(m?.attempted)&&m.attempted>=1&&m.attempted<=4&&Number.isSafeInteger(m.bytesVerified)&&m.bytesVerified>=0&&m.bytesVerified<=m.attempted)return {attempted:m.attempted,bytesVerified:m.bytesVerified,renderVerified:false,...extra};
 return null;
}
function v6SafeNativeReadingProgress(m){
 if(!m||typeof m.attempted!=="boolean"||typeof m.bytesVerified!=="boolean"||m.bytesVerified&&!m.attempted)return null;
 return {attempted:m.attempted,bytesVerified:m.bytesVerified,historyOnly:true,currentSourceVerified:false};
}
function v6SafeSharedCoverageProgress(m){
 if(!m||typeof m.attempted!=="boolean"||typeof m.passRecorded!=="boolean"||typeof m.snapshotAdvanced!=="boolean"||![m.processed,m.verified].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=8192)||m.verified>m.processed||m.total!==null&&(!Number.isSafeInteger(m.total)||m.total<0||m.total>8192||m.processed>m.total)||m.total===null&&m.processed!==0||m.passRecorded&&(m.total===null||m.processed!==m.total)||m.unresolved!==null&&(!Number.isSafeInteger(m.unresolved)||m.unresolved<0||m.unresolved>500000))return null;
 return {attempted:m.attempted,processed:m.processed,total:m.total,verified:m.verified,unresolved:m.unresolved,passRecorded:m.passRecorded,snapshotAdvanced:m.snapshotAdvanced,historyOnly:true,currentSourceVerified:false,attachmentsVerified:false,revisionHistoryVerified:false};
}

/* Cross-lane cooldown: logical request groups, NOT provider quota counters.
 * A fetch limit may be GitHub or Google; conservatively defer fetch work,
 * while metadata-only lanes can still progress. Drive/Blob share a group. */
function v6SharedBudget64(props){
 const key=lane=>{if(!["drive","blob","fetch"].includes(lane))throw Error("V6_BUDGET_SERVICE");return "NOVEL_V6_RUNTIME_PROVIDER_RETRY_"+(lane==="fetch"?"FETCH":"GOOGLE");};
 const read=lane=>{const n=Number(props.getProperty(key(lane))||0);if(!Number.isSafeInteger(n)||n<0)throw Error("V6_BUDGET_RETRY_STATE");return n;};
 return {read,write:(lane,until)=>{if(!Number.isSafeInteger(until)||until<0)throw Error("V6_BUDGET_RETRY_DEADLINE");const k=key(lane),v=String(Math.max(read(lane),until));props.setProperty(k,v);if(props.getProperty(k)!==v)throw Error("V6_BUDGET_RETRY_READBACK");}};
}
function v6RuntimeProviderWait64(shared,lane,cfg=null){
 const google=shared.read("drive");
 return (cfg?.privatePreservationMarginBytes!==undefined&&["DRIVE","NATIVE"].includes(lane)||["MIRROR","GITHUB_READING","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH","ROUTE_NATIVE_READING","NATIVE_READING","READING_ENTRY","SHARED_COVERAGE","SHARED_PRESERVATION","FAMILY_GENERATION"].includes(lane))?Math.max(google,shared.read("fetch")):google;
}
function v6InventoryBatchLimit64(cfg){
 const n=cfg.inventoryBatchSize===undefined?1:cfg.inventoryBatchSize;
 if(!Number.isSafeInteger(n)||n<1||n>4)throw Error("V6_INVENTORY_BATCH_CONFIG");return n;
}
/* Per-page durable transaction, bounded by same invocation budget. No
 * accumulated in-memory page is reported committed before readback. */
function v6InventoryBatch64(env,limit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("V6_INVENTORY_BATCH_CONFIG");
 let last=null,steps=0;
 const result=(status,retryAt=0)=>({...last,status,overall:"PARTIAL",...(retryAt?{retryAt}:{}),inventoryBatch:{limit,committedSteps:steps,historyOnly:true}});
 for(let i=0;i<limit;i++){
  try{
   if(!env.current())return result("INVENTORY_BATCH_INPUT_CHANGED");
   env.reserve();
   const r=env.step();
   if(!r||typeof r.status!=="string"||!Number.isSafeInteger(r.revision)||r.revision<0||!["LIST","REPLAY","LIVE","RESCAN_REQUIRED"].includes(r.phase))throw Error("V6_INVENTORY_BATCH_RESULT");
   if(last&&r.revision<last.revision)throw Error("V6_INVENTORY_BATCH_ROLLBACK");
   last=r;steps++;
   if(!env.current())return result("INVENTORY_BATCH_INPUT_CHANGED");
   if(["NO_CHANGE","EMPTY_CURSOR_ADVANCED"].includes(r.status)||r.metadataCoverage==="USER_SCOPE_LIST_AND_REPLAY_COMPLETE"||r.phase==="RESCAN_REQUIRED")return result(r.status);
  }catch(e){if(e?.v5Deferred)return result("INVENTORY_BATCH_DEFERRED",Number(e.retryAt)||0);if(steps)return result("INVENTORY_BATCH_REVIEW_REQUIRED");throw e;}
 }
 return result(last.status);
}
function v6SafeInventoryBatch64(m){
 return m&&Number.isSafeInteger(m.limit)&&m.limit>=1&&m.limit<=4&&Number.isSafeInteger(m.committedSteps)&&m.committedSteps>=0&&m.committedSteps<=m.limit?{limit:m.limit,committedSteps:m.committedSteps,historyOnly:true}:null;
}
/* Cache verified control bytes only within this budget invocation. Live
 * location, version, checksum, owner-only ACL, and binding checks remain
 * mandatory. Missing provider SHA-256 falls back to full byte read. */
const v6ControlCaches64=new WeakMap();
function v6FixedControlCachedRead64(io,b,cache){
 const key=JSON.stringify([b.writerId,b.folderId,b.fileId,b.bytes,b.digest]),old=cache.get(key);let observed=null,used=false,loaded=null;
 const meta=k=>{const m=io.meta(k);if(k===b.fileId){
  if(used&&(!m||m.sha256Checksum!==b.digest||m.version!==observed?.version||m.name!==observed?.name))throw Error("V6_RUNTIME_CONTROL_CACHE_CHANGED");
  observed=m;
 }return m;};
 const read=k=>{
  if(k===b.fileId&&old&&observed?.sha256Checksum===b.digest&&observed.version===old.version&&observed.name===old.name){used=true;return {...old.raw};}
  const r=io.read(k);loaded={raw:r,version:observed?.version,name:observed?.name};return r;
 };
 const r=readV6LegacySnapshot({...io,meta,read},b);
 if(!used&&loaded&&observed?.sha256Checksum===b.digest&&loaded.version===observed.version&&loaded.name===observed.name){
  if(cache.size>=8&&!cache.has(key))cache.delete(cache.keys().next().value);
  cache.set(key,{...loaded,raw:{...loaded.raw}});
 }
 return r;
}
function testV6RuntimeEfficiency64(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},p=new Map(),props={getProperty:k=>p.get(k)??null,setProperty:(k,v)=>p.set(k,v)},shared=v6SharedBudget64(props),limits={ms:75000,fetch:10,drive:10,blob:10};let now=1000,local=0,fetches=0;
 const mk=()=>NovelV5Budget.create(()=>now,()=>local,t=>local=t,limits,shared),a=mk();
 try{a.call("fetch",()=>++fetches);a.http(429,{"Retry-After":"120"});}catch(e){ok("observed HTTP cooldown propagated",e.v5Deferred&&e.retryAt===121000&&shared.read("fetch")===121000);}
 local=0;const b=mk();ok("another lane cannot hit blocked fetch but metadata can proceed",fails(()=>b.call("fetch",()=>++fetches))&&b.call("drive",()=>true)&&fetches===1);
 ok("scheduler skips only fetch-dependent work during fetch cooldown",v6RuntimeProviderWait64(shared,"MIRROR")===121000&&v6RuntimeProviderWait64(shared,"INVENTORY")===0&&v6RuntimeProviderWait64(shared,"DRIVE",{privatePreservationMarginBytes:1})===121000);
 ok("reserve blocks before mutation when required fetch unavailable",fails(()=>b.reserve({fetch:1,drive:2},1000)));
 now=121001;local=0;ok("cooldown expiry permits fetch again",mk().call("fetch",()=>++fetches)===2);
 const d=mk();try{d.call("drive",()=>{throw Error("daily quota exceeded")});}catch(e){ok("Drive quota protects all Google lanes",e.v5Deferred&&shared.read("blob")===now+3600000&&v6RuntimeProviderWait64(shared,"INVENTORY")===now+3600000);}
 shared.write("drive",now+1);ok("shorter cooldown cannot erase existing provider deadline",shared.read("drive")===now+3600000);
 local=0;ok("local invocation exhaustion never fabricates global cooldown",(()=>{const x=NovelV5Budget.create(()=>now,()=>0,()=>{}, {...limits,fetch:0},shared);const before=shared.read("fetch");return fails(()=>x.call("fetch",()=>true))&&shared.read("fetch")===before;})());
 ok("invalid reserve cannot bypass accounting",fails(()=>mk().reserve({unknown:1},10))&&fails(()=>mk().reserve({fetch:-1},10)));
 function inv(){const f={i:0,live:true,res:0,failAt:0,changeAt:0};f.env={current:()=>f.live,reserve:()=>{if(++f.res===f.failAt){const e=Error("limit");e.v5Deferred=true;e.retryAt=123;throw e;}},step:()=>{const i=++f.i;if(i===f.changeAt)f.live=false;return {status:"INVENTORY_PAGE_COMMITTED",revision:i,phase:i===4?"LIVE":i===3?"REPLAY":"LIST",metadataCoverage:i===4?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}};return f;}
 let f=inv(),r=v6InventoryBatch64(f.env,4);ok("four durable pages per tick until complete",r.inventoryBatch.committedSteps===4&&r.phase==="LIVE"&&f.i===4);
 f=inv();f.failAt=3;r=v6InventoryBatch64(f.env,4);ok("budget interruption preserves last two page outcomes",r.status==="INVENTORY_BATCH_DEFERRED"&&r.inventoryBatch.committedSteps===2&&r.revision===2&&r.retryAt===123);
 f=inv();f.changeAt=2;r=v6InventoryBatch64(f.env,4);ok("revocation stops remaining pages",r.status==="INVENTORY_BATCH_INPUT_CHANGED"&&r.inventoryBatch.committedSteps===2&&f.i===2);
 f=inv();f.env.step=()=>({status:"NO_CHANGE",phase:"LIVE",revision:8,metadataCoverage:"USER_SCOPE_LIST_AND_REPLAY_COMPLETE"});r=v6InventoryBatch64(f.env,4);ok("idle inventory never polls four times",r.inventoryBatch.committedSteps===1&&f.res===1);
 ok("batch limit bounded, health metrics redacted",fails(()=>v6InventoryBatchLimit64({inventoryBatchSize:5}))&&v6SafeInventoryBatch64({limit:4,committedSteps:5})===null&&v6SafeInventoryBatch64({limit:4,committedSteps:3,secret:"x"}).secret===undefined);
 const H="a".repeat(64),binding={writerId:"w",folderId:"folder",fileId:"file",ownerApproved:true,digest:H,bytes:2},folder={id:"folder",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false,version:"1"},file={id:"file",name:"policy",mimeType:"application/json",parents:["folder"],ownedByMe:true,shared:false,trashed:false,version:"2",size:"2",sha256Checksum:H},cache=new Map();let reads=0,acl=0,allowed=true,after=false,metas=0;
 const io={held:()=>true,writerId:()=>"w",meta:k=>k==="file"?{...file,...(after&&++metas===2?{sha256Checksum:"b".repeat(64)}:{})}:{...folder},ownerOnly:()=>{acl++;return allowed;},read:()=>{reads++;return {text:"{}",bytes:2,digest:H};},digestText:()=>H};
 v6FixedControlCachedRead64(io,binding,cache);v6FixedControlCachedRead64(io,binding,cache);ok("same sealed control uses one byte read and checks ACL every observation",reads===1&&acl===8);
 file.version="3";v6FixedControlCachedRead64(io,binding,cache);ok("new version requires fresh bytes even when hash unchanged",reads===2);
 delete file.sha256Checksum;v6FixedControlCachedRead64(io,binding,cache);v6FixedControlCachedRead64(io,binding,cache);ok("missing provider checksum always reads bytes",reads===4);
 allowed=false;ok("revoked ACL cannot use cache",fails(()=>v6FixedControlCachedRead64(io,binding,cache))&&reads===4);
 allowed=true;file.sha256Checksum=H;v6FixedControlCachedRead64(io,binding,cache);const oldReads=reads;after=true;metas=0;
 ok("checksum changing during cached observation is rejected",fails(()=>v6FixedControlCachedRead64(io,binding,cache))&&reads===oldReads);
 // Exercise the real inventory store, adapter and ledger across a deferred
 // multi-page pass; the next invocation must recover the persisted cursor.
 const S=NovelV5Store,L=NovelV5Ledger,R=createRuleInventory(NovelV5Drive,createRuleCore()),heads=new Map(),objects=new Map();let seq=0,locked=false;
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const storage={digest,lock:fn=>{if(locked)throw Error("nested");locked=true;try{return fn();}finally{locked=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,JSON.parse(JSON.stringify(v))),put:(scope,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
 const item=(id,parent)=>({id,version:"1",name:id+".txt",mime:"text/plain",parents:[parent]}),seen=[];
 const provider={start:()=>"c0",list:(scope,c)=>{seen.push(c);return c===null?{items:[item("rootFile","root")],next:"p2"}:{items:[item("deepFile","deep")],next:null};},changes:(scope,c)=>({items:[item("newFile","root")],next:null,final:"c1"})};
 const run=stop=>NovelV5InventoryRuntime.withStore(S,storage,store=>{let calls=0;return v6InventoryBatch64({current:()=>true,reserve:()=>{if(++calls===stop){const e=Error("budget");e.v5Deferred=true;throw e;}},step:()=>{const x=R.tick(L,store,provider,"user","epoch"),h=store.loadHeader().state;return {status:x.status||"INVENTORY_PAGE_COMMITTED",phase:h.phase,revision:h.revision,metadataCoverage:h.phase==="LIVE"&&h.complete?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}},4);});
 const first=run(3);ok("real store persists first list page before interruption",first.status==="INVENTORY_BATCH_DEFERRED"&&first.inventoryBatch.committedSteps===2&&first.phase==="LIST"&&seen.length===1);
 const second=run(0),state=NovelV5InventoryRuntime.withStore(S,storage,store=>store.load().state,true);
 ok("real store resumes second list page and replay without missing root/deep/new files",second.phase==="LIVE"&&second.inventoryBatch.committedSteps===2&&state.complete===true&&["rootFile","deepFile","newFile"].every(k=>state.rows[k]?.id===k)&&seen.length===2&&seen[1]==="p2");
 return out;
}

/* 67: scheduling, explicit private resume, and actual tick share the same lane guard. */
/* The scoped source writer and the derivative-only writer retain distinct
 * owner-approved controls. A private discovery binding is never a grant. */
function v6ScopedSourceMode58(c){
 const g=c?.bindings?.git;
 return !!(c?.scopedPublication58===true&&c.publicWritesEnabled===true&&c.enabled===true&&c.isolated===true&&c.scheduleApproved===true&&Array.isArray(c.lanes)&&c.lanes.includes("DRIVE")&&!c.lanes.includes("REVERSE_MATCH")&&g?.enabled===true&&g.ownerApproved===true&&g.repository==="Secileya/Novel"&&g.branch==="main"&&Number.isSafeInteger(g.maxBytes)&&g.maxBytes>=1&&g.maxBytes<=20*1024*1024);
}
function v6PrivateDiscoveryMode02(c){
 return c?.publicWritesEnabled===false||v6ScopedSourceMode58(c);
}
function v6RuntimeConfigValid67(cfg,writer){
 // The old mirror/auto-route runtime must never run under unified mode.
 if(cfg?.workspaceUnifiedMode!==undefined)return false;
 const lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING","NATIVE","NATIVE_READING","ROUTE_NATIVE_READING","READING_ENTRY","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH","SHARED_INVENTORY","SHARED_VISIBILITY","SHARED_PRESERVATION","SHARED_COVERAGE","FAMILY_GENERATION"];
 return !(!cfg||cfg.privateDiscovery02!==undefined&&(!v6DiscoveryBindingValid02(cfg.privateDiscovery02)||!v6PrivateDiscoveryMode02(cfg))||cfg.scopedPublication58===true&&cfg.publicWritesEnabled===true&&(!v6ScopedSourceMode58(cfg)||cfg.lanes?.includes("GITHUB_READING")&&!v6GithubReadingEnabled62(cfg))||cfg.bootstrapApproved===true||cfg.nativeSetupApproved===true||cfg.readingSetupApproved===true||cfg.enabled!==true||cfg.isolated!==true||cfg.writerId!==writer||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.lanes)||!cfg.lanes.length||new Set(cfg.lanes).size!==cfg.lanes.length||cfg.lanes.some(x=>!lanes.includes(x))||cfg.lanes.includes("FAMILY_GENERATION")&&cfg.familyGenerationApproved04!==true||cfg.lanes.includes("REVERSE_MATCH")&&(cfg.reverseMatchApproved!==true||cfg.publicWritesEnabled!==false)||cfg.lanes.includes("NATIVE_READING")&&(cfg.nativeReadingApproved!==true||cfg.nativeReadingScheduleApproved!==true)||cfg.githubReading62&&!v6GithubReadingEnabled62(cfg)||cfg.lanes.includes("ROUTE_NATIVE_READING")&&cfg.privateRouteReadingApproved!==true||cfg.lanes.includes("READING_ENTRY")&&cfg.privateRouteReadingApproved!==true&&(cfg.nativeReadingApproved!==true||cfg.nativeReadingEntryApproved!==true)||cfg.lanes.includes("SHARED_INVENTORY")&&cfg.sharedMetadataApproved!==true||cfg.lanes.includes("SHARED_VISIBILITY")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true)||cfg.lanes.includes("SHARED_PRESERVATION")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.sharedPreservationApproved!==true)||cfg.lanes.includes("SHARED_COVERAGE")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.sharedPreservationApproved!==true||cfg.sharedCoverageApproved!==true));
}
/* B07/B08: spread the existing logical daily allowance across the local
 * day. The 120s initial burst accommodates one crash-safe reservation.
 * This is not a provider quota and does not increase the daily cap. */
function v6PacedAllowance08(elapsedMs){
 if(!Number.isSafeInteger(elapsedMs)||elapsedMs<0||elapsedMs>=86400000)throw Error("V6_RUNTIME_DAY_CLOCK");
 return Math.min(3600000,120000+Math.floor(elapsedMs*3480000/86400000));
}
function v6LocalDayElapsed08(clock){
 const m=/^([0-9]{2}):([0-9]{2}):([0-9]{2})[.]([0-9]{3})$/.exec(clock);
 if(!m||+m[1]>23||+m[2]>59||+m[3]>59)throw Error("V6_RUNTIME_DAY_CLOCK");
 return ((+m[1]*60 + +m[2])*60 + +m[3])*1000 + +m[4];
}
/* Preserve the old wheel for small/legacy/non-five-minute configurations.
 * The full prepared profile has three fast lanes, four reading slots and
 * two maintenance slots per hour. Oldest-ready within each group prevents
 * maintenance starvation; no lane or persisted checkpoint is removed. */
function v6CadencePick08(cfg,state,now,wait){
 const fast=["INVENTORY","MIRROR","DRIVE"],readingNames=new Set(["NATIVE","FAMILY_GENERATION","ROUTE_NATIVE_READING","READING_ENTRY","GITHUB_READING","NATIVE_READING"]);
 if(cfg.intervalMinutes!==5||cfg.workIndexEnabled!==true||cfg.catchUpMirror!==true||cfg.lanes.length<8||!fast.every(k=>cfg.lanes.includes(k))||cfg.lanes.includes("LEGACY"))return null;
 const ready=k=>Math.max(state.lanes[k]?.retryAt||0,wait(k))<=now;
 const phase=state.next%12,reading=cfg.lanes.filter(k=>readingNames.has(k)),background=cfg.lanes.filter(k=>!fast.includes(k)&&!readingNames.has(k));
 const oldest=ks=>ks.filter(ready).sort((a,b)=>(state.lanes[a]?.lastStart??-1)-(state.lanes[b]?.lastStart??-1)||cfg.lanes.indexOf(a)-cfg.lanes.indexOf(b))[0]||null;
 const catchUp=!["NO_DUE_WORK","NO_REVIEWED_JOBS"].includes(state.lanes.MIRROR?.lastStatus);
 const spareReading=reading.length<4&&reading.every(k=>Number.isSafeInteger(state.lanes[k]?.lastStart)&&now-state.lanes[k].lastStart<=30*60000);
 let lane=phase%2===0?(ready(fast[(phase/2)%3])?fast[(phase/2)%3]:null):[3,9].includes(phase)?oldest(background):phase===7&&catchUp&&spareReading&&ready("MIRROR")?"MIRROR":oldest(reading);
 if(!lane)lane=oldest(cfg.lanes);
 return lane?{lane,next:(phase+1)%12}:null;
}
function createV6Runtime(env){
 const out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),safe=s=>typeof s==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(s)?s:"REVIEW_REQUIRED";
 function tick(cfg){
  if(!v6RuntimeConfigValid67(cfg,env.writerId()))return out("RUNTIME_CONFIG_REQUIRED");
  const now=env.now(),day=env.day(now),lease=env.uuid();
  const selected=env.atomic(()=>{
   if(typeof env.current==="function"&&!env.current())return out("RUNTIME_CONFIG_CHANGED");
   let s=env.read();
   if(!s){if(cfg.initializeHealth!==true)return out("RUNTIME_HEALTH_INITIALIZATION_REQUIRED");s={schema:1,revision:cfg.revision,day,chargedMs:0,next:0,lanes:{},lease:null};}
   if(s.schema!==1||s.revision>cfg.revision||!Number.isSafeInteger(s.next)||s.next<0||!Number.isSafeInteger(s.chargedMs)||s.chargedMs<0||!s.lanes||typeof s.lanes!=="object")throw Error("V6_RUNTIME_HEALTH_INVALID");
   if(s.lease&&s.lease.until>now)return out("RUNTIME_BUSY");
   if(s.lease){const x=s.lanes[s.lease.lane]||{};s.lanes[s.lease.lane]={...x,lastStatus:"INTERRUPTED_REVIEW",lastEnd:now,failures:(x.failures||0)+1};s.lease=null;}
   if(s.day!==day){s.day=day;s.chargedMs=0;}
   // Reserve elapsed allowance even for crashes; never report this as Google quota.
   if(s.chargedMs+120000>3600000){env.write(s);return out("RUNTIME_DAILY_ALLOWANCE");}
   if(typeof env.dayElapsedMs==="function"&&s.chargedMs+120000>v6PacedAllowance08(env.dayElapsedMs(now))){env.write(s);return out("RUNTIME_PACED_ALLOWANCE");}
   // Catch-up adds slots, never removes the ordinary lanes. Completion is only
   // a scheduling hint; the actual legacy lane revalidates the bound snapshot.
   const wheel=cfg.lanes.flatMap(k=>k==="LEGACY"&&cfg.catchUpLegacy===true&&s.lanes.LEGACY?.lastStatus!=="LEGACY_IMPORT_COMPLETE"||k==="MIRROR"&&cfg.catchUpMirror===true&&!["NO_DUE_WORK","NO_REVIEWED_JOBS"].includes(s.lanes.MIRROR?.lastStatus)?[k,k,k]:[k]);
   const wait=k=>typeof env.providerWait==="function"?env.providerWait(k):0;
   const cadence=v6CadencePick08(cfg,s,now,wait);
   let lane=cadence?.lane||null;
   if(cadence)s.next=cadence.next;
   else for(let n=0;n<wheel.length;n++){
    const i=(s.next+n)%wheel.length,k=wheel[i],x=s.lanes[k]||{};
    if(Math.max(x.retryAt||0,wait(k))<=now){lane=k;s.next=(i+1)%wheel.length;break;}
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
   const nativeReadingProgress=["NATIVE_READING","ROUTE_NATIVE_READING"].includes(lane)?v6SafeNativeReadingProgress(result?.nativeReadingProgress):null;
   const sharedCoverageProgress=lane==="SHARED_COVERAGE"?v6SafeSharedCoverageProgress(result?.sharedCoverageProgress):null;
   const individual=(!!result?.workIndex||nativeReadingProgress?.attempted===true||sharedCoverageProgress?.attempted===true)&&!failed&&!/DEFERRED|COOLDOWN/.test(status);
   const byteBatch=lane==="BYTE_AUDIT"?v6SafeByteBatch(result?.byteBatch,safe):null;
   const workBatch=["DRIVE","MIRROR"].includes(lane)?v6SafeWorkBatch(result?.workBatch,safe):null;
   const count=review?(x.failures||0)+1:0;
   s.lanes[lane]={...x,lastEnd:ended,lastStatus:status,lastDurationMs:Math.max(0,ended-now),failures:count,retryAt:Math.max(retryAt,review&&!individual?ended+Math.min(3600000,60000*2**Math.min(count,5)):0),lastNonReview:review?x.lastNonReview||null:ended,...(lane==="INVENTORY"?{privateControlRefreshStatus:safe(result?.privateControlRefreshStatus||(/PRIVATE_ROUTE_UPDATE/.test(status)?status:"NO_PRIVATE_ROUTE_UPDATE")),inventoryBatch:v6SafeInventoryBatch64(result?.inventoryBatch)}:{}),...(lane==="LEGACY"&&result?.progress&&["next","total","imported","skipped"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)?{progress:result.progress}:{}),...(["DRIVE","MIRROR"].includes(lane)&&result?.discovery?{discovery:result.discovery}:{}),...(lane==="NATIVE"&&result?.nativeProgress?{nativeProgress:{task:safe(result.nativeProgress.task),plannedItems:Number(result.nativeProgress.plannedItems)||0,historyOnly:true}}:{}),...(["NATIVE_READING","ROUTE_NATIVE_READING"].includes(lane)?{nativeReadingProgress}:{}),...(lane==="DRIVE"&&result?.binaryAudit?{binaryDiagnosticStatus:safe(result.binaryAudit.status)}:{}),...(lane==="DRIVE"&&result?.routeReading?{routeReadingProgress:v6SafeRouteReading60(result.routeReading,safe)}:{}),...(lane==="DRIVE"&&(result?.privateProject||result?.privateProjectProgress)?{privateProjectProgress:v6SafePrivateProjectProgress09(result,safe)}:{}),...(lane==="AUDIT"&&result?.progress&&["next","total"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)&&result.progress.next<=result.progress.total?{auditProgress:{next:result.progress.next,total:result.progress.total,snapshotComplete:result.progress.snapshotComplete===true&&result.progress.next===result.progress.total,freshByteReadback:false}}:{}),...(["DRIVE","MIRROR"].includes(lane)?{workBatch,workLatency:v6SafeWorkLatency08(result?.workLatency||result?.workIndex?.latency)||x.workLatency||null}:{}),...(lane==="BYTE_AUDIT"?{byteBatch}:{}),...(lane==="REVERSE_MATCH"&&result&&["processed","total","exactArchiveCandidates","review"].every(k=>Number.isSafeInteger(result[k])&&result[k]>=0)&&result.processed<=result.total&&result.total<=128&&result.exactArchiveCandidates+result.review===result.processed?{reverseMatchProgress:{processed:result.processed,total:result.total,exactArchiveCandidates:result.exactArchiveCandidates,review:result.review,historyOnly:true}}:{}),...(lane==="SHARED_INVENTORY"?{sharedProgress:v6SafeSharedProgress(result?.sharedProgress)}:{}),...(lane==="SHARED_VISIBILITY"?{visibleProgress:v6SafeVisibleProgress(result?.visibleProgress)}:{}),...(lane==="SHARED_PRESERVATION"?{sharedPreservationProgress:v6SafeSharedPreservationProgress(result?.sharedPreservationProgress)}:{}),...(lane==="SHARED_COVERAGE"?{sharedCoverageProgress}:{}),...(lane==="BYTE_AUDIT"&&result?.byteAudit&&Number.isSafeInteger(result.byteAudit.sequence)&&result.byteAudit.sequence>0?{byteAudit:{sequence:result.byteAudit.sequence,kind:safe(result.byteAudit.kind),resultStatus:safe(result.byteAudit.resultStatus),freshByteReadback:result.byteAudit.freshByteReadback===true,routeComparison:result.byteAudit.routeComparison?safe(result.byteAudit.routeComparison):null,stageComparison:result.byteAudit.stageComparison?safe(result.byteAudit.stageComparison):null,mirrorComparison:result.byteAudit.mirrorComparison?safe(result.byteAudit.mirrorComparison):null,formatStatus:result.byteAudit.formatStatus?safe(result.byteAudit.formatStatus):null,nativeExportMeasured:result.byteAudit.nativeExportMeasured===true}}:{}),...(lane==="FRESH_COVERAGE"&&result?.coverage&&["next","totalBuckets","processed","total","indexSequence","latestSequence"].every(k=>Number.isSafeInteger(result.coverage[k])&&result.coverage[k]>=0)&&result.coverage.next<=result.coverage.totalBuckets&&result.coverage.processed<=result.coverage.total?{freshCoverage:{next:result.coverage.next,totalBuckets:result.coverage.totalBuckets,processed:result.coverage.processed,total:result.coverage.total,indexSequence:result.coverage.indexSequence,latestSequence:result.coverage.latestSequence,snapshotComplete:result.coverage.complete===true&&result.coverage.next===result.coverage.totalBuckets&&result.coverage.processed===result.coverage.total,indexAdvanced:result.coverage.indexAdvanced===true,freshReadbackNow:false}}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&typeof result?.catalogStatus==="string"?{catalogStatus:safe(result.catalogStatus)}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&result?.deltaMetrics?{deltaMetrics:v6SafeDeltaMetrics(result.deltaMetrics,safe)}:{})};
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
 const props=PropertiesService.getScriptProperties(),w=v6EffectivePrivateControl(props,name,ScriptApp.getScriptId()),b=w.binding;
 if(!b||b.writerId!==ScriptApp.getScriptId()||!held()||b.bytes>1024*1024)return null;
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={held,writerId:()=>ScriptApp.getScriptId(),meta:k=>v6CheckPrivateControlFolder(w,novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}))),ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},read:k=>{const x=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=x.getBytes();return {text:x.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())};
 let cache=v6ControlCaches64.get(budget);if(!cache){cache=new Map();v6ControlCaches64.set(budget,cache);}
 const r=v6FixedControlCachedRead64(io,b,cache);
 if(!w.current()||!held())throw Error("V6_RUNTIME_CONTROL_CHANGED");
 return {...JSON.parse(r.text),digest:r.digest};
}

function v6RuntimePrerequisiteStatus06(pending,active,setup,nativeSetup,readingReady){
 if(pending&&!active)return "PRIVATE_CONTROL_INSTALL_PENDING";
 if(setup&&(setup.schema!==1||setup.next!==8))return "BOOTSTRAP_REVIEW_REQUIRED";
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4))return "NATIVE_SETUP_REQUIRED";
 if(!readingReady)return "READING_SETUP_REQUIRED";
 return null;
}
function novelV6RuntimeTick(event){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(raw||"null");
 if(cfg?.workspaceUnifiedMode!==undefined){
  const denied={status:"UNIFIED_RUNTIME_OBSERVER_REQUIRED",overall:"PARTIAL",productionWritesAuthorized:false};
  if(cfg.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||cfg.enabled!==true||cfg.scheduleApproved!==true||!cfg.unifiedAcceptance)return denied;
  const observer=typeof novelV6WorkspaceScheduledObserver_==="function"?novelV6WorkspaceScheduledObserver_(event):null;
  return observer?novelV6UnifiedWorkspaceRuntimeStep_(observer):denied;
 }
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");try{return fn();}finally{l.releaseLock();}};
 const healthKey="NOVEL_V6_RUNTIME_HEALTH",setup=JSON.parse(props.getProperty("NOVEL_V6_BOOTSTRAP_PROGRESS")||"null"),nativeSetup=JSON.parse(props.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")||"null");
 const ready=v6RuntimePrerequisiteStatus06(props.getProperty(V6_PRIVATE_CONTROL_PENDING),props.getProperty(V6_PRIVATE_CONTROL_ACTIVE),setup,nativeSetup,v6ReadingSetupReady(cfg,JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),JSON.parse(props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null")));
 if(ready)return novelV6NoticeAfterTick06(props,raw,cfg,atomic,{status:ready,overall:"PARTIAL"});
 const shared=v6SharedBudget64(props);
 const env={now:()=>Date.now(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),dayElapsedMs:t=>v6LocalDayElapsed08(Utilities.formatDate(new Date(t),"Asia/Taipei","HH:mm:ss.SSS")),uuid:()=>Utilities.getUuid(),writerId:()=>ScriptApp.getScriptId(),atomic,providerWait:k=>v6RuntimeProviderWait64(shared,k,cfg),current:()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,read:()=>JSON.parse(props.getProperty(healthKey)||"null"),write:s=>{const v=JSON.stringify(s);props.setProperty(healthKey,v);if(props.getProperty(healthKey)!==v)throw Error("V6_RUNTIME_HEALTH_READBACK");},run:lane=>{
  if(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_RUNTIME_CONFIG_CHANGED");
  const key="NOVEL_V6_RUNTIME_RETRY_"+lane,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),t=>props.setProperty(key,String(t)),["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)?{ms:75000,fetch:220,drive:300,blob:180}:lane==="AUDIT"?{ms:75000,fetch:20,drive:240,blob:160}:["NATIVE_READING","ROUTE_NATIVE_READING","READING_ENTRY","GITHUB_READING"].includes(lane)?{ms:75000,fetch:260,drive:190,blob:100}:lane==="SHARED_COVERAGE"?{ms:75000,fetch:180,drive:300,blob:180}:{ms:75000,fetch:180,drive:150,blob:80},shared);
  if(novelV5ActiveBudget_)throw Error("V6_RUNTIME_NESTED_BUDGET");
  novelV5ActiveBudget_=budget;
  try{return novelV6RunLane_(cfg,lane,budget,atomic);}finally{novelV5ActiveBudget_=null;}
 }};
 return novelV6NoticeAfterTick06(props,raw,cfg,atomic,createV6Runtime(env).tick(cfg),true);
}

// Explicit owner invocation; no legacy fallback or second writer. The
// same activated observer verifies the real effective principal and clock.
function novelV6SyncNow(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),denied={status:"UNIFIED_RUNTIME_OBSERVER_REQUIRED",overall:"PARTIAL",productionWritesAuthorized:false};
 if(c?.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.enabled!==true||c.scheduleApproved!==true||!c.unifiedAcceptance)return denied;
 const observer=typeof novelV6WorkspaceScheduledObserver_==="function"?novelV6WorkspaceScheduledObserver_():null;
 return observer?novelV6UnifiedWorkspaceRuntimeStep_(observer,true):denied;
}

function novelV6RuntimeHealth(){
 const p=PropertiesService.getScriptProperties(),s=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId())return {status:"RUNTIME_CONFIG_REQUIRED",overall:"PARTIAL"};
 if(c.workspaceUnifiedMode==="UNIFIED_WORKSPACE_V1"){
  const wheel=JSON.parse(p.getProperty("NOVEL_V6_UNIFIED_RUNTIME_WHEEL")||"null"),roster=JSON.parse(p.getProperty("NOVEL_V6_WORKSPACE_WRITER_ROSTER")||"null"),clocks=v6RuntimeClockTriggers66(),bound=v6ClockRoster66(clocks)&&clocks.length===1&&clocks[0].id===roster?.triggerId;
  return {status:wheel?"UNIFIED_HEALTH_OBSERVED":"UNIFIED_HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:wheel,legacyLeaseRetained:!!s?.lease,enabled:c.enabled===true,matchingTriggers:clocks.filter(t=>t.handler==="novelV6RuntimeTick").length,clockIdentityObserved:bound,coverage:"UNIFIED_LOCAL_SCHEDULER_ONLY",releaseAuthorized:false};
 }
 return {status:s?"HEALTH_OBSERVED":"HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:s,enabled:c.enabled===true,matchingTriggers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick").length,coverage:c.sharedMetadataApproved===true&&c.sharedVisibilityApproved===true&&c.lanes?.includes("SHARED_VISIBILITY")?"REVIEWED_SCOPES_AND_OPTIONAL_VISIBLE_METADATA_ONLY":c.sharedMetadataApproved===true&&c.lanes?.includes("SHARED_INVENTORY")?"REVIEWED_SCOPES_USER_AND_OPTIONAL_SHARED_METADATA_ONLY":"REVIEWED_SCOPES_AND_USER_INVENTORY_ONLY"};
}

/* Shared validation for first scheduling and explicit private resume.
 * Neither grants publication nor touches any other Apps Script project. */
function v6RuntimeSchedulePrerequisites66(c,writer,setup,nativeSetup,readingInv,readingProgress){
 if(!v6RuntimeConfigValid67(c,writer)||c.scheduleApproved!==true||![5,10,15,30].includes(c.intervalMinutes))throw Error("V6_SCHEDULE_EXPLICIT_APPROVAL_REQUIRED");
 if(setup&&(setup.schema!==1||setup.next!==8))throw Error("V6_BOOTSTRAP_INCOMPLETE");
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4)||c.lanes?.includes("NATIVE")&&!nativeSetup)throw Error("V6_NATIVE_SETUP_INCOMPLETE");
 if(!v6ReadingSetupReady(c,readingInv,readingProgress))throw Error("V6_READING_SETUP_INCOMPLETE");
 if(c.lanes?.includes("NATIVE_READING")&&(!v6NativeReadingScheduleEnabled(c,readingInv)||!c.bindings?.reading||!readingProgress))throw Error("V6_NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED");
 if(c.lanes?.includes("ROUTE_NATIVE_READING")&&(c.privateRouteReadingApproved!==true||!c.bindings?.reading||!readingProgress||!nativeSetup))throw Error("V6_ROUTE_NATIVE_READING_SETUP_REQUIRED");
 if(c.lanes?.includes("READING_ENTRY")&&(!v6ReadingEntryEnabled(c,readingInv)||!c.bindings?.reading||!readingProgress))throw Error("V6_READING_ENTRY_SCHEDULE_APPROVAL_REQUIRED");
 if(c.lanes?.includes("SHARED_COVERAGE")&&!v6SharedCoverageScheduleApproved(c,readingInv))throw Error("V6_SHARED_COVERAGE_SCHEDULE_APPROVAL_REQUIRED");
 return true;
}
function v6RuntimeClockTriggers66(){
 return ScriptApp.getProjectTriggers().map(t=>({handler:t.getHandlerFunction(),id:t.getUniqueId(),clock:t.getEventType()===ScriptApp.EventType.CLOCK&&t.getTriggerSource()===ScriptApp.TriggerSource.CLOCK}));
}
function v6ClockRoster66(t){
 return Array.isArray(t)&&t.length<=1&&t.every(x=>x?.handler==="novelV6RuntimeTick"&&x.clock===true&&typeof x.id==="string"&&x.id.length>0);
}
function v6InstallScheduleClock66(env,c){
 const out=(status,present=false)=>({status,overall:"PARTIAL",schedulePresent:present});
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 let t=env.triggers();if(!v6ClockRoster66(t))return out("SCHEDULE_TRIGGER_REVIEW");
 if(t.length===1)return env.current()?out("SCHEDULE_ALREADY_PRESENT",true):out("SCHEDULE_CONFIG_CHANGED");
 let lost=false;
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 try{env.create(c.intervalMinutes);}catch(e){lost=true;}
 t=env.triggers();
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 if(!v6ClockRoster66(t))return out("SCHEDULE_TRIGGER_REVIEW");
 return t.length===1?out(lost?"SCHEDULE_RECOVERED":"SCHEDULE_CREATED",true):out("SCHEDULE_CREATE_UNCERTAIN");
}

// Final activation has a circular prerequisite: all seven gates and
// zero writers must be proven before creating the sole clock, while
// normal author work requires the exact observed active clock ID.
// Stage the clock while disabled, bind it to the approved roster, and
// never enable runtime or mutate registry/data in this operation.
function v6StageUnifiedRuntimeClock(S,io){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),sign=b=>({...b,seal:io.digest(C(b))}),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return io.digest(C(b))===seal;};
 const out=(status,extra={})=>({status,overall:"PARTIAL",enabled:false,productionWritesAuthorized:false,publicationAuthorized:false,releaseAuthorized:false,...extra});
 return io.atomic(()=>{
  const c=io.config(),r=io.roster(),g=io.authority.releaseGrant?.(),writer=io.writerId();
  if(!id(writer)||!c||c.writerId!==writer||c.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.isolated!==true||c.enabled!==false||c.scheduleApproved!==false||c.publicWritesEnabled!==false||c.bindings?.git?.enabled!==false||c.bindings.git.ownerApproved!==false||c.privateDiscovery02!==undefined||c.scopedPublication58===true||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||!Number.isSafeInteger(c.revision)||c.revision<1||![5,10,15,30].includes(c.intervalMinutes))return out("UNIFIED_CLOCK_PAUSED_CONFIG_REQUIRED");
  if(!valid(r)||r.schema!==1||r.mode!=="WORKSPACE_WRITER_ROSTER_V1"||r.ownerApproved!==true||r.writerId!==writer||r.triggerId!==null||!valid(g)||g.writerId!==writer||r.binding!==g.binding||r.workspaceRootId!==g.workspaceRootId||r.sourceSha256!==g.sourceSha256)return out("UNIFIED_CLOCK_ROSTER_REQUIRED");
  const probe={writerId:writer,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal},base={schema:1,kind:"WORKSPACE_UNIFIED_CLOCK_STAGE_V1",writerId:writer,configSha256:io.digest(C(v6UnifiedClockConfigIdentity(c))),pausedRosterSeal:r.seal,releaseSeal:g.seal,intervalMinutes:c.intervalMinutes},sameBase=x=>x&&Object.keys(base).every(k=>eq(x[k],base[k])),noLease=()=>!io.legacyHealth()?.lease&&!io.unifiedHealth()?.lease;
  const guard=()=>io.current()===true&&eq(io.config(),c)&&eq(io.roster(),r)&&io.authority.releaseGrantCurrent(g)===true&&noLease();
  if(!guard())return out("UNIFIED_CLOCK_DRAIN_OR_CONTROL_REQUIRED");
  let prior=io.intent(),clocks=io.triggers();
  if(!v6ClockRoster66(clocks))return out("UNIFIED_CLOCK_TRIGGER_REVIEW");
  if(prior&&(!valid(prior)||!sameBase(prior)||!["CREATE_RESERVED","CLOCK_OBSERVED"].includes(prior.phase)||Object.keys(prior).sort().join(",")!==[...Object.keys(base),"phase","triggerId","seal"].sort().join(",")||prior.phase==="CREATE_RESERVED"&&prior.triggerId!==null||prior.phase==="CLOCK_OBSERVED"&&!id(prior.triggerId)))return out("UNIFIED_CLOCK_INTENT_REVIEW");
  if(!prior){
   if(clocks.length)return out("UNIFIED_CLOCK_UNBOUND_TRIGGER_REVIEW");
   if(v6WorkspaceAuthorReleaseReadiness(S,io.authority,probe,true)!==true||!guard()||io.triggers().length!==0)return out("UNIFIED_CLOCK_SEVEN_GATES_REQUIRED");
   // Write and read back the reservation before the one provider call.
   // Even a crash before the call is uncertain; never issue another create
   // merely because a later listing is empty.
   prior=sign({...base,phase:"CREATE_RESERVED",triggerId:null});io.saveIntent(prior);
   if(!eq(io.intent(),prior)||!guard()||io.triggers().length!==0)return out("UNIFIED_CLOCK_RESERVATION_REVIEW");
   try{io.create(c.intervalMinutes);}catch(_){/* only actual trigger readback can settle */}
   if(!guard()||!eq(io.intent(),prior))return out("UNIFIED_CLOCK_RESERVATION_REVIEW");
   clocks=io.triggers();
  }
  if(!v6ClockRoster66(clocks)||clocks.length!==1)return out("UNIFIED_CLOCK_CREATE_UNCERTAIN",{reservationRetained:true});
  const triggerId=clocks[0].id;
  if(!id(triggerId)||prior.phase==="CLOCK_OBSERVED"&&prior.triggerId!==triggerId)return out("UNIFIED_CLOCK_TRIGGER_REVIEW",{reservationRetained:true});
  const settled=sign({...base,phase:"CLOCK_OBSERVED",triggerId});
  if(!eq(prior,settled)){if(!guard()||!eq(io.intent(),prior))return out("UNIFIED_CLOCK_RESERVATION_REVIEW");io.saveIntent(settled);}
  if(!eq(io.intent(),settled)||!guard()||!eq(io.triggers(),clocks))return out("UNIFIED_CLOCK_SETTLEMENT_REVIEW");
  const {seal,...rosterBody}=r,proposedRoster=sign({...rosterBody,triggerId});
  return out("UNIFIED_CLOCK_STAGED_DISABLED",{schedulePresent:true,stageSeal:settled.seal,proposedRoster,activeRosterVerified:false,runtimeObserverVerified:false,activationRequired:true});
 });
}
// Internal owner-controlled adapter. No public trigger/install entrypoint
// calls this until the independent observer transport is fully wired.
// All input properties remain unchanged; only private stage intent and
// at most one disabled clock can be created.
function novelV6UnifiedRuntimeStageClock_(observer){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),k="NOVEL_V6_RUNTIME_CONFIG",rk="NOVEL_V6_WORKSPACE_WRITER_ROSTER",ik="NOVEL_V6_UNIFIED_CLOCK_STAGE_V1",keys=[k,rk,"NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY"],raw=v6WorkspaceControlValues(p,keys),read=x=>JSON.parse(p.getProperty(x)||"null"),cfg=read(k),t=cfg?.bindings?.transfer,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
 const out=status=>({status,overall:"PARTIAL",enabled:false,productionWritesAuthorized:false,releaseAuthorized:false});
 if(!v6WorkspaceObserverContractPresent(observer)||!t||!Number.isSafeInteger(t.maxBytes)||t.maxBytes<1||novelV5ActiveBudget_)return out("UNIFIED_CLOCK_OBSERVER_REQUIRED");
 const current=()=>observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw),l=LockService.getScriptLock();if(!l.tryLock(5000))return out("UNIFIED_CLOCK_BUSY");
 try{
  if(!current())return out("UNIFIED_CLOCK_CONTROL_CHANGED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY"),v=>p.setProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY",String(v)),{ms:180000,fetch:280,drive:260,blob:180},v6SharedBudget64(p));
  novelV5ActiveBudget_=budget;
  const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,journalFolderId:t.journalFolderId,maxBytes:t.maxBytes},authority=novelV6WorkspaceReleaseAuthority_(b,budget,{...observer,held:()=>true,runtimeCurrent:current});
  return v6StageUnifiedRuntimeClock(S,{atomic:f=>f(),writerId:()=>writer,digest,config:()=>read(k),roster:()=>read(rk),legacyHealth:()=>read("NOVEL_V6_RUNTIME_HEALTH"),unifiedHealth:()=>read("NOVEL_V6_UNIFIED_RUNTIME_WHEEL"),current,authority,intent:()=>read(ik),saveIntent:x=>{const v=JSON.stringify(x);p.setProperty(ik,v);if(p.getProperty(ik)!==v)throw Error("UNIFIED_CLOCK_INTENT_READBACK");},triggers:v6RuntimeClockTriggers66,create:n=>ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(n).create()});
 }finally{novelV5ActiveBudget_=null;l.releaseLock();}
}

// Install the exact staged clock identity into the roster without enabling
// execution. The independent active-roster verifier must then read the
// actual project, all principal/legacy observations and all seven receipts.
// A failed readback leaves a disabled, recoverable handoff, never a grant.
function v6BindUnifiedRuntimeClock(S,io){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),sign=b=>({...b,seal:io.digest(C(b))}),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return io.digest(C(b))===seal;};
 const out=(status,extra={})=>({status,overall:"PARTIAL",enabled:false,productionWritesAuthorized:false,publicationAuthorized:false,releaseAuthorized:false,...extra});
 return io.atomic(()=>{
  const c=io.config(),r=io.roster(),stage=io.intent(),writer=io.writerId(),g=io.releaseGrant(),clocks=io.triggers();
  if(!id(writer)||!c||c.writerId!==writer||c.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.isolated!==true||c.enabled!==false||c.scheduleApproved!==false||c.publicWritesEnabled!==false||c.bindings?.git?.enabled!==false||c.bindings.git.ownerApproved!==false||c.privateDiscovery02!==undefined||c.scopedPublication58===true||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||!Number.isSafeInteger(c.revision)||c.revision<1||![5,10,15,30].includes(c.intervalMinutes))return out("UNIFIED_CLOCK_PAUSED_CONFIG_REQUIRED");
  if(!valid(stage)||Object.keys(stage).sort().join(",")!=="configSha256,intervalMinutes,kind,pausedRosterSeal,phase,releaseSeal,schema,seal,triggerId,writerId"||stage.schema!==1||stage.kind!=="WORKSPACE_UNIFIED_CLOCK_STAGE_V1"||stage.phase!=="CLOCK_OBSERVED"||stage.writerId!==writer||stage.configSha256!==io.digest(C(v6UnifiedClockConfigIdentity(c)))||stage.intervalMinutes!==c.intervalMinutes||!id(stage.triggerId)||!valid(g)||g.mode!=="WORKSPACE_AUTHOR_RELEASE_V1"||g.ownerApproved!==true||g.repository!=="Secileya/Novel"||g.ref!=="main"||g.writerId!==writer||g.seal!==stage.releaseSeal)return out("UNIFIED_CLOCK_STAGE_REQUIRED");
  if(!valid(r)||r.schema!==1||r.mode!=="WORKSPACE_WRITER_ROSTER_V1"||r.ownerApproved!==true||r.writerId!==writer||r.binding!==g.binding||r.workspaceRootId!==g.workspaceRootId||r.sourceSha256!==g.sourceSha256||r.triggerId!==null&&r.triggerId!==stage.triggerId||!v6ClockRoster66(clocks)||clocks.length!==1||clocks[0].id!==stage.triggerId)return out("UNIFIED_CLOCK_ROSTER_REQUIRED");
  const {seal,...body}=r,paused=sign({...body,triggerId:null}),bound=sign({...body,triggerId:stage.triggerId}),noLease=()=>!io.legacyHealth()?.lease&&!io.unifiedHealth()?.lease;
  if(paused.seal!==stage.pausedRosterSeal)return out("UNIFIED_CLOCK_ROSTER_REQUIRED");
  const guard=()=>io.current()===true&&eq(io.config(),c)&&eq(io.intent(),stage)&&eq(io.releaseGrant(),g)&&eq(io.triggers(),clocks)&&noLease();
  if(!guard())return out("UNIFIED_CLOCK_DRAIN_OR_CONTROL_REQUIRED");
  if(r.triggerId===null){
   if(!eq(io.roster(),paused))return out("UNIFIED_CLOCK_ROSTER_REQUIRED");
   // Control binding only. A crash or uncertain save is reconciled by
   // exact roster readback, with the runtime config still disabled.
   try{io.saveRoster(bound);}catch(_){}
  }
  if(!guard()||!eq(io.roster(),bound))return out("UNIFIED_CLOCK_BIND_READBACK_REQUIRED",{stageSeal:stage.seal});
  const a=io.authority(),probe={writerId:writer,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal};
  if(!a||v6WorkspaceAuthorReleaseCurrent(S,a,probe)!==true||!guard()||!eq(io.roster(),bound))return out("UNIFIED_CLOCK_INDEPENDENT_ACTIVE_REVIEW_REQUIRED",{stageSeal:stage.seal,rosterBound:true});
  return out("UNIFIED_CLOCK_BOUND_DISABLED",{stageSeal:stage.seal,rosterSeal:bound.seal,rosterBound:true,activeRosterVerified:true,allSevenReceiptsVerified:true,runtimeObserverVerified:false,activationRequired:true});
 });
}
// The independent observer must be supplied by the eventual owner
// transport. No public tick or schedule entrypoint is enabled here.
function novelV6UnifiedRuntimeBindClock_(observer){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),k="NOVEL_V6_RUNTIME_CONFIG",rk="NOVEL_V6_WORKSPACE_WRITER_ROSTER",ik="NOVEL_V6_UNIFIED_CLOCK_STAGE_V1",gk="NOVEL_V6_WORKSPACE_RELEASE_GRANT",keys=[k,gk,ik,"NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN"],raw=v6WorkspaceControlValues(p,keys),read=x=>JSON.parse(p.getProperty(x)||"null"),cfg=read(k),t=cfg?.bindings?.transfer,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
 const out=status=>({status,overall:"PARTIAL",enabled:false,productionWritesAuthorized:false,releaseAuthorized:false});
 if(!v6WorkspaceObserverContractPresent(observer)||!t||!Number.isSafeInteger(t.maxBytes)||t.maxBytes<1||novelV5ActiveBudget_)return out("UNIFIED_CLOCK_OBSERVER_REQUIRED");
 const current=()=>observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw),l=LockService.getScriptLock();if(!l.tryLock(5000))return out("UNIFIED_CLOCK_BUSY");
 try{
  if(!current())return out("UNIFIED_CLOCK_CONTROL_CHANGED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY"),v=>p.setProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY",String(v)),{ms:180000,fetch:280,drive:260,blob:180},v6SharedBudget64(p));
  novelV5ActiveBudget_=budget;
  const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,journalFolderId:t.journalFolderId,maxBytes:t.maxBytes};
  return v6BindUnifiedRuntimeClock(S,{atomic:f=>f(),writerId:()=>writer,digest,config:()=>read(k),roster:()=>read(rk),legacyHealth:()=>read("NOVEL_V6_RUNTIME_HEALTH"),unifiedHealth:()=>read("NOVEL_V6_UNIFIED_RUNTIME_WHEEL"),current,intent:()=>read(ik),releaseGrant:()=>read(gk),saveRoster:x=>{if(!current())throw Error("UNIFIED_CLOCK_CONTROL_CHANGED");const v=JSON.stringify(x);p.setProperty(rk,v);if(p.getProperty(rk)!==v)throw Error("UNIFIED_CLOCK_ROSTER_READBACK");},triggers:v6RuntimeClockTriggers66,authority:()=>novelV6WorkspaceReleaseAuthority_(b,budget,{...observer,held:()=>true,runtimeCurrent:current})});
 }finally{novelV5ActiveBudget_=null;l.releaseLock();}
}

// Only the exact staged disabled configuration can become enabled. The
// revision is advanced once; rollback/pause cannot replay an old stage.
function v6UnifiedClockConfigIdentity(c){if(!c)return c;const {unifiedAcceptance,...identity}=c;return identity;}
function v6UnifiedActivationPausedConfig(S,digest,c,stage){
 if(!c||!stage||stage.writerId!==c.writerId||stage.kind!=="WORKSPACE_UNIFIED_CLOCK_STAGE_V1"||stage.phase!=="CLOCK_OBSERVED"||c.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.isolated!==true||c.publicWritesEnabled!==false||!Number.isSafeInteger(c.revision)||c.revision<1||c.revision>=Number.MAX_SAFE_INTEGER||![5,10,15,30].includes(c.intervalMinutes)||stage.intervalMinutes!==c.intervalMinutes||c.bindings?.git?.enabled!==false||c.bindings.git.ownerApproved!==false||c.privateDiscovery02!==undefined||c.scopedPublication58===true||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true)return null;
 const identity=v6UnifiedClockConfigIdentity(c),paused=c.enabled===false&&c.scheduleApproved===false?identity:c.enabled===true&&c.scheduleApproved===true&&c.revision>1?{...identity,revision:c.revision-1,enabled:false,scheduleApproved:false}:null;
 return paused&&stage.configSha256===digest(S.canonical(paused))?paused:null;
}
// The caller is the explicit owner cutover path, not a clock callback.
// Reuse the exact bound-clock verifier, including all seven receipts and
// active roster readback. Only the two lifecycle flags/revision may change.
function v6ActivateUnifiedRuntimeClock(S,io,expectedStageSeal,expectedRosterSeal){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,releaseAuthorized:false,...extra});
 return io.atomic(()=>{
  const c=io.config(),stage=io.intent(),r=io.roster(),g=io.releaseGrant(),clocks=io.triggers();
  if(!H(expectedStageSeal)||!H(expectedRosterSeal)||stage?.seal!==expectedStageSeal||r?.seal!==expectedRosterSeal||r.triggerId!==stage.triggerId||!g||g.seal!==stage.releaseSeal)return out("UNIFIED_ACTIVATION_EXACT_BOUND_CLOCK_REQUIRED");
  const paused=v6UnifiedActivationPausedConfig(S,io.digest,c,stage);
  if(!paused||!v6ClockRoster66(clocks)||clocks.length!==1||clocks[0].id!==stage.triggerId)return out("UNIFIED_ACTIVATION_CONFIG_OR_CLOCK_REVIEW");
  const noLease=()=>!io.legacyHealth()?.lease&&!io.unifiedHealth()?.lease;
  const controls=()=>io.controlsCurrent()===true&&eq(io.intent(),stage)&&eq(io.roster(),r)&&eq(io.releaseGrant(),g)&&eq(io.triggers(),clocks)&&noLease();
  const current=()=>controls()&&io.current()===true&&eq(io.config(),c);
  if(!current())return out("UNIFIED_ACTIVATION_CONTROL_OR_DRAIN_REQUIRED");
  const bound=v6BindUnifiedRuntimeClock(S,{...io,atomic:f=>f(),config:()=>paused,current,saveRoster:()=>{throw Error("UNIFIED_ACTIVATION_ROSTER_WRITE_DENIED");}});
  if(bound.status!=="UNIFIED_CLOCK_BOUND_DISABLED"||bound.stageSeal!==expectedStageSeal||bound.rosterSeal!==expectedRosterSeal||!current())return out("UNIFIED_ACTIVATION_SEVEN_GATES_REQUIRED");
  // Persist the actual acceptance with the same single config save, only
  // after the complete independent activation check above succeeds.
  const acceptance=typeof io.acceptanceBinding==="function"?io.acceptanceBinding(c,stage,r,g):null;
  if(typeof io.acceptanceBinding==="function"&&!acceptance)return out("UNIFIED_ACTIVATION_ACCEPTANCE_BINDING_REQUIRED");
  const next={...paused,revision:paused.revision+1,enabled:true,scheduleApproved:true,...(acceptance?{unifiedAcceptance:acceptance}:{})};
  if(eq(c,next))return controls()&&eq(io.config(),next)?out("UNIFIED_ACTIVATION_CONFIG_ALREADY_ENABLED",{configEnabled:true,clockBound:true}):out("UNIFIED_ACTIVATION_READBACK_REVIEW");
  if(c.enabled!==false||!eq(v6UnifiedClockConfigIdentity(c),paused)||!current())return out("UNIFIED_ACTIVATION_CONTROL_OR_DRAIN_REQUIRED");
  // A single save; unknown response is read back, never blindly replayed.
  let lost=false;try{io.saveConfig(next);}catch(_){lost=true;}
  if(!controls()||!eq(io.config(),next))return out("UNIFIED_ACTIVATION_READBACK_REVIEW");
  return out(lost?"UNIFIED_ACTIVATION_CONFIG_RECOVERED":"UNIFIED_ACTIVATION_CONFIG_ENABLED",{configEnabled:true,clockBound:true});
 });
}
// Internal GAS adapter, available only to an independently wired owner
// activation path. No public caller or scheduled callback auto-activates.
function novelV6UnifiedRuntimeActivateClock_(observer,expectedStageSeal,expectedRosterSeal){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),k="NOVEL_V6_RUNTIME_CONFIG",rk="NOVEL_V6_WORKSPACE_WRITER_ROSTER",ik="NOVEL_V6_UNIFIED_CLOCK_STAGE_V1",gk="NOVEL_V6_WORKSPACE_RELEASE_GRANT",keys=[rk,ik,gk,"NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN"],raw=v6WorkspaceControlValues(p,keys),cr=p.getProperty(k),read=x=>JSON.parse(p.getProperty(x)||"null"),cfg=JSON.parse(cr||"null"),t=cfg?.bindings?.transfer,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
 const out=status=>({status,overall:"PARTIAL",productionWritesAuthorized:false,releaseAuthorized:false});
 if(!v6WorkspaceObserverContractPresent(observer)||!t||!Number.isSafeInteger(t.maxBytes)||t.maxBytes<1||novelV5ActiveBudget_)return out("UNIFIED_ACTIVATION_OBSERVER_REQUIRED");
 const controlsCurrent=()=>observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw),current=()=>controlsCurrent()&&p.getProperty(k)===cr,l=LockService.getScriptLock();if(!l.tryLock(5000))return out("UNIFIED_ACTIVATION_BUSY");
 try{
  if(!current())return out("UNIFIED_ACTIVATION_CONTROL_OR_DRAIN_REQUIRED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY"),v=>p.setProperty("NOVEL_V6_UNIFIED_RUNTIME_RETRY",String(v)),{ms:180000,fetch:280,drive:260,blob:180},v6SharedBudget64(p));
  novelV5ActiveBudget_=budget;
  const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,journalFolderId:t.journalFolderId,maxBytes:t.maxBytes};
  return v6ActivateUnifiedRuntimeClock(S,{atomic:f=>f(),writerId:()=>writer,digest,config:()=>read(k),roster:()=>read(rk),legacyHealth:()=>read("NOVEL_V6_RUNTIME_HEALTH"),unifiedHealth:()=>read("NOVEL_V6_UNIFIED_RUNTIME_WHEEL"),current,controlsCurrent,intent:()=>read(ik),releaseGrant:()=>read(gk),triggers:v6RuntimeClockTriggers66,authority:()=>novelV6WorkspaceReleaseAuthority_(b,budget,{...observer,held:()=>true,runtimeCurrent:current}),acceptanceBinding:(c,stage,r,g)=>{
   const index=read("NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"),email=Session.getEffectiveUser().getEmail();
   if(!current()||!index||typeof email!=="string"||!email.includes("@"))return null;
   // Do not enable a clock that the concrete daily adapter cannot run.
   // Retire old executable writers only after the independent owner
   // cutover/backup proof above; keep the prior source for rollback.
   if(!Array.isArray(r.legacy)||!r.legacy.length||r.legacy.length>32||r.legacy.some(x=>!x||typeof x.retirementSeal!=="string"||!(/^[a-f0-9]{64}$/).test(x.retirementSeal)||x.stoppedSourceSha256!==v6WorkspaceProjectSourceDigest(S,{digest},x.writerId,{scriptId:x.writerId,files:v6WorkspaceLegacyRetirementFiles()}).sha256))return null;
   const pin={acceptedAt:c.enabled===true?c.unifiedAcceptance?.acceptedAt:Date.now(),ownerPrincipalSha256:digest(S.canonical(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email.trim().toLowerCase()])),receiptIndexSha256:digest(S.canonical(index)),releaseSeal:g.seal,rosterSeal:r.seal,stageSeal:stage.seal};
   const next={...v6UnifiedClockConfigIdentity(c),revision:c.enabled===true?c.revision:c.revision+1,enabled:true,scheduleApproved:true,unifiedAcceptance:pin};
   return v6WorkspaceActivatedHistoryCurrent(S,digest,next,stage,r,g,read("NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE"),index)&&current()?pin:null;
  },saveConfig:x=>{if(!current())throw Error("UNIFIED_ACTIVATION_CONTROL_CHANGED");const v=JSON.stringify(x);p.setProperty(k,v);if(p.getProperty(k)!==v)throw Error("UNIFIED_ACTIVATION_READBACK");}},expectedStageSeal,expectedRosterSeal);
 }finally{novelV5ActiveBudget_=null;l.releaseLock();}
}

function testV6StageUnifiedRuntimeClock(S){
 const C=S.canonical,H="a".repeat(64),G="b".repeat(40),digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},seal=b=>({...b,seal:digest(C(b))}),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 const workspace={rootId:"new",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:G,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:G,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,migrationReadbackVerified:true,fullAcceptanceVerified:true,activeWriters:0},e={activation:{phase:"PRODUCTION_ACTIVATE",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_ACTIVATE",rootId:"new"}},receipts:Object.fromEntries(v6WorkspaceReleaseGates().map(k=>[k,H]))},g=seal({schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",binding:H,policyPin:H,scopeSeal:H,sourceSha256:H,workspaceRootId:"new",evidenceSha256:digest(C(e))}),r=seal({schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:"writer",binding:H,workspaceRootId:"new",sourceSha256:H,manifestSha256:H,fileSetSha256:H,sourceCommit:G,triggerId:null,legacy:[{writerId:"old",stoppedSourceSha256:H,stoppedStateSha256:H,handlers:["syncQuick"]}]}),cfg={writerId:"writer",workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",isolated:true,enabled:false,scheduleApproved:false,publicWritesEnabled:false,revision:4,intervalMinutes:5,bindings:{git:{enabled:false,ownerApproved:false}}},clock={handler:"novelV6RuntimeTick",id:"clock",clock:true},probe={writerId:"writer",binding:H,policyPin:H,scopeSeal:H};
 function fixture(){
  const f={cfg:{...cfg},roster:r,live:true,intent:null,clocks:[],legacyHealth:null,unifiedHealth:null,checks:0,creates:0,pre:0,active:0,allowed:true};
  const live=n=>({releaseSeal:g.seal,writerId:"writer",sourceSha256:H,workspaceRootId:"new",activeWorkspaceWriters:n,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true});
  const authority={digest,releaseGrant:()=>g,releaseEvidence:()=>e,releaseGrantCurrent:()=>f.live,verifyReleaseReceipts:()=>{f.checks++;return f.allowed;},preactivationState:()=>{f.pre++;return live(0);},liveReleaseState:()=>{f.active++;return live(1);}};
  f.io={atomic:x=>x(),writerId:()=>"writer",digest,config:()=>f.cfg,roster:()=>f.roster,legacyHealth:()=>f.legacyHealth,unifiedHealth:()=>f.unifiedHealth,current:()=>f.live,authority,intent:()=>f.intent,saveIntent:x=>{f.intent=x;},triggers:()=>f.clocks.slice(),create:n=>{if(n!==5||f.cfg.enabled||f.intent?.phase!=="CREATE_RESERVED")throw Error("unsafe create");f.creates++;f.clocks.push(clock);}};
  f.run=()=>v6StageUnifiedRuntimeClock(S,f.io);return f;
 }
 let f=fixture(),z=f.run();ok("all seven exact gates and independently zero writers precede one disabled clock",z.status==="UNIFIED_CLOCK_STAGED_DISABLED"&&f.checks===1&&f.pre===1&&f.active===0&&f.creates===1&&f.intent.phase==="CLOCK_OBSERVED"&&!f.cfg.enabled&&z.proposedRoster.triggerId==="clock"&&f.roster.triggerId===null&&!z.releaseAuthorized);
 ok("staged receipt resumes without new trigger or changing config or roster",C(f.run())===C(z)&&f.creates===1);
 f=fixture();f.allowed=false;ok("missing gate evidence blocks before intent or trigger",f.run().status==="UNIFIED_CLOCK_SEVEN_GATES_REQUIRED"&&!f.intent&&!f.creates);
 f=fixture();f.io.authority.preactivationState=()=>f.io.authority.liveReleaseState();ok("active writer cannot satisfy zero-writer staging",f.run().status==="UNIFIED_CLOCK_SEVEN_GATES_REQUIRED"&&!f.creates);
 f=fixture();ok("zero-writer readiness cannot authorize ordinary author work",v6WorkspaceAuthorReleaseReadiness(S,f.io.authority,probe,true)&&!v6WorkspaceAuthorReleaseCurrent(S,{...f.io.authority,liveReleaseState:f.io.authority.preactivationState},probe));
 f=fixture();f.unifiedHealth={lease:{id:"retained",until:0}};ok("interrupted unified lease never erased or bypassed",f.run().status==="UNIFIED_CLOCK_DRAIN_OR_CONTROL_REQUIRED"&&!f.creates);
 f=fixture();f.legacyHealth={lease:{id:"old",until:0}};ok("interrupted legacy lease also blocks",f.run().status==="UNIFIED_CLOCK_DRAIN_OR_CONTROL_REQUIRED"&&!f.creates);
 f=fixture();f.clocks=[clock];ok("unbound existing trigger not adopted",f.run().status==="UNIFIED_CLOCK_UNBOUND_TRIGGER_REVIEW"&&!f.creates);
 f=fixture();f.clocks=[{...clock,handler:"other"}];ok("foreign trigger untouched",f.run().status==="UNIFIED_CLOCK_TRIGGER_REVIEW"&&!f.creates);
 f=fixture();let create=f.io.create;f.io.create=n=>{create(n);throw Error("lost response");};ok("lost create response settles by exact readback while disabled",f.run().status==="UNIFIED_CLOCK_STAGED_DISABLED"&&f.creates===1&&!f.cfg.enabled);
 f=fixture();f.io.create=()=>{f.creates++;throw Error("unknown");};ok("unknown absent create does not retry on next invocation",f.run().status==="UNIFIED_CLOCK_CREATE_UNCERTAIN"&&f.run().status==="UNIFIED_CLOCK_CREATE_UNCERTAIN"&&f.creates===1&&f.intent.phase==="CREATE_RESERVED");
 f=fixture();create=f.io.create;f.io.create=n=>{create(n);f.live=false;};ok("revocation after create retains disabled reservation without authorization",f.run().status==="UNIFIED_CLOCK_RESERVATION_REVIEW"&&f.intent.phase==="CREATE_RESERVED"&&!f.cfg.enabled);f.live=true;ok("fresh exact readback resumes reserved observed clock without retry",f.run().status==="UNIFIED_CLOCK_STAGED_DISABLED"&&f.creates===1);
 f=fixture();f.run();f.clocks=[{...clock,id:"changed"}];ok("clock ID drift blocks staged receipt",f.run().status==="UNIFIED_CLOCK_TRIGGER_REVIEW"&&f.creates===1);
 f=fixture();f.run();f.cfg={...cfg,revision:5};ok("changed paused config cannot reuse stage intent",f.run().status==="UNIFIED_CLOCK_INTENT_REVIEW"&&f.creates===1);
 f=fixture();f.cfg={...cfg,enabled:true,scheduleApproved:true};ok("already enabled config cannot enter staging",f.run().status==="UNIFIED_CLOCK_PAUSED_CONFIG_REQUIRED"&&!f.creates);
 f=fixture();f.io.saveIntent=()=>{};ok("reservation readback failure prevents create",f.run().status==="UNIFIED_CLOCK_RESERVATION_REVIEW"&&!f.creates);
 function bindFixture(){
  const x=fixture();x.writes=0;x.bindIO={...x.io,releaseGrant:()=>g,authority:()=>x.io.authority,saveRoster:r=>{x.writes++;x.roster=r;}};x.bind=()=>v6BindUnifiedRuntimeClock(S,x.bindIO);return x;
 }
 f=bindFixture();ok("no stage cannot bind any roster",f.bind().status==="UNIFIED_CLOCK_STAGE_REQUIRED"&&!f.writes);
 f.run();z=f.bind();ok("actual staged identity binds once and independently checks all seven gates and active writer while disabled",z.status==="UNIFIED_CLOCK_BOUND_DISABLED"&&z.activeRosterVerified&&z.allSevenReceiptsVerified&&!z.runtimeObserverVerified&&!z.releaseAuthorized&&!f.cfg.enabled&&f.writes===1&&f.roster.triggerId==="clock"&&f.active===1&&f.checks===2);
 ok("bound roster restarts by independent verification without rewriting or recreating trigger",C(f.bind())===C(z)&&f.writes===1&&f.creates===1&&f.active===2);
 f=bindFixture();f.run();f.allowed=false;z=f.bind();ok("missing current gate after binding leaves disabled and requires independent active review",z.status==="UNIFIED_CLOCK_INDEPENDENT_ACTIVE_REVIEW_REQUIRED"&&f.writes===1&&!f.cfg.enabled&&!z.releaseAuthorized);f.allowed=true;ok("fresh independent proof recovers bound disabled state without rewrite",f.bind().status==="UNIFIED_CLOCK_BOUND_DISABLED"&&f.writes===1);
 f=bindFixture();f.run();f.io.authority.liveReleaseState=()=>f.io.authority.preactivationState();ok("zero-writer observation never satisfies active binding",f.bind().status==="UNIFIED_CLOCK_INDEPENDENT_ACTIVE_REVIEW_REQUIRED"&&!f.cfg.enabled);
 f=bindFixture();f.run();f.clocks=[{...clock,id:"wrong"}];ok("foreign clock rejected before roster write",f.bind().status==="UNIFIED_CLOCK_ROSTER_REQUIRED"&&!f.writes);
 f=bindFixture();f.run();f.roster=seal({...Object.fromEntries(Object.entries(r).filter(([k])=>k!=="seal")),legacy:[{...r.legacy[0],stoppedStateSha256:"c".repeat(64)}]});ok("resealed changed paused roster cannot borrow staged clock",f.bind().status==="UNIFIED_CLOCK_ROSTER_REQUIRED"&&!f.writes);
 f=bindFixture();f.run();f.unifiedHealth={lease:{id:"retained"}};ok("retained lease blocks roster binding",f.bind().status==="UNIFIED_CLOCK_DRAIN_OR_CONTROL_REQUIRED"&&!f.writes);
 f=bindFixture();f.run();const save=f.bindIO.saveRoster;f.bindIO.saveRoster=x=>{save(x);throw Error("lost response");};ok("lost roster save response independently read back without enabling",f.bind().status==="UNIFIED_CLOCK_BOUND_DISABLED"&&f.writes===1&&!f.cfg.enabled);
 f=bindFixture();f.run();f.bindIO.saveRoster=()=>{f.writes++;};ok("unconfirmed roster write cannot pass active verification",f.bind().status==="UNIFIED_CLOCK_BIND_READBACK_REQUIRED"&&f.active===0&&!f.cfg.enabled);
 function activationFixture(bound=true){
  const x=bindFixture();x.run();if(bound)x.bind();x.configWrites=0;
  x.activationIO={...x.bindIO,controlsCurrent:()=>x.live,saveConfig:c=>{x.configWrites++;x.cfg=c;}};
  x.activate=(st=x.intent.seal,ro=x.roster.seal)=>v6ActivateUnifiedRuntimeClock(S,x.activationIO,st,ro);return x;
 }
 f=activationFixture();let original=C(f.cfg);z=f.activate();
 ok("explicit exact stage and roster plus fresh seven gates enable only lifecycle config",z.status==="UNIFIED_ACTIVATION_CONFIG_ENABLED"&&z.configEnabled&&!z.releaseAuthorized&&f.configWrites===1&&f.creates===1&&f.writes===1&&f.cfg.revision===5&&f.cfg.enabled&&f.cfg.scheduleApproved&&!f.cfg.publicWritesEnabled&&C(v6UnifiedActivationPausedConfig(S,digest,f.cfg,f.intent))===original);
 ok("already enabled exact revision rechecks gates without new save or clock",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_ALREADY_ENABLED"&&f.configWrites===1&&f.creates===1&&f.active===3);
 // The actual activation records the accepted history on the same config
 // revision, with no separate gate or receipt. Staging/failed review
 // cannot create it. Rebind the next clock without changing work identity.
 f=activationFixture();const index=seal({schema:1,entries:{}});let pins=0;
 f.activationIO.acceptanceBinding=(c,stage,roster,grant)=>{pins++;return {acceptedAt:1,ownerPrincipalSha256:H,receiptIndexSha256:digest(C(index)),releaseSeal:grant.seal,rosterSeal:roster.seal,stageSeal:stage.seal};};
 f.allowed=false;ok("failed independent acceptance cannot mint a daily pin",f.activate().status==="UNIFIED_ACTIVATION_SEVEN_GATES_REQUIRED"&&pins===0&&!f.cfg.unifiedAcceptance);
 f.allowed=true;ok("independently accepted activation saves daily pin with config",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_ENABLED"&&pins===1&&v6WorkspaceActivatedHistoryCurrent(S,digest,f.cfg,f.intent,f.roster,g,e,index));
 ok("unactivated staged config cannot borrow acceptance",!v6WorkspaceActivatedHistoryCurrent(S,digest,{...f.cfg,enabled:false,scheduleApproved:false},f.intent,f.roster,g,e,index));
 ok("changed acceptance receipt index invalidates daily pin",!v6WorkspaceActivatedHistoryCurrent(S,digest,f.cfg,f.intent,f.roster,g,e,seal({schema:1,entries:{changed:true}})));
 ok("activation readback preserves original exact paused config",C(v6UnifiedActivationPausedConfig(S,digest,f.cfg,f.intent))===C(cfg));
 ok("a missing pin cannot turn a staged clock into accepted history",!v6WorkspaceActivatedHistoryCurrent(S,digest,v6UnifiedClockConfigIdentity(f.cfg),f.intent,f.roster,g,e,index));

 f=activationFixture();f.activate();const prior=f.cfg,paused={...prior,revision:prior.revision+1,enabled:false,scheduleApproved:false},pause={schema:1,writer:"writer",priorRevision:prior.revision,disabledRevision:paused.revision,priorDigest:digest(C(prior)),disabledDigest:digest(C(paused)),at:1000};
 f.cfg=paused;f.clocks=[];const cleanupIO={...f.io,health:f.io.legacyHealth,pause:()=>pause,saveRoster:x=>{f.roster=x;},clearIntent:()=>{f.intent=null;}};
 ok("activated clock can be fully paused for a clean restage",v6UnifiedClockPauseCleanup(S,cleanupIO,f.cfg)&&f.roster.triggerId===null&&f.intent===null&&!f.cfg.enabled);
 f.io.create=n=>{if(n!==5||f.cfg.enabled||f.intent?.phase!=="CREATE_RESERVED")throw Error("unsafe restage");f.creates++;f.clocks.push({...clock,id:"replacement"});};
 const stagedAgain=f.run();ok("fresh seven-gate staging observes replacement clock",stagedAgain.status==="UNIFIED_CLOCK_STAGED_DISABLED"&&stagedAgain.proposedRoster.triggerId==="replacement"&&f.creates===2);
 ok("replacement binds and activates with the same independent authority",f.bind().status==="UNIFIED_CLOCK_BOUND_DISABLED"&&f.activate().status==="UNIFIED_ACTIVATION_CONFIG_ENABLED"&&f.cfg.revision===7&&f.roster.triggerId==="replacement");
 f=activationFixture(false);ok("unbound clock never activates",f.activate().status==="UNIFIED_ACTIVATION_EXACT_BOUND_CLOCK_REQUIRED"&&!f.configWrites&&!f.cfg.enabled);
 f=activationFixture();ok("wrong explicit owner pin blocks activation before probes",f.activate(H).status==="UNIFIED_ACTIVATION_EXACT_BOUND_CLOCK_REQUIRED"&&!f.configWrites&&f.active===1);
 f=activationFixture();f.allowed=false;ok("revoked gate after binding leaves config disabled",f.activate().status==="UNIFIED_ACTIVATION_SEVEN_GATES_REQUIRED"&&!f.configWrites&&!f.cfg.enabled);
 f=activationFixture();f.unifiedHealth={lease:{id:"retained",until:0}};ok("retained interrupted work must be reviewed before activation",f.activate().status==="UNIFIED_ACTIVATION_CONTROL_OR_DRAIN_REQUIRED"&&!f.configWrites);
 f=activationFixture();f.cfg={...f.cfg,revision:5};ok("different paused revision cannot use old stage",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_OR_CLOCK_REVIEW"&&!f.configWrites);
 f=activationFixture();f.cfg={...f.cfg,publicWritesEnabled:true};ok("legacy publication flag cannot be activated by unified stage",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_OR_CLOCK_REVIEW"&&!f.configWrites);
 f=activationFixture();f.clocks=[{...clock,id:"foreign"}];ok("changed trigger refuses enable",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_OR_CLOCK_REVIEW"&&!f.configWrites);
 f=activationFixture();const saveConfig=f.activationIO.saveConfig;f.activationIO.saveConfig=c=>{saveConfig(c);throw Error("lost reply");};ok("lost config response recovered only by exact readback",f.activate().status==="UNIFIED_ACTIVATION_CONFIG_RECOVERED"&&f.configWrites===1&&f.cfg.enabled);
 f=activationFixture();f.activationIO.saveConfig=()=>{f.configWrites++;throw Error("unknown");};ok("unconfirmed config save is held, no second send",f.activate().status==="UNIFIED_ACTIVATION_READBACK_REVIEW"&&f.configWrites===1&&!f.cfg.enabled);
 f=activationFixture();const sc=f.activationIO.saveConfig;f.activationIO.saveConfig=c=>{sc(c);f.live=false;};ok("revocation after config send cannot claim successful readback",f.activate().status==="UNIFIED_ACTIVATION_READBACK_REVIEW"&&f.configWrites===1);
 return out;
}

function novelV6RuntimeInstallSchedule(){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS"],raw=v6WorkspaceControlValues(p,keys),v=raw.map(x=>JSON.parse(x||"null")),c=v[0];
 v6RuntimeSchedulePrerequisites66(c,ScriptApp.getScriptId(),...v.slice(1));
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");
 try{
  if(!v6WorkspaceControlsCurrent(p,keys,raw))throw Error("V6_SCHEDULE_CONFIG_CHANGED");
  if(p.getProperty(V6_PRIVATE_CONTROL_PENDING)&&!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))throw Error("V6_CONTROL_PENDING_REVIEW");
  const current=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&(!p.getProperty(V6_PRIVATE_CONTROL_PENDING)||!!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE));
  return v6InstallScheduleClock66({current,triggers:v6RuntimeClockTriggers66,create:n=>ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(n).create()},c);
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
 f=fixture();f.cfg.nativeSetupApproved=true;ok("native setup config cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&!f.ran.length);
 const base={enabled:true,isolated:true,writerId:"writer",revision:1,scheduleApproved:true,intervalMinutes:5,lanes:["INVENTORY"]};
 const allowed=c=>v6RuntimeConfigValid67(c,"writer"),schedule=c=>{try{return v6RuntimeSchedulePrerequisites66(c,"writer",null,null,null,null)===true}catch(e){return false}};
 ok("same config accepted for tick and scheduling",allowed(base)&&schedule(base));
 for(const patch of [{lanes:[]},{lanes:["INVENTORY","INVENTORY"]},{lanes:["UNKNOWN"]},{lanes:["REVERSE_MATCH"],reverseMatchApproved:true,publicWritesEnabled:true},{lanes:["NATIVE_READING"]},{lanes:["ROUTE_NATIVE_READING"]},{lanes:["READING_ENTRY"]},{lanes:["SHARED_INVENTORY"]},{lanes:["SHARED_VISIBILITY"],sharedMetadataApproved:true},{lanes:["SHARED_PRESERVATION"],sharedMetadataApproved:true,sharedVisibilityApproved:true},{lanes:["SHARED_COVERAGE"],sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true},{nativeSetupApproved:true},{writerId:"foreign"}]){
  const c={...base,...patch};ok("schedule and tick reject same invalid lane or setup "+JSON.stringify(patch),!allowed(c)&&!schedule(c));
 }
 const safe=x=>x;for(const status of ["READING_CONFLICT_ROUTE_REVIEW","READING_STAGE_IDENTITY_REVIEW"]){const r=v6SafeRouteReading60({attempted:false,bytesVerified:false,status},safe);ok("health retains no-write reading hold "+status,r?.status===status&&r.attempted===0&&r.bytesVerified===0&&!r.renderVerified);}
 ok("health rejects arbitrary unattempted reading status",v6SafeRouteReading60({attempted:false,bytesVerified:false,status:"UNKNOWN"},safe)===null);
 f=fixture();f.env.run=()=>{f.now+=2000;return {status:"STEP_OK"}};ok("successful execution settles reserve conservatively",f.tick().chargedMs===10000);
 ok("local clock parsing and paced allowance preserve cap",v6LocalDayElapsed08("23:59:59.999")===86399999&&v6PacedAllowance08(0)===120000&&v6PacedAllowance08(86399999)<3600000);
 f=fixture();f.now=0;f.env.dayElapsedMs=t=>t%86400000;
 f.tick();ok("pacing retains settled charge and does not spend another reservation immediately",f.s.chargedMs===10000&&f.tick().status==="RUNTIME_PACED_ALLOWANCE");
 f.now=300000;ok("pacing resumes without resetting the checkpoint or cap",f.tick().lane==="DRIVE"&&f.s.chargedMs===20000);
 f=fixture();Object.assign(f.cfg,{intervalMinutes:5,workIndexEnabled:true,catchUpMirror:true,publicWritesEnabled:false,familyGenerationApproved04:true,privateRouteReadingApproved:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,reverseMatchApproved:true,lanes:["INVENTORY","MIRROR","DRIVE","NATIVE","FAMILY_GENERATION","ROUTE_NATIVE_READING","READING_ENTRY","SHARED_INVENTORY","SHARED_VISIBILITY","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH"]});
 const counts={};for(let n=0;n<36;n++){f.now=n*300000;const x=f.tick();counts[x.lane]=(counts[x.lane]||0)+1;}
 ok("full cadence services all 13 lanes and gives every fast lane six slots in three hours",f.cfg.lanes.every(k=>counts[k]>0)&&["INVENTORY","DRIVE","MIRROR"].every(k=>counts[k]===6)&&counts.BYTE_AUDIT===1&&counts.FRESH_COVERAGE===1);
 f.s.next=0;f.env.providerWait=k=>k==="INVENTORY"?f.now+600000:0;ok("full cadence skips a cooling provider lane without dropping others",f.tick().lane!=="INVENTORY");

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
 {
 f=fixture();f.cfg.lanes=["SHARED_COVERAGE"];ok("coverage requires separate runtime approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED");
 Object.assign(f.cfg,{sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true,lanes:["SHARED_COVERAGE","INVENTORY"]});
 const coverage={attempted:true,processed:2,total:4,verified:1,unresolved:0,passRecorded:false,snapshotAdvanced:true,currentSourceVerified:true,sourceId:"secret",attachmentsVerified:true};
 f.env.run=()=>({status:"SHARED_COVERAGE_PAGE_RECORDED",sharedCoverageProgress:coverage});const cv=f.tick();ok("coverage health records only bounded historical counters",cv.lane==="SHARED_COVERAGE"&&cv.health.sharedCoverageProgress.verified===1&&cv.health.sharedCoverageProgress.snapshotAdvanced&&!cv.health.sharedCoverageProgress.currentSourceVerified&&!cv.health.sharedCoverageProgress.attachmentsVerified&&!JSON.stringify(f.s).includes("secret"));
 ok("coverage yields to ordinary inventory",f.tick().lane==="INVENTORY");
 f=fixture();Object.assign(f.cfg,{lanes:["SHARED_COVERAGE"],sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true});f.env.run=()=>({status:"SHARED_COVERAGE_JOB_REVIEW",sharedCoverageProgress:{...coverage,processed:0,total:null,verified:0}});f.tick();ok("individual coverage review does not starve next bundle",f.tick().lane==="SHARED_COVERAGE");
 f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:5000});f.tick();ok("coverage deferral cooldown remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 ok("coverage health refuses impossible counts",v6SafeSharedCoverageProgress({...coverage,verified:3})===null&&v6SafeSharedCoverageProgress({...coverage,passRecorded:true})===null&&v6SafeSharedCoverageProgress({...coverage,total:null})===null);
 }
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
function v6PrivateProjectResultVerified09(result){
 const s=result?.stage,q=result?.privateProject?.receipt;
 return !!(s&&result.privateProject.status==="PRIVATE_PROJECT_VERSION_VERIFIED"&&q&&q.sourceId===s.sourceId&&q.sourceVersion===s.sourceVersion&&q.originalPath===s.proposedPath&&q.path===v6PrivateProjectPath09(s)&&q.sourceStageId===s.objectId&&q.sourceStageKey===s.key&&q.sourceStageVersion===s.destinationVersion&&q.sha256===s.sha256&&q.bytes===s.bytes&&q.representation===s.representation&&q.destinationReadbackVerified===true&&q.destinationLocationVerified===true&&q.publicationAuthorized===false&&q.canonSelected===false);
}
function v6SafePrivateProjectProgress09(result,safe){
 const x=result?.privateProjectProgress;
 if(x&&Number.isSafeInteger(x.attempted)&&x.attempted>=1&&x.attempted<=4&&Number.isSafeInteger(x.verified)&&x.verified>=0&&x.verified<=x.attempted)return {attempted:x.attempted,verified:x.verified,lastStatus:safe(x.lastStatus),freshFullScopeVerified:false};
 if(result?.privateProject)return {attempted:1,verified:v6PrivateProjectResultVerified09(result)?1:0,lastStatus:safe(result.privateProject.status),freshFullScopeVerified:false};
 return null;
}
function v6WorkBatchVerified(lane,r){
 if(lane==="DRIVE")return ["PRIVATE_VERIFIED_PLACEMENT_PENDING","UNCLASSIFIED_PRIVATE_PRESERVED"].includes(r.status)&&r.stage?.status==="PRIVATE_VERIFIED"&&r.stage.currentSourceVerified===true&&["PRIVATE_STAGE_ONLY","PRIVATE_UNCLASSIFIED_ONLY"].includes(r.stage.authority)&&!r.auditProof&&!r.placement;
 return r.status==="REPRESENTATION_AT_ROUTE"&&r.auditProof?.readbackVerified===true&&r.auditProof.representation==="DIRECT"&&r.placement?.receipt?.destinationReadbackVerified===true&&r.placement.receipt.destinationLocationVerified===true;
}
/* No batch write transaction: each existing worker owns its own intent,
 * reservation, live authority checks, and queue completion. */
function v6RunWorkBatch(lane,limit,env){
 if(!["DRIVE","MIRROR"].includes(lane)||!Number.isSafeInteger(limit)||limit<2||limit>4||["step","reserve","current"].some(k=>typeof env[k]!=="function"))throw Error("V6_WORK_BATCH_INPUT");
 const seen=new Set();let attempted=0,settled=0,verified=0,readingAttempted=0,readingVerified=0,pageProgress=null,projectAttempted=0,projectVerified=0,projectStatus=null,last=null,lastStatus=null,picked=null;
 const context={...env.context,seen,selected:key=>{if(picked!==null||typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key)||seen.has(key))throw Error("V6_WORK_BATCH_DUPLICATE");picked=key;seen.add(key);attempted++;}};
 const summary=(status,stop,retryAt=0,individual=false)=>({status,overall:"PARTIAL",...(last?.discovery?{discovery:last.discovery}:{}),...(individual&&last?.workIndex?{workIndex:last.workIndex}:{}),...(last?.workIndex?.latency?{workLatency:last.workIndex.latency}:{}),...(retryAt>0?{retryAt}:{}),workBatch:{limit,attempted,settled,verified,lastStatus,stop},...(readingAttempted?{routeReading:{attempted:readingAttempted,bytesVerified:readingVerified,renderVerified:false,...(pageProgress?{pageProgress}:{})}}:{}),...(projectAttempted?{privateProjectProgress:{attempted:projectAttempted,verified:projectVerified,lastStatus:projectStatus}}:{})});
 while(attempted<limit){
  picked=null;
  try{
   if(env.current()!==true)return summary("WORK_BATCH_INPUT_CHANGED","INPUT_CHANGED");
   env.reserve();
   const result=env.step(context);if(!result||typeof result.status!=="string")throw Error("V6_WORK_BATCH_RESULT");
   lastStatus=result.status;last=result;if(result.privateProject){projectAttempted++;projectStatus=result.privateProject.status;if(v6PrivateProjectResultVerified09(result))projectVerified++;}
   if(result.routeReading?.attempted===true){readingAttempted++;if(result.routeReading.bytesVerified===true)readingVerified++;if(result.routeReading.pageProgress)pageProgress=result.routeReading.pageProgress;}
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
 const limit=v6WorkBatchLimit(cfg,lane),p=PropertiesService.getScriptProperties(),legacy=lane==="MIRROR"?JSON.parse(p.getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")||"null"):null,capacity=legacy?.mode==="FRESH_MIRROR_REBUILD"?novelV6ReviewedMirrorPreflight_(p):null;
 if(capacity&&capacity.status!=="CAPACITY_BASELINE_SUFFICIENT")return {status:capacity.status,overall:"PARTIAL",activated:false};
 if(["DRIVE","NATIVE","ROUTE_NATIVE_READING","READING_ENTRY"].includes(lane)&&cfg.privatePreservationMarginBytes!==undefined){const c=novelV6ReviewedMirrorPreflight_(p);if(c.status!=="CAPACITY_BASELINE_SUFFICIENT")return {status:c.status,overall:"PARTIAL",activated:false};}
 if(limit===1)return novelV6RunLaneOnce_(cfg,lane,budget,atomic,null,capacity);
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING",V6_PRIVATE_CONTROL_ACTIVE];
 const pinned=keys.map(k=>props.getProperty(k)),current=()=>same(JSON.parse(pinned[0]||"null"),cfg)&&keys.every((k,i)=>props.getProperty(k)===pinned[i]);
 let tablePin=null,gitPin=null;
 const pin=(value,old,valid,set)=>{if(!valid(value)||old!==null&&value!==old){const e=Error("V6_WORK_BATCH_INPUT_CHANGED");e.v6WorkBatchChanged=true;throw e;}set(value);return value;};
 const context={current,table:d=>pin(d,tablePin,x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),x=>tablePin=x),head:h=>pin(h,gitPin,x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),x=>gitPin=x)};
 return v6RunWorkBatch(lane,limit,{context,current,reserve:()=>budget.reserve({fetch:12,drive:10,blob:6},8000),step:c=>novelV6RunLaneOnce_(cfg,lane,budget,atomic,c,capacity)});
}

/* A private reading profile comes only from an already routed and verified
 * RAW text stage. Native Docs remain on the structured-evidence path. No
 * title-based semantic guessing, public authorization, or Canon selection. */
function v6PrivateRouteReadingProfile60(cfg,job,stage,grant,routes){
 const route=grant?.route;
 if(cfg?.privateRouteReadingApproved!==true||cfg.isolated!==true||!job||job.privateApproved!==true||job.privateOnly===true||typeof job.autoRouteKey!=="string"||!stage||stage.status!=="PRIVATE_VERIFIED"||stage.currentSourceVerified!==true||stage.authority!=="PRIVATE_STAGE_ONLY"||stage.representation!=="RAW"||job.representation!=="RAW"||!["text/plain","text/markdown","application/json"].includes(stage.mime)||job.sourceId!==stage.sourceId||job.sourceVersion!==stage.sourceVersion||job.autoPath!==stage.proposedPath||grant?.privateApproved!==true||route?.status!=="ROUTED"||route.routeKey!==job.autoRouteKey||route.path!==stage.proposedPath||route.revision!==job.autoRouteRevision||routes?.revision!==route.revision)return null;
 const rules=routes.rules.filter(r=>r.key===route.routeKey);
 if(rules.length!==1)return null;
 const r=rules[0],chapter=r.layout==="chapter"?route.chapter:null;
 if(r.reviewed!==true||r.projectId!==route.projectId||r.lineId!==route.lineId||!["parallel","unselected"].includes(r.edition)||!["chapter","plain"].includes(r.layout)||r.layout==="chapter"&&(!Number.isSafeInteger(chapter)||chapter<1))return null;
 return {readingApproved:true,revision:route.revision,projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:route.path,kind:r.layout==="chapter"?"chapter":"mixed",chapter,roles:[]};
}
function v6PrivateRouteReadingEligible60(cfg,job,stage){
 return !!(cfg?.privateRouteReadingApproved===true&&cfg.isolated===true&&job?.privateApproved===true&&job.privateOnly!==true&&typeof job.autoRouteKey==="string"&&job.representation==="RAW"&&stage?.status==="PRIVATE_VERIFIED"&&stage.currentSourceVerified===true&&stage.authority==="PRIVATE_STAGE_ONLY"&&stage.representation==="RAW"&&["text/plain","text/markdown","application/json"].includes(stage.mime));
}
function v6PrivateRouteReadingResult60(cfg,job,result,worker){
 if(!v6PrivateRouteReadingEligible60(cfg,job,result?.stage))return result;
 // A conflicting original route is not authority for automatic derived placement.
 // Preserve the private stage; an explicitly reviewed alternate edition can be read separately.
 if(/CONFLICT/.test(result.status||""))return {...result,routeReading:{attempted:false,bytesVerified:false,renderVerified:false,status:"READING_CONFLICT_ROUTE_REVIEW"}};
 const stage=result.stage;
 if(stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.proposedPath!==job.autoPath||typeof stage.objectId!=="string"||!stage.objectId||!/^\d+$/.test(stage.destinationVersion||"")||!/^[a-f0-9]{64}$/.test(stage.sha256||""))return {...result,routeReading:{attempted:false,bytesVerified:false,renderVerified:false,status:"READING_STAGE_IDENTITY_REVIEW"}};
 try{
  const r=worker(result.stage),verified=r?.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt?.phase==="VERIFIED"&&r.receipt.authority==="DERIVED_ONLY"&&r.receipt.sourceId===result.stage.sourceId&&r.receipt.sourceVersion===result.stage.sourceVersion&&r.receipt.sourceSha256===stage.sha256&&r.receipt.sourceStageId===stage.objectId&&r.receipt.sourceStageVersion===stage.destinationVersion&&r.receipt.path===stage.proposedPath&&r.receipt.representation==="RAW";
  return {...result,routeReading:{attempted:true,bytesVerified:verified,renderVerified:false,...(r?.status==="READING_PAGED_PROGRESS"&&Number.isSafeInteger(r.completed)&&Number.isSafeInteger(r.total)&&r.completed>=1&&r.completed<=r.total&&r.total<=512?{pageProgress:{completed:r.completed,total:r.total}}:{}),status:verified?"READING_EDITION_BYTES_VERIFIED":r?.status==="READING_EDITION_BYTES_VERIFIED"?"READING_RECEIPT_REVIEW":typeof r?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(r.status)?r.status:"READING_ROUTE_REVIEW"},retryAt:Math.max(Number(result.retryAt)||0,Number(r?.retryAt)||0)};
 }catch(e){return {...result,routeReading:{attempted:true,bytesVerified:false,renderVerified:false,status:e?.v5Deferred?"READING_ROUTE_DEFERRED":"READING_ROUTE_REVIEW"},retryAt:Math.max(Number(result.retryAt)||0,Number(e?.retryAt)||0)};}
}
function testV6PrivateRouteReading60(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},same=(a,b)=>S.canonical(a)===S.canonical(b),cfg={isolated:true,privateRouteReadingApproved:true},path="小說/P/01_章節/GEMINI_120章起/121_章.txt",rule={key:"r",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",destination:"小說/P/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]},job={privateApproved:true,autoRouteKey:"r",autoRouteRevision:2,autoPath:path,sourceId:"src",sourceVersion:"4",representation:"RAW"},stage={status:"PRIVATE_VERIFIED",currentSourceVerified:true,authority:"PRIVATE_STAGE_ONLY",representation:"RAW",mime:"text/plain",sourceId:"src",sourceVersion:"4",proposedPath:path,sha256:"a".repeat(64),objectId:"raw",destinationVersion:"3"},grant={privateApproved:true,route:{status:"ROUTED",routeKey:"r",revision:2,path,projectId:"p",lineId:"l",chapter:121}},base={status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stage};
 const p=(c=cfg,j=job,s=stage,g=grant,r=routes)=>v6PrivateRouteReadingProfile60(c,j,s,g,r);
 ok("approved current chapter keeps route edition and chapter",same(p(),{readingApproved:true,revision:2,projectId:"p",lineId:"l",editionId:"parallel",path,kind:"chapter",chapter:121,roles:[]}));
 ok("plain route no invented conversation or chapter classification",p(cfg,job,stage,grant,{...routes,rules:[{...rule,layout:"plain",edition:"unselected"}]})?.kind==="mixed");
 ok("disabled and nonisolated configurations denied",!p({...cfg,privateRouteReadingApproved:false})&&!p({...cfg,isolated:false}));
 ok("unclassified, explicit or nonverified source denied",!p(cfg,{...job,privateOnly:true})&&!p(cfg,{...job,autoRouteKey:undefined})&&!p(cfg,job,{...stage,currentSourceVerified:false}));
 ok("native exports and binary never passed to raw reader",!p(cfg,job,{...stage,representation:"NATIVE_TEXT"})&&!p(cfg,job,{...stage,mime:"image/png"}));
 ok("version, path, route revision and project mismatch denied",!p(cfg,{...job,sourceVersion:"5"})&&!p(cfg,{...job,autoPath:path+"x"})&&!p(cfg,job,stage,grant,{...routes,revision:3})&&!p(cfg,job,stage,grant,{...routes,rules:[{...rule,projectId:"other"}]}));
 ok("revoked route, duplicate route and missing authority denied",!p(cfg,job,stage,grant,{...routes,rules:[]})&&!p(cfg,job,stage,grant,{...routes,rules:[rule,rule]})&&!p(cfg,job,stage,{...grant,privateApproved:false}));
 let calls=0;const run=(c=cfg,j=job,r=base,w=()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceSha256:stage.sha256,sourceStageId:stage.objectId,sourceStageVersion:stage.destinationVersion,path,representation:"RAW"}}))=>v6PrivateRouteReadingResult60(c,j,r,s=>{calls++;return w(s);});
 const x=run();ok("post-transfer private derived receipt separately verified",x.status===base.status&&x.stage===stage&&x.routeReading.bytesVerified===true&&x.routeReading.renderVerified===false&&calls===1);
 ok("missing or wrong receipt cannot claim reading success",!run(cfg,job,base,()=>({status:"READING_EDITION_BYTES_VERIFIED"})).routeReading.bytesVerified);
 const proof={phase:"VERIFIED",authority:"DERIVED_ONLY",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceSha256:stage.sha256,sourceStageId:stage.objectId,sourceStageVersion:stage.destinationVersion,path,representation:"RAW"};
 for(const [field,value] of [["sourceStageId","other"],["sourceStageVersion","4"],["sourceId","other"],["sourceVersion","5"],["path",path+"x"],["sourceSha256","b".repeat(64)]])ok("route reading rejects mismatched "+field,!run(cfg,job,base,()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{...proof,[field]:value}})).routeReading.bytesVerified);
 const callsBeforeReview=calls;
 for(const status of ["CONFLICT_KEEP_BOTH","CONFLICT_EDITION_AT_ADJACENT_PATH","CONFLICT_ARCHIVE_APPROVAL_REQUIRED","CONFLICT_CONTENT_PRESENT_AT_ORIGINAL"]) {const x=run(cfg,job,{...base,status});ok("route reading holds "+status,x.status===status&&x.stage===stage&&x.routeReading.status==="READING_CONFLICT_ROUTE_REVIEW"&&!x.routeReading.bytesVerified);}
 for(const [field,value] of [["objectId",""],["destinationVersion","bad"],["sourceVersion","9"],["proposedPath",path+"x"]])ok("route reading rejects stage "+field,run(cfg,job,{...base,stage:{...stage,[field]:value}}).routeReading.status==="READING_STAGE_IDENTITY_REVIEW");
 ok("no derived writes for conflict or invalid stage",calls===callsBeforeReview);
 ok("reading failure leaves transfer result untouched",run(cfg,job,base,()=>{throw Error("private");}).status===base.status&&!run(cfg,job,base,()=>{throw Error("private");}).routeReading.bytesVerified);
 ok("provider cooldown retained",run(cfg,job,{...base,retryAt:5},()=>{const e=Error("wait");e.v5Deferred=true;e.retryAt=10;throw e;}).retryAt===10);
 const before=calls;ok("no eligible stage no worker invocation",run({...cfg,privateRouteReadingApproved:false})===base&&run(cfg,job,{...base,stage:{...stage,mime:"image/png"}}).routeReading===undefined&&calls===before);
 return out;
}

function novelV6RunLaneOnce_(cfg,lane,budget,atomic,batch=null,capacity=null){
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),out=status=>({status,overall:"PARTIAL"});
 if(!cfg.bindings||!cfg.bindings.placement||!cfg.bindings.transfer)throw Error("V6_RUNTIME_BINDINGS");
 const b=cfg.bindings,writer=ScriptApp.getScriptId();
 const current=()=>same(JSON.parse(props.getProperty('NOVEL_V6_RUNTIME_CONFIG')||'null'),cfg)&&(!batch||batch.current());
 if([b.placement,b.transfer].some(x=>x.writerId!==writer)||b.placement.rootId!==b.transfer.rootId||new Set([b.placement.journalFolderId,b.transfer.journalFolderId,b.transfer.folderId,b.placement.mirrorId,b.transfer.rootId]).size!==5)throw Error("V6_RUNTIME_BINDING_COLLISION");
 const pj=()=>buildV6PlacementJournal(NovelV5Store,novelV5PrivateIO_(b.placement.journalFolderId,writer),b.placement);
 if(lane==="INVENTORY"){
  let refresh;
  try{refresh=novelV6PrivateControlRefresh57_(cfg,budget,atomic);}
  catch(e){if(e?.v5Deferred)throw e;refresh={status:"PRIVATE_ROUTE_UPDATE_REVIEW"};}
  if(["PRIVATE_ROUTE_UPDATE_PROGRESS","PRIVATE_ROUTE_UPDATE_APPLIED"].includes(refresh.status))return refresh;
  const c=nsRuleInventoryConfig_(),config=c.cfg;
  if(config.rootId!==b.transfer.rootId||!same(config.v6TransferBinding,b.transfer)||!same(config.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_INVENTORY_BINDING");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  const invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),active=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE),live=()=>current()&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===active,base=nsRuleInventoryIO_(c),guarded={...base,setHead:(k,v)=>{if(!live())throw Error("V6_INVENTORY_BATCH_CHANGED");return base.setHead(k,v);}},provider=c.core.provider(api,config);
  return NovelV5InventoryRuntime.withStore(NovelV5Store,guarded,store=>{
   const r=v6InventoryBatch64({current:live,reserve:()=>budget.reserve({drive:12,blob:8},8000),step:()=>{const x=c.core.tick(NovelV5Ledger,store,provider,"user",Utilities.getUuid()),h=store.loadHeader().state;return {status:x.status||"INVENTORY_PAGE_COMMITTED",phase:h.phase,revision:h.revision,metadataCoverage:h.phase==="LIVE"&&h.complete===true&&!h.rosterRefreshRequired?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}},v6InventoryBatchLimit64(cfg));
   return {...r,privateControlRefreshStatus:refresh.status};
  });
 }
 if(lane==="SHARED_INVENTORY")return novelV6SharedInventoryLane_(cfg);
 if(lane==="SHARED_VISIBILITY")return novelV6SharedVisibilityLane_(cfg);
 if(lane==="SHARED_PRESERVATION")return novelV6SharedPreservationLane_(cfg,budget);
 if(lane==="SHARED_COVERAGE")return novelV6SharedCoverageLane_(cfg,budget);
 if(lane==="LEGACY"){const limit=cfg.legacyBatchSize===undefined?(cfg.catchUpLegacy===true?128:64):cfg.legacyBatchSize;if(!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_BATCH_CONFIG");const r=novelV6ImportLegacyBatch_(pj(),limit);return {...r,status:r.complete?"LEGACY_IMPORT_COMPLETE":"LEGACY_IMPORT_PROGRESS",progress:{next:r.next,total:r.total,imported:r.imported,skipped:r.skipped}};}
 if(lane==="GITHUB_READING"&&cfg.githubReading62)return novelV6GithubReadingLane62_(cfg,budget,atomic,pj());
 if(lane==="NATIVE")return novelV6NativeLane_(cfg,budget,atomic);
 if(lane==="ROUTE_NATIVE_READING")return novelV6NativeLane_(cfg,budget,atomic,true);
 if(lane==="NATIVE_READING")return novelV6NativeReadingLane_(cfg,budget,atomic);
 if(lane==="READING_ENTRY")return novelV6ReadingEntryLane_(cfg,budget,atomic);
 if(lane==="FAMILY_GENERATION")return novelV6FamilyGenerationLane04_(cfg,budget,atomic,pj());
 if(lane==="AUDIT")return novelV6LibraryAuditLane_(cfg,budget);
 if(lane==="REVERSE_MATCH")return novelV6ReverseMatchLane54_(cfg,budget);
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
  if(capacity&&(table.digest!==capacity.controlDigest||!same(table.autoMirror,capacity.policy)||table.jobs.some(j=>j?.lane==="MIRROR")||nsGh_("/git/ref/heads/main").object.sha!==capacity.head))throw Error("V6_REVIEW_CAPACITY_CHANGED");
  const batchHead=batch&&lane==="MIRROR"?batch.head(nsGh_("/git/ref/heads/main").object.sha):capacity?.head||null;
  const jobs=table.jobs.filter(j=>j&&j.lane===lane).map(j=>lane==="DRIVE"&&cfg.scopedPublication58===true?{...j,publicPlacementRequested:false}:j);
  if(jobs.some(j=>j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined||j.publicScopeDigest!==undefined||j.publicScopeRevision!==undefined||j.privateCollisionPreservation!==undefined))throw Error("V6_RUNTIME_RESERVED_JOB_FIELDS");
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
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,false,cfg.publicWritesEnabled===false||cfg.scopedPublication58===true?"PRIVATE_USER":"GLOBAL");
   discovery=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,table.autoDrive,v6RuntimeExcludedIds(b,inv,props));
   if(cfg.scopedPublication58===true){
    let scope=null;
    if(cfg.publicWritesEnabled===true){try{scope=novelV6ReadScopePolicy_(()=>held,false);}catch(e){if(e?.v5Deferred)throw e;}}
    discovery.jobs=v6ScopedPublicationJobs58(routes,scope,snapshot,discovery.jobs);
   }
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
    return {jobs:[...jobs,...plan.jobs.filter(j=>!explicit.has(j.path))],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.held,...Object.fromEntries(Object.entries(plan.heldReasons).map(([k,v])=>["MIRROR_HELD_"+k,v]))}};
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
   if(i>=32||seen.has(k)||exclusions.has(k))return null;seen.add(k);const f=io.meta(k);if(!f||f.id!==k||f.trashed!==false||f.ownedByMe!==true||f.shared!==false||f.driveId||!Array.isArray(f.parents)||f.parents.length!==1||f.mime!=="application/vnd.google-apps.folder")return null;folders[k]=f;k=f.parents[0];
  }
  if(g.privateOnly===true)return {privateApproved:true,unclassifiedPrivateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId};
  const table=novelV6ReadRouteTable_(isHeld,false).table,route=createRuleCore().resolve(table,meta,folders);
  if(route.status!=="ROUTED"||!v6DiscoveredRouteCurrent02(createRuleCore(),table.rules.find(x=>x.key===route.routeKey),bind.rootId,folders,m,av))return null;
  if(route.routeKey.startsWith("auto02_")&&g.publicPlacementRequested===true&&cfg.scopedPublication58!==true)return null;
  if(g.privateCollisionPreservation===true&&(!route.routeKey.startsWith("auto02_")||g.privateOnly!==false||g.publicPlacementRequested!==false||m.mime!=="application/vnd.google-apps.document"||!["NATIVE_TEXT","NATIVE_DOCX"].includes(g.representation)))return null;
  if(g.autoRouteKey!==undefined){const p=Array.isArray(t.autoDrive)&&t.autoDrive.find(x=>x.routeKey===g.autoRouteKey);const plan=createV6FormatPolicy().plan(meta,route);if(!p||p.privateApproved!==true||p.routeRevision!==route.revision||route.routeKey!==g.autoRouteKey||route.revision!==g.autoRouteRevision||m.version!==g.sourceVersion||(cfg.scopedPublication58===true?p.publicPlacementRequested!==false:cfg.publicWritesEnabled===true?p.publicPlacementRequested!==g.publicPlacementRequested:typeof p.publicPlacementRequested!=="boolean")||!p.representations.includes(g.representation)||plan.status!=="PLANNED"||!plan.representations.some(x=>x.key===g.representation&&x.path===g.autoPath))return null;}
  if(cfg.scopedPublication58===true&&g.publicPlacementRequested===true){
   if(cfg.publicWritesEnabled!==true||g.autoRouteKey===undefined)return null;
   const scope=novelV6ReadScopePolicy_(isHeld,false);
   if(scope.policy.scopedRuntimeApproved!==true||scope.seal.digest!==g.publicScopeDigest||scope.seal.revision!==g.publicScopeRevision)return null;
  }
  return {privateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId,route};
 }
 io=novelV6GasPrivateIO_({read:privateRead},transferJournal,budget);
 if(lane==="DRIVE"){
  if(job.privateApproved!==true)return finishWork(out("PRIVATE_APPROVAL_REQUIRED"));
  const m=io.meta(job.sourceId);if(!m||m.trashed!==false)return finishWork(out("SOURCE_REVIEW_REQUIRED"));
  const transferJob={sourceId:job.sourceId,sourceVersion:m.version,representation:job.representation,privateOnly:job.privateOnly===true};
  const env={privateIO:io,privateBinding:b.transfer};
  if(job.privateCollisionPreservation!==true&&job.publicPlacementRequested===true&&cfg.publicWritesEnabled===true)env.placementIO=novelV6BuildGitPlacementIO_(b,j,io,budget,token);
  let result=pipe.driveStep(env,transferJob);
  if(result.status==="PRIVATE_VERIFIED_PLACEMENT_PENDING"&&cfg.privateProjectPlacement09===true&&job.autoRouteKey!==undefined&&job.publicPlacementRequested===false){
   try{const q=novelV6PrivateProjectPlace09_(cfg,job,result.stage,io,b,j,budget,current);result={...result,privateProject:q};}
   catch(e){result={...result,privateProject:{status:e?.v5Deferred?"PRIVATE_PROJECT_DEFERRED":"PRIVATE_PROJECT_REVIEW",overall:"PARTIAL"},retryAt:Math.max(Number(result.retryAt)||0,Number(e?.retryAt)||0)};}
  }
  result=v6PrivateRouteReadingResult60(cfg,job,result,stage=>{
   const inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),setup=JSON.parse(props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null");
   if(!current()||!b.reading||!v6ReadingSetupReady(cfg,inv,setup)||nsV6InventoryArtifactView_(inv,false).verified?.reading?.verifiedBinding!==true)return out("READING_ROUTE_SETUP_REVIEW");
   const rb=v6NativeReadingBinding(NovelV5Store,{...cfg,nativeReadingApproved:true},{...inv,nativeReadingApproved:true},writer,[]);
   return novelV6ReadingStore_(b.transfer,rb,null,{read:(sourceId,g)=>{
    if(!transferHeld||!current()||sourceId!==stage.sourceId)return null;
    const routes=novelV6ReadRouteTable_(()=>transferHeld,false).table;
    return v6PrivateRouteReadingProfile60(cfg,job,stage,g,routes);
   }},{read:()=>false},budget,{kind:"EDITION",stage},io);
  });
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
   const c=git.head();if(capacity&&c!==capacity.head)return null;if(batch)batch.head(c);const e=git.locate(c,job.path);if(!e||e.bytes>b.git.maxBytes||job.autoMirrorPrefix!==undefined&&(e.blob!==job.autoMirrorBlob||e.bytes!==job.autoMirrorSize))return null;
   // One pinned download is consumed by the placement adapter after its
   // independent tree, SHA-1 and SHA-256 checks. Live ref remains uncached.
   const pinned=git.capturePinnedSource(c,job.path,job.mime);
   if(!pinned||pinned.blob!==e.blob||pinned.bytes!==e.bytes||pinned.mode!==e.mode||git.head()!==c)return null;
   return pinned;
  });
  if(!s)return finishWork(out("MIRROR_SOURCE_REVIEW"));
  const control={read:path=>{
   if(!current())return null;
   if(capacity&&git.head()!==capacity.head)return null;
   if(batch)batch.head(git.head());
   const t=novelV6FixedControl_(name,budget,j.isHeld);
   if(!t||t.digest!==selection.digest||git.currentGitBlob(s.path)!==s.blob)return null;
   if(job.autoMirrorPrefix!==undefined){
    const h=git.head(),e=git.locate(h,s.path),candidate=e&&v6MirrorScopeJob(s.path,t.autoMirror,b.git.maxBytes,{path:e.path,type:"blob",mode:e.mode,sha:e.blob,size:e.bytes});
    if(!candidate||!same(candidate,job))return null;
   }else if(!t.jobs.some(x=>same(x,job)))return null;
   return path===s.path?{privateMirrorApproved:true,path,commit:s.commit,blob:s.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes,versionArchiveApproved:job.versionArchiveApproved===true,legacyAdoption:v6LegacyAliasGrant(t,s.path)}:null;
  }};
  const mirrorIO=novelV6DrivePlacementIO_(b.placement,control,j,budget,git);
  const placed=pipe.githubStep({placementIO:mirrorIO,mirrorBinding:b.placement},s);
  if(placed.status==="PARENT_MISSING"){
   const grant=j.lock(()=>control.read(s.path));
   if(grant){const folder=mirrorIO.ensureOneFolder(s.path,grant,()=>current()&&(!capacity||git.head()===capacity.head)&&(!batch||batch.head(git.head())===s.commit)&&git.currentGitBlob(s.path)===s.blob);return finishWork({...folder,overall:"PARTIAL",discovery:selection.discovery});}
  }
  return finishWork({...placed,discovery:selection.discovery});
 }
 throw Error("V6_RUNTIME_LANE");
}
var NS={repo:"Secileya/Novel"};
function nsGh_(path){
 if(typeof path!=="string"||path!==""&&!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}(?:\?recursive=1)?|blobs\/[a-f0-9]{40})$/.test(path))throw Error("V6_GIT_READ_PATH");
 const token=PropertiesService.getScriptProperties().getProperty("NOVEL_V6_GITHUB_TOKEN");
 if(!token||!novelV5ActiveBudget_)throw Error("V6_GIT_READ_AUTH");
 const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));
 novelV5ActiveBudget_.http(r.getResponseCode(),r.getAllHeaders());
 if(r.getResponseCode()!==200)throw Error("V6_GIT_READ_HTTP_"+r.getResponseCode());
 return JSON.parse(r.getContentText());
}

function nsSha_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes))).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");}

function nsGitBytes_(sha){const r=nsGh_("/git/blobs/"+sha);if(!r||r.sha!==sha||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(bytes.length!==r.size||nsSha_(bytes)!==sha)throw Error("V6_GIT_BLOB_READBACK");return bytes;}

/* The private projection is not a global destination claim. Shared and
 * non-owner rows remain in their original inventories and review lanes. */
function v6PrivateUserClaimLedger63(ledger){
 const rows=Object.create(null);
 for(const [k,r] of Object.entries(ledger.rows)){
  if(!r||k!==r.id)throw Error("V6_AUTO_LEDGER_ID");
  if(r.driveId||r.originMeta?.ownedByMe===false||r.originMeta?.shared===true||r.originMeta?.trashed===true)continue;
  rows[k]=r;
 }
 return {...ledger,rows};
}
function v6PrivateUserObservation63(o){
 return o?.privateUserScopeOnly===true&&o.sharedRosterEmpty===false&&Number.isSafeInteger(o.sharedRosterCount)&&o.sharedRosterCount>0&&o.sharedRosterCount<=2000;
}
/* B02: a discovered route is tied to the full reviewed folder lineage, not
 * just the leaf folder's immediate parent. Used for scheduling and live grants. */
function v6DiscoveryAnchorValid02(rule,root){
 const marked=typeof rule?.key==="string"&&rule.key.startsWith("auto02_");
 if(!marked)return rule?.discoveryAnchor===undefined;
 const a=rule.discoveryAnchor,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),name=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".");
 const file=rule.kind==="file"&&rule.format==="native_text"&&rule.descendants===undefined;
 const folder=rule.kind==="folder"&&rule.format==="auto"&&rule.descendants==="preserve";
 return (file||folder)&&rule.key==="auto02_"+rule.sourceId&&id(rule.sourceId)&&name(rule.sourceName)&&Array.isArray(a)&&a.length<=32&&new Set(a.map(x=>x?.id)).size===a.length&&a.every((x,n)=>x&&Object.keys(x).sort().join(",")==="id,name,parentId"&&id(x.id)&&x.id!==root&&name(x.name)&&id(x.parentId)&&x.parentId===(a[n+1]?.id||root))&&(file?(a[0]?.id||root)===rule.parentId&&!a.some(x=>x.id===rule.sourceId)&&rule.destination.endsWith("/"+rule.sourceName+".txt"):a.length>=1&&a[0].id===rule.sourceId&&a[0].name===rule.sourceName&&a[0].parentId===rule.parentId)&&rule.destination.startsWith("小說/")&&rule.destination.includes("/Drive來源保全_非正史/")&&rule.edition==="unselected";
}
function v6DiscoveryDerivedName02(name){return typeof name!=="string"||/閱讀分卷|衍生閱讀|核驗清冊|同步維護|^NOVEL_V[56](?:_|$)/i.test(name);}
function v6DiscoveredRouteCurrent02(core,rule,root,folders,source=null,artifactView=null){
 if(!v6DiscoveryAnchorValid02(rule,root))return false;
 if(!rule.key.startsWith("auto02_"))return true;
 const good=(m,folder)=>{const o=m?.originMeta||m,t=o?.tags||m?.appProperties||{};return m&&(!folder||m.mime==="application/vnd.google-apps.folder")&&o.ownedByMe===true&&o.shared===false&&o.trashed===false&&!m.driveId&&m.parents?.length===1&&!Object.keys(t).some(k=>/^novelV[56]/.test(k))&&!core.managedArtifact({...m,originMeta:{...o,tags:t}},artifactView)&&!v6DiscoveryDerivedName02(m.name);};
 if(!rule.discoveryAnchor.every(a=>{const f=folders[a.id];return good(f,true)&&f.id===a.id&&f.name===a.name&&f.parents[0]===a.parentId;}))return false;
 if(rule.kind==="file")return !!(good(source,false)&&source.id===rule.sourceId&&source.name===rule.sourceName&&source.mime==="application/vnd.google-apps.document"&&source.parents[0]===rule.parentId);
 if(!source)return true;
 if(!good(source,false))return false;
 let k=source.parents[0];const seen=new Set([source.id]);while(k!==rule.sourceId){if(k===root||seen.has(k)||seen.size>=32||!good(folders[k],true)||folders[k].id!==k)return false;seen.add(k);k=folders[k].parents[0];}
 return true;
}

function v6AutomaticDriveJobs(core,format,snapshot,routes,policy,excluded,context=null){
 const original=snapshot&&snapshot.ledger,root=snapshot?.binding?.rootId,mirror=snapshot?.binding?.mirrorId,privateScope=v6PrivateUserObservation63(snapshot?.observed);
 if(!original||original.phase!=="LIVE"||original.complete!==true||original.rosterRefreshRequired||original.scope!=="user"||!snapshot.observed||snapshot.observed.inventoryRevision!==original.revision||snapshot.observed.epoch!==original.epoch||snapshot.observed.sharedRosterEmpty!==true&&!privateScope||!root||!mirror||!Array.isArray(policy)||policy.length>1000)throw Error("V6_AUTO_DRIVE_SNAPSHOT");
 const ledger=privateScope?v6PrivateUserClaimLedger63(original):original;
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
 const claims=!privateScope&&context&&context.ledger===ledger&&context.table===routes&&context.binding===snapshot.binding&&context.artifactView===snapshot.artifactView&&context.core===core&&context.format===format?context.claim:buildV6ClaimIndex(core,format,ledger,routes,snapshot.binding,snapshot.artifactView);
 for(const r of Object.values(ledger.rows)){
  if(!live(r)||r.mime==="application/vnd.google-apps.folder")continue;
  if(denied.has(r.id)||core.managedArtifact(r,snapshot.artifactView)){hold("MANAGED_OR_EXCLUDED");continue;}
  if(r.driveId||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||!Array.isArray(r.parents)||r.parents.length!==1){hold("SOURCE_SCOPE_REVIEW");continue;}
  let k=r.parents[0],seen=new Set([r.id]),ok=true;
  while(k!==root){const a=folders[k];if(denied.has(k)||seen.has(k)||seen.size>32||!a||!Array.isArray(a.parents)||a.parents.length!==1||privateScope&&(a.driveId||a.originMeta?.ownedByMe!==true||a.originMeta?.shared!==false||a.originMeta?.trashed!==false)){ok=false;break;}seen.add(k);k=a.parents[0];}
  if(!ok){hold("ANCESTRY_REVIEW");continue;}
  const route=core.resolve(routes,r,folders),p=active.get(route.routeKey);
  if(route.status!=="ROUTED"){hold(route.status);continue;}
  if(!p){hold("ROUTE_NOT_PRIVATE_APPROVED");continue;}
  if(!v6DiscoveredRouteCurrent02(core,routes.rules.find(x=>x.key===route.routeKey),root,folders,r,snapshot.artifactView)){hold("DISCOVERED_ROUTE_LINEAGE_REVIEW");continue;}
  if(route.routeKey.startsWith("auto02_")&&p.publicPlacementRequested!==false){hold("DISCOVERED_ROUTE_PUBLIC_REVIEW");continue;}
  const plan=format.plan(r,route);
  if(plan.status!=="PLANNED"){hold("FORMAT_REVIEW");continue;}
  for(const rep of plan.representations){
   if(!p.representations.includes(rep.key)){hold("REPRESENTATION_NOT_APPROVED");continue;}
   const claim=claims.claim(rep.path,{path:rep.path,sourceId:r.id,sourceVersion:r.version,representation:rep.key,mime:rep.mime});
   if(!claim){hold("DESTINATION_CLAIM_REVIEW");continue;}
   // Verified private discovery routes can stage colliding native sources by ID/version. The destination claim remains contested.
   const privateCollision=claim.conflict===true&&route.routeKey.startsWith("auto02_")&&r.mime==="application/vnd.google-apps.document"&&p.publicPlacementRequested===false&&["NATIVE_TEXT","NATIVE_DOCX"].includes(rep.key);
   if(claim.conflict&&!privateCollision){hold("DESTINATION_CLAIM_REVIEW");continue;}
   if(privateCollision)hold("PRIVATE_COLLISION_PLACEMENT_PENDING");
   jobs.push({lane:"DRIVE",sourceId:r.id,sourceName:r.name,sourceParentId:r.parents[0],sourceVersion:r.version,privateApproved:true,privateOnly:false,representation:rep.key,publicPlacementRequested:privateScope?false:p.publicPlacementRequested,autoRouteKey:route.routeKey,autoRouteRevision:route.revision,autoPath:rep.path,...(privateCollision?{privateCollisionPreservation:true}:{})});
  }
 }
 if(jobs.length>100000)throw Error("V6_AUTO_JOB_LIMIT");
 if(privateScope)reviews.SHARED_SCOPE_SEPARATE_REVIEW=(Object.keys(original.rows).length-Object.keys(ledger.rows).length);
 return {jobs,reviews,inventoryRevision:ledger.revision,coverage:privateScope?"PRIVATE_USER_ONLY_SHARED_NOT_ASSESSED":"USER_INVENTORY_ONLY"};
}


/* 58: independent sealed publication scope selects already-routed text work.
 * This produces scheduling intent only. Existing live stage/claim/screening
 * and atomic Git writer remain the only publication authority. */
function v6ScopedPublicationJobs58(routes,scope,snapshot,jobs){
 const S=NovelV5Store,core=createRuleCore(),policy=scope?.policy,seal=scope?.seal;
 core.validate(routes);
 const privateJob=j=>{const x={...j,publicPlacementRequested:false};delete x.publicScopeDigest;delete x.publicScopeRevision;return x;};
 if(snapshot?.observed?.sharedRosterEmpty!==true||snapshot?.observed?.privateUserScopeOnly===true||!policy||policy.scopedRuntimeApproved!==true||!seal||seal.revision!==policy.revision||!/^[a-f0-9]{64}$/.test(seal.digest||""))return jobs.map(privateJob);
 createV6ScopeAuthority().validate(policy);
 const ledger=snapshot?.ledger,root=snapshot?.binding?.rootId,rows=ledger?.rows;
 if(!ledger||ledger.phase!=="LIVE"||ledger.complete!==true||!rows||!root)throw Error("V6_SCOPED_PUBLIC_SNAPSHOT");
 const byRoute=new Map(routes.rules.map(r=>[r.key,r])),textMimes=new Set(["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"]),byScope=new Map(),denies=policy.rules.filter(x=>x.effect==="deny");
 for(const x of policy.rules){if(x.effect!=="allow")continue;const r=byRoute.get(x.routeKey);if(!r||x.kind!==r.kind||x.sourceId!==r.sourceId||x.parentId!==r.parentId||x.sourceName!==r.sourceName||x.projectId!==r.projectId||x.lineId!==r.lineId||x.descendants!==(r.kind==="folder"&&r.descendants==="preserve")||x.destinationPrefix!==(r.kind==="file"?r.destination.slice(0,r.destination.lastIndexOf("/")):r.destination)||x.privateDataScopeApproved!==true)continue;
  if(!byScope.has(r.key))byScope.set(r.key,[]);byScope.get(r.key).push(x);
 }
 return jobs.map(j=>{
  const out=privateJob(j),r=byRoute.get(j.autoRouteKey),m=rows[j.sourceId],mime=j.representation==="NATIVE_TEXT"?"text/plain":j.representation==="NATIVE_DOCX"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":m?.mime,binary=v6ExactBinaryType59(j.representation,mime);
  if(!r||j.privateCollisionPreservation===true||!m||j.autoRouteRevision!==routes.revision||m.version!==j.sourceVersion||m.name!==j.sourceName||!(binary||["RAW","NATIVE_TEXT"].includes(j.representation)&&textMimes.has(mime))||typeof j.autoPath!=="string")return out;
  const ancestors=[],seen=new Set([m.id]);let id=m.parents?.[0];while(id!==root){if(!id||seen.has(id)||seen.size>32)return out;seen.add(id);const a=rows[id];if(!a||a.mime!=="application/vnd.google-apps.folder"||a.parents?.length!==1)return out;ancestors.push(a);id=a.parents[0];}
  const discovered=r.key.startsWith("auto02_"),lineage=ancestors.map(a=>({id:a.id,name:a.name,parentId:a.parents[0]}));
  if(discovered&&!v6DiscoveredRouteCurrent02(core,r,root,rows,m,snapshot.artifactView))return out;
  const matchesSource=x=>x.kind==="file"?x.sourceId===m.id:ancestors.some((a,n)=>a.id===x.sourceId&&(x.descendants||n===0));
  if(denies.some(matchesSource))return out;
  const candidate={sourceId:j.sourceId,sourceVersion:j.sourceVersion,path:j.autoPath,representation:j.representation,mime,...(j.representation==="RAW"&&m.originMeta?.size!==undefined?{bytes:Number(m.originMeta.size)}:{})};
  const matches=(byScope.get(r.key)||[]).filter(x=>matchesSource(x)&&(!discovered||v6DiscoveryReviewMatches02(x,r,lineage,root))&&x.representations.includes(j.representation)&&x.mimes.includes(mime)&&j.autoPath.startsWith(x.destinationPrefix+"/")&&(j.representation!=="RAW"||m.originMeta?.size===undefined||Number(m.originMeta.size)<=x.maxBytes)&&(binary?!!v6ExactBinaryReview59(x,candidate,true):x.automaticTextScreeningApproved===true));
  if(matches.length!==1)return out;
  // More broadly overlapping legacy scope grants must not accidentally
  // select a competing authority; final grant also independently rejects it.
  const possible=policy.rules.filter(x=>x.effect==="allow"&&matchesSource(x)&&x.projectId===r.projectId&&x.lineId===r.lineId&&x.routeKey===r.key&&x.representations.includes(j.representation)&&x.mimes.includes(mime)&&j.autoPath.startsWith(x.destinationPrefix+"/"));
  if(possible.length!==1)return out;
  return {...out,publicPlacementRequested:true,publicScopeRevision:seal.revision,publicScopeDigest:seal.digest};
 });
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
 for(const prop of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const v=JSON.parse(props.getProperty(prop)||"null");if(v)for(const k of [v.fileId,v.folderId,v.controlFolderId])if(k)e.add(k);}
 // The base control properties stay pinned to the installer. Active controls
 // live at different immutable IDs, which must also be excluded by identity
 // even if a control is moved outside its original managed folder.
 const active=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE);
 if(active){
  for(const name of ["NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_RUNTIME_JOBS_BINDING"]){
   const w=v6EffectivePrivateControl(props,name,b.placement.writerId);
   if(!w.active||!w.current())throw Error("V6_RUNTIME_ACTIVE_CONTROL_CHANGED");
   for(const k of [w.binding.fileId,w.binding.folderId,w.binding.controlFolderId,...(w.active.refresh?.initialIds||[]),w.active.refresh?.carrierId])if(k)e.add(k);
  }
 }
 const discovery=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null")?.privateDiscovery02;if(discovery!==undefined){if(!v6DiscoveryBindingValid02(discovery))throw Error("V6_B02_POLICY_BINDING");e.add(discovery.fileId);e.add(discovery.folderId);}
 const carrier=JSON.parse(active||"null")?.reviewCarrier;if(carrier){if(carrier.digest!==V6_REVIEW46_PIN.digest||carrier.bytes!==V6_REVIEW46_PIN.bytes||!v6SharedFileId(carrier.folderId)||!v6SharedFileId(carrier.fileId))throw Error("V6_REVIEW_CARRIER_EXCLUSION");e.add(carrier.folderId);e.add(carrier.fileId);}
 for(const v of [inv.v6NativeBinding,inv.v6NativeEvidenceBinding,inv.v6ReadingBinding])if(v)for(const k of [v.folderId,v.journalFolderId])if(k)e.add(k);
 return [...e];
}

function v6MirrorScopeResolver(policy,maxBytes,report=null){
 if(report!==null&&typeof report!=="function")throw Error("V6_MIRROR_REVIEW_REPORTER");
 const hold=reason=>{if(report)report(reason);return null;};
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(s=>s&&s!=="."&&s!==".."&&!s.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(s))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 const mimes={txt:"text/plain",md:"text/markdown",markdown:"text/markdown",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",zip:"application/zip"};
 if(!Array.isArray(policy)||policy.length>1000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_AUTO_MIRROR_POLICY");
 const seen=new Set(),exactRaw=new Map();let discovery=null;
 for(const p of policy){
  const discover=p?.discoverProjects===true;
  if(p?.discoverProjects!==undefined&&(!discover||p.prefix!=="小說"||p.preparedReview!==true||p.exactRaw!==undefined||p.excludePaths!==undefined||p.versionArchiveApproved!==true||Object.keys(p).sort().join(",")!=="discoverProjects,extensions,prefix,preparedReview,privateMirrorApproved,versionArchiveApproved"))throw Error("V6_AUTO_MIRROR_DISCOVERY_SCOPE");
  if(discover)discovery=p;
  if(!p||typeof p.prefix!=="string"||(!discover&&!safe(p.prefix+"/x.txt"))||p.prefix.endsWith("/")||seen.has(p.prefix)||p.privateMirrorApproved!==true||typeof p.versionArchiveApproved!=="boolean"||!Array.isArray(p.extensions)||!p.extensions.length||new Set(p.extensions).size!==p.extensions.length||p.extensions.some(e=>!Object.prototype.hasOwnProperty.call(mimes,e)))throw Error("V6_AUTO_MIRROR_SCOPE");
  if(p.preparedReview!==undefined&&p.preparedReview!==true||p.excludePaths!==undefined&&(!Array.isArray(p.excludePaths)||p.excludePaths.length>1000||new Set(p.excludePaths).size!==p.excludePaths.length||p.excludePaths.some(x=>!safe(x)||!x.startsWith(p.prefix+"/"))))throw Error("V6_AUTO_MIRROR_EXCLUSIONS");
  if(p.exactRaw!==undefined){
   if(p.preparedReview!==true||!Array.isArray(p.exactRaw)||p.exactRaw.length>1000)throw Error("V6_AUTO_MIRROR_EXACT_RAW");
   for(const r of p.exactRaw){
    if(!r||Object.keys(r).sort().join(",")!=="blob,bytes,path"||!safe(r.path)||!r.path.startsWith(p.prefix+"/")||!/[.](?:svg|mjs|js|py|ps1|sha256|jsonl|html)$/i.test(r.path)||!/[a-f0-9]{40}/.test(r.blob||"")||!(/^[a-f0-9]{40}$/).test(r.blob)||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>maxBytes||exactRaw.has(r.path)||p.excludePaths?.includes(r.path))throw Error("V6_AUTO_MIRROR_EXACT_RAW");
    exactRaw.set(r.path,{scope:p,row:r});
   }
  }
  seen.add(p.prefix);
 }
 return function(path,entry){
 if(!safe(path))return hold("PATH_POLICY");
 if(!entry||entry.path!==path||entry.type!=="blob"||!["100644","100755"].includes(entry.mode)||!/^[a-f0-9]{40}$/.test(entry.sha||"")||!Number.isSafeInteger(entry.size)||entry.size<0)return hold("INVALID_OR_UNSUPPORTED_ENTRY");
 if(entry.size>maxBytes)return hold("SIZE_LIMIT");
 const ext=path.split(".").pop().toLowerCase(),special=exactRaw.get(path),explicit=policy.filter(p=>p!==discovery&&path.startsWith(p.prefix+"/"));
 let matches=explicit.filter(p=>p.extensions.includes(ext)||special?.scope===p);
 // A root grant is only a fallback for a genuinely new project. It cannot
 // override any explicit project policy or reviewed exclusion. Administrative
 // roots are not automatically admitted, even when nested under the novel root.
 const project=path.split("/")[1],projectPrefix="小說/"+project;
 if(!explicit.length&&discovery&&discovery.extensions.includes(ext)&&entry.mode==="100644"&&!/^(?:\d{2}[_ .-]|(?:archive|backup|drafts?|history|maintenance|control|system|tools|temp|tmp|備份|歷史|封存|維護|控制|暫存|待審|回收|測試)(?:$|[_ .-]))/i.test(project))matches=[discovery];
 if(matches.length!==1)return hold(matches.length>1?"AMBIGUOUS_SCOPE":explicit.length?"FORMAT_NOT_APPROVED":"SCOPE_NOT_APPROVED");
 if(special&&(special.row.blob!==entry.sha||special.row.bytes!==entry.size))return hold("EXACT_RAW_PIN_CHANGED");
 const scope=matches[0];
 // Report a prepared exclusion by its specific category, including paths
 // also present in the immutable explicit exclusion roster. Never grant authority.
 if(scope.preparedReview===true){
  if(/(?:^|\/)05_Gemini_最新版閱讀分卷(?:\/|$)/i.test(path))return hold("FAMILY_GENERATION");
  if(/(?:^|\/)00_完整文字下載分冊\/[^/]+\.zip$/i.test(path))return hold("DERIVED_ARCHIVE");
  if(/(?:^|\/)逐輪原文\/.*\/automation[^/]*\.json$/i.test(path))return hold("AUTOMATION_RECORD");
  if(/(?:^|\/)圖鑑V3機器索引\.json$/i.test(path))return hold("DERIVED_IMAGE_INDEX");
 }
 if(scope.excludePaths?.includes(path))return hold("EXPLICIT_EXCLUSION");
 return {lane:"MIRROR",path,mime:special?"application/octet-stream":mimes[ext],privateMirrorApproved:true,versionArchiveApproved:matches[0].versionArchiveApproved,autoMirrorPrefix:scope===discovery?projectPrefix:scope.prefix,autoMirrorBlob:entry.sha,autoMirrorSize:entry.size};
 };
}
function v6MirrorReviewSummary(input){
 const total=input?.MIRROR_SCOPE_OR_FORMAT_REVIEW;
 if(!Number.isSafeInteger(total)||total<0||total>100000)throw Error("V6_MIRROR_REVIEW_SUMMARY");
 const valid=new Set(["PATH_POLICY","INVALID_OR_UNSUPPORTED_ENTRY","SIZE_LIMIT","AMBIGUOUS_SCOPE","FORMAT_NOT_APPROVED","SCOPE_NOT_APPROVED","EXACT_RAW_PIN_CHANGED","FAMILY_GENERATION","DERIVED_ARCHIVE","AUTOMATION_RECORD","DERIVED_IMAGE_INDEX","EXPLICIT_EXCLUSION"].map(k=>"MIRROR_HELD_"+k));
 const out={MIRROR_SCOPE_OR_FORMAT_REVIEW:total};let sum=0,n=0;
 for(const [k,v] of Object.entries(input)){
  if(k==="MIRROR_SCOPE_OR_FORMAT_REVIEW")continue;
  if(!valid.has(k)||!Number.isSafeInteger(v)||v<1||v>total)throw Error("V6_MIRROR_REVIEW_SUMMARY");
  out[k]=v;sum+=v;n++;
 }
 // Aggregate-only legacy callers remain accepted; a supplied breakdown
 // must be complete. V2 cache pins force old plans to be rediscovered.
 if(n&&sum!==total)throw Error("V6_MIRROR_REVIEW_SUMMARY");
 return out;
}
function v6MirrorScopeJob(path,policy,maxBytes,entry){return v6MirrorScopeResolver(policy,maxBytes)(path,entry);}

function v6AutomaticMirrorJobs(tree,policy,maxBytes){
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_AUTO_MIRROR_TREE_INCOMPLETE");
 const jobs=[],paths=new Set(),heldReasons=Object.create(null),resolve=v6MirrorScopeResolver(policy,maxBytes,k=>{heldReasons[k]=(heldReasons[k]||0)+1;});let held=0;
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||paths.has(e.path))throw Error("V6_AUTO_MIRROR_TREE_ENTRY");
  paths.add(e.path);if(e.type==="tree")continue;
  if(!e.path.startsWith("小說/"))continue;
  const j=resolve(e.path,e);
  if(j)jobs.push(j);else held++;
 }
 if(Object.values(heldReasons).reduce((a,b)=>a+b,0)!==held)throw Error("V6_MIRROR_REVIEW_COUNT");
 return {jobs,held,heldReasons,coverage:"PINNED_GIT_TREE"};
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
 const bind={transfer:{folderId:"raw",journalFolderId:"tj"},placement:{writerId:"writer",mirrorId:"mirror",journalFolderId:"pj"}},inv={folderId:"inventory"};
 const baseR={folderId:"control",fileId:"oldroute"},baseJ={folderId:"control",fileId:"oldjobs"};
 const activeRoute={writerId:"writer",folderId:"newfolder",controlFolderId:"newfolder",fileId:"newroute",bytes:20,digest:"a".repeat(64),ownerApproved:true};
 const activeJobs={...activeRoute,fileId:"newjobs"};delete activeJobs.controlFolderId;
 const active={schema:1,writerId:"writer",rootId:"root",setupPin:"b".repeat(64),parentFolderId:"control",route:activeRoute,jobs:activeJobs,routeSeal:{writerId:"writer",fileId:"newroute",controlFolderId:"newfolder",revision:2,digest:activeRoute.digest},publicWritesAuthorized:false};
 const pending={schema:1,next:3,setupPin:active.setupPin,ids:["newfolder","newroute","newjobs"]},propsMap=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseR)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJ)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify(pending)]]),props={getProperty:k=>propsMap.get(k)||null};
 const denied=v6RuntimeExcludedIds(bind,inv,props);
 ok("both base and current immutable control IDs are excluded",["control","oldroute","oldjobs","newfolder","newroute","newjobs"].every(k=>denied.includes(k))&&!denied.includes("root"));
 const moved={...snapshot,ledger:{...ledger,rows:{...rows,doc:source("newroute","121_章.txt")}}};delete moved.ledger.rows.doc;moved.ledger.rows.newroute=source("newroute","121_章.txt");
 ok("even a moved active control cannot enter automatic transfer",plan(moved,policy,denied).jobs.length===0);
 propsMap.set(V6_PRIVATE_CONTROL_PENDING,JSON.stringify({...pending,next:2}));
 ok("unverified active control receipt fails closed",fail(()=>v6RuntimeExcludedIds(bind,inv,props)));
 propsMap.delete(V6_PRIVATE_CONTROL_ACTIVE);propsMap.delete(V6_PRIVATE_CONTROL_PENDING);
 ok("baseline-only control exclusion still supported",v6RuntimeExcludedIds(bind,inv,props).includes("oldroute")&&!v6RuntimeExcludedIds(bind,inv,props).includes("newroute"));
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
 ok("mirror reason counts partition every held path",mp.heldReasons.PATH_POLICY===3&&mp.heldReasons.SCOPE_NOT_APPROVED===1&&Object.values(mp.heldReasons).reduce((a,b)=>a+b,0)===mp.held);
 const auto="小說/Test/逐輪原文/2026-01-01/automation-day-example.json",manual="小說/Test/逐輪原文/2026-01-01/chat.json",family="小說/Test/05_Gemini_最新版閱讀分卷/a.md",zip="小說/Test/00_完整文字下載分冊/a.zip",index="小說/Test/圖鑑V3機器索引.json",excluded="小說/Test/explicit.json";
 const prepared=[{...m[0],extensions:["txt","png","json","md","zip"],preparedReview:true,excludePaths:[auto,excluded]}],heldPlan=v6AutomaticMirrorJobs({truncated:false,tree:[auto,manual,family,zip,index,excluded].map(blob)},prepared,1024);
 ok("prepared holds retain authority and identify automation/family/archive/index",heldPlan.jobs.length===1&&heldPlan.jobs[0].path===manual&&heldPlan.held===5&&["AUTOMATION_RECORD","FAMILY_GENERATION","DERIVED_ARCHIVE","DERIVED_IMAGE_INDEX","EXPLICIT_EXCLUSION"].every(k=>heldPlan.heldReasons[k]===1));
 ok("review summary validates complete counts and refuses unknown keys",v6MirrorReviewSummary({MIRROR_SCOPE_OR_FORMAT_REVIEW:2,MIRROR_HELD_AUTOMATION_RECORD:2}).MIRROR_HELD_AUTOMATION_RECORD===2&&fail(()=>v6MirrorReviewSummary({MIRROR_SCOPE_OR_FORMAT_REVIEW:2,MIRROR_HELD_AUTOMATION_RECORD:1}))&&fail(()=>v6MirrorReviewSummary({MIRROR_SCOPE_OR_FORMAT_REVIEW:1,MIRROR_HELD_unknown:1})));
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
   const pin=hash(["MIRROR_DISCOVERY_V2",cacheRequest.head,cacheRequest.maxBytes,digest,revision,pub]);
   const previous=h?.state.cache;
   if(previous?.pin===pin&&Number.isSafeInteger(previous.checkedAt)&&now>=previous.checkedAt&&now-previous.checkedAt<6*60*60*1000){
    const saved=Object.values(h.state.rows);
    if(saved.length!==previous.count||saved.some(r=>!r.job||key(r.job)!==r.key||fp(r.job,digest,revision,pub)!==r.fingerprint))throw Error("V6_WORK_INDEX_CACHE_INTEGRITY");
    jobs=saved.map(r=>r.job);cache={...previous,reviews:v6MirrorReviewSummary(previous.reviews)};cacheHit=true;
   }else{
    const plan=cacheRequest.discover();
    if(!plan||!Array.isArray(plan.jobs)||!plan.reviews||!Number.isSafeInteger(plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW)||plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW<0)throw Error("V6_WORK_INDEX_DISCOVERY");
    jobs=plan.jobs;cache={pin,checkedAt:now,count:jobs.length,reviews:v6MirrorReviewSummary(plan.reviews)};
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
   }else{rows[k]={key:k,fingerprint:v.fingerprint,priority:h?0:1,due:now,attempts:0,status:h?"NEW":"BACKLOG",attempt:null,evidence:null,observedAt:now,observedKind:h?(p?"JOB_CHANGED":"JOB_DISCOVERED"):"INITIAL_BACKLOG"};changed.add(k);}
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
   if(job.publicPlacementRequested===false&&status==="PRIVATE_VERIFIED_PLACEMENT_PENDING"){const q=result.privateProject?.receipt;return {kind:"PRIVATE_STAGE_LAST_VERIFIED",...base,...(result.privateProject?.status==="PRIVATE_PROJECT_VERSION_VERIFIED"&&q?.sourceId===s.sourceId&&q.sourceVersion===s.sourceVersion&&q.originalPath===s.proposedPath&&q.sourceStageId===s.objectId&&q.sourceStageVersion===s.destinationVersion&&q.sourceStageKey===s.key&&q.sha256===s.sha256&&q.bytes===s.bytes&&q.representation===s.representation&&q.path===v6PrivateProjectPath09(s)&&q.destinationReadbackVerified===true&&q.destinationLocationVerified===true&&q.publicationAuthorized===false&&q.canonSelected===false?{privateProjectVerified:true,privateProjectId:q.id,privateProjectVersion:q.version}: {})};}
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
  const readingRetry=lane==="DRIVE"&&result?.routeReading?.attempted===true&&result.routeReading.bytesVerified!==true;
  const readingProgress=readingRetry&&result.routeReading.status==="READING_PAGED_PROGRESS";
  const projectRetry=lane==="DRIVE"&&result?.privateProject&&result.privateProject.status!=="PRIVATE_PROJECT_VERSION_VERIFIED";
  const projectProgress=projectRetry&&["FOLDER_CREATED_VERIFIED","FOLDER_READBACK_PENDING"].includes(result.privateProject.status);
  const rangeRecheckProgress=lane==="DRIVE"&&["RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING","RAW_RANGE_RECHECK_PROGRESS"].includes(result?.status);
  const rangeProgress=lane==="DRIVE"&&result?.status==="RAW_RANGE_PROGRESS"&&Number.isSafeInteger(result.stage?.rangeProgress?.completed)&&result.stage.rangeProgress.completed>0&&result.stage.rangeProgress.completed<result.stage.rangeProgress.total;
  const clock=v6WorkLatency08(row,evidence,result,lane,now);
  const next={...row,...clock.persist,status:evidence?"LAST_VERIFIED":explicit?"EXPLICIT_RECHECK":"REVIEW",priority:evidence?3:2,due:now+(evidence?(readingProgress||projectProgress?5*60*1000:readingRetry||projectRetry?60*60*1000:24*60*60*1000):rangeProgress||rangeRecheckProgress?5*60*1000:explicit?15*60*1000:Math.min(60*60*1000,5*60*1000*2**Math.min(attempts,4))),attempt:null,attempts:evidence||rangeProgress||rangeRecheckProgress?0:attempts,evidence:evidence||null};
  // A provider cooldown remains a lane-wide concern; never bypass a supplied deadline.
  if(Number.isSafeInteger(result?.retryAt)&&result.retryAt>next.due)next.due=result.retryAt;
  store.transactionKeys(h.state.revision,[selection.key],state=>{state.rows[selection.key]=next;if(reservation)state.dispatches++;state.revision++;return state;});
  if(reservation)reservation.clear();
  return {status:next.status,nextDue:next.due,...(clock.sample?{latency:clock.sample}:{})};
 }
 return {select:(...args)=>store.withPinnedManifest(()=>select(...args)),finish:(...args)=>store.withPinnedManifest(()=>finish(...args))};
}

/* B08: monotonic queue-observation measurements, not source creation times.
 * No raw paths, IDs or private contents in runtime health. */
function v6WorkLatency08(row,evidence,result,lane,now){
 const int=x=>Number.isSafeInteger(x)&&x>=0,validKind=["INITIAL_BACKLOG","JOB_DISCOVERED","JOB_CHANGED"].includes(row?.observedKind);
 if(!validKind||!int(row.observedAt)||!int(now)||now<row.observedAt)return {persist:{},sample:null};
 const first=int(row.firstBytesVerifiedAt)&&row.firstBytesVerifiedAt>=row.observedAt?row.firstBytesVerifiedAt:null,read=int(row.firstReadingVerifiedAt)&&row.firstReadingVerifiedAt>=row.observedAt?row.firstReadingVerifiedAt:null;
 if(first!==null&&first>now||read!==null&&read>now)return {persist:{},sample:null};
 const verified=!!evidence&&["PRIVATE_STAGE_LAST_VERIFIED","PUBLIC_ROUTE_LAST_VERIFIED","MIRROR_ROUTE_LAST_VERIFIED"].includes(evidence.kind);
 const reading=lane==="DRIVE"&&verified&&result?.routeReading?.attempted===true&&result.routeReading.bytesVerified===true;
 const a=first===null&&verified?now:first,b=read===null&&reading?now:read;
 const persist={...(a!==null?{firstBytesVerifiedAt:a}:{}),...(b!==null?{firstReadingVerifiedAt:b}:{})};
 if(!verified&&b===null)return {persist,sample:null};
 return {persist,sample:{basis:"QUEUE_OBSERVED_NOT_SOURCE_EVENT",kind:row.observedKind,bytesMs:a===null?null:a-row.observedAt,readingMs:b===null?null:b-row.observedAt,firstByteObservation:first===null&&a!==null,firstReadingObservation:read===null&&b!==null,privateStageOnly:evidence?.kind==="PRIVATE_STAGE_LAST_VERIFIED",endToEndVerified:false}};
}
function v6SafeWorkLatency08(x){
 const ms=n=>n===null||Number.isSafeInteger(n)&&n>=0;
 if(!x||x.basis!=="QUEUE_OBSERVED_NOT_SOURCE_EVENT"||!["INITIAL_BACKLOG","JOB_DISCOVERED","JOB_CHANGED"].includes(x.kind)||!ms(x.bytesMs)||!ms(x.readingMs)||typeof x.firstByteObservation!=="boolean"||typeof x.firstReadingObservation!=="boolean"||typeof x.privateStageOnly!=="boolean"||x.endToEndVerified!==false||x.readingMs!==null&&(x.bytesMs===null||x.readingMs<x.bytesMs))return null;
 return {basis:x.basis,kind:x.kind,bytesMs:x.bytesMs,readingMs:x.readingMs,firstByteObservation:x.firstByteObservation,firstReadingObservation:x.firstReadingObservation,privateStageOnly:x.privateStageOnly,endToEndVerified:false};
}
function testV6WorkLatency08(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},row={observedAt:1000,observedKind:"JOB_DISCOVERED"},e={kind:"PRIVATE_STAGE_LAST_VERIFIED"},r={routeReading:{attempted:true,bytesVerified:true}};
 let x=v6WorkLatency08(row,e,{},"DRIVE",5000);ok("queue observed to private bytes not end-to-end",x.sample.bytesMs===4000&&x.sample.privateStageOnly&&!x.sample.endToEndVerified&&x.sample.readingMs===null);
 let y=v6WorkLatency08({...row,...x.persist},e,r,"DRIVE",8000);ok("separate first reading latency",y.sample.bytesMs===4000&&y.sample.readingMs===7000&&!y.sample.firstByteObservation&&y.sample.firstReadingObservation);
 ok("periodic rechecks cannot reset first completion",v6WorkLatency08({...row,...y.persist},e,r,"DRIVE",9999).sample.readingMs===7000);
 ok("unverified outcome does not record a latency",v6WorkLatency08(row,null,r,"DRIVE",8000).sample===null);
 ok("legacy rows and clocks moving backwards do not fabricate observations",!v6WorkLatency08({},e,r,"DRIVE",8000).sample&&!v6WorkLatency08(row,e,r,"DRIVE",1).sample);
 ok("mirror measurement is separate from reading",!v6WorkLatency08(row,{kind:"MIRROR_ROUTE_LAST_VERIFIED"},r,"MIRROR",8000).sample.privateStageOnly&&v6WorkLatency08(row,{kind:"MIRROR_ROUTE_LAST_VERIFIED"},r,"MIRROR",8000).sample.readingMs===null);
 ok("public health contains only safe timings",!JSON.stringify(v6SafeWorkLatency08({...x.sample,path:"secret"})).includes("secret")&&v6SafeWorkLatency08({...x.sample,endToEndVerified:true})===null);
 return t;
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
 f=fixture("MIRROR");let scans=0;const request={head:B,maxBytes:1024,discover:()=>{scans++;return {jobs:[m],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:2,MIRROR_HELD_AUTOMATION_RECORD:2}};}};
 p=f.select([],1000,D,1,false,true,request);f.finish(p,mr);
 let cached=f.select([],1002,D,1,false,true,request);ok("unchanged pinned head and policy reuse persistent plan",scans===1&&cached.stats.cacheHit&&cached.job===null&&cached.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW===2&&cached.reviews.MIRROR_HELD_AUTOMATION_RECORD===2);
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
    const io={lock:journal.lock,rootMatches:id=>id==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:true,items:Object.values(f.items).filter(x=>x.parents[0]===p&&x.name===n)}),control:()=>{f.controls++;return f.approved&&f.active?{...source,privateMirrorApproved:true}:null;},readPinnedGit:()=>{if(f.selected.length===f.revokedAt)f.approved=false;if(f.selected.length===f.staleHeadAt)f.head="e".repeat(40);return {bytes:raw.slice()};},currentGitBlob:()=>f.head===source.commit?G:"f".repeat(40),digestBytes:x=>digest(JSON.stringify(x)),gitBlob:x=>digest(JSON.stringify(x))===H?G:"f".repeat(40),digestText:digest,readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:journal.get,putIntent:journal.put,allocateId:()=>"mirrorfile"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes,m,guard)=>{if(!guard()||f.items[j.objectId])throw Error("duplicate or unauthorized mirror write");f.mirrorWrites++;f.items[j.objectId]={id:j.objectId,name:j.name,parents:[j.parentId],mime:m,trashed:false,ownedByMe:true,shared:false,version:"1",appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};f.data[j.objectId]=bytes.slice();if(f.mirrorWrites===f.failWriteAt)throw Error("lost mirror response");},rememberMirrorPath:journal.rememberMirrorPath,mirrorPathKnown:journal.mirrorPathKnown,mirrorPathHistory:journal.mirrorPathHistory};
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
 const key="NOVEL_V6_SYNTHETIC_FIXTURE_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null"),state=read("NOVEL_V6_BOOTSTRAP_PROGRESS"),setupInput={config:cfg,inventory:inv,controls};
 const dg=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=x=>Utilities.newBlob(x,"text/plain").getBytes(),pin=dg(encode(NovelV5Store.canonical({config:cfg,inventory:inv,controls})));
 const v=v6SyntheticSetupContext(NovelV5Store,setupInput,state,read("NOVEL_V6_INSTALL_STATE"),{native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},x=>dg(encode(x)),writer);
 if(!b||b.writerId!==writer||b.folderId!==v.controlFolder||v.controlFiles.includes(b.fileId)||b.ownerApproved!==true||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)throw Error("V6_SYNTHETIC_SETUP_REQUIRED");
 const expectedBytes=encode(V6_PRIVATE_FIXTURE_TEXT),expected={bytes:expectedBytes.length,sha256:dg(expectedBytes)},retry="NOVEL_V6_SYNTHETIC_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:100,drive:100,blob:40});
 const exact=bytes=>bytes.length===expectedBytes.length&&Array.from(bytes).every((x,i)=>(x&255)===(expectedBytes[i]&255));
 function guard(){
  if(props.getProperty(key)!==raw||ScriptApp.getProjectTriggers().length||dg(encode(NovelV5Store.canonical({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}})))!==pin)throw Error("V6_SYNTHETIC_CONFIG_CHANGED");
  v6SyntheticSetupContext(NovelV5Store,setupInput,read("NOVEL_V6_BOOTSTRAP_PROGRESS"),read("NOVEL_V6_INSTALL_STATE"),{native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},x=>dg(encode(x)),writer);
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
  for(const x of d.jobs){if(explicit.has(x.sourceId))continue;const grant=p.auto.find(g=>g.routeKey===x.autoRouteKey);jobs.push({lane:"NATIVE",sourceId:x.sourceId,sourceVersion:x.sourceVersion,sourceName:x.sourceName,sourceParentId:x.sourceParentId,privateApproved:true,autoRouteKey:x.autoRouteKey,autoRouteRevision:x.autoRouteRevision,captureImages:grant.captureImages,captureRevisionExports:grant.captureRevisionExports,...(x.privateCollisionPreservation===true?{privateCollisionPreservation:true}:{})});}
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
function novelV6NativeLane_(cfg,budget,atomic,readingOnly=false){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y),writer=ScriptApp.getScriptId(),b=cfg.bindings,name="NOVEL_V6_RUNTIME_JOBS_BINDING",inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 const otherIds=[];
 for(const k of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const x=read(k);if(x)otherIds.push(...[x.fileId,x.folderId,x.controlFolderId].filter(Boolean));}
 if(inv?.v6ReadingBinding)otherIds.push(inv.v6ReadingBinding.folderId,inv.v6ReadingBinding.journalFolderId);
 const bind=validateV6NativeBindings(cfg,inv,otherIds,writer),setup=read("NOVEL_V6_NATIVE_SETUP_PROGRESS");
 if(!setup||setup.schema!==1||setup.next!==4||!same(setup.bindings,bind))return out("NATIVE_SETUP_REQUIRED");
 let held=false,view=null;
 if(readingOnly&&(cfg.privateRouteReadingApproved!==true||!b.reading||!v6ReadingSetupReady(cfg,inv,read("NOVEL_V6_READING_SETUP_PROGRESS"))))return out("NATIVE_ROUTE_READING_SETUP_REVIEW");
 const excluded=v6RuntimeExcludedIds(b,inv,props),cursorKey=readingOnly?"NOVEL_V6_ROUTE_NATIVE_READING_CURSOR":"NOVEL_V6_NATIVE_CURSOR";
 const selected=atomic(()=>{held=true;try{
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs))throw Error("V6_NATIVE_CONTROL");
  let routes=null,snapshot=null;
  if(Array.isArray(table.autoNative)&&table.autoNative.length){
   routes=novelV6ReadRouteTable_(()=>held,false).table;snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,false,"PRIVATE_USER");view=snapshot.artifactView;
  }else view=nsV6InventoryArtifactView_(inv,true).artifactView;
  const jobs=v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),table,snapshot,routes,excluded).filter(j=>!readingOnly||typeof j.autoRouteKey==="string"&&j.privateCollisionPreservation!==true),p=v6NativeSourceCursor(jobs,read(cursorKey),table.digest);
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
  let route=null;
  if(job.autoRouteKey!==undefined){
   const g=p.auto.find(x=>x.routeKey===job.autoRouteKey);route=core.resolve(routes,m,folders);
   if(!g||g.routeRevision!==job.autoRouteRevision||route.status!=="ROUTED"||!v6DiscoveredRouteCurrent02(core,routes.rules.find(x=>x.key===route.routeKey),target.rootId,folders,m,view)||route.routeKey!==g.routeKey||route.revision!==g.routeRevision||g.captureImages!==job.captureImages||g.captureRevisionExports!==job.captureRevisionExports)return null;
  }
  return {privateApproved:true,revision:table.revision,sourceParentId:job.sourceParentId,...(readingOnly&&route?{route,routes}: {})};
 }
 io=novelV6GasPrivateIO_({read:control},nj,budget);
 const m=io.meta(job.sourceId);if(!m||m.trashed!==false||m.mime!=="application/vnd.google-apps.document"||!/^[0-9]{1,40}$/.test(m.version||""))return out("NATIVE_SOURCE_REVIEW");
 version=m.version;
 if(readingOnly)return v6RunRouteNativeReading61(()=>ej.lock(()=>{
  const S=NovelV5Store,rsetup=read("NOVEL_V6_READING_SETUP_PROGRESS"),artifact=nsV6InventoryArtifactView_(inv,false);
  if(!v6ReadingSetupReady(cfg,inv,rsetup)||artifact.verified?.reading?.verifiedBinding!==true||artifact.verified?.evidence?.verifiedBinding!==true)return out("NATIVE_ROUTE_READING_SETUP_REVIEW");
  const rb=v6NativeReadingBinding(S,{...cfg,nativeReadingApproved:true},{...inv,nativeReadingApproved:true},writer,excluded.filter(x=>![b.reading.folderId,b.reading.journalFolderId].includes(x)));
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
  const resolve=()=>{const g=io.control(job.sourceId,bind.evidence),live=io.meta(job.sourceId,true);return same(read("NOVEL_V6_READING_SETUP_PROGRESS"),rsetup)&&live?.version===version&&live.canDownload===true&&ownerOnly(job.sourceId)?v6RouteNativeGrant61(cfg,job,version,g,g?.routes):null;};
  const grant=resolve();if(!grant)return out("NATIVE_ROUTE_READING_GRANT_REVIEW");
  const current=()=>held&&same(grant,resolve()),journal=buildV6ReadingJournal(S,novelV5PrivateIO_(rb.journalFolderId,writer),rb,()=>held),codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes(),decode:v6StrictUtf8};
  const evidence=p=>v6NativeReadingEvidenceView(S,{...novelV5PrivateIO_(bind.evidence.journalFolderId,writer),...io,current,ownerOnly},bind.evidence,{sourceId:p.sourceId,sourceVersion:p.sourceVersion,captureImages:job.captureImages},"OWNER");
  const result=createV6ReadingStore(createV6Reading()).nativeEdition({evidenceBinding:bind.evidence,targetIO:io,targetOwnerOnly:ownerOnly,journal,authorize:p=>same(p,grant)&&current(),evidence,reserve:()=>budget.reserve({fetch:24,drive:1},5000)},rb,grant,codec);
  return {...result,grant};
 }),job,version);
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

/* Owner-run emergency stop for this isolated candidate only. Never restore
 * older data, remove another handler, reset journals, or touch V3. */
// Once the exact clock is removed and both journals are drained, normalize
// only its lifecycle identity. The next stage must still verify all seven
// gates before creating a replacement clock. Never clear uncertain creates.
function v6UnifiedClockPauseCleanup(S,io,c){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),eq=(a,b)=>C(a)===C(b),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return io.digest(C(b))===seal;};
 const r=io.roster(),stage=io.intent(),p=io.pause(),writer=io.writerId();
 const current=()=>eq(io.config(),c)&&!io.health()?.lease&&!io.unifiedHealth()?.lease&&io.triggers().length===0;
 if(!c||c.writerId!==writer||c.workspaceUnifiedMode!=="UNIFIED_WORKSPACE_V1"||c.enabled!==false||c.scheduleApproved!==false||c.publicWritesEnabled!==false||!current())return false;
 if(!valid(r)||r.schema!==1||r.mode!=="WORKSPACE_WRITER_ROSTER_V1"||r.ownerApproved!==true||r.writerId!==writer)return false;
 if(!stage)return r.triggerId===null;
 if(!valid(stage)||Object.keys(stage).sort().join(",")!=="configSha256,intervalMinutes,kind,pausedRosterSeal,phase,releaseSeal,schema,seal,triggerId,writerId"||stage.schema!==1||stage.kind!=="WORKSPACE_UNIFIED_CLOCK_STAGE_V1"||stage.phase!=="CLOCK_OBSERVED"||stage.writerId!==writer||typeof stage.triggerId!=="string"||!stage.triggerId||!H(stage.releaseSeal)||r.triggerId!==null&&r.triggerId!==stage.triggerId)return false;
 // Also permit canceling a staged-but-never-enabled clock. For an active
 // clock, recover the exact prior staged config from the existing pause
 // fingerprint, not from user-supplied revision numbers.
 let staged=c;
 if(!v6UnifiedActivationPausedConfig(S,io.digest,staged,stage)){
  if(!p||p.schema!==1||p.writer!==writer||p.disabledRevision!==c.revision||p.priorRevision!==c.revision-1||p.disabledDigest!==io.digest(C(c))||c.revision<3)return false;
  const prior={...c,revision:c.revision-1,enabled:true,scheduleApproved:true};
  if(p.priorDigest!==io.digest(C(prior)))return false;
  staged=v6UnifiedActivationPausedConfig(S,io.digest,prior,stage);
  if(!staged)return false;
 }
 const {seal,...body}=r,rb={...body,triggerId:null},paused={...rb,seal:io.digest(C(rb))};
 if(paused.seal!==stage.pausedRosterSeal||!current()||!eq(io.intent(),stage)||!eq(io.roster(),r))return false;
 // Roster first: a lost response is recoverable while stage remains. Only
 // clear the exact observed stage after the null roster reads back.
 if(!eq(r,paused)){try{io.saveRoster(paused);}catch(_){}}
 if(!current()||!eq(io.roster(),paused)||!eq(io.intent(),stage))return false;
 try{io.clearIntent();}catch(_){}
 return current()&&eq(io.roster(),paused)&&io.intent()===null;
}
function testV6UnifiedClockPauseCleanup(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},sign=b=>({...b,seal:digest(C(b))}),H="a".repeat(64);
 function fixture(){
  const c={writerId:"writer",workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",isolated:true,revision:4,enabled:false,scheduleApproved:false,publicWritesEnabled:false,intervalMinutes:5,bindings:{git:{enabled:false,ownerApproved:false}}},prior={...c,revision:5,enabled:true,scheduleApproved:true},paused={...c,revision:6};
  const rb={schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:"writer",legacy:[{writerId:"old"}],triggerId:null},r=sign({...rb,triggerId:"clock"}),st=sign({schema:1,kind:"WORKSPACE_UNIFIED_CLOCK_STAGE_V1",writerId:"writer",configSha256:digest(C(c)),pausedRosterSeal:sign(rb).seal,releaseSeal:H,intervalMinutes:5,phase:"CLOCK_OBSERVED",triggerId:"clock"});
  const f={cfg:paused,roster:r,stage:st,pause:{schema:1,writer:"writer",priorRevision:5,disabledRevision:6,priorDigest:digest(C(prior)),disabledDigest:digest(C(paused)),at:1},triggers:[],lease:null,clear:0,writes:0,base:c};
  f.io={digest,writerId:()=>"writer",config:()=>f.cfg,roster:()=>f.roster,intent:()=>f.stage,pause:()=>f.pause,health:()=>null,unifiedHealth:()=>({lease:f.lease}),triggers:()=>f.triggers,saveRoster:x=>{f.writes++;f.roster=x;},clearIntent:()=>{f.clear++;f.stage=null;}};
  f.run=()=>v6UnifiedClockPauseCleanup(S,f.io,f.cfg);return f;
 }
 let f=fixture();ok("active pause resets only exact clock identity",f.run()&&f.roster.triggerId===null&&f.stage===null&&f.writes===1&&f.clear===1&&f.cfg.revision===6);
 ok("repeat after cleanup does not modify controls",f.run()&&f.writes===1&&f.clear===1);
 f=fixture();f.cfg=f.base;ok("cancel never-enabled observed clock",f.run()&&f.stage===null);
 f=fixture();f.io.clearIntent=()=>{throw Error("lost");};ok("failed clear leaves recoverable null roster and exact stage",!f.run()&&f.roster.triggerId===null&&f.stage!==null);f.io.clearIntent=()=>{f.stage=null;};ok("retry after partial cleanup",f.run()&&f.writes===1);
 f=fixture();f.io.saveRoster=x=>{f.roster=x;throw Error("lost");};ok("lost roster response recovered only by readback",f.run());
 f=fixture();f.pause.priorDigest=H;ok("unrelated pause cannot clear previous stage",!f.run()&&!f.writes&&!f.clear);
 f=fixture();f.triggers=[{id:"other"}];ok("remaining trigger prevents normalization",!f.run()&&!f.writes);
 f=fixture();f.lease={id:"old",until:0};ok("interrupted lease remains a hold",!f.run()&&!f.writes);
 f=fixture();const {seal,...b}=f.stage;f.stage=sign({...b,phase:"CREATE_RESERVED",triggerId:null});ok("uncertain creation not erased",!f.run()&&!f.clear);
 f=fixture();const {seal:rs,...rb}=f.roster;f.roster=sign({...rb,triggerId:"foreign"});ok("foreign clock cannot be normalized",!f.run()&&!f.writes);
 return out;
}
function v6PauseRuntime(env){
 return env.atomic(()=>{
  const c=env.config(),writer=env.writerId(),same=(a,b)=>env.canonical(a)===env.canonical(b);
  if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<1||c.revision>=Number.MAX_SAFE_INTEGER||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true)throw Error("V6_PAUSE_CONFIG");
  // Unified runtime and the legacy runtime have different durable lease keys.
  // Observe both while holding the same ScriptLock as the claim. Never erase
  // an interrupted or unknown transaction just because the config is paused.
  const unified=c.workspaceUnifiedMode!==undefined,legacy=env.health(),wheel=typeof env.unifiedHealth==="function"?env.unifiedHealth():null;
  if(unified&&typeof env.unifiedHealth!=="function")throw Error("V6_PAUSE_UNIFIED_HEALTH_REQUIRED");
  const leases=[legacy?.lease,wheel?.lease].filter(x=>x!==undefined&&x!==null),active=leases.length>0;
  if(leases.some(x=>!x||!Number.isSafeInteger(x.until)||x.until<0||typeof x.id!=="string"||!x.id))throw Error("V6_PAUSE_LEASE");
  const draining=()=>leases.some(x=>x.until>env.now());
  const disabled=c.enabled===false&&c.publicWritesEnabled===false&&c.scheduleApproved===false, next=disabled?c:{...c,revision:c.revision+1,enabled:false,publicWritesEnabled:false,scheduleApproved:false};
  if(!disabled){
   // Save a private fingerprint and disabled revision for diagnostics. Never
   // duplicate credential-bearing configuration or automatically re-enable.
   env.record({schema:1,writer,priorRevision:c.revision,disabledRevision:next.revision,priorDigest:env.digest(env.canonical(c)),disabledDigest:env.digest(env.canonical(next)),at:env.now()});
   if(!same(env.config(),c))throw Error("V6_PAUSE_CONFIG_CHANGED");
   env.write(next);
  }
  if(!same(env.config(),next))throw Error("V6_PAUSE_READBACK");
  const targets=()=>env.triggers().filter(x=>x.handler==="novelV6RuntimeTick");
  // Disabling first prevents a stale pre-lock scheduler from starting work.
  // An active or interrupted lease is never cleared by this operation.
  if(draining())return {status:"PAUSED_DRAINING",overall:"PARTIAL",enabled:false,remainingTriggers:targets().length,leaseRetained:true,dataChanged:false};
  for(const t of targets())env.remove(t);
  const remaining=targets().length;
  if(unified&&!remaining&&!active&&typeof env.cleanupUnifiedClock==="function"&&env.cleanupUnifiedClock(next)!==true)return {status:"PAUSED_CLOCK_IDENTITY_REVIEW",overall:"PARTIAL",enabled:false,remainingTriggers:0,leaseRetained:false,dataChanged:false};
  return {status:remaining?"PAUSED_TRIGGER_REVIEW":active?"PAUSED_INTERRUPTED_LEASE_REVIEW":"PAUSED",overall:"PARTIAL",enabled:false,remainingTriggers:remaining,leaseRetained:!!active,dataChanged:false};
 });
}
function novelV6RuntimePause(){
 const p=PropertiesService.getScriptProperties(),k="NOVEL_V6_RUNTIME_CONFIG",read=x=>JSON.parse(p.getProperty(x)||"null"),write=(x,v)=>{const raw=JSON.stringify(v);p.setProperty(x,raw);if(p.getProperty(x)!==raw)throw Error("V6_PAUSE_READBACK");};
 const env={atomic:f=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");try{return f();}finally{l.releaseLock();}},config:()=>read(k),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),unifiedHealth:()=>read("NOVEL_V6_UNIFIED_RUNTIME_WHEEL"),writerId:()=>ScriptApp.getScriptId(),canonical:NovelV5Store.canonical,digest:s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),now:()=>Date.now(),record:v=>write("NOVEL_V6_LAST_PAUSE",v),write:v=>write(k,v),triggers:()=>ScriptApp.getProjectTriggers().map(t=>({handler:t.getHandlerFunction(),trigger:t})),remove:x=>{if(x.handler!=="novelV6RuntimeTick"||x.trigger.getHandlerFunction()!==x.handler)throw Error("V6_PAUSE_TRIGGER");ScriptApp.deleteTrigger(x.trigger);}};
 const rk="NOVEL_V6_WORKSPACE_WRITER_ROSTER",ik="NOVEL_V6_UNIFIED_CLOCK_STAGE_V1";
 env.cleanupUnifiedClock=c=>v6UnifiedClockPauseCleanup(NovelV5Store,{...env,roster:()=>read(rk),intent:()=>read(ik),pause:()=>read("NOVEL_V6_LAST_PAUSE"),saveRoster:v=>write(rk,v),clearIntent:()=>p.deleteProperty(ik)},c);
 const out=v6PauseRuntime(env);console.log(JSON.stringify(out));return out;
}
/* 66: owner-invoked PRIVATE resume of a previously sealed pause.
 * The journal holds fingerprints only; never restores a credential, policy,
 * public writer, or V3 trigger. A clock trigger is established while disabled
 * so a lost reply cannot activate an untracked worker. */
function v6ResumePrivateRuntime66(env){
 const out=(status,extra={})=>({status,overall:"PARTIAL",publicWritesAuthorized:false,v3Changed:false,cutoverAuthorized:false,...extra}),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>env.canonical(a)===env.canonical(b),hash=x=>env.digest(env.canonical(x));
 return env.atomic(()=>{
  const c=env.config(),p=env.pause(),writer=env.writerId(),git=c?.bindings?.git;
  if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<2||c.revision>=Number.MAX_SAFE_INTEGER||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||c.publicWritesEnabled!==false||!git||git.enabled!==false||git.ownerApproved!==false||c.githubReading62||c.scopedPublication58===true||!Array.isArray(c.lanes)||!c.lanes.length||new Set(c.lanes).size!==c.lanes.length||c.lanes.includes("GITHUB_READING")||![5,10,15,30].includes(c.intervalMinutes))return out("PRIVATE_RESUME_CONFIG_REVIEW");
  if(!p||p.schema!==1||p.writer!==writer||!Number.isSafeInteger(p.priorRevision)||p.priorRevision<1||p.disabledRevision!==p.priorRevision+1||!hex(p.priorDigest)||!hex(p.disabledDigest)||!Number.isSafeInteger(p.at)||p.at<0)return out("PRIVATE_RESUME_PAUSE_REQUIRED");
  const disabled=c.enabled===false&&c.scheduleApproved===false,active=c.enabled===true&&c.scheduleApproved===true;
  if(!disabled&&!active)return out("PRIVATE_RESUME_CONFIG_REVIEW");
  const base=disabled?c:{...c,revision:c.revision-1,enabled:false,scheduleApproved:false},target={...base,revision:base.revision+1,enabled:true,scheduleApproved:true};
  if(base.revision!==p.disabledRevision||hash(base)!==p.disabledDigest||!hex(hash(target)))return out("PRIVATE_RESUME_PAUSE_CHANGED");
  if(!v6RuntimeConfigValid67(target,writer))return out("PRIVATE_RESUME_CONFIG_REVIEW");
  const intent={schema:1,writer,pauseDigest:hash(p),baseDigest:p.disabledDigest,targetDigest:hash(target),disabledRevision:base.revision,targetRevision:target.revision};
  let prior=env.intent();
  const older=prior&&prior.schema===1&&prior.writer===writer&&Number.isSafeInteger(prior.targetRevision)&&prior.targetRevision<base.revision;
  if(prior&&!same(prior,intent)&&!older)return out("PRIVATE_RESUME_INTENT_REVIEW");
  const triggers=()=>env.triggers(),valid=v6ClockRoster66;
  let t=triggers();if(!valid(t))return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(active){
   if(!same(prior,intent)||t.length!==1||!env.current())return out("PRIVATE_RESUME_ACTIVE_REVIEW");
   return out("PRIVATE_RUNTIME_ALREADY_RESUMED",{activated:true,schedulePresent:true});
  }
  if(env.health()?.lease)return out("PRIVATE_RESUME_LEASE_REVIEW",{leaseRetained:true});
  if(!env.current()||env.ready(target)!==true)return out("PRIVATE_RESUME_PREREQUISITES_REVIEW");
  if(!prior||older){
   if(t.length)return out("PRIVATE_RESUME_TRIGGER_REVIEW");
   env.saveIntent(intent);prior=env.intent();
  }
  const guard=()=>same(env.intent(),intent)&&same(env.config(),base)&&same(env.pause(),p)&&!env.health()?.lease&&env.current();
  if(!guard())return out("PRIVATE_RESUME_INPUT_CHANGED");
  t=triggers();if(!valid(t))return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(!t.length)env.create(target.intervalMinutes);
  t=triggers();if(!valid(t)||t.length!==1)return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(!guard()||env.ready(target)!==true)return out("PRIVATE_RESUME_INPUT_CHANGED",{schedulePresent:true,activated:false});
  // Trigger creation is complete; if config save fails, the existing trigger
  // sees a disabled configuration. Retry uses the same sealed intent.
  env.saveConfig(target);
  if(!same(env.config(),target)||!same(env.intent(),intent)||!env.current())throw Error("V6_PRIVATE_RESUME_READBACK");
  return out("PRIVATE_RUNTIME_RESUMED",{activated:true,schedulePresent:true});
 });
}
function novelV6ResumePrivateRuntime66(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",pauseKey="NOVEL_V6_LAST_PAUSE",intentKey="NOVEL_V6_PRIVATE_RESUME_66",read=k=>JSON.parse(p.getProperty(k)||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 const out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false,v3Changed:false,cutoverAuthorized:false});
 if(novelV5ActiveBudget_)return out("PRIVATE_RESUME_BUSY");
 const cfgRaw=p.getProperty(key),cfg=JSON.parse(cfgRaw||"null"),names=[pauseKey,"NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS",V6_PRIVATE_START_KEY_49,V6_PRIVATE_CONTROL_ACTIVE,V6_PRIVATE_CONTROL_PENDING,"NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_PRIVATE_REVIEW_INPUT","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),v=raw.map(x=>JSON.parse(x||"null"));
 if(!cfg||cfg.writerId!==writer||!v[5]||!v[6]||!v[0]||!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("PRIVATE_RESUME_PREREQUISITES_REVIEW");
 let cap=null;if(cfg.enabled===false){cap=novelV6PreviewReviewedMirror();if(cap.status!=="CAPACITY_BASELINE_SUFFICIENT")return out("PRIVATE_RESUME_CAPACITY_REVIEW");}
 const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer);
 const current=()=>names.every((k,i)=>p.getProperty(k)===raw[i])&&!!w.active&&w.current()&&!!p.getProperty("NOVEL_V6_GITHUB_TOKEN");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("PRIVATE_RESUME_BUSY");
 try{
  if(p.getProperty(key)!==cfgRaw||!current())return out("PRIVATE_RESUME_INPUT_CHANGED");
  const write=(k,x)=>{const text=JSON.stringify(x);p.setProperty(k,text);if(p.getProperty(k)!==text)throw Error("V6_PRIVATE_RESUME_READBACK");};
  return v6ResumePrivateRuntime66({atomic:f=>f(),writerId:()=>writer,canonical:S.canonical,digest,config:()=>read(key),pause:()=>read(pauseKey),intent:()=>read(intentKey),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),current,ready:c=>!!cap&&cap.status==="CAPACITY_BASELINE_SUFFICIENT"&&v[1]?.schema===1&&v[1].next===8&&v[2]?.schema===1&&v[2].next===4&&v[4]?.schema===1&&v[4].next===3&&v6RuntimeSchedulePrerequisites66(c,writer,...v.slice(1,5)),saveIntent:x=>write(intentKey,x),saveConfig:x=>write(key,x),triggers:v6RuntimeClockTriggers66,create:n=>ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(n).create()});
 }finally{l.releaseLock();}
}
/* Cutover is an external handoff. Local V6 state is observable; no
 * synthetic flag or historical coverage may certify the separate V3 project. */
function v6CutoverPreflight66(c,h,triggers,release,setupReady,writer){
 const blockers=[],out={status:"CUTOVER_BLOCKED",overall:"PARTIAL",authority:"LOCAL_V6_PREFLIGHT_ONLY",localState:"CONFIG_REVIEW",rollback:"REVIEW",goalGate:"BLOCKED",qualityGate:"BLOCKED",fullLibraryVerified:false,v3SwitchAllowed:false,publicWritesAuthorized:false,v3Observed:false,triggerIntervalVerified:false,dataChanged:false,blockers};
 const add=x=>{if(!blockers.includes(x))blockers.push(x);};
 if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<1){add("LOCAL_WRITER_CONFIG_REQUIRED");}
 else{
  const enabled=c.enabled===true,disabled=c.enabled===false,lease=h?.lease,valid=v6ClockRoster66(triggers),count=Array.isArray(triggers)?triggers.length:null;
  out.configRevision=c.revision;out.scheduleCount=count;out.leaseRetained=!!lease;
  out.localPublicWritesEnabled=c.publicWritesEnabled===true;
  if(!valid){add("LOCAL_TRIGGER_ROSTER_REVIEW");out.rollback="DISABLE_V6_THEN_REVIEW_TRIGGERS";}
  else if(!setupReady){add("LOCAL_SETUP_REVIEW");out.rollback="DISABLE_V6_THEN_REVIEW_SETUP";}
  else if(enabled&&c.scheduleApproved===true&&count===1){
   out.localState=c.publicWritesEnabled===false&&c.bindings?.git?.enabled===false&&c.bindings.git.ownerApproved===false?"PRIVATE_RUNNING":"PUBLIC_OR_UNKNOWN_RUNNING";
   out.rollback=lease?"PAUSE_V6_AND_DRAIN":"PAUSE_V6";
   if(out.localState!=="PRIVATE_RUNNING")add("LOCAL_PUBLIC_WRITER_REVIEW");
  }else if(disabled&&c.scheduleApproved===false&&c.publicWritesEnabled===false&&count===0){
   out.localState=lease?"PAUSED_LEASE_REVIEW":"PRIVATE_PAUSED";out.rollback=lease?"REVIEW_RETAINED_LEASE":"LOCAL_V6_STOPPED";
   add("PRIVATE_RUNTIME_NOT_RUNNING");
  }else{
   out.localState="TRANSITION_REVIEW";out.rollback="PAUSE_V6_THEN_RECHECK";add("LOCAL_CONFIG_SCHEDULE_MISMATCH");
  }
  if(lease)add("LOCAL_LEASE_REVIEW");
 }
 // Only copy an allowlisted status, not raw provider identities or evidence.
 out.releaseSnapshot=["RELEASE_BLOCKED","APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED"].includes(release?.status)?release.status:"RELEASE_EVIDENCE_UNAVAILABLE";
 add("CURRENT_RELEASE_CHECK_REQUIRED");
 if(out.releaseSnapshot!=="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED")add("PRIVATE_SNAPSHOT_ACCEPTANCE_REQUIRED");
 add("LIVE_BIDIRECTIONAL_CONFLICT_ACCEPTANCE_REQUIRED");
 add("INDEPENDENT_V3_WRITER_AND_TRIGGER_VERIFICATION_REQUIRED");
 add("EXPLICIT_PRODUCTION_CUTOVER_APPROVAL_REQUIRED");
 return out;
}
function novelV6CutoverPreflight66(){
 const p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),read=k=>JSON.parse(p.getProperty(k)||"null"),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_RUNTIME_HEALTH","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS"];
 const before=v6WorkspaceControlValues(p,keys),v=before.map(x=>JSON.parse(x||"null")),c=v[0];
 let release=null;try{release=novelV6ReleaseStatus51();}catch(e){}
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return {status:"CUTOVER_PREFLIGHT_BUSY",overall:"PARTIAL",v3SwitchAllowed:false};
 try{
  if(!keys.every((k,i)=>p.getProperty(k)===before[i]))return {status:"CUTOVER_PREFLIGHT_INPUT_CHANGED",overall:"PARTIAL",v3SwitchAllowed:false};
  let ready=false;try{ready=!!c&&v[2]?.schema===1&&v[2].next===8&&v[3]?.schema===1&&v[3].next===4&&v[5]?.schema===1&&v[5].next===3&&v6RuntimeSchedulePrerequisites66({...c,enabled:true,scheduleApproved:true},writer,...v.slice(2));}catch(e){}
  return v6CutoverPreflight66(c,v[1],v6RuntimeClockTriggers66(),release,ready,writer);
 }finally{l.releaseLock();}
}
function testV6CutoverSchedule66(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},clock={handler:"novelV6RuntimeTick",id:"t1",clock:true},cfg={writerId:"w",isolated:true,revision:2,enabled:true,scheduleApproved:true,publicWritesEnabled:false,intervalMinutes:5,lanes:["INVENTORY"],bindings:{git:{enabled:false,ownerApproved:false}}};
 function fixture(){const f={live:true,roster:[],calls:0};f.env={current:()=>f.live,triggers:()=>f.roster,create:n=>{if(n!==5)throw Error("interval");f.calls++;f.roster.push(clock);}};f.run=()=>v6InstallScheduleClock66(f.env,cfg);return f;}
 let f=fixture();ok("initial schedule checks readback",f.run().status==="SCHEDULE_CREATED"&&f.calls===1);
 ok("exact existing clock idempotent",f.run().status==="SCHEDULE_ALREADY_PRESENT"&&f.calls===1);
 f=fixture();let create=f.env.create;f.env.create=n=>{create(n);throw Error("lost")};ok("lost response verified by clock readback",f.run().status==="SCHEDULE_RECOVERED"&&f.calls===1);
 f=fixture();f.env.create=()=>{f.calls++;throw Error("lost")};ok("absent clock after failed creation not marked scheduled",f.run().status==="SCHEDULE_CREATE_UNCERTAIN"&&f.calls===1);
 f=fixture();f.roster=[{...clock,clock:false}];ok("same handler nonclock not adopted",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();f.roster=[{...clock,handler:"v3"}];ok("foreign trigger never mutated",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();f.roster=[clock,{...clock,id:"t2"}];ok("duplicate clock review",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();create=f.env.create;f.env.create=n=>{create(n);f.live=false};ok("post-create config change not marked scheduled",f.run().status==="SCHEDULE_CONFIG_CHANGED"&&f.calls===1);
 f=fixture();f.live=false;ok("stale configuration no create",f.run().status==="SCHEDULE_CONFIG_CHANGED"&&!f.calls);
 const released={status:"APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED",v3SwitchAllowed:true},run=(c=cfg,h={lease:null},tr=[clock],r=released,ready=true)=>v6CutoverPreflight66(c,h,tr,r,ready,"w");
 let r=run();ok("local running does not authorize cutover even with fabricated approval",r.localState==="PRIVATE_RUNNING"&&r.status==="CUTOVER_BLOCKED"&&!r.v3SwitchAllowed&&!r.v3Observed&&r.rollback==="PAUSE_V6"&&r.blockers.includes("INDEPENDENT_V3_WRITER_AND_TRIGGER_VERIFICATION_REQUIRED"));
 r=run(cfg,{lease:{id:"lease"}},[clock]);ok("live lease requires draining",r.rollback==="PAUSE_V6_AND_DRAIN"&&r.leaseRetained);
 const paused={...cfg,enabled:false,scheduleApproved:false};r=run(paused,{lease:null},[]);ok("paused private writer local stop only",r.localState==="PRIVATE_PAUSED"&&r.rollback==="LOCAL_V6_STOPPED"&&!r.v3Observed);
 r=run(paused,{lease:{id:"old"}},[]);ok("paused lease not declared stopped",r.localState==="PAUSED_LEASE_REVIEW"&&r.rollback==="REVIEW_RETAINED_LEASE");
 ok("active without trigger is transition review",run(cfg,{lease:null},[]).localState==="TRANSITION_REVIEW");
 ok("unrelated trigger never approved",run(cfg,{lease:null},[{...clock,handler:"other"}]).blockers.includes("LOCAL_TRIGGER_ROSTER_REVIEW"));
 ok("public pilot not mistaken for private readiness",run({...cfg,publicWritesEnabled:true}).localState==="PUBLIC_OR_UNKNOWN_RUNNING");
 ok("unknown writer denied",run({...cfg,writerId:"foreign"}).blockers.includes("LOCAL_WRITER_CONFIG_REQUIRED"));
 ok("setup review stays visible",run(cfg,{lease:null},[clock],released,false).blockers.includes("LOCAL_SETUP_REVIEW"));
 ok("historical missing evidence gate retained",run(cfg,{lease:null},[clock],null).blockers.includes("PRIVATE_SNAPSHOT_ACCEPTANCE_REQUIRED"));
 return t;
}
function testV6ResumePrivateRuntime66(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},fail=f=>{try{f();return false}catch(e){return true}},canonical=JSON.stringify,digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return (a>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const x={c:{writerId:"w",isolated:true,revision:4,enabled:false,scheduleApproved:false,publicWritesEnabled:false,intervalMinutes:5,lanes:["INVENTORY","MIRROR","DRIVE"],bindings:{git:{enabled:false,ownerApproved:false}}},p:null,i:null,h:{lease:null,chargedMs:40000},triggers:[],live:true,ready:true,creates:0,writes:0,intents:0};
  x.seal=()=>x.p={schema:1,writer:"w",priorRevision:x.c.revision-1,disabledRevision:x.c.revision,priorDigest:"a".repeat(64),disabledDigest:digest(canonical(x.c)),at:1};x.seal();
  x.env={atomic:f=>f(),writerId:()=>"w",canonical,digest,config:()=>x.c,pause:()=>x.p,intent:()=>x.i,health:()=>x.h,current:()=>x.live,ready:()=>x.ready,saveIntent:v=>{x.i=v;x.intents++},saveConfig:v=>{x.c=v;x.writes++},triggers:()=>x.triggers,create:n=>{if(x.c.enabled||n!==5)throw Error("premature");x.creates++;x.triggers.push({handler:"novelV6RuntimeTick",id:"trigger"+x.creates,clock:true})}};x.run=()=>v6ResumePrivateRuntime66(x.env);return x;
 }
 let f=fixture();ok("private resume seals intent and creates clock before enabling",f.run().status==="PRIVATE_RUNTIME_RESUMED"&&f.c.enabled&&f.c.revision===5&&f.creates===1&&f.writes===1&&f.intents===1);
 ok("resume preserves health and private authority",f.h.chargedMs===40000&&f.c.publicWritesEnabled===false&&f.c.bindings.git.enabled===false);
 ok("already resumed idempotent",f.run().status==="PRIVATE_RUNTIME_ALREADY_RESUMED"&&f.creates===1&&f.writes===1);
 f=fixture();const create=f.env.create;f.env.create=n=>{create(n);throw Error("lost trigger reply")};ok("lost trigger reply leaves disabled config and durable intent",fail(f.run)&&!f.c.enabled&&f.i&&f.creates===1);f.env.create=create;ok("retry adopts one sealed clock without duplicate",f.run().activated&&f.creates===1);
 f=fixture();const save=f.env.saveConfig;f.env.saveConfig=()=>{throw Error("lost config")};ok("failed config commit leaves harmless scheduled disabled worker",fail(f.run)&&!f.c.enabled&&f.triggers.length===1);f.env.saveConfig=save;ok("config commit retry reuses trigger",f.run().activated&&f.creates===1);
 f=fixture();const saved=f.env.saveConfig;f.env.saveConfig=v=>{saved(v);throw Error("lost config reply")};ok("lost committed config response recovers without rewrite",fail(f.run)&&f.c.enabled&&f.run().status==="PRIVATE_RUNTIME_ALREADY_RESUMED"&&f.writes===1);
 f=fixture();f.p=null;ok("unsealed disabled config cannot resume",f.run().status==="PRIVATE_RESUME_PAUSE_REQUIRED"&&!f.creates);
 f=fixture();f.c.intervalMinutes=10;ok("changed paused config rejected by digest",f.run().status==="PRIVATE_RESUME_PAUSE_CHANGED"&&!f.intents);
 for(const patch of [{publicWritesEnabled:true},{githubReading62:{}},{scopedPublication58:true},{bindings:{git:{enabled:true,ownerApproved:true}}},{lanes:["GITHUB_READING"]},{writerId:"foreign"}]){f=fixture();Object.assign(f.c,patch);f.seal();ok("public or foreign state held "+Object.keys(patch)[0],f.run().status==="PRIVATE_RESUME_CONFIG_REVIEW"&&!f.creates);}
 f=fixture();f.h.lease={id:"retained",until:1};ok("interrupted lease never cleared",f.run().status==="PRIVATE_RESUME_LEASE_REVIEW"&&f.h.lease.id==="retained"&&!f.intents);
 f=fixture();f.ready=false;ok("failed setup or capacity cannot create",f.run().status==="PRIVATE_RESUME_PREREQUISITES_REVIEW"&&!f.intents);
 f=fixture();f.c.lanes=["UNKNOWN"];f.seal();ok("sealed but invalid paused lane cannot resume",f.run().status==="PRIVATE_RESUME_CONFIG_REVIEW"&&!f.intents&&!f.creates);
 f=fixture();f.live=false;ok("changed controls cannot create",f.run().status==="PRIVATE_RESUME_PREREQUISITES_REVIEW"&&!f.intents);
 f=fixture();f.triggers=[{handler:"other",id:"1",clock:true}];ok("foreign trigger untouched",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&f.triggers.length===1);
 f=fixture();f.triggers=[{handler:"novelV6RuntimeTick",id:"1",clock:true}];ok("unsealed clock not adopted",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&!f.intents);
 f=fixture();const create2=f.env.create;f.env.create=n=>{create2(n);f.live=false};ok("late authority change leaves scheduler disabled",f.run().status==="PRIVATE_RESUME_INPUT_CHANGED"&&!f.c.enabled&&f.triggers.length===1);
 f=fixture();f.i={schema:1,writer:"w",targetRevision:5};ok("mismatched intent cannot be overwritten",f.run().status==="PRIVATE_RESUME_INTENT_REVIEW"&&!f.creates);
 f=fixture();f.run();f.c={...f.c,revision:6,enabled:false,scheduleApproved:false};f.seal();f.triggers=[];ok("new sealed pause can resume without old intent reuse",f.run().activated&&f.c.revision===7&&f.intents===2&&f.creates===2);
 f=fixture();f.run();f.triggers=[];ok("active config missing schedule needs review, no automatic restart",f.run().status==="PRIVATE_RESUME_ACTIVE_REVIEW"&&f.creates===1);
 f=fixture();f.run();f.triggers.push({...f.triggers[0],id:"duplicate"});ok("duplicate active trigger needs review",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&f.creates===1);
 return tests;
}

function testV6PauseRuntime(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 function fixture(){let x={c:{isolated:true,writerId:"writer",revision:3,enabled:true,publicWritesEnabled:true,scheduleApproved:true},h:{lease:null},t:[{handler:"novelV6RuntimeTick"},{handler:"unrelated"}],records:0,writes:0,now:10};x.env={atomic:f=>f(),config:()=>x.c,health:()=>x.h,writerId:()=>"writer",canonical:JSON.stringify,digest:()=>"a".repeat(64),now:()=>x.now,record:()=>x.records++,write:v=>{x.writes++;x.c=v;},triggers:()=>x.t,remove:t=>{if(x.c.enabled)throw Error("enabled");x.t=x.t.filter(y=>y!==t);}};x.run=()=>v6PauseRuntime(x.env);return x;}
 let f=fixture();ok("disable before deleting only own handler",f.run().status==="PAUSED"&&f.t.length===1&&f.t[0].handler==="unrelated"&&f.c.revision===4&&!f.c.publicWritesEnabled&&!f.c.scheduleApproved);
 ok("idempotent stop no extra revision",f.run().status==="PAUSED"&&f.writes===1&&f.records===1);
 f=fixture();f.h.lease={id:"active",until:100};ok("active lease drains without removal or state reset",f.run().status==="PAUSED_DRAINING"&&f.t.length===2&&f.h.lease.id==="active"&&!f.c.enabled);f.h.lease=null;ok("repeat removes after drain",f.run().status==="PAUSED"&&f.t.length===1);
 f=fixture();f.h.lease={id:"interrupted",until:1};ok("expired lease preserved for review",f.run().status==="PAUSED_INTERRUPTED_LEASE_REVIEW"&&f.h.lease.id==="interrupted"&&f.t.length===1);
 f=fixture();f.c.workspaceUnifiedMode="UNIFIED_WORKSPACE_V1";f.c.publicWritesEnabled=false;const wheel={schema:2,lease:{id:"unified",until:100},turn:7,allowance:{chargedMs:365000},retry:{AUTHOR:0}};f.env.unifiedHealth=()=>wheel;const before=JSON.stringify(wheel);ok("unified stop disables before draining its real wheel lease",f.run().status==="PAUSED_DRAINING"&&f.t.length===2&&!f.c.enabled&&JSON.stringify(wheel)===before);
 f.now=101;ok("expired unified lease preserved and trigger removed only after drain",f.run().status==="PAUSED_INTERRUPTED_LEASE_REVIEW"&&f.t.length===1&&JSON.stringify(wheel)===before);
 f=fixture();f.c.workspaceUnifiedMode="UNIFIED_WORKSPACE_V1";ok("missing unified health reader cannot silently treat runtime as idle",fail(f.run)&&f.writes===0&&f.t.length===2);
 f=fixture();f.env.unifiedHealth=()=>({lease:{id:"old",until:100}});ok("legacy config cannot hide an old unified lease",f.run().status==="PAUSED_DRAINING"&&!f.c.enabled&&f.t.length===2);
 f=fixture();f.c.writerId="foreign";ok("foreign configuration never stopped",fail(f.run)&&f.writes===0&&f.t.length===2);
 f=fixture();f.env.write=()=>{};ok("readback failure prevents deletion",fail(f.run)&&f.t.length===2);
 f=fixture();f.env.remove=()=>{throw Error("provider")};ok("provider delete failure leaves disabled",fail(f.run)&&!f.c.enabled&&f.t.length===2);
 let writes=0;const cfg={isolated:true,writerId:"writer",revision:1,enabled:true,initializeHealth:true,lanes:["INVENTORY"]},r=createV6Runtime({writerId:()=>"writer",now:()=>0,day:()=>"day",uuid:()=>"id",atomic:f=>f(),current:()=>false,read:()=>null,write:()=>writes++,run:()=>{throw Error("stale tick");}}).tick(cfg);
 ok("stale pre-lock tick cannot reserve lease after pause",r.status==="RUNTIME_CONFIG_CHANGED"&&writes===0);
 return out.concat(testV6ResumePrivateRuntime66(),testV6CutoverSchedule66(),testV6StageUnifiedRuntimeClock(NovelV5Store),testV6UnifiedClockPauseCleanup(NovelV5Store));
}

function testV6PrivateSharedIsolation63(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},core=createRuleCore(),format=createV6FormatPolicy(),O={ownedByMe:true,shared:false,trashed:false,tags:{}},folder=(id,name,parent,o=O)=>({id,name,version:"1",mime:"application/vnd.google-apps.folder",parents:[parent],epoch:"e",originMeta:o}),file=(id,name,parent,o=O,mime="text/plain")=>({id,name,version:"1",mime,parents:[parent],epoch:"e",originMeta:o});
 const r={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/P/資料",layout:"plain",descendants:"preserve",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel"},routes={schema:1,revision:1,rules:[r]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),sub:folder("sub","深層","src"),raw:file("raw","原稿.txt","sub"),doc:file("doc","原生","sub",O,"application/vnd.google-apps.document"),foreign:file("foreign","無關.txt","external",{...O,ownedByMe:false,shared:true}),sharedFolder:{...folder("sharedFolder","共同","src"),driveId:"shared"},shared:{...file("shared","共享.txt","sharedFolder"),driveId:"shared"},foreignFolder:folder("foreignFolder","別人","src",{...O,ownedByMe:false,shared:true}),child:file("child","不可轉入.txt","foreignFolder")};
 const ledger={schema:1,scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,changeCursor:"c",rows,receipts:{}},provider={roster:c=>c===null?{drives:[{id:"d1"}],next:"p2"}:{drives:[{id:"d2"}],next:null},changes:()=>({items:[],next:null,final:"end"})},observe=(p=provider,m="PRIVATE_USER",l=ledger,v=null)=>verifyV6ClaimFreshness(l,p,core,v,4,m),o=observe(),binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},snapshot={ledger,binding,observed:o,artifactView:null},policy=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:true,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}];
 ok("two-page nonempty roster yields private-only observation",o.privateUserScopeOnly===true&&!o.sharedRosterEmpty&&o.sharedRosterCount===2&&o.observedTerminal==="end");
 ok("same actual shared roster still blocks global publication and audit",fail(()=>observe(provider,"GLOBAL")));
 ok("missing membership or malformed paginated roster cannot authorize private scope",fail(()=>observe({...provider,roster:()=>({drives:[{id:"x"},{id:"x"}],next:null})}))&&fail(()=>observe({...provider,roster:()=>({drives:[],next:"p"})})));
 ok("source changes and membership changes invalidate private observation",fail(()=>observe({...provider,changes:()=>({items:[{...rows.raw,version:"2"}],final:"end"})}))&&fail(()=>observe({...provider,changes:()=>({items:[],rosterChanged:true,final:"end"})})));
 ok("unresolved shared native copy still blocks all claim observations",fail(()=>observe(provider,"PRIVATE_USER",ledger,{sharedNativePending:1})));
 ok("incomplete user ledger and pending roster refresh still blocked",fail(()=>observe(provider,"PRIVATE_USER",{...ledger,complete:false}))&&fail(()=>observe(provider,"PRIVATE_USER",{...ledger,rosterRefreshRequired:true})));
 const before=S.canonical(ledger),plan=(snap=snapshot,p=policy)=>v6AutomaticDriveJobs(core,format,snap,routes,p,[]),j=plan();
 ok("owned root/deep route survives unrelated shared roster; no shared descendants",j.jobs.length===3&&j.jobs.every(x=>["raw","doc"].includes(x.sourceId))&&j.coverage==="PRIVATE_USER_ONLY_SHARED_NOT_ASSESSED");
 ok("even explicit public flag becomes private preservation only",j.jobs.every(x=>x.publicPlacementRequested===false)&&v6ScopedPublicationJobs58(routes,null,snapshot,j.jobs).every(x=>x.publicPlacementRequested===false));
 ok("nonempty roster without explicit private observation remains denied",fail(()=>plan({...snapshot,observed:{...o,privateUserScopeOnly:false}})));
 ok("known private duplicate still conflicts",plan({...snapshot,ledger:{...ledger,rows:{...rows,dupe:file("dupe","原稿.txt","sub")}}}).jobs.every(x=>x.sourceId!=="raw"&&x.sourceId!=="dupe"));
 ok("uncertain parent privacy cannot become a private route",plan({...snapshot,ledger:{...ledger,rows:{...rows,sub:{...rows.sub,originMeta:null}}}}).jobs.length===0);
 const table={autoDrive:policy,autoNative:[{routeKey:"r",routeRevision:1,privateApproved:true,captureImages:true,captureRevisionExports:false}]};
 ok("native preservation and private reading index follow same projection",v6NativeDiscover(core,format,table,snapshot,routes,[]).length===1&&v6RouteReadingIndexPlan61(S,core,format,table,routes,snapshot,[]).profiles.size===2);
 ok("original ledger not mutated or classified as complete shared coverage",Object.keys(ledger.rows).length===10&&ledger.rows.shared.driveId==="shared"&&S.canonical(ledger)===before);
 const L=NovelV5Ledger,R=createRuleInventory(NovelV5Drive,core),initial={...L.init("user","c0","old"),phase:"LIVE",complete:true,rosterRefreshRequired:true,rows:{raw:{...rows.raw,epoch:"old"}}};let state=initial,mutations=0,polls=0;
 const store={loadHeader:()=>({state}),transactionKeys:(rev,keys,fn)=>{if(rev!==state.revision)throw Error("cas");state=fn(state);mutations++;return {state};}},P={start:()=>{polls++;return "new"},changes:()=>{throw Error("no stale replay");}};
 R.tick(L,store,P,"user","newEpoch");ok("membership latch forces rescan rather than permanently blocking",state.phase==="RESCAN_REQUIRED"&&!state.complete&&!state.rosterRefreshRequired&&state.rows.raw.id==="raw"&&polls===0);
 R.tick(L,store,P,"user","newEpoch");ok("next tick starts new list/replay epoch retaining history",state.phase==="LIST"&&state.epoch==="newEpoch"&&state.rows.raw.epoch==="old"&&mutations===2&&polls===1);
 const base={revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,bindings:{git:{enabled:false,ownerApproved:false}}},cfg=v6PrivateStartConfig49(base);
 ok("prepared metadata lanes scheduled automatically but no shared content/public writes",cfg.lanes.includes("SHARED_INVENTORY")&&cfg.lanes.includes("SHARED_VISIBILITY")&&!cfg.lanes.includes("SHARED_PRESERVATION")&&!cfg.publicWritesEnabled);
 ok("metadata scan requires both existing flags for visibility",!v6PrivateStartConfig49({...base,sharedVisibilityApproved:false}).lanes.includes("SHARED_VISIBILITY")&&!v6PrivateStartConfig49({...base,sharedMetadataApproved:false}).lanes.includes("SHARED_INVENTORY"));
 return out;
}

/* B02/B09 focused regression; synthetic IDs, no provider calls or publication. */
function testV6PrivateNativeCollision02(){
 const checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);};
 const F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",o={ownedByMe:true,shared:false,trashed:false,tags:{}},row=(id,name,mime,parent)=>({id,name,mime,parents:[parent],version:"1",epoch:"e",originMeta:{...o}});
 const rows={mirror:row("mirror","小說",F,"root"),src:row("src","創作",F,"root"),a:row("a","同名設定",D,"src"),b:row("b","同名設定",D,"src")};
 const rule={key:"auto02_src",kind:"folder",sourceId:"src",parentId:"root",sourceName:"創作",destination:"小說/作品/Drive來源保全_非正史/原件",layout:"plain",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"unselected",descendants:"preserve",discoveryAnchor:[{id:"src",name:"創作",parentId:"root"}]};
 const routes={schema:1,revision:2,rules:[rule]},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null};
 const p={routeKey:rule.key,routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["NATIVE_TEXT","NATIVE_DOCX"]};
 const core=createRuleCore(),format=createV6FormatPolicy(),table={autoDrive:[p],autoNative:[{routeKey:rule.key,routeRevision:2,privateApproved:true,captureImages:true,captureRevisionExports:true}]};
 const plan=(s=snapshot,pol=p,rt=routes)=>v6AutomaticDriveJobs(core,format,s,rt,[pol],[]);
 const jobs=plan().jobs;
 ok("both source IDs get both exports",jobs.length===4&&new Set(jobs.map(j=>j.sourceId+":"+j.representation)).size===4);
 ok("each native representation has a unique private destination",new Set(jobs.map(j=>j.autoPath)).size===4&&jobs.every(j=>j.autoPath.includes("/_V6_NATIVE_SOURCE/")&&!j.publicPlacementRequested&&j.privateCollisionPreservation===undefined));
 const claim=buildV6ClaimIndex(core,format,snapshot.ledger,routes,snapshot.binding,null);
 ok("independent destination claims from actual claim index",jobs.every(j=>claim.claim(j.autoPath,{path:j.autoPath,sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,mime:format.plan(rows[j.sourceId],core.resolve(routes,rows[j.sourceId],rows)).representations.find(r=>r.key===j.representation).mime}).conflict===false));
 const native=v6NativeDiscover(core,format,table,snapshot,routes,[]);
 ok("both native evidence jobs scheduled",native.length===2&&native.every(j=>j.privateCollisionPreservation===undefined&&j.captureImages&&j.captureRevisionExports));
 const grants=native.map(j=>v6RouteNativeGrant61({isolated:true,privateRouteReadingApproved:true},j,"1",{privateApproved:true,route:core.resolve(routes,rows[j.sourceId],rows)},routes));
 ok("both private reading editions get distinct paths",grants.every(g=>g&&g.publicPlacementRequested===false&&g.editionId==="unselected")&&new Set(grants.map(g=>g.path)).size===2);
 const profiles=v6RouteReadingIndexPlan61({canonical:JSON.stringify},core,format,table,routes,snapshot,[]).profiles;
 ok("reading navigation retains both source identities",profiles.size===2&&new Set([...profiles.values()].map(g=>g.path)).size===2);
 const fake={...core,resolve:(rt,m,f)=>{const q=core.resolve(rt,m,f);return q.status==="ROUTED"&&m.mime===D?{...q,path:rule.destination+"/同名設定.txt"}:q;}};
 const contested=v6AutomaticDriveJobs(fake,format,snapshot,routes,[p],[]);
 ok("residual path collision still privately staged without placement",contested.jobs.length===4&&contested.jobs.every(j=>j.privateCollisionPreservation===true&&!j.publicPlacementRequested)&&contested.reviews.PRIVATE_COLLISION_PLACEMENT_PENDING===4);
 const snap=rs=>({...snapshot,ledger:{...snapshot.ledger,rows:rs}}),one={...rows};delete one.b;
 ok("removing or adding a same-name peer never renames existing private paths",plan(snap(one)).jobs.length===2&&plan(snap(one)).jobs.every(j=>jobs.some(x=>x.sourceId===j.sourceId&&x.autoPath===j.autoPath)));
 const changed=snap({...rows,a:{...rows.a,version:"2"}});
 ok("new source version keeps same paths while version advances",plan(changed).jobs.filter(j=>j.sourceId==="a").every(j=>j.sourceVersion==="2"&&jobs.some(x=>x.sourceId==="a"&&x.autoPath===j.autoPath)));
 const exactBase=rule.destination+"/同名設定.txt",exactA=v6PrivateNativeSourcePath02(exactBase,"a"),exactB=v6PrivateNativeSourcePath02(exactBase,"b");
 ok("exact native path encoding is deterministic and idempotent",exactA!==exactB&&v6PrivateNativeSourcePath02(exactA,"a")===exactA&&v6PrivateNativeSourcePath02(exactBase,"a")===exactA&&exactA.endsWith("/同名設定.txt"));
 ok("long or case-sensitive identities remain distinct",v6PrivateNativeSourcePath02(exactBase,"x".repeat(180))!==v6PrivateNativeSourcePath02(exactBase,"x".repeat(179)+"X")&&v6PrivateNativeSourcePath02(exactBase,"a")!==v6PrivateNativeSourcePath02(exactBase,"A")&&v6PrivateNativeSourcePath02(exactBase,"../a")===null&&v6PrivateNativeSourcePath02("小說/作品/public.txt","a")===null);
 ok("public grant and legacy route get no exception",plan(snapshot,{...p,publicPlacementRequested:true}).jobs.length===0&&plan(snapshot,{...p,routeKey:"legacy"},{...routes,rules:[{...rule,key:"legacy",discoveryAnchor:undefined}]}).jobs.length===0);
 ok("excluded, shared and moved sources denied",v6AutomaticDriveJobs(core,format,snapshot,routes,[p],["src"]).jobs.length===0&&plan(snap({...rows,src:{...rows.src,name:"moved"}})).jobs.length===0&&plan(snap({...rows,a:{...rows.a,originMeta:{...o,shared:true}}})).jobs.every(j=>j.sourceId!=="a"));
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},binding={writerId:"writer",folderId:"private",rootId:"root",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024},journal=new Map(),objects=new Map();
 let writes=0,seq=0,publicWrites=0;
 const run=j=>{
  const m={...rows[j.sourceId],trashed:false,canDownload:true},route=core.resolve(routes,m,rows);
  const io={lock:f=>f(),checkBinding:()=>true,control:()=>({privateApproved:true,revision:2,route}),meta:()=>m,digestText:digest,digestBytes:b=>digest(JSON.stringify(b)),getJournal:k=>journal.get(k)||null,putJournal:(k,v)=>journal.set(k,v),reserve:()=>{},readSource:()=>[j.sourceId.charCodeAt(0),j.representation==="NATIVE_TEXT"?1:2],allocateId:()=>"object"+(++seq),readPrivate:id=>objects.get(id)||null,createPrivate:(r,b)=>{writes++;objects.set(r.objectId,{meta:{id:r.objectId,name:r.name,mime:r.mime,version:"1",trashed:false,ownedByMe:true,shared:false,parents:[binding.folderId],appProperties:{novelV6Intent:r.key,novelV6Writer:binding.writerId}},bytes:b});}};
  return createV6Pipeline(format,createV6PrivateTransfer(),{driveToGit:()=>{publicWrites++;throw Error("public write");}}).driveStep({privateIO:io,privateBinding:binding},{sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,privateOnly:false});
 };
 const receipts=jobs.map(run);
 ok("actual transfer pipeline produces four distinct private objects",receipts.every(r=>r.status==="PRIVATE_VERIFIED_PLACEMENT_PENDING"&&r.stage.destinationLocationVerified===false&&r.stage.currentSourceVerified===true&&!r.auditProof)&&new Set(receipts.map(r=>r.stage.objectId)).size===4&&writes===4&&publicWrites===0);
 ok("repeat recovers each original without new writes",jobs.map(run).every((r,i)=>r.stage.recovered===true&&r.stage.objectId===receipts[i].stage.objectId)&&writes===4);
 ok("inventory order preserves identity",JSON.stringify(plan(snap({mirror:rows.mirror,src:rows.src,b:rows.b,a:rows.a})).jobs.map(j=>j.sourceId+":"+j.representation+":"+j.autoPath).sort())===JSON.stringify(jobs.map(j=>j.sourceId+":"+j.representation+":"+j.autoPath).sort()));
 return checks;
}

function novelV6PrivateProjectPlace09_(cfg,job,stage,source,b,journal,budget,current){
 const out=status=>({status,overall:"PARTIAL"}),same=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y);
 const liveGrant=()=>{
  if(!journal.isHeld()||!current()||!source.checkBinding(b.transfer))return null;
  const ctl=source.control(stage.sourceId,b.transfer),m=source.meta(stage.sourceId),raw=source.meta(stage.objectId);
  if(!m||m.id!==stage.sourceId||m.version!==stage.sourceVersion||m.trashed!==false||!raw||raw.id!==stage.objectId||raw.version!==stage.destinationVersion||raw.trashed!==false||raw.ownedByMe!==true||raw.shared!==false||raw.driveId||!same(raw.parents,[b.transfer.folderId])||raw.appProperties?.novelV6Writer!==b.transfer.writerId||raw.appProperties?.novelV6Intent!==stage.key||!source.privateOwnerOnly(stage.objectId)||!source.privateOwnerOnly(stage.sourceId))return null;
  if(!ctl?.route)return null;
  const format=createV6FormatPolicy().plan(m,ctl.route);
  if(format.status!=="PLANNED"||!format.representations.some(x=>x.key===stage.representation&&x.path===stage.proposedPath&&x.mime===stage.mime))return null;
  return v6PrivateProjectGrant09(cfg,job,stage,ctl);
 };
 const first=journal.lock(()=>{const g=liveGrant();if(!g)return null;const raw=source.readPrivate(stage.objectId,b.transfer);if(!raw||raw.meta.version!==stage.destinationVersion||raw.bytes.length!==g.bytes||source.digestBytes(raw.bytes)!==g.sha256||!same(g,liveGrant()))return null;return {g,bytes:raw.bytes};});
 if(!first)return out("PRIVATE_PROJECT_SOURCE_REVIEW");
 const {g,bytes}=first,guard=()=>same(g,liveGrant()),control={read:path=>path===g.path&&guard()?g:null};
 const target=novelV6DrivePlacementIO_(b.placement,control,journal,budget,novelV6PinnedGitFromV3_(b.git.maxBytes,budget));
 return target.placePrivateProject09(g,bytes,guard);
}
