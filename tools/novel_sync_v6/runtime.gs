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
   let lane=null;
   for(let n=0;n<cfg.lanes.length;n++){
    const i=(s.next+n)%cfg.lanes.length,k=cfg.lanes[i],x=s.lanes[k]||{};
    if((x.retryAt||0)<=now){lane=k;s.next=(i+1)%cfg.lanes.length;break;}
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
   s.lanes[lane]={...x,lastEnd:ended,lastStatus:status,lastDurationMs:Math.max(0,ended-now),failures:count,retryAt:Math.max(retryAt,review?ended+Math.min(3600000,60000*2**Math.min(count,5)):0),lastNonReview:review?x.lastNonReview||null:ended};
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
 return {status:s?"HEALTH_OBSERVED":"HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:s,enabled:c.enabled===true,matchingTriggers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick").length,coverage:"EXPLICIT_JOBS_AND_USER_INVENTORY_ONLY"};
}

function novelV6RuntimeInstallSchedule(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true||c.enabled!==true||c.scheduleApproved!==true||c.intervalMinutes!==30)throw Error("V6_SCHEDULE_EXPLICIT_APPROVAL_REQUIRED");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");
 try{
  const matches=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick");
  if(matches.length>1)throw Error("V6_DUPLICATE_TRIGGER_REVIEW");
  if(matches.length===1)return {status:"SCHEDULE_ALREADY_PRESENT",overall:"PARTIAL"};
  ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(30).create();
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
 if(lane==="LEGACY"){const r=novelV6ImportLegacyBatch_(pj(),16);return {...r,status:r.complete?"LEGACY_IMPORT_COMPLETE":"LEGACY_IMPORT_PROGRESS"};}
 // Job lists are fixed approved private control files, not public source grants.
 // Select by persisted cursor; don't advance it until a job is selected.
 let held=false;
 function controlLock(fn){return atomic(()=>{held=true;try{return fn()}finally{held=false;}});}
 const name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const selection=controlLock(()=>{
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000)throw Error("V6_RUNTIME_JOBS");
  const jobs=table.jobs.filter(j=>j&&j.lane===lane);
  if(!jobs.length)return null;
  const k="NOVEL_V6_RUNTIME_CURSOR_"+lane,old=JSON.parse(props.getProperty(k)||"null"),i=old&&old.digest===table.digest&&Number.isSafeInteger(old.next)&&old.next>=0?old.next%jobs.length:0;
  props.setProperty(k,JSON.stringify({digest:table.digest,next:(i+1)%jobs.length}));
  return {job:jobs[i],digest:table.digest,revision:table.revision};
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
  if(!list.length)return null;
  const g=list[0];if(list.some(x=>x.sourceParentId!==g.sourceParentId||x.sourceName!==g.sourceName||x.privateOnly!==g.privateOnly))return null;
  const m=io.meta(sourceId);if(!m||m.name!==g.sourceName||!same(m.parents,[g.sourceParentId])||m.trashed!==false)return null;
  const tags=m.appProperties||{},meta={...m,originMeta:{tags}};
  const inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
  if(!inv||inv.writerId!==writer||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_ARTIFACT_BINDING");
  const av=nsV6InventoryArtifactView_(inv,true).artifactView;
  if(createRuleCore().managedArtifact(meta,av)||[b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId].includes(g.sourceParentId))return null;
  const exclusions=new Set([b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId]);
  for(const prop of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING"]){const v=JSON.parse(props.getProperty(prop)||"null");if(v)for(const k of [v.fileId,v.folderId,v.controlFolderId])if(k)exclusions.add(k);}
  for(const v of [inv.v6NativeBinding,inv.v6NativeEvidenceBinding,inv.v6ReadingBinding])if(v)for(const k of [v.folderId,v.journalFolderId])if(k)exclusions.add(k);
  if(exclusions.has(sourceId))return null;
  const folders=Object.create(null),seen=new Set([sourceId]);let k=g.sourceParentId;
  for(let i=0;k!==bind.rootId;i++){
   if(i>=32||seen.has(k)||exclusions.has(k))return null;seen.add(k);const f=io.meta(k);if(!f||f.trashed!==false||!Array.isArray(f.parents)||f.parents.length!==1||f.mime!=="application/vnd.google-apps.folder")return null;folders[k]=f;k=f.parents[0];
  }
  if(g.privateOnly===true)return {privateApproved:true,unclassifiedPrivateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId};
  const table=novelV6ReadRouteTable_(isHeld,false).table,route=createRuleCore().resolve(table,meta,folders);
  if(route.status!=="ROUTED")return null;
  return {privateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId,route};
 }
 io=novelV6GasPrivateIO_({read:privateRead},transferJournal,budget);
 if(lane==="DRIVE"){
  if(job.privateApproved!==true)return out("PRIVATE_APPROVAL_REQUIRED");
  const m=io.meta(job.sourceId);if(!m||m.trashed!==false)return out("SOURCE_REVIEW_REQUIRED");
  const transferJob={sourceId:job.sourceId,sourceVersion:m.version,representation:job.representation,privateOnly:job.privateOnly===true};
  const env={privateIO:io,privateBinding:b.transfer};
  if(job.publicPlacementRequested===true&&cfg.publicWritesEnabled===true)env.placementIO=novelV6BuildGitPlacementIO_(b,j,io,budget,token);
  return pipe.driveStep(env,transferJob);
 }
 if(lane==="MIRROR"){
  if(job.privateMirrorApproved!==true||!job.path||job.path.includes("/衍生閱讀/"))return out("MIRROR_APPROVAL_REQUIRED");
  const git=novelV6PinnedGitFromV3_(b.git.maxBytes,budget);
  const s=j.lock(()=>{
   const c=git.head(),e=git.locate(c,job.path);if(!e||e.bytes>b.git.maxBytes)return null;
   const bytes=nsGitBytes_(e.blob);if(bytes.length!==e.bytes||git.gitBlob(bytes)!==e.blob||git.head()!==c)return null;
   return {provider:"github",repository:"Secileya/Novel",branch:"main",commit:c,blob:e.blob,mode:e.mode,path:e.path,sha256:io.digestBytes(bytes),bytes:e.bytes,mime:job.mime};
  });
  if(!s)return out("MIRROR_SOURCE_REVIEW");
  const control={read:path=>{
   const t=novelV6FixedControl_(name,budget,j.isHeld);
   if(!t||t.digest!==selection.digest||git.currentGitBlob(s.path)!==s.blob||!t.jobs.some(x=>same(x,job)))return null;
   return path===s.path?{privateMirrorApproved:true,path,commit:s.commit,blob:s.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes}:null;
  }};
  const mirrorIO=novelV6DrivePlacementIO_(b.placement,control,j,budget,git);
  return pipe.githubStep({placementIO:mirrorIO,mirrorBinding:b.placement},s);
 }
 throw Error("V6_RUNTIME_LANE");
}
var NS={repo:"Secileya/Novel"};
function nsGh_(path){
 if(typeof path!=="string"||!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}|blobs\/[a-f0-9]{40})$/.test(path))throw Error("V6_GIT_READ_PATH");
 const token=PropertiesService.getScriptProperties().getProperty("NOVEL_V6_GITHUB_TOKEN");
 if(!token||!novelV5ActiveBudget_)throw Error("V6_GIT_READ_AUTH");
 const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));
 novelV5ActiveBudget_.http(r.getResponseCode(),r.getAllHeaders());
 if(r.getResponseCode()!==200)throw Error("V6_GIT_READ_HTTP_"+r.getResponseCode());
 return JSON.parse(r.getContentText());
}

function nsSha_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes))).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");}

function nsGitBytes_(sha){const r=nsGh_("/git/blobs/"+sha);if(!r||r.sha!==sha||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(bytes.length!==r.size||nsSha_(bytes)!==sha)throw Error("V6_GIT_BLOB_READBACK");return bytes;}
