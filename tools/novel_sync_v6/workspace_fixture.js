/* Owner-sealed isolated workspace fixture fence and bounded evidence plan.
 * No production target, arbitrary file ID, trigger or bootstrap mutation. */
function v6WorkspaceFixtureTexts(){
 const base=["V6 isolated workspace alpha","V6 isolated workspace beta","V6 isolated workspace conflict"].flatMap(x=>[x,x+"\n"]);
 // Keep the six historical indexes; add only exact known provider export
 // envelopes. Actual initial bytes pin one envelope and terminal policy.
 return [...base,...base.map(x=>"\uFEFF"+x.replace(/\n/g,"\r\n"))];
}
function v6WorkspaceFixtureInitialIndex(initialSha,digest){
 const texts=v6WorkspaceFixtureTexts(),hits=[0,1,6,7].filter(i=>digest(texts[i])===initialSha);
 return hits.length===1?hits[0]:-1;
}
function v6WorkspaceFixtureTextAt(initialSha,digest,phase){
 const i=v6WorkspaceFixtureInitialIndex(initialSha,digest);
 return i<0||!Number.isSafeInteger(phase)||phase<0||phase>2?null:v6WorkspaceFixtureTexts()[i+2*phase];
}
function createV6WorkspaceFixtureFence(io,b,g,cfg){
 const C=v6NativeCanonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document";
 const suffix=b?.ref?.match(/^validation\/novel-v6-workspace-([a-z0-9-]{1,60})$/)?.[1];
 if(!suffix||b.repository!=="Secileya/Novel"||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||!id(b.writerId)||!id(b.rootId)||!H(b.fixtureSeal)||g?.schema!==2||g.ownerApproved!==true||g.writerId!==b.writerId||g.mode!==b.mode||g.productionTarget!==false||C(g.binding)!==C(b)||cfg?.writerId!==b.writerId||cfg.isolated!==true||cfg.enabled!==false||cfg.publicWritesEnabled!==false||!id(cfg.bindings?.transfer?.rootId))throw Error("WORKSPACE_FIXTURE_GRANT");
 const root=cfg.bindings.transfer.rootId,layout=g.layout,fixtures=g.fixtures;
 if(!Array.isArray(layout)||layout.length!==3||layout.some((x,i)=>!x||!id(x.id)||x.name!==["V6_WORKSPACE_FIXTURE_"+suffix,"小說","測試"][i])||layout[0].id!==b.rootId||!Array.isArray(fixtures)||fixtures.length<1||fixtures.length>8||fixtures.some(x=>!x||!id(x.documentId)||!/^小說\/測試\/V6-fixture-[a-z0-9-]{1,40}\.(txt|md)$/.test(x.path)||!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(x.profile)||x.mime!==(x.profile==="DOC_TEXT_V1"?"text/plain":"text/markdown")||!x.path.endsWith(x.profile==="DOC_TEXT_V1"?".txt":".md")||x.name!==x.path.split("/").pop().replace(/\.(txt|md)$/,"")||x.origin!=="SYNTHETIC_BOOTSTRAP_ONLY"))throw Error("WORKSPACE_FIXTURE_LAYOUT");
 const ids=[...layout.map(x=>x.id),...fixtures.map(x=>x.documentId)],protectedIds=new Set([root,...(io.protectedIds||[])]);
 function protect(x){if(!x||typeof x!=="object")return;for(const [k,v] of Object.entries(x)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")protect(v);}}
 protect(cfg);
 if(new Set(ids).size!==ids.length||ids.some(x=>protectedIds.has(x))||new Set(fixtures.map(x=>x.path)).size!==fixtures.length||new Set(fixtures.map(x=>x.name)).size!==fixtures.length||C(g.fixtureDocumentIds)!==C(fixtures.map(x=>x.documentId))||io.digestText(C({layout,fixtures}))!==b.fixtureSeal)throw Error("WORKSPACE_FIXTURE_COLLISION_OR_SEAL");
 const texts=v6WorkspaceFixtureTexts(),hashes=new Set(texts.map(io.digestText));
 if(hashes.size!==texts.length||[...hashes].some(x=>!H(x)))throw Error("WORKSPACE_FIXTURE_HASH");
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId,same=(x,y)=>C(x)===C(y);
 function live(){if(io.current()!==true||io.noTriggers()!==true)throw Error("WORKSPACE_FIXTURE_GRANT_CHANGED");}
 function exactFolder(m,x,parent){return owner(m)&&m.id===x.id&&m.name===x.name&&m.mime===F&&same(m.parents,[parent])&&io.ownerOnly(x.id)===true;}
 function list(parent,expected){
  const r=io.list(parent);if(!r||r.complete!==true||!Array.isArray(r.items)||r.items.length!==expected.length||new Set(r.items.map(x=>x.id)).size!==r.items.length||expected.some(x=>!r.items.some(m=>m.id===x.id&&m.name===x.name&&same(m.parents,[parent])&&owner(m))))throw Error("WORKSPACE_FIXTURE_UNEXPECTED_CHILD");return r.items;
 }
 function layoutNow(){
  live();const m=io.meta("root");if(!owner(m)||m.id!==root||m.mime!==F)throw Error("WORKSPACE_FIXTURE_MYDRIVE_ROOT");
  let parent=root;
  for(let i=0;i<layout.length;i++){const x=layout[i],m=i===0?io.meta(x.id):list(parent,[x])[0];if(!exactFolder(m,x,parent))throw Error("WORKSPACE_FIXTURE_ANCESTRY");parent=x.id;}
  list(parent,fixtures.map(x=>({id:x.documentId,name:x.name})));return parent;
 }
 function spec(path){const x=fixtures.find(y=>y.path===path);if(!x)throw Error("WORKSPACE_FIXTURE_PATH");return {path:x.path,profile:x.profile,mime:x.mime};}
 function entry(sp){const x=fixtures.find(y=>y.path===sp?.path);if(!x||!same(spec(x.path),sp))throw Error("WORKSPACE_FIXTURE_SPEC");return x;}
 function verifySource(sp){
  live();const x=entry(sp),parent=layout[2].id,m=io.meta(x.documentId);
  if(!owner(m)||m.id!==x.documentId||m.name!==x.name||m.mime!==DOC||m.canDownload!==true||!/^[0-9]{1,40}$/.test(m.version||"")||!same(m.parents,[parent])||io.ownerOnly(m.id)!==true||m.appProperties?.novelV6WorkspaceFixture!==b.fixtureSeal||m.appProperties?.novelV6Writer!==b.writerId||io.bootstrapProof(x,m,b)!==true)throw Error("WORKSPACE_FIXTURE_SOURCE");
  live();return {parentId:parent,documentId:m.id,version:m.version};
 }
 function verify(sp){layoutNow();return verifySource(sp);}
 function observation(sp,o,side){
  const x=entry(sp);if(!o||o.verified!==true||o.path!==sp.path||o.profile!==sp.profile||!["PRESENT","ABSENT"].includes(o.state))throw Error("WORKSPACE_FIXTURE_OBSERVATION");
  if(side==="DRIVE"&&(o.state!=="PRESENT"||o.id!==x.documentId||o.parentId!==layout[2].id)||o.state==="PRESENT"&&(!o.bytes||!hashes.has(o.contentSha256)||io.digestBytes(o.bytes)!==o.contentSha256))throw Error("WORKSPACE_FIXTURE_NON_SYNTHETIC");
  return o;
 }
 function privateFolder(x){live();const m=io.meta(x);return !ids.includes(x)&&owner(m)&&m.id===x&&m.mime===F&&same(m.parents,[root])&&io.ownerOnly(x)===true;}
 function copy(k,p){
  live();const n=cfg.bindings.native,x=fixtures.find(y=>y.documentId===p?.sourceId);
  if(!x||!n||!id(k)||ids.includes(k)||p.folderId!==n.folderId||p.writerId!==b.writerId||!privateFolder(n.folderId)||!/^[0-9]{1,40}$/.test(p.sourceVersion||"")||!/^[0-9]{1,40}$/.test(p.copyVersion||"")||p.key!==io.digestText(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,p.sourceId,p.sourceVersion])))throw Error("WORKSPACE_FIXTURE_COPY_SCOPE");
  const m=io.meta(k);if(!owner(m)||m.id!==k||m.mime!==DOC||m.name!=="V6_NATIVE_"+p.key||m.version!==p.copyVersion||!same(m.parents,[n.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Native!==p.key||io.ownerOnly(k)!==true)throw Error("WORKSPACE_FIXTURE_COPY_IDENTITY");
  return m;
 }
 return {spec,entry,verify,verifySource,layoutNow,observation,privateFolder,copy,byId:k=>{const x=fixtures.find(y=>y.documentId===k);if(!x)throw Error("WORKSPACE_FIXTURE_DOC_SCOPE");return spec(x.path);},allowedDigest:h=>hashes.has(h),texts};
}
// Bounded preparation from durable receipts. Unexpected image/large revision
// manifests are held for this deliberately literal synthetic fixture.
function v6WorkspaceFixtureNativeTask(copy,tasks,records,docx,captureImages=false){
 if(!Array.isArray(tasks)||!Array.isArray(records)||tasks.length!==records.length+1||tasks.length<3||tasks[0]?.kind!=="COPY"||tasks[1]?.kind!=="STRUCTURE"||tasks[2]?.kind!=="REVISION_INDEX"||tasks.length>43||tasks.filter(x=>x.kind==="IMAGE").length>8||tasks.filter(x=>x.kind==="REVISION_DOCX").length>32||tasks.some(x=>!["COPY","STRUCTURE","REVISION_INDEX","REVISION_DOCX","IMAGE"].includes(x.kind)||x.kind==="IMAGE"&&(captureImages!==true||typeof x.locator!=="string"||!x.locator||x.locator.length>4096)))return {kind:"HOLD",reason:"FIXTURE_NATIVE_MANIFEST"};
 if(copy?.phase!=="COPY_OBSERVED")return tasks[0];
 for(let i=1;i<tasks.length;i++)if(records[i-1]?.phase!=="VERIFIED")return tasks[i];
 if(docx?.status!=="PRIVATE_VERIFIED")return {kind:"DOCX"};
 return {kind:"EXCHANGE"};
}
function testV6WorkspaceFixtureFence(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",layout=[{id:"fixture",name:"V6_WORKSPACE_FIXTURE_run"},{id:"novels",name:"小說"},{id:"tests",name:"測試"}],fixtures=[{documentId:"doc",name:"V6-fixture-a",path:"小說/測試/V6-fixture-a.txt",profile:"DOC_TEXT_V1",mime:"text/plain",origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"writer",rootId:"fixture",ref:"validation/novel-v6-workspace-run",fixtureSeal:hash(v6NativeCanonical({layout,fixtures}))},g={schema:2,ownerApproved:true,writerId:"writer",mode:b.mode,productionTarget:false,binding:b,layout,fixtures,fixtureDocumentIds:["doc"]},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:{rootId:"root",folderId:"transfer",journalFolderId:"journal"},native:{writerId:"writer",rootId:"root",folderId:"native",journalFolderId:"nativejournal"}}};
  const base={ownedByMe:true,shared:false,trashed:false},m={root:{...base,id:"root",name:"My Drive",mime:F},fixture:{...base,...layout[0],mime:F,parents:["root"]},novels:{...base,...layout[1],mime:F,parents:["fixture"]},tests:{...base,...layout[2],mime:F,parents:["novels"]},doc:{...base,id:"doc",name:fixtures[0].name,mime:DOC,parents:["tests"],version:"1",canDownload:true,appProperties:{novelV6WorkspaceFixture:b.fixtureSeal,novelV6Writer:"writer"}},native:{...base,id:"native",name:"native",mime:F,parents:["root"]}};
  const f={m,current:true,triggers:false,proof:true,denied:"",incomplete:false},io={current:()=>f.current,noTriggers:()=>!f.triggers,meta:k=>m[k],ownerOnly:k=>k!==f.denied,list:p=>({complete:!f.incomplete,items:Object.values(m).filter(x=>x.parents?.[0]===p)}),digestText:hash,digestBytes:bs=>hash(bs.map(x=>String.fromCharCode(x)).join("")),bootstrapProof:()=>f.proof};
  f.make=()=>createV6WorkspaceFixtureFence(io,b,g,cfg);return {...f,b,g,cfg,io,state:f,sp:{path:fixtures[0].path,profile:fixtures[0].profile,mime:fixtures[0].mime}};
 }
 const f=fixture(),s=f.make(),obs=t=>({state:"PRESENT",verified:true,...f.sp,id:"doc",parentId:"tests",bytes:Array.from(t).map(c=>c.charCodeAt(0)),contentSha256:hash(t)});
 ok("exact synthetic fixture ancestry",s.verify(f.sp).documentId==="doc");ok("light source guard still checks live document identity",s.verifySource(f.sp).version==="1");const light=fixture();light.m.doc.parents=["else"];ok("light source guard rejects moved source",fails(()=>light.make().verifySource(light.sp)));ok("known synthetic bytes",s.observation(f.sp,obs(v6WorkspaceFixtureTexts()[0]),"DRIVE").id==="doc");
 ok("arbitrary content rejected",fails(()=>s.observation(f.sp,obs("private"),"DRIVE")));ok("path injection rejected",fails(()=>s.spec("小說/測試/other.txt")));
 for(const [n,change] of [["grant revoked",x=>x.state.current=false],["trigger present",x=>x.state.triggers=true],["owner-only changed",x=>x.state.denied="doc"],["source moved",x=>x.m.doc.parents=["else"]],["bootstrap proof missing",x=>x.state.proof=false],["folder renamed",x=>x.m.tests.name="other"],["incomplete listing",x=>x.state.incomplete=true],["unexpected sibling",x=>x.m.other={...x.m.doc,id:"other",name:"other"}],["tag mismatch",x=>x.m.doc.appProperties.novelV6WorkspaceFixture="other"]]){const x=fixture(),v=x.make();change(x);ok(n,fails(()=>v.verify(x.sp)));}
 const a=fixture();a.cfg.bindings.transfer.folderId="fixture";ok("runtime private scope collision",fails(()=>a.make()));
 const z=fixture();z.g.fixtures[0].name="V6-fixture-b";ok("owner seal mismatch",fails(()=>z.make()));
 const p={sourceId:"doc",sourceVersion:"1",copyVersion:"2",folderId:"native",writerId:"writer"};p.key=hash(JSON.stringify(["V6_NATIVE_COPY","writer","root","native","doc","1"]));f.m.copy={...f.m.doc,id:"copy",name:"V6_NATIVE_"+p.key,version:"2",parents:["native"],appProperties:{novelV6Writer:"writer",novelV6Native:p.key}};ok("private copy read identity",s.copy("copy",p).id==="copy");ok("private copy wrong revision rejected",fails(()=>s.copy("copy",{...p,copyVersion:"3"})));ok("fixture cannot be private copy",fails(()=>s.copy("doc",p)));
 const t=[{kind:"COPY"},{kind:"STRUCTURE"},{kind:"REVISION_INDEX"},{kind:"REVISION_DOCX",revisionId:"r"}],verified={phase:"VERIFIED"},copied={phase:"COPY_OBSERVED"};
 ok("copy first",v6WorkspaceFixtureNativeTask(null,t,[null,null,null],null).kind==="COPY");
 ok("structure next",v6WorkspaceFixtureNativeTask(copied,t,[null,null,null],null).kind==="STRUCTURE");
 ok("revision export next",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,null],null).kind==="REVISION_DOCX");
 ok("current DOCX next",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,verified],null).kind==="DOCX");
 ok("only after durable records exchange",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,verified],{status:"PRIVATE_VERIFIED"}).kind==="EXCHANGE");
 ok("image/unexpected manifest held",v6WorkspaceFixtureNativeTask(copied,[...t,{kind:"IMAGE"}],[verified,verified,verified,null],null).kind==="HOLD");
 const image={kind:"IMAGE",locator:"synthetic-image-locator"},imageTasks=[...t,image],imageRecords=[verified,verified,verified,null];
 ok("image task requires explicit capture permission",v6WorkspaceFixtureNativeTask(copied,imageTasks,imageRecords,null).kind==="HOLD");
 ok("approved image task before DOCX",v6WorkspaceFixtureNativeTask(copied,imageTasks,imageRecords,null,true).locator===image.locator);
 ok("approved image receipt completes before DOCX",v6WorkspaceFixtureNativeTask(copied,imageTasks,[verified,verified,verified,verified],null,true).kind==="DOCX");
 return tests;
}

