/* V6 isolated runtime: one fair bounded lane per invocation; explicit installation only. */
function createV6Runtime(env){
 const lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING"],out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),safe=s=>typeof s==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(s)?s:"REVIEW_REQUIRED";
 function tick(cfg){
  if(!cfg||cfg.enabled!==true||cfg.isolated!==true||cfg.writerId!==env.writerId()||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.lanes)||!cfg.lanes.length||new Set(cfg.lanes).size!==cfg.lanes.length||cfg.lanes.some(x=>!lanes.includes(x)))return out("RUNTIME_CONFIG_REQUIRED");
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
   const x=s.lanes[lane],review=failed||/REVIEW|REQUIRED|DEFERRED|PENDING|CHANGED|COOLDOWN|MISSING|BLOCKED|ERROR/.test(status);
   const count=review?(x.failures||0)+1:0;
   s.lanes[lane]={...x,lastEnd:ended,lastStatus:status,lastDurationMs:Math.max(0,ended-now),failures:count,retryAt:Math.max(retryAt,review?ended+Math.min(3600000,60000*2**Math.min(count,5)):0),lastNonReview:review?x.lastNonReview||null:ended,...(lane==="LEGACY"&&result?.progress&&["next","total","imported","skipped"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)?{progress:result.progress}:{}),...(["DRIVE","MIRROR"].includes(lane)&&result?.discovery?{discovery:result.discovery}:{})};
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
 const healthKey="NOVEL_V6_RUNTIME_HEALTH";
 const env={now:()=>Date.now(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),uuid:()=>Utilities.getUuid(),writerId:()=>ScriptApp.getScriptId(),atomic,read:()=>JSON.parse(props.getProperty(healthKey)||"null"),write:s=>{const v=JSON.stringify(s);props.setProperty(healthKey,v);if(props.getProperty(healthKey)!==v)throw Error("V6_RUNTIME_HEALTH_READBACK");},run:lane=>{
  if(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_RUNTIME_CONFIG_CHANGED");
  const key="NOVEL_V6_RUNTIME_RETRY_"+lane,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),t=>props.setProperty(key,String(t)),{ms:75000,fetch:180,drive:150,blob:80});
  if(novelV5ActiveBudget_)throw Error("V6_RUNTIME_NESTED_BUDGET");
  novelV5ActiveBudget_=budget;
  try{return novelV6RunLane_(cfg,lane,budget,atomic);}finally{novelV5ActiveBudget_=null;}
 }};
 return createV6Runtime(env).tick(cfg);
}

function novelV6RuntimeHealth(){
 const p=PropertiesService.getScriptProperties(),s=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId())return {status:"RUNTIME_CONFIG_REQUIRED",overall:"PARTIAL"};
 return {status:s?"HEALTH_OBSERVED":"HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:s,enabled:c.enabled===true,matchingTriggers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick").length,coverage:"REVIEWED_SCOPES_AND_USER_INVENTORY_ONLY"};
}

function novelV6RuntimeInstallSchedule(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true||c.enabled!==true||c.scheduleApproved!==true||![5,10,15,30].includes(c.intervalMinutes))throw Error("V6_SCHEDULE_EXPLICIT_APPROVAL_REQUIRED");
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
 f=fixture();f.env.run=()=>{f.now+=2000;return {status:"STEP_OK"}};ok("successful execution settles reserve conservatively",f.tick().chargedMs===10000);
 f=fixture();f.cfg.lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING"];f.cfg.catchUpLegacy=true;for(let i=0;i<7;i++)f.tick();ok("catch-up grants extra legacy slots without starving other lanes",f.ran.join(",")==="INVENTORY,LEGACY,LEGACY,LEGACY,DRIVE,MIRROR,GITHUB_READING");
 f=fixture();f.cfg.lanes=["LEGACY","DRIVE"];f.cfg.catchUpLegacy=true;f.env.run=k=>({status:k==="LEGACY"?"LEGACY_IMPORT_COMPLETE":"STEP_OK",progress:{next:10,total:10,imported:9,skipped:1}});f.tick();ok("completed import records progress and ordinary wheel resumes",f.s.lanes.LEGACY.progress.next===10&&f.tick().lane==="DRIVE");
 return out;
}

