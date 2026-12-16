/* Dedicated new-project acceptance, separate from the literal fixture and
 * validation ref. No author files or public main mutation. The original
 * bootstrap grant is required and cannot be expanded by caller parameters.
 */
function v6WorkspaceNewProjectContract(request,cfg,grant,boot,digest,encode,db,structured=false){
 const C=v6NativeCanonical,run=request?.runId,root=cfg?.bindings?.transfer?.rootId;
 if(!v6WorkspaceBootstrapRequestValid(request,cfg?.writerId)||!boot?.ready||!grant?.binding||!/^[a-f0-9]{40}$/.test(boot.base||"")||!root)throw Error("WORKSPACE_NEW_PROJECT_BOOTSTRAP");
 const suffix=structured==="table"?"-table":structured==="lists"?"-lists":structured?"-structured":"",project="V6-new-project-"+run+suffix,rootName="V6_WORKSPACE_IMPORT_"+run+suffix,ref="validation/novel-v6-workspace-"+run+"-import"+suffix,prefix="小說/"+project+"/",texts=v6WorkspaceAcceptanceRichTexts(structured);
 // CRC-valid 1x1 RGBA white PNG (fixed synthetic bytes, no network image).
 const png=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,11,73,68,65,84,120,156,99,248,15,4,0,9,251,3,253,251,94,107,43,0,0,0,0,73,69,78,68,174,66,96,130];
 const slots=[
  {spec:{path:prefix+"V6-text.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},bytes:encode("V6 new project text\n")},
  {spec:{path:prefix+"V6-markdown.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"},bytes:encode(texts[0])},
  {spec:{path:prefix+"V6-image.png",profile:"RAW_BYTES",mime:"image/png"},bytes:png.map(x=>x>127?x-256:x)}
 ].map(x=>({...x,sha256:db(x.bytes),name:v6WorkspaceNewFileName(x.spec).name}));
 // A different valid 1x1 PNG is not necessary to test the raw hold gate;
 // use a fixed independent raw payload with exact image MIME bytes. This
 // second PNG has distinct content and a CRC-valid IDAT stream.
 const rawAlternate=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,96,96,96,248,15,0,1,4,1,0,95,229,195,75,0,0,0,0,73,69,78,68,174,66,96,130].map(x=>x>127?x-256:x);
 const alternate={bytes:rawAlternate,sha256:db(rawAlternate)},richTexts=texts.map(text=>({text,sha256:db(encode(text))}));
 const pin=digest(C({kind:structured==="table"?"V6_TABLE_PROJECT_V1":structured==="lists"?"V6_LIST_PROJECT_V1":structured?"V6_STRUCTURED_PROJECT_V1":"V6_NEW_PROJECT_V1",grant:grant.binding,base:boot.base,root,writer:cfg.writerId,rootName,project,ref,slots:slots.map(x=>({spec:x.spec,sha256:x.sha256})),alternate:alternate.sha256}));
 return {pin,root,rootName,project,ref,base:boot.base,writerId:cfg.writerId,slots,alternate,richTexts,structured};
}
function createV6WorkspaceNewProject(io,c){
 const C=v6NativeCanonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),same=(a,b)=>C(a)===C(b),clean=v6WorkspaceCleanObservation,F="application/vnd.google-apps.folder";
 const names=[c.rootName,"小說",c.project],out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 if(!H(c.pin)||!id(c.root)||!sha(c.base)||!id(c.writerId)||c.slots?.length!==3||!c.slots.every(x=>H(x.sha256)&&io.digestBytes(x.bytes)===x.sha256)||!H(c.alternate.sha256)||io.digestBytes(c.alternate.bytes)!==c.alternate.sha256)throw Error("WORKSPACE_NEW_PROJECT_CONTRACT");
 let s=io.readState();
 function guard(){if(io.valid()!==true)throw Error("WORKSPACE_NEW_PROJECT_SCOPE_CHANGED");}
 function save(x){guard();if(!same(io.readState(),s))throw Error("WORKSPACE_NEW_PROJECT_STATE_CHANGED");io.writeState(x);if(!same(io.readState(),x))throw Error("WORKSPACE_NEW_PROJECT_STATE_READBACK");s=x;}
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 function list(p,name){const q=name===undefined?io.children(p):io.find(p,name);if(!q||q.complete!==true||!Array.isArray(q.items)||new Set(q.items.map(x=>x.id)).size!==q.items.length)throw Error("WORKSPACE_NEW_PROJECT_LIST");return q.items;}
 const folderKey=i=>io.digestText(C(["NEW_PROJECT_FOLDER",c.pin,i,s.ids[i]])),parent=i=>i===0?c.root:s.ids[i-1];
 function exactFolder(m,i){return owner(m)&&m.id===s.ids[i]&&m.name===names[i]&&m.mime===F&&same(m.parents,[parent(i)])&&m.appProperties?.novelV6Writer===c.writerId&&m.appProperties?.novelV6WorkspaceNewProject===folderKey(i)&&io.ownerOnly(m.id)===true;}
 function exactFile(m,slot,row){
  const n=v6WorkspaceNewFileName(slot.spec);
  return owner(m)&&id(m.id)&&!s.ids.includes(m.id)&&m.name===n.name&&m.mime===n.mime&&same(m.parents,[s.ids[2]])&&m.appProperties?.novelV6Writer===c.writerId&&m.appProperties?.novelV6WorkspaceCreate===row.createKey&&m.appProperties?.novelV6WorkspaceSourceSha===slot.sha256&&io.ownerOnly(m.id)===true&&(!row.objectId||row.objectId===m.id);
 }
 function layout(){
  guard();if(!same(io.readState(),s))throw Error("WORKSPACE_NEW_PROJECT_STATE_CHANGED");const root=io.meta("root");if(!owner(root)||root.id!==c.root||root.mime!==F)throw Error("WORKSPACE_NEW_PROJECT_ROOT");
  for(let i=0;i<s.folders;i++){const q=list(parent(i),names[i]);if(q.length!==1||!exactFolder(io.meta(s.ids[i]),i)||q[0].id!==s.ids[i])throw Error("WORKSPACE_NEW_PROJECT_FOLDER_CHANGED");}
  for(let i=0;i<s.folders-1;i++){const q=list(s.ids[i]);if(q.length!==1||q[0].id!==s.ids[i+1])throw Error("WORKSPACE_NEW_PROJECT_FOLDER_EXTRA");}
  if(s.folders===3){
   const children=list(s.ids[2]),seen=new Set();
   for(const m of children){const i=c.slots.findIndex(x=>x.name===m.name),r=s.results[i]||(i===s.slot?s.seed:null);if(i<0||seen.has(i)||!r?.createKey||!exactFile(io.meta(m.id),c.slots[i],r))throw Error("WORKSPACE_NEW_PROJECT_FILE_SCOPE");seen.add(i);}
   for(let i=0;i<s.results.length;i++)if(s.results[i].objectId&&!seen.has(i))throw Error("WORKSPACE_NEW_PROJECT_FILE_MISSING");
  }
 }
 function verifyParent(p){guard();if(!same(io.readState(),s)||s?.folders!==3||p!==s.ids[2])return false;const root=io.meta("root");return owner(root)&&root.id===c.root&&root.mime===F&&s.ids.every((k,i)=>exactFolder(io.meta(k),i));}
 function refIs(r,commit){return r?.ref==="refs/heads/"+c.ref&&r.object?.type==="commit"&&r.object.sha===commit;}
 function binding(){return {repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:c.writerId,rootId:s.ids[0],ref:c.ref,fixtureSeal:c.pin};}
 function snapshot(sp){return io.observe(sp,binding(),s.ids[2]);}
 function currentSlot(){return c.slots[s.slot];}
 function checkedSource(o,slot){return o.g.state==="PRESENT"&&o.g.verified===true&&o.g.contentSha256===slot.sha256&&io.digestBytes(o.g.bytes)===slot.sha256;}
 function rowKey(b,sp){return io.digestText(C([b.writerId,b.rootId,b.ref,sp.path,sp.profile]));}
 function creationKey(b,sp,obs){return io.digestText(C([rowKey(b,sp),"G2D_CREATE_CANDIDATE",clean(obs.g),clean(obs.d)]));}
 function summary(){return s.results.map((x,i)=>({profile:c.slots[i].spec.profile,status:x.status,identityVerified:!!x.objectId,exact:x.status==="VERIFIED"}));}
 function step(){
  guard();const root=io.meta("root");if(!owner(root)||root.id!==c.root||root.mime!==F)throw Error("WORKSPACE_NEW_PROJECT_ROOT");
  if(!s){
   if(io.gitRef()!==null||list(c.root,c.rootName).length||c.slots.some(x=>io.pathAt(c.base,x.spec.path)!==null))throw Error("WORKSPACE_NEW_PROJECT_PREEXISTING");
   const ids=io.allocateFolders();if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||ids.some(x=>!id(x)||x===c.root||io.protectedId(x)))throw Error("WORKSPACE_NEW_PROJECT_IDS");
   save({schema:1,pin:c.pin,ids,folders:0,refIntent:false,refReady:false,head:c.base,slot:0,seed:null,results:[],rawHold:null,complete:false});return out("WORKSPACE_NEW_PROJECT_PINNED");
  }
  if(s.schema!==1||s.pin!==c.pin||!Array.isArray(s.ids)||s.ids.length!==3||new Set(s.ids).size!==3||s.ids.some(x=>!id(x)||x===c.root||io.protectedId(x))||!Number.isSafeInteger(s.folders)||s.folders<0||s.folders>3||typeof s.refIntent!=="boolean"||typeof s.refReady!=="boolean"||typeof s.complete!=="boolean"||s.refReady&&!s.refIntent||!Number.isSafeInteger(s.slot)||s.slot<0||s.slot>3||!Array.isArray(s.results)||s.results.length!==s.slot||s.results.some((r,i)=>!r||!H(r.createKey)||!["VERIFIED","REVIEW"].includes(r.status)||r.objectId!==null&&!id(r.objectId)||r.sourceSha256!==c.slots[i].sha256)||!sha(s.head))throw Error("WORKSPACE_NEW_PROJECT_STATE");
  layout();
  if(s.folders<3){
   const i=s.folders,p=parent(i),intent={objectId:s.ids[i],parentId:p,name:names[i],writerId:c.writerId,tag:"novelV6WorkspaceNewProject",key:folderKey(i)};
   v6WorkspaceEnsureFolder({current:()=>io.valid()===true&&same(io.readState(),s),parentCurrent:id=>id===p&&(i===0?io.meta("root")?.id===c.root&&owner(io.meta("root")):exactFolder(io.meta(p),i-1)),protectedId:io.protectedId,children:io.children,findId:io.findId,ownerOnly:io.ownerOnly,reserve:()=>io.reserve("FOLDER"),create:io.createFolder},intent);
   save({...s,folders:i+1});return out("WORKSPACE_NEW_PROJECT_FOLDER_VERIFIED",{folders:s.folders});
  }
  if(!s.refReady){
   const r=io.gitRef();
   if(!s.refIntent){if(r!==null)throw Error("WORKSPACE_NEW_PROJECT_REF_PREEXISTING");save({...s,refIntent:true});}
   if(r===null){io.reserve("REF");const a=io.createRef(c.base);if(!refIs(a,c.base))throw Error("WORKSPACE_NEW_PROJECT_REF_RESPONSE");}
   if(!refIs(io.gitRef(),c.base))throw Error("WORKSPACE_NEW_PROJECT_REF_READBACK");
   save({...s,refReady:true});return out("WORKSPACE_NEW_PROJECT_REF_READY");
  }
  const b=binding();
  if(s.complete){
   if(s.slot!==3||s.seed)throw Error("WORKSPACE_NEW_PROJECT_COMPLETE_STATE");
   if(!refIs(io.gitRef(),s.head))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"COMPLETED_REF_CHANGED"});
   for(let i=0;i<c.slots.length;i++){
    const slot=c.slots[i],r=s.results[i],o=snapshot(slot.spec),x=o.row?.lastExchange;
    if(i===1&&s.rich?.status==="VERIFIED"){if(io.verifyRich?.(b,slot.spec,s.ids[2],s.rich,o)!==true)return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"RICH_COMPLETED_EVIDENCE_CHANGED"});continue;}
    if(r.status==="VERIFIED"&&(o.d.id!==r.objectId||o.d.version!==r.version||o.d.contentSha256!==r.sourceSha256||o.g.contentSha256!==(i===2&&s.rawHold?c.alternate.sha256:r.sourceSha256)||x?.key!==r.createKey||x.creationProof?.createdObjectId!==r.objectId||!io.readReceipt(b,x)))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"COMPLETED_FILE_CHANGED"});
    if(i===2&&s.rawHold?.verified===true){const h=o.row?.rawReverseHold;if(!h||!same(h.drive,clean(o.d))||!same(h.git,clean(o.g))||!io.readReceipt(b,h)||io.verifyPreserved(b,h.key,o.d,o.g)?.verified!==true)return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"RAW_HOLD_EVIDENCE_CHANGED"});}
   }
   return out(s.results.every(r=>r.status==="VERIFIED")&&s.rawHold?.verified===true&&(!io.richStep||s.rich?.status==="VERIFIED")?"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED":"WORKSPACE_NEW_PROJECT_SCENARIO_PARTIAL",{results:summary(),richSameId:s.rich?.status||"NOT_EXECUTED",rawReverse:s.rawHold?.status||null,liveW4Passed:false});
  }
  if(s.slot===3){
   if(io.richStep&&!s.rich&&!s.rawHold){
    if(s.results[1].status!=="VERIFIED"||s.results[1].structure?.kind!==v6WorkspaceAcceptanceStructure(c.structured)){save({...s,rich:{status:"IMPORT_REVIEW"}});return out("WORKSPACE_NEW_PROJECT_RICH_IMPORT_HELD");}
    const r=io.richStep(b,c.slots[1].spec,s.ids[2],s.results[1],s.head);
    if(r.status==="WORKSPACE_ACCEPTANCE_RICH_SCENARIO_VERIFIED"){
     if(!r.final||r.final.id!==s.results[1].objectId||r.final.contentSha256!==c.richTexts[2].sha256||!sha(r.final.commit)||!H(r.final.stateSha256)||!refIs(io.gitRef(),r.final.commit))throw Error("WORKSPACE_NEW_PROJECT_RICH_RESULT");
     save({...s,head:r.final.commit,rich:{status:"VERIFIED",...r.final}});return out("WORKSPACE_NEW_PROJECT_RICH_VERIFIED");
    }
    return out(r.status.includes("REVIEW")||r.status.includes("REQUIRED")?"WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED":"WORKSPACE_NEW_PROJECT_RICH_STEP",{step:r.step||r.status,reason:r.reason||null,task:r.task||null,providerStatus:r.providerStatus||null,stage:r.stage??null});
   }
   if(s.results[2].status!=="VERIFIED"){save({...s,complete:true});return out("WORKSPACE_NEW_PROJECT_RAW_NOT_VERIFIED");}
   const slot=c.slots[2],o=snapshot(slot.spec);
   if(!s.rawHold){
    if(!refIs(io.gitRef(),s.head)||o.g.contentSha256!==slot.sha256||o.d.contentSha256!==slot.sha256||o.d.id!==s.results[2].objectId||o.d.version!==s.results[2].version||o.row?.pending||o.row?.prepared)throw Error("WORKSPACE_NEW_PROJECT_RAW_BASE");
    const intent={key:io.digestText(C(["RAW_HOLD_ACTOR",c.pin,s.head])),path:slot.spec.path,direction:"D2G",action:"D2G_UPDATE_CANDIDATE",source:{path:slot.spec.path,state:"PRESENT",contentSha256:c.alternate.sha256},destination:clean(o.g)};
    const send=io.prepareSeed(b,intent,c.alternate.bytes);io.reserve("SEED");save({...s,rawHold:{intent,status:"SEED_PENDING",verified:false}});send();return out("WORKSPACE_NEW_PROJECT_RAW_EDIT_DISPATCHED");
   }
   if(s.rawHold.status==="SEED_PENDING"){
    if(!io.verifySeed(b,s.rawHold.intent,clean(o.g))||o.g.contentSha256!==c.alternate.sha256||o.d.id!==s.results[2].objectId||o.d.version!==s.results[2].version||o.d.contentSha256!==slot.sha256)return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"RAW_SEED_UNCERTAIN"});
    save({...s,head:o.g.commit,rawHold:{...s.rawHold,status:"HOLD_PENDING"}});return out("WORKSPACE_NEW_PROJECT_RAW_EDIT_VERIFIED");
   }
   if(!refIs(io.gitRef(),s.head)||o.g.contentSha256!==c.alternate.sha256||o.d.id!==s.results[2].objectId||o.d.version!==s.results[2].version||o.d.contentSha256!==slot.sha256)return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"RAW_HOLD_SOURCE_CHANGED"});
   const r=o.row?.rawReverseHold;
   if(r?.kind==="RAW_REVERSE_HOLD"&&same(r.drive,clean(o.d))&&same(r.git,clean(o.g))&&io.readReceipt(b,r)&&io.verifyPreserved(b,r.key,o.d,o.g)?.verified===true){
    save({...s,rawHold:{...s.rawHold,status:"RAW_REVERSE_HELD_WITH_PRIVATE_VERSIONS",verified:true},complete:true});return out("WORKSPACE_NEW_PROJECT_RAW_HOLD_VERIFIED");
   }
   const x=io.run(b,slot.spec,s.ids[2]);return out("WORKSPACE_NEW_PROJECT_RAW_HOLD_STEP",{step:x.status,reason:x.reason||null});
  }
  const slot=currentSlot(),o=snapshot(slot.spec);
  if(!s.seed){
   if(!refIs(io.gitRef(),s.head)||o.g.state!=="ABSENT"||o.d.state!=="ABSENT"||o.row)throw Error("WORKSPACE_NEW_PROJECT_SEED_PREEXISTING");
   const intent={key:io.digestText(C(["NEW_PROJECT_SEED",c.pin,s.slot,s.head])),path:slot.spec.path,direction:"D2G",action:"D2G_CREATE_CANDIDATE",source:{path:slot.spec.path,state:"PRESENT",contentSha256:slot.sha256},destination:clean(o.g)};
   const send=io.prepareSeed(b,intent,slot.bytes);io.reserve("SEED");save({...s,seed:{intent,status:"SEED_PENDING",createKey:null}});send();return out("WORKSPACE_NEW_PROJECT_SEED_DISPATCHED",{slot:s.slot});
  }
  if(s.seed.status==="SEED_PENDING"){
   if(o.d.state!=="ABSENT"||o.row||!checkedSource(o,slot)||!io.verifySeed(b,s.seed.intent,clean(o.g)))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"SEED_DISPATCH_UNCERTAIN",slot:s.slot});
   const key=creationKey(b,slot.spec,o);save({...s,head:o.g.commit,seed:{...s.seed,status:"IMPORT_PENDING",createKey:key,source:clean(o.g),destination:clean(o.d)}});return out("WORKSPACE_NEW_PROJECT_SEED_VERIFIED",{slot:s.slot});
  }
  if(s.seed.status!=="IMPORT_PENDING"||!H(s.seed.createKey)||!refIs(io.gitRef(),s.head)||!checkedSource(o,slot)||!same(clean(o.g),s.seed.source))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"IMPORT_SOURCE_CHANGED",slot:s.slot});
  const r=o.row?.lastExchange;
  if(r?.kind==="EXCHANGE_READBACK"&&r.direction==="G2D"&&r.action==="G2D_CREATE_CANDIDATE"&&r.key===s.seed.createKey&&same(r.source,s.seed.source)&&same(r.previousDestination,s.seed.destination)&&same(r.destination,clean(o.d))&&r.creationProof?.createdObjectId===o.d.id&&io.readReceipt(b,r)){
   save({...s,slot:s.slot+1,seed:null,results:[...s.results,{status:"VERIFIED",createKey:r.key,objectId:o.d.id,version:o.d.version,sourceSha256:slot.sha256,structure:r.creationProof.structure||null}]});return out("WORKSPACE_NEW_PROJECT_IMPORT_VERIFIED",{slot:s.slot-1});
  }
  const i=o.row?.prepared||o.row?.pending;
  if(i&&(i.key!==s.seed.createKey||i.action!=="G2D_CREATE_CANDIDATE"||!same(i.source,s.seed.source)||!same(i.destination,s.seed.destination))||!i&&o.d.state!=="ABSENT")return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"IMPORT_IDENTITY_CHANGED",slot:s.slot});
  const x=io.run(b,slot.spec,s.ids[2]);
  // A normalized conversion or unavailable import is a held individual slot.
  // Keep the pinned Git source and any new tagged object; no deletion.
  if(x.status==="HOLD"&&["DISPATCH_UNCERTAIN_NO_RETRY","DRIVE_CREATE_ADMISSION_REQUIRED","SYNTHETIC_QUEUE_ADMISSION_REQUIRED"].includes(x.reason)){
   const z=snapshot(slot.spec);
   if(!same(clean(z.g),s.seed.source))throw Error("WORKSPACE_NEW_PROJECT_IMPORT_CHANGED");
   const objectId=z.d.state==="PRESENT"?z.d.id:null;
   save({...s,slot:s.slot+1,seed:null,results:[...s.results,{status:"REVIEW",createKey:s.seed.createKey,objectId,version:z.d.version||null,sourceSha256:slot.sha256,reason:x.reason}]});return out("WORKSPACE_NEW_PROJECT_IMPORT_HELD",{slot:s.slot-1,reason:x.reason});
  }
  return out("WORKSPACE_NEW_PROJECT_IMPORT_STEP",{slot:s.slot,step:x.status,reason:x.reason||null});
 }
 return {step,layout,verifyParent,binding:()=>{if(!s||s.folders!==3)throw Error("WORKSPACE_NEW_PROJECT_LAYOUT_NOT_READY");return binding();}};
}