// Live provider observations for the sealed fixture only. The future bootstrap
// must produce its own durable creation receipts; a caller cannot pass a file
// ID to the runner and adopt an existing user's document by its text alone.
function novelV6WorkspaceFixtureDriveIO_(budget,props,grantRaw,cfgRaw,binding,recovery=false){
 const C=v6NativeCanonical;
 const digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),digestText=s=>digestBytes(encode(s));
 const ctx=v6WorkspaceFixtureContext(k=>props.getProperty(k),digestText,ScriptApp.getScriptId(),recovery),{evidence:evidenceKey,state:stateKey,grant:grantKey}=ctx.keys,evidenceRaw=props.getProperty(evidenceKey),evidence=JSON.parse(evidenceRaw||"null"),stateRaw=props.getProperty(stateKey);
 const fields="id,name,mimeType,version,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)",norm=m=>({...m,mime:m.mimeType,version:typeof m.version==="string"?m.version:Number.isSafeInteger(m.version)?String(m.version):null,canDownload:m.capabilities?.canDownload===true});
 const call=fn=>budget.call("drive",fn),validId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 function meta(k){if(!validId(k))throw Error("WORKSPACE_FIXTURE_DRIVE_ID");return norm(call(()=>Drive.Files.get(k,{fields,supportsAllDrives:true})));}
 function ownerOnly(k){if(!validId(k))return false;const p=call(()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
 function list(parent){
  if(!validId(parent))throw Error("WORKSPACE_FIXTURE_LIST_ID");
  let token=null,seen=new Set(),items=[];
  for(let i=0;i<4;i++){const r=call(()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false",corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:100,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));if(r.incompleteSearch||!Array.isArray(r.files))return {complete:false,items};items.push(...r.files.map(norm));if(!r.nextPageToken)return {complete:true,items};if(seen.has(r.nextPageToken))return {complete:false,items};token=r.nextPageToken;seen.add(token);}
  return {complete:false,items};
 }
 const checkpointValid=v6WorkspaceBootstrapGrantValid(digestText,ctx.request,JSON.parse(cfgRaw||"null"),JSON.parse(stateRaw||"null"),JSON.parse(grantRaw||"null"),evidence,ctx.parentPin);
 function current(){return checkpointValid&&ctx.current()&&props.getProperty(grantKey)===grantRaw&&props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&props.getProperty(evidenceKey)===evidenceRaw&&props.getProperty(stateKey)===stateRaw&&(!recovery||!props.getProperty("NOVEL_V6_RUNTIME_HEALTH"));}
 function bootstrapProof(x,m,b){
  if(!evidence||evidence.schema!==1||evidence.writerId!==b.writerId||evidence.fixtureSeal!==b.fixtureSeal||evidence.status!=="CREATED_AND_READ_BACK"||!Array.isArray(evidence.created)||!current())return false;
  const rows=evidence.created.filter(r=>r.documentId===x.documentId),r=rows[0];
  return rows.length===1&&r.name===x.name&&r.parentId===m.parents[0]&&r.origin==="SYNTHETIC_BOOTSTRAP_ONLY"&&/^[0-9]{1,40}$/.test(r.initialVersion||"")&&typeof r.initialRevisionId==="string"&&r.initialRevisionId.length>0&&/^[a-f0-9]{64}$/.test(r.operationKey||"")&&v6WorkspaceFixtureInitialIndex(r.initialSha256,digestText)>=0&&evidence.seal===digestText(C({writerId:evidence.writerId,fixtureSeal:evidence.fixtureSeal,created:evidence.created}));
 }
 return {current,noTriggers:()=>ScriptApp.getProjectTriggers().length===0,protectedIds:ctx.protectedIds,meta,ownerOnly,list,bootstrapProof,digestBytes,digestText,encode};
}
// Select preparation by current version and verified receipts. No nested
// ScriptLocks: all journals run under the one actual outer lock. No scheduling.
function novelV6WorkspaceFixtureStep(path){return novelV6WorkspaceFixtureRun_(path,false);}
function novelV6WorkspaceFixtureRun_(path,acceptance,recovery=false,historyStateSha256=null){
 const reviewLane=typeof acceptance==="string"?(/^W4_REVIEW_(METADATA|DISCOVERY|READING|EXCEPTION|FOLDER)$/.exec(acceptance)||[])[1]:null,historyMode=typeof acceptance==="string"?(/^W4_HISTORY_(CREATE|D2G|G2D|ADMISSION|INPUT)$/.exec(acceptance)||[])[1]:null,reviewOnly=!!reviewLane||!!historyMode||["W4_LITERAL_TERMINAL","W4_QUEUE_TERMINAL","W4_PREVIEW_TERMINAL","W4_PAIR_TERMINAL","W4_QUEUE_HISTORY_INPUT"].includes(acceptance);
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),S=NovelV5Store,C=S.canonical,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),ctx=v6WorkspaceFixtureContext(k=>props.getProperty(k),digest,writer,recovery),raw=props.getProperty(ctx.keys.grant),g=JSON.parse(raw||"null"),cfg=ctx.cfg;
 const out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,activated:false,...extra});
 if(!g||g.schema!==2||g.ownerApproved!==true||!g.binding||!props.getProperty(ctx.keys.evidence)||!cfg||cfg.writerId!==writer||cfg.enabled!==false||cfg.isolated!==true||cfg.publicWritesEnabled!==false||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)return out("WORKSPACE_FIXTURE_OWNER_SETUP_REQUIRED");
 const b=g.binding,lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_FIXTURE_BUSY");
 let held=true;
 const retry=ctx.keys.retry,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>{if(!reviewOnly)props.setProperty(retry,String(t));},{ms:110000,fetch:260,drive:260,blob:120});
 const started=Date.now();
 novelV5ActiveBudget_=budget;
 try{
  let finalReview=null,reviewRecheck=null,historyReview=null;
  function executeFixture(wheelLane,leaseCurrent,wheelMeter){
  const acceptanceKey=ctx.keys.acceptance;
  if(!reviewOnly&&acceptance!==true&&acceptance!=="UNIFIED_W4_REVIEW"&&acceptance!=="UNIFIED_W4_PAIR"&&props.getProperty(acceptanceKey))return out("WORKSPACE_ACCEPTANCE_OWNS_FIXTURE");
  const transport=novelV6WorkspaceProviderTransport_(b,budget,recovery),scope=transport.fixtureScope,live=transport.fixtureDrive;
  const sp=scope.spec(path===undefined?g.fixtures.length===1?g.fixtures[0].path:g.activePath:path);
  if(!transport.valid())return out("WORKSPACE_FIXTURE_BOOTSTRAP_SEAL_REQUIRED");
  const pinned=scope.verify(sp),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),setup=read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),bind=validateV6NativeBindings(cfg,inv,[],writer),n=bind.native,e=bind.evidence,t=cfg.bindings.transfer;
  if(setup?.schema!==1||setup.next!==4||C(setup.bindings)!==C(bind)||[n,e,t].some(x=>x.allowInitialize!==false||!scope.privateFolder(x.folderId)||!scope.privateFolder(x.journalFolderId)))return out("WORKSPACE_FIXTURE_PRIVATE_SETUP_REQUIRED");
  if(finalReview){
   const d=finalReview.progress.expected.d,git=finalReview.progress.expected.g;
   const exact=m=>m.documentId===d.id&&m.parentId===d.parentId&&m.version===d.version;
   reviewRecheck=()=>finalReview.current()&&held&&transport.valid()&&leaseCurrent()&&exact(scope.verifySource(sp))&&transport.git.head()===git.commit;
   if(!exact(pinned)||!reviewRecheck())return out("W4_LITERAL_WHEEL_FINAL_SOURCE_REVIEW");
  }
  if(reviewLane||historyMode){
   // Derive the same sealed final review identity without taking a wheel
   // lease or changing its turn/cursor. Use only already settled artifacts.
   if(recovery!=="AUTHOR"||cfg.scheduleApproved!==false)return out("W4_LITERAL_READ_LANE_SCOPE_REQUIRED");
   const boot=read(ctx.keys.state),initial=read(ctx.keys.evidence)?.created?.[0],pk=ctx.keys.state+"_AUTHOR_UPDATES",rk=ctx.keys.state+"_WHEEL_REVIEW",wk=ctx.keys.state+"_UNIFIED_WHEEL",pr=props.getProperty(pk),rr=props.getProperty(rk),wr=props.getProperty(wk),progress=JSON.parse(pr||"null"),review=JSON.parse(rr||"null"),wheel=JSON.parse(wr||"null");
   if(boot?.ready!==true||!initial||!wheel||wheel.lease)return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
   const wp=digest(C(["W4A_PRIVATE_WHEEL_V1",ctx.parentPin,b,sp,initial,boot.base])),pin=v6WorkspaceW4FinalReviewPin(S,digest,progress,b,sp,initial,boot.base,wp),body=review&&{schema:1,pin,completed:review.completed};
   if(!pin||wheel.pin!==wp||review?.schema!==1||review.pin!==pin||!Array.isArray(review.completed)||review.completed.length!==7||new Set(review.completed).size!==7||["AUTHOR","ADMISSION","METADATA","DISCOVERY","READING","FOLDER","EXCEPTION"].some(k=>!review.completed.includes(k))||review.seal!==digest(C(body)))return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
   const d=progress.expected.d,git=progress.expected.g;
   const current=()=>held&&ctx.current()&&transport.valid()&&props.getProperty(pk)===pr&&props.getProperty(rk)===rr&&props.getProperty(wk)===wr&&ScriptApp.getProjectTriggers().length===0;
   const exact=()=>{if(!current())return false;const m=scope.verifySource(sp);return m.documentId===d.id&&m.parentId===d.parentId&&m.version===d.version&&transport.git.head()===git.commit&&current();};
   if(!exact())return out("W4_LITERAL_WHEEL_FINAL_SOURCE_REVIEW");
   if(historyMode){const setupRaw=props.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),controls=()=>current()&&props.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")===setupRaw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw;historyReview={initial,baseCommit:boot.base,wheelPin:wp,progress,current:controls,exact:()=>controls()&&exact()&&controls(),readState:()=>({progress:read(pk),review:read(rk),wheel:read(wk),setupSha256:digest(setupRaw),inventorySha256:digest(invRaw)})};}
   else{
   if(reviewLane==="FOLDER"){
    const r=novelV6WorkspaceGeneralFolderUnderLock_(S,{p:props,cfg,g,req:ctx.request,f:live,scope,writer,budget,current,K:"NOVEL_V6_WORKSPACE_GENERAL_FOLDER_STATE_W4A",A:"NOVEL_V6_WORKSPACE_GENERAL_FOLDER_GRANT_W4A",namespace:ctx.request.runId,extraProtected:ctx.protectedIds,reviewOnly:true});
    return exact()?r:out("W4_LITERAL_WHEEL_FINAL_SOURCE_REVIEW");
   }
   const store=v6WorkspaceW4ReadOnlyIO(novelV5PrivateIO_(t.journalFolderId,writer)),rio={reviewOnly:true,current,root:t.rootId,verify:scope.verify,meta:live.meta,list:live.list,ownerOnly:live.ownerOnly,head:transport.git.head,get:transport.gitWriter.get,digest:transport.digestText,storage:{...store,lock:fn=>{if(!current()||!scope.privateFolder(t.journalFolderId))throw Error("WORKSPACE_W4_REVIEW_SCOPE");return fn();}},git:transport.git,encode:live.encode,digestBytes:transport.digestBytes,texts:scope.texts,allowedDigest:scope.allowedDigest};
   const want="W4_LITERAL_"+reviewLane+"_WITNESS_VERIFIED";
   return v6WorkspaceW4TerminalReview(S,{...rio,readState:()=>({progress:read(pk),review:read(rk),wheel:read(wk)})},"WHEEL_"+reviewLane,x=>!!x.review&&!!x.progress,()=>{const r=v6WorkspaceLiteralPairEvidence(S,rio,b,g,sp,reviewLane);return exact()&&r.artifactSha256?r:out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");},want);
   }
  }
  const storage=id=>({...(reviewOnly?v6WorkspaceW4ReadOnlyIO(novelV5PrivateIO_(id,writer)):novelV5PrivateIO_(id,writer)),lock:fn=>{if(!held||!transport.valid()||!scope.privateFolder(id))throw Error("WORKSPACE_FIXTURE_STORAGE_LOCK");return fn();}});
  if(["METADATA","DISCOVERY","READING","EXCEPTION","FOLDER"].includes(wheelLane)){
   if(recovery!=="AUTHOR"||!["UNIFIED_W4_AUTHOR","UNIFIED_W4_AUTHOR_UPDATES","UNIFIED_W4_WHEEL_REVIEW"].includes(acceptance)||cfg.scheduleApproved!==false||typeof leaseCurrent!=="function"||!leaseCurrent())return out("W4_LITERAL_READ_LANE_SCOPE_REQUIRED");
   const current=()=>held&&leaseCurrent()&&transport.valid();
   if(wheelLane==="FOLDER")return novelV6WorkspaceGeneralFolderUnderLock_(S,{p:props,cfg,g,req:ctx.request,f:live,scope,writer,budget,current,K:"NOVEL_V6_WORKSPACE_GENERAL_FOLDER_STATE_W4A",A:"NOVEL_V6_WORKSPACE_GENERAL_FOLDER_GRANT_W4A",namespace:ctx.request.runId,extraProtected:ctx.protectedIds});
   return v6WorkspaceLiteralPairEvidence(S,{current,root:t.rootId,verify:scope.verify,meta:live.meta,list:live.list,ownerOnly:live.ownerOnly,head:transport.git.head,get:transport.gitWriter.get,digest:transport.digestText,storage:storage(t.journalFolderId),git:transport.git,encode:live.encode,digestBytes:transport.digestBytes,texts:scope.texts,allowedDigest:scope.allowedDigest},b,g,sp,wheelLane);
  }
  if(acceptance==="UNIFIED_W4_PAIR"||acceptance==="W4_PAIR_TERMINAL"){
   const prior=read(acceptanceKey);if(prior?.stage!==12||prior.pending!==null||!transport.valid()||cfg.scheduleApproved!==false)return out("W4_LITERAL_PAIR_LEGACY_NOT_FINISHED");
   const meter=createV6UnifiedTelemetry(()=>Date.now(),()=>budget.counts()),rio={reviewOnly,current:()=>held&&transport.valid(),root:t.rootId,verify:scope.verify,meta:live.meta,list:live.list,ownerOnly:live.ownerOnly,head:transport.git.head,get:transport.gitWriter.get,digest:transport.digestText,storage:storage(t.journalFolderId)},result=meter.measure("PAIR",()=>reviewOnly?v6WorkspaceW4TerminalReview(S,{...rio,readState:()=>read(acceptanceKey)},"UNIFIED_LITERAL_PAIR",x=>x?.stage===12&&x.pending===null,()=>{const r=v6WorkspaceLiteralPairEvidence(S,rio,b,g,sp);return r.artifactSha256?r:out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");},"W4_LITERAL_PAIR_WITNESS_VERIFIED"):v6WorkspaceLiteralPairEvidence(S,rio,b,g,sp));
   return {...result,isolatedPhaseTelemetry:meter.snapshot(),logicalCalls:budget.counts(),elapsedMs:Date.now()-started};
  }
  const ns=storage(n.journalFolderId),es=storage(e.journalFolderId),ts=storage(t.journalFolderId),j=buildV6WorkspaceExchangeJournal(S,ts,b,recovery==="AUTHOR"?"v6_workspace_exchange_w4_author":recovery?"v6_workspace_exchange_w4_recovery":"v6_workspace_exchange_test"),nj=buildV6NativeJournal(S,ns,n),ej=buildV6NativeEvidenceJournal(S,es,e),tj=buildV6TransferJournal(S,ts,t);
  const control={read:(id,target)=>{
   if(!held||![n,e,t].some(x=>C(x)===C(target))||id!==pinned.documentId||!transport.valid())return null;
   const now=scope.verify(sp);return now.version===pinned.version?{privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:now.parentId}:null;
  }};
  const plainPrivateIO=novelV6GasPrivateIO_(control,j,budget),privateIO=historyReview?v6WorkspaceW4ReadOnlyIO(plainPrivateIO):plainPrivateIO,transferIO=novelV6GasPrivateIO_(control,tj,budget);
  const bridge=createV6WorkspaceReadBridge({git:transport.git,placement:{verifyReadParent:p=>scope.verify(scope.spec(p)).parentId,childrenByNames:(parent,names)=>{const r=live.list(parent);return {complete:r.complete,items:r.items.filter(x=>names.includes(x.name))};}},privateIO,isDerived:id=>id!==pinned.documentId,digestBytes:transport.digestBytes,maxBytes:1024*1024});
  const readDrive=spec=>scope.observation(spec,bridge.drive(spec),"DRIVE"),readGit=spec=>scope.observation(spec,bridge.git(spec),"GIT");
  const isolation=(binding,spec)=>held&&transport.valid()&&C(binding)===C(b)&&scope.verifySource(spec).documentId===pinned.documentId;
  const currentDrive=(o,spec)=>{const x=scope.verifySource(spec);return held&&transport.valid()&&x.documentId===o.id&&x.version===o.version&&x.parentId===o.parentId;};
  const witness=createV6WorkspaceNativeWitness(S,{...privateIO,held:()=>held,ownerOnly:privateIO.privateOwnerOnly,document:transport.document,privateDocument:transport.privateDocument,current:currentDrive,archiveCurrent:(source,spec)=>held&&transport.valid()&&(!historyReview||historyReview.current())&&source.id===pinned.documentId&&source.parentId===pinned.parentId&&scope.allowedDigest(source.contentSha256)&&scope.verifySource(spec).documentId===source.id,readDrive,nativeStorage:ns,evidenceStorage:es,transferStorage:ts}, {native:n,evidence:e,transfer:t});
  if(historyReview){
   const h=historyReview,root={myDriveId:t.rootId,workspaceId:g.layout[0].id,writeRootId:g.layout[1].id},hash=x=>digest(C(x)),ns="v6_w4a_"+hash(["W4A_LITERAL_V1",b,sp,root,h.initial,h.baseCommit])+"_author",qn=ns.slice(0,-6)+"queue",A="v6_workspace_author_writer",Q="v6_workspace_decision_queue",denied=()=>{throw Error("WORKSPACE_W4_HISTORY_WRITE_DENIED");};
   const publicBinding=x=>({writerId:x.writerId,rootId:x.rootId,folderId:x.folderId,journalFolderId:x.journalFolderId,scope:x.scope,approved:x.approved,maxBytes:x.maxBytes}),context={binding:b,spec:sp,root,initial:h.initial,baseCommit:h.baseCommit,wheelPin:h.wheelPin,journalFolderId:t.journalFolderId,transfer:publicBinding(t)},archiveHead=(x,kind,st)=>({binding:publicBinding(x),head:st.head(kind),bindingHead:st.head(kind==="v6_transfer_journal"?"v6_transfer_binding":kind+"_binding")}),readState=()=>({...h.readState(),context,author:ts.head(ns),queue:ts.head(qn),nativeArchive:{native:archiveHead(n,"v6_native_copy",storage(n.journalFolderId)),evidence:archiveHead(e,"v6_native_evidence",es),transfer:archiveHead(t,"v6_transfer_journal",ts)}}),readOnlyStore=(name,scopeName)=>({digest,lock:fn=>{if(!h.current())throw Error("WORKSPACE_W4_HISTORY_SCOPE");return fn();},head:k=>{if(k!==scopeName||!h.current())throw Error("WORKSPACE_W4_HISTORY_SCOPE");return ts.head(name);},get:k=>{if(!h.current())throw Error("WORKSPACE_W4_HISTORY_SCOPE");return ts.get(k);},put:denied,setHead:denied});
   if(historyMode==="INPUT"){
    const state=readState(),stateSha256=digest(C(state));
    if(!state.author||!state.queue||stateSha256!==historyStateSha256||!h.exact()||C(readState())!==C(state))return out("WORKSPACE_W4_HISTORY_INPUT_NOT_MATCHED");
    return out("WORKSPACE_W4_HISTORY_INPUT_OBSERVED",{state,stateSha256,journalFolderId:t.journalFolderId,myDriveId:t.rootId,sourceWrites:0,gatePassed:false,releaseAuthorized:false});
   }
   const kind=historyMode==="ADMISSION"?"WHEEL_ADMISSION":"AUTHOR_HISTORY_"+historyMode,want=historyMode==="ADMISSION"?"W4A_HISTORY_ADMISSION_COMPONENT_RECHECKED":"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED";
   return v6WorkspaceW4TerminalReview(S,{current:h.current,digest,readState},kind,x=>!!x.author&&!!x.queue,()=>{
    const io={...h,binding:b,spec:sp,root,storage:ts,digest,allowedDigest:scope.allowedDigest},chain=v6WorkspaceW4AuthorHistory(S,io);
    if(chain.status!=="W4A_HISTORY_CHAIN_RECHECKED"||!h.exact())return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
    const rowKey=hash(["PATH",sp.path,null,null]),q=S.build(readOnlyStore(qn,Q),Q).loadKeys([rowKey]);
    if(!v6WorkspaceW4AuthorQueueMatches(S,chain,q,rowKey))return out("WORKSPACE_W4_ARTIFACT_REVIEW_REQUIRED");
    if(historyMode==="ADMISSION")return v6WorkspaceW4AuthorAdmissionObservation(S,chain,q,rowKey)||out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
    const index=["CREATE","D2G","G2D"].indexOf(historyMode),as=S.build(readOnlyStore(ns,A),A);
    // Future complete history needs both original actor witnesses. Older
    // already-promoted fixtures may not be repaired by inventing receipts.
    if(index===0&&!chain.rows[1].actor||index>0&&!chain.rows[index].actor)return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
    const verifyPreservation=(i,expected)=>{
     if(!chain.stable()||!h.exact())return null;
     const source=scope.texts.find(x=>digest(x)===i.drive.contentSha256),targetDigest=index===0?chain.rows[1].row.intent.drive.contentSha256:index===2?chain.rows[2].after.d.contentSha256:null,target=scope.texts.find(x=>targetDigest?digest(x)===targetDigest:x!==source&&x.endsWith("\n")===source?.endsWith("\n"));
     if(typeof source!=="string"||typeof target!=="string")return null;
     const native=witness.verifyArchivedLiteral(sp,i.drive,expected.nativeEvidenceSha256,live.encode(source),live.encode(target));
     if(!native.verified||native.fresh()!==true)return null;
     const versions=createV6WorkspacePrivateVersions(S,{...privateIO,held:()=>chain.stable()&&h.current()},t,{get:k=>{if(!chain.stable())throw Error("WORKSPACE_W4_HISTORY_SCOPE");const z=as.loadKeys([k]);return z?.state.receipts[k]||null;},put:denied});
     const preservation=createV6WorkspaceAuthorPreservation(S,{current:()=>chain.stable()&&h.current(),digest,verifyArchivedNative:()=>native},versions).verifyPreserved(i);
     return native.fresh()===true&&chain.stable()?{preservation,native}:null;
    };
    return v6WorkspaceW4HistoryProviderReview(S,{...io,git:transport.git,get:transport.gitWriter.get,digestBytes:transport.digestBytes,exactFinal:h.exact,verifyPreservation,observeFinal:()=>({d:readDrive(sp),g:readGit(sp)}),document:transport.document},chain,index);
   },want);
  }
  const preserve=createV6WorkspacePrivateVersions(S,{...privateIO,held:()=>held},t,j);
  const queue=createV6WorkspaceSyntheticQueue(S,{...ts,current:()=>held&&transport.valid()&&scope.privateFolder(t.journalFolderId),allowed:(spec,h)=>scope.allowedDigest(h),digestBytes:transport.digestBytes},b,sp);
  const engine=createV6WorkspaceProviderExchange(S,{admit:queue.admit,staged:true,reserveDispatch:i=>budget.reserve({fetch:i.direction==="G2D"?8:6,drive:35,blob:22},9000),verifyPreserved:preserve.verify,gitWriter:transport.gitWriter,docsWriter:{document:transport.document,batchUpdate:transport.batchUpdate,prepareBatchUpdate:transport.prepareBatchUpdate,digestText:transport.digestText,digestBytes:transport.digestBytes,currentDrive,checkIsolation:isolation},journal:j,readDrive,readGit,nativePreservationWitness:witness.verify,checkIsolation:isolation,digestBytes:transport.digestBytes,digestText:transport.digestText,preserveBoth:preserve.preserve},b);
  const key=transport.digestText(C([b.writerId,b.rootId,b.ref,sp.path,sp.profile]));
  function observe(){return {d:readDrive(sp),g:readGit(sp),row:j.lock(()=>j.get(key))};}
  function runOne(observed){return v6WorkspaceFixtureExecutionStep({exchange:()=>engine.run(sp,b),prepare:prepareOne,counts:()=>budget.counts()},observed||observe());}
  function prepareOne(d){
  // Before copying any source/history, demand an actual literal native structure
  // consistent with its allowlisted export. Rich fixtures need another contract.
  const doc=transport.document(d.id),literal=scope.texts.some(x=>v6WorkspacePlainDocPlan(doc,d.bytes,live.encode(x),sp.profile).status==="DOC_LITERAL_PATCH");
  if(!literal||!currentDrive(d,sp))return out("WORKSPACE_FIXTURE_LITERAL_STRUCTURE_REVIEW");
  return v6WorkspaceNativePreparationStep({digestText:transport.digestText,privateIO,transferIO,n,e,t,nj,ej,tj,budget,out},d);

  }
  if(["UNIFIED_W4_AUTHOR","UNIFIED_W4_AUTHOR_UPDATES","UNIFIED_W4_WHEEL_REVIEW"].includes(acceptance)){
   if(recovery!=="AUTHOR"||cfg.scheduleApproved!==false)return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
   if(!wheelMeter||typeof leaseCurrent!=="function"||!["AUTHOR","ADMISSION"].includes(wheelLane)||!leaseCurrent())return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
   const initial=read(ctx.keys.evidence).created[0],boot=read(ctx.keys.state),current=()=>held&&transport.valid()&&cfg.scheduleApproved===false&&leaseCurrent();
   const authorIO={binding:b,spec:sp,initial,baseCommit:boot.base,storage:ts,current,lane:wheelLane,root:{myDriveId:t.rootId,workspaceId:g.layout[0].id,writeRootId:g.layout[1].id},digest:transport.digestText,digestBytes:transport.digestBytes,allowedDigest:scope.allowedDigest,observe:()=>({d:readDrive(sp),g:readGit(sp)}),gitRoot:c=>transport.gitWriter.get("/git/commits/"+c)?.tree?.sha,gitWriter:transport.gitWriter,privateIO:{...privateIO,held:()=>held},privateBinding:t,nativeWitness:witness.verify,archivedNativeWitness:witness.verifyArchived,docsWriter:{document:transport.document,batchUpdate:transport.batchUpdate,prepareBatchUpdate:transport.prepareBatchUpdate,currentDrive},prepareNative:prepareOne,reserve:()=>budget.reserve({fetch:12,drive:35,blob:22},12000),now:()=>Date.now(),meter:wheelMeter};
   if(acceptance==="UNIFIED_W4_AUTHOR")return runV6WorkspaceIsolatedLiteralAuthor(S,authorIO);
   const progressKey=ctx.keys.state+"_AUTHOR_UPDATES",actor=createV6WorkspaceAcceptanceActor({spec:sp,binding:b,digestText:transport.digestText,digestBytes:transport.digestBytes,encode:live.encode,gitWriter:transport.gitWriter,document:transport.document,batchUpdate:transport.batchUpdate,prepareBatchUpdate:transport.prepareBatchUpdate,observe:()=>({...authorIO.observe(),row:null}),valid:current,reserve:side=>budget.reserve({fetch:side==="GIT"?30:12,drive:30,blob:0},5000)});
   return runV6WorkspaceIsolatedAuthorUpdates(S,{...authorIO,actor,readProgress:()=>read(progressKey),writeProgress:x=>{if(finalReview)throw Error("W4_LITERAL_WHEEL_FINAL_PROGRESS_IMMUTABLE");const raw=JSON.stringify(x);if(!current()||live.encode(raw).length>8500)throw Error("WORKSPACE_FIXTURE_AUTHOR_PROGRESS_LIMIT");props.setProperty(progressKey,raw);}});
  }
  if(!reviewOnly&&acceptance!==true&&acceptance!=="UNIFIED_W4_REVIEW")return {...runOne(),elapsedMs:Date.now()-started};
  const witnessKey=ctx.keys.witness,root={myDriveId:t.rootId,workspaceId:g.layout[0].id,writeRootId:g.layout[1].id},witnessPin=transport.digestText(C(["UNIFIED_LITERAL_QUEUE_V1",b,sp,root,pinned.documentId,pinned.parentId])),witnessRead=()=>read(witnessKey),witnessCurrent=()=>held&&transport.valid()&&cfg.scheduleApproved===false&&scope.privateFolder(t.journalFolderId);
  // Existing bootstrap alone supplies the fixed source identity. The
  // witness has no production adapter, no grant, no caller arguments.
  const meter=createV6UnifiedTelemetry(()=>Date.now(),()=>budget.counts()),witnessIO={binding:b,spec:sp,root,documentId:pinned.documentId,parentId:pinned.parentId,pin:witnessPin,rowKey:transport.digestText(C(["PATH",sp.path,null,null])),digest:transport.digestText,digestBytes:transport.digestBytes,allowedDigest:scope.allowedDigest,current:()=>held&&transport.valid()&&cfg.scheduleApproved===false,storage:ts,read:witnessRead,save:x=>{if(!witnessCurrent())throw Error("WORKSPACE_UNIFIED_LITERAL_FENCE");const raw=JSON.stringify(x);if(live.encode(raw).length>8500)throw Error("WORKSPACE_UNIFIED_LITERAL_RECEIPT_LIMIT");props.setProperty(witnessKey,raw);},now:()=>Date.now(),meter,observePreview:()=>({d:readDrive(sp),g:readGit(sp)}),gitRoot:commit=>{const x=transport.gitWriter.get("/git/commits/"+commit);return x?.sha===commit&&transport.git.head()===commit?x.tree?.sha:null;},recheck:o=>{const m=scope.verify(sp);return m.documentId===o.d.id&&m.version===o.d.version&&m.parentId===o.d.parentId&&transport.git.head()===o.g.commit;}};
  if(acceptance==="W4_QUEUE_HISTORY_INPUT"){
   // Owner-only fixed synthetic input commitment. The caller supplies
   // only the expected terminal-state hash, never a path, property key,
   // document ID, or journal ID. Do not return unrelated state on mismatch.
   if(path!==undefined||!/^([a-f0-9]{64})$/.test(historyStateSha256||"")||cfg.scheduleApproved!==false||!witnessCurrent())return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
   const readInput=()=>({acceptance:read(acceptanceKey),witness:witnessRead()}),state=readInput(),pin=C(state);
   if(state.acceptance?.stage!==12||state.acceptance.pending!==null||state.witness?.receipts?.length!==8||digest(pin)!==historyStateSha256)return out("WORKSPACE_W4_HISTORY_INPUT_NOT_MATCHED");
   if(state.witness.pin!==witnessPin||!state.witness.receipts.every(r=>r.rowKey===witnessIO.rowKey)||!witnessCurrent()||C(readInput())!==pin||!held)return out("WORKSPACE_W4_HISTORY_INPUT_REVIEW_REQUIRED");
   return out("WORKSPACE_W4_HISTORY_INPUT_OBSERVED",{state,stateSha256:historyStateSha256,journalFolderId:t.journalFolderId,myDriveId:t.rootId,sourceWrites:0,gatePassed:false,releaseAuthorized:false});
  }
  if(acceptance==="W4_QUEUE_TERMINAL"||acceptance==="W4_PREVIEW_TERMINAL"){
   const kind=acceptance==="W4_QUEUE_TERMINAL"?"UNIFIED_LITERAL_QUEUE":"UNIFIED_LITERAL_PREVIEW",prior=read(acceptanceKey);
   if(prior?.stage!==12||prior.pending!==null||!witnessCurrent())return out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");
   return {...v6WorkspaceW4TerminalReview(S,{...witnessIO,readState:()=>({acceptance:read(acceptanceKey),witness:witnessRead()})},kind,x=>x?.witness?.receipts?.length===8,()=>{const r=v6WorkspaceLiteralWitnessSummary(S,witnessIO);return r.completed===8&&(kind==="UNIFIED_LITERAL_QUEUE"||r.previewCompleted===5)?r:out("WORKSPACE_W4_ARTIFACT_INCOMPLETE");},"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"),logicalCalls:budget.counts()};
  }
  if(acceptance==="UNIFIED_W4_REVIEW"){
   const prior=read(acceptanceKey);
   if(prior?.stage!==12||prior.pending||!witnessCurrent())return out("WORKSPACE_UNIFIED_LITERAL_LEGACY_NOT_FINISHED");
   return {...v6WorkspaceLiteralWitnessSummary(S,witnessIO),logicalCalls:budget.counts(),elapsedMs:Date.now()-started};
  }
  const observed=()=>meter.measure("OTHER",observe);
  const initial=read(ctx.keys.evidence),boot=read(ctx.keys.state);
  const actor=createV6WorkspaceAcceptanceActor({spec:sp,binding:b,digestText:transport.digestText,digestBytes:transport.digestBytes,encode:live.encode,gitWriter:transport.gitWriter,document:transport.document,batchUpdate:transport.batchUpdate,prepareBatchUpdate:transport.prepareBatchUpdate,observe,valid:()=>held&&transport.valid(),reserve:side=>budget.reserve({fetch:side==="GIT"?30:12,drive:30,blob:0},5000)});
  const acceptanceIO={spec:sp,binding:b,documentId:pinned.documentId,initial:initial.created[0],baseCommit:boot.base,digestText:transport.digestText,digestBytes:transport.digestBytes,encode:live.encode,observe:observed,queueWitness:(stage,o)=>v6WorkspaceLiteralQueueWitness(S,witnessIO,stage,o),valid:()=>held&&transport.valid(),readState:()=>read(acceptanceKey),writeState:s=>props.setProperty(acceptanceKey,JSON.stringify(s)),run:runOne,actor,receipt:r=>j.lock(()=>j.readReceipt(r)),verifyConflict:(k,d,g)=>j.lock(()=>preserve.verify(k,d,g))};
  const result=acceptance==="W4_LITERAL_TERMINAL"?v6WorkspaceW4TerminalReview(S,acceptanceIO,"LITERAL",s=>s?.stage===12&&s.pending===null,z=>createV6WorkspaceAcceptance(z).review(),"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"):createV6WorkspaceAcceptance(acceptanceIO).step();
  return {...result,logicalCalls:budget.counts(),elapsedMs:Date.now()-started,isolatedPhaseTelemetry:meter.snapshot()};
  }
  if(!["UNIFIED_W4_AUTHOR","UNIFIED_W4_AUTHOR_UPDATES","UNIFIED_W4_WHEEL_REVIEW"].includes(acceptance))return executeFixture();
  // Claim and budget the wheel before building any provider adapters or
  // reading Drive/Git. Even skipped lanes and busy/daily holds stay local.
  if(recovery!=="AUTHOR"||cfg.scheduleApproved!==false)return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
  const keys=[ctx.keys.grant,ctx.keys.state,ctx.keys.evidence,"NOVEL_V6_GITHUB_TOKEN","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_NATIVE_SETUP_PROGRESS"],pinnedRaw=keys.map(k=>props.getProperty(k));
  if(pinnedRaw.some(x=>!x)||pinnedRaw[0]!==raw)return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
  const boot=JSON.parse(pinnedRaw[1]),initial=JSON.parse(pinnedRaw[2])?.created?.[0],selected=path===undefined?g.fixtures.length===1?g.fixtures[0].path:g.activePath:path,fixture=g.fixtures.find(x=>x.path===selected);
  if(!fixture||!initial||boot?.ready!==true)return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
  const sp={path:fixture.path,profile:fixture.profile,mime:fixture.mime},wheelKey=ctx.keys.state+"_UNIFIED_WHEEL",wheelPin=digest(C(["W4A_PRIVATE_WHEEL_V1",ctx.parentPin,b,sp,initial,boot.base]));
  if(acceptance==="UNIFIED_W4_WHEEL_REVIEW"){
   const pk=ctx.keys.state+"_AUTHOR_UPDATES",rk=ctx.keys.state+"_WHEEL_REVIEW",pr=props.getProperty(pk),rr=props.getProperty(rk),progress=JSON.parse(pr||"null"),pin=v6WorkspaceW4FinalReviewPin(S,digest,progress,b,sp,initial,boot.base,wheelPin);
   if(!pin)return out("W4_LITERAL_WHEEL_FINAL_PROGRESS_REVIEW");
   finalReview={progress,pin,key:rk,current:()=>props.getProperty(pk)===pr&&props.getProperty(rk)===rr,read:()=>JSON.parse(props.getProperty(rk)||"null"),save:x=>{if(!held||!finalReview.current())throw Error("W4_LITERAL_WHEEL_REVIEW_CAS");const raw=JSON.stringify(x);if(Utilities.newBlob(raw,"text/plain").getBytes().length>8500)throw Error("W4_LITERAL_WHEEL_REVIEW_LIMIT");props.setProperty(rk,raw);}};
  }
  const wheelCurrent=()=>held&&ctx.current()&&keys.every((k,i)=>props.getProperty(k)===pinnedRaw[i])&&ScriptApp.getProjectTriggers().length===0&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&(!finalReview||finalReview.current());
  const meter=createV6UnifiedTelemetry(()=>Date.now(),()=>budget.counts());
  const result=runV6WorkspaceIsolatedAuthorWheel(S,{pin:wheelPin,current:wheelCurrent,now:()=>Date.now(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),dayElapsedMs:t=>v6LocalDayElapsed08(Utilities.formatDate(new Date(t),"Asia/Taipei","HH:mm:ss.SSS")),uuid:()=>Utilities.getUuid(),atomic:fn=>{if(!held)throw Error("W4_WHEEL_LOCK");return fn();},read:()=>read(wheelKey),write:s=>{if(!held)throw Error("W4_WHEEL_LOCK");const raw=JSON.stringify(s);if(Utilities.newBlob(raw,"text/plain").getBytes().length>8500)throw Error("W4_WHEEL_STATE_LIMIT");props.setProperty(wheelKey,raw);},reserve:()=>{budget.reserve({fetch:32,drive:24,blob:10},12000);return true;},meter,step:(lane,current)=>{
   reviewRecheck=null;const child=executeFixture(lane,current,meter);
   if(!finalReview)return child;
   return {...child,reviewSnapshotVerified:typeof reviewRecheck==="function"&&reviewRecheck()===true};
  }});
  const reviewed=finalReview?v6WorkspaceW4SettledReview(S,{pin:finalReview.pin,digest,current:wheelCurrent,read:finalReview.read,save:finalReview.save},result):result;
  return {...reviewed,isolatedPhaseTelemetry:meter.snapshot(),logicalCalls:budget.counts(),elapsedMs:Date.now()-started};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_FIXTURE_DEFERRED":"WORKSPACE_FIXTURE_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts(),elapsedMs:Date.now()-started,retryAt:Number(e?.retryAt)||null});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}


// Decisions with no provider mutation need no new native copy. Pending
// dispatch reconciliation must happen before any preparation or second write.
function v6WorkspaceFixtureRunStage(core,d,g,row){
 if(row?.pending||row?.prepared||row?.lastConflictReceipt&&v6NativeCanonical(row.lastConflictReceipt.drive)===v6NativeCanonical(v6WorkspaceCleanObservation(d))&&v6NativeCanonical(row.lastConflictReceipt.git)===v6NativeCanonical(v6WorkspaceCleanObservation(g)))return "EXCHANGE";
 const action=core.decide({drive:d,git:g,baseline:row?.baseline||null}).action;
 return /^(D2G|G2D)_(CREATE|UPDATE)_CANDIDATE$/.test(action)||action==="CONFLICT_KEEP_BOTH"?"PREPARE":"EXCHANGE";
}
function testV6WorkspaceFixtureRunStage(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},core=createV6WorkspaceCore(),path="小說/測試/V6-fixture-test.txt",profile="DOC_TEXT_V1",h="a".repeat(64),x="b".repeat(64),y="c".repeat(64);
 const d={path,profile,state:"PRESENT",verified:true,id:"d",version:"1",contentSha256:h},g={path,profile,state:"PRESENT",verified:true,commit:"a".repeat(40),blob:"b".repeat(40),contentSha256:h},b={verified:true,driveId:"d",driveVersion:"1",path,profile,contentSha256:h,gitBlob:g.blob},route=(dd=d,gg=g,row={baseline:b})=>v6WorkspaceFixtureRunStage(core,dd,gg,row);
 ok("equal baseline does not repeat native prep",route()==="EXCHANGE");
 ok("uncertain dispatch recovery first",route({...d,contentSha256:x},{...g,contentSha256:y},{baseline:b,pending:{key:h}})==="EXCHANGE");
 ok("prepared dispatch rechecked before new preparation",route({...d,contentSha256:x},{...g,contentSha256:y},{baseline:b,prepared:{key:h}})==="EXCHANGE");
 ok("changed drive triggers preparation",route({...d,version:"2",contentSha256:x})==="PREPARE");
 ok("changed git triggers preparation",route(d,{...g,blob:"c".repeat(40),contentSha256:x})==="PREPARE");
 ok("conflict retains native preparation",route({...d,version:"2",contentSha256:x},{...g,blob:"c".repeat(40),contentSha256:y})==="PREPARE");
 ok("unknown observation goes to hold without copying",route({...d,verified:false})==="EXCHANGE");
 return out;
}


