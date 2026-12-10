/* V6 legacy review: read-only candidate evidence. No adoption, repair, public
 * grant, move, deletion, creation or placement-journal mutation. */
function v6LegacyReviewPlan(plan,placementRows,approvedJobs){
 const safe=p=>typeof p==="string"&&p.startsWith("小說/")&&p.length<=1800&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:secret|credential|password|token|私密|密碼|金鑰|衍生閱讀|歷史版本|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(p);
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!blob(plan.head)||!Array.isArray(plan.rows)||plan.rows.length>200000||!placementRows||!Array.isArray(approvedJobs)||approvedJobs.length>100000)throw Error("V6_LEGACY_REVIEW_SCOPE");
 const jobs=new Map(),hints=new Map(),byId=new Map(),byPath=new Map(),git=new Map();
 const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
 for(const j of approvedJobs)if(j.kind==="MIRROR"){if(jobs.has(j.path))throw Error("V6_LEGACY_REVIEW_DUP_JOB");jobs.set(j.path,j);}
 for(const r of Object.values(placementRows))if(r.kind==="LEGACY_PATH_HINT"){
  if(r.authority!=="HISTORY_ONLY"||!blob(r.legacyCommit)||!blob(r.legacyBlob)||!id(r.objectId)||typeof r.path!=="string"||hints.has(r.path))throw Error("V6_LEGACY_REVIEW_HINT");
  hints.set(r.path,r);add(byId,r.objectId,r.path);
 }
 for(const r of plan.rows){
  if(r.kind==="GIT_PATH"){if(git.has(r.path))throw Error("V6_LEGACY_REVIEW_DUP_PATH");git.set(r.path,r);}
  if(["GIT_PATH","DRIVE_MIRROR"].includes(r.kind)&&typeof r.path==="string"&&Array.isArray(r.driveIds)){
   if(!Number.isSafeInteger(r.driveCount)||r.driveCount<r.driveIds.length||r.driveIds.some(x=>!id(x)))throw Error("V6_LEGACY_REVIEW_MIRROR");
   for(const oid of r.driveIds)add(byPath,oid,{path:r.path,count:r.driveCount});
  }
 }
 const out=[];
 for(const [path,hint] of hints){
  const job=jobs.get(path),g=git.get(path);if(!job||!safe(path)||!g||!job.gitEntry||job.gitEntry.sha!==g.blob||job.gitEntry.size!==g.bytes)continue;
  const observed=byPath.get(hint.objectId)||[],unique=observed.length===1&&observed[0].count===1&&safe(observed[0].path),other=unique?observed[0].path:null;
  const reason=byId.get(hint.objectId).length!==1?"LEGACY_ID_REUSED_REVIEW":hint.legacyBlob!==g.blob?"LEGACY_GIT_VERSION_CHANGED_REVIEW":observed.length&&!unique?"LEGACY_LOCATION_AMBIGUOUS_REVIEW":other===path?"LEGACY_EXPECTED_LOCATION_CANDIDATE":other?"LEGACY_OTHER_LOCATION_CANDIDATE":"LEGACY_ID_NOT_OBSERVED_REVIEW";
  out.push({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path,head:plan.head,hint,job,observedPath:other,reason});
 }
 return out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