// Candidate GAS entrypoint. Uses only the sealed original owner request and
// derives one separate root, project, branch and three fixed synthetic slots.
// No caller-supplied paths, IDs, bytes, or production permissions.
function novelV6WorkspaceNewProjectStep(){return novelV6WorkspaceNewProjectRun_(false);}
function novelV6WorkspaceStructuredProjectStep(){return novelV6WorkspaceNewProjectRun_(true);}
function novelV6WorkspaceListProjectStep(){return novelV6WorkspaceNewProjectRun_("lists");}
function novelV6WorkspaceTableProjectStep(){return novelV6WorkspaceNewProjectRun_("table");}
function novelV6WorkspaceNewProjectRun_(structured,reviewOnly=false){
 const p=PropertiesService.getScriptProperties(),K=structured==="table"?"NOVEL_V6_WORKSPACE_TABLE_PROJECT_STATE":structured==="lists"?"NOVEL_V6_WORKSPACE_LIST_PROJECT_STATE":structured?"NOVEL_V6_WORKSPACE_STRUCTURED_PROJECT_STATE":"NOVEL_V6_WORKSPACE_NEW_PROJECT_STATE",RK=structured==="table"?"NOVEL_V6_WORKSPACE_TABLE_RICH_STATE":structured==="lists"?"NOVEL_V6_WORKSPACE_LIST_RICH_STATE":structured?"NOVEL_V6_WORKSPACE_STRUCTURED_RICH_STATE":"NOVEL_V6_WORKSPACE_NEW_PROJECT_RICH_STATE",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",C="NOVEL_V6_RUNTIME_CONFIG",R="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",B="NOVEL_V6_WORKSPACE_BOOTSTRAP_STATE",E="NOVEL_V6_WORKSPACE_BOOTSTRAP_EVIDENCE",I="NOVEL_RULE_INVENTORY_CONFIG",N="NOVEL_V6_NATIVE_SETUP_PROGRESS",T="NOVEL_V6_GITHUB_TOKEN",writer=ScriptApp.getScriptId(),raw=p.getProperty(G),cfgRaw=p.getProperty(C),reqRaw=p.getProperty(R),bootRaw=p.getProperty(B),evRaw=p.getProperty(E),invRaw=p.getProperty(I),nativeRaw=p.getProperty(N),token=p.getProperty(T),read=k=>JSON.parse(p.getProperty(k)||"null"),S=NovelV5Store,canon=S.canonical;
 const out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 if(!raw||!cfgRaw||!reqRaw||!bootRaw||!evRaw||!token||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)return out("WORKSPACE_NEW_PROJECT_OWNER_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_NEW_PROJECT_BUSY");
 const retry="NOVEL_V6_WORKSPACE_NEW_PROJECT_RETRY",start=Date.now(),budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>{if(!reviewOnly)p.setProperty(retry,String(v));},{ms:110000,fetch:260,drive:260,blob:120});
 let held=true;novelV5ActiveBudget_=budget;
 try{
  const cfg=JSON.parse(cfgRaw),request=JSON.parse(reqRaw),boot=JSON.parse(bootRaw),grant=JSON.parse(raw),ev=JSON.parse(evRaw),inv=JSON.parse(invRaw||"null"),setup=JSON.parse(nativeRaw||"null"),t=cfg?.bindings?.transfer;
  const f=novelV6WorkspaceFixtureDriveIO_(budget,p,raw,cfgRaw,grant.binding),digest=f.digestText,db=f.digestBytes,encode=f.encode;
  if(cfg.writerId!==writer||!v6WorkspaceBootstrapGrantValid(digest,request,cfg,boot,grant,ev)||!f.current()||!f.noTriggers())return out("WORKSPACE_NEW_PROJECT_BOOTSTRAP_REQUIRED");
  const bind=validateV6NativeBindings(cfg,inv,[],writer),n=bind.native,e=bind.evidence;
  if(setup?.schema!==1||setup.next!==4||canon(setup.bindings)!==canon(bind)||t?.allowInitialize!==false)return out("WORKSPACE_NEW_PROJECT_PRIVATE_SETUP_REQUIRED");
  const originalScope=createV6WorkspaceFixtureFence(f,grant.binding,grant,cfg),contract=v6WorkspaceNewProjectContract(request,cfg,grant,boot,digest,encode,db,structured),protectedIds=new Set([contract.root,...grant.layout.map(x=>x.id),...grant.fixtureDocumentIds]);
  function collect(o){if(!o||typeof o!=="object")return;for(const [k,v] of Object.entries(o)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")collect(v);}}collect(cfg);
  const valid=()=>held&&f.current()&&f.noTriggers()&&p.getProperty(T)===token&&p.getProperty(I)===invRaw&&p.getProperty(N)===nativeRaw&&p.getProperty(R)===reqRaw&&p.getProperty(B)===bootRaw&&p.getProperty(E)===evRaw;
  if([n,e,t].some(x=>x.allowInitialize!==false||!originalScope.privateFolder(x.folderId)||!originalScope.privateFolder(x.journalFolderId)))return out("WORKSPACE_NEW_PROJECT_PRIVATE_SETUP_REQUIRED");
  const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),guard=()=>{if(!valid())throw Error("WORKSPACE_NEW_PROJECT_SCOPE_CHANGED");},call=fn=>{guard();return budget.call("drive",fn);},gitHost="https://api.github.com/repos/Secileya/Novel",driveHost="https://www.googleapis.com/drive/v3/",docsHost="https://docs.googleapis.com/v1/documents/";
  const fields="id,name,mimeType,version,size,sha256Checksum,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)",normalize=m=>({...m,mime:m.mimeType,version:typeof m.version==="string"?m.version:Number.isSafeInteger(m.version)?String(m.version):null,canDownload:m.capabilities?.canDownload===true});
  function http(host,path,method="get",body,missing=false){
   guard();if(reviewOnly&&method!=="get")throw Error("WORKSPACE_W4_REVIEW_WRITE_DENIED");const isGit=host===gitHost,headers={Authorization:"Bearer "+(isGit?token:ScriptApp.getOAuthToken()),Accept:isGit?"application/vnd.github+json":"application/json"};
   if(isGit)headers["X-GitHub-Api-Version"]="2022-11-28";
   const opts={method,headers,muteHttpExceptions:true,followRedirects:false};if(body!==undefined){opts.contentType="application/json";opts.payload=JSON.stringify(body);}
   const r=budget.call("fetch",()=>UrlFetchApp.fetch(host+path,opts)),status=r.getResponseCode();
   if(status===404&&missing)return null;budget.http(status,r.getAllHeaders());
   if(status!==200&&status!==201)throw Error("WORKSPACE_NEW_PROJECT_HTTP_"+status);
   if(r.getContent().length>16*1024*1024)throw Error("WORKSPACE_NEW_PROJECT_RESPONSE_LIMIT");return JSON.parse(r.getContentText());
  }
  function find(parent,name){
   if(!id(parent)||![contract.rootName,"小說",contract.project].includes(name))throw Error("WORKSPACE_NEW_PROJECT_FIND_SCOPE");
   let next=null,seen=new Set(),items=[];
   for(let i=0;i<4;i++){const x=call(()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false and name='"+name+"'",spaces:"drive",corpora:"user",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:100,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(next?{pageToken:next}:{})}));if(x.incompleteSearch||!Array.isArray(x.files))return {complete:false,items};items.push(...x.files.map(normalize));if(!x.nextPageToken)return {complete:true,items};if(seen.has(x.nextPageToken))return {complete:false,items};seen.add(x.nextPageToken);next=x.nextPageToken;}
   return {complete:false,items};
  }
  function findId(k){if(!id(k))throw Error("WORKSPACE_NEW_PROJECT_ID");const x=http(driveHost,"files/"+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),"get",undefined,true);return x?normalize(x):null;}
  const richActive=st=>st?.slot===3&&!st.complete&&!st.rich&&!st.rawHold&&st.results?.[1]?.status==="VERIFIED"&&st.results[1].structure?.kind===v6WorkspaceAcceptanceStructure(structured);
  const activeSlot=st=>st.slot===3?contract.slots[richActive(st)?1:2]:contract.slots[st.slot];
  const allowedPath=x=>contract.slots.some(z=>z.spec.path===x),allowedBytes=(sp,h)=>contract.slots.some(z=>z.spec.path===sp.path&&canon(z.spec)===canon(sp)&&(z.sha256===h||z.spec.profile==="RAW_BYTES"&&h===contract.alternate.sha256||z.spec.profile==="DOC_MARKDOWN_V1"&&contract.richTexts.some(x=>x.sha256===h))),allowedDigest=h=>contract.slots.some(z=>z.sha256===h)||h===contract.alternate.sha256||contract.richTexts.some(x=>x.sha256===h);
  const get=v6ImmutableGitReadCache(path=>{if(path!=="/git/ref/heads/"+contract.ref&&!/^\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(path))throw Error("WORKSPACE_NEW_PROJECT_GIT_GET");return http(gitHost,path);});
  const gitBlob=bs=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bs.length+"\0").getBytes().concat(Array.from(bs))).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
  const git=createV6PinnedGit({repository:"Secileya/Novel",branch:contract.ref,maxBytes:4096,get,gitBytes:k=>{const r=get("/git/blobs/"+k);if(r.sha!==k||r.encoding!=="base64"||typeof r.content!=="string")throw Error("WORKSPACE_NEW_PROJECT_GIT_BLOB");return Utilities.base64Decode(r.content.replace(/\s/g,""));},gitBlob,digestBytes:db,reserve:()=>budget.reserve({fetch:1},1000)});
  let controller;
  function layout(){controller.layout();}
  function gitRef(){return http(gitHost,"/git/ref/heads/"+contract.ref,"get",undefined,true);}
  function post(path,v){
   guard();const st=read(K);if(st?.folders!==3||!st.refReady)throw Error("WORKSPACE_NEW_PROJECT_GIT_POST_SCOPE");
   if(path==="/git/blobs"){if(v.encoding!=="base64"||typeof v.content!=="string"||v.content.length>6000||!allowedDigest(db(Utilities.base64Decode(v.content))))throw Error("WORKSPACE_NEW_PROJECT_GIT_BYTES");}
   else if(path==="/git/trees"){const target=activeSlot(st);if(!target||v.tree?.length!==1||v.tree[0].path!==target.spec.path||!allowedPath(v.tree[0].path)||v.tree[0].type!=="blob"||v.tree[0].mode!=="100644"||!sha(v.tree[0].sha)||!sha(v.base_tree))throw Error("WORKSPACE_NEW_PROJECT_GIT_TREE");}
   else if(path==="/git/commits"){if(!/^V6 isolated exchange [a-f0-9]{64}$/.test(v.message)||v.parents?.length!==1||!sha(v.parents[0])||!sha(v.tree))throw Error("WORKSPACE_NEW_PROJECT_GIT_COMMIT");}
   else throw Error("WORKSPACE_NEW_PROJECT_GIT_POST");
   return http(gitHost,path,"post",v);
  }
  function patch(path,v){
   layout();const st=read(K),rs=read(RK),rich=richActive(st),intent=rich?(rs?.stage===0?rs.pending?.plan?.intent:rs?.stage===4?cache?.pendingUnderLock():null):st.slot===3?st.rawHold?.intent:st.seed?.intent;
   if(path!=="/git/refs/heads/"+contract.ref||v.force!==false||!sha(v.sha)||!intent||intent.path!==activeSlot(st)?.spec.path||intent.direction!=="D2G"||!(rich||st.seed?.status==="SEED_PENDING"||st.rawHold?.status==="SEED_PENDING"))throw Error("WORKSPACE_NEW_PROJECT_GIT_REF");
   const c=get("/git/commits/"+v.sha);
   if(c?.message?.trim()!=="V6 isolated exchange "+intent.key||c.parents?.length!==1||c.parents[0].sha!==intent.destination.commit)throw Error("WORKSPACE_NEW_PROJECT_GIT_INTENT");
   return http(gitHost,path,"patch",v);
  }
  const gitWriter={git,get,post,patch,allowedPath,base64:bs=>Utilities.base64Encode(bs),digestBytes:db,maxBytes:4096,checkIsolation:b=>valid()&&b?.ref===contract.ref&&b.writerId===writer&&b.rootId===read(K)?.ids?.[0]};
  function createFolder(meta){
   guard();const st=read(K),i=st?.folders,names=[contract.rootName,"小說",contract.project],parent=i===0?contract.root:st.ids[i-1],key=digest(canon(["NEW_PROJECT_FOLDER",contract.pin,i,st.ids[i]]));
   if(![0,1,2].includes(i)||meta.id!==st.ids[i]||protectedIds.has(meta.id)||meta.name!==names[i]||meta.mimeType!=="application/vnd.google-apps.folder"||canon(meta.parents)!==canon([parent])||canon(meta.appProperties)!==canon({novelV6Writer:writer,novelV6WorkspaceNewProject:key})||findId(meta.id)!==null||find(parent,meta.name).items.length)throw Error("WORKSPACE_NEW_PROJECT_FOLDER_SCOPE");
   return call(()=>Drive.Files.create(meta,null,{fields:"id"}));
  }
  function createRef(base){const st=read(K);if(st?.refIntent!==true||st.refReady||st.folders!==3||base!==contract.base||gitRef()!==null)throw Error("WORKSPACE_NEW_PROJECT_REF_SCOPE");layout();return http(gitHost,"/git/refs","post",{ref:"refs/heads/"+contract.ref,sha:base});}
  function createMedia(meta,bs,sourceMime,sourceName){
   layout();const st=read(K),slot=contract.slots[st.slot],n=slot&&v6WorkspaceNewFileName(slot.spec),key=st.seed?.createKey;
   if(!slot||st.seed?.status!=="IMPORT_PENDING"||!hash(key)||!n||meta.name!==n.name||meta.mimeType!==n.mime||sourceMime!==n.sourceMime||sourceName!==n.sourceName||canon(meta.parents)!==canon([st.ids[2]])||canon(meta.appProperties)!==canon({novelV6Writer:writer,novelV6WorkspaceCreate:key,novelV6WorkspaceSourceSha:slot.sha256})||db(bs)!==slot.sha256||n.native&&meta.id!==undefined||!n.native&&(!id(meta.id)||protectedIds.has(meta.id)||findId(meta.id)!==null))throw Error("WORKSPACE_NEW_PROJECT_MEDIA_SCOPE");
   const names=[n.name,n.sourceName],q=f.list(st.ids[2]);if(!q.complete||q.items.some(x=>names.includes(x.name)))throw Error("WORKSPACE_NEW_PROJECT_MEDIA_COLLISION");
   return call(()=>Drive.Files.create(meta,Utilities.newBlob(bs,sourceMime,sourceName),{fields:"id"}));
  }
  function document(k){
   const st=read(K),m=f.meta(k),existing=st.results?.[1],richDoc=existing?.status==="VERIFIED"&&k===existing.objectId,slot=richDoc?contract.slots[1]:contract.slots[st.slot],key=richDoc?existing.createKey:st.seed?.createKey;
   if(!controller.verifyParent(st.ids[2])||!slot||slot.spec.profile==="RAW_BYTES"||!id(k)||!m||m.id!==k||m.name!==slot.name||m.mime!=="application/vnd.google-apps.document"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canon(m.parents)!==canon([st.ids[2]])||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6WorkspaceSourceSha!==slot.sha256||m.appProperties?.novelV6WorkspaceCreate!==key||!f.ownerOnly(k))throw Error("WORKSPACE_NEW_PROJECT_DOC_SCOPE");
   const d=http(docsHost,encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),z=f.meta(k);if(d.documentId!==k||canon(m)!==canon(z)||!f.ownerOnly(k))throw Error("WORKSPACE_NEW_PROJECT_DOC_RACE");return d;
  }
  function privateDocument(k,q){
   const st=read(K),r=st.results?.[1],m=f.meta(k),key=digest(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,q.sourceId,q.sourceVersion]));
   if(!richActive(st)||!r||q.sourceId!==r.objectId||q.folderId!==n.folderId||q.writerId!==writer||q.key!==key||!id(k)||protectedIds.has(k)||k===r.objectId||!originalScope.privateFolder(n.folderId)||!m||m.id!==k||m.version!==q.copyVersion||m.mime!=="application/vnd.google-apps.document"||m.name!=="V6_NATIVE_"+key||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canon(m.parents)!==canon([n.folderId])||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Native!==key||!f.ownerOnly(k))throw Error("WORKSPACE_NEW_PROJECT_PRIVATE_DOC_SCOPE");
   const d=http(docsHost,encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE");if(d.documentId!==k||canon(f.meta(k))!==canon(m)||!f.ownerOnly(k))throw Error("WORKSPACE_NEW_PROJECT_PRIVATE_DOC_CHANGED");return d;
  }
  const importFormats=()=>call(()=>Drive.About.get({fields:"importFormats"})).importFormats;
  let cache=null;
  function context(b,sp,parent){
   if(!valid()||b.ref!==contract.ref||!allowedPath(sp.path)||parent!==read(K)?.ids?.[2])throw Error("WORKSPACE_NEW_PROJECT_CONTEXT");
   if(cache?.key===sp.path)return cache;
   const storage=id=>({...(reviewOnly?v6WorkspaceW4ReadOnlyIO(novelV5PrivateIO_(id,writer)):novelV5PrivateIO_(id,writer)),lock:fn=>{if(!valid()||!originalScope.privateFolder(id))throw Error("WORKSPACE_NEW_PROJECT_JOURNAL_SCOPE");return fn();}}),ts=storage(t.journalFolderId),ns=storage(n.journalFolderId),es=storage(e.journalFolderId),j=buildV6WorkspaceExchangeJournal(S,ts,b,structured==="table"?"v6_workspace_table_test":structured==="lists"?"v6_workspace_lists_test":structured?"v6_workspace_structured_test":"v6_workspace_create_test"),nj=buildV6NativeJournal(S,ns,n),ej=buildV6NativeEvidenceJournal(S,es,e),tj=buildV6TransferJournal(S,ts,t);
   let pinned=null;
   const control={read:(k,target)=>{if(!valid()||!richActive(read(K))||sp.profile!=="DOC_MARKDOWN_V1"||!pinned||k!==pinned.id||k!==read(K).results[1].objectId||![n,e,t].some(x=>canon(x)===canon(target))||!currentDrive(pinned,sp))return null;return {privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:parent};}},privateIO=novelV6GasPrivateIO_(control,j,budget),transferIO=novelV6GasPrivateIO_(control,tj,budget);
   const scope=(binding,spec)=>valid()&&canon(binding)===canon(b)&&canon(spec)===canon(sp)&&controller.verifyParent(parent);
   const reader=createV6WorkspaceReadBridge({git,placement:{verifyReadParent:path=>{if(path!==sp.path||!scope(b,sp))throw Error("WORKSPACE_NEW_PROJECT_READ_PARENT");return parent;},childrenByNames:(id,names)=>{if(id!==parent)throw Error("WORKSPACE_NEW_PROJECT_LIST_PARENT");const r=f.list(parent);return {...r,items:r.items.filter(x=>names.includes(x.name))};}},privateIO,digestBytes:db,maxBytes:4096,isDerived:k=>{const x=f.meta(k),st=read(K),i=contract.slots.findIndex(z=>z.spec.path===sp.path),r=st.results[i]||(st.slot===i?st.seed:null);return !r?.createKey||x.appProperties?.novelV6WorkspaceCreate!==r.createKey||x.appProperties?.novelV6Writer!==writer;}});
   const readDrive=()=>{const d=reader.drive(sp);if(richActive(read(K))&&sp.profile==="DOC_MARKDOWN_V1"&&(d.state!=="PRESENT"||d.id!==read(K).results[1].objectId||!allowedBytes(sp,d.contentSha256)))throw Error("WORKSPACE_NEW_PROJECT_NON_SYNTHETIC_DRIVE");return d;},readGit=()=>{const o=reader.git(sp);if(o.state==="PRESENT"&&!allowedBytes(sp,o.contentSha256))throw Error("WORKSPACE_NEW_PROJECT_NON_SYNTHETIC_GIT");return o;},key=digest(canon([b.writerId,b.rootId,b.ref,sp.path,sp.profile])),observe=()=>{const o={d:readDrive(),g:readGit(),row:j.lock(()=>j.get(key))};if(richActive(read(K))&&sp.profile==="DOC_MARKDOWN_V1")pinned=v6WorkspaceCleanObservation(o.d);return o;},preserve=createV6WorkspacePrivateVersions(S,{...privateIO,held:()=>held},t,j);
   function currentDrive(o,spec){const st=read(K),m=f.meta(o.id),r=st.results?.[1];return scope(b,spec)&&r?.status==="VERIFIED"&&o.id===r.objectId&&m?.id===o.id&&m.version===o.version&&m.mime==="application/vnd.google-apps.document"&&m.name===contract.slots[1].name&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&canon(m.parents)===canon([parent])&&m.appProperties?.novelV6WorkspaceCreate===r.createKey&&m.appProperties?.novelV6Writer===writer&&f.ownerOnly(o.id);}
   const witness=createV6WorkspaceNativeWitness(S,{...privateIO,held:()=>held,ownerOnly:privateIO.privateOwnerOnly,document,privateDocument,current:currentDrive,readDrive,nativeStorage:ns,evidenceStorage:es,transferStorage:ts},{native:n,evidence:e,transfer:t});
   function prepareNative(d){if(!richActive(read(K))||sp.profile!=="DOC_MARKDOWN_V1"||!allowedBytes(sp,d.contentSha256)||!currentDrive(d,sp)||!v6WorkspaceAcceptanceProjection(structured,document(d.id),d.bytes))return out("WORKSPACE_NEW_PROJECT_RICH_STRUCTURE_REVIEW");pinned=v6WorkspaceCleanObservation(d);return v6WorkspaceNativePreparationStep({digestText:digest,privateIO,transferIO,n,e,t,nj,ej,tj,budget,out},d);}
   function prepareBatchUpdate(k,body){
    const st=read(K),rs=read(RK),d=readDrive(),target=rs?.stage===1?contract.richTexts[1]:rs?.stage===3?contract.richTexts[2]:null;
    if(!richActive(st)||!target||k!==st.results[1].objectId||k!==d.id||!currentDrive(d,sp))throw Error("WORKSPACE_NEW_PROJECT_RICH_PATCH_SCOPE");
    const plan=v6WorkspaceAcceptancePatch(structured,document(k),d.bytes,encode(target.text),digest);
    if(plan.status!=="DOC_RICH_PATCH"||canon(plan.body)!==canon(body))throw Error("WORKSPACE_NEW_PROJECT_RICH_PATCH_BYTES");
    return ()=>{layout();const z=read(RK),i=z?.stage===1?j.get(key)?.pending:z?.stage===3?z.pending?.plan:null,patch=z?.stage===1?i?.nativePatch:i;
     if(!richActive(read(K))||!i||patch?.documentId!==k||patch.revisionId!==body.writeControl.requiredRevisionId||patch.patchSha256!==digest(canon(body))||!(patch.evidenceSha256||i.nativeEvidenceSha256)||!currentDrive(d,sp))throw Error("WORKSPACE_NEW_PROJECT_RICH_PATCH_INTENT");
     return http(docsHost,encodeURIComponent(k)+":batchUpdate","post",body);};
   }
   const queue=createV6WorkspaceSyntheticQueue(S,{...ts,current:()=>valid()&&originalScope.privateFolder(t.journalFolderId),allowed:allowedBytes,digestBytes:db},b,sp);
   const engine=createV6WorkspaceProviderExchange(S,{admit:queue.admit,staged:true,gitWriter,checkIsolation:scope,journal:j,readDrive,readGit,digestBytes:db,digestText:digest,preserveBoth:preserve.preserve,verifyPreserved:preserve.verify,reserveDispatch:()=>budget.reserve({fetch:15,drive:40,blob:22},9000),nativePreservationWitness:witness.verify,docsWriter:{document,batchUpdate:(k,body)=>prepareBatchUpdate(k,body)(),prepareBatchUpdate,digestText:digest,digestBytes:db,checkIsolation:scope,currentDrive},driveCreate:{maxBytes:4096,digestText:digest,digestBytes:db,checkIsolation:scope,allowedBytes,supportsImport:(from,to)=>{const f=importFormats();return Array.isArray(f?.[from])&&f[from].includes(to);},allocateId:()=>call(()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],findId,meta:f.meta,ownerOnly:f.ownerOnly,document,create:createMedia}},b);
   cache={key:sp.path,j,observe,preserve,pendingUnderLock:()=>j.get(key)?.pending,prepareNative,verifyWitness:o=>witness.verify(sp,v6WorkspaceCleanObservation(o.d)),prepareBatchUpdate,run:()=>{const st=read(K),o=observe(),decision=createV6WorkspaceCore().decide({drive:o.d,git:o.g,baseline:o.row?.baseline||null}).action;if(st.slot<3){if(o.row?.pending||o.row?.prepared){const i=o.row.pending||o.row.prepared;if(i.action!=="G2D_CREATE_CANDIDATE"||i.key!==st.seed?.createKey)throw Error("WORKSPACE_NEW_PROJECT_RUN_SCOPE");}else if(decision!=="G2D_CREATE_CANDIDATE")throw Error("WORKSPACE_NEW_PROJECT_RUN_SCOPE");}else if(richActive(st)){
     const rs=read(RK),direction=rs?.stage===1?"G2D":rs?.stage===4?"D2G":null,i=o.row?.pending||o.row?.prepared;
     if(sp.profile!=="DOC_MARKDOWN_V1"||!rs||direction&&(i?i.direction!==direction||i.action!==direction+"_UPDATE_CANDIDATE":decision!==direction+"_UPDATE_CANDIDATE")||!direction&&(![2,5].includes(rs.stage)||decision!=="NOOP"||i))throw Error("WORKSPACE_NEW_PROJECT_RICH_RUN_SCOPE");
     return v6WorkspaceFixtureExecutionStep({exchange:()=>engine.run(sp,b),prepare:prepareNative,counts:()=>budget.counts()},o);
    }else if(sp.profile!=="RAW_BYTES"||decision!=="G2D_UPDATE_CANDIDATE"||o.row?.pending||o.row?.prepared)throw Error("WORKSPACE_NEW_PROJECT_RAW_HOLD_SCOPE");return engine.run(sp,b);}};
   return cache;
  }
  function richStep(b,sp,parent,initial,baseCommit){
   const x=context(b,sp,parent),actor=createV6WorkspaceAcceptanceActor({rich:true,structured,spec:sp,binding:b,digestText:digest,digestBytes:db,encode,gitWriter,document,prepareBatchUpdate:x.prepareBatchUpdate,observe:x.observe,valid:()=>valid()&&richActive(read(K)),reserve:()=>budget.reserve({fetch:12,drive:35,blob:10},9000)});
   const result=createV6WorkspaceAcceptance({rich:true,structured,spec:sp,binding:b,documentId:initial.objectId,initial,baseCommit,digestText:digest,digestBytes:db,encode,observe:x.observe,valid:()=>valid()&&richActive(read(K)),readState:()=>read(RK),writeState:s=>{guard();const raw=JSON.stringify(s);if(encode(raw).length>8500)throw Error("WORKSPACE_NEW_PROJECT_RICH_STATE_LIMIT");p.setProperty(RK,raw);},run:x.run,actor,receipt:r=>x.j.lock(()=>x.j.readReceipt(r)),beforeDriveEdit:o=>{const q=x.prepareNative(o.d);if(q.status!=="WORKSPACE_FIXTURE_READY_TO_EXCHANGE")return q;const w=x.verifyWitness(o);return w.verified===true?{...q,evidenceSha256:w.evidenceSha256}:out("WORKSPACE_NEW_PROJECT_RICH_WITNESS_REVIEW",{reason:w.reason});}}).step();
   if(result.status!=="WORKSPACE_ACCEPTANCE_RICH_SCENARIO_VERIFIED")return result;
   const s=read(RK),o=x.observe();return {...result,final:{id:o.d.id,version:o.d.version,contentSha256:o.d.contentSha256,gitBlob:o.g.blob,commit:o.g.commit,stateSha256:digest(canon(s))}};
  }
  function verifyRich(b,sp,parent,summary,o){const s=read(RK),x=context(b,sp,parent),r=s?.completed?.[4]?.receipt,creation=s?.creationReceipt,update=s?.completed?.[1]?.receipt,actor=s?.completed?.[3];return valid()&&s?.stage===6&&!s.pending&&digest(canon(s))===summary.stateSha256&&o.d.id===summary.id&&o.d.version===summary.version&&o.d.contentSha256===summary.contentSha256&&o.g.contentSha256===summary.contentSha256&&o.g.blob===summary.gitBlob&&digest(canon(o.row||null))===s.expect.rowHash&&canon(v6WorkspaceCleanObservation(o.d))===canon(s.expect.d)&&r?.key===o.row?.lastExchange?.key&&creation?.key===read(K).results[1].createKey&&[creation,update,r].every(z=>z&&x.j.lock(()=>x.j.readReceipt(z)))&&typeof actor?.targetStructureSha256==="string"&&v6WorkspaceRichPatchReadback(document(o.d.id),o.d.bytes,actor.targetStructureSha256,digest);}
  const io={richStep,verifyRich,valid,meta:f.meta,ownerOnly:f.ownerOnly,find,children:f.list,findId,protectedId:k=>protectedIds.has(k),allocateFolders:()=>call(()=>Drive.Files.generateIds({count:3,space:"drive",type:"files"})).ids,digestText:digest,digestBytes:db,readState:()=>read(K),writeState:s=>{guard();p.setProperty(K,JSON.stringify(s));},gitRef,pathAt:(c,path)=>{if(c!==contract.base||!allowedPath(path))throw Error("WORKSPACE_NEW_PROJECT_BASE_PATH");return git.locate(c,path);},createRef,createFolder,reserve:kind=>budget.reserve({fetch:kind==="FOLDER"?3:10,drive:kind==="FOLDER"?12:20},5000),prepareSeed:(b,i,bs)=>createV6WorkspaceGitWriter(gitWriter,b).prepareDispatch(i,bs),verifySeed:(b,i,to)=>createV6WorkspaceGitWriter(gitWriter,b).verifyDispatch(i,to)?.verified===true,observe:(sp,b,parent)=>context(b,sp,parent).observe(),run:(b,sp,parent)=>context(b,sp,parent).run(),readReceipt:(b,r)=>{if(!cache)throw Error("WORKSPACE_NEW_PROJECT_RECEIPT_SCOPE");return cache.j.lock(()=>cache.j.readReceipt(r));},verifyPreserved:(b,k,d,g)=>{if(!cache)throw Error("WORKSPACE_NEW_PROJECT_SNAPSHOT_SCOPE");return cache.j.lock(()=>cache.preserve.verify(k,d,g));}};
  const mode=structured==="table"?"TABLE":structured==="lists"?"LISTS":structured?"STRUCTURED":"NEW_PROJECT";
  if(reviewOnly){const reviewIO={...io,readState:()=>({project:read(K),rich:read(RK)})};return {...v6WorkspaceW4TerminalReview(S,reviewIO,mode,s=>s?.project?.complete===true&&s.project.seed===null&&s.project.slot===3&&s.rich?.stage===6&&!s.rich.pending,()=>{controller=createV6WorkspaceNewProject(v6WorkspaceW4ReadOnlyIO(io),contract);return controller.step();},"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"),logicalCalls:budget.counts()};}
  controller=createV6WorkspaceNewProject(io,contract);
  return {...controller.step(),logicalCalls:budget.counts(),elapsedMs:Date.now()-start};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_NEW_PROJECT_DEFERRED":"WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts(),elapsedMs:Date.now()-start});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6WorkspaceNewProject(){
 const start=Date.now();let r,n=0;
 do{r=novelV6WorkspaceNewProjectStep();n++;if(!["WORKSPACE_NEW_PROJECT_PINNED","WORKSPACE_NEW_PROJECT_FOLDER_VERIFIED","WORKSPACE_NEW_PROJECT_REF_READY","WORKSPACE_NEW_PROJECT_SEED_DISPATCHED","WORKSPACE_NEW_PROJECT_SEED_VERIFIED","WORKSPACE_NEW_PROJECT_IMPORT_STEP","WORKSPACE_NEW_PROJECT_IMPORT_VERIFIED","WORKSPACE_NEW_PROJECT_IMPORT_HELD","WORKSPACE_NEW_PROJECT_RICH_STEP","WORKSPACE_NEW_PROJECT_RICH_VERIFIED","WORKSPACE_NEW_PROJECT_RICH_IMPORT_HELD","WORKSPACE_NEW_PROJECT_RAW_EDIT_DISPATCHED","WORKSPACE_NEW_PROJECT_RAW_EDIT_VERIFIED","WORKSPACE_NEW_PROJECT_RAW_HOLD_STEP","WORKSPACE_NEW_PROJECT_RAW_HOLD_VERIFIED"].includes(r.status)||r.step==="HOLD")break;}while(n<2&&Date.now()-start<90000);
 return {...r,stepsThisRun:n};
}


