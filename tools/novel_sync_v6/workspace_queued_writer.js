/* Synthetic-only queue-to-writer admission. Never reads the author queue.
 * Existing exchange journal owns prepared/pending/readback state. This
 * private queue holds exact decision evidence, not source bytes.
 */
function createV6WorkspaceSyntheticQueue(S,io,b,sp){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),same=(x,y)=>C(x??null)===C(y??null),clean=v6WorkspaceCleanObservation,hash=x=>io.digest(C(x)),scope="v6_workspace_synthetic_dispatch";
 const seal=hash(["SYNTHETIC_QUEUE_V1",b,sp]),key=hash(["PATH",sp.path,null,null]),policy=hash(["SYNTHETIC_POLICY",b.fixtureSeal,sp]);
 if(b?.repository!=="Secileya/Novel"||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(b.ref)||!H(b.fixtureSeal)||!H(seal)||!H(key)||!sp?.path?.startsWith("小說/")||typeof io.allowed!=="function")throw Error("WORKSPACE_SYNTHETIC_QUEUE_SCOPE");
 // Called inside the exchange journal lock; no second ScriptLock.
 const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!io.current())throw Error("WORKSPACE_SYNTHETIC_QUEUE_REVOKED");io.setHead(k,v);}},scope);
 function admit(spec,binding,o,row){
  if(!io.current()||!same(spec,sp)||!same(binding,b)||!o?.d||!o?.g)return false;
  for(const x of [o.d,o.g])if(x.verified!==true||x.path!==sp.path||x.profile!==sp.profile||!["PRESENT","ABSENT"].includes(x.state)||x.state==="PRESENT"&&(!x.bytes||!H(x.contentSha256)||io.digestBytes(x.bytes)!==x.contentSha256||!io.allowed(sp,x.contentSha256)))return false;
  const d=clean(o.d),g=clean(o.g),base=row?.baseline||null,i=row?.pending||row?.prepared,loaded=store.loadKeys([seal]),state=loaded?.state,prior=state?.rows?.[seal],bound=hash(["SYNTHETIC_DISPATCH_STORE_V1",b.writerId]);
  if(state&&state.binding!==bound)return false;
  if(i){
   // Recovery is bound to the old decision, not a new interpretation of
   // the changed destination. Only exchange proof can settle the write.
   return !!prior&&same(prior.baseline,base)&&prior.action===i.action&&prior.action.slice(0,3)===i.direction&&same(prior.drive,i.direction==="D2G"?i.source:i.destination)&&same(prior.git,i.direction==="D2G"?i.destination:i.source)&&io.current();
  }
  const candidate={kind:d.state==="ABSENT"?"GIT_NEW_CANDIDATE":g.state==="ABSENT"?"DRIVE_NEW_CANDIDATE":"COMPARE_PINNED_BYTES",path:sp.path,profile:sp.profile,mime:sp.mime,drive:d.state==="PRESENT"?{id:d.id,version:d.version,parentId:d.parentId,name:d.name}:null,git:g.state==="PRESENT"?{blob:g.blob,mode:g.mode,bytes:o.g.bytes.length}:null,existingParentId:d.parentId};
  const catalog={revision:0,policyPin:policy,gitCommit:g.commit},q=v6WorkspaceQueueObservation(S,io,catalog,{key,path:sp.path,candidate,baseline:base},o),action=q.lastObservation?.action;
  if(!action||!["ACTION_CANDIDATE","CONFLICT_REVIEW","REPRESENTATION_EQUAL"].includes(q.status))return false;
  const next={seal,key,policyPin:policy,action,baseline:base,drive:d,git:g,observationDigest:q.lastObservation.digest,status:q.status};
  if(!same(prior,next)){
   if(!io.current())return false;
   if(!loaded)store.transaction(null,()=>({schema:1,scope,binding:bound,revision:0,rows:{[seal]:next},receipts:{}}));
   else store.transactionKeys(state.revision,[seal],s=>({...s,revision:s.revision+1,rows:{...s.rows,[seal]:next}}));
  }
  return io.current();
 }
 return {admit};
}

/* Reusable create-only folder operation for a durable reserved ID and
 * pinned parent. Never adopts a same-name foreign folder or overwrites.
 */
