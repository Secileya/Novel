/* Owner-run NEW isolated project preparation. No existing project adoption,
 * production trigger, source access, public grants, or GitHub token handling.
 * All folders and JSON controls are create-only with reserved IDs. */
function v6InstallSpecs(writer,digest){
 const suffix=digest(writer).slice(0,12),folder="application/vnd.google-apps.folder",json="application/json",prefix="NOVEL_V6_"+suffix+"_";
 const rows=[["parent","ROOT","ISOLATED"],["mirror","parent","小說"],["raw","ROOT","RAW"],["transferJournal","ROOT","TRANSFER_JOURNAL"],["placementJournal","ROOT","PLACEMENT_JOURNAL"],["inventory","ROOT","INVENTORY"],["control","ROOT","CONTROL"],["native","ROOT","NATIVE_COPY"],["nativeJournal","ROOT","NATIVE_JOURNAL"],["evidence","ROOT","EVIDENCE"],["evidenceJournal","ROOT","EVIDENCE_JOURNAL"],["reading","ROOT","READING"],["readingJournal","ROOT","READING_JOURNAL"]].map(([key,parent,name])=>({key,parent,name:key==="mirror"?name:prefix+name,mime:folder,body:null}));
 const controls=[["jobs","NOVEL_V6_RUNTIME_JOBS.json",'{"schema":1,"ownerApproved":true,"revision":1,"jobs":[]}'],["route","NOVEL_RULE_ROUTES.json",'{"schema":1,"revision":1,"rules":[]}'],["scope","NOVEL_V6_PUBLIC_SCOPE.json",'{"schema":1,"repository":"Secileya/Novel","branch":"main","revision":1,"rules":[]}']];
 for(const [key,name,body] of controls)rows.push({key,parent:"control",name,mime:json,body});
 return rows;
}
function v6InstallValidateState(S,state,writer,root,digest){
 const specs=v6InstallSpecs(writer,digest),id=v6SharedFileId;
 if(!id(writer)||!id(root)||!state||state.schema!==1||state.writer!==writer||state.root!==root||state.pin!==digest(S.canonical(specs))||!Array.isArray(state.ids)||state.ids.length!==specs.length||!state.ids.every(id)||new Set([root,...state.ids]).size!==specs.length+1||!Number.isSafeInteger(state.next)||state.next<0||state.next>specs.length||!["LAYOUT","BASE","NATIVE","READING","READY"].includes(state.phase)||state.phase!=="LAYOUT"&&state.next!==specs.length)throw Error("V6_INSTALL_STATE");
 return specs;
}
function v6InstallObject(S,state,specs,i,digest){
 const s=specs[i],j=specs.findIndex(x=>x.key===s.parent);
 if(s.parent!=="ROOT"&&(j<0||j>=i))throw Error("V6_INSTALL_PARENT");
 return {...s,id:state.ids[i],parentId:s.parent==="ROOT"?state.root:state.ids[j],intent:digest(S.canonical(["V6_INSTALL_LAYOUT",state.writer,state.root,s.key,state.ids[i]])),writer:state.writer};
}
function v6InstallPlan(S,state,digest){
 const specs=v6InstallValidateState(S,state,state.writer,state.root,digest);
 if(state.next!==specs.length)throw Error("V6_INSTALL_LAYOUT_INCOMPLETE");
 const at=k=>state.ids[specs.findIndex(x=>x.key===k)],spec=k=>specs.find(x=>x.key===k),writer=state.writer,root=state.root,baseBinding=(f,j,max)=>({writerId:writer,rootId:root,folderId:at(f),journalFolderId:at(j),scope:"PRIVATE_ISOLATED",approved:true,maxBytes:max,allowInitialize:false}),
 t=baseBinding("raw","transferJournal",20*1024*1024),p={writerId:writer,rootId:root,mirrorId:at("mirror"),journalFolderId:at("placementJournal"),anchor:[{id:at("parent"),name:spec("parent").name},{id:at("mirror"),name:"小說"}],isolated:true,maxBytes:20*1024*1024,allowInitialize:false},
 g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:20*1024*1024},n=baseBinding("native","nativeJournal",8*1024*1024),e=baseBinding("evidence","evidenceJournal",8*1024*1024),r=baseBinding("reading","readingJournal",8*1024*1024),
 config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,initializeHealth:false,workIndexEnabled:false,initializeWorkIndex:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},
 inventory={writerId:writer,rootId:root,folderId:at("inventory"),ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},controls={};
 for(const k of ["jobs","route","scope"]){const body=spec(k).body;controls[k]={writerId:writer,folderId:at("control"),fileId:at(k),bytes:body.length,digest:digest(body),ownerApproved:true,...(k==="route"?{controlFolderId:at("control")}:{})};}
 const base={config,inventory,controls},native={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},
 reading={config:{...native.config,readingSetupApproved:true,bindings:{...native.config.bindings,reading:r}},inventory:{...native.inventory,v6ReadingBinding:r},controls},ready={config:{...reading.config},inventory:reading.inventory,controls};
 delete ready.config.bootstrapApproved;delete ready.config.nativeSetupApproved;delete ready.config.readingSetupApproved;
 const pin=x=>digest(S.canonical(x)),bp={schema:1,pin:pin(base),next:8},np={schema:1,pin:pin(native),next:4,bindings:validateV6NativeSetup(native,bp,pin,writer)},rp={schema:1,pin:pin(reading),next:3,binding:validateV6ReadingSetup(reading,bp,np,pin,writer)};
 validateV6BootstrapConfig(config,inventory,controls,writer);
 if(!v6ReadingSetupReady(ready.config,ready.inventory,rp))throw Error("V6_INSTALL_READY_PLAN");
 return {base,native,reading,ready,bp,np,rp};
}
function v6InstallLayoutStep(S,env){
 const out=(status,state)=>({status,completed:state.next,total:state.ids.length,overall:"PARTIAL",activated:false});
 if(!env.idle())throw Error("V6_INSTALL_NOT_IDLE");
 let state=env.read();const writer=env.writer(),root=env.root(),digest=env.digest,specs=v6InstallSpecs(writer,digest);
 if(!state){
  if(!env.fresh())throw Error("V6_INSTALL_NEW_PROJECT_ONLY");
  const ids=env.allocate(specs.length);
  state={schema:1,writer,root,pin:digest(S.canonical(specs)),ids,next:0,phase:"LAYOUT"};
  v6InstallValidateState(S,state,writer,root,digest);env.write(state);
 }
 v6InstallValidateState(S,state,writer,root,digest);
 if(state.phase!=="LAYOUT")return out("INSTALL_LAYOUT_ALREADY_CONFIGURED",state);
 if(state.next===specs.length)return out("INSTALL_LAYOUT_COMPLETE",state);
 const obj=v6InstallObject(S,state,specs,state.next,digest),parentIndex=specs.findIndex(x=>x.key===obj.parent);
 const stable=()=>env.idle()&&env.root()===root&&S.canonical(env.read())===S.canonical(state);
 if(!stable()||parentIndex>=0&&!env.verify(v6InstallObject(S,state,specs,parentIndex,digest)))throw Error("V6_INSTALL_PARENT_OR_STATE");
 const prior=env.meta(obj.id);
 if(!prior){if(!stable())throw Error("V6_INSTALL_STATE_CHANGED");env.create(obj);}
 if(!env.verify(obj)||!stable())throw Error("V6_INSTALL_OBJECT_REVIEW");
 state={...state,next:state.next+1};env.write(state);
 return out(state.next===specs.length?"INSTALL_LAYOUT_COMPLETE":"INSTALL_LAYOUT_PROGRESS",state);
}
function v6InstallPhasePlan(S,plan,state,progress){
 const equal=(a,b)=>S.canonical(a)===S.canonical(b),checks=[["base",plan.bp],["native",plan.np],["reading",plan.rp]];
 for(const [k,expected] of checks){const p=progress[k];if(!p)continue;const v={...p,next:expected.next};if(!Number.isSafeInteger(p.next)||p.next<0||p.next>expected.next||!equal(v,expected))throw Error("V6_INSTALL_PROGRESS_PIN");}
 const done=(k,e)=>progress[k]?.next===e.next,phase=state.phase;
 if(phase==="LAYOUT"){if(progress.base||progress.native||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");return {transition:"BASE",previous:null,next:plan.base};}
 if(phase==="BASE"){
  if(progress.native||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("base",plan.bp)?{transition:"NATIVE",previous:plan.base,next:plan.native}:{run:"BASE",expected:plan.base};
 }
 if(phase==="NATIVE"){
  if(!done("base",plan.bp)||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("native",plan.np)?{transition:"READING",previous:plan.native,next:plan.reading}:{run:"NATIVE",expected:plan.native};
 }
 if(phase==="READING"){
  if(!done("base",plan.bp)||!done("native",plan.np))throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("reading",plan.rp)?{transition:"READY",previous:plan.reading,next:plan.ready}:{run:"READING",expected:plan.reading};
 }
 if(phase==="READY")return {ready:true};
 throw Error("V6_INSTALL_PHASE");
}
function novelV6InstallPrivateStep(){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_INSTALL_STATE",retry="NOVEL_V6_INSTALL_RETRY",writer=ScriptApp.getScriptId(),read=k=>JSON.parse(props.getProperty(k)||"null"),idle=()=>!ScriptApp.getProjectTriggers().length&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_INSTALL_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_INSTALL_BUSY");
 let action=null,result=null;
 const budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:160,blob:40});
 novelV5ActiveBudget_=budget;
 try{
  const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,write=x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_INSTALL_STATE_READBACK");},state=read(key);
  if(state?.phase==="READY"){v6InstallValidateState(S,state,writer,root(),digest);return {status:"INSTALL_PRIVATE_READY_DISABLED",overall:"PARTIAL",activated:false};}
  const dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_INSTALL_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),same=(a,b)=>S.canonical(a)===S.canonical(b),
  ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  function verify(obj){
   const m=io.meta(obj.id,true);
   if(!m||m.id!==obj.id||m.name!==obj.name||m.mime!==obj.mime||!same(m.parents,[obj.parentId])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Intent!==obj.intent||m.appProperties?.novelV6Derived!=="INSTALL_LAYOUT"||!ownerOnly(obj.id))return false;
   if(obj.body!==null){
    if(String(m.size)!==String(obj.body.length))return false;
    const raw=novelV5Call_("blob",()=>DriveApp.getFileById(obj.id).getBlob()),after=io.meta(obj.id,true);
    if(!after||!same(m,after)||raw.getBytes().length!==obj.body.length||raw.getDataAsString("UTF-8")!==obj.body)return false;
   }
   return true;
  }
  function create(obj){
   const m={id:obj.id,name:obj.name,mimeType:obj.mime,parents:[obj.parentId],appProperties:{novelV6Writer:writer,novelV6Intent:obj.intent,novelV6Derived:"INSTALL_LAYOUT"}};
   const v=novelV5Call_("drive",()=>Drive.Files.create(m,obj.body===null?null:Utilities.newBlob(obj.body,obj.mime),{fields:"id"}));
   if(!v||v.id!==obj.id)throw Error("V6_INSTALL_CREATE_ID");
  }
  const env={writer:()=>writer,root,digest,idle,read:()=>read(key),write,fresh:()=>Object.keys(props.getProperties()).every(k=>k===retry),allocate:count=>novelV5Call_("drive",()=>Drive.Files.generateIds({count,space:"drive",type:"files"})).ids,meta:id=>io.meta(id,true),create,verify};
  if(!state||state.phase==="LAYOUT"&&state.next<state.ids.length)return v6InstallLayoutStep(S,env);
  const specs=v6InstallValidateState(S,state,writer,root(),digest),plan=v6InstallPlan(S,state,digest),progress={base:read("NOVEL_V6_BOOTSTRAP_PROGRESS"),native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},step=v6InstallPhasePlan(S,plan,state,progress),controlNames={jobs:"NOVEL_V6_RUNTIME_JOBS_BINDING",route:"NOVEL_V6_ROUTE_TABLE_BINDING",scope:"NOVEL_V6_SCOPE_POLICY_BINDING"},
  propsFor=x=>({NOVEL_V6_RUNTIME_CONFIG:JSON.stringify(x.config),NOVEL_RULE_INVENTORY_CONFIG:JSON.stringify(x.inventory),...Object.fromEntries(Object.keys(controlNames).map(k=>[controlNames[k],JSON.stringify(x.controls[k])]))});
  if(step.transition){
   const next=propsFor(step.next),prior=step.previous?propsFor(step.previous):{};
   if(state.phase==="LAYOUT")for(let i=0;i<specs.length;i++)if(!verify(v6InstallObject(S,state,specs,i,digest)))throw Error("V6_INSTALL_LAYOUT_RECHECK");
   for(const [k,v] of Object.entries(next)){const x=props.getProperty(k);if(x!==v&&x!==(prior[k]??null))throw Error("V6_INSTALL_CONFIG_CONFLICT");}
   if(!idle()||!same(read(key),state))throw Error("V6_INSTALL_STATE_CHANGED");
   props.setProperties(next,false);for(const [k,v] of Object.entries(next))if(props.getProperty(k)!==v)throw Error("V6_INSTALL_CONFIG_READBACK");
   write({...state,phase:step.transition});
   result={status:step.transition==="READY"?"INSTALL_PRIVATE_READY_DISABLED":"INSTALL_CONFIGURED_"+step.transition,overall:"PARTIAL",activated:false};
  }else if(step.run){
   const expected=propsFor(step.expected);
   if(Object.entries(expected).some(([k,v])=>props.getProperty(k)!==v))throw Error("V6_INSTALL_CONFIG_CONFLICT");action=step.run;
  }else throw Error("V6_INSTALL_STEP");
 }catch(e){return {status:e?.v5Deferred?"INSTALL_PROVIDER_DEFERRED":"INSTALL_REVIEW_REQUIRED",reason:/^V6_INSTALL_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_SETUP_REVIEW",overall:"PARTIAL",activated:false,retryAt:Number(e?.retryAt)||null};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
 if(result)return result;
 // The pre-existing setup functions acquire their own script lock.
 if(action==="BASE")return novelV6BootstrapStep();
 if(action==="NATIVE")return novelV6NativeSetupStep();
 if(action==="READING")return novelV6ReadingSetupStep();
 throw Error("V6_INSTALL_STEP");
}
function novelV6InstallPrivate(){
 const start=Date.now();let result=null,steps=0;
 do{
  result=novelV6InstallPrivateStep();steps++;
  if(!["INSTALL_LAYOUT_PROGRESS","INSTALL_LAYOUT_COMPLETE","INSTALL_CONFIGURED_BASE","INSTALL_CONFIGURED_NATIVE","INSTALL_CONFIGURED_READING","BOOTSTRAP_PROGRESS","BOOTSTRAP_PRIVATE_READY","NATIVE_SETUP_PROGRESS","NATIVE_SETUP_PRIVATE_READY","READING_SETUP_PROGRESS","READING_SETUP_PRIVATE_READY"].includes(result.status))break;
 }while(steps<12&&Date.now()-start<90000);
 const out={...result,stepsThisRun:steps,activated:false,overall:"PARTIAL"};
 console.log(JSON.stringify(out));return out;
}
function testV6InstallPrivate(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const f={state:null,live:true,fresh:true,root:"root",files:new Map(),writes:0,allocations:0,lost:false,valid:true};
  const e={writer:()=>"writer",root:()=>f.root,digest,idle:()=>f.live,fresh:()=>f.fresh,read:()=>f.state,write:v=>{f.state=JSON.parse(JSON.stringify(v));},allocate:n=>{f.allocations++;return Array.from({length:n},(_,i)=>"obj"+i);},meta:id=>f.files.get(id)||null,create:o=>{f.writes++;f.files.set(o.id,{...o});if(f.lost)throw Error("lost");},verify:o=>f.valid&&S.canonical(f.files.get(o.id))===S.canonical(o)};
  f.step=()=>v6InstallLayoutStep(S,e);f.complete=()=>{while(!f.state||f.state.next<f.state.ids.length)f.step();return v6InstallPlan(S,f.state,digest);};return f;
 }
 let f=fixture(),p=f.complete();ok("16 isolated create-only objects and one allocation",f.files.size===16&&f.writes===16&&f.allocations===1&&f.state.next===16);
 ok("layout rerun no duplicates",f.step().status==="INSTALL_LAYOUT_COMPLETE"&&f.writes===16);
 ok("control bodies exact and remain empty",p.base.controls.jobs.bytes===56&&p.base.controls.route.bytes===36&&p.base.controls.scope.bytes===82);
 ok("plan validates exact bootstrap/native/reading pins",p.bp.next===8&&p.np.next===4&&p.rp.next===3&&v6ReadingSetupReady(p.ready.config,p.ready.inventory,p.rp));
 ok("ready remains disabled, no token or public scope",p.ready.config.enabled===false&&p.ready.config.publicWritesEnabled===false&&p.ready.config.scheduleApproved===false&&p.ready.config.bindings.git.enabled===false&&!p.ready.config.bootstrapApproved&&!p.ready.config.nativeSetupApproved&&!p.ready.config.readingSetupApproved);
 const state=x=>({...f.state,phase:x}),phase=(x,progress)=>v6InstallPhasePlan(S,p,state(x),progress);
 ok("initialize base",phase("LAYOUT",{}).transition==="BASE");
 ok("resume base and advance only after verified pin",phase("BASE",{base:{...p.bp,next:4}}).run==="BASE"&&phase("BASE",{base:p.bp}).transition==="NATIVE");
 ok("native and reading exact pins",phase("NATIVE",{base:p.bp,native:p.np}).transition==="READING"&&phase("READING",{base:p.bp,native:p.np,reading:p.rp}).transition==="READY");
 ok("early or changed progress cannot advance",fails(()=>phase("NATIVE",{base:{...p.bp,next:7}}))&&fails(()=>phase("BASE",{base:{...p.bp,pin:"a".repeat(64)}})));
 f=fixture();f.lost=true;ok("lost create response persists reserved ID",fails(()=>f.step())&&f.state.next===0&&f.writes===1);f.lost=false;ok("recovery uses same file ID without duplicate",f.step().status==="INSTALL_LAYOUT_PROGRESS"&&f.writes===1);
 f=fixture();f.step();f.root="other";ok("changed account root stops",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.fresh=false;ok("existing project refuses creation",fails(()=>f.step())&&f.writes===0);
 f=fixture();f.live=false;ok("active trigger/health refuses creation",fails(()=>f.step())&&f.writes===0);
 f=fixture();f.step();f.files.get(f.state.ids[0]).name="changed";ok("changed parent prevents child creation",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.valid=false;ok("failed object readback never advances",fails(()=>f.step())&&f.state.next===0&&f.writes===1);
 f=fixture();f.step();f.state.ids[1]=f.state.ids[0];ok("duplicate reserved ID rejected",fails(()=>f.step())&&f.writes===1);
 return out;
}

/* Final owner deployment: verify the sealed initialized candidate without
 * temporarily restoring bootstrap configuration or enabling any writer. */
function v6SyntheticSetupContext(S,input,baseProgress,install,progress,digest,writer){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),pin=x=>digest(S.canonical(x));
 if(!install){
  const v=validateV6BootstrapConfig(input.config,input.inventory,input.controls,writer);
  if(!baseProgress||baseProgress.schema!==1||baseProgress.next!==8||baseProgress.pin!==pin(input))throw Error("V6_SYNTHETIC_BASE_PIN");
  return v;
 }
 if(install.phase!=="READY"||install.writer!==writer)throw Error("V6_SYNTHETIC_INSTALL_NOT_READY");
 const plan=v6InstallPlan(S,install,digest);
 if(!same(input,plan.ready)||!same(baseProgress,plan.bp)||!same(progress.native,plan.np)||!same(progress.reading,plan.rp))throw Error("V6_SYNTHETIC_READY_PIN");
 return validateV6BootstrapConfig(plan.base.config,plan.base.inventory,plan.base.controls,writer);
}
function v6InstallAcceptancePlan(S,input,state,progress,digest,writer,root){
 const same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!state||state.phase!=="READY"||state.writer!==writer||state.root!==root)throw Error("V6_ACCEPTANCE_INSTALL_READY");
 const pin=x=>digest(S.canonical(x));
 const v=v6SyntheticSetupContext(S,input,progress.base,state,progress,digest,writer);
 return {writer,root,folderId:v.controlFolder,pin:pin(input),controlIds:v.controlFiles};
}
function v6InstallAcceptanceFixtureStep(S,env,plan){
 const name="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt",text=V6_PRIVATE_FIXTURE_TEXT,expected={bytes:text.length,sha256:env.digest(text)},same=(a,b)=>S.canonical(a)===S.canonical(b);
 let state=env.read();
 const current=()=>env.idle()&&env.current()===true;
 if(!current())throw Error("V6_ACCEPTANCE_NOT_IDLE");
 if(!state){
  if(env.binding()||env.evidence())throw Error("V6_ACCEPTANCE_EXISTING_FIXTURE");
  const fileId=env.allocate();
  if(!v6SharedFileId(fileId)||[plan.root,plan.folderId,...plan.controlIds].includes(fileId))throw Error("V6_ACCEPTANCE_ID");
  state={schema:1,writer:plan.writer,pin:plan.pin,folderId:plan.folderId,fileId,phase:"RESERVED"};
  env.write(state);
 }
 if(state.schema!==1||state.writer!==plan.writer||state.pin!==plan.pin||state.folderId!==plan.folderId||!v6SharedFileId(state.fileId)||[plan.root,plan.folderId,...plan.controlIds].includes(state.fileId)||!["RESERVED","BOUND"].includes(state.phase))throw Error("V6_ACCEPTANCE_STATE");
 const b={writerId:plan.writer,folderId:plan.folderId,fileId:state.fileId,ownerApproved:true},stable=()=>current()&&same(env.read(),state);
 const prior=env.binding();if(prior&&!same(prior,b))throw Error("V6_ACCEPTANCE_BINDING_CONFLICT");
 if(!stable()||!env.folder(plan.folderId,plan.root))throw Error("V6_ACCEPTANCE_FOLDER");
 const m=env.meta(state.fileId);
 if(!m){
  if(state.phase!=="RESERVED"||prior||env.evidence()||!stable())throw Error("V6_ACCEPTANCE_FIXTURE_MISSING");
  env.create({id:state.fileId,name,mimeType:"text/plain",parents:[plan.folderId],appProperties:{novelV6Writer:plan.writer,novelV6Derived:"SYNTHETIC_ACCEPTANCE"}},text);
 }
 const observed=env.meta(state.fileId),version=verifyV6SyntheticFixture(observed,b,expected,env.ownerOnly(state.fileId)),body=env.readText(state.fileId);
 if(observed.appProperties?.novelV6Writer!==plan.writer||observed.appProperties?.novelV6Derived!=="SYNTHETIC_ACCEPTANCE"||body!==text||!stable()||env.meta(state.fileId)?.version!==version)throw Error("V6_ACCEPTANCE_FIXTURE_READBACK");
 if(!prior){env.bind(b);if(!same(env.binding(),b))throw Error("V6_ACCEPTANCE_BIND_READBACK");}
 if(state.phase==="RESERVED"){state={...state,phase:"BOUND"};env.write(state);}
 return {status:"INSTALL_FIXTURE_READY",overall:"PARTIAL",activated:false,privateFixtureVerified:true};
}
function novelV6PrepareInstallAcceptance(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(p.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_INSTALL_ACCEPTANCE_STATE",bindingKey="NOVEL_V6_SYNTHETIC_FIXTURE_BINDING",evidenceKey="NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE",retry="NOVEL_V6_INSTALL_ACCEPTANCE_RETRY";
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_ACCEPTANCE_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_ACCEPTANCE_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:30,drive:80,blob:30});novelV5ActiveBudget_=budget;
 try{
  const digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),input={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id;
  const plan=v6InstallAcceptancePlan(S,input,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const same=(a,b)=>S.canonical(a)===S.canonical(b),current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i]),write=(k,v)=>{const t=JSON.stringify(v);p.setProperty(k,t);if(p.getProperty(k)!==t)throw Error("V6_ACCEPTANCE_STATE_READBACK");};
  const verified=nsV6InventoryArtifactView_(input.inventory,false);if(!["transfer","placement","native","evidence","reading"].every(k=>verified.verified?.[k]?.verifiedBinding===true))throw Error("V6_ACCEPTANCE_JOURNAL_SEALS");verified.recheck();
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)",supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\b404\b|File not found/i.test(String(e?.message)))return null;throw e;}};
  const ownerOnly=id=>{const z=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!z.nextPageToken&&z.permissions?.length===1&&z.permissions[0].type==="user"&&z.permissions[0].role==="owner");};
  const env={digest,idle,current,read:()=>read(key),write:v=>write(key,v),binding:()=>read(bindingKey),evidence:()=>read(evidenceKey),bind:v=>write(bindingKey,v),allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],meta,ownerOnly,folder:(id,parent)=>{const m=meta(id);return !!(m&&m.id===id&&m.mimeType==="application/vnd.google-apps.folder"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[parent])&&ownerOnly(id));},create:(m,t)=>{const r=novelV5Call_("drive",()=>Drive.Files.create(m,Utilities.newBlob(t,"text/plain"),{fields:"id"}));if(r.id!==m.id)throw Error("V6_ACCEPTANCE_CREATE_ID");},readText:id=>novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()).getDataAsString("UTF-8")};
  return v6InstallAcceptanceFixtureStep(S,env,plan);
 }catch(e){return {status:e?.v5Deferred?"INSTALL_ACCEPTANCE_DEFERRED":"INSTALL_ACCEPTANCE_REVIEW",reason:/^V6_(ACCEPTANCE|SYNTHETIC)_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_ACCEPTANCE_REVIEW",overall:"PARTIAL",activated:false,retryAt:Number(e?.retryAt)||null};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6InstallAcceptance(){
 const ready=novelV6PrepareInstallAcceptance();if(ready.status!=="INSTALL_FIXTURE_READY"){console.log(JSON.stringify(ready));return ready;}
 const first=novelV6SyntheticPrivateAcceptance(),ok=["SYNTHETIC_PRIVATE_FIRST_VERIFIED","SYNTHETIC_PRIVATE_REPEAT_VERIFIED"].includes(first.status)&&first.privateReadbackVerified===true;
 // Independent second pass checks the persisted receipt/object. If provider
 // defers, rerunning this same owner function resumes from durable evidence.
 const second=ok&&!first.sameRecordedObject?novelV6SyntheticPrivateAcceptance():first,repeat=ok&&second.status==="SYNTHETIC_PRIVATE_REPEAT_VERIFIED"&&second.privateReadbackVerified===true&&second.sameRecordedObject===true;
 const out={status:repeat?"INSTALL_PRIVATE_REPEAT_VERIFIED":ok?"INSTALL_PRIVATE_FIRST_VERIFIED_REPEAT_PENDING":first.status,overall:"PARTIAL",activated:false,privateReadbackVerified:ok,sameRecordedObject:repeat,repeatStatus:second.status,remainingCloudChecks:["GIT_TO_DRIVE","EXTERNAL_SOURCE_DISCOVERY","SOURCE_VERSION_CHANGE","NEW_PROJECT_ROUTING","NATIVE_ATTACHMENTS","BOTH_SIDE_CONFLICT","READING_INDEX","FULL_LIBRARY"]};
 console.log(JSON.stringify(out));return out;
}
function testV6InstallAcceptance(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},dg=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",root="root",specs=v6InstallSpecs(writer,dg),state={schema:1,writer,root,phase:"READY",next:specs.length,ids:specs.map((x,i)=>"object"+i),pin:dg(S.canonical(specs))},p=v6InstallPlan(S,state,dg),progress={base:p.bp,native:p.np,reading:p.rp},plan=v6InstallAcceptancePlan(S,p.ready,state,progress,dg,writer,root);
 ok("ready config validated against exact three sealed phase pins",plan.writer===writer&&plan.controlIds.length===3);
 ok("wrong root rejected",fails(()=>v6InstallAcceptancePlan(S,p.ready,state,progress,dg,writer,"other")));
 ok("runtime approval cannot use fixture path",fails(()=>v6InstallAcceptancePlan(S,{...p.ready,config:{...p.ready.config,enabled:true}},state,progress,dg,writer,root)));
 ok("missing native or reading setup rejected",fails(()=>v6InstallAcceptancePlan(S,p.ready,state,{...progress,reading:null},dg,writer,root)));
 function fixture(){
  let f={state:null,b:null,body:null,m:null,live:true,writes:0,lost:false,owner:true,alloc:0};
  const env={digest:dg,idle:()=>f.live,current:()=>f.live,read:()=>f.state,write:v=>{f.state=JSON.parse(JSON.stringify(v));},binding:()=>f.b,evidence:()=>null,bind:v=>{f.b=v;},allocate:()=>{f.alloc++;return "fixture";},meta:()=>f.m,ownerOnly:()=>f.owner,folder:()=>true,create:(m,t)=>{f.writes++;f.body=t;f.m={...m,version:"1",size:String(t.length),sha256Checksum:dg(t),ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true}};if(f.lost)throw Error("lost response");},readText:()=>f.body};
  f.step=()=>v6InstallAcceptanceFixtureStep(S,env,plan);return f;
 }
 let f=fixture();ok("fixed private fixture created and bound",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1&&f.b.fileId==="fixture");
 ok("repeat verifies same fixture no duplicates",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1&&f.alloc===1);
 f=fixture();f.lost=true;ok("lost creation response reserves durable ID",fails(()=>f.step())&&f.state.phase==="RESERVED"&&f.writes===1);f.lost=false;ok("lost response recovers without recreation",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1);
 f.body="human edit";ok("changed fixture bytes held",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.step();f.m=null;ok("deleted fixture not silently recreated",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.step();f.owner=false;ok("shared fixture denied",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.live=false;ok("no fixture writes while active",fails(()=>f.step())&&f.writes===0);
 f=fixture();f.b={fileId:"foreign"};ok("foreign fixture binding rejected",fails(()=>f.step())&&f.writes===0);
 return out;
}

/* Owner-run fresh target only. Fixed snapshot is a private history source,
 * never the mirror. Keep V3 and all original IDs unchanged. No triggers. */
function v6FreshLegacyInput(input,b){
 const id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!input||input.ownerApproved!==true||input.mode!=="FRESH_MIRROR_REBUILD"||!id(input.fileId)||!id(input.folderId)||!hex(input.digest)||!sha(input.sourceCommit)||!Number.isSafeInteger(input.total)||input.total<1||input.total>50000||!Number.isSafeInteger(input.bytes)||input.bytes<2||input.bytes>8*1024*1024||!b||b.isolated!==true||new Set([input.fileId,input.folderId,b.rootId,b.mirrorId,b.journalFolderId]).size!==5)throw Error("V6_FRESH_LEGACY_INPUT");
 return {mode:input.mode,ownerApproved:true,writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,fileId:input.fileId,folderId:input.folderId,digest:input.digest,bytes:input.bytes,sourceCommit:input.sourceCommit,total:input.total};
}
function v6BindFreshLegacyStep(S,env,b,input){
 const binding=v6FreshLegacyInput(input,b),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(!env.current()||!env.emptyTarget())throw Error("V6_FRESH_LEGACY_TARGET");
 const prior=env.binding();
 if(prior&&!same(prior,binding))throw Error("V6_FRESH_LEGACY_BINDING_CONFLICT");
 const snap=env.snapshot(binding),ix=JSON.parse(snap.text);
 if(snap.digest!==binding.digest||ix.schema!==1||ix.repository!=="Secileya/Novel"||ix.source_commit!==binding.sourceCommit||!Array.isArray(ix.entries)||ix.entries.length!==binding.total)throw Error("V6_FRESH_LEGACY_SNAPSHOT_PIN");
 if(!env.current()||!env.emptyTarget()||!same(env.binding(),prior))throw Error("V6_FRESH_LEGACY_CHANGED");
 if(env.authorize(binding)!==true)throw Error("V6_FRESH_LEGACY_AUTH");
 if(!env.current()||!env.emptyTarget()||!same(env.binding(),prior))throw Error("V6_FRESH_LEGACY_CHANGED");
 if(!prior)env.bind(binding);
 if(!same(env.binding(),binding))throw Error("V6_FRESH_LEGACY_BIND_READBACK");
 return {status:"FRESH_LEGACY_BOUND_DISABLED",overall:"PARTIAL",activated:false,historyOnly:true,activeLocationHints:0,total:binding.total};
}
function novelV6BindFreshLegacySnapshot(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_FRESH_LEGACY_RETRY",inputKey="NOVEL_V6_FRESH_LEGACY_INPUT",bindingKey="NOVEL_V6_LEGACY_INDEX_BINDING";
 if(novelV5ActiveBudget_)throw Error("V6_FRESH_LEGACY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:45,drive:100,blob:20});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS",inputKey],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),digest=s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes()),b=setup.config?.bindings?.placement;
  const current=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===b.rootId;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const journal=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b);
  return journal.lock(()=>{
   if(!current())throw Error("V6_FRESH_LEGACY_CHANGED");
   const meta=id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId,appProperties",supportsAllDrives:true})),ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");};
   const emptyTarget=()=>{let parent=b.rootId;for(const a of b.anchor){const m=meta(a.id);if(m.id!==a.id||m.name!==a.name||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.parents?.length!==1||m.parents[0]!==parent||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Derived!=="INSTALL_LAYOUT"||!ownerOnly(a.id))return false;parent=a.id;}const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+b.mirrorId+"' in parents",pageSize:1,fields:"nextPageToken,incompleteSearch,files(id)",spaces:"drive"}));return !r.nextPageToken&&r.incompleteSearch!==true&&Array.isArray(r.files)&&r.files.length===0;};
   return v6BindFreshLegacyStep(S,{current,emptyTarget,binding:()=>JSON.parse(p.getProperty(bindingKey)||"null"),snapshot:binding=>readV6LegacySnapshot({held:journal.isHeld,writerId:()=>writer,meta,ownerOnly,read:id=>{const raw=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=raw.getBytes();return {text:raw.getDataAsString("UTF-8"),bytes:bytes.length,digest:digestBytes(bytes)};},digestText:digest},binding),authorize:x=>journal.authorizeFreshLegacy(x),bind:x=>p.setProperty(bindingKey,JSON.stringify(x))},b,x[9]);
  });
 }catch(e){return {status:e?.v5Deferred?"FRESH_LEGACY_DEFERRED":"FRESH_LEGACY_REVIEW",reason:/^V6_FRESH_LEGACY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_MIGRATION_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6FreshLegacyBinding(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",isolated:true},input={ownerApproved:true,mode:"FRESH_MIRROR_REBUILD",fileId:"file",folderId:"folder",digest:"a".repeat(64),sourceCommit:"b".repeat(40),total:1,bytes:150},snap={digest:input.digest,text:JSON.stringify({schema:1,repository:"Secileya/Novel",source_commit:input.sourceCommit,entries:[{}]})};
 function fixture(){const f={live:true,empty:true,bound:null,auth:null,snap,binds:0};const e={current:()=>f.live,emptyTarget:()=>f.empty,binding:()=>f.bound,snapshot:()=>f.snap,authorize:x=>{f.auth=x;return true;},bind:x=>{f.binds++;f.bound=x;}};f.step=(i=input)=>v6BindFreshLegacyStep(S,e,b,i);return f;}
 let f=fixture();ok("exact private snapshot binding only",f.step().status==="FRESH_LEGACY_BOUND_DISABLED"&&f.bound.mirrorId===b.mirrorId&&f.binds===1);
 ok("same binding reruns without rewriting property",f.step().status==="FRESH_LEGACY_BOUND_DISABLED"&&f.binds===1);
 f=fixture();f.empty=false;ok("nonempty target rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();f.live=false;ok("changed setup rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();ok("no approval or cross-target snapshot",fails(()=>f.step({...input,ownerApproved:false}))&&fails(()=>f.step({...input,folderId:"mirror"})));
 f=fixture();f.snap={...snap,digest:"c".repeat(64)};ok("snapshot digest mismatch rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();f.step();ok("binding cannot be replaced",fails(()=>f.step({...input,fileId:"new"}))&&f.binds===1);
 return out;
}