function novelV6RunLane_(cfg,lane,budget,atomic){
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),out=status=>({status,overall:"PARTIAL"});
 if(!cfg.bindings||!cfg.bindings.placement||!cfg.bindings.transfer)throw Error("V6_RUNTIME_BINDINGS");
 const b=cfg.bindings,writer=ScriptApp.getScriptId();
 if([b.placement,b.transfer].some(x=>x.writerId!==writer)||b.placement.rootId!==b.transfer.rootId||new Set([b.placement.journalFolderId,b.transfer.journalFolderId,b.transfer.folderId,b.placement.mirrorId,b.transfer.rootId]).size!==5)throw Error("V6_RUNTIME_BINDING_COLLISION");
 const pj=()=>buildV6PlacementJournal(NovelV5Store,novelV5PrivateIO_(b.placement.journalFolderId,writer),b.placement);
 if(lane==="INVENTORY"){
  const c=nsRuleInventoryConfig_(),config=c.cfg;
  if(config.rootId!==b.transfer.rootId||!same(config.v6TransferBinding,b.transfer)||!same(config.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_INVENTORY_BINDING");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  return NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,{tick:c.core.tick},nsRuleInventoryIO_(c),c.core.provider(api,config),Utilities.getUuid());
 }
 if(lane==="LEGACY"){const limit=cfg.legacyBatchSize===undefined?(cfg.catchUpLegacy===true?128:64):cfg.legacyBatchSize;if(!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_BATCH_CONFIG");const r=novelV6ImportLegacyBatch_(pj(),limit);return {...r,status:r.complete?"LEGACY_IMPORT_COMPLETE":"LEGACY_IMPORT_PROGRESS",progress:{next:r.next,total:r.total,imported:r.imported,skipped:r.skipped}};}
 // Job lists are fixed approved private control files, not public source grants.
 // Select by persisted cursor; don't advance it until a job is selected.
 let held=false;
 function controlLock(fn){return atomic(()=>{held=true;try{return fn()}finally{held=false;}});}
 const name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const selection=controlLock(()=>{
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000)throw Error("V6_RUNTIME_JOBS");
  const jobs=table.jobs.filter(j=>j&&j.lane===lane);
  if(jobs.some(j=>j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined))throw Error("V6_RUNTIME_RESERVED_JOB_FIELDS");
  let discovery=null;
  if(lane==="DRIVE"&&table.autoDrive!==undefined){
   const routes=novelV6ReadRouteTable_(()=>held,false).table,inv=nsRuleInventoryConfig_().cfg;
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement);
   discovery=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,table.autoDrive,v6RuntimeExcludedIds(b,inv,props));
   const explicit=new Set(jobs.map(j=>JSON.stringify([j.sourceId,j.representation])));
   jobs.push(...discovery.jobs.filter(j=>!explicit.has(JSON.stringify([j.sourceId,j.representation]))));
  }
  if(lane==="MIRROR"&&table.autoMirror!==undefined){
   const head=nsGh_("/git/ref/heads/main").object.sha,commit=nsGh_("/git/commits/"+head);
   if(commit.sha!==head||!/^[a-f0-9]{40}$/.test(commit.tree?.sha||""))throw Error("V6_AUTO_MIRROR_COMMIT");
   const tree=nsGh_("/git/trees/"+commit.tree.sha+"?recursive=1");
   if(tree.sha!==commit.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_AUTO_MIRROR_HEAD_CHANGED");
   const plan=v6AutomaticMirrorJobs(tree,table.autoMirror,b.git.maxBytes),explicit=new Set(jobs.map(j=>j.path));
   jobs.push(...plan.jobs.filter(j=>!explicit.has(j.path)));
   discovery={jobs:plan.jobs,reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.held},inventoryRevision:null};
  }
  const k="NOVEL_V6_RUNTIME_CURSOR_"+lane,old=JSON.parse(props.getProperty(k)||"null"),picked=v6RuntimeSelectJob(jobs,old,table.digest);
  if(!picked)return null;
  props.setProperty(k,JSON.stringify({digest:table.digest,lastKey:picked.lastKey}));
  return {job:picked.job,digest:table.digest,revision:table.revision,discovery:discovery?{candidates:jobs.length,reviews:discovery.reviews,inventoryRevision:discovery.inventoryRevision}:null};
 });
 if(!selection)return out("NO_REVIEWED_JOBS");
 const job=selection.job,token=()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN"),pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
 if(lane==="GITHUB_READING"&&cfg.publicWritesEnabled!==true)return out("PUBLIC_WRITES_DISABLED");
 if(lane==="GITHUB_READING")return pipe.githubReadingStep({githubReading:j=>novelV6GithubReadingFromGas_(b,pj(),budget,token,j)},job);
 const j=pj(),tj=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(b.transfer.journalFolderId,writer),b.transfer);
 let io,transferHeld=false;
 const transferJournal={...tj,lock:fn=>tj.lock(()=>{transferHeld=true;try{return fn();}finally{transferHeld=false;}})};
 function privateRead(sourceId,bind){
  // Called under transfer/placement writer lock. Require exact source opt-in,
  // and resolve destination from a separate sealed route table, never the job.
  const isHeld=()=>transferHeld||j.isHeld();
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
  if(job.privateApproved!==true)return out("PRIVATE_APPROVAL_REQUIRED");
  const m=io.meta(job.sourceId);if(!m||m.trashed!==false)return out("SOURCE_REVIEW_REQUIRED");
  const transferJob={sourceId:job.sourceId,sourceVersion:m.version,representation:job.representation,privateOnly:job.privateOnly===true};
  const env={privateIO:io,privateBinding:b.transfer};
  if(job.publicPlacementRequested===true&&cfg.publicWritesEnabled===true)env.placementIO=novelV6BuildGitPlacementIO_(b,j,io,budget,token);
  return {...pipe.driveStep(env,transferJob),discovery:selection.discovery};
 }
 if(lane==="MIRROR"){
  if(job.privateMirrorApproved!==true||!job.path||job.path.includes("/衍生閱讀/"))return out("MIRROR_APPROVAL_REQUIRED");
  const git=novelV6PinnedGitFromV3_(b.git.maxBytes,budget);
  const s=j.lock(()=>{
   const c=git.head(),e=git.locate(c,job.path);if(!e||e.bytes>b.git.maxBytes||job.autoMirrorPrefix!==undefined&&(e.blob!==job.autoMirrorBlob||e.bytes!==job.autoMirrorSize))return null;
   const bytes=nsGitBytes_(e.blob);if(bytes.length!==e.bytes||git.gitBlob(bytes)!==e.blob||git.head()!==c)return null;
   return {provider:"github",repository:"Secileya/Novel",branch:"main",commit:c,blob:e.blob,mode:e.mode,path:e.path,sha256:io.digestBytes(bytes),bytes:e.bytes,mime:job.mime};
  });
  if(!s)return out("MIRROR_SOURCE_REVIEW");
  const control={read:path=>{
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
   if(grant){const folder=mirrorIO.ensureOneFolder(s.path,grant,()=>git.currentGitBlob(s.path)===s.blob);return {...folder,overall:"PARTIAL",discovery:selection.discovery};}
  }
  return {...placed,discovery:selection.discovery};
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

function v6AutomaticDriveJobs(core,format,snapshot,routes,policy,excluded){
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
 const claims=buildV6ClaimIndex(core,format,ledger,routes,snapshot.binding,snapshot.artifactView);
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
 const key=j=>JSON.stringify(j.lane==="DRIVE"?[j.sourceId,j.representation]:[j.path||j.sourcePath]),byKey=new Map();
 for(const j of jobs){const k=key(j);if(byKey.has(k))throw Error("V6_RUNTIME_JOB_DUPLICATE");byKey.set(k,j);}
 const keys=[...byKey.keys()].sort();if(!keys.length)return null;
 const previous=old&&old.digest===digest&&typeof old.lastKey==="string"?old.lastKey:null;
 const k=keys.find(x=>previous===null||x>previous)||keys[0];
 return {job:byKey.get(k),lastKey:k};
}

function v6RuntimeExcludedIds(b,inv,props){
 const e=new Set([b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId]);
 for(const prop of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING"]){const v=JSON.parse(props.getProperty(prop)||"null");if(v)for(const k of [v.fileId,v.folderId,v.controlFolderId])if(k)e.add(k);}
 for(const v of [inv.v6NativeBinding,inv.v6NativeEvidenceBinding,inv.v6ReadingBinding])if(v)for(const k of [v.folderId,v.journalFolderId])if(k)e.add(k);
 return [...e];
}

function v6MirrorScopeJob(path,policy,maxBytes,entry){
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(s=>s&&s!=="."&&s!==".."&&!s.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(s))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 const mimes={txt:"text/plain",md:"text/markdown",markdown:"text/markdown",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",zip:"application/zip"};
 if(!Array.isArray(policy)||policy.length>1000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_AUTO_MIRROR_POLICY");
 const seen=new Set();
 for(const p of policy){
  if(!p||typeof p.prefix!=="string"||!safe(p.prefix+"/x.txt")||p.prefix.endsWith("/")||seen.has(p.prefix)||p.privateMirrorApproved!==true||typeof p.versionArchiveApproved!=="boolean"||!Array.isArray(p.extensions)||!p.extensions.length||new Set(p.extensions).size!==p.extensions.length||p.extensions.some(e=>!Object.prototype.hasOwnProperty.call(mimes,e)))throw Error("V6_AUTO_MIRROR_SCOPE");
  seen.add(p.prefix);
 }
 if(!safe(path)||!entry||entry.path!==path||entry.type!=="blob"||!["100644","100755"].includes(entry.mode)||!/^[a-f0-9]{40}$/.test(entry.sha||"")||!Number.isSafeInteger(entry.size)||entry.size<0||entry.size>maxBytes)return null;
 const ext=path.split(".").pop().toLowerCase(),matches=policy.filter(p=>path.startsWith(p.prefix+"/")&&p.extensions.includes(ext));
 if(matches.length!==1)return null;
 return {lane:"MIRROR",path,mime:mimes[ext],privateMirrorApproved:true,versionArchiveApproved:matches[0].versionArchiveApproved,autoMirrorPrefix:matches[0].prefix,autoMirrorBlob:entry.sha,autoMirrorSize:entry.size};
}

function v6AutomaticMirrorJobs(tree,policy,maxBytes){
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_AUTO_MIRROR_TREE_INCOMPLETE");
 const jobs=[],paths=new Set();let held=0;
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||paths.has(e.path))throw Error("V6_AUTO_MIRROR_TREE_ENTRY");
  paths.add(e.path);if(e.type==="tree")continue;
  if(!e.path.startsWith("小說/"))continue;
  const j=v6MirrorScopeJob(e.path,policy,maxBytes,e);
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
 const m=[{prefix:"小說/Test",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt","png"]}],blob=(path)=>({path,type:"blob",mode:"100644",sha:"a".repeat(40),size:3}),tree={truncated:false,tree:[blob("小說/Test/原稿.txt"),blob("小說/Test/圖.png"),blob("小說/Test/衍生閱讀/原稿.txt.md"),blob("小說/Test/99_歷史版本/舊.txt"),blob("小說/Test/secret.txt"),blob("小說/Other/原稿.txt")]};
 const mp=v6AutomaticMirrorJobs(tree,m,1024);
 ok("independent Git tree includes only approved ordinary source types",mp.jobs.length===2&&mp.held===4&&mp.jobs.find(x=>x.path.endsWith(".png")).mime==="image/png");
 ok("truncated tree never treated as complete",fail(()=>v6AutomaticMirrorJobs({...tree,truncated:true},m,1024)));
 ok("overlapping scope held",v6MirrorScopeJob("小說/Test/子/原稿.txt",[...m,{...m[0],prefix:"小說/Test/子"}],1024,blob("小說/Test/子/原稿.txt"))===null);
 ok("symlinks and oversized blobs held",v6MirrorScopeJob("小說/Test/原稿.txt",m,2,tree.tree[0])===null&&v6MirrorScopeJob("小說/Test/原稿.txt",m,1024,{...tree.tree[0],mode:"120000"})===null);
 return out;
}