// The real adapter supplies native task receipts. Offline provider-composition
// tests explicitly simulate native evidence preparation, not cloud fidelity.
function v6WorkspaceFixtureExecutionStep(io,o){
 const route=v6WorkspaceFixtureRunStage(createV6WorkspaceCore(),o.d,o.g,o.row);
 if(route==="EXCHANGE")return {...io.exchange(),logicalCalls:io.counts()};
 const p=io.prepare(o.d);
 return p.status==="WORKSPACE_FIXTURE_READY_TO_EXCHANGE"?{...io.exchange(),logicalCalls:io.counts()}:{...p,logicalCalls:io.counts()};
}

function v6WorkspaceNativePreparationStep(io,d){
 const {privateIO,transferIO,n,e,t,nj,ej,tj,budget,out}=io;
  const job={sourceId:d.id,sourceVersion:d.version,captureImages:io.captureImages===true,captureRevisionExports:true},copyKey=io.digestText(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,d.id,d.version])),copy=nj.lock(()=>nj.get(copyKey));
  const plan=ej.lock(()=>{const base=ej.getMany(["STRUCTURE","REVISION_INDEX"].map(k=>v6NativeEvidenceKey(io.digestText,e,d.id,d.version,k))),tasks=v6NativeTaskPlan(io.digestText,e,job,d.version,base[0],base[1]);return {tasks,records:ej.getMany(tasks.slice(1).map(x=>x.key))};});
  const rep=createV6FormatPolicy().planPrivate(privateIO.meta(d.id)).representations?.find(x=>x.key==="NATIVE_DOCX");
  if(!rep)return out("WORKSPACE_FIXTURE_DOCX_PLAN_REVIEW");
  const tk=io.digestText(JSON.stringify([t.writerId,t.folderId,t.rootId,d.id,d.version,rep.key,rep.mime,rep.path])),docx=tj.lock(()=>tj.get(tk)),task=v6WorkspaceFixtureNativeTask(copy,plan.tasks,plan.records,docx,io.captureImages===true);
  if(task.kind==="HOLD")return out(task.reason);
  if(task.kind==="EXCHANGE")return {status:"WORKSPACE_FIXTURE_READY_TO_EXCHANGE"};
  let result;
  if(task.kind==="COPY")result=novelV6NativePreserve_(n,privateIO,nj,budget,job);
  else if(task.kind==="DOCX")result=createV6PrivateTransfer().step(createV6FormatPolicy(),transferIO,t,{...job,representation:"NATIVE_DOCX",privateOnly:true});
  else result=novelV6NativeEvidence_(e,privateIO,ej,budget,{...job,kind:task.kind,...(task.revisionId?{revisionId:task.revisionId}:{}),...(task.locator?{locator:task.locator}:{})});
  return out("WORKSPACE_FIXTURE_PREPARATION_STEP",{task:task.kind,providerStatus:result?.status||"REVIEW",logicalCalls:budget.counts()});
}

