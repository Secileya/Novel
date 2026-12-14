/* Dedicated new-project acceptance, separate from the literal fixture and
 * validation ref. No author files or public main mutation. The original
 * bootstrap grant is required and cannot be expanded by caller parameters.
 */
function v6WorkspaceNewProjectContract(request,cfg,grant,boot,digest,encode,db){
 const C=v6NativeCanonical,run=request?.runId,root=cfg?.bindings?.transfer?.rootId;
 if(!v6WorkspaceBootstrapRequestValid(request,cfg?.writerId)||!boot?.ready||!grant?.binding||!/^[a-f0-9]{40}$/.test(boot.base||"")||!root)throw Error("WORKSPACE_NEW_PROJECT_BOOTSTRAP");
 const project="V6-new-project-"+run,rootName="V6_WORKSPACE_IMPORT_"+run,ref="validation/novel-v6-workspace-"+run+"-import",prefix="小說/"+project+"/";
 // PNG: 1x1 grayscale+alpha sample, exact known bytes (no network image).
 const png=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,4,0,0,0,181,28,12,2,0,0,0,11,73,68,65,84,120,218,99,252,255,31,0,3,3,2,0,238,254,103,219,0,0,0,0,73,69,78,68,174,66,96,130];
 const slots=[
  {spec:{path:prefix+"V6-text.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},bytes:encode("V6 new project text\n")},
  {spec:{path:prefix+"V6-markdown.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"},bytes:encode("# V6 heading\n\nHello **alpha** and *beta*\n")},
  {spec:{path:prefix+"V6-image.png",profile:"RAW_BYTES",mime:"image/png"},bytes:png.map(x=>x>127?x-256:x)}
 ].map(x=>({...x,sha256:db(x.bytes),name:v6WorkspaceNewFileName(x.spec).name}));
 // A different valid 1x1 PNG is not necessary to test the raw hold gate;
 // use a fixed independent raw payload with exact image MIME bytes. This
 // second PNG has distinct content and a CRC-valid IDAT stream.
 const rawAlternate=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,96,96,96,248,15,0,1,4,1,0,128,187,209,91,0,0,0,0,73,69,78,68,174,66,96,130].map(x=>x>127?x-256:x);
 const alternate={bytes:rawAlternate,sha256:db(rawAlternate)};
 const pin=digest(C({kind:"V6_NEW_PROJECT_V1",grant:grant.binding,base:boot.base,root,writer:cfg.writerId,rootName,project,ref,slots:slots.map(x=>({spec:x.spec,sha256:x.sha256})),alternate:alternate.sha256}));
 return {pin,root,rootName,project,ref,base:boot.base,writerId:cfg.writerId,slots,alternate};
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
  guard();const root=io.meta("root");if(!owner(root)||root.id!==c.root||root.mime!==F)throw Error("WORKSPACE_NEW_PROJECT_ROOT");
  for(let i=0;i<s.folders;i++){const q=list(parent(i),names[i]);if(q.length!==1||!exactFolder(io.meta(s.ids[i]),i)||q[0].id!==s.ids[i])throw Error("WORKSPACE_NEW_PROJECT_FOLDER_CHANGED");}
  for(let i=0;i<s.folders-1;i++){const q=list(s.ids[i]);if(q.length!==1||q[0].id!==s.ids[i+1])throw Error("WORKSPACE_NEW_PROJECT_FOLDER_EXTRA");}
  if(s.folders===3){
   const children=list(s.ids[2]),seen=new Set();
   for(const m of children){const i=c.slots.findIndex(x=>x.name===m.name),r=s.results[i]||(i===s.slot?s.seed:null);if(i<0||seen.has(i)||!r?.createKey||!exactFile(io.meta(m.id),c.slots[i],r))throw Error("WORKSPACE_NEW_PROJECT_FILE_SCOPE");seen.add(i);}
   for(let i=0;i<s.results.length;i++)if(s.results[i].objectId&&!seen.has(i))throw Error("WORKSPACE_NEW_PROJECT_FILE_MISSING");
  }
 }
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
   save({schema:1,pin:c.pin,ids,folders:0,refReady:false,head:c.base,slot:0,seed:null,results:[],rawHold:null,complete:false});return out("WORKSPACE_NEW_PROJECT_PINNED");
  }
  if(s.schema!==1||s.pin!==c.pin||!Array.isArray(s.ids)||s.ids.length!==3||new Set(s.ids).size!==3||s.ids.some(x=>!id(x)||x===c.root||io.protectedId(x))||!Number.isSafeInteger(s.folders)||s.folders<0||s.folders>3||!Number.isSafeInteger(s.slot)||s.slot<0||s.slot>3||!Array.isArray(s.results)||s.results.length!==s.slot||s.results.some((r,i)=>!r||!H(r.createKey)||!["VERIFIED","REVIEW"].includes(r.status)||r.objectId!==null&&!id(r.objectId)||r.sourceSha256!==c.slots[i].sha256)||!sha(s.head))throw Error("WORKSPACE_NEW_PROJECT_STATE");
  layout();
  if(s.folders<3){
   const i=s.folders,p=parent(i),q=list(p,names[i]),reserved=io.findId(s.ids[i]);
   if(q.length>1||reserved&&!exactFolder(reserved,i)||q.length&&(!reserved||q[0].id!==s.ids[i]))throw Error("WORKSPACE_NEW_PROJECT_FOLDER_COLLISION");
   if(!reserved){io.reserve("FOLDER");guard();const r=io.createFolder({id:s.ids[i],name:names[i],mimeType:F,parents:[p],appProperties:{novelV6Writer:c.writerId,novelV6WorkspaceNewProject:folderKey(i)}});if(r?.id!==s.ids[i])throw Error("WORKSPACE_NEW_PROJECT_FOLDER_RESPONSE");}
   const a=list(p,names[i]);if(a.length!==1||a[0].id!==s.ids[i]||!exactFolder(io.meta(s.ids[i]),i))throw Error("WORKSPACE_NEW_PROJECT_FOLDER_READBACK");
   save({...s,folders:i+1});return out("WORKSPACE_NEW_PROJECT_FOLDER_VERIFIED",{folders:s.folders});
  }
  if(!s.refReady){
   const r=io.gitRef();
   if(r===null){io.reserve("REF");const a=io.createRef(c.base);if(!refIs(a,c.base))throw Error("WORKSPACE_NEW_PROJECT_REF_RESPONSE");}
   if(!refIs(io.gitRef(),c.base))throw Error("WORKSPACE_NEW_PROJECT_REF_READBACK");
   save({...s,refReady:true});return out("WORKSPACE_NEW_PROJECT_REF_READY");
  }
  const b=binding();
  if(s.complete){
   if(!refIs(io.gitRef(),s.head))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"COMPLETED_REF_CHANGED"});
   for(let i=0;i<c.slots.length;i++){const slot=c.slots[i],r=s.results[i],o=snapshot(slot.spec);if(r.status==="VERIFIED"&&(o.d.id!==r.objectId||o.d.version!==r.version||o.d.contentSha256!==r.sourceSha256||o.g.contentSha256!==(i===2&&s.rawHold?c.alternate.sha256:r.sourceSha256)))return out("WORKSPACE_NEW_PROJECT_REVIEW_REQUIRED",{reason:"COMPLETED_FILE_CHANGED"});}
   return out(s.results.every(r=>r.status==="VERIFIED")&&s.rawHold?.verified===true?"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED":"WORKSPACE_NEW_PROJECT_SCENARIO_PARTIAL",{results:summary(),rawReverse:s.rawHold?.status||null,liveW4Passed:false});
  }
  if(s.slot===3){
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
  if(x.status==="HOLD"&&["DISPATCH_UNCERTAIN_NO_RETRY","DRIVE_CREATE_ADMISSION_REQUIRED"].includes(x.reason)){
   const z=snapshot(slot.spec);
   if(!same(clean(z.g),s.seed.source))throw Error("WORKSPACE_NEW_PROJECT_IMPORT_CHANGED");
   const objectId=z.d.state==="PRESENT"?z.d.id:null;
   save({...s,slot:s.slot+1,seed:null,results:[...s.results,{status:"REVIEW",createKey:s.seed.createKey,objectId,version:z.d.version||null,sourceSha256:slot.sha256,reason:x.reason}]});return out("WORKSPACE_NEW_PROJECT_IMPORT_HELD",{slot:s.slot-1,reason:x.reason});
  }
  return out("WORKSPACE_NEW_PROJECT_IMPORT_STEP",{slot:s.slot,step:x.status,reason:x.reason||null});
 }
 return {step,layout,binding:()=>{if(!s||s.folders!==3)throw Error("WORKSPACE_NEW_PROJECT_LAYOUT_NOT_READY");return binding();}};
}
