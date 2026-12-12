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