/* Fixed W4A D2G create: actual shared author journal/state machine,
 * queue/preview, private versions, native proof and isolated Git provider.
 * No main authority; nonforce fast-forward is not production GraphQL CAS.
 */
// Partial W4A wheel: reuse production scheduling/settlement without a release
// grant. All seven lanes have bounded synthetic adapters; none establishes
// full production coverage. The caller owns the isolated fixture ScriptLock.
function runV6WorkspaceIsolatedAuthorWheel(S,io){
 const C=S.canonical,out=(status,extra={})=>({...extra,status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,activated:false,liveW4Passed:false,unifiedWheelVerified:false,unifiedProductionTransportVerified:false,productionCASVerified:false,partialReadLanes:["METADATA","DISCOVERY","READING","EXCEPTION"],partialFolderLane:true,notCoveredLanes:[]});
 let child=null;
 const wheel=runV6UnifiedWorkspaceWheel(S,{pin:()=>io.pin,now:io.now,day:io.day,dayElapsedMs:io.dayElapsedMs,uuid:io.uuid,atomic:io.atomic,read:io.read,write:io.write,current:p=>p===io.pin&&io.current(),reserve:io.reserve,telemetry:io.meter.snapshot,step:(lane,claim)=>{
  if(!["AUTHOR","ADMISSION","METADATA","DISCOVERY","READING","EXCEPTION","FOLDER"].includes(lane))return {status:"W4_WHEEL_LANE_NOT_COVERED"};
  const current=()=>io.current()&&C(io.read())===C(claim)&&io.now()<claim.lease.until;
  if(!current())return {status:"W4_WHEEL_LEASE_REVIEW"};
  child=io.meter.measure("OTHER",()=>io.meter.measure(lane,()=>io.step(lane,current)));
  return child;
 }});
 const detail={wheelStatus:wheel.status,wheelLane:wheel.lane||null,wheelChildStatus:wheel.childStatus||null,retryAt:wheel.retryAt||0,logicalTelemetry:wheel.logicalTelemetry||null};
 // A child can have written successfully before a lost lease/response.
 // Never return a terminal witness unless the wheel actually settled.
 if(wheel.status!=="UNIFIED_RUNTIME_STEP_RECORDED"||!child)return out("W4_ISOLATED_WHEEL_STEP",detail);
 return out(child.status,{...detail,...child,unifiedWheelVerified:false,isolatedWheelStepRecorded:true});
}


// Admission evidence is captured only at the original admission, atomically
// alongside the author row. Never regenerate it from a later queue/preview.
function v6WorkspaceW4AdmissionRecord(S,digest,i,q,p){
 const C=S.canonical,hash=x=>digest(C(x)),eq=(a,b)=>a===undefined||b===undefined?a===b:C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),z=q?.lastObservation,v=p?.observation;
 if(!i||!q||!p||!z||!v)return null;
 const observation={drive:i.drive,git:i.git,catalogRevision:z.catalogRevision,policyPin:i.policyPin,scope:"PRIVATE_REPRESENTATION_ONLY"};
 const route=i.action==="G2D_UPDATE_CANDIDATE"?"NATIVE_UPDATE_CANDIDATE":"MAIN_GIT_WRITE_CANDIDATE";
 if(!H(i.key)||q.key!==i.rowKey||q.path!==i.path||q.status!=="ACTION_CANDIDATE"||q.scopeReviewRequired||q.identityReviewRequired||q.candidate?.path!==i.path||q.candidate?.profile!==i.profile||q.candidate?.mime!==i.mime||!eq(q.candidate?.drive,{id:i.drive.id,version:i.drive.version,parentId:i.drive.parentId,name:i.drive.name})||q.candidate.existingParentId!==i.drive.parentId||q.candidate.logicalOriginal||!eq(q.baseline||null,i.baseline)||q.fingerprint!==i.queueFingerprint||q.fingerprint!==hash([i.policyPin,q.candidate])||!Number.isSafeInteger(z.catalogRevision)||z.catalogRevision<1||z.digest!==i.observationDigest||z.digest!==hash(observation)||!eq(z,{...observation,digest:z.digest,action:i.action,nativePreservationRequired:true,productionWritesAuthorized:false}))return null;
 if(i.git.state==="ABSENT"?q.candidate.git!==null:(!q.candidate.git||q.candidate.git.blob!==i.git.blob||q.candidate.git.mode!==i.git.mode||!Number.isSafeInteger(q.candidate.git.bytes)||q.candidate.git.bytes<0))return null;
 if(p.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||p.route!==route||p.path!==i.path||p.profile!==i.profile||p.dispatchAllowed!==false||p.scopeMatched!==false||p.grantPin!==null||p.publicationAuthorized!==false||p.productionWritesAuthorized!==false||p.fingerprint!==q.fingerprint||p.queueObservationDigest!==z.digest||p.planPin!==i.planPin||p.planPin!==hash([i.binding,i.policyPin,q.fingerprint,z.digest,i.baseline,null])||!eq(p.baseline,i.baseline)||!eq(v,{drive:i.drive,git:i.git,digest:z.digest,action:i.action,catalogRevision:z.catalogRevision}))return null;
 const body={schema:1,kind:"W4A_ADMISSION_SNAPSHOT_V1",operationKey:i.key,queue:q,preview:p,productionWritesAuthorized:false,publicationAuthorized:false};
 return {...body,seal:hash(body)};
}

// Shared exact terminal queue/admission check. The independent REST
// verifier supplies digest-verified checkpoint objects, not a GAS result.
function v6WorkspaceW4AuthorQueueMatches(S,chain,q,rowKey){
 const C=S.canonical,last=chain?.rows?.[2]?.row,qr=q?.state?.rows?.[rowKey];
 return chain?.status==="W4A_HISTORY_CHAIN_RECHECKED"&&!!last&&!!q&&q.state.binding===chain.binding&&q.state.policyPin===chain.policyPin&&!!qr&&C(qr.baseline??null)===C(last.baselineCandidate)&&C(qr.authorPromotion??null)===C(last.promotion)&&!qr.scopeReviewRequired&&!qr.identityReviewRequired&&qr.status==="REPRESENTATION_EQUAL"&&chain.stable()===true;
}
function v6WorkspaceW4AuthorAdmissionObservation(S,chain,q,rowKey){
 if(!v6WorkspaceW4AuthorQueueMatches(S,chain,q,rowKey)||chain.missingAdmissions.length||chain.missingActors.length)return null;
 return {status:"W4A_HISTORY_ADMISSION_COMPONENT_RECHECKED",sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false,manifestSha256:chain.manifestSha256,admissions:3,actorReceipts:2,gatePassed:false};
}

// Independently load the three operations from one immutable author manifest.
// The current row, prior promoted archives, and all four phase receipts must
// agree exactly, not merely share a key. This proves journal consistency only.
function v6WorkspaceW4AuthorHistory(S,io){
 const C=S.canonical,hash=x=>io.digest(C(x)),eq=(a,b)=>a===undefined||b===undefined?a===b:C(a)===C(b),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),V=x=>typeof x==="string"&&/^\d{1,40}$/.test(x),newer=(a,b)=>V(a)&&V(b)&&(a.length>b.length||a.length===b.length&&a>b),b=io.binding,sp=io.spec,initial=io.initial,p=io.progress,root=io.root;
 const run=b?.ref?.match(/^validation\/novel-v6-workspace-(w4a-[a-z0-9-]+)$/)?.[1],hold=reason=>({status:reason,sourceWrites:0,gatePassed:false,releaseAuthorized:false});
 if(!io.current()||!run||b.repository!=="Secileya/Novel"||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||!H(b.fixtureSeal)||sp?.path!=="小說/測試/V6-fixture-"+run+".txt"||sp.profile!=="DOC_TEXT_V1"||sp.mime!=="text/plain"||root?.workspaceId!==b.rootId||new Set(Object.values(root||{})).size!==3||!G(io.baseCommit)||!v6WorkspaceW4FinalReviewPin(S,io.digest,p,b,sp,initial,io.baseCommit,io.wheelPin))return hold("W4A_HISTORY_SCOPE_REQUIRED");
 if(v6WorkspaceFixtureInitialIndex(initial.initialSha256,io.digest)<0)return hold("W4A_HISTORY_SCOPE_REQUIRED");
 const pin=hash(["W4A_LITERAL_V1",b,sp,root,initial,io.baseCommit]),binding=hash(["W4A_BINDING",pin]),policyPin=hash(["W4A_POLICY",pin]),key=hash(["PATH",sp.path,null,null]),A="v6_workspace_author_writer",ns="v6_w4a_"+pin+"_author",st=io.storage;
 const denied=()=>{throw Error("WORKSPACE_W4_HISTORY_WRITE_DENIED");},current=()=>io.current()===true;
 const guard=()=>{if(!current())throw Error("WORKSPACE_W4_HISTORY_CHANGED");};
 const storage={digest:io.digest,lock:fn=>{guard();return fn();},head:k=>{guard();if(k!==A)throw Error("WORKSPACE_W4_HISTORY_NAMESPACE");return st.head(ns);},get:k=>{guard();return st.get(k);},setHead:denied,put:denied};
 const store=S.build(storage,A),ptr=storage.head(A),stable=()=>current()&&eq(storage.head(A),ptr);
 if(!ptr)return hold("W4A_HISTORY_INCOMPLETE");
 const [u1,u2]=p.completed,ops=[u1?.input?.priorOperationKey,u1?.operationKey,u2?.operationKey];
 if(!ops.every(H)||new Set(ops).size!==3||u1.input.index!==1||u2.input?.index!==2||u2.input.priorOperationKey!==ops[1]||p.priorOperationKey!==ops[2])return hold("W4A_HISTORY_CHAIN_REVIEW");
 const phases=["PREPARED","PENDING","READBACK","PROMOTED"],phaseKey=(op,phase)=>hash(["AUTHOR_TRANSACTION_PHASE",op,phase]),archiveKey=op=>hash(["AUTHOR_ADMISSION_HISTORY",op]),admitKey=op=>hash(["W4A_ADMISSION_SNAPSHOT",op]),providerKey=(op,t)=>hash(["AUTHOR_PROVIDER_RESPONSE",op,t]),keys=[key,...ops.flatMap(op=>[...phases.map(phase=>phaseKey(op,phase)),archiveKey(op),admitKey(op),phaseKey(op,"CANCELLED_UNSENT"),providerKey(op,"DOCS_RESPONSE"),providerKey(op,"DOCS_DISPATCH")]),...([1,2].map(n=>hash(["W4A_ACTOR_READBACK",p.pin,n])))];
 const header=store.loadHeader(),loaded=store.loadKeys(keys),z=loaded?.state;
 if(!header||!z||!stable()||!eq(header.ptr,ptr)||!eq(loaded.ptr,ptr)||header.state.revision!==z.revision||z.binding!==binding||z.policyPin!==policyPin)return hold("W4A_HISTORY_MANIFEST_REVIEW");
 const actions=["D2G_CREATE_CANDIDATE","D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"],rows=[],missingAdmissions=[],missingActors=[];
 const drive=d=>d?.state==="PRESENT"&&d.verified===true&&d.id===initial.documentId&&d.parentId===initial.parentId&&d.path===sp.path&&d.profile===sp.profile&&V(d.version)&&H(d.contentSha256)&&io.allowedDigest(d.contentSha256)&&!d.logicalOriginal&&!Object.hasOwn(d,"bytes");
 const git=g=>g?.verified===true&&g.path===sp.path&&g.profile===sp.profile&&G(g.commit)&&!Object.hasOwn(g,"bytes")&&(g.state==="ABSENT"||g.state==="PRESENT"&&G(g.blob)&&["100644","100755"].includes(g.mode)&&H(g.contentSha256)&&io.allowedDigest(g.contentSha256));
 const common=(d,g)=>({verified:true,driveId:d.id,driveVersion:d.version,path:sp.path,profile:sp.profile,contentSha256:g.contentSha256,gitBlob:g.blob});
 const sealed=(x,k)=>{if(!x||!H(x[k]))return false;const {[k]:seal,...body}=x;return seal===hash(body);};
 for(let n=0;n<3;n++){
  const op=ops[n],r=z.receipts[phaseKey(op,"PROMOTED")],i=r?.intent,gitWrite=n<2,cap=gitWrite?"ISOLATED_GIT_FAST_FORWARD":"DOC_REQUIRED_REVISION_CAS",route=gitWrite?"ISOLATED_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE";
  if(!r||!i||i.schema!==1||i.key!==op||!sealed(i,"key")||i.repository!==b.repository||i.ref!==b.ref||i.writerId!==b.writerId||i.isolatedFixtureSeal!==b.fixtureSeal||i.binding!==binding||i.policyPin!==policyPin||i.rowKey!==key||i.path!==sp.path||i.profile!==sp.profile||i.mime!==sp.mime||i.action!==actions[n]||i.route!==route||![i.queueFingerprint,i.observationDigest,i.planPin].every(H)||!drive(i.drive)||!git(i.git)||createV6WorkspaceCore().decide({drive:i.drive,git:i.git,baseline:i.baseline}).action!==i.action||z.receipts[phaseKey(op,"CANCELLED_UNSENT")])return hold("W4A_HISTORY_INTENT_REVIEW");
  if(n===0?(i.baseline!==null||Object.hasOwn(i,"priorOperationKey")||i.drive.version!==initial.initialVersion||i.drive.contentSha256!==initial.initialSha256||i.git.state!=="ABSENT"||i.git.commit!==io.baseCommit):(!eq(i.baseline,rows[n-1].row.baselineCandidate)||i.priorOperationKey!==ops[n-1]||!eq((n===1?u1:u2).input,{index:n,d:i.drive,g:i.git,baseline:i.baseline,priorOperationKey:i.priorOperationKey})))return hold("W4A_HISTORY_CHAIN_REVIEW");
  if(n===1&&(!eq(i.git,rows[0].after.g)||i.drive.name!==rows[0].after.d.name||!newer(i.drive.version,rows[0].after.d.version)||i.drive.contentSha256!==io.digest(v6WorkspaceFixtureTextAt(initial.initialSha256,io.digest,1)))||n===2&&(!eq(i.drive,rows[1].after.d)||i.git.commit===rows[1].after.g.commit||i.git.mode!==rows[1].after.g.mode||i.git.contentSha256!==io.digest(v6WorkspaceFixtureTextAt(initial.initialSha256,io.digest,2))))return hold("W4A_HISTORY_ACTOR_CHAIN_REVIEW");
  const w=r.preservation,f=r.preflight,proof=r.proof,to=gitWrite?i.git:i.drive,from=gitWrite?i.drive:i.git,after=gitWrite?{d:i.drive,g:proof?.destination}:{d:proof?.destination,g:i.git};
  if(!sealed(w,"receiptSha256")||w.verified!==true||w.operationKey!==op||w.driveSha256!==i.drive.contentSha256||w.gitSha256!==(i.git.contentSha256||null)||!H(w.nativeEvidenceSha256)||!Array.isArray(w.refs)||w.refs.length!==(n===0?1:2)||!sealed(f,"sha256")||f.operationKey!==op||f.capability!==cap||!eq(f.expectedDestination,to)||!sealed(proof,"receiptSha256")||proof.verified!==true||proof.operationKey!==op||proof.capability!==cap||!drive(after.d)||!git(after.g)||after.g.state!=="PRESENT"||after.d.name!==i.drive.name||after.d.contentSha256!==from.contentSha256||after.g.contentSha256!==from.contentSha256||!eq(r.baselineCandidate,common(after.d,after.g)))return hold("W4A_HISTORY_PROOF_REVIEW");
  for(const [j,side] of (n===0?["DRIVE"]:["DRIVE","GIT"]).entries()){
   const x=side==="DRIVE"?i.drive:i.git,v=w.refs[j];if(!v||v.side!==side||v.sha256!==x.contentSha256||!V(v.version)||v.key!==hash(["WORKSPACE_PREWRITE_VERSION",op,side,sp.path,sp.profile,x.contentSha256]))return hold("W4A_HISTORY_PRESERVATION_REVIEW");
  }
  if(gitWrite?(f.sourceSha256!==from.contentSha256||f.expectedBlob!==after.g.blob||!Number.isSafeInteger(f.byteLength)||f.byteLength<0||after.g.commit===i.git.commit||after.g.mode!==(i.git.mode||"100644")||!eq(proof.providerEvidence,{verified:true,operationKey:op,commit:after.g.commit})):(!newer(after.d.version,i.drive.version)||!f.nativePatch||f.nativePatch.documentId!==i.drive.id||typeof f.nativePatch.revisionId!=="string"||!f.nativePatch.revisionId||!H(f.nativePatch.patchSha256)||f.nativePatch.evidenceSha256!==w.nativeEvidenceSha256||!eq(proof.providerEvidence,{verified:true,operationKey:op})))return hold("W4A_HISTORY_PROVIDER_REVIEW");
  const base={intent:i,productionWritesAuthorized:false,publicationAuthorized:false},prepared={...base,phase:"PREPARED",preservation:w,preflight:f},pending={...prepared,phase:"PENDING"},readback={...pending,phase:"READBACK",proof,baselineCandidate:r.baselineCandidate},promotion={operationKey:op,readbackReceiptKey:phaseKey(op,"READBACK"),baseline:r.baselineCandidate,mode:"PRIVATE_ISOLATED_AUTHOR_READBACK_PROMOTION"};
  if(!eq(z.receipts[phaseKey(op,"PREPARED")],prepared)||!eq(z.receipts[phaseKey(op,"PENDING")],pending)||!eq(z.receipts[phaseKey(op,"READBACK")],readback)||!eq(r,{...readback,phase:"PROMOTED",promotion})||!eq(n<2?z.receipts[archiveKey(op)]:z.rows[key],r))return hold("W4A_HISTORY_PHASE_REVIEW");
  const admission=z.receipts[admitKey(op)];
  if(!admission)missingAdmissions.push(n);else if(!eq(admission,v6WorkspaceW4AdmissionRecord(S,io.digest,i,admission.queue,admission.preview)))return hold("W4A_HISTORY_ADMISSION_REVIEW");
  const response=z.receipts[providerKey(op,"DOCS_RESPONSE")],dispatch=z.receipts[providerKey(op,"DOCS_DISPATCH")];
  if(gitWrite?(!!response||!!dispatch):(!response||!dispatch||typeof response.revisionId!=="string"||!response.revisionId||response.revisionId===f.nativePatch.revisionId||!eq(response,{key:op,documentId:i.drive.id,previousRevisionId:f.nativePatch.revisionId,revisionId:response.revisionId,sha256:i.git.contentSha256,patchSha256:f.nativePatch.patchSha256})||!eq(dispatch,{key:op,documentId:i.drive.id,revisionId:response.revisionId,version:after.d.version,sha256:i.git.contentSha256,patchSha256:f.nativePatch.patchSha256})))return hold("W4A_HISTORY_DOCS_RECEIPT_REVIEW");
  const actor=n?z.receipts[hash(["W4A_ACTOR_READBACK",p.pin,n])]:null;
  if(n&&!actor)missingActors.push(n);
  else if(n&&!eq(actor,v6WorkspaceW4ActorRecord(S,io.digest,p,n,rows[n-1].after,{d:i.drive,g:i.git},actor.plan,actor.response)))return hold("W4A_HISTORY_ACTOR_RECEIPT_REVIEW");
  rows.push({row:r,after,admission:admission||null,actor:actor||null,response:response||null,dispatch:dispatch||null});
 }
 if(!eq(rows[2].after,p.expected)||!eq(rows[2].row.baselineCandidate,p.baseline)||!stable())return hold("W4A_HISTORY_FINAL_REVIEW");
 return {status:"W4A_HISTORY_CHAIN_RECHECKED",rows,missingAdmissions,missingActors,manifestSha256:hash(ptr),binding,policyPin,namespace:ns,stable,sourceWrites:0,gatePassed:false,releaseAuthorized:false};
}


