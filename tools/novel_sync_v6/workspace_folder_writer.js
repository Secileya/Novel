/* General workspace folder dispatcher. The installed-disabled GAS adapter
 * only exposes inspectFolder, never write authority/allocate/create.
 * A future write adapter must separately prove a live authorization and
 * root/policy binding; tests use a synthetic provider. No file or Git writes. */
function v6WorkspaceFolderWriterGrant(S,io,c,g){
 if(!g||g.schema!==1||g.mode!=="WORKSPACE_FOLDER_CREATE_ONLY"||g.ownerApproved!==true||g.publicationAuthorized!==false||g.binding!==c.binding||g.policyPin!==c.policyPin||S.canonical(g.workspaceRoot)!==S.canonical(c.workspaceRoot)||typeof g.writerId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(g.writerId))return false;
 const {seal,...body}=g;return /^[a-f0-9]{64}$/.test(seal||"")&&seal===io.digest(S.canonical(body))&&io.writeCurrent?.(g)===true;
}
function runV6WorkspaceFolderWriter(S,io){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),hash=x=>io.digest(C(x)),H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),scope=io.isolatedGeneralFolder===true?"v6_workspace_general_folder_fixture_writer":"v6_workspace_folder_writer",queueScope=io.isolatedGeneralFolder===true?"v6_workspace_general_folder_fixture_queue":"v6_workspace_decision_queue",F="application/vnd.google-apps.folder",out=(status,extra={})=>({status,overall:"PARTIAL",publicationAuthorized:false,productionWritesAuthorized:false,fileWrites:0,...extra});
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c);
  if(!current())return out("WORKSPACE_FOLDER_WRITER_PRIVATE_GRANT_REQUIRED");
  const q=S.build(io,queueScope).load();
  if(!q||q.state.binding!==c.binding||q.state.policyPin!==c.policyPin||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.catalogRoot!==c.gitRoot)return out("WORKSPACE_FOLDER_WRITER_QUEUE_REFRESH_REQUIRED");
  const guard=()=>current()&&eq(io.head(queueScope),q.ptr),plan=v6WorkspaceFolderSchedule(S,io,c,q.state,io.now()),g=io.writerGrant?.()||null,authorized=()=>!!g&&guard()&&v6WorkspaceFolderWriterGrant(S,io,c,g),store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_FOLDER_WRITER_PIN_CHANGED");io.setHead(k,v);}},scope),loaded=store.load(),old=loaded?.state||null;
  const header={schema:1,scope,binding:c.binding,policyPin:c.policyPin};
  if(io.isolatedGeneralFolder===true&&old&&(old.binding!==c.binding||old.policyPin!==c.policyPin))return out("WORKSPACE_FOLDER_WRITER_FIXTURE_SCOPE_CHANGED");
  if(old&&(old.binding!==c.binding||old.policyPin!==c.policyPin)){
   if(old.pending)return out("WORKSPACE_FOLDER_WRITER_PREVIOUS_INTENT_REVIEW");
   // Previous root's private immutable manifest remains reachable.
   store.transaction(old.revision,()=>({...header,revision:old.revision+1,rows:{},receipts:{},pending:null}));
   return out("WORKSPACE_FOLDER_WRITER_SCOPE_REBASED");
  }
  const s=old||{...header,revision:-1,rows:{},receipts:{},pending:null};
  function save(n){if(!guard())throw Error("WORKSPACE_FOLDER_WRITER_PIN_CHANGED");store.transaction(old?.revision??null,prev=>{if(old&&!eq(prev,old))throw Error("WORKSPACE_FOLDER_WRITER_STATE_CHANGED");return {...n,revision:s.revision+1};});}
  function probe(path){
   const p=io.inspectFolder(path);if(!p||p.complete!==true||!id(p.parentId)||!Array.isArray(p.matches)||p.matches.some(m=>!id(m.id)||typeof m.name!=="string")||new Set(p.matches.map(m=>m.id)).size!==p.matches.length||!guard())throw Error("WORKSPACE_FOLDER_WRITER_PROBE");
   return p;
  }
  const rowSeal=k=>hash([c.binding,c.policyPin,q.state.rows[k]?.fingerprint,plan.rows[k]?.parentId]);
  function ready(k){const p=plan.rows[k];return p?.status==="READY_PARENT_RECHECK"&&p.actionableFiles>0&&id(p.parentId);}
  const name=p=>p.split("/").at(-1);
  if(s.pending){
   const p=s.pending,i=p.intent,k=p.key;
   if(!H(k)||!H(p.candidateSeal)||!H(p.grantSeal)||i.tag!=="workspaceV6FolderIntent"||i.key!==hash(["WORKSPACE_FOLDER_CREATE",c.binding,c.policyPin,k,p.candidateSeal,i.objectId,i.parentId,i.writerId])||k!==hash(["PATH",p.path,null,null])||i.name!==name(p.path))throw Error("WORKSPACE_FOLDER_WRITER_INTENT");
   if(!authorized()||g.seal!==p.grantSeal)return out("WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED");
   const live=probe(p.path);
   if(live.parentId!==i.parentId)return out("WORKSPACE_FOLDER_WRITER_PARENT_CHANGED_REVIEW");
   const exact=m=>m?.id===i.objectId&&m.name===i.name&&m.mime===F&&eq(m.parents,[i.parentId])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.appProperties?.workspaceV6Writer===i.writerId&&m.appProperties?.workspaceV6FolderIntent===i.key&&io.ownerOnly(m.id)===true;
   if(live.matches.length){
    if(live.matches.length!==1||live.matches[0].id!==i.objectId||live.matches[0].name!==i.name||!exact(io.findId(i.objectId)))return out("WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW");
    // A lost response can be settled on a refreshed catalog even if the
    // former missing-folder row disappeared. No second provider write.
    const receipt={kind:"FOLDER_IDENTITY_READBACK",path:p.path,intent:i,catalogRevision:c.revision,inventoryRevision:c.inventoryRevision,verifiedAt:io.now(),requiresFreshInventory:true,publicationAuthorized:false};
    save({...s,pending:null,rows:{...s.rows,[k]:{...p,status:"VERIFIED",receipt}},receipts:{...s.receipts,[i.key]:receipt}});
    return out("WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED",{recovered:true,folderWrites:0,refreshRequired:true});
   }
   if(!ready(k)||rowSeal(k)!==p.candidateSeal||plan.rows[k].path!==p.path||plan.rows[k].parentId!==i.parentId||io.findId(i.objectId)!==null)return out("WORKSPACE_FOLDER_WRITER_INTENT_STALE_REVIEW");
   const validIntent=()=>authorized()&&eq(io.head(scope),loaded.ptr)&&ready(k)&&rowSeal(k)===p.candidateSeal;
   const result=v6WorkspaceEnsureFolder({...io,workspaceFolderAuthority:()=>validIntent(),current:validIntent,parentCurrent:parent=>{const z=probe(p.path);return parent===i.parentId&&z.parentId===parent;},children:io.children,reserve:()=>{io.reserve();if(!validIntent())throw Error("WORKSPACE_FOLDER_WRITER_AUTHORITY_CHANGED");}},i);
   // Do not publish a new queue baseline here. Inventory must rediscover
   // the created directory; persistent intent remains if post-write pin fails.
   if(!guard())return out("WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED");
   const receipt={kind:"FOLDER_IDENTITY_READBACK",path:p.path,intent:i,catalogRevision:c.revision,inventoryRevision:c.inventoryRevision,verifiedAt:io.now(),requiresFreshInventory:true,publicationAuthorized:false};
   save({...s,pending:null,rows:{...s.rows,[k]:{...p,status:"VERIFIED",receipt}},receipts:{...s.receipts,[i.key]:receipt}});
   return out("WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED",{recovered:!result.created,folderWrites:result.created?1:0,refreshRequired:true});
  }
  // A verified directory must appear in a fresh inventory before another
  // child is admitted. The old queue is not edited by this writer.
  if(Object.values(s.rows).some(r=>r.status==="VERIFIED"&&r.receipt.inventoryRevision===c.inventoryRevision))return out("WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED");
  const candidates=Object.entries(plan.rows).filter(([k])=>ready(k)).sort((a,b)=>a[1].path.split("/").length-b[1].path.split("/").length||a[1].path.localeCompare(b[1].path));
  if(g&&!authorized())return out("WORKSPACE_FOLDER_WRITER_AUTHORITY_REQUIRED");
  const selected=candidates.find(([k])=>{const r=s.rows[k];return r?.status!=="VERIFIED"&&(g?!(r?.status==="COLLISION"&&r.catalogRevision===c.revision&&r.candidateSeal===rowSeal(k)):!(r?.candidateSeal===rowSeal(k)));});
  if(!selected)return out("WORKSPACE_FOLDER_WRITER_IDLE",{summary:plan.summary});
  const [k,p]=selected,live=probe(p.path),candidateSeal=rowSeal(k);
  if(!H(candidateSeal)||live.parentId!==p.parentId)return out("WORKSPACE_FOLDER_WRITER_PARENT_CHANGED_REVIEW");
  if(live.matches.length||!g){
   const status=live.matches.length?"COLLISION":"ABSENCE_PREVIEW_ONLY",r={status,path:p.path,candidateSeal,catalogRevision:c.revision,parentId:live.parentId,matches:live.matches,checkedAt:io.now(),publicationAuthorized:false};
   save({...s,rows:{...s.rows,[k]:r}});return out(live.matches.length?"WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW":"WORKSPACE_FOLDER_WRITER_ABSENCE_PREVIEW_SAVED",{folderWrites:0});
  }
  if(!authorized())return out("WORKSPACE_FOLDER_WRITER_AUTHORITY_REQUIRED");
  const objectId=io.allocateId();if(!id(objectId)||io.protectedId(objectId)||io.findId(objectId)!==null||Object.values(s.rows).some(r=>r.intent?.objectId===objectId))throw Error("WORKSPACE_FOLDER_WRITER_RESERVATION");
  const intent={objectId,parentId:live.parentId,name:name(p.path),writerId:g.writerId,tag:"workspaceV6FolderIntent",key:hash(["WORKSPACE_FOLDER_CREATE",c.binding,c.policyPin,k,candidateSeal,objectId,live.parentId,g.writerId])};
  if(!authorized())return out("WORKSPACE_FOLDER_WRITER_AUTHORITY_REQUIRED");
  save({...s,pending:{key:k,path:p.path,candidateSeal,grantSeal:g.seal,intent},rows:{...s.rows,[k]:{status:"RESERVED",path:p.path,intent,candidateSeal,catalogRevision:c.revision}}});
  return out("WORKSPACE_FOLDER_WRITER_RESERVED",{folderWrites:0});
 });
}
function testV6WorkspaceFolderWriter(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},key=p=>hash(C(["PATH",p,null,null])),sha=x=>x.repeat(40),F="application/vnd.google-apps.folder",folder="小說/P",child=folder+"/正文",file=child+"/a.md",owner={ownedByMe:true,shared:false,trashed:false,mime:F};
 function fixture(){
  const f={active:true,approved:true,write:false,now:1,seq:0,alloc:0,writes:0,heads:new Map(),objects:new Map(),drive:new Map(),lost:false,denied:false},root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},r1={kind:"FOLDER_CREATE_CANDIDATE",path:folder,parentPath:"小說",existingParentId:"novels"},r2={kind:"FOLDER_CREATE_CANDIDATE",path:child,parentPath:folder,existingParentId:null},r3={kind:"GIT_NEW_CANDIDATE",path:file,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive:null,git:{blob:sha("c"),mode:"100644",bytes:1},parentPath:child,existingParentId:null,missingFolders:[folder,child]};
  f.c={binding:hash("binding"),policyPin:hash("policy"),workspaceRoot:root,gitCommit:sha("a"),gitRoot:sha("b"),inventoryRevision:1,revision:1,rows:{[key(folder)]:r1,[key(child)]:r2,[key(file)]:r3}};
  const clone=x=>JSON.parse(JSON.stringify(x)),meta=k=>clone(f.drive.get(k)||null),children=p=>({complete:true,items:[...f.drive.values()].filter(x=>x.parents?.[0]===p).map(clone)});
  const body={schema:1,mode:"WORKSPACE_FOLDER_CREATE_ONLY",ownerApproved:true,publicationAuthorized:false,binding:f.c.binding,policyPin:f.c.policyPin,workspaceRoot:root,writerId:"w"};f.grant={...body,seal:hash(C(body))};
  f.io={digest:hash,now:()=>f.now,catalog:()=>f.c,current:()=>f.active,readApproved:()=>f.approved,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),writerGrant:()=>f.write?f.grant:null,writeCurrent:()=>f.write&&!f.denied,findId:meta,children,ownerOnly:()=>!f.denied,protectedId:k=>["root","ws","novels"].includes(k),allocateId:()=>"folder"+(++f.alloc),reserve:()=>{},create:m=>{f.writes++;f.drive.set(m.id,{...owner,...m});if(f.lost){f.lost=false;throw Error("lost");}return {id:m.id};},inspectFolder:p=>{const parent=p===folder?"novels":f.parentId;return {parentId:parent,matches:children(parent).items.filter(x=>x.name.toLowerCase()===p.split("/").at(-1).toLowerCase()).map(x=>({id:x.id,name:x.name})),complete:true};}};
  runV6WorkspaceQueue(S,f.io);f.step=()=>runV6WorkspaceFolderWriter(S,f.io);f.store=S.build(f.io,"v6_workspace_folder_writer");f.refresh=()=>{f.parentId=[...f.drive.values()].find(x=>x.name==="P").id;delete f.c.rows[key(folder)];f.c.rows[key(child)].existingParentId=f.parentId;f.c.rows[key(file)].missingFolders=[child];f.c.revision++;f.c.inventoryRevision++;runV6WorkspaceQueue(S,f.io);};return f;
 }
 let f=fixture();ok("real queue parent absence preview has no allocation authority",f.step().status==="WORKSPACE_FOLDER_WRITER_ABSENCE_PREVIEW_SAVED"&&!f.alloc&&!f.writes);
 ok("unchanged preview does not repeat",f.step().status==="WORKSPACE_FOLDER_WRITER_IDLE");
 f.write=true;ok("separate grant allows reservation only",f.step().status==="WORKSPACE_FOLDER_WRITER_RESERVED"&&f.alloc===1&&!f.writes);
 f.lost=true;ok("lost provider response preserves exact pending ID",fails(f.step)&&f.writes===1&&f.store.load().state.pending.intent.objectId==="folder1");
 f.refresh();ok("fresh inventory can recover removed candidate with exact tag",f.step().status==="WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED"&&f.writes===1&&!f.store.load().state.pending);
 ok("children wait for subsequent inventory refresh",f.step().status==="WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED");f.c.revision++;f.c.inventoryRevision++;runV6WorkspaceQueue(S,f.io);
 ok("child reserves only after proven live parent",f.step().status==="WORKSPACE_FOLDER_WRITER_RESERVED"&&f.store.load().state.pending.intent.parentId==="folder1");
 ok("child provider creation verified, not technical artifact tag",f.step().folderWrites===1&&f.drive.get("folder2").appProperties.workspaceV6Writer==="w"&&!f.drive.get("folder2").appProperties.novelV6Writer);
 f=fixture();f.write=true;f.step();f.write=false;ok("revoked grant blocks reserved dispatch",f.step().status==="WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"&&!f.writes);
 f=fixture();f.write=true;f.step();f.drive.set("foreign",{...owner,id:"foreign",name:"p",parents:["novels"]});ok("same-name foreign object is not adopted",f.step().status==="WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW"&&!f.writes);
 f=fixture();f.write=true;f.step();f.grant.seal=hash("bad");ok("changed grant cannot inherit pending",f.step().status==="WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"&&!f.writes);
 f=fixture();f.write=true;f.step();f.c.policyPin=hash("other");f.c.revision++;runV6WorkspaceQueue(S,f.io);ok("changed root/policy preserves prior pending review",f.step().status==="WORKSPACE_FOLDER_WRITER_PREVIOUS_INTENT_REVIEW"&&!f.writes);
 f=fixture();f.c.revision++;ok("stale queue blocks even preview",f.step().status==="WORKSPACE_FOLDER_WRITER_QUEUE_REFRESH_REQUIRED");
 f=fixture();f.approved=false;ok("private read grant is independent of create grant",f.step().status==="WORKSPACE_FOLDER_WRITER_PRIVATE_GRANT_REQUIRED"&&!f.alloc);
 return a;
}