function verifyV6LegacyReview(env,c,repairIntent=null){
 const same=(a,b)=>env.canonical(a)===env.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=b=>b&&Number.isSafeInteger(b.length)&&b.length>=0&&b.length<=env.maxBytes;
 const out=(status,extra={})=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path:c.path,observedPath:c.observedPath,gitCommit:c.head,legacyCommit:c.hint.legacyCommit,legacyBlob:c.hint.legacyBlob,objectId:c.hint.objectId,status,freshByteReadback:false,adoptionApproved:false,repairApproved:false,publicationAuthority:"NOT_ASSESSED",...extra});
 const guard=()=>env.authorized()===true&&env.head()===c.head;
 if(!guard())return out("LEGACY_INPUT_CHANGED");
 if(!["LEGACY_EXPECTED_LOCATION_CANDIDATE","LEGACY_OTHER_LOCATION_CANDIDATE","LEGACY_ID_NOT_OBSERVED_REVIEW"].includes(c.reason))return out(c.reason);
 const dest=env.locateMirror(c.path),reserved=repairIntent&&repairIntent.operation==="G2D_LEGACY_REPAIR"&&repairIntent.path===c.path&&repairIntent.originalId===c.hint.objectId&&repairIntent.originalPath===c.observedPath&&dest.status==="EXISTS"&&dest.meta.id===repairIntent.objectId&&dest.parentId===repairIntent.parentId&&dest.meta.appProperties?.novelV6Placement===repairIntent.key&&dest.meta.appProperties?.novelV6Writer===env.writerId;
 if(dest.status==="EXISTS"&&dest.meta.id!==c.hint.objectId&&!reserved)return out("LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 if(dest.status!=="EXISTS"&&dest.status!=="ABSENT")return out("LEGACY_DESTINATION_"+dest.status+"_REVIEW");
 const actualPath=c.observedPath||c.path,loc=actualPath===c.path?dest:env.locateMirror(actualPath);
 if(loc.status!=="EXISTS"||loc.meta.id!==c.hint.objectId)return out("LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 if(actualPath!==c.path&&dest.status!=="ABSENT"&&!reserved)return out("LEGACY_DESTINATION_OCCUPIED_REVIEW");
 const m=loc.meta,owner=m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 const native=m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(c.job.mime)&&typeof env.readNativeMirror==="function"&&!repairIntent;
 if(!owner||!env.ownerOnly(m.id)||!native&&(m.mime!==c.job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes))return out("LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 const e=c.job.gitEntry,p=env.locateGit(c.head,c.path);
 if(!p||p.commit!==c.head||p.path!==c.path||p.blob!==c.hint.legacyBlob||p.blob!==e.sha||p.bytes!==e.size||p.mode!==e.mode||!["100644","100755"].includes(p.mode)||p.bytes>env.maxBytes)return out("LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 const g=env.readGit(p);
 if(native){
  const bytes=env.readNativeMirror(m);
  if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!valid(bytes))return out("LEGACY_NATIVE_EXPORT_READBACK_REVIEW");
  if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
  const formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path:c.path,blob:p.blob,git:g,other:bytes});
  return out("LEGACY_NATIVE_REPRESENTATION_REVIEW",{formatEvidence,nativeExport:{objectId:m.id,version:m.version,parentId:loc.parentId,mime:m.mime,exportMime:"text/plain",...formatEvidence.other},nativeBundleComplete:false});
 }
 const r=env.readMirror(m.id);
 if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!r||!same(r.meta,m)||!valid(r.bytes)||r.bytes.length!==Number(m.size))return out("LEGACY_READBACK_REVIEW");
 const gs=env.digestBytes(g),ds=env.digestBytes(r.bytes);
 if(!hex(gs)||!hex(ds))throw Error("V6_LEGACY_REVIEW_HASH");
 const equal=g.length===r.bytes.length&&g.every((v,i)=>(v&255)===(r.bytes[i]&255))&&gs===ds;
 if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
 const status=!equal?"LEGACY_RAW_BYTES_DIFFER_REVIEW":actualPath===c.path?"LEGACY_EXACT_ADOPTION_CANDIDATE":"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE";
 return out(status,{freshByteReadback:true,comparison:equal?"EXACT_RAW_BYTES":"RAW_BYTES_DIFFER",git:{blob:p.blob,sha256:gs,bytes:g.length},drive:{id:m.id,version:m.version,parentId:loc.parentId,sha256:ds,bytes:r.bytes.length},expectedParentId:dest.parentId,...(!equal&&["text/plain","text/markdown"].includes(c.job.mime)?{formatEvidence:v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path:c.path,blob:p.blob,git:g,other:r.bytes})}:{})});
}
function testV6LegacyReview(){
 const H="a".repeat(40),G="b".repeat(40),P="小說/作品/章.txt",Q="小說/錯位/章.txt",id="legacy",job={kind:"MIRROR",path:P,mime:"text/plain",gitEntry:{sha:G,size:2,mode:"100644",type:"blob"}},hint={kind:"LEGACY_PATH_HINT",authority:"HISTORY_ONLY",path:P,legacyCommit:H,legacyBlob:G,objectId:id};
 const meta={id,version:"1",mime:"text/plain",size:"2",ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:["parent"]},loc={status:"EXISTS",meta,parentId:"parent"},absent={status:"ABSENT",parentId:"expected"},make=(p=P,h=hint,rows=null)=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:rows||[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:p===P?1:0,driveIds:p===P?[id]:[]},...(p===Q?[{kind:"DRIVE_MIRROR",path:Q,driveCount:1,driveIds:[id]}]:[])]},{h},[job])[0];
 const env=(p=P)=>({canonical:JSON.stringify,maxBytes:100,authorized:()=>true,head:()=>H,locateMirror:x=>x===p?loc:absent,ownerOnly:()=>true,locateGit:()=>({commit:H,path:P,blob:G,mode:"100644",bytes:2}),readGit:()=>[1,255],gitBlob:()=>G,readMirror:()=>({meta,bytes:[1,-1]}),digestBytes:x=>(x[1]&255)===255?"c".repeat(64):"d".repeat(64)});
 const tests=[],test=(name,f)=>{let pass=false;try{pass=f()===true;}catch(e){}tests.push({name,pass});};
 test("exact identity and signed byte equality",()=>verifyV6LegacyReview(env(),make()).status==="LEGACY_EXACT_ADOPTION_CANDIDATE");
 test("wrong location remains review candidate",()=>{const x=verifyV6LegacyReview(env(Q),make(Q));return x.status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&x.adoptionApproved===false&&x.repairApproved===false&&x.expectedParentId==="expected";});
 test("raw differences are not normalized",()=>verifyV6LegacyReview({...env(),readMirror:()=>({meta,bytes:[1,2]})},make()).status==="LEGACY_RAW_BYTES_DIFFER_REVIEW");
 test("same name different ID is not adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,id:"other"}})},make()).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 test("legacy blob changed",()=>verifyV6LegacyReview(env(),make(P,{...hint,legacyBlob:H})).status==="LEGACY_GIT_VERSION_CHANGED_REVIEW");
 test("missing legacy ID is not recreation",()=>verifyV6LegacyReview({...env(),locateMirror:()=>absent},make()).status==="LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 test("missing parent blocks repair",()=>verifyV6LegacyReview({...env(Q),locateMirror:p=>p===P?{status:"PARENT_MISSING"}:loc},make(Q)).status==="LEGACY_DESTINATION_PARENT_MISSING_REVIEW");
 test("permission revoked",()=>verifyV6LegacyReview({...env(),ownerOnly:()=>false},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("native conversion not raw adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,mime:"application/vnd.google-apps.document"}})},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("size limited",()=>verifyV6LegacyReview({...env(),maxBytes:1},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("head changed",()=>verifyV6LegacyReview({...env(),head:()=>G},make()).status==="LEGACY_INPUT_CHANGED");
 test("late authority revoked",()=>{let n=0;return verifyV6LegacyReview({...env(),authorized:()=>++n===1},make()).status==="LEGACY_INPUT_CHANGED";});
 test("late location changed",()=>{let n=0;return verifyV6LegacyReview({...env(),locateMirror:()=>++n===1?loc:absent},make()).status==="LEGACY_INPUT_CHANGED";});
 test("duplicate location is held",()=>make(P,hint,[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:2,driveIds:[id,"other"]}]).reason==="LEGACY_LOCATION_AMBIGUOUS_REVIEW");
 test("wrong Git pin held",()=>verifyV6LegacyReview({...env(),locateGit:()=>({commit:H,path:Q,blob:G,mode:"100644",bytes:2})},make()).status==="LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 test("only reserved tagged repair copy allows reverify original",()=>{const j={operation:"G2D_LEGACY_REPAIR",path:P,originalPath:Q,originalId:id,objectId:"new",parentId:"expected",key:"e".repeat(64)},dst={status:"EXISTS",parentId:"expected",meta:{id:"new",appProperties:{novelV6Placement:j.key,novelV6Writer:"writer"}}},io={...env(Q),writerId:"writer",locateMirror:p=>p===P?dst:loc};return verifyV6LegacyReview(io,make(Q),j).status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&verifyV6LegacyReview(io,make(Q)).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW";});
 test("wrapped evidence cannot become legacy raw repair candidate",()=>{const x=verifyV6LegacyReview({...env(Q),readMirror:()=>({meta,bytes:[1,2]})},make(Q));return x.status==="LEGACY_RAW_BYTES_DIFFER_REVIEW"&&x.formatEvidence.kind==="WRAPPED_RAW"&&x.repairApproved===false;});
 test("native legacy preview explicit export not raw adoption",()=>{const m={...meta,mime:"application/vnd.google-apps.document"},io={...env(),locateMirror:()=>({...loc,meta:m}),readNativeMirror:()=>[65,66],readGit:()=>[65,66]},x=verifyV6LegacyReview(io,make());return x.status==="LEGACY_NATIVE_REPRESENTATION_REVIEW"&&x.formatEvidence.status==="NATIVE_TEXT_EXACT"&&x.nativeExport.objectId===id&&!x.freshByteReadback&&!x.repairApproved&&x.drive===undefined;});
 test("native export permission denied before read",()=>{let n=0;const m={...meta,mime:"application/vnd.google-apps.document"},x=verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:m}),ownerOnly:()=>false,readNativeMirror:()=>{n++;return [65,66];}},make());return n===0&&x.status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW";});
 test("no authorization from hints alone",()=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:[]},{h:hint},[]).length===0);
 return {passed:tests.filter(t=>t.pass).length,total:tests.length,tests};
}