// Actor evidence is committed before advancing the progress cursor. A crash
// between the two stores may only reuse the exact existing receipt.
function v6WorkspaceW4ActorRecord(S,digest,progress,index,before,after,plan,response){
 const C=S.canonical,hash=x=>digest(C(x)),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),eq=(a,b)=>a===undefined||b===undefined?a===b:C(a)===C(b),side=index===1?"DRIVE":"GIT",target=side==="DRIVE"?after?.d:after?.g,prior=side==="DRIVE"?before?.d:before?.g;
 if(![1,2].includes(index)||!H(progress?.pin)||!target||!prior||!H(target.contentSha256)||target.contentSha256===prior.contentSha256||plan?.side!==side||plan.sha256!==target.contentSha256||plan.key!==hash(["W4A_EXISTING_EDIT",progress.pin,(index-1)*2,before,target.contentSha256]))return null;
 if(side==="DRIVE"){
  if(!eq(before.g,after.g)||target.id!==prior.id||target.parentId!==prior.parentId||target.version===prior.version||plan.documentId!==target.id||typeof plan.revisionId!=="string"||!plan.revisionId||!H(plan.patchSha256)||!response||response.documentId!==target.id||typeof response.revisionId!=="string"||!response.revisionId||response.revisionId===plan.revisionId)return null;
 }else if(!eq(before.d,after.d)||target.commit===prior.commit||!eq(plan.intent,{key:plan.key,path:prior.path,direction:"D2G",action:"D2G_UPDATE_CANDIDATE",source:{path:prior.path,state:"PRESENT",contentSha256:target.contentSha256},destination:prior})||!eq(response,{commit:target.commit,blob:target.blob}))return null;
 const body={schema:1,kind:"W4A_ACTOR_READBACK_V1",index,before,after,plan,response,sourceWritesDuringReview:0,productionWritesAuthorized:false};
 return {...body,seal:hash(body)};
}
function v6WorkspaceW4SaveActorRecord(S,io,p,index,before,after,plan,response){
 const C=S.canonical,hash=x=>io.digest(C(x)),record=v6WorkspaceW4ActorRecord(S,io.digest,p,index,before,after,plan,response);
 if(!record||!io.current())return false;
 const pin=hash(["W4A_LITERAL_V1",io.binding,io.spec,io.root,io.initial,io.baseCommit]),A="v6_workspace_author_writer",ns="v6_w4a_"+pin+"_author",key=hash(["W4A_ACTOR_READBACK",p.pin,index]),st=io.storage,gate=()=>{if(!io.current())throw Error("WORKSPACE_W4_ACTOR_FENCE");};
 const scoped={digest:io.digest,lock:fn=>{gate();return st.lock(fn);},head:k=>{gate();if(k!==A)throw Error("WORKSPACE_W4_ACTOR_NAMESPACE");return st.head(ns);},setHead:(k,v)=>{gate();if(k!==A)throw Error("WORKSPACE_W4_ACTOR_NAMESPACE");st.setHead(ns,v);},put:(k,v)=>{gate();return st.put(k,v);},get:k=>{gate();return st.get(k);}};
 const store=S.build(scoped,A),rowKey=hash(["PATH",io.spec.path,null,null]),loaded=store.loadKeys([rowKey,key]),z=loaded?.state;
 if(!z||z.binding!==hash(["W4A_BINDING",pin])||z.policyPin!==hash(["W4A_POLICY",pin])||z.rows[rowKey]?.phase!=="PROMOTED"||z.rows[rowKey].intent.key!==p.priorOperationKey||C(z.rows[rowKey].baselineCandidate)!==C(p.baseline))return false;
 if(z.receipts[key])return C(z.receipts[key])===C(record);
 store.transactionKeys(z.revision,[rowKey,key],x=>{if(C(x.rows[rowKey])!==C(z.rows[rowKey])||x.receipts[key])throw Error("WORKSPACE_W4_ACTOR_RECEIPT_CAS");x.receipts[key]=record;x.revision++;return x;});
 const afterRead=store.loadKeys([rowKey,key]).state;return io.current()&&C(afterRead.rows[rowKey])===C(z.rows[rowKey])&&C(afterRead.receipts[key])===C(record);
}

// Each provider observation is intentionally one operation per invocation.
// It reads actual historical Git objects, all prewrite private bytes/native
// archive and the current terminal pair. A missing older actor/admission
// witness remains a separate coverage hold.
function v6WorkspaceW4HistoryProviderReview(S,io,chain,index){
 const C=S.canonical,eq=(a,b)=>a===undefined||b===undefined?a===b:C(a)===C(b),hash=x=>io.digest(C(x)),hold=status=>({status,sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false});
 if(chain?.status!=="W4A_HISTORY_CHAIN_RECHECKED"||![0,1,2].includes(index)||!chain.stable()||!io.current())return hold("W4A_HISTORY_PROVIDER_SCOPE_REQUIRED");
 const sp=io.spec,x=chain.rows[index],r=x.row,i=r.intent,git=io.git,final=chain.rows[2].after;
 function actual(o){
  const e=git.locate(o.commit,sp.path);
  if(o.state==="ABSENT")return e===null?{bytes:0}:null;
  if(!e||e.blob!==o.blob||e.mode!==o.mode)return null;
  const p=git.capturePinnedSource(o.commit,sp.path,sp.mime);
  if(!p||p.blob!==o.blob||p.mode!==o.mode||p.sha256!==o.contentSha256||p.bytes!==e.bytes)return null;
  const v=git.readPinnedGit(p);
  return v?.entry?.commit===o.commit&&v.entry.blob===o.blob&&v.entry.mode===o.mode&&v.bytes?.length===e.bytes&&io.digestBytes(v.bytes)===o.contentSha256&&git.gitBlob(v.bytes)===o.blob?{bytes:v.bytes.length}:null;
 }
 function delta(from,to,op){
  const c=io.get("/git/commits/"+to.commit),p=io.get("/git/commits/"+from.commit);
  return c?.sha===to.commit&&p?.sha===from.commit&&c.parents?.length===1&&c.parents[0].sha===from.commit&&typeof c.message==="string"&&c.message.trim()==="V6 isolated exchange "+op&&v6WorkspaceExactTreeDelta(io.get,p.tree?.sha,c.tree?.sha,sp.path,to.blob,to.mode);
 }
 if(git.head()!==final.g.commit||!io.exactFinal())return hold("W4A_HISTORY_FINAL_SOURCE_REVIEW");
 const before=actual(i.git),after=index<2?actual(x.after.g):before;
 if(!before||!after||x.admission&&i.git.state==="PRESENT"&&x.admission.queue.candidate.git.bytes!==before.bytes)return hold("W4A_HISTORY_GIT_BYTES_REVIEW");
 if(index<2){if(after.bytes!==r.preflight.byteLength||!delta(i.git,x.after.g,i.key))return hold("W4A_HISTORY_GIT_OPERATION_REVIEW");}
 else{
  const prior=chain.rows[1].after,actorKey=hash(["W4A_EXISTING_EDIT",io.progress.pin,2,prior,i.git.contentSha256]);
  if(!actual(prior.g)||!delta(prior.g,i.git,actorKey))return hold("W4A_HISTORY_GIT_ACTOR_REVIEW");
 }
 const v=io.verifyPreservation(i,r.preservation);
 if(!v||!eq(v.preservation,r.preservation)||!v.native||v.native.literalProjectionVerified!==true||v.native.archived!==true||v.native.fullProviderHistoryVerified!==false||typeof v.native.sourceRevisionId!=="string"||!v.native.sourceRevisionId)return hold("W4A_HISTORY_PRIVATE_ARCHIVE_REVIEW");
 // Archive for the second operation is the exact post-actor Drive version.
 if(index===1&&x.actor&&x.actor.response.revisionId!==v.native.sourceRevisionId)return hold("W4A_HISTORY_DRIVE_ACTOR_REVIEW");
 if(index===0&&chain.rows[1].actor&&(chain.rows[1].actor.plan.revisionId!==v.native.sourceRevisionId||chain.rows[1].actor.plan.patchSha256!==v.native.literalPatchSha256))return hold("W4A_HISTORY_DRIVE_ACTOR_REVIEW");
 if(index===2){
  if(r.preflight.nativePatch.revisionId!==v.native.sourceRevisionId||r.preflight.nativePatch.patchSha256!==v.native.literalPatchSha256)return hold("W4A_HISTORY_DOCS_PREWRITE_REVIEW");
  const live=io.observeFinal(),doc=io.document(final.d.id);
  if(!live||!eq(v6WorkspaceCleanObservation(live.d),final.d)||!eq(v6WorkspaceCleanObservation(live.g),final.g)||io.digestBytes(live.d.bytes)!==final.d.contentSha256||doc?.documentId!==final.d.id||doc.revisionId!==x.dispatch.revisionId)return hold("W4A_HISTORY_DOCS_READBACK_REVIEW");
 }
 if(!chain.stable()||git.head()!==final.g.commit||!io.exactFinal()||!io.current())return hold("W4A_HISTORY_CHANGED");
 return {...hold("W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED"),operationIndex:index,operationSha256:hash(i),manifestSha256:chain.manifestSha256,phaseHistoryVerified:true,admissionSnapshotVerified:!!x.admission,actorReceiptVerified:index===0?false:!!x.actor,gitHistoricalBytesVerified:true,privatePrewriteBytesVerified:true,nativeArchiveLiteralVerified:true,fullProviderHistoryVerified:false};
}