function v6WorkspaceEnsureFolder(io,intent){
 const C=v6NativeCanonical,F="application/vnd.google-apps.folder",same=(a,b)=>C(a)===C(b),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),norm=x=>x.normalize("NFC").toLowerCase();
 const {objectId,parentId,name,writerId,tag,key}=intent||{};
 if(![objectId,parentId,writerId].every(id)||objectId===parentId||typeof name!=="string"||!name||name.length>255||name==="."||name===".."||/[\/\\\x00-\x1f\x7f]/.test(name)||!(tag==="novelV6WorkspaceNewProject"||tag==="workspaceV6FolderIntent"&&io.workspaceFolderAuthority?.(intent)===true)||!/^[a-f0-9]{64}$/.test(key||""))throw Error("WORKSPACE_FOLDER_INTENT");
 const writerTag=tag==="workspaceV6FolderIntent"?"workspaceV6Writer":"novelV6Writer";
 const guard=()=>{if(!io.current(intent)||!io.parentCurrent(parentId)||io.protectedId(objectId)||tag==="workspaceV6FolderIntent"&&io.workspaceFolderAuthority?.(intent)!==true)throw Error("WORKSPACE_FOLDER_SCOPE_CHANGED");};
 const exact=m=>m?.id===objectId&&m.name===name&&m.mime===F&&same(m.parents,[parentId])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.appProperties?.[writerTag]===writerId&&m.appProperties?.[tag]===key&&io.ownerOnly(objectId)===true;
 function matches(){const r=io.children(parentId);if(r?.complete!==true||!Array.isArray(r.items)||r.items.some(x=>!id(x.id)||typeof x.name!=="string")||new Set(r.items.map(x=>x.id)).size!==r.items.length)throw Error("WORKSPACE_FOLDER_LIST_INCOMPLETE");return r.items.filter(x=>norm(x.name)===norm(name));}
 guard();const siblings=matches(),reserved=io.findId(objectId);
 if(siblings.length>1||reserved&&!exact(reserved)||siblings.length&&(!reserved||siblings[0].id!==objectId))throw Error("WORKSPACE_FOLDER_COLLISION");
 if(!reserved){
  io.reserve();guard();
  if(matches().length||io.findId(objectId))throw Error("WORKSPACE_FOLDER_PRECREATE_CHANGED");
  guard();const r=io.create({id:objectId,name,mimeType:F,parents:[parentId],appProperties:{[writerTag]:writerId,[tag]:key}});
  if(r?.id!==objectId)throw Error("WORKSPACE_FOLDER_RESPONSE");
 }
 guard();const after=matches(),actual=io.findId(objectId);
 if(after.length!==1||after[0].id!==objectId||!exact(actual))throw Error("WORKSPACE_FOLDER_READBACK");
 guard();return {status:"WORKSPACE_FOLDER_VERIFIED",objectId,parentId,created:!reserved};
}