/* Explicit private owner entry; no trigger, no journal mutation.
 * legacyReviewApproved extends read scope only to the exact imported legacy
 * ID at its independently observed private mirror path, never ordinary sources. */
function novelV6LegacyReviewPreview(path){return novelV6LegacyReviewRun_(path,"PREVIEW",null);}
function novelV6LegacyRepairCandidate(path){return novelV6LegacyReviewRun_(path,"CANDIDATE",null);}
function novelV6LegacyRepairStep(path,candidateKey){return novelV6LegacyReviewRun_(path,"REPAIR",candidateKey);}
function novelV6LegacyReviewRun_(path,mode,candidateKey){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),b=cfg?.bindings;
 if(typeof path!=="string"||path.length>1800||!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.auditApproved!==true||cfg.byteAuditApproved!==true||cfg.legacyReviewApproved!==true||novelV5ActiveBudget_||!b?.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_LEGACY_REVIEW_AUTHORITY");
 if(!["PREVIEW","CANDIDATE","REPAIR"].includes(mode)||mode!=="PREVIEW"&&cfg.legacyRepairApproved!==true||mode==="REPAIR"&&!/^[a-f0-9]{64}$/.test(candidateKey||""))throw Error("V6_LEGACY_REPAIR_AUTHORITY");
 const limit=Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_LEGACY_REVIEW_LIMIT");
 const retry="NOVEL_V6_LEGACY_REVIEW_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 const out=status=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",status,freshByteReadback:false,adoptionApproved:false,repairApproved:false});
 novelV5ActiveBudget_=budget;
 try{
  const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=mode==="PREVIEW"?null:buildV6PlacementJournal(S,store,{...b.placement,allowInitialize:false}),lock=journal||store;let held=false;
  return lock.lock(()=>{held=true;try{
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",current=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
   if(!current())return out("LEGACY_INPUT_CHANGED");
   const table=novelV6FixedControl_(name,budget,()=>held);
   let saved=null;
   if(mode!=="PREVIEW"&&!journal.legacyImportComplete(read("NOVEL_V6_LEGACY_INDEX_BINDING")))return out("LEGACY_IMPORT_INCOMPLETE");
   if(mode==="REPAIR"){
    if(!v6LegacyRepairApproval(table,path,candidateKey))return out("LEGACY_REPAIR_APPROVAL_REQUIRED");
    saved=journal.get(candidateKey);
    if(!saved||saved.kind!=="LEGACY_REPAIR_CANDIDATE"||saved.key!==candidateKey||saved.evidence?.path!==path||store.digest(S.canonical(["V6_LEGACY_REPAIR_CANDIDATE",saved.evidence]))!==candidateKey)return out("LEGACY_REPAIR_CANDIDATE_REQUIRED");
    const prior=journal.getLegacyRepairReceipt(path);
    if(prior)return out(prior.candidateKey===candidateKey?"LEGACY_REPAIR_HISTORICAL_RECEIPT_EXISTS":"LEGACY_REPAIR_OTHER_RECEIPT_REVIEW");
   }
   const route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),tree=novelV6ReadingTreeAt_(head),excluded=v6RuntimeExcludedIds(b,inv,props);
   const core=createRuleCore(),format=createV6FormatPolicy(),plan=createV6LibraryAudit(core,format).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded}),jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded),candidate=v6LegacyReviewPlan(plan,snap.placementRows,jobs).find(c=>c.path===path);
   if(!candidate)return out("NO_APPROVED_LEGACY_REVIEW_CANDIDATE");
   const denied=new Set(excluded),r=snap.ledger.rows[candidate.hint.objectId];
   // Independently reject control/managed objects, not merely sensitive names.
   if(!r||denied.has(r.id)||core.managedArtifact(r,snap.artifactView))return out("LEGACY_OBJECT_SCOPE_REVIEW");
   const seen=new Set([r.id]);let q=r;
   while(q.id!==b.placement.mirrorId){
    if(seen.size>32||!Array.isArray(q.parents)||q.parents.length!==1||q.originMeta?.ownedByMe!==true||q.originMeta?.shared!==false||q.originMeta?.trashed!==false||q.driveId)return out("LEGACY_OBJECT_SCOPE_REVIEW");
    const parent=q.parents[0];if(seen.has(parent)||denied.has(parent)&&parent!==b.placement.mirrorId)return out("LEGACY_OBJECT_SCOPE_REVIEW");seen.add(parent);q=snap.ledger.rows[parent];if(!q)return out("LEGACY_OBJECT_SCOPE_REVIEW");
   }
   const guard=()=>{budget.check();if(!current())return false;const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;snap.recheck();return git.head()===head;};
   const ro={lock:()=>{throw Error("V6_LEGACY_REVIEW_NESTED_LOCK");},get:()=>{throw Error("V6_LEGACY_REVIEW_NO_JOURNAL");},put:()=>{throw Error("V6_LEGACY_REVIEW_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},ro,budget),approved=(p,k)=>p===path&&k===candidateKey&&current()&&v6LegacyRepairApproval(table,p,k),control={read:p=>mode==="REPAIR"&&approved(p,candidateKey)&&git.head()===head&&saved.evidence.gitCommit===head?{privateMirrorApproved:true,path:p,blob:saved.evidence.blob,sha256:saved.evidence.sha256,bytes:saved.evidence.bytes,mime:saved.evidence.mime,commit:head}:null},mirrorIO=novelV6DrivePlacementIO_(b.placement,control,journal||ro,budget,git);
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
   const locateMirror=p=>{for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};return createV6Placement().locate({rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{const q=mirrorIO.children(parent,name);return q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id))?{complete:false,items:[]}:q;}},b.placement,p);};
   const env={canonical:S.canonical,maxBytes,writerId:cfg.writerId,authorized:guard,head:git.head,locateMirror,ownerOnly,locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,readMirror:mirrorIO.readDestination,digestBytes:privateIO.digestBytes,...(mode==="PREVIEW"&&cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
   budget.reserve({fetch:30,drive:30,blob:9},12000);
   if(mode==="PREVIEW")return verifyV6LegacyReview(env,candidate);
   if(mode==="CANDIDATE"){
    const report=verifyV6LegacyReview(env,candidate);
    if(report.status!=="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"||!guard())return report;
    const persisted=journal.saveLegacyCandidate(report,candidate.job.mime);
    return {...report,candidateKey:persisted.key,candidatePersisted:true};
   }
   const io={canonical:S.canonical,digest:store.digest,digestBytes:privateIO.digestBytes,gitBlob:git.gitBlob,writerId:cfg.writerId,approved,guard,get:journal.get,put:journal.put,putDispatch:journal.putLegacyDispatch,record:journal.recordLegacyRepair,fresh:j=>verifyV6LegacyReview(env,candidate,j),locate:locateMirror,meta:mirrorIO.meta,ownerOnly,allocate:mirrorIO.allocateId,gitBytes:e=>nsGitBytes_(e.blob),read:mirrorIO.readDestination,create:mirrorIO.createOnly};
   return runV6LegacyRepair(io,saved);
  }finally{held=false;}});
 }finally{novelV5ActiveBudget_=null;}
}