function runV6WorkspaceIsolatedLiteralAuthor(S,io){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>/^[a-f0-9]{64}$/.test(x||""),sha=x=>/^[a-f0-9]{40}$/.test(x||""),hash=x=>io.digest(C(x)),clean=v6WorkspaceCleanObservation,b=io.binding,sp=io.spec,A="v6_workspace_author_writer",Q="v6_workspace_decision_queue",P="v6_workspace_dispatch_preview",u=io.update||null,action=u?.index===1?"D2G_UPDATE_CANDIDATE":u?.index===2?"G2D_UPDATE_CANDIDATE":"D2G_CREATE_CANDIDATE",gitWrite=action!=="G2D_UPDATE_CANDIDATE",route=gitWrite?"ISOLATED_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE",cap=gitWrite?"ISOLATED_GIT_FAST_FORWARD":"DOC_REQUIRED_REVISION_CAS",out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,liveW4Passed:false,activated:false,productionCASVerified:false,unifiedProductionTransportVerified:false,...extra});
 const run=b?.ref?.match(/^validation\/novel-v6-workspace-(w4a-[a-z0-9-]+)$/)?.[1],root=io.root,initial=io.initial;
 if(!run||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||b.repository!=="Secileya/Novel"||!H(b.fixtureSeal)||sp?.path!=="小說/測試/V6-fixture-"+run+".txt"||sp.profile!=="DOC_TEXT_V1"||root?.workspaceId!==b.rootId||!sha(io.baseCommit)||!initial||!io.allowedDigest(initial.initialSha256)||!io.current())return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
 const pin=hash(["W4A_LITERAL_V1",b,sp,root,initial,io.baseCommit]),binding=hash(["W4A_BINDING",pin]),policyPin=hash(["W4A_POLICY",pin]),key=hash(["PATH",sp.path,null,null]),namespace=k=>[A,Q,P].includes(k)?"v6_w4a_"+pin+"_"+(k===A?"author":k===Q?"queue":"preview"):null,st=io.storage;
 const gate=()=>{if(!io.current())throw Error("W4_LITERAL_AUTHOR_FENCE");};
 const storage={digest:io.digest,lock:fn=>{gate();return st.lock(fn);},head:k=>{gate();const n=namespace(k);if(!n)throw Error("W4_LITERAL_AUTHOR_NAMESPACE");return st.head(n);},setHead:(k,v)=>{gate();const n=namespace(k);if(!n)throw Error("W4_LITERAL_AUTHOR_NAMESPACE");st.setHead(n,v);},put:(k,v)=>{gate();const n=namespace(k);if(!n)throw Error("W4_LITERAL_AUTHOR_NAMESPACE");return st.put(n,v);},get:k=>{gate();return st.get(k);}};
 function observe(){
  gate();const o=io.observe(),d=o?.d,g=o?.g;
  if(!d||!g||d.state!=="PRESENT"||d.id!==initial.documentId||d.parentId!==initial.parentId||!sha(g.commit)||[d,g].some(x=>x.verified!==true||x.path!==sp.path||x.profile!==sp.profile||!["PRESENT","ABSENT"].includes(x.state)||x.state==="PRESENT"&&(!x.bytes||!io.allowedDigest(x.contentSha256)||io.digestBytes(x.bytes)!==x.contentSha256)))throw Error("W4_LITERAL_AUTHOR_OBSERVATION");
  return o;
 }
 const as=S.build(storage,A),old=as.loadKeys([key])?.state.rows[key]||null,journal=buildV6WorkspaceAuthorTransactionJournal(S,{...storage,current:io.current},binding,policyPin);
 const currentIntent=i=>io.current()&&i?.isolatedFixtureSeal===b.fixtureSeal&&i.binding===binding&&i.policyPin===policyPin&&i.rowKey===key&&i.path===sp.path&&i.ref===b.ref&&i.repository===b.repository&&i.writerId===b.writerId&&i.route===route&&i.action===action&&i.drive.id===initial.documentId&&(u?eq(i.drive,u.d)&&eq(i.git,u.g)&&eq(i.baseline,u.baseline)&&i.priorOperationKey===u.priorOperationKey:i.drive.version===initial.initialVersion&&i.drive.contentSha256===initial.initialSha256&&i.git.state==="ABSENT"&&i.git.commit===io.baseCommit&&i.baseline===null);
 if(u&&(![1,2].includes(u.index)||!H(u.priorOperationKey)||u.d?.id!==initial.documentId||u.d?.parentId!==initial.parentId||u.baseline?.driveId!==initial.documentId||!io.allowedDigest(u.d.contentSha256)||!io.allowedDigest(u.g?.contentSha256)||createV6WorkspaceCore().decide({drive:u.d,git:u.g,baseline:u.baseline}).action!==action))return out("W4_LITERAL_AUTHOR_UPDATE_SCOPE_REQUIRED");
 const prior=u&&old?.intent?.key===u.priorOperationKey?old:null,row=prior?null:old;
 if(u&&!row){
  const qs=S.build(storage,Q).loadKeys([key]),pk=hash(["AUTHOR_TRANSACTION_PHASE",u.priorOperationKey,"PROMOTED"]),pr=as.loadKeys([pk])?.state.receipts[pk];
  if(!prior||prior.phase!=="PROMOTED"||!eq(pr,prior)||!eq(prior.baselineCandidate,u.baseline)||!eq(qs?.state.rows[key]?.baseline,u.baseline)||!eq(qs?.state.rows[key]?.authorPromotion,prior.promotion))return out("W4_LITERAL_AUTHOR_PREVIOUS_PROMOTION_REVIEW");
 }
 if(row&&!currentIntent(row.intent))return out("W4_LITERAL_AUTHOR_JOURNAL_REVIEW");
 // Separate lane ownership: admission cannot advance a transaction and the
 // author lane cannot silently admit a new operation.
 if(io.lane==="AUTHOR"&&!row)return out("W4_LITERAL_AUTHOR_WAITING_ADMISSION");
 if(io.lane==="ADMISSION"&&row)return out("W4_LITERAL_AUTHOR_ALREADY_ADMITTED",{phase:row.phase});
 if(io.lane!==undefined&&!["AUTHOR","ADMISSION"].includes(io.lane))return out("W4_LITERAL_AUTHOR_SCOPE_REQUIRED");
 function queueIO(o){
  const d=o.d,g=o.g,gitRoot=io.gitRoot(g.commit);if(!sha(gitRoot))throw Error("W4_LITERAL_AUTHOR_GIT_ROOT");
  const revision=u?u.index*2+(eq(clean(d),u.d)&&eq(clean(g),u.g)?1:2):g.state==="ABSENT"?1:2,candidate={kind:g.state==="PRESENT"?"COMPARE_PINNED_BYTES":"DRIVE_NEW_CANDIDATE",path:sp.path,profile:sp.profile,mime:sp.mime,drive:{id:d.id,version:d.version,parentId:d.parentId,name:d.name},git:g.state==="PRESENT"?{blob:g.blob,mode:g.mode,bytes:g.bytes.length}:null,existingParentId:d.parentId},c={binding,policyPin,workspaceRoot:root,gitCommit:g.commit,gitRoot,inventoryRevision:revision,revision,rows:{[key]:candidate}},current=x=>x===c&&io.current();
  return {...storage,now:io.now,catalog:()=>c,catalogManifestPin:x=>x===c?hash(c):null,current,readApproved:current,observe:(x,r)=>{if(x!==c||!eq(r,candidate))throw Error("W4_LITERAL_AUTHOR_CANDIDATE");return observe();},digestBytes:io.digestBytes,classify:()=>({code:"W4_LITERAL_AUTHOR_REVIEW",retry:false}),scopeGrant:()=>null,scopeCurrent:()=>false};
 }
 if(!row){
  const o=observe();if(u?(!eq(clean(o.d),u.d)||!eq(clean(o.g),u.g)):(o.g.state!=="ABSENT"||o.g.commit!==io.baseCommit||o.d.version!==initial.initialVersion||o.d.contentSha256!==initial.initialSha256))return out("W4_LITERAL_AUTHOR_INITIAL_REVIEW");
  const qio=queueIO(o),r=io.meter.measure("QUEUE",()=>runV6WorkspaceQueue(S,qio,1)),qr=S.build(storage,Q).loadKeys([key])?.state.rows[key];
  if(r.status==="WORKSPACE_QUEUE_RECONCILED"||!qr?.lastObservation)return out("W4_LITERAL_AUTHOR_QUEUE_PROGRESS",{step:r.status});
  if(qr.status!=="ACTION_CANDIDATE"||qr.lastObservation.action!==action||!eq(qr.baseline||null,u?.baseline||null)||!eq(qr.lastObservation.drive,clean(o.d))||!eq(qr.lastObservation.git,clean(o.g)))return out("W4_LITERAL_AUTHOR_QUEUE_REVIEW");
  const pr=io.meter.measure("PREVIEW",()=>runV6WorkspaceDispatchPreview(S,qio,1)),p=S.build(storage,P).loadKeys([key])?.state.rows[key];
  if(!p||p.kind!=="PRIVATE_DISPATCH_PLAN_ONLY"||p.route!==(gitWrite?"MAIN_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE")||p.dispatchAllowed!==false||p.scopeMatched!==false||p.grantPin!==null||p.queueObservationDigest!==qr.lastObservation.digest||p.observation?.action!==qr.lastObservation.action||!eq(p.observation.drive,clean(o.d))||!eq(p.observation.git,clean(o.g)))return out("W4_LITERAL_AUTHOR_PREVIEW_REVIEW",{step:pr.status});
  const fresh=observe();if(!eq(clean(fresh.d),clean(o.d))||!eq(clean(fresh.g),clean(o.g)))return out("W4_LITERAL_AUTHOR_ADMISSION_REVIEW");
  const body={schema:1,repository:b.repository,ref:b.ref,writerId:b.writerId,isolatedFixtureSeal:b.fixtureSeal,binding,policyPin,rowKey:key,path:sp.path,profile:sp.profile,mime:sp.mime,route,action,queueFingerprint:qr.fingerprint,observationDigest:qr.lastObservation.digest,planPin:p.planPin,drive:clean(o.d),git:clean(o.g),baseline:u?.baseline||null,...(u?{priorOperationKey:u.priorOperationKey}:{})},intent={...body,key:hash(body)},next={phase:"ADMITTED",intent,productionWritesAuthorized:false,publicationAuthorized:false};
  const admission=v6WorkspaceW4AdmissionRecord(S,io.digest,intent,qr,p),admissionKey=hash(["W4A_ADMISSION_SNAPSHOT",intent.key]);
  if(!admission)return out("W4_LITERAL_AUTHOR_ADMISSION_EVIDENCE_REVIEW");
  io.meter.measure("ADMIT",()=>{if(!prior)return as.transaction(null,()=>({schema:1,scope:A,binding,policyPin,revision:0,rows:{[key]:next},receipts:{[admissionKey]:admission}}));const archive=hash(["AUTHOR_ADMISSION_HISTORY",prior.intent.key]),h=as.loadKeys([key,archive,admissionKey]);as.transactionKeys(h.state.revision,[key,archive,admissionKey],x=>{if(!eq(x.rows[key],prior)||x.receipts[archive]&&!eq(x.receipts[archive],prior)||x.receipts[admissionKey])throw Error("W4_LITERAL_AUTHOR_ADMISSION_CAS");x.receipts[archive]=prior;x.receipts[admissionKey]=admission;x.rows[key]=next;x.revision++;return x;});});const admitted=as.loadKeys([key,admissionKey]).state;if(!eq(admitted.rows[key],next)||!eq(admitted.receipts[admissionKey],admission))throw Error("W4_LITERAL_AUTHOR_ADMISSION_READBACK");
  return out("W4_LITERAL_AUTHOR_ADMITTED",{phase:"ADMITTED"});
 }
 const i=row.intent,op={key:i.key,path:i.path,direction:gitWrite?"D2G":"G2D",action:i.action,source:gitWrite?i.drive:i.git,destination:gitWrite?i.git:i.drive},samePair=o=>eq(clean(o.d),i.drive)&&eq(clean(o.g),i.git),checkedProof=p=>{const {sha256,...body}=p||{};return H(sha256)&&sha256===hash(body)&&p.operationKey===i.key&&p.capability===cap&&eq(p.expectedDestination,op.destination);};
 const pendingCurrent=()=>{const p=journal.read(key);return currentIntent(i)&&p?.phase==="PENDING"&&eq(p.intent,i)&&checkedProof(p.preflight);};
 const writer=gitWrite?createV6WorkspaceGitWriter({...io.gitWriter,allowedPath:p=>p===sp.path,patch:(path,body)=>{if(!pendingCurrent()||!samePair(observe()))throw Error("W4_LITERAL_AUTHOR_REF_PRECONDITION");return io.gitWriter.patch(path,body);}},b):null;
 function docsWriter(terminal=false){
  const receipt=t=>as.loadKeys([hash(["AUTHOR_PROVIDER_RESPONSE",i.key,t])])?.state.receipts[hash(["AUTHOR_PROVIDER_RESPONSE",i.key,t])]||null;
  const receipts=terminal?{readResponse:k=>k===i.key?receipt("DOCS_RESPONSE"):null,readDispatch:k=>k===i.key?receipt("DOCS_DISPATCH"):null,recordDispatch:()=>{throw Error("W4_LITERAL_AUTHOR_TERMINAL_WRITE");}}:journal.operationReceipts(i);
  const send=(id,body)=>{const transport=io.docsWriter,dispatch=transport.prepareBatchUpdate?transport.prepareBatchUpdate(id,body):()=>transport.batchUpdate(id,body);return ()=>{if(!pendingCurrent()||!samePair(observe()))throw Error("W4_LITERAL_AUTHOR_DOC_PRECONDITION");return dispatch();};};
  return createV6WorkspaceDocsWriter({...io.docsWriter,...receipts,prepareBatchUpdate:send,readDrive:()=>observe().d,digestBytes:io.digestBytes,digestText:io.digest,checkIsolation:()=>currentIntent(i),currentDrive:d=>io.docsWriter.currentDrive(d,sp),nativePreservationWitness:io.nativeWitness,staged:true},b);
 }
 function preflight(j,prior){
  if(!currentIntent(j)||!eq(j,i))return null;const o=observe();if(!samePair(o))return null;
  let body={operationKey:i.key,capability:cap,expectedDestination:op.destination};
  if(gitWrite){if(!writer.supportsAtomicCAS(op))return null;body={...body,sourceSha256:i.drive.contentSha256,expectedBlob:io.gitWriter.git.gitBlob(o.d.bytes),byteLength:o.d.bytes.length};}
  else{const nativePatch=docsWriter().prepare(op,sp,o.g.bytes);if(!nativePatch)return null;body.nativePatch=nativePatch;}
  const p={...body,sha256:hash(body)};
  if(prior&&!eq(p,prior))return null;
  if(journal.read(key)?.phase==="PREPARED")io.reserve();
  return p;
 }
 function verify(j,p,terminal=false){
  if(!currentIntent(j)||!eq(j,i)||!checkedProof(p))return null;const o=observe(),d=clean(o.d),g=clean(o.g);let evidence,destination;
  if(gitWrite){if(!eq(d,i.drive)||g.blob!==p.expectedBlob||o.g.bytes?.length!==p.byteLength)return null;evidence=writer.verifyDispatch(op,g);destination=g;}
  else{if(!eq(g,i.git)||d.id!==i.drive.id||d.parentId!==i.drive.parentId||d.version===i.drive.version||d.contentSha256!==i.git.contentSha256)return null;evidence=docsWriter(terminal).verifyDispatch({...op,nativePatch:p.nativePatch},d);destination=d;}
  if(!evidence?.verified||evidence.operationKey!==i.key)return null;
  const fresh=observe();if(!eq(clean(fresh.d),d)||!eq(clean(fresh.g),g)||!currentIntent(i))return null;
  const body={verified:true,operationKey:i.key,capability:cap,destination,providerEvidence:evidence};return {...body,receiptSha256:hash(body)};
 }
 function dispatch(j,p){
  if(!eq(j,i)||!checkedProof(p)||!eq(preflight(j,p),p)||!pendingCurrent())throw Error("W4_LITERAL_AUTHOR_PENDING_REQUIRED");
  const o=observe();if(!samePair(o)||!currentIntent(i))throw Error("W4_LITERAL_AUTHOR_DISPATCH_CHANGED");
  if(gitWrite)writer.dispatch(op,o.d.bytes);else docsWriter().dispatch({...op,nativePatch:p.nativePatch},sp,o.g.bytes);
 }
 function archived(j){return gitWrite?io.nativeWitness(sp,j.drive):io.archivedNativeWitness?.(sp,j.drive,row.preservation?.nativeEvidenceSha256);}
 if(row.phase==="ADMITTED"){
  const o=observe();if(!eq(clean(o.d),i.drive)||!eq(clean(o.g),i.git))return out("W4_LITERAL_AUTHOR_PREPARATION_CHANGED_REVIEW");
  const w=io.prepareNative(o.d);
  if(w?.status!=="WORKSPACE_FIXTURE_READY_TO_EXCHANGE")return out("W4_LITERAL_AUTHOR_NATIVE_PREPARATION",{step:w?.status});
 }
 if(["ADMITTED","PREPARED","PENDING"].includes(row.phase)){
  return journal.lock(()=>{
   const versions=createV6WorkspacePrivateVersions(S,io.privateIO,io.privateBinding,journal.versionReceipts(i)),preservation=createV6WorkspaceAuthorPreservation(S,{current:currentIntent,readDrive:()=>observe().d,readGit:()=>observe().g,digest:io.digest,nativePreservationWitness:io.nativeWitness,verifyArchivedNative:archived},versions),provider={repository:b.repository,ref:b.ref,capability:cap,preflight,verify,dispatch};
   const r=advanceV6WorkspaceIsolatedLiteralTransaction(S,{...journal,lock:fn=>fn(),digest:io.digest,isolationCurrent:currentIntent,observe:()=>{const o=observe();return {drive:clean(o.d),git:clean(o.g)};},...preservation,provider},key,b);
   return out(r.status,{phase:journal.read(key).phase});
  });
 }
 // Isolated promotion of the verified common representation. The actual
 // queue is caught up first; its immutable marker settles before the shared
 // author journal. Production admission/promotion remains separate.
 if(!["READBACK","PROMOTED"].includes(row.phase))return out("W4_LITERAL_AUTHOR_TERMINAL_REVIEW",{phase:row.phase});
 const o=observe(),p=verify(i,row.preflight,true),baseline=row.baselineCandidate,expected={verified:true,driveId:o.d.id,driveVersion:o.d.version,path:sp.path,profile:sp.profile,contentSha256:o.d.contentSha256,gitBlob:o.g.blob};
 if(!p||!eq(p,row.proof)||!eq(baseline,expected)||o.d.contentSha256!==o.g.contentSha256)return out("W4_LITERAL_AUTHOR_READBACK_REVIEW");
 const qio=queueIO(o),q=io.meter.measure("QUEUE",()=>runV6WorkspaceQueue(S,qio,1));
 if(q.status==="WORKSPACE_QUEUE_RECONCILED")return out("W4_LITERAL_AUTHOR_PROMOTION_PROGRESS",{phase:row.phase});
 const qs=S.build(storage,Q),z=qs.loadKeys([key]),qr=z?.state.rows[key],marker={operationKey:i.key,readbackReceiptKey:hash(["AUTHOR_TRANSACTION_PHASE",i.key,"READBACK"]),baseline,mode:"PRIVATE_ISOLATED_AUTHOR_READBACK_PROMOTION"};
 const phaseKeys=["PREPARED","PENDING","READBACK",...(row.phase==="PROMOTED"?["PROMOTED"]:[])].map(phase=>hash(["AUTHOR_TRANSACTION_PHASE",i.key,phase])),historical=as.loadKeys([key,...phaseKeys])?.state;
 if(!historical||!phaseKeys.every((k,n)=>historical.receipts[k]?.phase===["PREPARED","PENDING","READBACK","PROMOTED"][n]&&eq(historical.receipts[k].intent,i))||!eq(historical.receipts[marker.readbackReceiptKey],row.phase==="READBACK"?row:Object.fromEntries(Object.entries({...row,phase:"READBACK"}).filter(([k])=>k!=="promotion"))))return out("W4_LITERAL_AUTHOR_PHASE_RECEIPT_REVIEW");
 if(row.phase==="READBACK"){
  if(!qr||!eq(qr.candidate,qio.catalog().rows[key])||qr.scopeReviewRequired||qr.identityReviewRequired)return out("W4_LITERAL_AUTHOR_PROMOTION_REVIEW");
  if(!qr.authorPromotion||!eq(qr.authorPromotion,marker)){
   if(!eq(qr.baseline||null,i.baseline)||(!u?!!qr.authorPromotion:qr.authorPromotion?.operationKey!==u.priorOperationKey||!eq(qr.authorPromotion.baseline,i.baseline)))return out("W4_LITERAL_AUTHOR_PROMOTION_REVIEW");
   const n=v6WorkspaceQueueObservation(S,qio,qio.catalog(),{...qr,baseline},o);if(n.status!=="REPRESENTATION_EQUAL"||!eq(n.baseline,baseline))return out("W4_LITERAL_AUTHOR_PROMOTION_REVIEW");
   io.meter.measure("PROMOTION",()=>qs.transactionKeys(z.state.revision,[key],x=>{if(!eq(x.rows[key],qr))throw Error("W4_LITERAL_AUTHOR_PROMOTION_CAS");x.rows[key]={...n,authorPromotion:marker};x.revision++;return x;}));
  }
  const after=qs.loadKeys([key]).state.rows[key];if(!eq(after.baseline,baseline)||!eq(after.authorPromotion,marker))return out("W4_LITERAL_AUTHOR_PROMOTION_REVIEW");
  io.meter.measure("PROMOTION",()=>journal.lock(()=>journal.write(key,row,{...row,phase:"PROMOTED",promotion:marker})));
  return out("W4_LITERAL_AUTHOR_PROMOTION_RECORDED",{phase:"PROMOTED"});
 }
 if(!eq(row.promotion,marker)||!eq(qr?.baseline,baseline)||!eq(qr?.authorPromotion,marker))return out("W4_LITERAL_AUTHOR_PROMOTION_REVIEW");
 const preserved=storage.lock(()=>{const versions=createV6WorkspacePrivateVersions(S,io.privateIO,io.privateBinding,{get:k=>as.loadKeys([k])?.state.receipts[k]||null,put:()=>{throw Error("W4_LITERAL_AUTHOR_TERMINAL_WRITE");}}),p=createV6WorkspaceAuthorPreservation(S,{current:currentIntent,digest:io.digest,verifyArchivedNative:archived},versions);return p.verifyPreserved(i);});
 if(!eq(preserved,row.preservation))return out("W4_LITERAL_AUTHOR_PRESERVATION_REVIEW");
 io.onTerminal?.({operationKey:i.key,baseline,snapshot:{d:clean(o.d),g:clean(o.g)}});
 return out("W4_LITERAL_AUTHOR_WITNESS_VERIFIED",{phase:"PROMOTED",isolatedCapability:cap,phases:["PREPARED","PENDING","READBACK","PROMOTED"],productionPromotionVerified:false});
}

