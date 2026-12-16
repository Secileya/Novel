/* Isolated folder DAG dispatch. One durable reservation or create per call.
 * No author queue, source bytes, file publication or production permission. */
function v6WorkspaceSyntheticFolderContract(S,io,grant,root,writer,run){
 const C=S.canonical,hash=x=>io.digest(C(x)),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(!id(root)||!id(writer)||grant?.mode!=="ISOLATED_VALIDATION_ONLY"||grant.productionTarget!==false||grant.writerId!==writer||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(grant.ref)||!/^[a-f0-9]{64}$/.test(grant.fixtureSeal||"")||!/^[a-z0-9][a-z0-9-]{5,29}$/.test(run))throw Error("WORKSPACE_FOLDER_DAG_GRANT");
 const rootName="V6_WORKSPACE_DAG_"+run,paths=["小說/Alpha","小說/Alpha/正文","小說/Alpha/正文/卷一","小說/Alpha/設定","小說/Beta","小說/Beta/正文"],files=["小說/Alpha/正文/卷一/chapter.md","小說/Alpha/設定/info.md","小說/Beta/正文/chapter.md"],pin=hash(["WORKSPACE_FOLDER_DAG_V1",grant,root,writer,rootName,paths,files]);
 return {schema:1,mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,root,writerId:writer,rootName,paths,files,pin};
}
function v6WorkspaceSyntheticFolderPlan(S,io,c,workspaceId,writeRootId){
 const C=S.canonical,hash=x=>io.digest(C(x)),parent=p=>p.slice(0,p.lastIndexOf("/")),key=p=>hash(["PATH",p,null,null]),rows=Object.create(null),binding=hash([c.pin,writeRootId]),policyPin=hash([binding,"SYNTHETIC_FOLDER_ONLY"]),cat={binding,policyPin,revision:1,inventoryRevision:1,gitCommit:"a".repeat(40),gitRoot:"b".repeat(40),workspaceRoot:{myDriveId:c.root,workspaceId,writeRootId},rows};
 for(const p of c.paths)rows[key(p)]={kind:"FOLDER_CREATE_CANDIDATE",path:p,parentPath:parent(p),existingParentId:parent(p)==="小說"?writeRootId:null};
 for(const p of c.files)rows[key(p)]={kind:"GIT_NEW_CANDIDATE",path:p,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive:null,git:{blob:"c".repeat(40),mode:"100644",bytes:1},parentPath:parent(p),existingParentId:null,missingFolders:c.paths.filter(x=>p.startsWith(x+"/")).sort((a,b)=>a.length-b.length)};
 const q=v6WorkspaceQueueReconcile(S,io,cat,null,1),plan=v6WorkspaceFolderSchedule(S,io,cat,{binding,policyPin,catalogRevision:cat.revision,catalogCommit:cat.gitCommit,catalogRoot:cat.gitRoot,rows:q.rows},1);
 if(plan.summary.REVIEW||Object.keys(plan.rows).length!==c.paths.length)throw Error("WORKSPACE_FOLDER_DAG_PLAN");
 return plan;
}
function runV6WorkspaceSyntheticFolderDAG(S,io,c){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),F="application/vnd.google-apps.folder",eq=(a,b)=>C(a)===C(b),norm=x=>x.normalize("NFC").toLowerCase(),hash=x=>io.digest(C(x)),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,sourceWrites:0,liveW4Passed:false,...extra});
 if(c?.mode!=="ISOLATED_VALIDATION_ONLY"||c.productionTarget!==false||!id(c.root)||!id(c.writerId)||!H(c.pin)||!/^V6_WORKSPACE_DAG_[a-z0-9-]+$/.test(c.rootName)||!Array.isArray(c.paths)||!c.paths.length||c.paths.length>32||!Array.isArray(c.files))throw Error("WORKSPACE_FOLDER_DAG_CONTRACT");
 const parents=new Map([["",null],["小說",""]]),names=new Map([["",c.rootName],["小說","小說"]]);
 for(const p of c.paths){
  const parts=p.split("/"),parent=parts.slice(0,-1).join("/"),name=parts.at(-1);
  if(!p.startsWith("小說/")||parts.length>8||parts.some(x=>!x||x==="."||x===".."||/[\\/\x00-\x1f\x7f]/.test(x))||names.has(p)||!names.has(parent))throw Error("WORKSPACE_FOLDER_DAG_PATH");
  names.set(p,name);parents.set(p,parent);
 }
 if(new Set([...names.keys()].map(norm)).size!==names.size)throw Error("WORKSPACE_FOLDER_DAG_COLLISION");
 let s=io.readState();
 const owner=m=>m?.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.mime===F;
 function guard(){const m=io.meta("root");if(io.current()!==true||!eq(io.readState(),s)||!owner(m)||m.id!==c.root)throw Error("WORKSPACE_FOLDER_DAG_SCOPE");}
 function save(next){guard();io.writeState(next);if(!eq(io.readState(),next))throw Error("WORKSPACE_FOLDER_DAG_STATE_READBACK");s=next;}
 function list(p){const q=io.children(p);if(q?.complete!==true||!Array.isArray(q.items)||q.items.some(m=>!id(m.id)||typeof m.name!=="string")||new Set(q.items.map(m=>m.id)).size!==q.items.length)throw Error("WORKSPACE_FOLDER_DAG_LIST");return q.items;}
 function parentId(p){return p===""?c.root:s.rows[parents.get(p)]?.objectId;}
 function intent(p,k){return {objectId:k,parentId:parentId(p),name:names.get(p),writerId:c.writerId,tag:"novelV6WorkspaceNewProject",key:hash(["FOLDER_DAG",c.pin,p,k,parentId(p)])};}
 function exact(p,r){
  const i=intent(p,r.objectId),m=io.findId(r.objectId);
  return eq(r.intent,i)&&owner(m)&&m.id===i.objectId&&m.name===i.name&&eq(m.parents,[i.parentId])&&m.appProperties?.novelV6Writer===i.writerId&&m.appProperties?.[i.tag]===i.key&&io.ownerOnly(m.id)===true;
 }
 function layout(){
  guard();
  for(const [p,r] of Object.entries(s.rows))if(r.status==="VERIFIED"){
   if(!exact(p,r)||list(parentId(p)).filter(m=>norm(m.name)===norm(names.get(p))).map(m=>m.id).join(",")!==r.objectId)throw Error("WORKSPACE_FOLDER_DAG_IDENTITY_CHANGED");
   const allowed=Object.entries(s.rows).filter(([q])=>parents.get(q)===p).map(([,z])=>z.objectId);
   if(list(r.objectId).some(m=>!allowed.includes(m.id)))throw Error("WORKSPACE_FOLDER_DAG_FOREIGN_CHILD");
  }
 }
 guard();
 if(!s){if(list(c.root).some(m=>norm(m.name)===norm(c.rootName)))throw Error("WORKSPACE_FOLDER_DAG_PREEXISTING");save({schema:1,pin:c.pin,rows:{}});return out("WORKSPACE_FOLDER_DAG_PINNED");}
 if(s.schema!==1||s.pin!==c.pin||!s.rows||Object.keys(s.rows).some(p=>!names.has(p))||Object.values(s.rows).some(r=>!id(r.objectId)||io.protectedId(r.objectId)||!["RESERVED","VERIFIED"].includes(r.status))||new Set(Object.values(s.rows).map(r=>r.objectId)).size!==Object.keys(s.rows).length||Object.values(s.rows).filter(r=>r.status==="RESERVED").length>1)throw Error("WORKSPACE_FOLDER_DAG_STATE");
 for(const [p,r] of Object.entries(s.rows))if((p!==""&&s.rows[parents.get(p)]?.status!=="VERIFIED")||!eq(r.intent,intent(p,r.objectId)))throw Error("WORKSPACE_FOLDER_DAG_STATE_DEPENDENCY");
 layout();
 const plan=s.rows["小說"]?.status==="VERIFIED"?v6WorkspaceSyntheticFolderPlan(S,io,c,s.rows[""].objectId,s.rows["小說"].objectId):null;
 const ready=p=>p===""||s.rows[parents.get(p)]?.status==="VERIFIED"&&(!p.startsWith("小說/")||!!Object.values(plan?.rows||{}).find(r=>r.path===p&&["READY_PARENT_RECHECK","WAIT_PARENT"].includes(r.status)));
 const pending=Object.keys(s.rows).find(p=>s.rows[p].status==="RESERVED"),next=pending!==undefined?pending:[...names.keys()].find(p=>!s.rows[p]&&ready(p));
 if(next===undefined){if(Object.keys(s.rows).length!==names.size)throw Error("WORKSPACE_FOLDER_DAG_STALLED");return out("WORKSPACE_FOLDER_DAG_VERIFIED",{folders:names.size,projectFolders:c.paths.length,blockedFiles:plan.blockedFiles,syntheticOnly:true});}
 if(!ready(next))throw Error("WORKSPACE_FOLDER_DAG_PARENT");
 if(pending===undefined){
  if(list(parentId(next)).some(m=>norm(m.name)===norm(names.get(next))))throw Error("WORKSPACE_FOLDER_DAG_COLLISION");
  const k=io.allocateId();if(!id(k)||io.protectedId(k)||Object.values(s.rows).some(r=>r.objectId===k)||io.findId(k))throw Error("WORKSPACE_FOLDER_DAG_RESERVE");
  save({...s,rows:{...s.rows,[next]:{status:"RESERVED",objectId:k,intent:intent(next,k)}}});return out("WORKSPACE_FOLDER_DAG_RESERVED",{verified:Object.values(s.rows).filter(r=>r.status==="VERIFIED").length});
 }
 const r=s.rows[next],i=r.intent;
 v6WorkspaceEnsureFolder({...io,current:()=>{guard();return eq(s.rows[next],r);},parentCurrent:p=>p===i.parentId&&(next===""?owner(io.meta("root"))&&io.meta("root").id===p:exact(parents.get(next),s.rows[parents.get(next)])),reserve:()=>{io.reserve();layout();}},i);
 save({...s,rows:{...s.rows,[next]:{...r,status:"VERIFIED"}}});return out("WORKSPACE_FOLDER_DAG_FOLDER_VERIFIED",{verified:Object.values(s.rows).filter(x=>x.status==="VERIFIED").length});
}
function novelV6WorkspaceFolderDAGStep(){return novelV6WorkspaceFolderDAGRun_(false);}
function novelV6WorkspaceFolderDAGRun_(reviewOnly=false){
 const p=PropertiesService.getScriptProperties(),G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",C="NOVEL_V6_RUNTIME_CONFIG",R="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST",K="NOVEL_V6_WORKSPACE_FOLDER_DAG_STATE",raw=p.getProperty(G),cfgRaw=p.getProperty(C),reqRaw=p.getProperty(R),writer=ScriptApp.getScriptId(),S=NovelV5Store,out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,sourceWrites:0,...extra});
 if(!raw||!cfgRaw||!reqRaw||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)return out("WORKSPACE_FOLDER_DAG_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_FOLDER_DAG_BUSY");
 const retry="NOVEL_V6_WORKSPACE_FOLDER_DAG_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>{if(!reviewOnly)p.setProperty(retry,String(v));},{ms:150000,fetch:80,drive:260,blob:0});let held=true;novelV5ActiveBudget_=budget;
 try{
  const cfg=JSON.parse(cfgRaw),g=JSON.parse(raw),req=JSON.parse(reqRaw),f=novelV6WorkspaceFixtureDriveIO_(budget,p,raw,cfgRaw,g.binding),scope=createV6WorkspaceFixtureFence(f,g.binding,g,cfg),t=cfg.bindings.transfer,protectedIds=new Set([t.rootId,...g.layout.map(x=>x.id),...g.fixtureDocumentIds]);
  function collect(o){if(!o||typeof o!=="object")return;for(const [k,v] of Object.entries(o)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")collect(v);}}collect(cfg);
  const current=()=>held&&cfg.writerId===writer&&cfg.enabled===false&&cfg.isolated===true&&cfg.publicWritesEnabled===false&&cfg.scheduleApproved===false&&f.current()&&f.noTriggers()&&p.getProperty(R)===reqRaw;
  if(!current()||!scope.privateFolder(t.journalFolderId))return out("WORKSPACE_FOLDER_DAG_PRIVATE_SETUP_REQUIRED");
  const c=v6WorkspaceSyntheticFolderContract(S,{digest:f.digestText},g.binding,t.rootId,writer,req.runId),readState=()=>JSON.parse(p.getProperty(K)||"null"),guard=()=>{if(!current())throw Error("WORKSPACE_FOLDER_DAG_SCOPE");},call=fn=>{guard();return budget.call("drive",fn);};
  function findId(id){
   guard();if(!/^[A-Za-z0-9_-]{1,180}$/.test(id))throw Error("WORKSPACE_FOLDER_DAG_ID");
   const fields="id,name,mimeType,parents,trashed,ownedByMe,shared,driveId,appProperties",r=budget.call("fetch",()=>UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(id)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),{headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));guard();const status=r.getResponseCode();if(status===404)return null;budget.http(status,r.getAllHeaders());if(status!==200)throw Error("WORKSPACE_FOLDER_DAG_PROVIDER");const m=JSON.parse(r.getContentText());return {...m,mime:m.mimeType};
  }
  const io={current,meta:f.meta,children:f.list,ownerOnly:f.ownerOnly,findId,protectedId:k=>protectedIds.has(k),digest:f.digestText,readState,writeState:s=>{guard();const text=JSON.stringify(s);if(f.encode(text).length>8500)throw Error("WORKSPACE_FOLDER_DAG_STATE_LIMIT");p.setProperty(K,text);},allocateId:()=>call(()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],reserve:()=>budget.reserve({drive:60,fetch:24},9000),create:m=>{
   guard();const st=readState(),r=Object.values(st?.rows||{}).find(x=>x.status==="RESERVED"),i=r?.intent;
   if(st?.pin!==c.pin||!i||m.id!==i.objectId||protectedIds.has(m.id)||m.name!==i.name||m.mimeType!=="application/vnd.google-apps.folder"||S.canonical(m.parents)!==S.canonical([i.parentId])||S.canonical(m.appProperties)!==S.canonical({novelV6Writer:writer,novelV6WorkspaceNewProject:i.key}))throw Error("WORKSPACE_FOLDER_DAG_CREATE_SCOPE");
   return call(()=>Drive.Files.create(m,null,{fields:"id"}));
  }};
  return {...(reviewOnly?v6WorkspaceW4TerminalReview(S,io,"FOLDER_DAG",s=>s?.rows&&Object.keys(s.rows).length===c.paths.length+2&&Object.values(s.rows).every(r=>r.status==="VERIFIED"),x=>runV6WorkspaceSyntheticFolderDAG(S,x,c),"WORKSPACE_FOLDER_DAG_VERIFIED"):runV6WorkspaceSyntheticFolderDAG(S,io,c)),logicalCalls:budget.counts()};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_FOLDER_DAG_DEFERRED":"WORKSPACE_FOLDER_DAG_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts()});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6WorkspaceFolderDAG(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n);},fails=f=>{try{f();return false;}catch(_){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},F="application/vnd.google-apps.folder",owner={ownedByMe:true,shared:false,trashed:false,mime:F};
 function fixture(){
  const c=v6WorkspaceSyntheticFolderContract(S,{digest:hash},{mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"w",ref:"validation/novel-v6-workspace-test01",fixtureSeal:hash("fixture")},"root","w","test01"),f={state:null,current:true,seq:0,writes:0,objects:new Map([["root",{...owner,id:"root"}]]),lost:false,deny:null,incomplete:false},meta=k=>clone(f.objects.get(k)||null);
  const io={digest:hash,current:()=>f.current,meta,findId:meta,children:p=>({complete:!f.incomplete,items:[...f.objects.values()].filter(m=>m.parents?.[0]===p).map(clone)}),ownerOnly:k=>k!==f.deny,protectedId:k=>k==="root"||k==="private",readState:()=>clone(f.state),writeState:s=>{f.state=clone(s);},allocateId:()=>"obj"+(++f.seq),reserve:()=>{},create:m=>{if(f.objects.has(m.id))throw Error("duplicate");f.objects.set(m.id,{...owner,...m});f.writes++;if(f.lost){f.lost=false;throw Error("lost");}return {id:m.id};}};
  f.step=()=>runV6WorkspaceSyntheticFolderDAG(S,io,c);f.finish=()=>{for(let i=0;i<40;i++){const r=f.step();if(r.status==="WORKSPACE_FOLDER_DAG_VERIFIED")return r;}throw Error("incomplete");};f.c=c;f.io=io;return f;
 }
 let f=fixture();ok("DAG pinned before any provider creation",f.step().status==="WORKSPACE_FOLDER_DAG_PINNED"&&!f.writes);
 ok("reserved ID persisted in separate invocation",f.step().status==="WORKSPACE_FOLDER_DAG_RESERVED"&&!f.writes&&f.state.rows[""].status==="RESERVED");
 f.lost=true;ok("lost create response leaves reserved ID",fails(f.step)&&f.writes===1&&f.state.rows[""].status==="RESERVED");
 ok("same ID reconciled without duplicate write",f.step().status==="WORKSPACE_FOLDER_DAG_FOLDER_VERIFIED"&&f.writes===1);
 const r=f.finish();ok("branching three-level DAG completes through real folder helper",r.folders===8&&r.projectFolders===6&&r.blockedFiles===3&&f.writes===8);
 ok("shared parent created only once and correct child ancestry",f.objects.get(f.state.rows["小說/Alpha/正文/卷一"].objectId).parents[0]===f.state.rows["小說/Alpha/正文"].objectId);
 ok("completion replay verifies all folders without writes",f.step().status==="WORKSPACE_FOLDER_DAG_VERIFIED"&&f.writes===8);
 const child=f.state.rows["小說/Alpha/正文"].objectId;f.deny=child;ok("revoked child ACL prevents completed claim",fails(f.step)&&f.writes===8);
 f=fixture();f.step();f.step();f.objects.set("foreign",{...owner,id:"foreign",name:f.c.rootName.toLowerCase(),parents:["root"]});ok("casefolded collision not adopted",fails(f.step)&&!f.writes);
 f=fixture();f.step();f.step();f.current=false;ok("revocation after reserve blocks dispatch",fails(f.step)&&!f.writes);
 f=fixture();f.step();f.step();f.step();f.objects.set("foreign",{...owner,id:"foreign",name:"unknown",parents:[f.state.rows[""].objectId]});ok("unexpected fixture child blocks descendants",fails(f.step)&&f.writes===1);
 f=fixture();f.step();f.step();f.incomplete=true;ok("incomplete listing never used as absence",fails(f.step)&&!f.writes);
 return a;
}