function testV6WorkspaceSyntheticQueue(S){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},fails=f=>{try{f();return false;}catch(_){return true;}},C=S.canonical,hash=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},db=x=>hash(JSON.stringify(x)),sp={path:"小說/Test/a.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"w",rootId:"root",ref:"validation/novel-v6-workspace-test",fixtureSeal:hash("fixture")},f={seq:0,active:true,heads:new Map(),objects:new Map()},io={digest:hash,digestBytes:db,current:()=>f.active,allowed:(s,h)=>[db([1]),db([2]),db([3])].includes(h),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
 const open=()=>createV6WorkspaceSyntheticQueue(S,io,b,sp),d={...sp,state:"PRESENT",verified:true,id:"doc",version:"1",parentId:"p",name:"a",bytes:[1],contentSha256:db([1])},g={...sp,state:"ABSENT",verified:true,commit:"a".repeat(40)},o={d,g},clean=v6WorkspaceCleanObservation;
 const admit=(o,row=null)=>open().admit(sp,b,o,row),i={action:"D2G_CREATE_CANDIDATE",direction:"D2G",source:clean(d),destination:clean(g)};
 ok("synthetic decision persisted before writer",admit(o)&&f.heads.size===1);
 const n=f.seq;ok("identical observation no extra checkpoint",admit(o)&&f.seq===n);
 ok("prepared intent exact admission",admit(o,{prepared:i}));
 const newGit={...g,state:"PRESENT",blob:"b".repeat(40),mode:"100644",bytes:[1],contentSha256:db([1])};
 ok("pending changed destination allowed for original intent reconciliation",admit({d,g:newGit},{pending:i}));
 ok("different intent cannot inherit old queue",!admit(o,{pending:{...i,action:"D2G_UPDATE_CANDIDATE"}}));
 ok("arbitrary private payload not admitted",!admit({d:{...d,bytes:[9],contentSha256:db([9])},g}));
 ok("hash mismatch not admitted",!admit({d:{...d,bytes:[2]},g}));
 ok("wrong branch binding rejected",!open().admit(sp,{...b,ref:"main"},o,null));
 ok("production binding cannot construct",fails(()=>createV6WorkspaceSyntheticQueue(S,io,{...b,productionTarget:true},sp)));
 f.active=false;ok("revoked grant stops admission",!admit(o,{pending:i}));f.active=true;
 const before={verified:true,driveId:"doc",driveVersion:"1",path:sp.path,profile:sp.profile,contentSha256:d.contentSha256,gitBlob:newGit.blob},changed={...d,version:"2",bytes:[2],contentSha256:db([2])},obs={d:changed,g:newGit};
 ok("fresh changed pair redecided using writer baseline",admit(obs,{baseline:before}));
 ok("wrong baseline cannot recover prepared intent",!admit(obs,{baseline:{...before,driveVersion:"99"},prepared:{action:"D2G_UPDATE_CANDIDATE",direction:"D2G",source:clean(changed),destination:clean(newGit)}}));
 ok("absent side with existing baseline not authorized to create",!admit(o,{baseline:before}));
 const state=S.build({...io,lock:f=>f()},"v6_workspace_synthetic_dispatch").load().state;ok("queue stores metadata and hashes only",Object.values(state.rows).every(x=>!Object.hasOwn(x.drive,"bytes")&&!Object.hasOwn(x.git,"bytes")));
 return tests;
}
function testV6WorkspaceEnsureFolder(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},fails=f=>{try{f();return false;}catch(_){return true;}},F="application/vnd.google-apps.folder",intent={objectId:"new",parentId:"parent",name:"Project",writerId:"writer",tag:"novelV6WorkspaceNewProject",key:"a".repeat(64)};
 function fixture(){const f={allowed:true,parent:true,items:new Map(),writes:0,lost:false,complete:true,afterReserve:null};f.io={current:()=>f.allowed,parentCurrent:()=>f.parent,protectedId:()=>false,children:()=>({complete:f.complete,items:[...f.items.values()]}),findId:k=>f.items.get(k)||null,ownerOnly:()=>true,reserve:()=>{f.afterReserve?.();},create:m=>{f.writes++;f.items.set(m.id,{...m,mime:F,ownedByMe:true,shared:false,trashed:false});if(f.lost)throw Error("lost");return {id:m.id};}};f.run=()=>v6WorkspaceEnsureFolder(f.io,intent);return f;}
 let f=fixture();ok("create then exact readback",f.run().created&&f.writes===1);ok("same reserved identity replay no duplicate",!f.run().created&&f.writes===1);
 f=fixture();f.lost=true;ok("lost create response retains reserved object",fails(f.run)&&f.writes===1);ok("lost response recovered by exact tagged ID",!f.run().created&&f.writes===1);
 f=fixture();f.items.set("other",{id:"other",name:"project"});ok("case-folded collision held",fails(f.run)&&!f.writes);
 f=fixture();f.complete=false;ok("incomplete list cannot prove absence",fails(f.run)&&!f.writes);
 f=fixture();f.afterReserve=()=>f.items.set("other",{id:"other",name:"Project"});ok("race after reserve held",fails(f.run)&&!f.writes);
 f=fixture();f.afterReserve=()=>{f.allowed=false;};ok("revocation before create held",fails(f.run)&&!f.writes);
 f=fixture();f.parent=false;ok("changed ancestry blocked",fails(f.run)&&!f.writes);
 f=fixture();f.io.protectedId=()=>true;ok("protected ID blocked",fails(f.run)&&!f.writes);
 f=fixture();f.run();f.items.get("new").shared=true;ok("shared replacement cannot be adopted",fails(f.run)&&f.writes===1);
 return tests;
}