// Continue the exact promoted W4A fixture without resetting its journal.
// The previous terminal proof is captured privately; only the sealed
// synthetic actor edits one side at a time. All subsequent operations use
// the real queue/preview and the same author transaction/receipt store.
function runV6WorkspaceIsolatedAuthorUpdates(S,io){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),hash=x=>io.digest(C(x)),H=x=>/^[a-f0-9]{64}$/.test(x||""),clean=v6WorkspaceCleanObservation,out=(status,extra={})=>({status,overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,publicationAuthorized:false,activated:false,...extra}),pin=hash(["W4A_EXISTING_UPDATES_V1",io.binding,io.spec,io.initial,io.baseCommit]);
 if(!io.current()||!["AUTHOR","ADMISSION"].includes(io.lane)||!io.actor||v6WorkspaceFixtureInitialIndex(io.initial?.initialSha256,io.digest)<0)return out("W4_LITERAL_AUTHOR_UPDATE_SCOPE_REQUIRED");
 let s=io.readProgress();
 const save=n=>{const next={...n,seal:hash(n)};if(!io.current()||!eq(io.readProgress(),s))throw Error("W4_LITERAL_AUTHOR_PROGRESS_CAS");io.writeProgress(next);if(!eq(io.readProgress(),next))throw Error("W4_LITERAL_AUTHOR_PROGRESS_READBACK");s=next;};
 const body=()=>Object.fromEntries(Object.entries(s).filter(([k])=>k!=="seal")),snapshot=o=>({d:clean(o.d),g:clean(o.g)});
 if(!s){
  if(io.lane!=="AUTHOR")return out("W4_LITERAL_AUTHOR_WAITING_PREVIOUS");
  let proof=null;const r=runV6WorkspaceIsolatedLiteralAuthor(S,{...io,onTerminal:x=>{proof=x;}});
  if(r.status!=="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"||!proof)return out("W4_LITERAL_AUTHOR_PREVIOUS_PROMOTION_REVIEW",{step:r.status});
  save({schema:1,pin,stage:0,expected:proof.snapshot,baseline:proof.baseline,priorOperationKey:proof.operationKey,pending:null,completed:[]});return out("W4_LITERAL_AUTHOR_UPDATES_PINNED");
 }
 if(s.schema!==1||s.pin!==pin||s.seal!==hash(body())||!Number.isSafeInteger(s.stage)||s.stage<0||s.stage>4||!Array.isArray(s.completed)||s.completed.length!==Math.floor(s.stage/2)||!H(s.priorOperationKey)||s.expected?.d?.id!==io.initial.documentId||s.baseline?.driveId!==io.initial.documentId)return out("W4_LITERAL_AUTHOR_UPDATE_PROGRESS_REVIEW");
 if(s.stage===4){
  if(io.lane!=="AUTHOR")return out("W4_LITERAL_AUTHOR_WAITING_FINAL_REVIEW");
  let proof=null;const last=s.completed[1],r=runV6WorkspaceIsolatedLiteralAuthor(S,{...io,update:last?.input,onTerminal:x=>{proof=x;}});
  if(r.status!=="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"||!proof||!eq(proof.snapshot,s.expected)||!eq(proof.baseline,s.baseline)||proof.operationKey!==s.priorOperationKey||!eq(snapshot(io.observe()),s.expected))return out("W4_LITERAL_AUTHOR_UPDATE_FINAL_REVIEW");
  return out("W4_LITERAL_AUTHOR_UPDATES_VERIFIED",{phase:"PROMOTED",updates:["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"],sameDocument:true,productionCASVerified:false,productionPromotionVerified:false,unifiedProductionTransportVerified:false,unifiedWheelVerified:false});
 }
 const index=Math.floor(s.stage/2)+1;
 if(s.stage%2===0){
  if(io.lane!=="AUTHOR")return out("W4_LITERAL_AUTHOR_WAITING_ACTOR");
  const side=index===1?"DRIVE":"GIT",text=v6WorkspaceFixtureTextAt(io.initial.initialSha256,io.digest,index),target=io.digest(text),k=hash(["W4A_EXISTING_EDIT",pin,s.stage,s.expected,target]),o=io.observe(),now=snapshot(o);
  if(!s.pending){
   if(!eq(now,s.expected)||now.d.contentSha256!==s.baseline.contentSha256||now.g.contentSha256!==s.baseline.contentSha256)return out("W4_LITERAL_AUTHOR_ACTOR_PRECONDITION_REVIEW");
   const plan=io.actor.plan(side,{...o,row:null},text,k);
   if(plan?.key!==k||plan.side!==side||plan.sha256!==target)return out("W4_LITERAL_AUTHOR_ACTOR_PLAN_REVIEW");
   const send=io.actor.prepareDispatch(plan,{...s.expected,rowHash:hash(null)},text);io.actor.reserve(side);save({...body(),pending:{plan,response:null}});
   const response=send();save({...body(),pending:{plan,response}});return out("W4_LITERAL_AUTHOR_ACTOR_DISPATCHED");
  }
  const plan=s.pending.plan,changed=side==="DRIVE"?now.d:now.g,previous=side==="DRIVE"?s.expected.d:s.expected.g,unchanged=side==="DRIVE"?eq(now.g,s.expected.g):eq(now.d,s.expected.d);
  if(plan?.key!==k||plan.side!==side||plan.sha256!==target||!unchanged||changed.contentSha256!==target||(side==="DRIVE"?changed.id!==previous.id||changed.version===previous.version:changed.commit===previous.commit)||!io.actor.verify(plan,o,s.pending.response))return out("W4_LITERAL_AUTHOR_ACTOR_UNCERTAIN_REVIEW");
  if(!v6WorkspaceW4SaveActorRecord(S,io,s,index,s.expected,now,plan,s.pending.response))return out("W4_LITERAL_AUTHOR_ACTOR_HISTORY_REVIEW");
  save({...body(),stage:s.stage+1,expected:now,pending:null});return out("W4_LITERAL_AUTHOR_ACTOR_VERIFIED");
 }
 if(s.pending)return out("W4_LITERAL_AUTHOR_UPDATE_PROGRESS_REVIEW");
 const input={index,d:s.expected.d,g:s.expected.g,baseline:s.baseline,priorOperationKey:s.priorOperationKey};let proof=null;
 const r=runV6WorkspaceIsolatedLiteralAuthor(S,{...io,update:input,onTerminal:x=>{proof=x;}});
 if(r.status!=="W4_LITERAL_AUTHOR_WITNESS_VERIFIED"||!proof)return r;
 if(io.lane!=="AUTHOR"||proof.snapshot.d.id!==io.initial.documentId||proof.operationKey===s.priorOperationKey||proof.baseline.contentSha256!==proof.snapshot.d.contentSha256||proof.baseline.contentSha256!==proof.snapshot.g.contentSha256)return out("W4_LITERAL_AUTHOR_UPDATE_PROOF_REVIEW");
 save({...body(),stage:s.stage+1,expected:proof.snapshot,baseline:proof.baseline,priorOperationKey:proof.operationKey,completed:[...s.completed,{input,operationKey:proof.operationKey}]});return out("W4_LITERAL_AUTHOR_UPDATE_RECORDED",{updatesCompleted:s.completed.length});
}


// The last author update is immutable during this navigation pass. A sealed
// final progress record is a prerequisite, never a production authorization.
function v6WorkspaceW4FinalReviewPin(S,digest,p,b,sp,initial,base,wheelPin){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),sha=x=>/^[a-f0-9]{40}$/.test(x||"");
 if(!p||p.schema!==1||p.stage!==4||p.pending!==null||!Array.isArray(p.completed)||p.completed.length!==2||!H(p.priorOperationKey)||!H(wheelPin)||!H(p.seal)||p.pin!==digest(C(["W4A_EXISTING_UPDATES_V1",b,sp,initial,base])))return null;
 const body=Object.fromEntries(Object.entries(p).filter(([k])=>k!=="seal"));
 if(digest(C(body))!==p.seal||p.completed[1]?.operationKey!==p.priorOperationKey)return null;
 const d=p.expected?.d,g=p.expected?.g;
 if(d?.state!=="PRESENT"||g?.state!=="PRESENT"||d.id!==initial.documentId||d.parentId!==initial.parentId||!/^\d{1,40}$/.test(d.version||"")||!sha(g.commit)||!sha(g.blob)||!H(d.contentSha256)||g.contentSha256!==d.contentSha256)return null;
 const baseline={verified:true,driveId:d.id,driveVersion:d.version,path:sp.path,profile:sp.profile,contentSha256:d.contentSha256,gitBlob:g.blob};
 return C(p.baseline)===C(baseline)?digest(C(["W4A_FINAL_WHEEL_REVIEW_V1",wheelPin,p.seal])):null;
}
// This is a resumable navigation receipt, not an independent live W4 gate.
// Each lane's authoritative evidence remains in its private provider journal.
// Only an actually settled terminal child on the unchanged final snapshot
// may advance this cursor; old metadata generations and telemetry do not count.
function v6WorkspaceW4SettledReview(S,io,r){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),statuses={AUTHOR:"W4_LITERAL_AUTHOR_UPDATES_VERIFIED",ADMISSION:"W4_LITERAL_AUTHOR_WAITING_FINAL_REVIEW",METADATA:"W4_LITERAL_METADATA_WITNESS_VERIFIED",DISCOVERY:"W4_LITERAL_DISCOVERY_WITNESS_VERIFIED",READING:"W4_LITERAL_READING_WITNESS_VERIFIED",FOLDER:"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",EXCEPTION:"W4_LITERAL_EXCEPTION_WITNESS_VERIFIED"},lanes=Object.keys(statuses);
 const out=(status,completed=[])=>({status,overall:"PARTIAL",liveW4Passed:false,productionWritesAuthorized:false,publicationAuthorized:false,activated:false,unifiedWheelVerified:false,unifiedProductionTransportVerified:false,scopedReviewOnly:true,completedLanes:completed.length,totalLanes:lanes.length,wheelStatus:r?.wheelStatus||null,wheelLane:r?.wheelLane||null,wheelChildStatus:r?.wheelChildStatus||null});
 if(!H(io.pin)||!io.current())return out("W4_LITERAL_WHEEL_REVIEW_SCOPE_REQUIRED");
 const prior=io.read(),body=prior&&{schema:1,pin:io.pin,completed:prior.completed};
 if(prior&&(prior.schema!==1||prior.pin!==io.pin||!Array.isArray(prior.completed)||prior.completed.length>lanes.length||new Set(prior.completed).size!==prior.completed.length||prior.completed.some(k=>!lanes.includes(k))||prior.seal!==io.digest(C(body))))return out("W4_LITERAL_WHEEL_REVIEW_CURSOR_REVIEW");
 const done=prior?.completed||[],lane=r?.wheelLane;
 if(!lanes.includes(lane)||r.status!==statuses[lane]||r.wheelStatus!=="UNIFIED_RUNTIME_STEP_RECORDED"||r.isolatedWheelStepRecorded!==true||r.reviewSnapshotVerified!==true||r.liveW4Passed!==false||r.productionWritesAuthorized!==false||r.unifiedWheelVerified!==false||r.unifiedProductionTransportVerified!==false||r.activated!==false)return out("W4_LITERAL_WHEEL_REVIEW_STEP",done);
 if(lane==="AUTHOR"&&(r.phase!=="PROMOTED"||r.sameDocument!==true||C(r.updates||null)!==C(["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"]))||lane==="FOLDER"&&(r.folders!==8||r.fileCandidates!==3||r.syntheticOnly!==true)||lane==="READING"&&(r.authority!=="DERIVED_ONLY"||r.renderVerified!==false)||lane==="EXCEPTION"&&(r.classified!==4||r.fullInventoryVerified!==false)||lane==="METADATA"&&(r.driveRows!==4||r.fullInventoryVerified!==false)||lane==="DISCOVERY"&&(r.paired!==1||r.fullInventoryVerified!==false))return out("W4_LITERAL_WHEEL_REVIEW_STEP",done);
 const next=lanes.filter(k=>done.includes(k)||k===lane);
 if(next.length!==done.length){
  const value={schema:1,pin:io.pin,completed:next},sealed={...value,seal:io.digest(C(value))};
  if(!io.current())return out("W4_LITERAL_WHEEL_REVIEW_SCOPE_REQUIRED",done);
  io.save(sealed);if(C(io.read())!==C(sealed))throw Error("W4_LITERAL_WHEEL_REVIEW_READBACK");
 }
 return out(next.length===lanes.length?"W4_LITERAL_WHEEL_SCOPED_REVIEW_VERIFIED":"W4_LITERAL_WHEEL_REVIEW_STEP",next);
}
function testV6WorkspaceW4SettledReview(S){
 const C=S.canonical,digest=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},tests=[];
 const b={ref:"validation/novel-v6-workspace-w4a-test"},sp={path:"小說/測試/test.txt",profile:"DOC_TEXT_V1"},initial={documentId:"doc",parentId:"parent"},base="a".repeat(40),wp=digest("wheel"),op=digest("operation"),d={state:"PRESENT",id:"doc",parentId:"parent",version:"3",contentSha256:digest("body")},g={state:"PRESENT",commit:"b".repeat(40),blob:"c".repeat(40),contentSha256:d.contentSha256};
 const p={schema:1,pin:digest(C(["W4A_EXISTING_UPDATES_V1",b,sp,initial,base])),stage:4,expected:{d,g},baseline:{verified:true,driveId:d.id,driveVersion:d.version,path:sp.path,profile:sp.profile,contentSha256:d.contentSha256,gitBlob:g.blob},priorOperationKey:op,pending:null,completed:[{}, {operationKey:op}]};p.seal=digest(C(p));
 const pin=v6WorkspaceW4FinalReviewPin(S,digest,p,b,sp,initial,base,wp);ok("final review pin requires sealed completed immutable author state",!!pin&&!v6WorkspaceW4FinalReviewPin(S,digest,{...p,stage:3},b,sp,initial,base,wp)&&!v6WorkspaceW4FinalReviewPin(S,digest,{...p,expected:{d:{...d,version:"4"},g}},b,sp,initial,base,wp));
 let state=null,writes=0,current=true;const io={pin,digest,current:()=>current,read:()=>state,save:x=>{state=x;writes++;}};
 const r=(lane,status,extra={})=>({wheelLane:lane,status,wheelStatus:"UNIFIED_RUNTIME_STEP_RECORDED",isolatedWheelStepRecorded:true,reviewSnapshotVerified:true,liveW4Passed:false,productionWritesAuthorized:false,unifiedWheelVerified:false,unifiedProductionTransportVerified:false,activated:false,...extra}),run=x=>v6WorkspaceW4SettledReview(S,io,x);
 const m=r("METADATA","W4_LITERAL_METADATA_WITNESS_VERIFIED",{driveRows:4,fullInventoryVerified:false});
 ok("unsettled child cannot advance",run({...m,isolatedWheelStepRecorded:false}).completedLanes===0&&writes===0);
 ok("stale source cannot advance",run({...m,reviewSnapshotVerified:false}).completedLanes===0&&writes===0);
 ok("settled metadata advances once",run(m).completedLanes===1&&run(m).completedLanes===1&&writes===1);
 ok("folder progress cannot count as full folder",run(r("FOLDER","WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",{folders:7,fileCandidates:3,syntheticOnly:true})).completedLanes===1);
 for(const x of [r("AUTHOR","W4_LITERAL_AUTHOR_UPDATES_VERIFIED",{phase:"PROMOTED",sameDocument:true,updates:["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"]}),r("ADMISSION","W4_LITERAL_AUTHOR_WAITING_FINAL_REVIEW"),r("DISCOVERY","W4_LITERAL_DISCOVERY_WITNESS_VERIFIED",{paired:1,fullInventoryVerified:false}),r("READING","W4_LITERAL_READING_WITNESS_VERIFIED",{authority:"DERIVED_ONLY",renderVerified:false}),r("EXCEPTION","W4_LITERAL_EXCEPTION_WITNESS_VERIFIED",{classified:4,fullInventoryVerified:false})])run(x);
 ok("all remaining lanes still require completed folder",state.completed.length===6);
 const folder=r("FOLDER","WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",{folders:8,fileCandidates:3,syntheticOnly:true}),last=run(folder);
 ok("all seven exact settled scoped receipts only",last.status==="W4_LITERAL_WHEEL_SCOPED_REVIEW_VERIFIED"&&last.completedLanes===7&&last.liveW4Passed===false&&last.unifiedWheelVerified===false&&writes===7);
 current=false;ok("revocation holds even after complete",run(folder).status==="W4_LITERAL_WHEEL_REVIEW_SCOPE_REQUIRED");current=true;
 state={...state,pin:digest("other")};ok("changed final pin cannot reset existing navigation",run(folder).status==="W4_LITERAL_WHEEL_REVIEW_CURSOR_REVIEW"&&writes===7);
 return tests;
}


