/* General folder writer provider acceptance. Separate from the original
 * synthetic DAG and the author queue. Only fixed synthetic folder paths,
 * no source bytes, no Git ref, no file create or production authority.
 */
function v6WorkspaceGeneralFolderContract(S,io,bootstrap,root,writer,run){
 const c=v6WorkspaceSyntheticFolderContract(S,io,bootstrap,root,writer,run),rootName="V6_WORKSPACE_GENERAL_FOLDER_"+run;
 return {...c,rootName,pin:io.digest(S.canonical(["GENERAL_FOLDER_PROVIDER_V1",c.pin,rootName]))};
}
function runV6WorkspaceGeneralFolderFixture(S,io,c,reviewOnly=false){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),hash=x=>io.digest(C(x)),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),norm=x=>x.normalize("NFC").toLowerCase(),F="application/vnd.google-apps.folder",Q="v6_workspace_general_folder_fixture_queue",W="v6_workspace_general_folder_fixture_writer",out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,sourceWrites:0,...extra});
 const paths=["小說/Alpha","小說/Alpha/正文","小說/Alpha/正文/卷一","小說/Alpha/設定","小說/Beta","小說/Beta/正文"],files=["小說/Alpha/正文/卷一/chapter.md","小說/Alpha/設定/info.md","小說/Beta/正文/chapter.md"];
 if(c?.mode!=="ISOLATED_VALIDATION_ONLY"||c.productionTarget!==false||!id(c.root)||!id(c.writerId)||!/^V6_WORKSPACE_GENERAL_FOLDER_[a-z0-9-]+$/.test(c.rootName)||!eq(c.paths,paths)||!eq(c.files,files)||!/^[a-f0-9]{64}$/.test(c.pin||""))throw Error("WORKSPACE_GENERAL_FOLDER_CONTRACT");
 let s=io.readState();const guard=()=>{if(!io.current()||!eq(io.readState(),s))throw Error("WORKSPACE_GENERAL_FOLDER_SCOPE");},save=n=>{guard();io.writeState(n);if(!eq(io.readState(),n))throw Error("WORKSPACE_GENERAL_FOLDER_STATE_READBACK");s=n;},owner=m=>m?.mime===F&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 function list(p){guard();const r=io.children(p);if(r?.complete!==true||!Array.isArray(r.items)||r.items.some(m=>!id(m.id)||typeof m.name!=="string")||new Set(r.items.map(m=>m.id)).size!==r.items.length)throw Error("WORKSPACE_GENERAL_FOLDER_LIST");return r.items;}
 function unique(parent,name,k){const rows=list(parent).filter(m=>norm(m.name)===norm(name));return rows.length===1&&rows[0].id===k&&rows[0].name===name;}
 function rootIntent(i,k){const parentId=i===0?c.root:s.roots[0]?.intent.objectId,name=i===0?c.rootName:"小說";return {objectId:k,parentId,name,writerId:c.writerId,tag:"novelV6WorkspaceNewProject",key:hash(["GENERAL_FOLDER_ROOT",c.pin,i,k,parentId])};}
 function exact(i,tag="novelV6WorkspaceNewProject"){const m=io.findId(i.objectId),writerTag=tag==="workspaceV6FolderIntent"?"workspaceV6Writer":"novelV6Writer";return owner(m)&&m.id===i.objectId&&m.name===i.name&&eq(m.parents,[i.parentId])&&m.appProperties?.[writerTag]===i.writerId&&m.appProperties?.[tag]===i.key&&io.ownerOnly(m.id)===true;}
 guard();const my=io.meta("root");if(!owner(my)||my.id!==c.root)throw Error("WORKSPACE_GENERAL_FOLDER_MYDRIVE");
 if(!s){if(list(c.root).some(m=>norm(m.name)===norm(c.rootName)))throw Error("WORKSPACE_GENERAL_FOLDER_PREEXISTING");save({schema:1,pin:c.pin,roots:[]});return out("WORKSPACE_GENERAL_FOLDER_PINNED");}
 if(s.schema!==1||s.pin!==c.pin||!Array.isArray(s.roots)||s.roots.length>2||s.roots.some((r,i)=>!id(r.intent?.objectId)||io.protectedId(r.intent.objectId)||!eq(r.intent,rootIntent(i,r.intent.objectId))||!["RESERVED","VERIFIED"].includes(r.status)||i===1&&s.roots[0].status!=="VERIFIED"))throw Error("WORKSPACE_GENERAL_FOLDER_ROOT_STATE");
 for(const r of s.roots)if(r.status==="VERIFIED"&&(!exact(r.intent)||!unique(r.intent.parentId,r.intent.name,r.intent.objectId)))throw Error("WORKSPACE_GENERAL_FOLDER_ROOT_CHANGED");
 if(s.roots.length<2||s.roots.some(r=>r.status!=="VERIFIED")){
  const pending=s.roots.findIndex(r=>r.status==="RESERVED");
  if(pending<0){const index=s.roots.length,objectId=io.allocateId(),i=rootIntent(index,objectId);if(!id(objectId)||io.protectedId(objectId)||io.findId(objectId)!==null||list(i.parentId).some(m=>norm(m.name)===norm(i.name)))throw Error("WORKSPACE_GENERAL_FOLDER_ROOT_RESERVE");save({...s,roots:[...s.roots,{status:"RESERVED",intent:i}]});return out("WORKSPACE_GENERAL_FOLDER_ROOT_RESERVED");}
  const i=s.roots[pending].intent,rootCurrent=()=>{guard();return pending===0?io.meta("root").id===c.root:exact(s.roots[0].intent)&&unique(c.root,c.rootName,s.roots[0].intent.objectId);};
  v6WorkspaceEnsureFolder({...io,current:rootCurrent,parentCurrent:p=>p===i.parentId&&rootCurrent(),create:m=>{guard();if(!eq(m,{id:i.objectId,name:i.name,mimeType:F,parents:[i.parentId],appProperties:{novelV6Writer:i.writerId,novelV6WorkspaceNewProject:i.key}}))throw Error("WORKSPACE_GENERAL_FOLDER_ROOT_CREATE");return io.create(m);}},i);
  const roots=s.roots.slice();roots[pending]={...roots[pending],status:"VERIFIED"};save({...s,roots});return out("WORKSPACE_GENERAL_FOLDER_ROOT_VERIFIED");
 }
 const workspaceId=s.roots[0].intent.objectId,writeRootId=s.roots[1].intent.objectId,workspaceRoot={myDriveId:c.root,workspaceId,writeRootId},binding=hash(["GENERAL_FOLDER_FIXTURE",c.pin,workspaceRoot]),policyPin=hash([binding,"CREATE_FIXED_SYNTHETIC_FOLDERS_ONLY"]),body={schema:1,mode:"WORKSPACE_FOLDER_CREATE_ONLY",ownerApproved:true,publicationAuthorized:false,binding,policyPin,workspaceRoot,writerId:c.writerId},grant={...body,seal:hash(body)},parent=p=>p.slice(0,p.lastIndexOf("/")),key=p=>hash(["PATH",p,null,null]);
 const store=S.build(io,W),loaded=store.load(),old=loaded?.state;
 if(old&&(old.binding!==binding||old.policyPin!==policyPin))throw Error("WORKSPACE_GENERAL_FOLDER_PRIOR_SCOPE");
 // A completed tree must be read back from the provider every invocation.
 // Unknown children, reused IDs, nonfolder content, tag/ACL drift all hold.
 if(list(workspaceId).length!==1||!unique(workspaceId,"小說",writeRootId))throw Error("WORKSPACE_GENERAL_FOLDER_FOREIGN_ROOT_CHILD");
 const seen=new Map([["小說",writeRootId]]),seenIds=new Set([workspaceId,writeRootId,c.root]),known=new Map();
 for(const [k,r] of Object.entries(old?.rows||{}))if(r.status==="VERIFIED"){
  const i=r.intent;if(!paths.includes(r.path)||k!==key(r.path)||!i||!eq(i,r.receipt?.intent))throw Error("WORKSPACE_GENERAL_FOLDER_RECEIPT");known.set(r.path,i);
 }
 if(old?.pending){const p=old.pending;if(!paths.includes(p.path)||p.key!==key(p.path)||known.has(p.path)||p.grantSeal!==grant.seal)throw Error("WORKSPACE_GENERAL_FOLDER_PENDING");known.set(p.path,p.intent);}
 for(const p of ["小說",...paths]){
  if(!seen.has(p))continue;
  for(const m of list(seen.get(p))){
   const path=p+"/"+m.name,i=known.get(path);
   if(!paths.includes(path)||seen.has(path)||seenIds.has(m.id)||!i||i.parentId!==seen.get(p)||i.objectId!==m.id||i.name!==m.name||!exact(i,"workspaceV6FolderIntent"))throw Error("WORKSPACE_GENERAL_FOLDER_FOREIGN_CHILD");
   seen.set(path,m.id);seenIds.add(m.id);
  }
 }
 for(const [p,r] of Object.entries(old?.rows||{}))if(r.status==="VERIFIED"&&seen.get(r.path)!==r.intent.objectId)throw Error("WORKSPACE_GENERAL_FOLDER_VERIFIED_MISSING");
 const rows={};
 for(const p of paths)if(!seen.has(p))rows[key(p)]={kind:"FOLDER_CREATE_CANDIDATE",path:p,parentPath:parent(p),existingParentId:seen.get(parent(p))||null};
 for(const p of files)rows[key(p)]={kind:"GIT_NEW_CANDIDATE",path:p,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive:null,git:{blob:"c".repeat(40),mode:"100644",bytes:1},parentPath:parent(p),existingParentId:seen.get(parent(p))||null,missingFolders:paths.filter(x=>!seen.has(x)&&p.startsWith(x+"/"))};
 const q=S.build(io,Q).load(),prior=q?.state;
 if(prior&&(prior.binding!==binding||prior.policyPin!==policyPin))throw Error("WORKSPACE_GENERAL_FOLDER_QUEUE_SCOPE");
 const changed=!prior||!eq(Object.fromEntries(Object.entries(prior.rows).filter(([,r])=>r.status!=="WITHDRAWN_KEEP_HISTORY").map(([k,r])=>[k,r.candidate])),rows),refresh=!!prior&&Object.values(old?.rows||{}).some(r=>r.status==="VERIFIED"&&r.receipt.inventoryRevision===prior.catalogRevision),revision=prior?prior.catalogRevision+(changed||refresh?1:0):1;
 const cat={binding,policyPin,revision,inventoryRevision:revision,gitCommit:"a".repeat(40),gitRoot:"b".repeat(40),workspaceRoot,rows};
 if(reviewOnly){
  const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
  // Full provider tree above; now independently verify exact durable
  // queue/receipt lineage instead of invoking reconciliation or writer.
  if(!old||old.pending!==null||!prior||changed||refresh||seen.size!==paths.length+1||Object.keys(old.rows).length!==paths.length||Object.keys(old.receipts||{}).length!==paths.length||prior.catalogRevision!==revision||prior.catalogCommit!==cat.gitCommit||prior.catalogRoot!==cat.gitRoot)return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
  for(const p of paths){
   const k=key(p),r=old.rows[k],i=r?.intent,z=r?.receipt;
   if(r?.status!=="VERIFIED"||r.path!==p||r.key!==k||!i||!H(r.candidateSeal)||r.grantSeal!==grant.seal||i.tag!=="workspaceV6FolderIntent"||i.writerId!==c.writerId||i.key!==hash(["WORKSPACE_FOLDER_CREATE",binding,policyPin,k,r.candidateSeal,i.objectId,i.parentId,c.writerId])||seen.get(p)!==i.objectId||z?.kind!=="FOLDER_IDENTITY_READBACK"||z.path!==p||!eq(z.intent,i)||z.publicationAuthorized!==false||z.requiresFreshInventory!==true||!Number.isSafeInteger(z.inventoryRevision)||z.inventoryRevision>=prior.catalogRevision||!eq(old.receipts[i.key],z))return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  }
  if(!eq(io.head(W),loaded.ptr)||!eq(io.head(Q),q.ptr)||!io.current())return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
  return out("WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",{folders:paths.length+2,projectFolders:paths.length,fileCandidates:files.length,syntheticOnly:true,providerTreeSha256:hash([...seen]),receiptEvidenceSha256:hash([old,q.ptr])});
 }
 const rootCurrent=()=>{guard();return exact(s.roots[0].intent)&&exact(s.roots[1].intent)&&unique(c.root,c.rootName,workspaceId)&&unique(workspaceId,"小說",writeRootId);};
 // Journal pointer operations recheck the sealed controls without repeating
 // full network ancestry scans; all live probes and provider mutation recheck roots.
 const current=()=>{guard();return true;};
 const inner={...io,isolatedGeneralFolder:true,lock:fn=>fn(),catalog:()=>cat,current,readApproved:current,writerGrant:()=>grant,writeCurrent:g=>eq(g,grant)&&current()&&io.writeApproved(grant)===true,observe:()=>{throw Error("WORKSPACE_GENERAL_FOLDER_NO_FILE_READ");},inspectFolder:p=>{
  if(!paths.includes(p)||!rootCurrent())throw Error("WORKSPACE_GENERAL_FOLDER_PROBE_PATH");
  let k=writeRootId;for(const part of parent(p).split("/").slice(1)){const matching=list(k).filter(m=>norm(m.name)===norm(part));if(matching.length!==1||matching[0].name!==part||!owner(matching[0])||!io.ownerOnly(matching[0].id)||seen.get([...seen.entries()].find(([,v])=>v===k)[0]+"/"+part)!==matching[0].id)throw Error("WORKSPACE_GENERAL_FOLDER_PARENT");k=matching[0].id;}
  return {parentId:k,matches:list(k).filter(m=>norm(m.name)===norm(p.split("/").at(-1))).map(m=>({id:m.id,name:m.name})),complete:true};
 },create:m=>{
  if(!rootCurrent()||io.writeApproved(grant)!==true)throw Error("WORKSPACE_GENERAL_FOLDER_WRITE_GRANT");
  const pending=store.load()?.state?.pending,i=pending?.intent;
  if(!i||pending.grantSeal!==grant.seal||!paths.includes(pending.path)||!eq(m,{id:i.objectId,name:i.name,mimeType:F,parents:[i.parentId],appProperties:{workspaceV6Writer:i.writerId,workspaceV6FolderIntent:i.key}})||io.protectedId(m.id))throw Error("WORKSPACE_GENERAL_FOLDER_CREATE_SCOPE");
  const probe=inner.inspectFolder(pending.path);if(probe.parentId!==i.parentId||probe.matches.length||io.findId(i.objectId)!==null||!rootCurrent()||io.writeApproved(grant)!==true)throw Error("WORKSPACE_GENERAL_FOLDER_CREATE_CHANGED");
  return io.create(m);
 }};
 if(changed||refresh){const r=runV6WorkspaceQueue(S,inner,1);if(r.status!=="WORKSPACE_QUEUE_RECONCILED")throw Error("WORKSPACE_GENERAL_FOLDER_RECONCILE");return out("WORKSPACE_GENERAL_FOLDER_CENSUS_REFRESHED",{folders:seen.size-1});}
 const result=runV6WorkspaceFolderWriter(S,inner);
 if(result.status==="WORKSPACE_FOLDER_WRITER_IDLE"&&seen.size===paths.length+1&&!old?.pending&&Object.values(old?.rows||{}).filter(r=>r.status==="VERIFIED").length===paths.length)return out("WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",{folders:paths.length+2,projectFolders:paths.length,fileCandidates:files.length,syntheticOnly:true});
 return result;
}
function novelV6WorkspaceGeneralFolderStep(){return novelV6WorkspaceGeneralFolderRun_(false);}
function novelV6WorkspaceGeneralFolderRun_(reviewOnly=false){
 const p=PropertiesService.getScriptProperties(),G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",C="NOVEL_V6_RUNTIME_CONFIG",R="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",K="NOVEL_V6_WORKSPACE_GENERAL_FOLDER_STATE",A="NOVEL_V6_WORKSPACE_GENERAL_FOLDER_GRANT",raw=p.getProperty(G),cfgRaw=p.getProperty(C),reqRaw=p.getProperty(R),writer=ScriptApp.getScriptId(),S=NovelV5Store,out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,sourceWrites:0,...extra});
 if(!raw||!cfgRaw||!reqRaw||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)return out("WORKSPACE_GENERAL_FOLDER_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_GENERAL_FOLDER_BUSY");
 const retry="NOVEL_V6_WORKSPACE_GENERAL_FOLDER_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>{if(!reviewOnly)p.setProperty(retry,String(v));},{ms:180000,fetch:150,drive:400,blob:0});let held=true;novelV5ActiveBudget_=budget;
 try{
  const cfg=JSON.parse(cfgRaw),g=JSON.parse(raw),req=JSON.parse(reqRaw),f=novelV6WorkspaceFixtureDriveIO_(budget,p,raw,cfgRaw,g.binding),scope=createV6WorkspaceFixtureFence(f,g.binding,g,cfg);
  const current=()=>held&&cfg.writerId===writer&&cfg.enabled===false&&cfg.isolated===true&&cfg.publicWritesEnabled===false&&cfg.scheduleApproved===false&&f.current()&&f.noTriggers()&&p.getProperty(R)===reqRaw;
  return novelV6WorkspaceGeneralFolderUnderLock_(S,{p,cfg,g,req,f,scope,writer,budget,current,K,A,namespace:null,extraProtected:[],reviewOnly});
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_GENERAL_FOLDER_DEFERRED":"WORKSPACE_GENERAL_FOLDER_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts()});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
// Shared adapter, called only while the caller holds the single ScriptLock.
// The wheel uses its own synthetic root, grant, state and journal heads.
function novelV6WorkspaceGeneralFolderUnderLock_(S,x){
 const {p,cfg,g,req,f,scope,writer,budget,current,K,A,namespace,extraProtected,reviewOnly=false}=x,t=cfg.bindings.transfer,out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,sourceWrites:0,...extra}),protectedIds=new Set([t.rootId,...g.layout.map(y=>y.id),...g.fixtureDocumentIds,...extraProtected]);
 if(namespace!==null&&(!/^w4a-[a-z0-9-]{5,29}$/.test(namespace)||req.runId!==namespace||g.binding.ref!=="validation/novel-v6-workspace-"+namespace||K!=="NOVEL_V6_WORKSPACE_GENERAL_FOLDER_STATE_W4A"||A!=="NOVEL_V6_WORKSPACE_GENERAL_FOLDER_GRANT_W4A"))return out("WORKSPACE_GENERAL_FOLDER_SCOPE_REVIEW");
 function collect(o){if(!o||typeof o!=="object")return;for(const [k,v] of Object.entries(o)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")collect(v);}}collect(cfg);
  if(!current()||!scope.privateFolder(t.journalFolderId))return out("WORKSPACE_GENERAL_FOLDER_PRIVATE_SETUP_REQUIRED");
  const c=v6WorkspaceGeneralFolderContract(S,{digest:f.digestText},g.binding,t.rootId,writer,req.runId),body={schema:1,mode:"ISOLATED_GENERAL_FOLDER_PROVIDER_ONLY",ownerApproved:true,productionTarget:false,publicationAuthorized:false,writerId:writer,contractPin:c.pin,rootId:t.rootId},seal=f.digestText(S.canonical(body)),grant={...body,seal},grantRaw=p.getProperty(A);
  // First invocation explicitly establishes a separate derived synthetic
  // grant from the pre-existing owner-approved bootstrap. No author scope.
  if(!grantRaw){if(reviewOnly)return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");p.setProperty(A,JSON.stringify(grant));if(S.canonical(JSON.parse(p.getProperty(A)))!==S.canonical(grant))throw Error("WORKSPACE_GENERAL_FOLDER_GRANT_READBACK");return out("WORKSPACE_GENERAL_FOLDER_SYNTHETIC_GRANT_PINNED");}
  if(S.canonical(JSON.parse(grantRaw))!==S.canonical(grant))return out("WORKSPACE_GENERAL_FOLDER_GRANT_REVIEW");
  const valid=()=>current()&&p.getProperty(A)===grantRaw,guard=()=>{if(!valid())throw Error("WORKSPACE_GENERAL_FOLDER_SCOPE");},call=fn=>{guard();return budget.call("drive",fn);};
  function findId(id){
   guard();if(!/^[A-Za-z0-9_-]{1,180}$/.test(id))throw Error("WORKSPACE_GENERAL_FOLDER_ID");
   const fields="id,name,mimeType,parents,trashed,ownedByMe,shared,driveId,appProperties",r=budget.call("fetch",()=>UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(id)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),{headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));guard();const status=r.getResponseCode();if(status===404)return null;budget.http(status,r.getAllHeaders());if(status!==200)throw Error("WORKSPACE_GENERAL_FOLDER_PROVIDER");const m=JSON.parse(r.getContentText());return {...m,mime:m.mimeType};
  }
  const st=novelV5PrivateIO_(t.journalFolderId,writer),ns=k=>{if(!["v6_workspace_general_folder_fixture_queue","v6_workspace_general_folder_fixture_writer"].includes(k))throw Error("WORKSPACE_GENERAL_FOLDER_JOURNAL_SCOPE");return namespace?k+"_"+namespace:k;},storage={...st,head:k=>{guard();return st.head(ns(k));},setHead:(k,v)=>{guard();st.setHead(ns(k),v);},put:(k,v)=>{guard();return st.put(ns(k),v);},get:k=>{guard();return st.get(k);}},readState=()=>JSON.parse(p.getProperty(K)||"null"),io={...storage,lock:fn=>fn(),setHead:(k,v)=>{guard();storage.setHead(k,v);},current:valid,writeApproved:()=>valid(),now:()=>Date.now(),meta:k=>{guard();return f.meta(k);},children:k=>{guard();return f.list(k);},ownerOnly:k=>{guard();return f.ownerOnly(k);},findId,protectedId:k=>protectedIds.has(k),digest:f.digestText,readState,writeState:s=>{guard();const text=JSON.stringify(s);if(f.encode(text).length>8500)throw Error("WORKSPACE_GENERAL_FOLDER_STATE_LIMIT");p.setProperty(K,text);},allocateId:()=>call(()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],reserve:()=>budget.reserve({drive:45,fetch:30},9000),create:m=>{guard();if(protectedIds.has(m.id)||m.mimeType!=="application/vnd.google-apps.folder")throw Error("WORKSPACE_GENERAL_FOLDER_PROVIDER_CREATE");return call(()=>Drive.Files.create(m,null,{fields:"id"}));}};
  return {...(reviewOnly?v6WorkspaceW4TerminalReview(S,io,"GENERAL_FOLDER",s=>s?.roots?.length===2&&s.roots.every(r=>r.status==="VERIFIED"),z=>runV6WorkspaceGeneralFolderFixture(S,z,c,true),"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED"):runV6WorkspaceGeneralFolderFixture(S,io,c)),logicalCalls:budget.counts()};
}

function testV6WorkspaceGeneralFolderFixture(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=S.canonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},F="application/vnd.google-apps.folder",owner={mime:F,ownedByMe:true,shared:false,trashed:false},clone=x=>JSON.parse(JSON.stringify(x));
 function fixture(){
  const f={state:null,active:true,allowed:true,seq:0,writes:0,alloc:0,heads:new Map,objects:new Map,drive:new Map([["root",{id:"root",...owner}]]),lost:false,deny:null};
  const meta=k=>clone(f.drive.get(k)||null),children=p=>({complete:true,items:[...f.drive.values()].filter(m=>m.parents?.[0]===p).map(clone)});
  f.io={digest,current:()=>f.active,writeApproved:()=>f.allowed,now:()=>1,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),readState:()=>clone(f.state),writeState:s=>{f.state=clone(s);},meta,findId:meta,children,ownerOnly:k=>k!==f.deny,protectedId:k=>k==="root"||k==="protected",allocateId:()=>"f"+(++f.alloc),reserve:()=>{},create:m=>{if(f.drive.has(m.id))throw Error("duplicate");f.drive.set(m.id,{...owner,...m});f.writes++;if(f.lost){f.lost=false;throw Error("lost");}return {id:m.id};}};
  f.c=v6WorkspaceGeneralFolderContract(S,f.io,{mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"w",ref:"validation/novel-v6-workspace-test",fixtureSeal:"a".repeat(64)},"root","w","test-123");f.step=()=>runV6WorkspaceGeneralFolderFixture(S,f.io,f.c);f.until=pred=>{for(let n=0;n<60;n++){const r=f.step();if(pred(r))return r;}throw Error("fixture stalled");};f.writer=()=>S.build(f.io,"v6_workspace_general_folder_fixture_writer").load()?.state;return f;
 }
 let f=fixture();ok("separate fixed synthetic root",f.c.rootName.startsWith("V6_WORKSPACE_GENERAL_FOLDER_")&&f.step().status==="WORKSPACE_GENERAL_FOLDER_PINNED");
 f.until(r=>r.status==="WORKSPACE_FOLDER_WRITER_RESERVED");ok("general writer uses isolated journal not author queue",f.writer().pending&&f.heads.has("v6_workspace_general_folder_fixture_queue")&&!f.heads.has("v6_workspace_decision_queue")&&f.writes===2);
 f.lost=true;ok("general provider response loss leaves exact pending ID",fails(f.step)&&f.writer().pending&&f.writes===3);
 const pending=f.writer().pending.intent.objectId;f.until(r=>r.status==="WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED");ok("fresh provider census recovers original pending ID",f.drive.has(pending)&&f.writes===3&&!f.writer().pending);
 const result=f.until(r=>r.status==="WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED");ok("complete branching general writer through actual queue reconciliation",result.folders===8&&result.fileCandidates===3&&f.writes===8&&f.alloc===8);
 ok("completed provider readback does not create",f.step().status==="WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED"&&f.writes===8);
 const snap=C([f.state,[...f.heads],f.seq,f.alloc,f.writes]);const review=()=>v6WorkspaceW4TerminalReview(S,f.io,"GENERAL_FOLDER",s=>s?.roots?.length===2&&s.roots.every(r=>r.status==="VERIFIED"),z=>runV6WorkspaceGeneralFolderFixture(S,z,f.c,true),"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED");ok("terminal general folder review verifies original receipt index and full provider tree without writes",review().status==="WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED"&&C([f.state,[...f.heads],f.seq,f.alloc,f.writes])===snap);
 const store=S.build(f.io,"v6_workspace_general_folder_fixture_writer"),state=store.load().state;store.transaction(state.revision,x=>({...x,revision:x.revision+1,receipts:{}}));ok("missing original folder receipt index cannot pass completed cursor",review().status==="WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED"&&f.writes===8);
 f.drive.set("foreign",{...owner,id:"foreign",name:"alien",parents:[f.state.roots[1].intent.objectId]});ok("foreign child blocks completed fixture",fails(f.step)&&f.writes===8);
 f=fixture();f.until(r=>r.status==="WORKSPACE_FOLDER_WRITER_RESERVED");f.allowed=false;ok("separate synthetic grant revocation blocks dispatch",f.step().status==="WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"&&f.writes===2);
 f=fixture();f.until(r=>r.status==="WORKSPACE_FOLDER_WRITER_RESERVED");f.deny=f.state.roots[1].intent.objectId;ok("root ACL drift blocks dispatch",fails(f.step)&&f.writes===2);
 return a;
}