function testV6WorkspaceNewProject(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=S.canonical,clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>Array.from(s).map(x=>x.charCodeAt(0)),db=x=>digest(JSON.stringify(Array.from(x,y=>y&255))),sha=x=>digest(C(x)).slice(0,40);
 function fixture(rich=false,structured=false){
  const F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",request={schema:1,writerId:"writer",ownerApproved:true,mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,runId:"test-123"},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:{rootId:"root"}}},grant={binding:{writerId:"writer",fixtureSeal:"a".repeat(64)}};
  const trees=new Map(),commits=new Map(),blobs=new Map(),entry=(path,type,k,size)=>({path,type,mode:type==="tree"?"040000":"100644",sha:k,...(size===undefined?{}:{size})}),tree=rows=>{const r=rows.slice().sort((x,y)=>x.path.localeCompare(y.path)),k=sha(["TREE",r]);trees.set(k,{sha:k,truncated:false,tree:r});return k;},commit=(t,p,m)=>{const r={tree:{sha:t},parents:p?[{sha:p}]:[],message:m},k=sha(["COMMIT",r]);commits.set(k,{...r,sha:k});return k;},old=sha(["old"]),base=commit(tree([entry("小說","tree",tree([entry("existing","tree",tree([entry("keep.txt","blob",old,1)]))])),entry("other.txt","blob",old,1)]),null,"main");
  const c=v6WorkspaceNewProjectContract(request,cfg,grant,{ready:true,base},digest,encode,db,structured),pb={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:4096},owner={ownedByMe:true,shared:false,trashed:false},objects=new Map([["root",{...owner,id:"root",mime:F}]]),media=new Map,privateFiles=new Map,checkpoint=new Map,heads=new Map,f={state:null,allowed:true,head:null,seq:0,folderWrites:0,refCreates:0,gitWrites:0,nativeWrites:0,rawWrites:0,lostFolder:false,lostNative:false,lostRawBefore:false,normalizeMd:false,importMd:true,locked:false,prep:new Map(),richState:null,richWrites:0,richStateMax:0,loseRichDoc:false,denyWitness:false,wrongStyle:false};
  const meta=k=>objects.has(k)?clone(objects.get(k)):null,children=p=>({complete:true,items:[...objects.values()].filter(x=>x.parents?.[0]===p).map(clone)}),find=(p,n)=>({...children(p),items:children(p).items.filter(x=>x.name===n)}),gitRef=()=>f.head?{ref:"refs/heads/"+c.ref,object:{type:"commit",sha:f.head}}:null;
  function get(p){if(p==="/git/ref/heads/"+c.ref)return gitRef();const k=p.split("/").at(-1);if(p.startsWith("/git/commits/"))return clone(commits.get(k));if(p.startsWith("/git/trees/"))return clone(trees.get(k));throw Error("mock GET");}
  const git=createV6PinnedGit({repository:"Secileya/Novel",branch:c.ref,maxBytes:4096,get:v6ImmutableGitReadCache(get),gitBytes:k=>blobs.get(k).slice(),gitBlob:bs=>sha(["BLOB",Array.from(bs,y=>y&255)]),digestBytes:db,reserve:()=>{}});
  function setPath(k,parts,blob,size){const rows=k?trees.get(k).tree.slice():[],name=parts[0],prev=rows.find(x=>x.path===name),next=parts.length===1?entry(name,"blob",blob,size):entry(name,"tree",setPath(prev?.sha||null,parts.slice(1),blob,size));return tree([...rows.filter(x=>x.path!==name),next]);}
  const gitWriter={git,get,checkIsolation:()=>f.allowed,allowedPath:p=>c.slots.some(x=>x.spec.path===p),maxBytes:4096,digestBytes:db,base64:bs=>JSON.stringify(bs),post:(p,v)=>{
   if(p==="/git/blobs"){const bs=JSON.parse(v.content),k=git.gitBlob(bs);blobs.set(k,bs);return {sha:k};}
   if(p==="/git/trees"){const e=v.tree[0];return {sha:setPath(v.base_tree,e.path.split("/"),e.sha,blobs.get(e.sha).length)};}
   if(p==="/git/commits"){const k=commit(v.tree,v.parents[0],v.message);return clone(commits.get(k));}throw Error("mock POST");
  },patch:(p,v)=>{if(p!=="/git/refs/heads/"+c.ref||v.force!==false||commits.get(v.sha).parents[0].sha!==f.head)throw Error("mock CAS");f.head=v.sha;f.gitWrites++;if(f.loseRichGit){f.loseRichGit=false;throw Error("lost rich Git response");}return gitRef();}};
  function document(k){
   const text=v6StrictUtf8(media.get(k)),m=meta(k),slot=c.slots.find(x=>x.name===m.name);
   if(structured==="table"&&slot.spec.profile==="DOC_MARKDOWN_V1"){const d=v6WorkspaceSyntheticTableDoc(text,"r"+m.version,k);if(f.wrongStyle)d.tabs[0].documentTab.body.content[1].table.tableRows[0].tableCells[0].tableCellStyle.contentAlignment="BOTTOM";return d;}
   const model=slot.spec.profile==="DOC_MARKDOWN_V1"?(structured?v6WorkspaceStructuredMarkdownModel(text):v6WorkspaceMarkdownModel(text)):null,rows=model?.rows||model?.paragraphs||[{level:0,runs:[{text:text.endsWith("\n")?text.slice(0,-1):text,style:0}]}];let index=1;
   let listIndex=-1;const lists={};const content=rows.map(r=>{if(r.listStart){listIndex++;lists["l"+listIndex]={listProperties:{nestingLevels:r.ordinal?[{glyphType:"DECIMAL",glyphFormat:"%0.",startNumber:1}]:structured==="lists"?[{glyphSymbol:"•"},{glyphSymbol:"○"},{glyphSymbol:"▪"}]:[{glyphSymbol:"•",glyphFormat:"%0"}]}};}const startIndex=index,elements=r.runs.map((x,i)=>{const text=x.text+(i===r.runs.length-1?"\n":""),startIndex=index;index+=text.length;return {startIndex,endIndex:index,textRun:{content:text,textStyle:{...(x.style&2?{bold:true}:{}),...(x.style&1?{italic:true}:{}),...(x.url?{link:{url:x.url},underline:true,foregroundColor:{color:{rgbColor:{blue:1}}}}:{})}}};});return {startIndex,endIndex:index,paragraph:{paragraphStyle:{namedStyleType:r.level?"HEADING_"+r.level:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT",...(r.bullet?{bullet:{listId:"l"+listIndex,nestingLevel:r.nesting||0}}:{})},elements}};});
   if(f.wrongStyle&&slot.spec.profile==="DOC_MARKDOWN_V1")content[0].paragraph.elements[0].textRun.textStyle.bold=false;
   return {documentId:k,revisionId:"r"+m.version,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content},...(model?.rows?{lists}:{})}}]};
  }
  function batchUpdate(k,body){
   const old=document(k),oldBytes=media.get(k),text=v6StrictUtf8(oldBytes),target=c.richTexts.find(t=>t.text!==text&&C(v6WorkspaceAcceptancePatch(structured,old,oldBytes,encode(t.text),digest).body)===C(body));
   if(!rich||!target||body.writeControl.requiredRevisionId!==old.revisionId)throw Error("mock revision CAS");
   if(structured==="table"){if(!v6WorkspaceSyntheticTableApply(old,body,v6WorkspaceSyntheticTableDoc(target.text,"r"+(Number(meta(k).version)+1),k)))throw Error("mock table patch structure");}
   else {const chars=[];for(const x of old.tabs[0].documentTab.body.content)for(const el of x.paragraph.elements)for(const ch of el.textRun.content.split(""))chars.push({ch,style:clone(el.textRun.textStyle)});
   for(const req of body.requests){if(req.deleteContentRange){const r=req.deleteContentRange.range;chars.splice(r.startIndex-1,r.endIndex-r.startIndex);}else if(req.insertText){const r=req.insertText,i=r.location.index-1,style=clone(chars[i-1]?.style||chars[i]?.style||{});chars.splice(i,0,...r.text.split("").map(ch=>({ch,style:clone(style)})));}else if(req.updateTextStyle){const r=req.updateTextStyle;for(let i=r.range.startIndex-1;i<r.range.endIndex-1;i++)for(const k of r.fields.split(",")){if(r.textStyle[k]===undefined)delete chars[i].style[k];else chars[i].style[k]=r.textStyle[k];}}else throw Error("unknown request");}
   const targetModel=structured?v6WorkspaceStructuredMarkdownModel(target.text):v6WorkspaceMarkdownModel(target.text),rows=(targetModel.rows||targetModel.paragraphs).flatMap(p=>p.runs.flatMap((r,j)=>(r.text+(j===p.runs.length-1?"\n":"")).split("").map(ch=>({ch,style:{...(r.style&2?{bold:true}:{}),...(r.style&1?{italic:true}:{}),...(r.url?{link:{url:r.url},underline:true,foregroundColor:{color:{rgbColor:{blue:1}}}}:{})}}))));if(C(chars)!==C(rows))throw Error("mock patch structure");}
   media.set(k,encode(target.text));objects.get(k).version=String(Number(objects.get(k).version)+1);f.richWrites++;if(f.loseRichDoc){f.loseRichDoc=false;throw Error("lost rich Docs response");}return {documentId:k,writeControl:{requiredRevisionId:"r"+objects.get(k).version}};
  }
  const storage={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,x)=>{const k="j"+(++f.seq);checkpoint.set(k,x);return k;},get:k=>checkpoint.get(k)};
  const priv={held:()=>f.locked,checkBinding:()=>true,digestText:digest,digestBytes:db,allocateId:()=>"private"+(++f.seq),privateOwnerOnly:()=>true,readPrivate:k=>privateFiles.get(k)||null,createPrivate:(j,bs,p)=>{if(privateFiles.has(j.objectId))throw Error("duplicate");privateFiles.set(j.objectId,{meta:{...owner,id:j.objectId,name:j.name,mime:j.mime,parents:[p.folderId],version:"1",appProperties:{novelV6Writer:p.writerId,novelV6Intent:j.key}},bytes:bs.slice()});}};
  function context(b,sp,parent){
   const j=buildV6WorkspaceExchangeJournal(S,storage,b,structured==="table"?"v6_workspace_table_test":structured==="lists"?"v6_workspace_lists_test":structured?"v6_workspace_structured_test":"v6_workspace_create_test"),reader=createV6WorkspaceReadBridge({git,placement:{verifyReadParent:()=>parent,childrenByNames:(p,n)=>{const r=children(p);return {...r,items:r.items.filter(x=>n.includes(x.name))};}},privateIO:{meta,privateOwnerOnly:()=>true,readSource:m=>media.get(m.id).slice()},isDerived:k=>!meta(k)?.appProperties?.novelV6WorkspaceCreate,maxBytes:4096,digestBytes:db}),readDrive=()=>reader.drive(sp),readGit=()=>reader.git(sp),key=digest(C([b.writerId,b.rootId,b.ref,sp.path,sp.profile])),preserve=createV6WorkspacePrivateVersions(S,priv,pb,j),scope=()=>f.allowed;
   const currentDrive=o=>f.allowed&&meta(o.id)?.version===o.version&&db(media.get(o.id))===o.contentSha256,prepKey=o=>o.id+":"+o.version,manifest=[{kind:"COPY"},{kind:"STRUCTURE"},{kind:"REVISION_INDEX"},{kind:"REVISION_DOCX",revisionId:"r"}];
   function prepare(d){const k=prepKey(d),i=f.prep.get(k)||0,task=v6WorkspaceFixtureNativeTask(i?{phase:"COPY_OBSERVED"}:null,manifest,manifest.slice(1).map((_,j)=>i>j+1?{phase:"VERIFIED"}:null),i>=5?{status:"PRIVATE_VERIFIED"}:null);if(task.kind==="EXCHANGE")return {status:"WORKSPACE_FIXTURE_READY_TO_EXCHANGE"};f.prep.set(k,i+1);return {status:"WORKSPACE_FIXTURE_PREPARATION_STEP",task:task.kind};}
   const witness=(spec,o)=>rich&&!f.denyWitness&&currentDrive(o)&&f.prep.get(prepKey(o))>=5?{verified:true,sourceId:o.id,sourceVersion:o.version,profile:spec.profile,exportSha256:o.contentSha256,evidenceSha256:digest("simulated native witness "+prepKey(o)),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true,fresh:()=>currentDrive(o)&&!f.denyWitness}:null;
   const allowed=(s,h)=>c.slots.some(x=>C(x.spec)===C(s)&&(x.sha256===h||s.profile==="RAW_BYTES"&&c.alternate.sha256===h||s.profile==="DOC_MARKDOWN_V1"&&c.richTexts.some(z=>z.sha256===h)));
   const queue=createV6WorkspaceSyntheticQueue(S,{...storage,current:()=>f.allowed,allowed,digestBytes:db},b,sp);
   const engine=createV6WorkspaceProviderExchange(S,{admit:queue.admit,staged:true,gitWriter,journal:j,readDrive,readGit,checkIsolation:scope,digestText:digest,digestBytes:db,preserveBoth:preserve.preserve,verifyPreserved:preserve.verify,docsWriter:{document,batchUpdate,digestText:digest,digestBytes:db,currentDrive,checkIsolation:scope},nativePreservationWitness:witness,driveCreate:{maxBytes:4096,digestText:digest,digestBytes:db,checkIsolation:scope,allowedBytes:(sp,h)=>c.slots.some(x=>x.spec.path===sp.path&&x.sha256===h),supportsImport:from=>from!=="text/markdown"||f.importMd,allocateId:()=>"raw"+(++f.seq),findId:meta,meta,ownerOnly:()=>true,document,create:(m,bs)=>{
    if(m.id&&f.lostRawBefore){f.lostRawBefore=false;throw Error("raw pre-send lost");}
    const k=m.id||"doc"+(++f.seq);if(objects.has(k))throw Error("duplicate object");const raw=m.mimeType!==DOC,data=!raw&&f.normalizeMd&&m.name==="V6-markdown"?encode("# Normalized\n"):bs.slice();
    objects.set(k,{...owner,...m,id:k,mime:m.mimeType,version:"1",canDownload:true,...(raw?{size:String(data.length),sha256Checksum:db(data)}:{})});media.set(k,data);
    if(raw)f.rawWrites++;else f.nativeWrites++;
    if(!raw&&f.lostNative){f.lostNative=false;throw Error("native lost response");}return {id:k};
   }}},b);
   const observe=()=>({d:readDrive(),g:readGit(),row:j.lock(()=>j.get(key))}),run=()=>rich&&f.state.slot===3&&!f.state.rich&&sp.profile==="DOC_MARKDOWN_V1"?v6WorkspaceFixtureExecutionStep({exchange:()=>engine.run(sp,b),prepare,counts:()=>({})},observe()):engine.run(sp,b);
   return {observe,run,j,preserve,prepare,witness};
  }
  let cache=null;
  const io={valid:()=>f.allowed,meta,ownerOnly:()=>true,find,children,findId:meta,protectedId:k=>k==="private",allocateFolders:()=>["f1","f2","f3"],digestText:digest,digestBytes:db,readState:()=>clone(f.state),writeState:x=>{f.state=clone(x);},gitRef,pathAt:(k,p)=>git.locate(k,p),createRef:base=>{if(f.head)throw Error("existing ref");f.head=base;f.refCreates++;return gitRef();},createFolder:m=>{if(objects.has(m.id))throw Error("existing folder");objects.set(m.id,{...owner,...m,mime:m.mimeType});f.folderWrites++;if(f.lostFolder){f.lostFolder=false;throw Error("folder response lost");}return {id:m.id};},reserve:()=>{},prepareSeed:(b,i,bs)=>createV6WorkspaceGitWriter(gitWriter,b).prepareDispatch(i,bs),verifySeed:(b,i,to)=>createV6WorkspaceGitWriter(gitWriter,b).verifyDispatch(i,to)?.verified===true,observe:(sp,b,p)=>{cache=context(b,sp,p);return cache.observe();},run:(b,sp,p)=>context(b,sp,p).run(),readReceipt:(b,r)=>cache.j.lock(()=>cache.j.readReceipt(r)),verifyPreserved:(b,k,d,g)=>cache.j.lock(()=>cache.preserve.verify(k,d,g))};
  if(rich){
   io.richStep=(b,sp,parent,initial,baseCommit)=>{const x=context(b,sp,parent),actor=createV6WorkspaceAcceptanceActor({rich:true,structured,spec:sp,binding:b,digestText:digest,digestBytes:db,encode,gitWriter,document,batchUpdate,observe:x.observe,valid:()=>f.allowed,reserve:()=>{}});
    const r=createV6WorkspaceAcceptance({rich:true,structured,spec:sp,binding:b,documentId:initial.objectId,initial,baseCommit,digestText:digest,digestBytes:db,encode,observe:x.observe,valid:()=>f.allowed,readState:()=>clone(f.richState),writeState:s=>{f.richState=clone(s);f.richStateMax=Math.max(f.richStateMax,JSON.stringify(s).length);},run:x.run,actor,receipt:r=>x.j.lock(()=>x.j.readReceipt(r)),beforeDriveEdit:o=>{const q=x.prepare(o.d);return {...q,evidenceSha256:x.witness(sp,v6WorkspaceCleanObservation(o.d))?.evidenceSha256};}}).step();
    if(r.status!=="WORKSPACE_ACCEPTANCE_RICH_SCENARIO_VERIFIED")return r;const o=x.observe();return {...r,final:{id:o.d.id,version:o.d.version,contentSha256:o.d.contentSha256,gitBlob:o.g.blob,commit:o.g.commit,stateSha256:digest(C(f.richState))}};};
   io.verifyRich=(b,sp,parent,summary,o)=>{const x=context(b,sp,parent),s=f.richState;return s?.stage===6&&digest(C(s))===summary.stateSha256&&o.d.id===summary.id&&o.d.version===summary.version&&o.d.contentSha256===summary.contentSha256&&o.g.contentSha256===summary.contentSha256&&o.g.blob===summary.gitBlob&&digest(C(o.row||null))===s.expect.rowHash&&[s.creationReceipt,s.completed[1].receipt,s.completed[4].receipt].every(r=>x.j.lock(()=>x.j.readReceipt(r)))&&v6WorkspaceRichPatchReadback(document(o.d.id),o.d.bytes,s.completed[3].targetStructureSha256,digest);};
  }
  f.step=()=>createV6WorkspaceNewProject(io,c).step();f.review=()=>v6WorkspaceW4TerminalReview(S,io,"NEW_PROJECT",s=>s?.complete===true&&s.seed===null&&s.slot===3,x=>createV6WorkspaceNewProject(x,c).step(),"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED");f.finish=()=>{for(let i=0;i<140;i++){const r=f.step();if(r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"||r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_PARTIAL")return r;if(r.status.includes("REVIEW_REQUIRED")||r.step==="HOLD")throw Error("project "+C(r));}throw Error("project incomplete");};
  f.until=(pred)=>{for(let i=0;i<140&&!pred();i++){const r=f.step();if(r.status.includes("REVIEW_REQUIRED"))throw Error(C(r));}if(!pred())throw Error("until incomplete");};
  f.objects=objects;f.media=media;f.privateFiles=privateFiles;f.contract=c;f.base=base;f.git=git;return f;
 }
 let f=fixture(),r=f.finish();
 ok("new project folder and three profile import end-to-end",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&f.folderWrites===3&&f.nativeWrites===2&&f.rawWrites===1&&f.refCreates===1&&f.gitWrites===4);
 ok("exact raw reverse held and both byte versions retained",r.rawReverse==="RAW_REVERSE_HELD_WITH_PRIVATE_VERSIONS"&&f.privateFiles.size===5&&f.state.rawHold.verified);
 ok("raw source retained and changed Git bytes retained",db(f.media.get(f.state.results[2].objectId))===f.contract.slots[2].sha256&&f.git.capturePinnedSource(f.head,f.contract.slots[2].spec.path,"image/png").sha256===f.contract.alternate.sha256);
 ok("rich Markdown import structure independently read back",f.state.results[1].structure?.kind==="RICH_MARKDOWN");
 const writes=f.gitWrites+f.nativeWrites+f.rawWrites;ok("terminal independent new-project component verifies without mutation",f.review().status==="WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED"&&f.gitWrites+f.nativeWrites+f.rawWrites===writes);ok("completed replay no extra writes",f.step().status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&f.gitWrites+f.nativeWrites+f.rawWrites===writes);let last;for(const x of f.privateFiles.values())last=x;last.bytes.push(1);ok("completed raw hold requires intact private snapshots",fails(f.step)&&f.gitWrites+f.nativeWrites+f.rawWrites===writes);
 f=fixture();f.step();f.lostFolder=true;ok("folder create response loss injected",fails(f.step)&&f.folderWrites===1);ok("same reserved folder recovered no duplicate",f.step().status==="WORKSPACE_NEW_PROJECT_FOLDER_VERIFIED"&&f.folderWrites===1);
 f=fixture();f.until(()=>f.state?.seed?.status==="IMPORT_PENDING"&&f.state.slot===0);f.step();f.lostNative=true;ok("native create response loss injected",fails(f.step)&&f.nativeWrites===1);r=f.finish();ok("native tagged recovery across entire scenario",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&f.nativeWrites===2);
 f=fixture();f.normalizeMd=true;r=f.finish();ok("normalization held independently, other profiles progress",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_PARTIAL"&&f.state.results[1].status==="REVIEW"&&f.state.results[2].status==="VERIFIED"&&f.rawWrites===1);
 f=fixture();f.importMd=false;r=f.finish();ok("missing import capability holds only Markdown",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_PARTIAL"&&f.nativeWrites===1&&f.rawWrites===1);
 f=fixture();f.until(()=>f.state?.seed?.status==="IMPORT_PENDING"&&f.state.slot===2);f.step();f.lostRawBefore=true;ok("raw create interrupted before provider mutation",fails(f.step)&&f.rawWrites===0);r=f.finish();ok("same reserved raw ID safely replayed",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&f.rawWrites===1);
 f=fixture();f.step();f.allowed=false;ok("revoked grant stops setup",fails(f.step)&&f.folderWrites===0);
 f=fixture();f.step();f.objects.set("foreign",{id:"foreign",name:f.contract.rootName,mime:"application/vnd.google-apps.folder",parents:["root"]});ok("unrelated project collision never adopted",fails(f.step)&&f.folderWrites===0);
 f=fixture(true);r=f.finish();ok("new-project six-stage rich roundtrip completes before raw hold",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&r.richSameId==="VERIFIED"&&f.richState.stage===6&&f.richWrites===2&&f.gitWrites===6&&f.nativeWrites===2);
 ok("rich update remains on original imported document ID",f.state.rich.id===f.state.results[1].objectId&&f.state.rich.version==="3"&&db(f.media.get(f.state.rich.id))===f.contract.richTexts[2].sha256);
 ok("rich G2D, actor and D2G require three version-bound preservation sequences",f.prep.size===3&&[...f.prep.values()].every(x=>x===5)&&f.richState.completed[1].receipt.nativeEvidenceSha256&&f.richState.completed[4].receipt.nativeEvidenceSha256&&f.richState.completed[3].nativeEvidenceSha256);
 ok("rich checkpoints remain below single Script Property budget",f.richStateMax<8500);
 const rw=f.richWrites,gw=f.gitWrites;ok("completed rich and raw receipts rechecked without writes",f.step().status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&f.richWrites===rw&&f.gitWrites===gw);
 f.wrongStyle=true;ok("final changed rich style not accepted",f.step().reason==="RICH_COMPLETED_EVIDENCE_CHANGED");
 f=fixture(true);f.until(()=>f.richState?.stage===0);f.loseRichGit=true;ok("rich actor Git lost response",fails(f.step)&&f.richState.pending);r=f.finish();ok("rich actor Git identity recovered without duplicate ref write",r.richSameId==="VERIFIED"&&f.gitWrites===6);
 f=fixture(true);f.until(()=>f.richState?.stage===3);f.loseRichDoc=true;ok("rich actor native lost response held",(()=>{for(let i=0;i<10;i++)if(fails(f.step))return true;return false;})()&&f.richState.pending&&f.richWrites===2);const before=f.richWrites;ok("native uncertain actor not replayed",f.step().reason==="ACTOR_DISPATCH_UNCERTAIN_NO_RETRY"&&f.richWrites===before);
 f=fixture(true);f.until(()=>f.richState?.stage===1);f.denyWitness=true;let hold;for(let i=0;i<10;i++){hold=f.step();if(hold.step==="HOLD")break;}ok("missing native witness prevents rich synchronization mutation",hold?.reason==="NATIVE_EXCHANGE_REQUIRES_PRESERVATION_AND_REVISION_ADAPTER"&&f.richWrites===0);
 f=fixture(true,true);r=f.finish();ok("dedicated structured project six-stage same-ID roundtrip",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&r.richSameId==="VERIFIED"&&f.state.results[1].structure.kind==="STRUCTURED_MARKDOWN"&&f.richState.stage===6&&f.richWrites===2&&f.gitWrites===6&&f.state.rich.id===f.state.results[1].objectId);
 ok("structured scenario distinct sealed root and ref",f.contract.ref.endsWith("-import-structured")&&f.contract.rootName.endsWith("-structured"));
 ok("structured checkpoint below property budget",f.richStateMax<8500);
 f.wrongStyle=true;ok("structured completion rejects changed style",f.step().reason==="RICH_COMPLETED_EVIDENCE_CHANGED");
 f=fixture(true,"lists");r=f.finish();ok("nested and numbered list scenario six-stage same-ID roundtrip",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&r.richSameId==="VERIFIED"&&f.state.results[1].structure.kind==="STRUCTURED_MARKDOWN"&&f.richState.stage===6&&f.richWrites===2&&f.gitWrites===6);
 ok("list scenario distinct sealed root, ref and checkpoint",f.contract.ref.endsWith("-import-lists")&&f.contract.rootName.endsWith("-lists")&&f.richStateMax<8500);
 f.wrongStyle=true;ok("list completion rejects changed text style",f.step().reason==="RICH_COMPLETED_EVIDENCE_CHANGED");
 f=fixture(true,"table");r=f.finish();ok("table fixture six-stage same-ID roundtrip with actual cell index simulation",r.status==="WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED"&&r.richSameId==="VERIFIED"&&f.state.results[1].structure.kind==="TABLE_MARKDOWN"&&f.richState.stage===6&&f.richWrites===2&&f.gitWrites===6);
 ok("table fixture distinct sealed root, ref and checkpoint",f.contract.ref.endsWith("-import-table")&&f.contract.rootName.endsWith("-table")&&f.richStateMax<8500);
 f.wrongStyle=true;ok("table fixture completion rejects cell alignment drift",f.step().reason==="RICH_COMPLETED_EVIDENCE_CHANGED");
 return a;
}