function testV6WorkspaceW4AuthorHistory(S){return v6WorkspaceW4AuthorHistoryTests_(S,null,null,"writer");}
function v6WorkspaceW4AuthorHistoryTests_(S,capture,digestOverride,writer,blobOidOverride=null,archiveFixture=null){
 const C=S.canonical,digest=digestOverride|| (t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);}),hash=x=>digest(C(x)),clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>C(a)===C(b),ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},tests=[];
 const b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,ref:"validation/novel-v6-workspace-w4a-test",writerId:writer,rootId:"workspace",fixtureSeal:digest("fixture")},sp={path:"小說/測試/V6-fixture-w4a-test.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},root={myDriveId:"root",workspaceId:"workspace",writeRootId:"write"},base="a".repeat(40),wp=digest("wheel"),texts=v6WorkspaceFixtureTexts(),ds=[0,2,4].map(n=>digest(texts[n])),initial={documentId:"doc",parentId:"parent",initialVersion:"1",initialSha256:ds[0]},pin=hash(["W4A_LITERAL_V1",b,sp,root,initial,base]),binding=hash(["W4A_BINDING",pin]),policyPin=hash(["W4A_POLICY",pin]),key=hash(["PATH",sp.path,null,null]),ns="v6_w4a_"+pin+"_author",A="v6_workspace_author_writer";
 const d=(n,v)=>({state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,id:"doc",parentId:"parent",name:"fixture",version:String(v),contentSha256:ds[n]}),g=(n,c)=>({state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,commit:c.repeat(40),blob:blobOidOverride?blobOidOverride(texts[[0,2,4][n]]):["1","2","3"][n].repeat(40),mode:"100644",contentSha256:ds[n]}),ga={state:"ABSENT",verified:true,path:sp.path,profile:sp.profile,commit:base};
 const transfer={writerId:writer,rootId:root.myDriveId,folderId:"versions",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024*1024},prewriteObjects=[];
 const before=[{d:d(0,1),g:ga},{d:d(1,2),g:g(0,"b")},{d:d(1,2),g:g(2,"d")}],after=[{d:d(0,1),g:g(0,"b")},{d:d(1,2),g:g(1,"c")},{d:d(2,3),g:g(2,"d")}],nativeFixture=typeof archiveFixture==="function"?archiveFixture({binding:b,root,sp,transfer,before:clone(before),after:clone(after),texts:clone(texts)}):null,actions=["D2G_CREATE_CANDIDATE","D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"],baseline=x=>({verified:true,driveId:x.d.id,driveVersion:x.d.version,path:sp.path,profile:sp.profile,contentSha256:x.d.contentSha256,gitBlob:x.g.blob}),sealed=(v,k)=>({...v,[k]:hash(v)}),rows=[],receipts={},phaseKey=(op,t)=>hash(["AUTHOR_TRANSACTION_PHASE",op,t]),admitKey=op=>hash(["W4A_ADMISSION_SNAPSHOT",op]),archiveKey=op=>hash(["AUTHOR_ADMISSION_HISTORY",op]),providerKey=(op,t)=>hash(["AUTHOR_PROVIDER_RESPONSE",op,t]);
 for(let n=0;n<3;n++){
  const x=before[n],y=after[n],gitWrite=n<2,cap=gitWrite?"ISOLATED_GIT_FAST_FORWARD":"DOC_REQUIRED_REVISION_CAS",bl=n?baseline(after[n-1]):null,candidate={kind:n?"COMPARE_PINNED_BYTES":"DRIVE_NEW_CANDIDATE",path:sp.path,profile:sp.profile,mime:sp.mime,drive:{id:x.d.id,version:x.d.version,parentId:x.d.parentId,name:x.d.name},git:n?{blob:x.g.blob,mode:x.g.mode,bytes:texts[[0,2,4][ds.indexOf(x.g.contentSha256)]].length}:null,existingParentId:x.d.parentId},ob={drive:x.d,git:x.g,catalogRevision:n*2+1,policyPin,scope:"PRIVATE_REPRESENTATION_ONLY"},z={...ob,digest:hash(ob),action:actions[n],nativePreservationRequired:true,productionWritesAuthorized:false},q={key,path:sp.path,status:"ACTION_CANDIDATE",candidate,baseline:bl,fingerprint:hash([policyPin,candidate]),lastObservation:z},p={kind:"PRIVATE_DISPATCH_PLAN_ONLY",route:gitWrite?"MAIN_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE",path:sp.path,profile:sp.profile,planPin:hash([binding,policyPin,q.fingerprint,z.digest,bl,null]),fingerprint:q.fingerprint,queueObservationDigest:z.digest,baseline:bl,observation:{drive:x.d,git:x.g,digest:z.digest,action:z.action,catalogRevision:z.catalogRevision},grantPin:null,scopeMatched:false,dispatchAllowed:false,publicationAuthorized:false,productionWritesAuthorized:false};
  const i=sealed({schema:1,repository:b.repository,ref:b.ref,writerId:b.writerId,isolatedFixtureSeal:b.fixtureSeal,binding,policyPin,rowKey:key,path:sp.path,profile:sp.profile,mime:sp.mime,route:gitWrite?"ISOLATED_GIT_WRITE_CANDIDATE":"NATIVE_UPDATE_CANDIDATE",action:actions[n],queueFingerprint:q.fingerprint,observationDigest:z.digest,planPin:p.planPin,drive:x.d,git:x.g,baseline:bl,...(n?{priorOperationKey:rows[n-1].intent.key}:{})},"key"),op=i.key,w=sealed({verified:true,operationKey:op,driveSha256:x.d.contentSha256,gitSha256:x.g.contentSha256||null,nativeEvidenceSha256:nativeFixture?nativeFixture.evidenceSha256[n]:digest("native"+n),refs:(n?["DRIVE","GIT"]:["DRIVE"]).map(side=>{const o=side==="DRIVE"?x.d:x.g;return {side,key:hash(["WORKSPACE_PREWRITE_VERSION",op,side,sp.path,sp.profile,o.contentSha256]),sha256:o.contentSha256,version:"1"};})},"receiptSha256"),pre=sealed({operationKey:op,capability:cap,expectedDestination:gitWrite?x.g:x.d,...(gitWrite?{sourceSha256:x.d.contentSha256,expectedBlob:y.g.blob,byteLength:texts[[0,2,4][ds.indexOf(x.d.contentSha256)]].length}:{nativePatch:{documentId:"doc",revisionId:"r2",patchSha256:nativeFixture?nativeFixture.nativePatchSha256:digest("patch"),evidenceSha256:w.nativeEvidenceSha256}})},"sha256"),proof=sealed({verified:true,operationKey:op,capability:cap,destination:gitWrite?y.g:y.d,providerEvidence:{verified:true,operationKey:op,...(gitWrite?{commit:y.g.commit}:{})}},"receiptSha256"),prepared={intent:i,productionWritesAuthorized:false,publicationAuthorized:false,phase:"PREPARED",preservation:w,preflight:pre},pending={...prepared,phase:"PENDING"},readback={...pending,phase:"READBACK",proof,baselineCandidate:baseline(y)},r={...readback,phase:"PROMOTED",promotion:{operationKey:op,readbackReceiptKey:phaseKey(op,"READBACK"),baseline:baseline(y),mode:"PRIVATE_ISOLATED_AUTHOR_READBACK_PROMOTION"}};
  const ad=v6WorkspaceW4AdmissionRecord(S,digest,i,q,p);if(!ad)throw Error("fixture admission failed");receipts[admitKey(op)]=ad;for(const v of [prepared,pending,readback,r])receipts[phaseKey(op,v.phase)]=v;
  if(n<2)receipts[archiveKey(op)]=r;
  else{receipts[providerKey(op,"DOCS_RESPONSE")]={key:op,documentId:"doc",previousRevisionId:"r2",revisionId:"r3",sha256:x.g.contentSha256,patchSha256:pre.nativePatch.patchSha256};receipts[providerKey(op,"DOCS_DISPATCH")]={key:op,documentId:"doc",revisionId:"r3",version:y.d.version,sha256:x.g.contentSha256,patchSha256:pre.nativePatch.patchSha256};}
  for(const ref of w.refs){const o=ref.side==="DRIVE"?x.d:x.g,text=texts.find(t=>digest(t)===o.contentSha256),objectId="prewrite"+prewriteObjects.length,receipt={key:ref.key,operationKey:op,side:ref.side,path:sp.path,profile:sp.profile,name:"V6_WORKSPACE_VERSION_"+ref.key,mime:"application/octet-stream",sha256:ref.sha256,bytes:text.length,objectId,status:"PRIVATE_VERIFIED",version:ref.version};receipts[ref.key]=receipt;prewriteObjects.push({receipt,text});}
  rows.push(r);
 }
 const progress=sealed({schema:1,pin:hash(["W4A_EXISTING_UPDATES_V1",b,sp,initial,base]),stage:4,expected:after[2],baseline:baseline(after[2]),priorOperationKey:rows[2].intent.key,pending:null,completed:[1,2].map(n=>({input:{index:n,d:before[n].d,g:before[n].g,baseline:baseline(after[n-1]),priorOperationKey:rows[n-1].intent.key},operationKey:rows[n].intent.key}))},"seal");
 const actorKey=n=>hash(["W4A_ACTOR_READBACK",progress.pin,n]),opKey=n=>hash(["W4A_EXISTING_EDIT",progress.pin,(n-1)*2,after[n-1],n===1?before[n].d.contentSha256:before[n].g.contentSha256]),drivePlan={side:"DRIVE",key:opKey(1),sha256:before[1].d.contentSha256,documentId:"doc",revisionId:"r1",patchSha256:nativeFixture?nativeFixture.actorPatchSha256:digest("actor patch")},driveResponse={documentId:"doc",revisionId:"r2"},gitPlan={side:"GIT",key:opKey(2),sha256:before[2].g.contentSha256,intent:{key:opKey(2),path:sp.path,direction:"D2G",action:"D2G_UPDATE_CANDIDATE",source:{path:sp.path,state:"PRESENT",contentSha256:before[2].g.contentSha256},destination:after[1].g}},gitResponse={commit:before[2].g.commit,blob:before[2].g.blob};
 receipts[actorKey(1)]=v6WorkspaceW4ActorRecord(S,digest,progress,1,after[0],before[1],drivePlan,driveResponse);
 receipts[actorKey(2)]=v6WorkspaceW4ActorRecord(S,digest,progress,2,after[1],before[2],gitPlan,gitResponse);
 if(!receipts[actorKey(1)]||!receipts[actorKey(2)])throw Error("W4A actor fixture");
 function fixture(mutate){
  const heads=new Map(),objects=new Map();let seq=0,live=true,writes=0;
  const storeIO={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>{writes++;heads.set(k,v);},put:(k,v)=>{writes++;const id="obj"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
  const st=S.build({...storeIO,head:()=>storeIO.head(ns),setHead:(_,v)=>storeIO.setHead(ns,v)},A),state=clone({schema:1,scope:A,binding,policyPin,revision:0,rows:{[key]:rows[2]},receipts});if(mutate)mutate(state);st.transaction(null,()=>state);writes=0;
  const io={binding:b,spec:sp,root,initial,baseCommit:base,wheelPin:wp,progress:clone(progress),digest,allowedDigest:h=>ds.includes(h),storage:storeIO,current:()=>live};
  return {io,run:()=>v6WorkspaceW4AuthorHistory(S,io),writes:()=>writes,stop:()=>{live=false;},fixtureObjects:objects,fixtureHeads:heads};

 }
 const f=fixture(),r=f.run();ok("W4A history reads real immutable checkpoint shards for three operations",r.status==="W4A_HISTORY_CHAIN_RECHECKED"&&r.rows.length===3&&r.missingAdmissions.length===0&&r.missingActors.length===0&&f.writes()===0&&r.gatePassed===false);
 const Q="v6_workspace_decision_queue",qn=ns.slice(0,-6)+"queue",qf=fixture(),qs=S.build({...qf.io.storage,head:()=>qf.io.storage.head(qn),setHead:(_,v)=>qf.io.storage.setHead(qn,v)},Q);
 qs.transaction(null,()=>({schema:1,scope:Q,binding,policyPin,revision:0,rows:{[key]:{status:"REPRESENTATION_EQUAL",baseline:rows[2].baselineCandidate,authorPromotion:rows[2].promotion}},receipts:{}}));
 const q=qs.loadKeys([key]),admission=v6WorkspaceW4AuthorAdmissionObservation(S,r,q,key);
 ok("actual final queue and complete phase chain reproduce exact admission observation",admission?.admissions===3&&admission.actorReceipts===2&&admission.manifestSha256===r.manifestSha256&&admission.gatePassed===false);
 const qBad=clone(q);qBad.state.rows[key].authorPromotion.operationKey=digest("wrong");
 ok("independently loaded final queue must match promoted author receipt",v6WorkspaceW4AuthorAdmissionObservation(S,r,qBad,key)===null);
 if(typeof capture==="function"){
  const rp=v6WorkspaceW4FinalReviewPin(S,digest,progress,b,sp,initial,base,wp),rb={schema:1,pin:rp,completed:["AUTHOR","ADMISSION","METADATA","DISCOVERY","READING","FOLDER","EXCEPTION"]},state={progress,review:{...rb,seal:hash(rb)},wheel:{pin:wp,lease:null},setupSha256:digest("setup"),inventorySha256:digest("inventory"),context:{binding:b,spec:sp,root,initial,baseCommit:base,wheelPin:wp,journalFolderId:"journal",transfer},author:qf.fixtureHeads.get(ns),queue:qf.fixtureHeads.get(qn),nativeArchive:nativeFixture?nativeFixture.descriptor:null};
  capture({state:clone(state),observation:clone(admission),gitRows:clone(r.rows),prewriteObjects:clone(prewriteObjects),nativeFixture:nativeFixture?clone(nativeFixture):null,objects:[...qf.fixtureObjects].map(([id,raw])=>({id,raw,scope:JSON.parse(raw).scope}))});
  return tests;
 }

 let t=fixture(z=>delete z.receipts[admitKey(rows[0].intent.key)]),v=t.run();ok("old admission gap stays explicit and is never reconstructed",v.status==="W4A_HISTORY_CHAIN_RECHECKED"&&eq(v.missingAdmissions,[0])&&t.writes()===0);
 t=fixture(z=>delete z.receipts[actorKey(1)]);ok("old actor receipt gap stays explicit",eq(t.run().missingActors,[1])&&t.writes()===0);
 const fails=[z=>{z.receipts[actorKey(2)].response.blob="0".repeat(40);},z=>delete z.receipts[phaseKey(rows[0].intent.key,"PENDING")],z=>{z.receipts[phaseKey(rows[1].intent.key,"PREPARED")].preflight.byteLength=42;},z=>delete z.receipts[archiveKey(rows[0].intent.key)],z=>{z.receipts[admitKey(rows[1].intent.key)].preview.dispatchAllowed=true;},z=>delete z.receipts[providerKey(rows[2].intent.key,"DOCS_RESPONSE")],z=>{z.rows[key].promotion.baseline.gitBlob="0".repeat(40);},z=>{z.receipts[phaseKey(rows[0].intent.key,"CANCELLED_UNSENT")]={phase:"CANCELLED_UNSENT"};}];
 for(let i=0;i<fails.length;i++){t=fixture(fails[i]);ok("W4A history denies corrupted or incomplete immutable artifact "+i,t.run().status!=="W4A_HISTORY_CHAIN_RECHECKED"&&t.writes()===0);}
 t=fixture();t.stop();ok("W4A history revocation before read",t.run().status==="W4A_HISTORY_SCOPE_REQUIRED"&&t.writes()===0);
 t=fixture();t.io.progress.completed[0].operationKey=rows[2].intent.key;ok("W4A history denies tampered progress seal",t.run().status==="W4A_HISTORY_SCOPE_REQUIRED");

 const actorFixture=fixture(z=>{z.rows[key]=rows[0];delete z.receipts[actorKey(1)];}),stage0={...progress,priorOperationKey:rows[0].intent.key,baseline:rows[0].baselineCandidate};
 const saveActor=(response=driveResponse)=>v6WorkspaceW4SaveActorRecord(S,actorFixture.io,stage0,1,after[0],before[1],drivePlan,response);
 ok("verified actor receipt atomically persisted beside unchanged promoted operation",saveActor()&&actorFixture.writes()>0);
 const savedWrites=actorFixture.writes();ok("restart reuses exact actor receipt without rewrite",saveActor()&&actorFixture.writes()===savedWrites);
 ok("different actor response never replaces durable receipt",!saveActor({...driveResponse,revisionId:"foreign"})&&actorFixture.writes()===savedWrites);
 // Real pinned Git reader + exact tree delta, mocked private archive and
 // provider transport. No current-head substitution for historical commits.
 const sha=n=>String(n).padStart(40,"0"),treeRows=new Map(),commits=new Map(),blobs=new Map(),data=[texts[0],texts[2],texts[4]],encode=t=>Array.from(t).map(c=>c.charCodeAt(0)),digestBytes=b=>digest(String.fromCharCode(...b)),gitBlob=b=>{const n=data.indexOf(String.fromCharCode(...b));return n<0?sha(999):after[n].g.blob;};
 treeRows.set(sha(10),[]);commits.set(base,{sha:base,tree:{sha:sha(10)},parents:[]});
 for(let n=0;n<3;n++){
  const o=after[n].g,rootSha=sha(20+n*3),novelSha=sha(21+n*3),folderSha=sha(22+n*3);
  treeRows.set(rootSha,[{path:"小說",mode:"040000",type:"tree",sha:novelSha}]);treeRows.set(novelSha,[{path:"測試",mode:"040000",type:"tree",sha:folderSha}]);treeRows.set(folderSha,[{path:sp.path.split("/").pop(),mode:"100644",type:"blob",sha:o.blob,size:data[n].length}]);
  blobs.set(o.blob,encode(data[n]));commits.set(o.commit,{sha:o.commit,tree:{sha:rootSha},parents:[{sha:n===0?base:after[n-1].g.commit}],message:"V6 isolated exchange "+(n===2?opKey(2):rows[n].intent.key)});
 }
 let mode="",providerCurrent=true,archiveReads=0;
 const get=url=>{
  if(url==="/git/ref/heads/"+b.ref)return {ref:"refs/heads/"+b.ref,object:{type:"commit",sha:mode==="head"?after[1].g.commit:after[2].g.commit}};
  const k=url.split("/").pop();
  if(url.startsWith("/git/commits/")){const c=commits.get(k);return mode==="parent"&&k===after[0].g.commit?{...c,parents:[{sha:after[1].g.commit}]}:c;}
  const tree=treeRows.get(k);return {sha:k,truncated:false,tree:mode==="extra"&&k===sha(20)?[...tree,{path:"other",mode:"100644",type:"blob",sha:sha(998),size:1}]:tree};
 };
 const git=createV6PinnedGit({repository:b.repository,branch:b.ref,maxBytes:1024,get,gitBytes:k=>mode==="bytes"?[0]:blobs.get(k),gitBlob,digestBytes,reserve:()=>{}});
 const providerIO={...f.io,current:()=>providerCurrent,git,get,digestBytes,exactFinal:()=>providerCurrent,verifyPreservation:(i,w)=>{archiveReads++;const n=rows.findIndex(r=>r.intent.key===i.key);return mode==="archive"?null:{preservation:w,native:{literalProjectionVerified:true,archived:true,fullProviderHistoryVerified:false,sourceRevisionId:mode==="revision"?"foreign":n===0?"r1":"r2",literalPatchSha256:mode==="patch"?digest("foreign"):n===0?drivePlan.patchSha256:n===2?rows[2].preflight.nativePatch.patchSha256:digest("unused")}};},observeFinal:()=>({d:{...after[2].d,bytes:encode(data[2])},g:{...after[2].g,bytes:encode(data[2])}}),document:()=>({documentId:"doc",revisionId:mode==="finalDocs"?"foreign":"r3"})};
 const runProvider=n=>{try{return v6WorkspaceW4HistoryProviderReview(S,providerIO,r,n);}catch(_){return {status:"ERROR_HELD"};}};
 for(let n=0;n<3;n++){const x=runProvider(n);ok("W4A historical pinned Git objects + archived provider component "+n,x.status==="W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED"&&x.gitHistoricalBytesVerified&&x.nativeArchiveLiteralVerified&&x.fullProviderHistoryVerified===false&&x.releaseAuthorized===false&&f.writes()===0);}
 ok("one archive read per provider component",archiveReads===3);
 for(const [m,n] of [["head",0],["parent",0],["extra",0],["bytes",1],["archive",1],["revision",0],["patch",2],["finalDocs",2]]){mode=m;ok("W4A provider history denies "+m,runProvider(n).status!=="W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED");}mode="";
 providerCurrent=false;ok("W4A provider scope revoked",runProvider(2).status==="W4A_HISTORY_PROVIDER_SCOPE_REQUIRED");

 return tests;
}
