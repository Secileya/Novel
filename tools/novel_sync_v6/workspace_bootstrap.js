/* Explicitly authorized, resumable isolated fixture bootstrap.
 * One provider mutation per step. Never adopts arbitrary existing documents,
 * never writes main, never installs a trigger. Owner must authorize the
 * isolated request separately from the disabled runtime config.
 */
function createV6WorkspaceBootstrap(io,request,cfg){
 const C=v6NativeCanonical,sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(a,b)=>C(a)===C(b),F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document";
 const mode="ISOLATED_VALIDATION_ONLY",repo="Secileya/Novel",writer=cfg?.writerId,root=cfg?.bindings?.transfer?.rootId,run=request?.runId;
 const out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 if(!v6WorkspaceBootstrapRequestValid(request,writer)||!id(root)||cfg.isolated!==true||cfg.enabled!==false||cfg.publicWritesEnabled!==false||request?.schema!==1||request.writerId!==writer||request.ownerApproved!==true||request.productionTarget!==false||request.mode!==mode||typeof run!=="string"||!/^[a-z0-9][a-z0-9-]{5,29}$/.test(run)||!same(Object.keys(request).sort(),["mode","ownerApproved","productionTarget","runId","schema","writerId"].sort()))throw Error("WORKSPACE_BOOTSTRAP_REQUEST");
 const ref="validation/novel-v6-workspace-"+run,path="小說/測試/V6-fixture-"+run+".txt",name="V6-fixture-"+run,pin=io.digestText(C({request,cfg,...(io.parentPin?{parentPin:io.parentPin}:{})})),names=["V6_WORKSPACE_FIXTURE_"+run,"小說","測試",name];
 if(!hash(pin)||io.parentPin!==undefined&&!hash(io.parentPin))throw Error("WORKSPACE_BOOTSTRAP_PIN");
 const protectedIds=new Set([root,...(io.protectedIds||[])]);function protect(x){if(!x||typeof x!=="object")return;for(const [k,v] of Object.entries(x)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")protect(v);}}protect(cfg);
 function guard(){if(io.current()!==true||io.ready()!==true||io.noTriggers()!==true)throw Error("WORKSPACE_BOOTSTRAP_SCOPE_CHANGED");}
 function owner(m){return m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;}
 function rootNow(){guard();const m=io.meta("root");if(!owner(m)||m.id!==root||m.mime!==F)throw Error("WORKSPACE_BOOTSTRAP_ROOT");}
 function readState(){return io.readState();}
 let s=readState();
 function save(next){guard();if(!same(readState(),s))throw Error("WORKSPACE_BOOTSTRAP_STATE_CHANGED");io.writeState(next);if(!same(readState(),next))throw Error("WORKSPACE_BOOTSTRAP_STATE_READBACK");s=next;}
 function key(i){return io.digestText(C(["WORKSPACE_FIXTURE_CREATE",pin,s.nonce,i]));}
 function parent(i){return i===0?root:s.rows[i-1].id;}
 function checkedList(p,n){const q=io.find(p,n);if(!q||q.complete!==true||!Array.isArray(q.items)||q.items.length>1)throw Error("WORKSPACE_BOOTSTRAP_NAME_COLLISION");return q.items;}
 function exactFields(m,i){return owner(m)&&id(m.id)&&!protectedIds.has(m.id)&&(i<3?m.id===s.folderIds[i]:!s.folderIds.includes(m.id))&&m.name===names[i]&&m.mime===(i===3?DOC:F)&&same(m.parents,[parent(i)])&&m.appProperties?.novelV6WorkspaceBootstrap===key(i)&&m.appProperties?.novelV6Writer===writer;}
 function exact(m,i){return exactFields(m,i)&&io.ownerOnly(m.id)===true;}
 function recheckRows(){
  const seen=new Set(protectedIds),complete=s.rows.length===4&&!s.ready;
  for(let i=0;i<s.rows.length;i++){
   const r=s.rows[i];let q;
   // Once all four rows exist, one complete child listing proves both
   // exact-name uniqueness and absence of extra children. Check its fields
   // and the independent metadata/ACL once, without duplicate list/ACL calls.
   if(complete&&i>0){const c=io.children(parent(i));if(!c||c.complete!==true||!Array.isArray(c.items)||c.items.length!==1||!exactFields(c.items[0],i))throw Error("WORKSPACE_BOOTSTRAP_EXTRA_CHILD");q=c.items;}
   else q=checkedList(parent(i),names[i]);
   const m=io.meta(r.id);if(r.index!==i||r.key!==key(i)||seen.has(r.id)||q.length!==1||q[0].id!==r.id||!exact(m,i)||m.id!==r.id)throw Error("WORKSPACE_BOOTSTRAP_ROW_CHANGED");seen.add(r.id);
  }
 }
 function layout(){return s.rows.slice(0,3).map((r,i)=>({id:r.id,name:names[i]}));}
 function fixtures(){return [{documentId:s.rows[3].id,name,path,profile:"DOC_TEXT_V1",mime:"text/plain",origin:"SYNTHETIC_BOOTSTRAP_ONLY"}];}
 function seal(){return io.digestText(C({layout:layout(),fixtures:fixtures()}));}
 function docRead(){
  const x=io.readDocument(s.rows[3].id);
  if(!x||!exact(x.meta,3)||x.meta.id!==s.rows[3].id||!ver(x.meta.version)||x.doc?.documentId!==x.meta.id||typeof x.doc.revisionId!=="string"||!x.doc.revisionId||!x.bytes||x.bytes.length>4096)throw Error("WORKSPACE_BOOTSTRAP_DOC_READBACK");return x;
 }
 function validRef(r){return r&&r.ref==="refs/heads/"+ref&&r.object?.type==="commit"&&r.object.sha===s.base;}
 function blankPlan(x){
  const old=v6StrictUtf8(x.bytes),i=["","\n","\uFEFF","\uFEFF\r\n"].indexOf(old);if(i<0)return null;
  const target=v6WorkspaceFixtureTexts()[[0,1,6,7][i]],p=v6WorkspacePlainDocPlan(x.doc,x.bytes,io.encode(target),"DOC_TEXT_V1");
  return p.status==="DOC_LITERAL_PATCH"&&p.body.requests.length===1&&p.body.requests[0].insertText?.text===v6WorkspaceFixtureTexts()[0]?{body:p.body,target,revision:x.doc.revisionId}:null;
 }
 function initial(x){
  const t=v6StrictUtf8(x.bytes),h=io.digestBytes(x.bytes),alpha=v6WorkspaceFixtureTextAt(h,io.digestText,0),beta=v6WorkspaceFixtureTextAt(h,io.digestText,1);
  if(alpha===null||beta===null||t!==alpha)throw Error("WORKSPACE_BOOTSTRAP_INITIAL_BYTES");
  const p=v6WorkspacePlainDocPlan(x.doc,x.bytes,io.encode(beta),"DOC_TEXT_V1");
  if(p.status!=="DOC_LITERAL_PATCH"||x.meta.appProperties?.novelV6WorkspaceFixture!==seal())throw Error("WORKSPACE_BOOTSTRAP_INITIAL_STRUCTURE");return io.digestBytes(x.bytes);
 }
 function step(){
  rootNow();
  if(!s){
   if(io.readGrant()||io.readEvidence()||io.gitRef(ref)!==null||checkedList(root,names[0]).length)throw Error("WORKSPACE_BOOTSTRAP_PREEXISTING");
   const base=io.mainHead(),nonce=io.nonce();if(!sha(base)||typeof nonce!=="string"||!/^[a-f0-9-]{16,64}$/.test(nonce)||io.pathAt(base,path)!==null)throw Error("WORKSPACE_BOOTSTRAP_GIT_BASE");
   const folderIds=io.allocateFolders();if(!Array.isArray(folderIds)||folderIds.length!==3||new Set(folderIds).size!==3||folderIds.some(x=>!id(x)||protectedIds.has(x)))throw Error("WORKSPACE_BOOTSTRAP_FOLDER_IDS");
   save({schema:1,pin,nonce,base,folderIds,rows:[],pending:null,tagged:false,filled:null,refReady:false,ready:false});return out("WORKSPACE_BOOTSTRAP_PINNED");
  }
  if(s.schema!==1||s.pin!==pin||!sha(s.base)||!/^[a-f0-9-]{16,64}$/.test(s.nonce||"")||!Array.isArray(s.folderIds)||s.folderIds.length!==3||new Set(s.folderIds).size!==3||s.folderIds.some(x=>!id(x)||protectedIds.has(x))||!Array.isArray(s.rows)||s.rows.length>4||typeof s.tagged!=="boolean"||typeof s.refReady!=="boolean"||typeof s.ready!=="boolean")throw Error("WORKSPACE_BOOTSTRAP_STATE");
  recheckRows();
  if(s.ready){
   const g=io.readGrant(),e=io.readEvidence();if(!v6WorkspaceBootstrapGrantValid(io.digestText,request,cfg,s,g,e,io.parentPin))throw Error("WORKSPACE_BOOTSTRAP_SEAL_LOST");
   return out("WORKSPACE_BOOTSTRAP_ALREADY_READY",{fixtureCount:1});
  }
  if(s.rows.length<4){
   const i=s.rows.length,k=key(i),p=parent(i),q=checkedList(p,names[i]),reservedId=i<3?s.folderIds[i]:null,intent={kind:"CREATE",index:i,key:k,parentId:p,reservedId};
   if(s.pending&&!same(s.pending,intent))throw Error("WORKSPACE_BOOTSTRAP_PENDING_MISMATCH");
   const fresh=!s.pending;
   if(fresh){if(q.length||reservedId&&io.findReserved(reservedId)!==null)throw Error("WORKSPACE_BOOTSTRAP_PREEXISTING");save({...s,pending:intent});}
   // A reserved folder ID permits a replay of exactly the same create. Native
   // Docs do not support pre-generated IDs; no second native creation is sent.
   if(!q.length&&(fresh||reservedId)){
    guard();if(checkedList(p,names[i]).length)throw Error("WORKSPACE_BOOTSTRAP_CREATE_RACE");
    if(reservedId&&io.findReserved(reservedId)!==null)throw Error("WORKSPACE_BOOTSTRAP_RESERVED_LOCATION_REVIEW");
    const result=io.create({...(reservedId?{id:reservedId}:{}),name:names[i],mimeType:i===3?DOC:F,parents:[p],appProperties:{novelV6WorkspaceBootstrap:k,novelV6Writer:writer}});
    if(!id(result?.id)||reservedId&&result.id!==reservedId)throw Error("WORKSPACE_BOOTSTRAP_CREATE_RESPONSE");
    const after=checkedList(p,names[i]);if(after.length!==1||after[0].id!==result.id)throw Error("WORKSPACE_BOOTSTRAP_CREATE_READBACK");
   }
   const found=checkedList(p,names[i]);if(!found.length)return out("WORKSPACE_BOOTSTRAP_UNCERTAIN_CREATE",{stage:i});
   const m=io.meta(found[0].id);if(!exact(m,i)||s.rows.some(r=>r.id===m.id))throw Error("WORKSPACE_BOOTSTRAP_CREATED_IDENTITY");
   save({...s,rows:[...s.rows,{index:i,key:k,id:m.id}],pending:null});return out("WORKSPACE_BOOTSTRAP_CREATED",{stage:i});
  }
  if(!s.tagged){
   const x=docRead(),k=seal(),intent={kind:"TAG",key:k};
   if(!blankPlan(x)||s.pending&&!same(s.pending,intent))throw Error("WORKSPACE_BOOTSTRAP_TAG_PRECONDITION");
   if(!s.pending){if(x.meta.appProperties?.novelV6WorkspaceFixture!==undefined)throw Error("WORKSPACE_BOOTSTRAP_TAG_PREEXISTING");save({...s,pending:intent});guard();const z=docRead();if(z.meta.version!==x.meta.version||z.doc.revisionId!==x.doc.revisionId||!blankPlan(z))throw Error("WORKSPACE_BOOTSTRAP_TAG_RACE");io.tag(z.meta.id,{novelV6WorkspaceFixture:k,novelV6WorkspaceBootstrap:key(3),novelV6Writer:writer});}
   const a=docRead();if(a.meta.appProperties?.novelV6WorkspaceFixture!==k||!blankPlan(a))return out("WORKSPACE_BOOTSTRAP_UNCERTAIN_TAG");
   save({...s,tagged:true,pending:null});return out("WORKSPACE_BOOTSTRAP_TAGGED");
  }
  if(!s.filled){
   const x=docRead();if(x.meta.appProperties?.novelV6WorkspaceFixture!==seal())throw Error("WORKSPACE_BOOTSTRAP_TAG_CHANGED");
   if(!s.pending){
    const p=blankPlan(x);if(!p)throw Error("WORKSPACE_BOOTSTRAP_FILL_PRECONDITION");
    const intent={kind:"FILL",revision:p.revision,version:x.meta.version,targetSha256:io.digestText(p.target),patchSha256:io.digestText(C(p.body))};
    save({...s,pending:intent});guard();const z=docRead(),q=blankPlan(z);if(!q||q.revision!==intent.revision||z.meta.version!==intent.version||io.digestText(C(q.body))!==intent.patchSha256)throw Error("WORKSPACE_BOOTSTRAP_FILL_RACE");
    const result=io.fill(z.meta.id,q.body),revision=result?.writeControl?.requiredRevisionId;
    if(result?.documentId!==z.meta.id||typeof revision!=="string"||!revision||revision===intent.revision)throw Error("WORKSPACE_BOOTSTRAP_FILL_RESPONSE");
    save({...s,pending:{...intent,responseRevision:revision}});
   }
   if(s.pending.kind!=="FILL")throw Error("WORKSPACE_BOOTSTRAP_FILL_STATE");
   if(!s.pending.responseRevision)return out("WORKSPACE_BOOTSTRAP_UNCERTAIN_FILL");
   const a=docRead(),h=initial(a);if(a.doc.revisionId!==s.pending.responseRevision||h!==s.pending.targetSha256||a.meta.version===s.pending.version)throw Error("WORKSPACE_BOOTSTRAP_FILL_READBACK");
   save({...s,filled:{initialVersion:a.meta.version,initialRevisionId:a.doc.revisionId,initialSha256:h},pending:null});return out("WORKSPACE_BOOTSTRAP_FILLED");
  }
  const x=docRead();
  if(!v6WorkspaceBootstrapFillReceiptValid(s.filled,io.digestText)||x.doc.revisionId!==s.filled.initialRevisionId||initial(x)!==s.filled.initialSha256)throw Error("WORKSPACE_BOOTSTRAP_INITIAL_CHANGED");
  // Drive can advance its metadata version after a completed native write.
  // Only this synthetic, unsealed bootstrap may re-observe the exact same
  // revision and bytes, retaining the original fill receipt version.
  if(x.meta.version!==s.filled.initialVersion){
   if(!v6WorkspaceBootstrapVersionAdvances(s.filled.initialVersion,x.meta.version)||s.pending&&(s.refReady||!same(s.pending,{kind:"REF",base:s.base}))||io.readGrant()||io.readEvidence())throw Error("WORKSPACE_BOOTSTRAP_INITIAL_CHANGED");
   save({...s,filled:{...s.filled,seedVersion:s.filled.seedVersion??s.filled.initialVersion,initialVersion:x.meta.version}});
   return out("WORKSPACE_BOOTSTRAP_VERSION_REOBSERVED");
  }
  if(!s.refReady){
   const r=io.gitRef(ref),intent={kind:"REF",base:s.base};
   if(s.pending&&!same(s.pending,intent))throw Error("WORKSPACE_BOOTSTRAP_REF_STATE");
   const fresh=!s.pending;
   if(fresh){if(r!==null||io.pathAt(s.base,path)!==null)throw Error("WORKSPACE_BOOTSTRAP_REF_PREEXISTING");save({...s,pending:intent});}
   // Git's create-only ref endpoint cannot replace an existing ref. Unlike
   // native document creation/insertion, an exact pinned ref/base may be
   // retried once per step after fresh absence and path readback. This also
   // recovers interruption between the durable intent and the POST.
   if(r===null){
    if(!fresh&&io.pathAt(s.base,path)!==null)throw Error("WORKSPACE_BOOTSTRAP_REF_CHANGED");
    guard();if(io.gitRef(ref)!==null)throw Error("WORKSPACE_BOOTSTRAP_REF_RACE");
    const result=io.createRef(ref,s.base);if(!validRef(result))throw Error("WORKSPACE_BOOTSTRAP_REF_RESPONSE");
   }
   const a=io.gitRef(ref);if(a===null)return out("WORKSPACE_BOOTSTRAP_UNCERTAIN_REF");if(!validRef(a)||io.pathAt(s.base,path)!==null)throw Error("WORKSPACE_BOOTSTRAP_REF_CHANGED");
   save({...s,refReady:true,pending:null});return out("WORKSPACE_BOOTSTRAP_REF_READY");
  }
  if(!validRef(io.gitRef(ref))||io.pathAt(s.base,path)!==null||s.pending)throw Error("WORKSPACE_BOOTSTRAP_REF_CHANGED");
  const b={repository:repo,mode,productionTarget:false,writerId:writer,rootId:s.rows[0].id,ref,fixtureSeal:seal()},g={schema:2,ownerApproved:true,writerId:writer,mode,productionTarget:false,binding:b,layout:layout(),fixtures:fixtures(),fixtureDocumentIds:[x.meta.id],activePath:path};
  const created=[{documentId:x.meta.id,name,parentId:parent(3),origin:"SYNTHETIC_BOOTSTRAP_ONLY",operationKey:key(3),...s.filled}],e={schema:1,writerId:writer,fixtureSeal:b.fixtureSeal,status:"CREATED_AND_READ_BACK",created,seal:io.digestText(C({writerId:writer,fixtureSeal:b.fixtureSeal,created}))};
  // Reuse the actual fence on the exact intended grant before committing it.
  const fence=createV6WorkspaceFixtureFence({...io,current:()=>io.current()&&io.ready(),list:io.children,bootstrapProof:(f,m)=>created.some(y=>y.documentId===f.documentId&&y.parentId===m.parents[0]&&y.name===m.name)},b,g,cfg);
  fence.verify(fence.spec(path));guard();
  const oldG=io.readGrant(),oldE=io.readEvidence();if(oldG&&!same(oldG,g)||oldE&&!same(oldE,e))throw Error("WORKSPACE_BOOTSTRAP_SEAL_CONFLICT");
  io.writeSeal(g,e);if(!same(io.readGrant(),g)||!same(io.readEvidence(),e))throw Error("WORKSPACE_BOOTSTRAP_SEAL_READBACK");
  save({...s,ready:true});return out("WORKSPACE_BOOTSTRAP_READY",{fixtureCount:1});
 }
 return {step};
}

// Live GAS adapter. Only the isolated request selects the exact new names.
// No arbitrary external ID is accepted from the owner or exposed in results.
// Two fixed internal contexts; no caller-selected property name, path,
// source ID, ref or content. Recovery derives authority ONLY from the
// completed, still-valid owner bootstrap and a completed literal run.
// Keep old grant/state/evidence and all prior journals intact.
function v6WorkspaceFixtureContext(read,digest,writer,recovery=false){
 const C=v6NativeCanonical,keys={request:"NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",state:"NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE",grant:"NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",evidence:"NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE",acceptance:"NOVEL_V6_WORKSPACE_ACCEPTANCE_STATE",witness:"NOVEL_V6_W4_LITERAL_QUEUE_WITNESS",retry:"NOVEL_V6_WORKSPACE_FIXTURE_RETRY",bootstrapRetry:"NOVEL_V6_WORKSPACE_BOOTSTRAP_RETRY"},cfgKey="NOVEL_V6_RUNTIME_CONFIG",cfgRaw=read(cfgKey),requestRaw=read(keys.request),request=JSON.parse(requestRaw||"null"),cfg=JSON.parse(cfgRaw||"null");
 if(recovery!==false&&recovery!==true&&recovery!=="AUTHOR")throw Error("WORKSPACE_FIXTURE_CONTEXT");
 if(!recovery)return {keys,request,cfg,cfgRaw,protectedIds:[],current:()=>read(keys.request)===requestRaw&&read(cfgKey)===cfgRaw};
 const author=recovery==="AUTHOR",parentKeys=[keys.request,cfgKey,keys.state,keys.grant,keys.evidence,keys.acceptance,keys.witness,...(author?[keys.state+"_W4R",keys.grant+"_W4R",keys.evidence+"_W4R",keys.acceptance+"_W4R",keys.witness+"_W4R"]:[])],raw=[requestRaw,cfgRaw,...parentKeys.slice(2).map(read)],state=JSON.parse(raw[2]||"null"),grant=JSON.parse(raw[3]||"null"),evidence=JSON.parse(raw[4]||"null"),acceptance=JSON.parse(raw[5]||"null"),old=JSON.parse(raw[6]||"null");
 if(cfg?.writerId!==writer||cfg.scheduleApproved!==false||!v6WorkspaceBootstrapGrantValid(digest,request,cfg,state,grant,evidence)||acceptance?.stage!==12||acceptance.pending!==null||!Array.isArray(acceptance.completed)||acceptance.completed.length!==12||!author&&old&&(!Array.isArray(old.receipts)||old.receipts.length>8||old.receipts.length===8&&old.receipts.filter(x=>x?.preview).length>=5))throw Error("WORKSPACE_W4_RECOVERY_PARENT_REQUIRED");
 // Public names use ONLY the original random synthetic run identifier.
 // The private parent lineage is kept in the private bootstrap pin.
 const runId=(author?"w4a-":"w4r-")+digest(C([author?"W4_LITERAL_AUTHOR_REF_V1":"W4_LITERAL_RECOVERY_REF_V1",request.runId])).slice(0,24),derived={...request,runId},parentPin=digest(C([author?"W4_LITERAL_AUTHOR_V1":"W4_LITERAL_RECOVERY_V1",writer,...raw]));
 const separate=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,v+(author?"_W4A":"_W4R")])),priorRecovery=author?JSON.parse(raw[7]||"null"):null,protectedIds=[...state.rows.map(x=>x.id),...(priorRecovery?.rows||[]).map(x=>x.id)];
 return {keys:separate,request:derived,cfg,cfgRaw,parentPin,protectedIds,current:()=>parentKeys.every((k,i)=>read(k)===raw[i])};
}
function novelV6WorkspaceBootstrapStep(){return novelV6WorkspaceBootstrapRun_(false);}
function novelV6WorkspaceBootstrapRun_(recovery){
 const props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),C=v6NativeCanonical,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),ctx=v6WorkspaceFixtureContext(k=>props.getProperty(k),digest,writer,recovery),{state:STATE,grant:GRANT,evidence:EVID}=ctx.keys,invKey="NOVEL_RULE_INVENTORY_CONFIG",setupKey="NOVEL_V6_NATIVE_SETUP_PROGRESS",invRaw=props.getProperty(invKey),setupRaw=props.getProperty(setupKey),request=ctx.request,cfg=ctx.cfg,inv=JSON.parse(invRaw||"null"),setup=JSON.parse(setupRaw||"null");
 const out=(status,extra={})=>({status,overall:"PARTIAL",activated:false,productionWritesAuthorized:false,...extra});
 if(!request||!cfg||cfg.writerId!==writer||cfg.isolated!==true||cfg.enabled!==false||cfg.publicWritesEnabled!==false||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)return out("WORKSPACE_BOOTSTRAP_OWNER_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_BOOTSTRAP_BUSY");
 const retry=ctx.keys.bootstrapRetry,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:80,drive:160,blob:20});
 novelV5ActiveBudget_=budget;
 // Fixed labels below identify the attempted operation without logging a URL,
 // document, provider response, exception or credential.
 let operation=null;
 try{
  budget.check();
  const current=()=>ctx.current()&&props.getProperty(invKey)===invRaw&&props.getProperty(setupKey)===setupRaw&&(!recovery||!props.getProperty("NOVEL_V6_RUNTIME_HEALTH"));
  const noTriggers=()=>ScriptApp.getProjectTriggers().length===0,bind=validateV6NativeBindings(cfg,inv,[],writer);
  if(setup?.schema!==1||setup.next!==4||C(setup.bindings)!==C(bind)||[bind.native,bind.evidence,cfg.bindings.transfer].some(x=>x.allowInitialize!==false))return out("WORKSPACE_BOOTSTRAP_PRIVATE_SETUP_REQUIRED");
  const ready=()=>current()&&noTriggers(),read=k=>JSON.parse(props.getProperty(k)||"null"),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=a=>a.map(x=>(x&255).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),digestBytes=bs=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bs)),digestText=s=>digestBytes(encode(s));
  const fields="id,name,mimeType,version,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)",norm=m=>({...m,mime:m.mimeType,version:typeof m.version==="string"?m.version:Number.isSafeInteger(m.version)?String(m.version):null,canDownload:m.capabilities?.canDownload===true});
  const call=(label,fn)=>{if(!ready())throw Error("WORKSPACE_BOOTSTRAP_SCOPE_CHANGED");operation=label;return budget.call("drive",fn);};
  function meta(k){if(!id(k))throw Error("WORKSPACE_BOOTSTRAP_ID");return norm(call("DRIVE_METADATA",()=>Drive.Files.get(k,{fields,supportsAllDrives:true})));}
  function ownerOnly(k){if(!id(k))return false;const p=call("DRIVE_ACL",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
  function list(p,n){
   if(!id(p)||n!==undefined&&(!["小說","測試","V6_WORKSPACE_FIXTURE_"+request.runId,"V6-fixture-"+request.runId].includes(n)))throw Error("WORKSPACE_BOOTSTRAP_LIST_SCOPE");
   const q="'"+p+"' in parents and trashed=false"+(n===undefined?"":" and name='"+n+"'");let token=null,seen=new Set(),items=[];
   for(let i=0;i<4;i++){const r=call("DRIVE_LIST",()=>Drive.Files.list({q,spaces:"drive",corpora:"user",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:100,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));if(r.incompleteSearch||!Array.isArray(r.files))return {complete:false,items};items.push(...r.files.map(norm));if(!r.nextPageToken)return {complete:true,items};if(seen.has(r.nextPageToken))return {complete:false,items};seen.add(r.nextPageToken);token=r.nextPageToken;}
   return {complete:false,items};
  }
  const gitHost="https://api.github.com/repos/Secileya/Novel",docsHost="https://docs.googleapis.com/v1/documents/",driveHost="https://www.googleapis.com/drive/v3/files/",branch="validation/novel-v6-workspace-"+request.runId;
  function http(host,p,method,body,missing=false,bytes=false){
   if(!ready())throw Error("WORKSPACE_BOOTSTRAP_SCOPE_CHANGED");const git=host===gitHost,token=git?props.getProperty("NOVEL_V6_GITHUB_TOKEN"):ScriptApp.getOAuthToken();if(!token)throw Error("WORKSPACE_BOOTSTRAP_AUTH");
   const o={method,headers:{Authorization:"Bearer "+token,Accept:git?"application/vnd.github+json":"application/json"},muteHttpExceptions:true,followRedirects:false};if(git)o.headers["X-GitHub-Api-Version"]="2022-11-28";if(body!==undefined){o.contentType="application/json";o.payload=JSON.stringify(body);}
   operation=git?(method==="post"?"FETCH_GIT_CREATE_REF":"FETCH_GIT_READ"):host===docsHost?(method==="post"?"FETCH_DOCS_WRITE":"FETCH_DOCS_READ"):bytes?"FETCH_DRIVE_EXPORT":"FETCH_DRIVE_METADATA";
   const r=budget.call("fetch",()=>UrlFetchApp.fetch(host+p,o)),status=r.getResponseCode();if(status===404&&missing)return null;
   const denied=status===403?v6WorkspaceBootstrapForbidden_(r,git):null;
   budget.http(status,r.getAllHeaders(),denied?.rate);
   if(status!==200&&status!==201){
    const error=Error("WORKSPACE_BOOTSTRAP_HTTP_"+status+(denied?.suffix||""));
    error.httpStatus=status;throw error;
   }
   const b=r.getContent();if(b.length>16*1024*1024)throw Error("WORKSPACE_BOOTSTRAP_RESPONSE_SIZE");return bytes?b:JSON.parse(r.getContentText());
  }
  function gitGet(p){if(p!=="/git/ref/heads/main"&&!/^\/git\/(?:commits|trees)\/[a-f0-9]{40}$/.test(p))throw Error("WORKSPACE_BOOTSTRAP_GIT_GET");return http(gitHost,p,"get");}
  const git=createV6PinnedGit({repository:"Secileya/Novel",maxBytes:4096,get:v6ImmutableGitReadCache(gitGet),gitBytes:()=>{throw Error("WORKSPACE_BOOTSTRAP_GIT_BYTES_DENIED");},gitBlob:()=>null,digestBytes,reserve:()=>budget.reserve({fetch:1},1000)});
  function knownDoc(k){const s=read(STATE);if(!id(k)||s?.rows?.length!==4||s.rows[3].id!==k)throw Error("WORKSPACE_BOOTSTRAP_DOC_SCOPE");return k;}
  function readDocument(k){knownDoc(k);const a=meta(k),d=http(docsHost,encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE","get"),bytes=http(driveHost,encodeURIComponent(k)+"/export?mimeType=text%2Fplain","get",undefined,false,true),z=meta(k);if(C(a)!==C(z)||!ownerOnly(k))throw Error("WORKSPACE_BOOTSTRAP_DOC_RACE");return {meta:z,doc:d,bytes};}
  function create(m){const s=read(STATE),p=s?.pending;if(p?.kind!=="CREATE"||(p.reservedId?m.id!==p.reservedId||m.mimeType!=="application/vnd.google-apps.folder":m.id!==undefined||m.mimeType!=="application/vnd.google-apps.document")||m.parents?.length!==1||m.parents[0]!==p.parentId||m.appProperties?.novelV6WorkspaceBootstrap!==p.key||m.appProperties?.novelV6Writer!==writer)throw Error("WORKSPACE_BOOTSTRAP_CREATE_SCOPE");return call("DRIVE_CREATE",()=>Drive.Files.create(m,null,{fields:"id"}));}
  function tag(k,t){knownDoc(k);const s=read(STATE);if(s.pending?.kind!=="TAG"||t.novelV6WorkspaceFixture!==s.pending.key||t.novelV6WorkspaceBootstrap!==s.rows[3].key||t.novelV6Writer!==writer)throw Error("WORKSPACE_BOOTSTRAP_TAG_SCOPE");return call("DRIVE_TAG",()=>Drive.Files.update({appProperties:t},k,null,{fields:"id"}));}
  function fill(k,p){knownDoc(k);const s=read(STATE);if(s.pending?.kind!=="FILL"||p.writeControl?.requiredRevisionId!==s.pending.revision||digestText(C(p))!==s.pending.patchSha256||p.requests?.length!==1||p.requests[0].insertText?.text!==v6WorkspaceFixtureTexts()[0])throw Error("WORKSPACE_BOOTSTRAP_FILL_SCOPE");return http(docsHost,encodeURIComponent(k)+":batchUpdate","post",p);}
  const io={current,ready,noTriggers,parentPin:ctx.parentPin,protectedIds:ctx.protectedIds,meta,ownerOnly,find:list,children:p=>list(p),allocateFolders:()=>call("DRIVE_IDS",()=>Drive.Files.generateIds({count:3,space:"drive",type:"files"})).ids,findReserved:k=>{const s=read(STATE);if(!id(k)||!s?.folderIds?.includes(k))throw Error("WORKSPACE_BOOTSTRAP_RESERVED_SCOPE");return http(driveHost,encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),"get",undefined,true);},digestBytes,digestText,encode,nonce:()=>Utilities.getUuid(),mainHead:git.head,pathAt:git.locate,gitRef:r=>{if(r!==branch)throw Error("WORKSPACE_BOOTSTRAP_REF_SCOPE");return http(gitHost,"/git/ref/heads/"+r,"get",undefined,true);},createRef:(r,base)=>{const s=read(STATE);if(r!==branch||s?.pending?.kind!=="REF"||s.base!==base||s.pending.base!==base)throw Error("WORKSPACE_BOOTSTRAP_REF_SCOPE");return http(gitHost,"/git/refs","post",{ref:"refs/heads/"+r,sha:base});},create,tag,fill,readDocument,readState:()=>read(STATE),writeState:s=>{if(!ready())throw Error("WORKSPACE_BOOTSTRAP_SCOPE_CHANGED");props.setProperty(STATE,JSON.stringify(s));},readGrant:()=>read(GRANT),readEvidence:()=>read(EVID),writeSeal:(g,e)=>{if(!ready())throw Error("WORKSPACE_BOOTSTRAP_SCOPE_CHANGED");props.setProperties({[GRANT]:JSON.stringify(g),[EVID]:JSON.stringify(e)});}};
  const result=createV6WorkspaceBootstrap(io,request,cfg).step();return {...result,logicalCalls:budget.counts()};
 }catch(e){const reason=e?.v5Deferred?v6WorkspaceBootstrapDeferredReason(e):/^(WORKSPACE_|V6_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW";return out(e?.v5Deferred?"WORKSPACE_BOOTSTRAP_DEFERRED":"WORKSPACE_BOOTSTRAP_REVIEW_REQUIRED",{reason,logicalCalls:budget.counts(),...v6WorkspaceBootstrapPause(e,operation)});}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}

// Classify only known 403 responses in memory. Never log response text or headers.
function v6WorkspaceBootstrapForbidden_(r,git){
 const unknown={suffix:"",rate:null};
 try{
  const raw=r.getContentText();if(typeof raw!=="string"||raw.length>16384)return unknown;
  const body=JSON.parse(raw);
  if(git){
   const msg=body?.message;if(typeof msg!=="string")return unknown;
   if(/^Resource not accessible by personal access token\.?$/i.test(msg))return {suffix:"_PAT_DENIED"};
   if(/^Resource not accessible by integration\.?$/i.test(msg))return {suffix:"_INTEGRATION_DENIED"};
   if(/^refusing to allow .* to create or update workflow\b/i.test(msg))return {suffix:"_WORKFLOW_DENIED"};
   if(/^Repository rule violations found\b/i.test(msg))return {suffix:"_REPO_RULES"};
   if(/^(API rate limit exceeded\b|You have exceeded a secondary rate limit\b)/i.test(msg))return {rate:"rateLimitExceeded"};
  }else{
   const reason=body?.error?.errors?.[0]?.reason,kind=NovelV5Budget.reasonKind(reason);
   if(["DAILY_RATE","RATE","DOWNLOAD_LIMIT"].includes(kind))return {rate:reason};
   if(["CONFIG","PERMISSION","AUTH","CAPACITY","EXPORT_LIMIT"].includes(kind))return {suffix:"_"+kind};
  }
 }catch(_){}
 return unknown;
}

function v6WorkspaceBootstrapPause(e,operation){
 if(e?.v5Deferred!==true&&!(Number.isInteger(e?.httpStatus)&&e.httpStatus>=300&&e.httpStatus<=599))return {};
 const k=NovelV5Budget.diagnostic(e).kind;
 const local=["LOCAL_BUDGET","LOCAL_COOLDOWN","SHARED_COOLDOWN"].includes(k);
 const allowed=["DRIVE_METADATA","DRIVE_ACL","DRIVE_LIST","DRIVE_CREATE","DRIVE_TAG","DRIVE_IDS","FETCH_GIT_CREATE_REF","FETCH_GIT_READ","FETCH_DOCS_WRITE","FETCH_DOCS_READ","FETCH_DRIVE_EXPORT","FETCH_DRIVE_METADATA"];
 return {providerStatus:!local&&allowed.includes(operation)?operation:null,retryAt:Number.isSafeInteger(e.retryAt)&&e.retryAt>0?e.retryAt:0};
}

function v6WorkspaceBootstrapDeferredReason(e){
 const k=NovelV5Budget.diagnostic(e).kind;
 return ["DAILY_RATE","RATE","DOWNLOAD_LIMIT","LOCAL_BUDGET","LOCAL_COOLDOWN","SHARED_COOLDOWN","HTTP_RATE","HTTP_RETRY_AFTER"].includes(k)?"WORKSPACE_BOOTSTRAP_DEFERRED_"+k:"WORKSPACE_BOOTSTRAP_DEFERRED_UNKNOWN";
}

function testV6WorkspaceBootstrap(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},C=v6NativeCanonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>Array.from(s).map(c=>c.charCodeAt(0)),clone=x=>JSON.parse(JSON.stringify(x));
 function fixture(){
  const F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",request={schema:1,writerId:"writer",ownerApproved:true,productionTarget:false,mode:"ISOLATED_VALIDATION_ONLY",runId:"test-123"},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:{rootId:"root",folderId:"transfer",journalFolderId:"journal"}}},base="a".repeat(40);
  const f={state:null,grant:null,evidence:null,ref:null,failBefore:false,objects:{root:{id:"root",mime:F,ownedByMe:true,shared:false,trashed:false}},calls:[],seq:0,trigger:false,current:true,ready:true,lose:null,existingPath:false,main:base};
  const objects=f.objects,meta=k=>objects[k]&&clone(objects[k]),children=p=>({complete:true,items:Object.values(objects).filter(x=>x.parents?.[0]===p).map(clone)}),mutate=(kind,fn)=>{f.calls.push(kind);if(f.failBefore){f.failBefore=false;throw Error("lost before mutation");}const r=fn();if(f.lose===kind){f.lose=null;throw Error("lost response");}return r;};
  const doc=k=>{const m=meta(k),text=m.text+"\n",d={documentId:k,revisionId:m.revision,tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{startIndex:1,endIndex:1+text.length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT"},elements:[{startIndex:1,endIndex:1+text.length,textRun:{content:text,textStyle:{}}}]}}]}}}]};return {meta:m,doc:d,bytes:encode(text)};};
  const io={current:()=>f.current,ready:()=>f.ready,noTriggers:()=>!f.trigger,meta,ownerOnly:k=>!!objects[k]&&!objects[k].shared,children,find:(p,n)=>({...children(p),items:children(p).items.filter(x=>x.name===n)}),allocateFolders:()=>["f1","f2","f3"],findReserved:k=>meta(k)||null,digestText:hash,digestBytes:bs=>hash(v6StrictUtf8(bs)),encode,nonce:()=>"01234567-89ab-cdef",mainHead:()=>f.main,pathAt:()=>f.existingPath?{blob:"x"}:null,gitRef:()=>clone(f.ref),createRef:(r,b)=>mutate("REF",()=>{f.ref={ref:"refs/heads/"+r,object:{type:"commit",sha:b}};return clone(f.ref);}),create:m=>mutate("CREATE",()=>{const id=m.id||"f4";if(objects[id])throw Error("duplicate ID");objects[id]={...clone(m),id,mime:m.mimeType,ownedByMe:true,shared:false,trashed:false,version:"1",canDownload:true,...(m.mimeType===DOC?{text:"",revision:"r1"}:{})};return {id};}),tag:(k,t)=>mutate("TAG",()=>{objects[k].appProperties=clone(t);objects[k].version="2";}),fill:(k,p)=>mutate("FILL",()=>{if(p.writeControl.requiredRevisionId!==objects[k].revision)throw Error("CAS");objects[k].text=p.requests[0].insertText.text;objects[k].revision="r2";objects[k].version="3";return {documentId:k,writeControl:{requiredRevisionId:"r2"}};}),readDocument:doc,readState:()=>clone(f.state),writeState:s=>{f.state=clone(s);},readGrant:()=>clone(f.grant),readEvidence:()=>clone(f.evidence),writeSeal:(g,e)=>mutate("SEAL",()=>{f.grant=clone(g);f.evidence=clone(e);})};
  f.step=()=>createV6WorkspaceBootstrap(io,request,cfg).step();f.advance=n=>{let r;for(let i=0;i<n;i++)r=f.step();return r;};f.io=io;f.request=request;f.cfg=cfg;return f;
 }
 const f=fixture();ok("pin does not mutate provider",f.step().status==="WORKSPACE_BOOTSTRAP_PINNED"&&f.calls.length===0);
 for(let i=0;i<4;i++)ok("create exact fixture object "+i,f.step().status==="WORKSPACE_BOOTSTRAP_CREATED"&&f.calls.length===i+1);
 ok("seal-tag exact document",f.step().status==="WORKSPACE_BOOTSTRAP_TAGGED");ok("revision-guarded seed",f.step().status==="WORKSPACE_BOOTSTRAP_FILLED");ok("create only validation ref",f.step().status==="WORKSPACE_BOOTSTRAP_REF_READY"&&f.ref.ref==="refs/heads/validation/novel-v6-workspace-test-123");
 ok("owner grant and creation evidence",f.step().status==="WORKSPACE_BOOTSTRAP_READY"&&f.grant.schema===2&&f.evidence.status==="CREATED_AND_READ_BACK"&&f.evidence.created[0].documentId===f.grant.fixtureDocumentIds[0]);
 const writes=f.calls.length;ok("idempotent completed bootstrap",f.step().status==="WORKSPACE_BOOTSTRAP_ALREADY_READY"&&f.calls.length===writes);
 for(const [kind,n,expected] of [["CREATE",1,"WORKSPACE_BOOTSTRAP_CREATED"],["TAG",5,"WORKSPACE_BOOTSTRAP_TAGGED"],["REF",7,"WORKSPACE_BOOTSTRAP_REF_READY"],["SEAL",8,"WORKSPACE_BOOTSTRAP_READY"]]){const x=fixture();x.advance(n);x.lose=kind;ok("lost "+kind+" response",fails(x.step));const calls=x.calls.length;ok("recover "+kind+" without duplicate create",x.step().status===expected&&(kind==="SEAL"?x.calls.length===calls+1:x.calls.length===calls));}
 const lostFolder=fixture();lostFolder.step();lostFolder.failBefore=true;ok("folder create lost before mutation",fails(lostFolder.step)&&!lostFolder.objects.f1);ok("reserved folder replays same ID",lostFolder.step().status==="WORKSPACE_BOOTSTRAP_CREATED"&&lostFolder.state.rows[0].id==="f1");
 const lostRef=fixture();lostRef.advance(7);lostRef.failBefore=true;ok("ref attempt lost before creation retains exact intent",fails(lostRef.step)&&lostRef.ref===null&&lostRef.state.pending.kind==="REF");
 const refBase=lostRef.state.base;lostRef.main="b".repeat(40);ok("pending absent ref safely retries pinned base once",lostRef.step().status==="WORKSPACE_BOOTSTRAP_REF_READY"&&lostRef.ref.object.sha===refBase&&lostRef.calls.filter(x=>x==="REF").length===2);
 const changedRef=fixture();changedRef.advance(7);changedRef.failBefore=true;fails(changedRef.step);changedRef.ref={ref:"refs/heads/validation/novel-v6-workspace-test-123",object:{type:"commit",sha:"b".repeat(40)}};ok("pending conflicting ref is never replaced",fails(changedRef.step)&&changedRef.calls.filter(x=>x==="REF").length===1);
 const changedPath=fixture();changedPath.advance(7);changedPath.failBefore=true;fails(changedPath.step);changedPath.existingPath=true;ok("pending ref with unexpected pinned path cannot retry",fails(changedPath.step)&&changedPath.calls.filter(x=>x==="REF").length===1);
 const pauseRef=fixture();pauseRef.advance(7);pauseRef.failBefore=true;fails(pauseRef.step);pauseRef.current=false;ok("pending ref with revoked authority cannot retry",fails(pauseRef.step)&&pauseRef.calls.filter(x=>x==="REF").length===1);
 const drift=fixture();drift.advance(7);drift.failBefore=true;fails(drift.step);const driftCalls=drift.calls.length,oldFilled=clone(drift.state.filled),oldPending=clone(drift.state.pending);drift.objects.f4.version="4";
 ok("settled synthetic metadata version reobserved without provider mutation",drift.step().status==="WORKSPACE_BOOTSTRAP_VERSION_REOBSERVED"&&drift.calls.length===driftCalls&&C(drift.state.pending)===C(oldPending)&&drift.state.filled.seedVersion===oldFilled.initialVersion&&drift.state.filled.initialRevisionId===oldFilled.initialRevisionId&&drift.state.filled.initialSha256===oldFilled.initialSha256&&drift.state.filled.initialVersion==="4");
 drift.objects.f4.version="5";ok("further monotonic same-revision observation retains original version",drift.step().status==="WORKSPACE_BOOTSTRAP_VERSION_REOBSERVED"&&drift.state.filled.seedVersion==="3"&&drift.state.filled.initialVersion==="5"&&drift.calls.length===driftCalls);
 ok("same checkpoint proceeds to ref and seals new observed baseline",drift.step().status==="WORKSPACE_BOOTSTRAP_REF_READY"&&drift.step().status==="WORKSPACE_BOOTSTRAP_READY"&&drift.evidence.created[0].initialVersion==="5"&&drift.evidence.created[0].seedVersion==="3"&&v6WorkspaceBootstrapGrantValid(hash,drift.request,drift.cfg,drift.state,drift.grant,drift.evidence));
 for(const [label,change] of [["revision",x=>{x.objects.f4.revision="foreign";}],["content",x=>{x.objects.f4.text="other";}],["ACL",x=>{x.objects.f4.shared=true;}],["tag",x=>{x.objects.f4.appProperties.novelV6WorkspaceFixture="bad";}],["rollback",x=>{x.objects.f4.version="2";}],["foreign pending",x=>{x.state.pending={kind:"FILL"};}],["unexpected evidence",x=>{x.evidence={};}]]){const x=fixture();x.advance(7);x.objects.f4.version="4";change(x);const before=C(x.state),n=x.calls.length;ok("synthetic version drift with "+label+" is held",fails(x.step)&&C(x.state)===before&&x.calls.length===n);}
 const lateDrift=fixture();lateDrift.advance(8);lateDrift.lose="SEAL";fails(lateDrift.step);lateDrift.objects.f4.version="4";ok("lost seal response cannot rewrite original evidence",fails(lateDrift.step)&&lateDrift.state.filled.initialVersion==="3");
 const lean=fixture();lean.advance(7);const lc={find:0,children:0,acl:0},find=lean.io.find,children=lean.io.children,acl=lean.io.ownerOnly;
 lean.io.find=(...a)=>{lc.find++;return find(...a);};lean.io.children=(...a)=>{lc.children++;return children(...a);};lean.io.ownerOnly=(...a)=>{lc.acl++;return acl(...a);};ok("complete bootstrap checks each parent and row ACL once before ref",lean.step().status==="WORKSPACE_BOOTSTRAP_REF_READY"&&C(lc)===C({find:1,children:3,acl:5}));
 const staleList=fixture();staleList.advance(7);const oldChildren=staleList.io.children;staleList.io.children=p=>{const x=oldChildren(p);if(p==="f2")x.items[0].appProperties.novelV6Writer="foreign";return x;};ok("complete listing fields independently checked",fails(staleList.step)&&!staleList.ref);
 const incomplete=fixture();incomplete.advance(7);incomplete.io.children=()=>({complete:false,items:[]});ok("incomplete full child list stops before ref",fails(incomplete.step)&&!incomplete.ref);
 for(const k of ["DAILY_RATE","RATE","LOCAL_COOLDOWN","HTTP_RATE"])ok("deferred cause bounded "+k,v6WorkspaceBootstrapDeferredReason({v6ProviderDiagnostic:{kind:k}})==="WORKSPACE_BOOTSTRAP_DEFERRED_"+k);
 ok("deferred provider detail never leaked",v6WorkspaceBootstrapDeferredReason({message:"secret",v6ProviderDiagnostic:{kind:"secret"}})==="WORKSPACE_BOOTSTRAP_DEFERRED_UNKNOWN");
 const deny=(message,git=true)=>v6WorkspaceBootstrapForbidden_({getContentText:()=>JSON.stringify(git?{message}:{error:{errors:[{reason:message}]}})},git);
 ok("distinguish GitHub PAT from integration rejection",deny("Resource not accessible by personal access token").suffix==="_PAT_DENIED"&&deny("Resource not accessible by integration").suffix==="_INTEGRATION_DENIED");
 ok("rules and workflows do not disclose paths",deny("Repository rule violations found for secret").suffix==="_REPO_RULES"&&deny("refusing to allow a token to create or update workflow secret").suffix==="_WORKFLOW_DENIED");
 ok("Google config and permissions classified separately",deny("accessNotConfigured",false).suffix==="_CONFIG"&&deny("insufficientPermissions",false).suffix==="_PERMISSION");
 ok("unknown responses not echoed",deny("SECRET").suffix===""&&deny("SECRET",false).suffix===""&&v6WorkspaceBootstrapForbidden_({getContentText:()=>"bad json"},true).suffix==="");
 ok("403 rate markers reuse the existing cooldown",deny("You have exceeded a secondary rate limit.").rate==="rateLimitExceeded"&&deny("dailyLimitExceeded",false).rate==="dailyLimitExceeded");
 ok("HTTP review records only the failing request",v6WorkspaceBootstrapPause({httpStatus:403},"FETCH_GIT_CREATE_REF").providerStatus==="FETCH_GIT_CREATE_REF"&&v6WorkspaceBootstrapPause({httpStatus:403},"SECRET").providerStatus===null&&!v6WorkspaceBootstrapPause(Error("state changed"),"FETCH_GIT_READ").providerStatus);
 let until=0,called=0,err;
 const budget=NovelV5Budget.create(()=>1000,()=>until,t=>{until=t;},{ms:5000,drive:2,fetch:2,blob:1});
 try{budget.call("fetch",()=>{called++;throw Error("Service invoked too many times for one day: urlfetch. private data");});}catch(ex){err=ex;}
 const info=v6WorkspaceBootstrapPause(err,"FETCH_DOCS_READ");
 ok("daily pause keeps exact retry time and bounded operation",info.retryAt===3601000&&until===info.retryAt&&info.providerStatus==="FETCH_DOCS_READ"&&!JSON.stringify(info).includes("private"));
 ok("unknown operation never exposed",v6WorkspaceBootstrapPause(err,"PRIVATE_STRING").providerStatus===null);
 let wait;try{budget.call("drive",()=>{called++;});}catch(ex){wait=ex;}
 ok("deferred budget cannot issue another call",called===1&&wait?.v5Deferred===true);
 const next=NovelV5Budget.create(()=>2000,()=>until,()=>{throw Error("unexpected cooldown reset");},{ms:5000,drive:2,fetch:2,blob:1});
 try{next.call("drive",()=>{called++;});}catch(ex){wait=ex;}
 const local=v6WorkspaceBootstrapPause(wait,"DRIVE_LIST");
 ok("stored cooldown does not blame a provider or move the timer",called===1&&local.providerStatus===null&&local.retryAt===until&&next.counts().drive===0);
 ok("ordinary errors carry no retry claim",Object.keys(v6WorkspaceBootstrapPause(Error("oops"),"DRIVE_ACL")).length===0);
 const lostDoc=fixture();lostDoc.advance(4);lostDoc.failBefore=true;ok("native create lost before mutation",fails(lostDoc.step));const nativeCalls=lostDoc.calls.length;ok("native create without receipt held not repeated",lostDoc.step().status==="WORKSPACE_BOOTSTRAP_UNCERTAIN_CREATE"&&lostDoc.calls.length===nativeCalls);
 const moved=fixture();moved.step();moved.failBefore=true;fails(moved.step);moved.objects.f1={id:"f1",name:"moved",parents:["else"],mime:"application/vnd.google-apps.folder"};ok("reserved folder moved cannot be recreated",fails(moved.step)&&moved.calls.length===1);
 const y=fixture();y.advance(6);y.lose="FILL";ok("lost Docs fill response recorded as uncertain",fails(y.step));const before=y.calls.length;ok("no blind reissue of uncertain Docs write",y.step().status==="WORKSPACE_BOOTSTRAP_UNCERTAIN_FILL"&&y.calls.length===before);
 const z=fixture();z.step();z.current=false;ok("changed authorization no mutations",fails(z.step)&&z.calls.length===0);
 const t=fixture();t.trigger=true;ok("active trigger refused",fails(t.step)&&t.calls.length===0);
 const m=fixture();m.existingPath=true;ok("existing git path refused",fails(m.step)&&m.calls.length===0);
 const a=fixture();a.objects.other={id:"other",name:"V6_WORKSPACE_FIXTURE_test-123",parents:["root"],mime:"application/vnd.google-apps.folder"};ok("preexisting folder never adopted",fails(a.step)&&a.calls.length===0);
 const b=fixture();b.advance(2);b.objects.f1.shared=true;ok("changed folder permission holds",fails(b.step)&&b.calls.length===1);
 const c=fixture();c.advance(5);c.objects.other={id:"other",name:"unexpected",parents:["f3"]};ok("unexpected fixture child prevents seed",fails(c.step)&&c.calls.length===4);
 const d=fixture();d.advance(7);d.objects.f4.text="external edit";ok("changed seed before ref holds",fails(d.step)&&!d.ref);
 const e=fixture();e.request.ownerApproved=false;ok("explicit owner approval required",fails(e.step)&&e.calls.length===0);
 const g=fixture();g.advance(7);g.ref={ref:"refs/heads/validation/novel-v6-workspace-test-123",object:{type:"commit",sha:"b".repeat(40)}};ok("preexisting validation ref never overwritten",fails(g.step)&&g.calls.filter(x=>x==="REF").length===0);
 const parent=fixture();parent.cfg.scheduleApproved=false;parent.advance(9);
 const props={},read=k=>props[k]??null,put=(k,x)=>{props[k]=JSON.stringify(x);},ctx0=v6WorkspaceFixtureContext(read,hash,"writer");
 put(ctx0.keys.request,parent.request);put("NOVEL_V6_RUNTIME_CONFIG",parent.cfg);put(ctx0.keys.state,parent.state);put(ctx0.keys.grant,parent.grant);put(ctx0.keys.evidence,parent.evidence);
 put(ctx0.keys.acceptance,{stage:12,pending:null,completed:Array(12).fill({})});
 const oldRaw=C(props),ctx=v6WorkspaceFixtureContext(read,hash,"writer",true),again=v6WorkspaceFixtureContext(read,hash,"writer",true);
 ok("recovery deterministic fixed names and independent property namespace",ctx.request.runId===again.request.runId&&ctx.request.runId!==parent.request.runId&&ctx.keys.state!==ctx0.keys.state&&ctx.keys.grant!==ctx0.keys.grant&&ctx.protectedIds.length===4&&ctx.current());
 const child=fixture();child.cfg.scheduleApproved=false;
 const ci={...child.io,parentPin:ctx.parentPin,protectedIds:ctx.protectedIds,allocateFolders:()=>["g1","g2","g3"],current:ctx.current,create:m=>{const id=m.id||"g4";if(child.objects[id])throw Error("duplicate child");child.objects[id]={...clone(m),id,mime:m.mimeType,ownedByMe:true,shared:false,trashed:false,version:"1",canDownload:true,...(m.mimeType=== "application/vnd.google-apps.document"?{text:"",revision:"r1"}:{})};return {id};}};
 const step=()=>createV6WorkspaceBootstrap(ci,ctx.request,child.cfg).step();for(let n=0;n<9;n++)step();
 ok("recovery reuses complete real bootstrap state machine with distinct IDs/ref",child.state.ready&&child.grant.binding.ref!==parent.grant.binding.ref&&v6WorkspaceBootstrapGrantValid(hash,ctx.request,child.cfg,child.state,child.grant,child.evidence,ctx.parentPin)&&C(props)===oldRaw);
 put(ctx0.keys.acceptance,{stage:12,pending:null,completed:Array(12).fill({}),privateMarker:"different"});const changed=v6WorkspaceFixtureContext(read,hash,"writer",true);
 ok("private parent changes cannot affect public fixture name or authorize existing child",changed.request.runId===ctx.request.runId&&changed.parentPin!==ctx.parentPin&&!v6WorkspaceBootstrapGrantValid(hash,changed.request,child.cfg,child.state,child.grant,child.evidence,changed.parentPin));
 put(ctx0.keys.acceptance,{stage:12,pending:null,completed:Array(12).fill({})});
 const collide=fixture();collide.cfg.scheduleApproved=false;ok("original reserved IDs cannot be reused by recovery",fails(()=>createV6WorkspaceBootstrap({...collide.io,protectedIds:ctx.protectedIds},ctx.request,collide.cfg).step())&&collide.calls.length===0);
 put(ctx0.keys.acceptance,{stage:12,pending:{unknown:true},completed:Array(12).fill({})});
 ok("unknown old mutation prevents recovery and invalidates live context",!ctx.current()&&fails(()=>v6WorkspaceFixtureContext(read,hash,"writer",true))&&fails(step));
 put(ctx0.keys.acceptance,{stage:12,pending:null,completed:Array(12).fill({})});put(ctx0.keys.witness,{receipts:Array(8).fill({preview:{}})});
 ok("complete old coverage cannot create another recovery",fails(()=>v6WorkspaceFixtureContext(read,hash,"writer",true)));
 const ac=v6WorkspaceFixtureContext(read,hash,"writer","AUTHOR");ok("author fixture uses distinct synthetic name and private namespace without touching completed original",ac.request.runId.startsWith("w4a-")&&ac.request.runId!==ctx.request.runId&&ac.keys.state!==ctx.keys.state&&ac.current());
 return tests;
}


// A single owner input, not individual folder/Docs IDs. The request can be
// present before the private installer starts; no runtime activation authority.
function v6WorkspaceBootstrapRequestValid(r,writer){
 return !!(r&&r.schema===1&&r.writerId===writer&&/^[A-Za-z0-9_-]{1,180}$/.test(writer||"")&&r.ownerApproved===true&&r.productionTarget===false&&r.mode==="ISOLATED_VALIDATION_ONLY"&&typeof r.runId==="string"&&/^[a-z0-9][a-z0-9-]{5,29}$/.test(r.runId)&&v6NativeCanonical(Object.keys(r).sort())===v6NativeCanonical(["mode","ownerApproved","productionTarget","runId","schema","writerId"].sort()));
}
function v6WorkspaceBootstrapVersionAdvances(a,b){
 const v=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 return v(a)&&v(b)&&a.padStart(40,"0")<b.padStart(40,"0");
}
function v6WorkspaceBootstrapFillReceiptValid(f,digest){
 return !!(f&&/^[0-9]{1,40}$/.test(f.initialVersion||"")&&typeof f.initialVersion==="string"&&typeof f.initialRevisionId==="string"&&f.initialRevisionId&&v6WorkspaceFixtureInitialIndex(f.initialSha256,digest)>=0&&(!Object.hasOwn(f,"seedVersion")||v6WorkspaceBootstrapVersionAdvances(f.seedVersion,f.initialVersion))&&Object.keys(f).every(k=>["initialVersion","initialRevisionId","initialSha256","seedVersion"].includes(k)));
}
// Match the grant to the completed creation checkpoint, not merely two
// independently editable properties. Revoking the owner request stops writes.
function v6WorkspaceBootstrapGrantValid(digest,r,cfg,s,g,e,parentPin){
 const C=v6NativeCanonical,w=cfg?.writerId;
 if(!v6WorkspaceBootstrapRequestValid(r,w)||cfg?.isolated!==true||cfg.enabled!==false||cfg.publicWritesEnabled!==false||s?.schema!==1||s.ready!==true||s.tagged!==true||s.refReady!==true||s.pending!==null||!s.filled||(parentPin!==undefined&&!/^[a-f0-9]{64}$/.test(parentPin)||s.pin!==digest(C({request:r,cfg,...(parentPin?{parentPin}:{})})))||!/^[a-f0-9-]{16,64}$/.test(s.nonce||"")||!/^[a-f0-9]{40}$/.test(s.base||"")||!Array.isArray(s.folderIds)||s.folderIds.length!==3||new Set(s.folderIds).size!==3||!Array.isArray(s.rows)||s.rows.length!==4||s.folderIds.some((x,i)=>x!==s.rows[i].id)||new Set(s.rows.map(x=>x.id)).size!==4||s.rows.some((x,i)=>x.index!==i||!/^[A-Za-z0-9_-]{1,180}$/.test(x.id||"")||x.key!==digest(C(["WORKSPACE_FIXTURE_CREATE",s.pin,s.nonce,i]))))return false;
 const name="V6-fixture-"+r.runId,path="小說/測試/"+name+".txt",layout=s.rows.slice(0,3).map((x,i)=>({id:x.id,name:["V6_WORKSPACE_FIXTURE_"+r.runId,"小說","測試"][i]})),fixtures=[{documentId:s.rows[3].id,name,path,profile:"DOC_TEXT_V1",mime:"text/plain",origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],seal=digest(C({layout,fixtures}));
 const binding={repository:"Secileya/Novel",mode:r.mode,productionTarget:false,writerId:w,rootId:s.rows[0].id,ref:"validation/novel-v6-workspace-"+r.runId,fixtureSeal:seal};
 const grant={schema:2,ownerApproved:true,writerId:w,mode:r.mode,productionTarget:false,binding,layout,fixtures,fixtureDocumentIds:[s.rows[3].id],activePath:path};
 if(C(g)!==C(grant)||!v6WorkspaceBootstrapFillReceiptValid(s.filled,digest))return false;
 const created=[{documentId:s.rows[3].id,name,parentId:s.rows[2].id,origin:"SYNTHETIC_BOOTSTRAP_ONLY",operationKey:s.rows[3].key,...s.filled}];
 return C(e)===C({schema:1,writerId:w,fixtureSeal:seal,status:"CREATED_AND_READ_BACK",created,seal:digest(C({writerId:w,fixtureSeal:seal,created}))});
}
function v6WorkspaceInitializeStep(io){
 const out=(status,extra={})=>({status,overall:"PARTIAL",activated:false,productionWritesAuthorized:false,...extra});
 if(!io.authorized()||!io.idle())return out("WORKSPACE_INITIALIZE_OWNER_SETUP_REQUIRED");
 const state=io.installState();
 // Reuse the existing resumable installer. It takes its own ScriptLock;
 // this dispatcher intentionally holds no lock and never resets state.
 if(state?.phase!=="READY"){
  if(!io.authorized()||!io.idle())return out("WORKSPACE_INITIALIZE_OWNER_SETUP_REQUIRED");
  return out("WORKSPACE_INITIALIZE_PRIVATE_STEP",{stage:"PRIVATE",step:io.installStep()});
 }
 if(!io.privateReady()||!io.authorized()||!io.idle())return out("WORKSPACE_INITIALIZE_PRIVATE_REVIEW");
 const step=io.bootstrapStep();
 return out(step.status==="WORKSPACE_BOOTSTRAP_READY"||step.status==="WORKSPACE_BOOTSTRAP_ALREADY_READY"?"WORKSPACE_INITIALIZE_READY_DISABLED":"WORKSPACE_INITIALIZE_FIXTURE_STEP",{stage:"FIXTURE",step});
}
// Final owner entrypoint, bounded, callable repeatedly. No triggers and no
// production migration. Existing install phase/fixture checkpoints are truth.
function novelV6WorkspaceInitializeStep(){
 const p=PropertiesService.getScriptProperties(),key="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",raw=p.getProperty(key),r=JSON.parse(raw||"null"),writer=ScriptApp.getScriptId(),read=k=>JSON.parse(p.getProperty(k)||"null"),S=NovelV5Store,C=S.canonical;
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,"0")).join("");
 function authorized(){return p.getProperty(key)===raw&&v6WorkspaceBootstrapRequestValid(r,writer)&&!!p.getProperty("NOVEL_V6_GITHUB_TOKEN");}
 function idle(){return !novelV5ActiveBudget_&&!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");}
 function privateReady(){
  try{const s=read("NOVEL_V6_INSTALL_STATE");if(s?.phase!=="READY")return false;v6InstallValidateState(S,s,writer,s.root,digest);const plan=v6InstallPlan(S,s,digest),cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG");
   return C(cfg)===C(plan.ready.config)&&C(inv)===C(plan.ready.inventory)&&C(read("NOVEL_V6_BOOTSTRAP_PROGRESS"))===C(plan.bp)&&C(read("NOVEL_V6_NATIVE_SETUP_PROGRESS"))===C(plan.np)&&C(read("NOVEL_V6_READING_SETUP_PROGRESS"))===C(plan.rp)&&["jobs","route","scope"].every(k=>C(read({jobs:"NOVEL_V6_RUNTIME_JOBS_BINDING",route:"NOVEL_V6_ROUTE_TABLE_BINDING",scope:"NOVEL_V6_SCOPE_POLICY_BINDING"}[k]))===C(plan.ready.controls[k]));
  }catch(_){return false;}
 }
 return v6WorkspaceInitializeStep({authorized,idle,installState:()=>read("NOVEL_V6_INSTALL_STATE"),privateReady,installStep:novelV6InstallPrivateStep,bootstrapStep:novelV6WorkspaceBootstrapStep});
}
function novelV6WorkspaceInitialize(){
 const start=Date.now(),advance=new Set(["INSTALL_LAYOUT_PROGRESS","INSTALL_LAYOUT_COMPLETE","INSTALL_CONFIGURED_BASE","INSTALL_CONFIGURED_NATIVE","INSTALL_CONFIGURED_READING","INSTALL_PRIVATE_READY_DISABLED","BOOTSTRAP_PROGRESS","BOOTSTRAP_PRIVATE_READY","NATIVE_SETUP_PROGRESS","NATIVE_SETUP_PRIVATE_READY","READING_SETUP_PROGRESS","READING_SETUP_PRIVATE_READY","WORKSPACE_BOOTSTRAP_PINNED","WORKSPACE_BOOTSTRAP_CREATED","WORKSPACE_BOOTSTRAP_TAGGED","WORKSPACE_BOOTSTRAP_FILLED","WORKSPACE_BOOTSTRAP_VERSION_REOBSERVED","WORKSPACE_BOOTSTRAP_REF_READY"]);
 let n=0,result;
 do{result=novelV6WorkspaceInitializeStep();n++;if(!advance.has(result.step?.status))break;}while(n<8&&Date.now()-start<60000);
 return {...result,stepsThisRun:n};
}
function testV6WorkspaceInitialize(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},C=v6NativeCanonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const f={authorized:true,idle:true,phase:"LAYOUT",privateReady:true,installCalls:0,bootstrapCalls:0},io={authorized:()=>f.authorized,idle:()=>f.idle,installState:()=>({phase:f.phase}),privateReady:()=>f.privateReady,installStep:()=>{f.installCalls++;return {status:"INSTALL_LAYOUT_PROGRESS"};},bootstrapStep:()=>{f.bootstrapCalls++;return {status:"WORKSPACE_BOOTSTRAP_READY"};}};
 ok("existing private initializer dispatched first",v6WorkspaceInitializeStep(io).stage==="PRIVATE"&&f.installCalls===1&&f.bootstrapCalls===0);
 f.phase="READY";f.privateReady=false;ok("unsealed private initialization blocks fixture",v6WorkspaceInitializeStep(io).status==="WORKSPACE_INITIALIZE_PRIVATE_REVIEW"&&f.bootstrapCalls===0);
 f.privateReady=true;ok("ready private installation advances to fixture",v6WorkspaceInitializeStep(io).status==="WORKSPACE_INITIALIZE_READY_DISABLED"&&f.bootstrapCalls===1);
 f.authorized=false;ok("owner revoke stops both phases",v6WorkspaceInitializeStep(io).status==="WORKSPACE_INITIALIZE_OWNER_SETUP_REQUIRED"&&f.bootstrapCalls===1);
 f.authorized=true;f.idle=false;ok("trigger blocks setup",v6WorkspaceInitializeStep(io).status==="WORKSPACE_INITIALIZE_OWNER_SETUP_REQUIRED");
 const r={schema:1,writerId:"writer",ownerApproved:true,productionTarget:false,mode:"ISOLATED_VALIDATION_ONLY",runId:"test-123"},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false},s={schema:1,ready:true,tagged:true,refReady:true,pending:null,pin:hash(C({request:r,cfg})),nonce:"01234567-89ab-cdef",base:"a".repeat(40),folderIds:["f0","f1","f2"],filled:{initialVersion:"3",initialRevisionId:"r2",initialSha256:hash(v6WorkspaceFixtureTexts()[0])}};
 s.rows=Array.from({length:4},(_,i)=>({id:"f"+i,index:i,key:hash(C(["WORKSPACE_FIXTURE_CREATE",s.pin,s.nonce,i]))}));
 const name="V6-fixture-test-123",path="小說/測試/"+name+".txt",layout=[{id:"f0",name:"V6_WORKSPACE_FIXTURE_test-123"},{id:"f1",name:"小說"},{id:"f2",name:"測試"}],fixtures=[{documentId:"f3",name,path,profile:"DOC_TEXT_V1",mime:"text/plain",origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],seal=hash(C({layout,fixtures})),binding={repository:"Secileya/Novel",mode:r.mode,productionTarget:false,writerId:r.writerId,rootId:"f0",ref:"validation/novel-v6-workspace-test-123",fixtureSeal:seal},g={schema:2,ownerApproved:true,writerId:r.writerId,mode:r.mode,productionTarget:false,binding,layout,fixtures,fixtureDocumentIds:["f3"],activePath:path},created=[{documentId:"f3",name,parentId:"f2",origin:"SYNTHETIC_BOOTSTRAP_ONLY",operationKey:s.rows[3].key,...s.filled}],e={schema:1,writerId:r.writerId,fixtureSeal:seal,status:"CREATED_AND_READ_BACK",created,seal:hash(C({writerId:r.writerId,fixtureSeal:seal,created}))},valid=(rr=r,cc=cfg,ss=s,gg=g,ee=e)=>v6WorkspaceBootstrapGrantValid(hash,rr,cc,ss,gg,ee);
 ok("exact checkpoint grant evidence seal",valid());
 ok("half-written seal cannot run",!valid(r,cfg,{...s,ready:false}));
 ok("owner request revoked cannot run",!valid({...r,ownerApproved:false}));
 ok("config changed cannot run",!valid(r,{...cfg,enabled:true}));
 ok("forged document grant cannot run",!valid(r,cfg,s,{...g,fixtureDocumentIds:["other"]}));
 ok("altered evidence cannot run",!valid(r,cfg,s,g,{...e,seal:"a".repeat(64)}));
 ok("creation intent mismatch cannot run",!valid(r,cfg,{...s,rows:s.rows.map((x,i)=>i===2?{...x,key:"a".repeat(64)}:x)}));
 ok("extra request data not accepted",!v6WorkspaceBootstrapRequestValid({...r,documentId:"external"},"writer"));
 return out;
}


// Explicit final-owner entrypoint, not invoked by the scheduler or install
// package. No manually supplied script/folder/document IDs. A revoked or
// incomplete prior run is held instead of being silently replaced.
function v6AuthorizeWorkspaceBootstrap(io){
 const C=v6NativeCanonical,out=status=>({status,activated:false,productionWritesAuthorized:false,overall:"PARTIAL"});
 if(!io.idle()||!io.tokenPresent()||!io.privateContext())return out("WORKSPACE_AUTHORIZATION_SETUP_REQUIRED");
 const writer=io.writer(),old=io.readRequest();
 if(old!==null)return out(v6WorkspaceBootstrapRequestValid(old,writer)?"WORKSPACE_AUTHORIZATION_ALREADY_RECORDED":"WORKSPACE_AUTHORIZATION_EXISTING_REQUEST_REVIEW");
 if(io.hasPriorFixture())return out("WORKSPACE_AUTHORIZATION_PRIOR_RUN_REVIEW");
 const r={schema:1,writerId:writer,mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,ownerApproved:true,runId:io.runId()};
 if(!v6WorkspaceBootstrapRequestValid(r,writer)||!io.idle()||!io.privateContext()||io.readRequest()!==null||io.hasPriorFixture())return out("WORKSPACE_AUTHORIZATION_CHANGED");
 io.writeRequest(r);
 if(C(io.readRequest())!==C(r))throw Error("WORKSPACE_AUTHORIZATION_READBACK");
 return out("WORKSPACE_AUTHORIZATION_RECORDED");
}
// The owner runs this only in the dedicated paused candidate script after
// supplying its repo token. All subsequent resumes use the same checkpoint.
function novelV6AuthorizeAndInitializeWorkspace(){
 const p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",writer=ScriptApp.getScriptId(),read=k=>JSON.parse(p.getProperty(k)||"null"),idle=()=>!novelV5ActiveBudget_&&!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 const out=status=>({status,overall:"PARTIAL",activated:false,productionWritesAuthorized:false});
 if(!idle())return out("WORKSPACE_AUTHORIZATION_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_AUTHORIZATION_BUSY");
 let auth;
 try{
  const privateContext=()=>{
   const st=read("NOVEL_V6_INSTALL_STATE"),cfg=read("NOVEL_V6_RUNTIME_CONFIG");
   if(!st)return !cfg&&v6InstallFreshPropertyNames(Object.keys(p.getProperties()),"NOVEL_V6_INSTALL_RETRY",true);
   if(st.writer!==writer||st.schema!==1||!["LAYOUT","BASE","NATIVE","READING","READY"].includes(st.phase)||p.getProperty("NOVEL_V6_PRIVATE_CONTROL_ACTIVE")||p.getProperty("NOVEL_V6_PRIVATE_CONTROL_PENDING"))return false;
   return !cfg&&st.phase==="LAYOUT"||cfg?.writerId===writer&&cfg.isolated===true&&cfg.enabled===false&&cfg.publicWritesEnabled===false&&cfg.scheduleApproved===false;
  };
  auth=v6AuthorizeWorkspaceBootstrap({idle,privateContext,tokenPresent:()=>!!p.getProperty("NOVEL_V6_GITHUB_TOKEN"),writer:()=>writer,readRequest:()=>read(K),writeRequest:r=>p.setProperty(K,JSON.stringify(r)),runId:()=>Utilities.getUuid().replace(/-/g,"").toLowerCase().slice(0,20),hasPriorFixture:()=>["NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE","NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE","NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER"].some(k=>p.getProperty(k)!==null)});
 }catch(e){return out("WORKSPACE_AUTHORIZATION_REVIEW_REQUIRED");}
 finally{lock.releaseLock();}
 if(!["WORKSPACE_AUTHORIZATION_RECORDED","WORKSPACE_AUTHORIZATION_ALREADY_RECORDED"].includes(auth.status))return auth;
 return {...novelV6WorkspaceInitialize(),authorization:auth.status};
}
function testV6AuthorizeWorkspaceBootstrap(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},f={request:null,prior:false,idle:true,token:true,privateContext:true,writes:0};
 const io={idle:()=>f.idle,tokenPresent:()=>f.token,privateContext:()=>f.privateContext,writer:()=>"writer",readRequest:()=>f.request,writeRequest:r=>{f.request=r;f.writes++;},runId:()=>"test-123",hasPriorFixture:()=>f.prior};
 ok("single explicit owner request persisted",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_RECORDED"&&f.writes===1&&v6WorkspaceBootstrapRequestValid(f.request,"writer"));
 ok("rerun retains same request",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_ALREADY_RECORDED"&&f.writes===1);
 f.request={...f.request,ownerApproved:false};ok("revocation not overwritten",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_EXISTING_REQUEST_REVIEW"&&f.writes===1);
 f.request=null;f.prior=true;ok("lost request with existing state not regenerated",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_PRIOR_RUN_REVIEW"&&f.writes===1);
 f.prior=false;f.token=false;ok("no token no authorization",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_SETUP_REQUIRED");
 f.token=true;f.privateContext=false;ok("production context refused",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_SETUP_REQUIRED");
 f.privateContext=true;f.idle=false;ok("active runtime refused",v6AuthorizeWorkspaceBootstrap(io).status==="WORKSPACE_AUTHORIZATION_SETUP_REQUIRED");
 return a;
}
