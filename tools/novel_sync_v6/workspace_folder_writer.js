/* General workspace folder dispatcher. The installed-disabled GAS adapter
 * only exposes inspectFolder, never write authority/allocate/create.
 * A future write adapter must separately prove a live authorization and
 * root/policy binding; tests use a synthetic provider. No file or Git writes. */
function v6WorkspaceFolderWriterGrant(S,io,c,g){
 if(!g||g.schema!==1||g.mode!=="WORKSPACE_FOLDER_CREATE_ONLY"||g.ownerApproved!==true||g.publicationAuthorized!==false||g.binding!==c.binding||g.policyPin!==c.policyPin||S.canonical(g.workspaceRoot)!==S.canonical(c.workspaceRoot)||typeof g.writerId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(g.writerId))return false;
 const {seal,...body}=g;return /^[a-f0-9]{64}$/.test(seal||"")&&seal===io.digest(S.canonical(body))&&io.writeCurrent?.(g)===true;
}
// The provider's fresh inventory can already contain a folder after a
// lost response. Prove the exact ID and every ancestor from the pinned
// complete ledger; a newer revision alone is not this positive witness.
function v6WorkspaceFolderInventoryWitness(S,L,c,path,i,excluded){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x),norm=x=>x.normalize("NFC").toLowerCase(),F="application/vnd.google-apps.folder",root=c?.workspaceRoot?.writeRootId,parts=typeof path==="string"?path.split("/"):[],rows=L?.rows;
 if(!rows||L.scope!=="user"||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||L.revision!==c?.inventoryRevision||L.epoch!==c?.inventoryEpoch||!id(root)||parts.length<2||parts.length>64||parts[0]!=="小說"||parts.some(x=>!x||x==="."||x==="..")||!id(i?.objectId)||!id(i?.parentId)||i.name!==parts.at(-1)||!excluded||typeof excluded.has!=="function")return false;
 const live=r=>r?.epoch===L.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 let k=i.objectId;
 for(let n=parts.length-1;n>=1;n--){
  const r=rows[k],parent=r?.parents?.[0];
  if(!id(k)||!r||r.id!==k||!live(r)||r.name!==parts[n]||r.mime!==F||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||r.driveId||excluded.has(k)||Object.keys(r.originMeta?.tags||{}).some(t=>/^novelV[56]/.test(t))||!Array.isArray(r.parents)||r.parents.length!==1||!id(parent)||n===parts.length-1&&parent!==i.parentId)return false;
  // Case/normalization aliases and multiple live children cannot establish
  // a unique folder identity. The live writer still probes ACL and tags.
  const matches=Object.values(rows).filter(x=>live(x)&&Array.isArray(x.parents)&&x.parents.includes(parent)&&typeof x.name==="string"&&norm(x.name)===norm(parts[n]));
  if(matches.length!==1||matches[0].id!==k)return false;
  k=parent;
 }
 return k===root;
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
  function ready(k){const p=plan.rows[k];return p?.path?.split("/").includes("衍生閱讀")!==true&&p?.status==="READY_PARENT_RECHECK"&&p.actionableFiles>0&&id(p.parentId)&&(!g||typeof io.folderPathApproved!=="function"||io.folderPathApproved(p.path)===true);}
  const name=p=>p.split("/").at(-1);
  if(s.pending){
   const p=s.pending,i=p.intent,k=p.key;
   if(!H(k)||!H(p.candidateSeal)||!H(p.grantSeal)||i.tag!=="workspaceV6FolderIntent"||i.key!==hash(["WORKSPACE_FOLDER_CREATE",c.binding,c.policyPin,k,p.candidateSeal,i.objectId,i.parentId,i.writerId])||k!==hash(["PATH",p.path,null,null])||i.name!==name(p.path))throw Error("WORKSPACE_FOLDER_WRITER_INTENT");
   if(p.path.split("/").includes("衍生閱讀")||!authorized()||g.seal!==p.grantSeal||typeof io.folderPathApproved==="function"&&io.folderPathApproved(p.path)!==true)return out("WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED");
   const live=probe(p.path);
   if(live.parentId!==i.parentId)return out("WORKSPACE_FOLDER_WRITER_PARENT_CHANGED_REVIEW");
   const exact=m=>m?.id===i.objectId&&m.name===i.name&&m.mime===F&&eq(m.parents,[i.parentId])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.appProperties?.workspaceV6Writer===i.writerId&&m.appProperties?.workspaceV6FolderIntent===i.key&&io.ownerOnly(m.id)===true;
   if(live.matches.length){
    if(live.matches.length!==1||live.matches[0].id!==i.objectId||live.matches[0].name!==i.name||!exact(io.findId(i.objectId)))return out("WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW");
    // A lost response can be settled on a refreshed catalog even if the
    // former missing-folder row disappeared. No second provider write.
    const observed=io.folderInventoryCurrent?.(p.path,i)===true;
    const receipt={kind:"FOLDER_IDENTITY_READBACK",path:p.path,intent:i,catalogRevision:c.revision,inventoryRevision:c.inventoryRevision,verifiedAt:io.now(),requiresFreshInventory:!observed,publicationAuthorized:false};
    save({...s,pending:null,rows:{...s.rows,[k]:{...p,status:"VERIFIED",receipt}},receipts:{...s.receipts,[i.key]:receipt}});
    return out("WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED",{recovered:true,folderWrites:0,refreshRequired:!observed});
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
  if(Object.values(s.rows).some(r=>r.status==="VERIFIED"&&r.receipt.inventoryRevision===c.inventoryRevision&&r.receipt.requiresFreshInventory!==false&&!(eq(r.intent,r.receipt.intent)&&io.folderInventoryCurrent?.(r.path,r.intent)===true)))return out("WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED");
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
 // Real ledger-shaped witness with no extra revision: model the normal
 // cloud case where the create succeeded, the response was lost, and the
 // next verified inventory ALREADY contains the exact reserved folder.
 function ledgerWitness(f){
  f.c.inventoryEpoch="epoch";
  const rows=Object.fromEntries([...f.drive.values()].map(m=>[m.id,{id:m.id,name:m.name,mime:m.mime,parents:m.parents,epoch:"epoch",status:"DISCOVERED_UNCLASSIFIED",originMeta:{ownedByMe:m.ownedByMe,shared:m.shared,trashed:m.trashed,tags:{}}}]));
  const ledger={scope:"user",phase:"LIVE",complete:true,revision:f.c.inventoryRevision,epoch:"epoch",rows};
  f.io.folderInventoryCurrent=(path,intent)=>v6WorkspaceFolderInventoryWitness(S,ledger,f.c,path,intent,new Set());
  return ledger;
 }
 f=fixture();f.write=true;f.step();f.lost=true;fails(f.step);f.refresh();
 let ledger=ledgerWitness(f),intent=f.store.load().state.pending.intent,rev=f.c.inventoryRevision;
 ok("fresh complete census positively witnesses the exact reserved parent",f.io.folderInventoryCurrent(folder,intent));
 ledger.rows[intent.objectId].originMeta.shared=true;
 ok("shared folder cannot satisfy the inventory witness",!f.io.folderInventoryCurrent(folder,intent));
 ledger.rows[intent.objectId].originMeta.shared=false;
 ledger.rows.alias={...ledger.rows[intent.objectId],id:"alias",name:"p"};
 ok("normalization collision cannot satisfy the inventory witness",!f.io.folderInventoryCurrent(folder,intent));delete ledger.rows.alias;
 ok("wrong reserved ID cannot satisfy inventory witness",!f.io.folderInventoryCurrent(folder,{...intent,objectId:"another"}));
 let recovered=f.step();
 ok("lost response recovered using already-current inventory with no artificial refresh",recovered.status==="WORKSPACE_FOLDER_WRITER_RECEIPT_VERIFIED"&&recovered.refreshRequired===false&&f.writes===1&&f.c.inventoryRevision===rev);
 ok("child reserves on the SAME proven inventory revision",f.step().status==="WORKSPACE_FOLDER_WRITER_RESERVED"&&f.c.inventoryRevision===rev&&f.store.load().state.pending.intent.parentId===intent.objectId);
 ok("child folder created under exact reserved parent",f.step().folderWrites===1&&f.drive.get("folder2").parents[0]===intent.objectId&&f.writes===2);
 // After actual folder IDs are present, run the real queue, dispatch
 // preview and author admission on the first chapter in the new work.
 // The fixture does not invoke a source writer or grant production access.
 delete f.c.rows[key(child)];f.c.rows[key(file)].existingParentId="folder2";f.c.rows[key(file)].missingFolders=[];f.c.revision++;f.c.inventoryRevision++;
 const chapter=f.c.rows[key(file)],bits=[65],digestBytes=x=>hash(C(x)),gbody={schema:1,mode:"WORKSPACE_SOURCE_WRITE_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",binding:f.c.binding,policyPin:f.c.policyPin,workspaceRoot:f.c.workspaceRoot,writerId:"w",prefixes:[folder],allowPublic:false,allowDriveCreate:true,allowDriveNativeUpdate:false},sg={...gbody,seal:hash(C(gbody))};
 Object.assign(f.io,{scopeGrant:()=>sg,scopeCurrent:()=>true,digestBytes,classify:()=>({code:"PROVIDER_REVIEW",retry:false}),observe:()=>({d:{path:file,profile:chapter.profile,state:"ABSENT",verified:true,parentId:"folder2"},g:{path:file,profile:chapter.profile,state:"PRESENT",verified:true,commit:f.c.gitCommit,blob:chapter.git.blob,mode:chapter.git.mode,bytes:bits,contentSha256:digestBytes(bits)}})});
 const queue=S.build(f.io,"v6_workspace_decision_queue"),author=S.build(f.io,"v6_workspace_author_writer");
 ok("new work chapter leaves WAIT_PARENT after exact child is discovered",runV6WorkspaceQueue(S,f.io,1).status==="WORKSPACE_QUEUE_RECONCILED"&&queue.load().state.rows[key(file)].status==="QUEUED");
 ok("new work first chapter becomes G2D create candidate",runV6WorkspaceQueue(S,f.io,1).status==="WORKSPACE_QUEUE_OBSERVED"&&queue.load().state.rows[key(file)].lastObservation.action==="G2D_CREATE_CANDIDATE");
 ok("actual private dispatch preview produces native create",runV6WorkspaceDispatchPreview(S,f.io,1).plans.NATIVE_CREATE_CANDIDATE===1);
 ok("actual author admission pins the newly witnessed child ID",runV6WorkspaceAuthorAdmission(S,f.io,1).admitted===1&&author.load().state.rows[key(file)].intent.drive.parentId==="folder2"&&f.writes===2);
 f=fixture();f.write=true;f.step();f.lost=true;fails(f.step);f.refresh();
 ok("old receipt without census witness retains hold",f.step().refreshRequired===true&&f.step().status==="WORKSPACE_FOLDER_WRITER_INVENTORY_REFRESH_REQUIRED");
 ledger=ledgerWitness(f);
 ok("existing same-revision receipt can resume once exact inventory evidence is present",f.step().status==="WORKSPACE_FOLDER_WRITER_RESERVED"&&f.store.load().state.pending.intent.parentId==="folder1");
 f=fixture();f.write=true;f.step();f.write=false;ok("revoked grant blocks reserved dispatch",f.step().status==="WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"&&!f.writes);
 f=fixture();f.write=true;f.step();f.drive.set("foreign",{...owner,id:"foreign",name:"p",parents:["novels"]});ok("same-name foreign object is not adopted",f.step().status==="WORKSPACE_FOLDER_WRITER_COLLISION_REVIEW"&&!f.writes);
 f=fixture();f.write=true;f.step();f.grant.seal=hash("bad");ok("changed grant cannot inherit pending",f.step().status==="WORKSPACE_FOLDER_WRITER_PENDING_AUTHORITY_REQUIRED"&&!f.writes);
 f=fixture();f.write=true;f.step();f.c.policyPin=hash("other");f.c.revision++;runV6WorkspaceQueue(S,f.io);ok("changed root/policy preserves prior pending review",f.step().status==="WORKSPACE_FOLDER_WRITER_PREVIOUS_INTENT_REVIEW"&&!f.writes);
 f=fixture();f.c.revision++;ok("stale queue blocks even preview",f.step().status==="WORKSPACE_FOLDER_WRITER_QUEUE_REFRESH_REQUIRED");
 f=fixture();f.approved=false;ok("private read grant is independent of create grant",f.step().status==="WORKSPACE_FOLDER_WRITER_PRIVATE_GRANT_REQUIRED"&&!f.alloc);
 return a;
}

/* Production folder transport. Only an exact durable pending folder intent
 * may reach the provider. Folder and source grants are independent and
 * neither is sufficient without the release authority. */
function createV6WorkspaceAuthorFolderAdapter(S,io,c,sourceGrant,folderGrant){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),F="application/vnd.google-apps.folder",root=c.workspaceRoot;
 const current=()=>io.current()===true&&io.readApproved(c)===true&&io.releaseCurrent()===true;
 const grantCurrent=g=>current()&&eq(g,folderGrant)&&v6WorkspaceDispatchScopeGrant(S,{digest:io.digest,scopeCurrent:x=>io.sourceGrantCurrent(x)},c,sourceGrant)&&sourceGrant.writerId===folderGrant.writerId&&sourceGrant.allowDriveCreate===true;
 function pathApproved(path){
  if(!grantCurrent(folderGrant)||typeof path!=="string")return false;
  const parts=path.split("/");
  const reserved=new Set(["家庭總檔","00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","Drive回補與圖像核驗","衍生閱讀"]);
  return parts.length>=2&&parts[0]==="小說"&&parts.length<=64&&parts.every(x=>x&&x!=="."&&x!==".."&&!reserved.has(x)&&!/[\\\x00-\x1f\x7f]/.test(x))&&sourceGrant.prefixes.some(p=>path===p||path.startsWith(p+"/"));
 }
 const protectedId=k=>[root.myDriveId,root.workspaceId,root.writeRootId].includes(k)||io.protectedId(k)===true;
 const valid=()=>v6WorkspaceFolderWriterGrant(S,{digest:io.digest,writeCurrent:grantCurrent},c,folderGrant);
 function guard(){if(!valid())throw Error("AUTHOR_FOLDER_RELEASE_REQUIRED");}
 function create(m){
  guard();const p=io.pending(),i=p?.intent;
  if(!p||!i||p.grantSeal!==folderGrant.seal||p.key!==io.digest(C(["PATH",p.path,null,null]))||!pathApproved(p.path)||i.key!==io.digest(C(["WORKSPACE_FOLDER_CREATE",c.binding,c.policyPin,p.key,p.candidateSeal,i.objectId,i.parentId,i.writerId]))||i.tag!=="workspaceV6FolderIntent"||!id(i.objectId)||!id(i.parentId)||protectedId(i.objectId)||i.writerId!==folderGrant.writerId||i.name!==p.path.split("/").at(-1)||!eq(m,{id:i.objectId,name:i.name,mimeType:F,parents:[i.parentId],appProperties:{workspaceV6Writer:i.writerId,workspaceV6FolderIntent:i.key}}))throw Error("AUTHOR_FOLDER_PENDING_SCOPE");
  const before=io.inspectFolder(p.path);
  if(before?.complete!==true||before.parentId!==i.parentId||!Array.isArray(before.matches)||before.matches.length||io.findId(i.objectId)!==null||!eq(io.pending(),p))throw Error("AUTHOR_FOLDER_PRECREATE_CHANGED");
  guard();
  if(io.verifyRelease()!==true||!valid()||!eq(io.pending(),p))throw Error("AUTHOR_FOLDER_PENDING_CHANGED");
  const latest=io.inspectFolder(p.path);if(latest?.complete!==true||latest.parentId!==i.parentId||!Array.isArray(latest.matches)||latest.matches.length||io.findId(i.objectId)!==null||!eq(io.pending(),p)||!valid())throw Error("AUTHOR_FOLDER_PRECREATE_CHANGED");
  return io.create(m);
 }
 return {writerGrant:()=>folderGrant,writeCurrent:grantCurrent,folderPathApproved:pathApproved,protectedId,ownerOnly:io.ownerOnly,findId:k=>{guard();return io.findId(k);},children:k=>{guard();return io.children(k);},allocateId:()=>{guard();if(io.verifyRelease()!==true||!valid())throw Error("AUTHOR_FOLDER_RELEASE_REQUIRED");return io.allocateId();},reserve:()=>{guard();io.reserve();},create};
}
function novelV6WorkspaceAuthorFolderAdapter_(S,base,c,sourceGrant,folderGrant,f,privateIO,budget,runtime,held){
 const p=PropertiesService.getScriptProperties(),raw=p.getProperty("NOVEL_V6_WORKSPACE_FOLDER_CREATE_GRANT"),scopeRaw=p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE"),C=S.canonical,eq=(a,z)=>C(a)===C(z),current=()=>held()===true&&runtime.current()===true&&p.getProperty("NOVEL_V6_WORKSPACE_FOLDER_CREATE_GRANT")===raw&&p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE")===scopeRaw;
 const releaseCurrent=()=>current()&&runtime.releaseLeaseCurrent()===true,verifyRelease=()=>releaseCurrent()&&runtime.releaseForFolder(held,budget)===true;
 const protectedIds=new Set([...runtime.privateFolderIds,...runtime.excludedIds]);
 return createV6WorkspaceAuthorFolderAdapter(S,{current,readApproved:base.readApproved,releaseCurrent,verifyRelease,digest:base.digest,sourceGrantCurrent:x=>current()&&eq(x,JSON.parse(scopeRaw||"null")),pending:()=>{const q=S.build(base,"v6_workspace_folder_writer").load();return q?.state.binding===c.binding&&q.state.policyPin===c.policyPin?q.state.pending:null;},inspectFolder:base.inspectFolder,protectedId:k=>protectedIds.has(k),findId:k=>privateIO.meta(k,true),children:f.list,ownerOnly:f.ownerOnly,allocateId:()=>budget.call("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],reserve:()=>budget.reserve({fetch:30,drive:45},9000),create:m=>budget.call("drive",()=>{if(!current())throw Error("AUTHOR_FOLDER_SCOPE_CHANGED");return Drive.Files.create(m,null,{fields:"id"});})},c,sourceGrant,folderGrant);
}
function testV6WorkspaceAuthorFolderAdapter(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),root={myDriveId:"root",workspaceId:"workspace",writeRootId:"novels"},c={binding:H,policyPin:H,workspaceRoot:root};
 const sealed=x=>({...x,seal:digest(C(x))}),g=sealed({schema:1,mode:"WORKSPACE_SOURCE_WRITE_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",binding:H,policyPin:H,workspaceRoot:root,prefixes:["小說/P"],allowPublic:false,allowDriveCreate:true,allowDriveNativeUpdate:false}),fg=sealed({schema:1,mode:"WORKSPACE_FOLDER_CREATE_ONLY",ownerApproved:true,publicationAuthorized:false,writerId:"writer",binding:H,policyPin:H,workspaceRoot:root});
 const path="小說/P",key=digest(C(["PATH",path,null,null])),i={objectId:"new",parentId:"novels",name:"P",writerId:"writer",tag:"workspaceV6FolderIntent",key:digest(C(["WORKSPACE_FOLDER_CREATE",H,H,key,H,"new","novels","writer"]))},p={key,path,candidateSeal:H,grantSeal:fg.seal,intent:i},m={id:"new",name:"P",mimeType:"application/vnd.google-apps.folder",parents:["novels"],appProperties:{workspaceV6Writer:"writer",workspaceV6FolderIntent:i.key}};
 let active=true,release=true,liveRelease=true,pending=p,collision=false,parent="novels",writes=0;
 const io={current:()=>active,readApproved:()=>active,releaseCurrent:()=>release,verifyRelease:()=>liveRelease,digest,sourceGrantCurrent:()=>active,pending:()=>pending,inspectFolder:()=>({complete:true,parentId:parent,matches:collision?[{id:"other"}]:[]}),protectedId:k=>k==="private",findId:()=>null,children:()=>({complete:true,items:[]}),ownerOnly:()=>true,allocateId:()=>"new",reserve:()=>{},create:()=>{writes++;return {id:"new"};}},a=createV6WorkspaceAuthorFolderAdapter(S,io,c,g,fg);
 ok("approved direct folder and descendants only",a.folderPathApproved(path)&&a.folderPathApproved(path+"/chapters")&&!a.folderPathApproved("小說/Other")&&!a.folderPathApproved("小說"));
 ok("family and derived paths not admitted",!a.folderPathApproved(path+"/衍生閱讀")&&!a.folderPathApproved(path+"/衍生閱讀/volumes")&&!a.folderPathApproved(path+"/99_原文匯出")&&!a.folderPathApproved("小說/家庭總檔"));
 pending=null;ok("no durable pending no create",fails(()=>a.create(m))&&!writes);pending=p;
 ok("wrong payload rejected",fails(()=>a.create({...m,name:"other"}))&&!writes);
 collision=true;ok("fresh collision blocks create",fails(()=>a.create(m))&&!writes);collision=false;
 parent="other";ok("parent change blocks create",fails(()=>a.create(m))&&!writes);parent="novels";
 release=false;ok("independent release blocks provider",fails(()=>a.create(m))&&!writes);release=true;
 active=false;ok("revocation blocks provider",fails(()=>a.create(m))&&!writes);active=true;
 liveRelease=false;ok("cached eligibility cannot substitute for fresh mutation release",fails(()=>a.create(m))&&!writes);liveRelease=true;
 ok("exact persisted reservation permits one provider call",a.create(m).id==="new"&&writes===1);
 return out;
}
