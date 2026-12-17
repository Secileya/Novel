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
 config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,initializeHealth:false,workIndexEnabled:false,initializeWorkIndex:false,sharedMetadataApproved:true,sharedVisibilityApproved:true,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},
 inventory={writerId:writer,rootId:root,folderId:at("inventory"),ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true,v6TransferBinding:t,v6PlacementBinding:p},controls={};
 for(const k of ["jobs","route","scope"]){const body=spec(k).body;controls[k]={writerId:writer,folderId:at("control"),fileId:at(k),bytes:body.length,digest:digest(body),ownerApproved:true,...(k==="route"?{controlFolderId:at("control")}:{})};}
 const base={config,inventory,controls},native={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},
 reading={config:{...native.config,readingSetupApproved:true,bindings:{...native.config.bindings,reading:r}},inventory:{...native.inventory,v6ReadingBinding:r},controls},ready={config:{...reading.config},inventory:reading.inventory,controls};
 delete ready.config.bootstrapApproved;delete ready.config.nativeSetupApproved;delete ready.config.readingSetupApproved;
 const pin=x=>digest(S.canonical(x)),bp={schema:1,pin:pin(base),next:8},np={schema:1,pin:pin(native),next:4,bindings:validateV6NativeSetup(native,bp,pin,writer)},rp={schema:1,pin:pin(reading),next:3,binding:validateV6ReadingSetup(reading,bp,np,pin,writer)};
 validateV6BootstrapConfig(config,inventory,controls,writer);
 if(!v6ReadingSetupReady(ready.config,ready.inventory,rp))throw Error("V6_INSTALL_READY_PLAN");
 return {base,native,reading,ready,bp,np,rp};
}
// The Drive adapter materializes absent optional provider fields (e.g. driveId)
// as undefined. Canonical checkpoint serialization correctly rejects undefined,
// so compare only defined provider fields at this metadata boundary. Never
// normalize checkpoint state or ignore a change to any defined metadata value.
function v6InstallSameMetadata(S,before,after){
 const normalized=m=>{
  if(!m||typeof m!=="object"||Array.isArray(m))throw Error("V6_INSTALL_METADATA_SHAPE");
  return Object.fromEntries(Object.entries(m).filter(([,value])=>value!==undefined));
 };
 try{return S.canonical(normalized(before))===S.canonical(normalized(after));}catch(_){return false;}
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
// A read-only GitHub token is documented pre-install input, not runtime state.
function v6InstallFreshPropertyNames(keys,retry,workspaceApproved=false){
 return Array.isArray(keys)&&typeof retry==="string"&&keys.every(k=>k===retry||k==="NOVEL_V6_GITHUB_TOKEN"||workspaceApproved===true&&k==="NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST");
}
// Existing checkpoint is not reset. Only allowlisted diagnostics leave GAS.
function v6InstallDiagnostic07(e,state,counts){
 const phases=["LAYOUT","BASE","NATIVE","READING","READY"],d=NovelV5Budget.diagnostic(e),valid=state&&phases.includes(state.phase)&&Array.isArray(state.ids)&&state.ids.length===16&&Number.isSafeInteger(state.next)&&state.next>=0&&state.next<=16;
 const n=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 return {category:d.kind,httpStatus:d.httpStatus,service:d.lane,operation:d.operation,quotaObserved:["DAILY_RATE","RATE","DOWNLOAD_LIMIT","HTTP_RATE"].includes(d.kind),retryAfterObserved:d.kind==="HTTP_RETRY_AFTER",quotaExhaustionConfirmed:false,checkpoint:valid?{phase:state.phase,completed:state.next,total:16}:null,logicalCalls:{drive:n(counts?.drive),fetch:n(counts?.fetch),blob:n(counts?.blob)},retryAt:n(e?.retryAt)||null,activated:false};
}
function novelV6InstallPrivateStep(){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_INSTALL_STATE",retry="NOVEL_V6_INSTALL_RETRY",writer=ScriptApp.getScriptId(),read=k=>JSON.parse(props.getProperty(k)||"null"),idle=()=>!ScriptApp.getProjectTriggers().length&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_INSTALL_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_INSTALL_BUSY");
 let action=null,result=null;
 const budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:160,blob:40});
 novelV5ActiveBudget_=budget;
 try{
  const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"}),"ROOT_METADATA").id,write=x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_INSTALL_STATE_READBACK");},state=read(key);
  if(state?.phase==="READY"){v6InstallValidateState(S,state,writer,root(),digest);return {status:"INSTALL_PRIVATE_READY_DISABLED",overall:"PARTIAL",activated:false};}
  const dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_INSTALL_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),same=(a,b)=>S.canonical(a)===S.canonical(b),
  ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}),"LAYOUT_ACL");return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  function verify(obj){
   const m=io.meta(obj.id,true);
   if(!m||m.id!==obj.id||m.name!==obj.name||m.mime!==obj.mime||!same(m.parents,[obj.parentId])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Intent!==obj.intent||m.appProperties?.novelV6Derived!=="INSTALL_LAYOUT"||!ownerOnly(obj.id))return false;
   if(obj.body!==null){
    if(String(m.size)!==String(obj.body.length))return false;
    const raw=novelV5Call_("blob",()=>DriveApp.getFileById(obj.id).getBlob(),"LAYOUT_BLOB_READ"),after=io.meta(obj.id,true);
    if(!v6InstallSameMetadata(S,m,after)||raw.getBytes().length!==obj.body.length||raw.getDataAsString("UTF-8")!==obj.body)return false;
   }
   return true;
  }
  function create(obj){
   const m={id:obj.id,name:obj.name,mimeType:obj.mime,parents:[obj.parentId],appProperties:{novelV6Writer:writer,novelV6Intent:obj.intent,novelV6Derived:"INSTALL_LAYOUT"}};
   const v=novelV5Call_("drive",()=>Drive.Files.create(m,obj.body===null?null:Utilities.newBlob(obj.body,obj.mime),{fields:"id"}),"LAYOUT_CREATE");
   if(!v||v.id!==obj.id)throw Error("V6_INSTALL_CREATE_ID");
  }
  const env={writer:()=>writer,root,digest,idle,read:()=>read(key),write,fresh:()=>v6InstallFreshPropertyNames(Object.keys(props.getProperties()),retry,v6WorkspaceBootstrapRequestValid(read("NOVEL_V6_WORKSPACE_BOOTSTRAP_REQUEST"),writer)),allocate:count=>novelV5Call_("drive",()=>Drive.Files.generateIds({count,space:"drive",type:"files"}),"GENERATE_IDS").ids,meta:id=>io.meta(id,true),create,verify};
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
 }catch(e){let checkpoint=null;try{checkpoint=read(key);}catch(_){}const diagnostic=v6InstallDiagnostic07(e,checkpoint,budget.counts());return {status:e?.v5Deferred?"INSTALL_PROVIDER_DEFERRED":"INSTALL_REVIEW_REQUIRED",reason:/^(?:V6_INSTALL|ISOLATION)_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_SETUP_REVIEW",diagnostic,overall:"PARTIAL",activated:false,retryAt:Number(e?.retryAt)||null};}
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
 // Reproduce real My Drive adapter shape: driveId is absent from Drive JSON
 // but the adapter's returned object has driveId:undefined. Old full canonical
 // compare threw unsupported checkpoint value after successfully reading bytes.
 const metadata={id:"obj13",name:"NOVEL_V6_RUNTIME_JOBS.json",mime:"application/json",version:"1",size:"56",sha256Checksum:"a".repeat(64),modifiedTime:"2026-12-18T00:00:00Z",parents:["control"],trashed:false,ownedByMe:true,shared:false,driveId:undefined,appProperties:{novelV6Writer:"writer",novelV6Intent:"intent",novelV6Derived:"INSTALL_LAYOUT"},canDownload:true,canCopy:true};
 ok("real My Drive optional field reproduces old canonical failure",fails(()=>S.canonical(metadata)));
 ok("identical My Drive metadata including missing optional field is accepted",v6InstallSameMetadata(S,metadata,{...metadata}));
 const {driveId,...withoutDriveId}=metadata;ok("omitted and undefined provider field equivalent",v6InstallSameMetadata(S,metadata,withoutDriveId));
 for(const [key,value] of Object.entries({version:"2",sha256Checksum:"b".repeat(64),parents:["other"],shared:true,driveId:"shared-drive",appProperties:{...metadata.appProperties,novelV6Intent:"other"},size:"57",canDownload:false,modifiedTime:"2026-12-18T00:01:00Z"})){
  ok("changed metadata refused "+key,!v6InstallSameMetadata(S,metadata,{...metadata,[key]:value}));
 }
 ok("missing required metadata value refused",!v6InstallSameMetadata(S,metadata,{...metadata,version:undefined}));
 ok("null and nested unsupported values refused",!v6InstallSameMetadata(S,metadata,null)&&!v6InstallSameMetadata(S,metadata,{...metadata,appProperties:{novelV6Intent:undefined}}));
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
 const retry="NOVEL_V6_INSTALL_RETRY",token="NOVEL_V6_GITHUB_TOKEN";
 for(const keys of [[],[retry],[token],[token,retry]]){
  f=fixture();f.fresh=v6InstallFreshPropertyNames(keys,retry);
  ok("fresh installer accepts documented preconfigured keys "+keys.join(","),f.step().status==="INSTALL_LAYOUT_PROGRESS"&&f.writes===1&&f.allocations===1);
 }
 for(const key of ["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_INSTALL_STATE","NOVEL_V5_HEAD_v6_reading","UNRELATED_STATE"]){
  f=fixture();f.fresh=v6InstallFreshPropertyNames([token,key],retry);
  ok("token never permits adoption of existing state "+key,fails(()=>f.step())&&f.writes===0&&f.allocations===0);
 }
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
 if(repeat){
  const p=PropertiesService.getScriptProperties(),l=LockService.getScriptLock(),key="NOVEL_V6_SYNTHETIC_REPEAT_49";
  if(!l.tryLock(5000))throw Error("V6_ACCEPTANCE_BUSY");
  try{
   const raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),e=p.getProperty("NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE"),cfg=JSON.parse(raw||"null"),dg=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
   if(!e||cfg?.enabled!==false||cfg.publicWritesEnabled!==false||ScriptApp.getProjectTriggers().length||p.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_ACCEPTANCE_CHANGED");
   const next=JSON.stringify({schema:1,evidenceDigest:dg(e),configDigest:dg(NovelV5Store.canonical(cfg))}),old=p.getProperty(key);
   if(old&&old!==next)throw Error("V6_ACCEPTANCE_REPEAT_CHANGED");
   if(!old)p.setProperty(key,next);
   if(p.getProperty(key)!==next||p.getProperty("NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE")!==e||p.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_ACCEPTANCE_REPEAT_READBACK");
  }finally{l.releaseLock();}
 }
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
function novelV6BindFreshLegacySnapshot(requireDiscoveredPin=false){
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
   const meta=id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties",supportsAllDrives:true})),ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");};
   if(requireDiscoveredPin===true){
    const discovered=v6DiscoverFreshInput(S,{current,meta,ownerOnly,children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"}))},b,V6_FRESH_DISCOVERY_PIN,true);
    if(S.canonical(discovered)!==S.canonical(x[9]))throw Error("V6_FRESH_LEGACY_DISCOVERY_CHANGED");
   }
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

/* Owner-run fixed history discovery: exact direct-child chain, no global
 * name guessing, no public IDs, no automatic scope or token grants. */
const V6_FRESH_DISCOVERY_PIN=Object.freeze({
 chain:["GitHub_MAIN_Novel_Gemini全文閱讀資料庫","04_自動同步維護與AI操作指南","V6_固定舊索引保全_專用私人區"],
 name:"NOVEL_V6_LEGACY_SNAPSHOT_b2d706e_42b59578db8b648d.json",digest:"42b59578db8b648dd06cb2e3db8e92f507f2961f58c909b23867e1c92ef0b5fa",bytes:1903132,sourceCommit:"b2d706e9d40eab6794f994cfedf9a0b4be7b7a85",total:5381
});
function v6MatchesFreshDiscoveryPin(input,pin){return !!(input&&input.mode==="FRESH_MIRROR_REBUILD"&&input.ownerApproved===true&&input.digest===pin.digest&&input.bytes===pin.bytes&&input.sourceCommit===pin.sourceCommit&&input.total===pin.total);}
function v6DiscoverFreshInput(S,io,b,pin,approved){
 const id=v6SharedFileId,F="application/vnd.google-apps.folder",same=(a,z)=>S.canonical(a)===S.canonical(z),stable=(m,k,parent,name,mime)=>m&&m.id===k&&m.name===name&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&io.ownerOnly(k)===true;
 if(approved!==true||!io.current()||!b||b.isolated!==true||!id(b.rootId)||!Array.isArray(pin?.chain)||pin.chain.length!==3)throw Error("V6_DISCOVERY_APPROVAL");
 const blocked=new Set([b.rootId,b.mirrorId,b.journalFolderId,...(b.anchor||[]).map(x=>x.id)]),witness=[];
 let parent=b.rootId;
 function unique(parent,name,all){
  const page=io.children(parent,all?null:name);
  if(!page||page.incompleteSearch===true||page.nextPageToken||!Array.isArray(page.files)||page.files.length!==1||page.files[0].name!==name||!id(page.files[0].id)||blocked.has(page.files[0].id))throw Error("V6_DISCOVERY_AMBIGUOUS");
  return page.files[0].id;
 }
 for(const name of pin.chain){const k=unique(parent,name,false),m=io.meta(k);if(!stable(m,k,parent,name,F))throw Error("V6_DISCOVERY_PRIVATE_CHAIN");witness.push({m,k,parent,name,mime:F});blocked.add(k);parent=k;}
 const folderId=parent,fileId=unique(parent,pin.name,true),m=io.meta(fileId);
 if(!stable(m,fileId,parent,pin.name,"application/json")||m.sha256Checksum!==pin.digest||String(m.size)!==String(pin.bytes))throw Error("V6_DISCOVERY_SNAPSHOT");
 witness.push({m,k:fileId,parent,name:pin.name,mime:"application/json"});
 // Re-read each exact edge and provider version, including final singleton.
 for(let n=0;n<witness.length;n++){const w=witness[n],p=io.children(w.parent,n===witness.length-1?null:w.name);if(!p||p.incompleteSearch===true||p.nextPageToken||p.files?.length!==1||p.files[0].id!==w.k||p.files[0].name!==w.name||!same(w.m,io.meta(w.k))||!io.ownerOnly(w.k))throw Error("V6_DISCOVERY_CHANGED");}
 if(!io.current())throw Error("V6_DISCOVERY_CHANGED");
 const input={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId,folderId,digest:pin.digest,bytes:pin.bytes,sourceCommit:pin.sourceCommit,total:pin.total};
 v6FreshLegacyInput(input,b);return input;
}
function v6InstallDiscoveredInput(S,io,b,pin,approved){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),prior=io.input(),input=v6DiscoverFreshInput(S,io,b,pin,approved);
 if(prior&&!same(prior,input))throw Error("V6_DISCOVERY_INPUT_CONFLICT");
 if(!io.current()||!same(io.input(),prior))throw Error("V6_DISCOVERY_CHANGED");
 if(!prior)io.save(input);
 if(!same(io.input(),input))throw Error("V6_DISCOVERY_READBACK");
 return {status:"FRESH_LEGACY_INPUT_READY",overall:"PARTIAL",activated:false,total:input.total};
}
function novelV6DiscoverFreshLegacyInput(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_FRESH_LEGACY_INPUT",retry="NOVEL_V6_DISCOVERY_RETRY",idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_DISCOVERY_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_DISCOVERY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:10});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),b=setup.config?.bindings?.placement;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===b.rootId;
  const io={current,input:()=>JSON.parse(p.getProperty(key)||"null"),save:v=>p.setProperty(key,JSON.stringify(v)),meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";},children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"}))};
  // Calling this owner-only setup entry is the deliberate private migration
  // choice; the pin and exact owner-private chain still constrain it.
  return v6InstallDiscoveredInput(S,io,b,V6_FRESH_DISCOVERY_PIN,true);
 }catch(e){return {status:e?.v5Deferred?"FRESH_DISCOVERY_DEFERRED":"FRESH_DISCOVERY_REVIEW",reason:/^V6_DISCOVERY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_DISCOVERY_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6ImportInstalledFreshHistory(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_INSTALL_HISTORY_RETRY";
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length||p.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_DISCOVERY_NOT_IDLE");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:20});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_FRESH_LEGACY_INPUT","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),b=setup.config?.bindings?.placement;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const same=(a,z)=>S.canonical(a)===S.canonical(z);
  if(!v6MatchesFreshDiscoveryPin(x[9],V6_FRESH_DISCOVERY_PIN)||!same(v6FreshLegacyInput(x[9],b),x[10]))throw Error("V6_DISCOVERY_BINDING");
  const current=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&names.every((k,i)=>p.getProperty(k)===raw[i]);
  // Hold the same journal lock used by ordinary import. The wrapper checks
  // idle and the exact installer pins inside the lock before any transaction.
  const journal=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b),guard={...journal,lock:fn=>journal.lock(()=>{if(!current())throw Error("V6_DISCOVERY_CHANGED");return fn();}),importLegacyBatch:(...args)=>{if(!current())throw Error("V6_DISCOVERY_CHANGED");return journal.importLegacyBatch(...args);}};
  const r=novelV6ImportLegacyBatch_(guard,128);
  if(!current()||!r.complete||r.activeLocationHints!==0)throw Error("V6_DISCOVERY_HISTORY");
  return {status:"INSTALL_FRESH_HISTORY_READY_DISABLED",overall:"PARTIAL",activated:false,total:r.total,historyRecords:r.imported,activeLocationHints:0};
 }catch(e){return {status:e?.v5Deferred?"FRESH_HISTORY_DEFERRED":"FRESH_HISTORY_REVIEW",reason:/^V6_DISCOVERY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_HISTORY_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
// Single resumable owner entry; one bounded phase per call; no triggers.
function v6FreshInstallDispatch(env){
 const p=env.phase();
 if(p==="LAYOUT")return env.install();
 if(p==="DISCOVER")return env.discover();
 if(p==="BIND")return env.bind();
 if(p==="IMPORT")return env.importHistory();
 throw Error("V6_DISCOVERY_PHASE");
}
function novelV6InstallFreshMigration(){
 const p=PropertiesService.getScriptProperties(),r=v6FreshInstallDispatch({phase:()=>JSON.parse(p.getProperty("NOVEL_V6_INSTALL_STATE")||"null")?.phase!=="READY"?"LAYOUT":!p.getProperty("NOVEL_V6_FRESH_LEGACY_INPUT")?"DISCOVER":!p.getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")?"BIND":"IMPORT",install:novelV6InstallPrivate,discover:novelV6DiscoverFreshLegacyInput,bind:()=>novelV6BindFreshLegacySnapshot(true),importHistory:novelV6ImportInstalledFreshHistory});
 console.log(JSON.stringify(r));return r;
}
/* Capacity witness for a pinned full Git tree, not permission to copy. */
function v6FreshCapacityPlan(tree,head,quota){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
 if(!hex(head)||!tree||!hex(tree.sha)||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_CAPACITY_TREE");
 let bytes=0,count=0,oversize=0,max=0;const seen=new Set();
 for(const e of tree.tree){if(!e||typeof e.path!=="string"||!e.path||seen.has(e.path))throw Error("V6_CAPACITY_PATH");seen.add(e.path);if(e.type!=="blob"||!e.path.startsWith("小說/"))continue;if(!hex(e.sha)||!Number.isSafeInteger(e.size)||e.size<0||!Number.isSafeInteger(bytes+e.size))throw Error("V6_CAPACITY_BLOB");bytes+=e.size;count++;max=Math.max(max,e.size);if(e.size>20*1024*1024)oversize++;}
 const limit=num(quota?.limit),usage=num(quota?.usage),free=limit!==null&&usage!==null&&limit>=usage?limit-usage:null,reserve=Math.max(100*1024*1024,Math.ceil(bytes*0.25)),target=bytes+reserve;
 return {status:free===null?"CAPACITY_UNKNOWN":free<target?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT",head,tree:tree.sha,paths:count,rawBytes:bytes,largestBytes:max,oversize,reserveBytes:reserve,plannedBytes:target,freeBytes:free,fullLibraryVerified:false,activated:false,excludesFutureGrowthAndOtherPreservation:true};
}
function novelV6FreshCapacityPreview(){
 const p=PropertiesService.getScriptProperties(),retry="NOVEL_V6_CAPACITY_RETRY";if(novelV5ActiveBudget_)throw Error("V6_CAPACITY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:15,drive:15,blob:5});novelV5ActiveBudget_=budget;
 try{const head=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+head),tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1"),quota=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;if(tree.sha!==c.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_CAPACITY_HEAD_CHANGED");return v6FreshCapacityPlan(tree,head,quota);}
 catch(e){return {status:e?.v5Deferred?"CAPACITY_DEFERRED":"CAPACITY_REVIEW",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6FreshDiscovery(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},p=V6_FRESH_DISCOVERY_PIN,b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"parent",name:"p"},{id:"mirror",name:"小說"}],isolated:true},F="application/vnd.google-apps.folder";
 function fixture(){const f={live:true,approved:true,input:null,saves:0,rows:[],changed:false};let parent="root";[...p.chain,p.name].forEach((name,i)=>{const id="a"+i;f.rows.push({id,name,parents:[parent],mimeType:i===3?"application/json":F,version:"1",ownedByMe:true,shared:false,trashed:false,...(i===3?{size:String(p.bytes),sha256Checksum:p.digest}:{})});parent=id;});const io={current:()=>f.live,input:()=>f.input,save:v=>{f.saves++;f.input=v;},meta:k=>({...f.rows.find(x=>x.id===k)}),ownerOnly:k=>f.approved,children:(id,name)=>({files:f.rows.filter(x=>x.parents[0]===id&&(name===null||x.name===name)).map(x=>({id:x.id,name:x.name}))})};f.io=io;f.run=()=>v6InstallDiscoveredInput(S,io,b,p,true);return f;}
 let f=fixture();ok("exact chain installed only privately",f.run().status==="FRESH_LEGACY_INPUT_READY"&&f.input.fileId==="a3"&&f.saves===1);
 ok("rerun no duplicate write",f.run().status==="FRESH_LEGACY_INPUT_READY"&&f.saves===1);
 ok("owner installer refuses a different fixed snapshot pin",v6MatchesFreshDiscoveryPin(f.input,p)&&!v6MatchesFreshDiscoveryPin({...f.input,digest:"f".repeat(64)},p)&&!v6MatchesFreshDiscoveryPin({...f.input,total:1},p));
 f=fixture();f.rows.push({...f.rows[0],id:"duplicate"});ok("duplicate named folder rejected",fails(f.run)&&f.saves===0);
 f=fixture();f.rows.push({...f.rows[3],id:"extra",name:"other"});ok("snapshot folder must be singleton",fails(f.run)&&!f.input);
 f=fixture();f.rows[1].shared=true;ok("shared ancestor rejected",fails(f.run)&&!f.input);
 f=fixture();f.approved=false;ok("owner permission required",fails(f.run)&&!f.input);
 f=fixture();f.rows[3].sha256Checksum="f".repeat(64);ok("wrong digest rejected",fails(f.run)&&!f.input);
 f=fixture();const children=f.io.children;f.io.children=(id,n)=>({...children(id,n),nextPageToken:"more"});ok("partial results rejected",fails(f.run));
 f=fixture();const meta=f.io.meta;let hits=0;f.io.meta=k=>({...meta(k),version:String(++hits)});ok("changed witness blocked",fails(f.run)&&!f.input);
 f=fixture();f.run();f.input={...f.input,fileId:"foreign"};ok("existing binding input cannot be replaced",fails(f.run)&&f.saves===1);
 f=fixture();ok("no explicit owner choice rejected",fails(()=>v6InstallDiscoveredInput(S,f.io,b,p,false))&&!f.input);
 const e={phase:()=> "LAYOUT",install:()=>1,discover:()=>2,bind:()=>3,importHistory:()=>4};ok("bounded dispatch covers all phases",["LAYOUT","DISCOVER","BIND","IMPORT"].every((phase,i)=>v6FreshInstallDispatch({...e,phase:()=>phase})===i+1));
 const head="a".repeat(40),tree={sha:"b".repeat(40),truncated:false,tree:[{type:"blob",path:"小說/P/a.txt",sha:head,size:100},{type:"blob",path:"tools/a",sha:head,size:1000}]};
 ok("capacity counts novel paths only",v6FreshCapacityPlan(tree,head,{limit:"200000000",usage:"0"}).status==="CAPACITY_BASELINE_SUFFICIENT"&&v6FreshCapacityPlan(tree,head,{}).rawBytes===100);
 ok("missing quota or insufficient headroom never green",v6FreshCapacityPlan(tree,head,{}).status==="CAPACITY_UNKNOWN"&&v6FreshCapacityPlan(tree,head,{limit:"1000",usage:"900"}).status==="CAPACITY_REVIEW");
 ok("truncated tree or duplicate path rejected",fails(()=>v6FreshCapacityPlan({...tree,truncated:true},head,{}))&&fails(()=>v6FreshCapacityPlan({...tree,tree:[...tree.tree,tree.tree[0]]},head,{})));
 return out;
}

/* One-time, pre-runtime private controls. Original READY bindings and seals
 * remain untouched. The active pair is one script property, committed only
 * after both immutable files and all live source witnesses verify. */
const V6_PRIVATE_CONTROL_ACTIVE="NOVEL_V6_PRIVATE_CONTROL_ACTIVE";
const V6_PRIVATE_CONTROL_PENDING="NOVEL_V6_PRIVATE_CONTROL_PENDING";
function v6CompileInstalledPrivateDraft(core,format,input){
 const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),seg=x=>typeof x==="string"&&x&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&x!=="."&&x!==".."&&!x.startsWith("."),DOC="application/vnd.google-apps.document";
 if(!input||input.schema!==1||input.authority!=="PRIVATE_REVIEW_DRAFT"||!safeId(input.rootId)||!hash(input.gitCommit)||!Array.isArray(input.sources)||input.sources.length>500||!input.routes||!input.jobs||input.jobs.schema!==1||input.jobs.ownerApproved!==true||!Number.isSafeInteger(input.jobs.revision)||input.jobs.revision<1||!Array.isArray(input.jobs.jobs))throw Error("CONTROL_DRAFT_INPUT");
 core.validate(input.routes);
 const routes=JSON.parse(JSON.stringify(input.routes)),jobs=JSON.parse(JSON.stringify(input.jobs));
 const existing=[...(jobs.autoDrive||[]),...(jobs.autoNative||[])];
 if(existing.some(x=>x.routeRevision!==routes.revision||!routes.rules.some(r=>r.key===x.routeKey)))throw Error("CONTROL_DRAFT_STALE_ROUTE_POLICY");
 const ids=new Set(),keys=new Set(),dest=new Set(),resolved=[];
 for(const s of input.sources){
  if(!s||s.reviewed!==true||s.privateOwnerVerified!==true||s.shared!==false||s.mime!==DOC||!safeId(s.id)||s.parentId!==input.rootId||!seg(s.name)||!safeId(s.key)||!seg(s.project)||!safeId(s.projectId)||!safeId(s.lineId)||!hash(s.exportGitBlob)||!Number.isSafeInteger(s.exportBytes)||s.exportBytes<1||!Number.isFinite(Date.parse(s.modifiedAt))||!Array.isArray(s.relativeFolder)||s.relativeFolder.length<1||s.relativeFolder.length>3||s.relativeFolder.some(x=>!seg(x))||s.relativeFolder.at(-1)!=="Drive來源保全_非正史"||!seg(s.leaf)||!s.leaf.endsWith(".txt")||ids.has(s.id)||keys.has(s.key))throw Error("CONTROL_DRAFT_SOURCE");
  const path=["小說",s.project,...s.relativeFolder,s.leaf].join("/");
  if(dest.has(path)||routes.rules.some(r=>r.key===s.key||r.sourceId===s.id||r.kind==="file"&&r.destination===path)||jobs.jobs.some(j=>j.sourceId===s.id)||jobs.nativeSources?.some(j=>j.sourceId===s.id))throw Error("CONTROL_DRAFT_EXISTING_ROUTE_REVIEW");
  ids.add(s.id);keys.add(s.key);dest.add(path);
  const rule={key:s.key,kind:"file",sourceId:s.id,parentId:s.parentId,sourceName:s.name,destination:path,layout:"plain",format:"native_text",reviewed:true,projectId:s.projectId,lineId:s.lineId,edition:"unselected"};
  routes.rules.push(rule);
  resolved.push({rule,source:s});
 }
 if(resolved.length){
  if(routes.revision>=Number.MAX_SAFE_INTEGER||jobs.revision>=Number.MAX_SAFE_INTEGER)throw Error("CONTROL_DRAFT_REVISION");
  // Revision-dependent grants are deliberately not silently widened. If a
  // previous route is present, the owner must explicitly repin them together.
  if(existing.length)throw Error("CONTROL_DRAFT_EXISTING_GRANTS_REPIN_REQUIRED");
  routes.revision++;jobs.revision++;
 }
 core.validate(routes);
 const routeProofs=[];
 for(const {rule,source:s} of resolved){
  // The connector's normalized metadata may omit Drive version. A synthetic
  // version here tests format planning only; live GAS must resolve actual
  // current version independently before reading or writing anything.
  const m={id:s.id,name:s.name,mime:s.mime,parents:[s.parentId],version:"1",trashed:false},route=core.resolve(routes,m,{}),plan=format.plan(m,route);
  if(route.status!=="ROUTED"||route.path!==rule.destination||plan.status!=="PLANNED"||plan.representations.length!==2)throw Error("CONTROL_DRAFT_ROUTE_CONFLICT");
  routeProofs.push({key:s.key,projectId:s.projectId,lineId:s.lineId,proposedPath:route.path,exportGitBlob:s.exportGitBlob,exportBytes:s.exportBytes,sourceVersionRequiresLiveCheck:true,representationCount:plan.representations.length});
 }
 jobs.autoDrive=[...(jobs.autoDrive||[]),...resolved.map(({rule})=>({routeKey:rule.key,routeRevision:routes.revision,privateApproved:true,publicPlacementRequested:false,representations:["NATIVE_TEXT","NATIVE_DOCX"]}))];
 jobs.autoNative=[...(jobs.autoNative||[]),...resolved.map(({rule})=>({routeKey:rule.key,routeRevision:routes.revision,privateApproved:true,captureImages:true,captureRevisionExports:true}))];
 // These JSON values are draft replacement candidates only. The actual
 // owner-controlled binding, seals, route revision and source must be checked.
 return {schema:1,authority:"PRIVATE_DRAFT_NOT_INSTALLED",requiresOwnerReview:true,gitCommit:input.gitCommit,routeTableCandidate:routes,jobsTableCandidate:jobs,routeProofs,publicWritesAuthorized:false,canonSelected:false,physicalPlacementVerified:false,sourceVersionVerified:false};
}

function v6PrivateControlObjects(S,plan,draft,ids,digest,byteLength){
 const route=JSON.stringify(draft.routeTableCandidate),jobs=JSON.stringify(draft.jobsTableCandidate),F="application/vnd.google-apps.folder";
 if(!Array.isArray(ids)||ids.length!==3||!ids.every(v6SharedFileId)||new Set([plan.root,plan.folderId,...plan.controlIds,...ids]).size!==5+plan.controlIds.length)throw Error("V6_CONTROL_IDS");
 const specs=[{id:ids[0],parent:plan.folderId,name:"NOVEL_V6_PRIVATE_CONTROLS_R2",mime:F,body:null},{id:ids[1],parent:ids[0],name:"NOVEL_RULE_ROUTES.json",mime:"application/json",body:route},{id:ids[2],parent:ids[0],name:"NOVEL_V6_RUNTIME_JOBS.json",mime:"application/json",body:jobs}].map(o=>({...o,intent:digest(S.canonical(["V6_PRIVATE_CONTROL",plan.pin,o.id,o.parent,o.name,o.body===null?null:digest(o.body)]))}));
 const bind=o=>({writerId:plan.writer,folderId:ids[0],fileId:o.id,bytes:byteLength(o.body),digest:digest(o.body),ownerApproved:true});
 const rb={...bind(specs[1]),controlFolderId:ids[0]},jb=bind(specs[2]);
 if([rb,jb].some(b=>b.bytes<2||b.bytes>1048576))throw Error("V6_CONTROL_SIZE");
 return {specs,active:{schema:1,writerId:plan.writer,rootId:plan.root,setupPin:plan.pin,parentFolderId:plan.folderId,route:rb,jobs:jb,routeSeal:{writerId:plan.writer,fileId:rb.fileId,controlFolderId:rb.folderId,revision:draft.routeTableCandidate.revision,digest:rb.digest},publicWritesAuthorized:false,...(draft.reviewCarrier?{reviewCarrier:draft.reviewCarrier}:{})}};
}
function v6ValidatePrivateActive(S,a,baseRoute,baseJobs,writer){
 const id=v6SharedFileId,h=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),r=a?.route,j=a?.jobs,s=a?.routeSeal;
 if(!a||a.schema!==1||a.writerId!==writer||!id(a.rootId)||!h(a.setupPin)||a.publicWritesAuthorized!==false||!baseRoute||!baseJobs||a.parentFolderId!==baseRoute.folderId||a.parentFolderId!==baseJobs.folderId||!r||!j||r.folderId!==j.folderId||r.controlFolderId!==r.folderId||new Set([a.rootId,a.parentFolderId,baseRoute.fileId,baseJobs.fileId,r.folderId,r.fileId,j.fileId]).size!==7||[r,j].some(b=>b.writerId!==writer||b.ownerApproved!==true||!id(b.folderId)||!id(b.fileId)||!h(b.digest)||!Number.isSafeInteger(b.bytes)||b.bytes<2||b.bytes>1048576)||!s||s.writerId!==writer||s.fileId!==r.fileId||s.controlFolderId!==r.folderId||s.digest!==r.digest||!Number.isSafeInteger(s.revision)||s.revision<2)throw Error("V6_CONTROL_ACTIVE_INVALID");
 if(s.revision===2){if(a.refresh!==undefined)throw Error("V6_CONTROL_REFRESH_RECEIPT");}
 else {const u=a.refresh;if(!u||u.previousRevision!==s.revision-1||!h(u.previousRouteDigest)||!h(u.previousJobsDigest)||!h(u.carrierDigest)||!id(u.carrierId)||!Array.isArray(u.initialIds)||u.initialIds.length!==3||!u.initialIds.every(id)||u.initialIds[0]!==r.folderId||new Set([a.rootId,a.parentFolderId,baseRoute.fileId,baseJobs.fileId,...u.initialIds,r.fileId,j.fileId,u.carrierId]).size!==10)throw Error("V6_CONTROL_REFRESH_RECEIPT");}
 return a;
}
function v6CheckPrivateControlFolder(w,m){if(w.active&&m?.id===w.binding.folderId&&(!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==w.active.parentFolderId))throw Error("V6_CONTROL_PARENT_CHANGED");return m;}
function v6EffectivePrivateControl(props,name,writer){
 const activeRaw=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE),baseRaw=props.getProperty(name),isRoute=name==="NOVEL_V6_ROUTE_TABLE_BINDING",isJobs=name==="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const base=JSON.parse(baseRaw||"null");
 const pending=props.getProperty(V6_PRIVATE_CONTROL_PENDING);
 if(!activeRaw&&pending&&(isRoute||isJobs))throw Error("V6_CONTROL_PENDING_REVIEW");
 if(!activeRaw||!isRoute&&!isJobs)return {binding:base,active:null,current:()=>props.getProperty(name)===baseRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===activeRaw};
 const routeRaw=props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING"),jobsRaw=props.getProperty("NOVEL_V6_RUNTIME_JOBS_BINDING"),a=v6ValidatePrivateActive(NovelV5Store,JSON.parse(activeRaw),JSON.parse(routeRaw||"null"),JSON.parse(jobsRaw||"null"),writer),state=JSON.parse(pending||"null");
 if(!state||state.schema!==1||state.next!==3||state.setupPin!==a.setupPin||NovelV5Store.canonical(state.ids)!==NovelV5Store.canonical(a.refresh?.initialIds||[a.route.folderId,a.route.fileId,a.jobs.fileId]))throw Error("V6_CONTROL_ACTIVE_RECEIPT");
 return {binding:isRoute?a.route:a.jobs,active:a,current:()=>props.getProperty(name)===baseRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===activeRaw&&props.getProperty(V6_PRIVATE_CONTROL_PENDING)===pending&&props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING")===routeRaw&&props.getProperty("NOVEL_V6_RUNTIME_JOBS_BINDING")===jobsRaw};
}
function v6PrivateControlStep(S,env,plan,input){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),current=()=>env.current()===true;
 if(!current()||!input||input.ownerApproved!==true||input.rootId!==plan.root||input.sources?.length<1||input.sources?.length>20||!same(input.routes,{schema:1,revision:1,rules:[]})||!same(input.jobs,{schema:1,ownerApproved:true,revision:1,jobs:[]}))throw Error("V6_CONTROL_REVIEW_INPUT");
 const draft=v6CompileInstalledPrivateDraft(createRuleCore(),createV6FormatPolicy(),input),pin=env.digest(S.canonical(input));
 if(input.mirrorReview!==undefined){draft.jobsTableCandidate.autoMirror=v6PreparedMirrorPolicy(input);}
 if(input.carrier!==undefined){if(!v6SharedFileId(input.carrier.fileId)||!v6SharedFileId(input.carrier.folderId)||input.carrier.fileId===input.carrier.folderId||input.carrier.digest!==V6_REVIEW46_PIN.digest||input.carrier.bytes!==V6_REVIEW46_PIN.bytes)throw Error("V6_CONTROL_CARRIER_PIN");draft.reviewCarrier=input.carrier;}
 let state=env.pending();
 if(!state){
  if(env.active())throw Error("V6_CONTROL_ALREADY_ACTIVE");
  if(!env.sources(input.sources))throw Error("V6_CONTROL_SOURCE_CHANGED");
  state={schema:1,setupPin:plan.pin,inputPin:pin,ids:env.allocate(),next:0};
  v6PrivateControlObjects(S,plan,draft,state.ids,env.digest,env.byteLength);env.save(state);
 }
 if(state.schema!==1||state.setupPin!==plan.pin||state.inputPin!==pin||!Number.isSafeInteger(state.next)||state.next<0||state.next>3)throw Error("V6_CONTROL_PENDING_CHANGED");
 const objects=v6PrivateControlObjects(S,plan,draft,state.ids,env.digest,env.byteLength),stable=()=>current()&&same(env.pending(),state);
 const active=env.active();
 if(active){
  if(state.next!==3||!same(active,objects.active)||!objects.specs.every(env.verify)||!stable())throw Error("V6_CONTROL_ACTIVE_CONFLICT");
  return {status:"PRIVATE_CONTROLS_READY_DISABLED",overall:"PARTIAL",activated:false,routeCount:draft.routeProofs.length};
 }
 if(!stable()||!env.sources(input.sources)||!stable())throw Error("V6_CONTROL_SOURCE_CHANGED");
 if(state.next<3){
  const o=objects.specs[state.next];
  if(state.next>0&&!env.verify(objects.specs[0]))throw Error("V6_CONTROL_PARENT_CHANGED");
  if(!env.exists(o.id)){if(!stable()||env.active())throw Error("V6_CONTROL_STATE_CHANGED");env.create(o);}
  if(!env.verify(o)||!stable()||env.active())throw Error("V6_CONTROL_OBJECT_READBACK");
  env.save({...state,next:state.next+1});
  return {status:"PRIVATE_CONTROLS_PROGRESS",completed:state.next+1,total:3,overall:"PARTIAL",activated:false};
 }
 if(!objects.specs.every(env.verify)||!stable()||env.active())throw Error("V6_CONTROL_FINAL_REVIEW");
 env.commit(objects.active);
 if(!same(env.active(),objects.active)||!stable())throw Error("V6_CONTROL_COMMIT_READBACK");
 return {status:"PRIVATE_CONTROLS_READY_DISABLED",overall:"PARTIAL",activated:false,routeCount:draft.routeProofs.length};
}
function novelV6InstallReviewedPrivateControls(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_PRIVATE_CONTROL_RETRY",inputKey="NOVEL_V6_PRIVATE_REVIEW_INPUT";
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_CONTROL_NOT_IDLE");
 const history=novelV6ImportInstalledFreshHistory();
 if(history.status!=="INSTALL_FRESH_HISTORY_READY_DISABLED")return {status:"PRIVATE_CONTROLS_HISTORY_REQUIRED",overall:"PARTIAL",activated:false};
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_CONTROL_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:160,blob:40});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING",inputKey],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),byteLength=s=>Utilities.newBlob(s,"application/json").getBytes().length;
  const plan=v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root()),same=(a,b)=>S.canonical(a)===S.canonical(b);
  if(!x[9]||x[9].mode!=="FRESH_MIRROR_REBUILD"||x[9].writerId!==writer||x[9].rootId!==plan.root||!v6MatchesFreshDiscoveryPin(x[9],V6_FRESH_DISCOVERY_PIN))throw Error("V6_CONTROL_HISTORY_BINDING");
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===plan.root;
  const dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_CONTROL_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),meta=id=>io.meta(id,true),ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";};
  const priv=(m,id,parent,mime)=>m&&m.id===id&&m.mime===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  if(x[10]?.carrier){const fresh=v6ReadReviewCarrier(S,novelV6ReviewCarrierIO_(current,p,inputKey),plan.root,V6_REVIEW46_PIN,true);if(!same(fresh,x[10]))throw Error("V6_CONTROL_CARRIER_CHANGED");}
 const control=meta(plan.folderId);
  if(!priv(control,plan.folderId,plan.root,"application/vnd.google-apps.folder")||control.appProperties?.novelV6Writer!==writer||control.appProperties?.novelV6Derived!=="INSTALL_LAYOUT")throw Error("V6_CONTROL_PARENT");
  const verify=o=>{const m=meta(o.id);if(!priv(m,o.id,o.parent,o.mime)||m.name!==o.name||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Intent!==o.intent||m.appProperties?.novelV6Derived!=="PRIVATE_CONTROL_INSTALL")return false;if(o.body===null)return true;const b=novelV5Call_("blob",()=>DriveApp.getFileById(o.id).getBlob());return b.getBytes().length===byteLength(o.body)&&b.getDataAsString("UTF-8")===o.body&&same(m,meta(o.id));};
  const sources=rows=>rows.every(s=>{const m=meta(s.id);if(!priv(m,s.id,plan.root,"application/vnd.google-apps.document")||m.name!==s.name||m.canDownload!==true||Date.parse(m.modifiedTime)!==Date.parse(s.modifiedAt)||!m.version||m.appProperties?.novelV6Writer)return false;const bytes=io.readSource(m,{key:"NATIVE_TEXT",method:"EXPORT",mime:"text/plain"},{maxBytes:8*1024*1024});return bytes.length===s.exportBytes&&nsSha_(bytes)===s.exportGitBlob&&same(m,meta(s.id))&&ownerOnly(s.id);});
  const read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,v)=>{const t=JSON.stringify(v);p.setProperty(k,t);if(p.getProperty(k)!==t)throw Error("V6_CONTROL_PROPERTY_READBACK");};
  return v6PrivateControlStep(S,{current,pending:()=>read(V6_PRIVATE_CONTROL_PENDING),save:v=>write(V6_PRIVATE_CONTROL_PENDING,v),active:()=>read(V6_PRIVATE_CONTROL_ACTIVE),commit:v=>write(V6_PRIVATE_CONTROL_ACTIVE,v),digest,byteLength,sources,allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:3,space:"drive",type:"files"})).ids,exists:id=>!!meta(id),verify,create:o=>{const r=novelV5Call_("drive",()=>Drive.Files.create({id:o.id,name:o.name,mimeType:o.mime,parents:[o.parent],appProperties:{novelV6Writer:writer,novelV6Intent:o.intent,novelV6Derived:"PRIVATE_CONTROL_INSTALL"}},o.body===null?null:Utilities.newBlob(o.body,o.mime),{fields:"id"}));if(r?.id!==o.id)throw Error("V6_CONTROL_CREATE_ID");}},plan,x[10]);
 }catch(e){return {status:e?.v5Deferred?"PRIVATE_CONTROLS_DEFERRED":"PRIVATE_CONTROLS_REVIEW",reason:/^V6_CONTROL_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_CONTROL_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6PrivateControlInstall(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},h="a".repeat(40),plan={writer:"writer",root:"root",folderId:"control",controlIds:["oldj","oldr","olds"],pin:"a".repeat(64)},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},input={schema:1,authority:"PRIVATE_REVIEW_DRAFT",ownerApproved:true,rootId:"root",gitCommit:h,routes:{schema:1,revision:1,rules:[]},jobs:{schema:1,ownerApproved:true,revision:1,jobs:[]},sources:[{id:"doc1",key:"r1",parentId:"root",name:"未定稿",mime:"application/vnd.google-apps.document",privateOwnerVerified:true,shared:false,reviewed:true,project:"作品",projectId:"p1",lineId:"noncanon",relativeFolder:["03_互動文案","Drive來源保全_非正史"],leaf:"未定稿.txt",exportGitBlob:h,exportBytes:25,modifiedAt:"2026-12-12T00:00:00Z"}]};
 function fixture(){const f={pending:null,active:null,live:true,source:true,files:new Map(),creates:0,alloc:0,commits:0,lost:false};const e={current:()=>f.live,pending:()=>f.pending,save:v=>f.pending=JSON.parse(JSON.stringify(v)),active:()=>f.active,commit:v=>{f.commits++;f.active=v;},digest,byteLength:s=>unescape(encodeURIComponent(s)).length,sources:()=>f.source,allocate:()=>{f.alloc++;return ["newfolder","newroute","newjobs"];},exists:id=>f.files.has(id),verify:o=>S.canonical(f.files.get(o.id)||null)===S.canonical(o),create:o=>{f.creates++;f.files.set(o.id,o);if(f.lost)throw Error("lost");}};f.run=(x=input)=>v6PrivateControlStep(S,e,plan,x);f.finish=()=>{for(let i=0;i<4;i++)f.run();};return f;}
 let f=fixture();f.run();f.run();f.run();ok("no effective control before both files verified",!f.active&&f.creates===3);f.run();ok("single pointer pair commit",f.active?.route.fileId==="newroute"&&f.active?.jobs.fileId==="newjobs"&&f.commits===1&&f.active.publicWritesAuthorized===false);ok("repeat uses existing immutable pair",f.run().status==="PRIVATE_CONTROLS_READY_DISABLED"&&f.creates===3&&f.commits===1);
 f=fixture();f.lost=true;ok("lost create retains reserved IDs",fail(f.run)&&f.pending.next===0&&f.creates===1);f.lost=false;f.finish();ok("resume avoids duplicate create",f.creates===3&&f.alloc===1);
 f=fixture();f.run();f.source=false;ok("changed live source blocks installation",fail(f.run)&&!f.active);
 f=fixture();f.run();ok("changed reviewed input blocked",fail(()=>f.run({...input,gitCommit:"b".repeat(40)}))&&!f.active);
 f=fixture();f.run();f.run();f.run();f.files.get("newroute").body="changed";ok("tampered file blocks commit",fail(f.run)&&!f.active);
 f=fixture();ok("owner and empty baseline required",fail(()=>f.run({...input,ownerApproved:false}))&&fail(()=>f.run({...input,jobs:{...input.jobs,autoReading:true}}))&&!f.pending);
 f=fixture();ok("public or canon paths not compiled",fail(()=>f.run({...input,sources:[{...input.sources[0],relativeFolder:["01_章節"]}]}))&&!f.pending);
 f=fixture();f.live=false;ok("active runtime rejects setup",fail(f.run)&&!f.pending);
 f=fixture();f.finish();const baseR={folderId:"control",fileId:"oldr"},baseJ={folderId:"control",fileId:"oldj"};ok("validate active pair and reject mixed seal",v6ValidatePrivateActive(S,f.active,baseR,baseJ,"writer")===f.active&&fail(()=>v6ValidatePrivateActive(S,{...f.active,routeSeal:{...f.active.routeSeal,fileId:"oldr"}},baseR,baseJ,"writer")));
 const m=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseR)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJ)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(f.active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify(f.pending)]]),props={getProperty:k=>m.get(k)||null};const pair=v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer");ok("same pointer provides both bindings and detects race",pair.binding.fileId==="newroute"&&v6EffectivePrivateControl(props,"NOVEL_V6_RUNTIME_JOBS_BINDING","writer").binding.fileId==="newjobs"&&pair.current());ok("active folder must stay inside sealed parent",v6CheckPrivateControlFolder(pair,{id:"newfolder",parents:["control"]}).id==="newfolder"&&fail(()=>v6CheckPrivateControlFolder(pair,{id:"newfolder",parents:["foreign"]})));m.delete(V6_PRIVATE_CONTROL_ACTIVE);ok("missing pointer after reservation fails closed",!pair.current()&&fail(()=>v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer")));m.delete(V6_PRIVATE_CONTROL_PENDING);ok("pristine baseline still works",v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer").binding.fileId==="oldr");
 return out;
}

/* Private, fixed review carrier. No private source IDs/names in code.
 * The owner-run entry explicitly chooses the pinned draft; no automatic
 * authorization from the mere presence of a Drive file. */
const V6_REVIEW46_PIN=Object.freeze({
 chain:["GitHub_MAIN_Novel_Gemini全文閱讀資料庫","04_自動同步維護與AI操作指南","V6_私人配置供應_專用區"],name:"NOVEL_V6_PRIVATE_REVIEW_46.txt",bytes:5781,digest:"fa9d861e5c252cb1461226ba8256f01230949642791937f1ae78268a994c6c5c",head:"885676cce2d880dbe4858975bedebf879fadcbf6",tree:"a2070feb3f866e46372335f3f1342cf8382a1c26",sources:3
});
function v6ValidateMirrorReview(input){
 const r=input?.mirrorReview,hex=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!r||r.schema!==1||r.authority!=="PRIVATE_MIRROR_REVIEW_DRAFT"||!hex(r.head)||r.head!==input.gitCommit||!hex(r.tree)||!Number.isSafeInteger(r.eligible)||r.eligible<1||!Number.isSafeInteger(r.held)||r.held<0||!Number.isSafeInteger(r.eligibleBytes)||r.eligibleBytes<0||!Array.isArray(r.policy)||!r.policy.length||r.policy.length>1000||r.policy.some(p=>!p||p.prefix?.split("/").length!==2||p.privateMirrorApproved!==true||p.versionArchiveApproved!==true||Object.keys(p).sort().join(",")!=="extensions,prefix,privateMirrorApproved,versionArchiveApproved"))throw Error("V6_REVIEW_MIRROR_POLICY");
 v6MirrorScopeResolver(r.policy,20*1024*1024);
 return r;
}
// Exact public Git paths from the fixed 20:20 V3 index that the base
// format/prefix resolver would otherwise admit. These remain held, not deleted.
// This list contains no Drive IDs or private review-source data.
const V6_REVIEW46_EXCLUDED_PATHS=Object.freeze([
 "小說/00_總索引與交接/Drive回補與圖像核驗/圖像/圖鑑V3機器索引.json",
 "小說/Backrooms：無盡層級（沈耀重寫版）/09_新版正文試寫/Gemini重修線_原文封存/第024章_拆掉吊帶、跨過酷熱與問號的長路，與夕陽棧橋上的魚類圖鑑.txt",
 "小說/Backrooms：無盡層級（沈耀重寫版）/10_獨立設定總包_2026-11-03/00_完整文字下載分冊/Backrooms_沈耀_完整設定五冊_2026-11-03.zip",
 "小說/Grave-Digger（地下戰爭同人世界線）/006_全武器及Mod改裝圖鑑.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/00_最新版閱讀導航.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_001.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_002.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_003.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_004.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_005.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_006.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_007.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_008.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_009.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_010.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_011.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_012.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_013.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_014.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_015.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_016.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_017.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_018.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_019.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_020.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_021.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_022.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_023.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_024.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_025.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_026.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_027.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_028.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_029.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/README.md",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/20261110_第三十五批12份_交接勘誤與版本QA_候選暫存_未登記.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/20261111_第三十五批12份_交接勘誤與版本QA_暫存續接複核_全文語義v2.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫待原子化缺口清冊.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫物理清冊.json",
 "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/70卷完整研究文庫/00_來源與版本清冊.json",
 "小說/巨構世界（法月懷造物）/07_候選故事與場景/20261113_懸索渡口的夜半音叉_千絲懸庭外圍中轉港獨立試演_非正史.md",
 "小說/巨構世界（法月懷造物）/08_交接勘誤與決議/20261113_Gemini第九輪中轉港試演_獨立QA與第八輪P0P1修正核驗_非正史.md",
 "小說/巨構世界（法月懷造物）/09_跨AI原始來源/20261113_Gemini第九輪千絲懸庭外圍中轉港篇_因果修正與小說試演全錄_非正史.md",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-28/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-29/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-29/automation-manual-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-6ae068b025108191b1816798fe06559d.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-bedtime-6ae077ef7de48191adb87a13fe6d6614.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-02/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-05/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-07/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-08/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-09/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-10/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-11/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-12/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-13/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-14/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-15/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-16/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-17/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-18/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-20/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-21/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-22/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-23/automation-day-6ae077d0126481918551dc56188c8e3b.json"
]);
/* Exact reviewed historical raw bytes only; no future extension-wide grant.
 * Active formats are stored as inert octet-stream, never executed or converted.
 * These entries originate from the public fixed Git tree / 47a review.
 * No hidden paths or control/history guard bypass. */
const V6_REVIEW47_RAW_HEAD="885676cce2d880dbe4858975bedebf879fadcbf6";
const V6_REVIEW47_RAW_TREE="a2070feb3f866e46372335f3f1342cf8382a1c26";
const V6_REVIEW47_EXACT_RAW=Object.freeze([
 {
  "path": "小說/00_總索引與交接/Drive回補與圖像核驗/同步維護原件/test_novel_full_delta.js",
  "blob": "e4f62d370b1c76fd038e05a458c8b64dee7c6878",
  "bytes": 7280
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35A_晴眠蜜庭一樓方位_現行示意.svg",
  "blob": "58da69e7191ea25a47e009976ef3cb57e95d7293",
  "bytes": 15633
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35D_晴眠蜜庭二樓客房方位.svg",
  "blob": "36eba14a61e74f38ffc489ef27b130bae777c278",
  "bytes": 6131
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35E_晴眠蜜庭三樓私人方位.svg",
  "blob": "d6cd3ebbfae38dcd4a482ee37aefdd59a9bea80c",
  "bytes": 5252
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35F_晴眠蜜庭地下室方位.svg",
  "blob": "145ee172fc121575655048d4e58db70f36e1e5de",
  "bytes": 3280
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35G_晴眠蜜庭垂直動線示意.svg",
  "blob": "9003b7f2f099f27b8c26e9e0e159616c7086f33f",
  "bytes": 3347
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35H_歷史_一樓直梯20261204.svg",
  "blob": "69c1860f0024a5f27288f1494848fb651e53e2fd",
  "bytes": 14838
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35A_晴眠蜜庭一樓方位_現行示意.svg",
  "blob": "728aacaf3574c2b2c48f0b39f29f85f29b1c44b4",
  "bytes": 15079
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35D_晴眠蜜庭二樓客房方位.svg",
  "blob": "4f3ca4c0e4540a8d97a7467cdc8f0e18bf852d1b",
  "bytes": 5894
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35E_晴眠蜜庭三樓私人方位.svg",
  "blob": "dcea1416d31955bdb3331808131ea97129094b30",
  "bytes": 4874
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/213份來源自動提綱回收.mjs",
  "blob": "b1913042b9b58eb68f69d796b9bcfe4e7a8e2f46",
  "bytes": 7071
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_分片讀取.mjs",
  "blob": "13c76d00a7912e434ff8d522419839d3e49fbd82",
  "bytes": 4691
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_排批防重預檢.mjs",
  "blob": "38cea835d7a526b350255a446222695efa178283",
  "bytes": 7881
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_整檔語義驗收.mjs",
  "blob": "319bbc1a9d38319a510668d96ef31e0ffeaf9e6f",
  "bytes": 6048
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_最新交接產生器.mjs",
  "blob": "abf192c56f44d891f299043914736a86fdb6d113",
  "bytes": 6624
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_狀態檢查.mjs",
  "blob": "e8157abbbd9f0980c30cbcfa284843e81e6cb274",
  "bytes": 13912
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_經驗回寫驗證.mjs",
  "blob": "27f7f371ad2129865818fdc045f35791c0c8400a",
  "bytes": 2789
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_經驗更新日誌.jsonl",
  "blob": "d019f2fbeb4130d0bc6b2fd60484b090cfc80f3a",
  "bytes": 286820
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/來源後修_證據覆核.mjs",
  "blob": "c6178dfc484476ba7e956d1c04ccbdb7d831a860",
  "bytes": 10400
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/候選版本37組_差異生成.mjs",
  "blob": "469246e9f41c9455890f39cb3b7533afbd8f89df",
  "bytes": 4508
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫段落回收.mjs",
  "blob": "99239291a760525482c28a4e5c9581b725f7f1d3",
  "bytes": 3779
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全量來源_動態納管與驗收.mjs",
  "blob": "c4d390320848f4e34ecd667222c372670f8f4674",
  "bytes": 17073
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/批次_分片建檔.mjs",
  "blob": "31c349e212647c01f5ba4a53cd55ce29146cd9aa",
  "bytes": 8071
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/批量審核_語義缺口與跨批影響.mjs",
  "blob": "992b6d2c30dccc37c33e8d94d39b6dedaa8abe1c",
  "bytes": 8076
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/查詢.mjs",
  "blob": "12c7f5d2cf3c801ad65e212229cb2708cba7e405",
  "bytes": 90074
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/檢查候選正文語氣庫參考.mjs",
  "blob": "b2f122e44da4c338addc2439fe8940225d03a26b",
  "bytes": 2670
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/正文待修_問題證據與補丁驗證.mjs",
  "blob": "6afb8022c46ea4aeb0dcbdbeac05a23dc115cdb9",
  "bytes": 7819
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證Gemini語庫執行接線.mjs",
  "blob": "d3773a24f3bb00df89b02c98566115f8e9c9aac9",
  "bytes": 2250
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證來源後修覆核.mjs",
  "blob": "5676cfa8cc3624ca61c244673e3238ec965e2ff8",
  "bytes": 4488
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證審核至既有關係圖_證據橋.mjs",
  "blob": "bb6fe02bd856280f80f9238ef4e14ec6a3b8b670",
  "bytes": 5398
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第七批原文錨點.mjs",
  "blob": "552524081371ec6442ebdac84218346896f8f2de",
  "bytes": 2661
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九批原文實讀錨點.mjs",
  "blob": "6909aeba2a7f700341367905ff8059388ae3042a",
  "bytes": 1631
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九批整檔來源錨點.mjs",
  "blob": "74c3691d79851f37a789daada2f5644c31269c0e",
  "bytes": 1971
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九章封存五檔遷移.mjs",
  "blob": "0aa2e29d2a5af2e216991e682f0cbafa99319f66",
  "bytes": 4412
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第五批原文錨點.mjs",
  "blob": "c15b38b1698483c6003f7ebf60b431ac4eddb35f",
  "bytes": 3611
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第八批原文錨點.mjs",
  "blob": "d38849481caad2b1a83fcd4372674b99a905b273",
  "bytes": 2666
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第六批原文錨點.mjs",
  "blob": "ae2e300b0fb0e3f7fe868634856c6acbf2de828d",
  "bytes": 2568
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十一批原文錨點.mjs",
  "blob": "f42812a762ceb3629a9d8c6603de997c878c0421",
  "bytes": 2286
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十三批來源錨點.mjs",
  "blob": "b6dc2fb1cb2720d90d00f45b665a31ec45e56148",
  "bytes": 2032
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十二批原文與匿名記憶.mjs",
  "blob": "0dcaadbf8042e6a6a8f547489e744de1c36236fe",
  "bytes": 2445
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十批整檔來源錨點.mjs",
  "blob": "bcec97f7f3169b0ee6ee934dc2075fe6f0250ca8",
  "bytes": 1947
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第四批原文錨點.mjs",
  "blob": "1845bcaac2623889358dba6cd8b09a36a19f0c15",
  "bytes": 3785
 },
 {
  "path": "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/70卷完整研究文庫/00_章節分卷結構/依SHA256無損拆分70卷.py",
  "blob": "595c8b5754f80bdd735cdf6b8bbb62e910d3bd1c",
  "bytes": 4689
 },
 {
  "path": "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/素材檢索_離線版.html",
  "blob": "b5bf9cf9841978f5bc49031750b0883318131afb",
  "bytes": 319279
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/K01折返厚殼帶_局部放大剖面V0.3.svg",
  "blob": "887ce134cecd93bebb114405d9597375487c628f",
  "bytes": 4137
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/R04高懸械林_內部構造圖V0.2重建.svg",
  "blob": "9723ae83606a4c5cb85257db6920c55cd0c460e6",
  "bytes": 2554
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/T交通可達證據分層_三套候選路線V0.1.svg",
  "blob": "c11c635c319a046f289e98653d547e35c5cf64c7",
  "bytes": 6293
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/W01肋海廣域_R01至R09大區圖V0.2重建.svg",
  "blob": "c462c2335408b64659d7dec61d56ac9b11eecf95",
  "bytes": 5660
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構世界層與厚重隔界_總圖V0.3.svg",
  "blob": "23e51bfb4c26d3a2b76e9635de003acd65a43e46",
  "bytes": 13783
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構主升程地圖V0.5_頂端目標與下方深構_非正史.svg",
  "blob": "0b5a8eb9c1675923f3428cdfe025eb4566f40ddf",
  "bytes": 50229
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構主升程骨架修正版V0.5.1_非對稱多代交錯_非正史.svg",
  "blob": "62a133a3d22d5b72a6a9093a4008cd1f062f0fa2",
  "bytes": 57459
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構宏觀立體空域剖視V0.4_候選.svg",
  "blob": "6d33f7c720b8f4e7a9e14b0a9ad046ce1eafcc02",
  "bytes": 35723
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/組裝莉雅_Project完整原文.py",
  "blob": "e53cfd358a4e8ff612d8c1f72a466dc891512bf2",
  "bytes": 4046
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/組裝莉雅_Project完整原文16份.py",
  "blob": "df82b2beaacd9d9b98f97268fadb17d8d7b2f2c0",
  "bytes": 4147
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/逐輪存檔合併器.mjs",
  "blob": "257f5c8e189d6a21aefe1e0c7a21b6a309fcd442",
  "bytes": 3014
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/驗證逐輪存檔.mjs",
  "blob": "35eb11ba1a2db01862845339c1f927ea110abe01",
  "bytes": 2200
 },
 {
  "path": "小說/灰幕城/原著精讀/十日終焉/依SHA256無損拆分.py",
  "blob": "15c9e51da1ad631163425aa7d1857e05a1b95c2e",
  "bytes": 5174
 },
 {
  "path": "小說/灰幕城/原著精讀/十日終焉/驗證完整性.py",
  "blob": "b3bd17ac95be7872c1640cdee7b9247df6959c2f",
  "bytes": 502
 },
 {
  "path": "小說/理惠/來源與校對/檔案校驗碼.sha256",
  "blob": "5dc49533c6fdae0a4881672a593fa1b0cdc3949a",
  "bytes": 73328
 },
 {
  "path": "小說/理惠/圖庫/檔案校驗碼.sha256",
  "blob": "f7f745961c4cb8a1a94f59b34fd30fb3bfdc90fa",
  "bytes": 18775
 },
 {
  "path": "小說/理惠/維護工具/同步成人圖像細節.mjs",
  "blob": "bbd6095d560ca7a3ec808d616410a04cfd0ae406",
  "bytes": 9046
 },
 {
  "path": "小說/理惠/維護工具/更新檔案校驗碼.ps1",
  "blob": "e101dc64c31677026cc5e535f23d8f9467be0bb1",
  "bytes": 649
 },
 {
  "path": "小說/理惠/維護工具/檢查中文檔名與連結.py",
  "blob": "7d030129b7076062431298ba874c4eec4161ed9f",
  "bytes": 2661
 },
 {
  "path": "小說/理惠/維護工具/檢查原圖可讀取.py",
  "blob": "a722bff6ee7328453a2f99720a2a78c343024dc1",
  "bytes": 945
 },
 {
  "path": "小說/理惠/維護工具/檢查圖片與解讀.ps1",
  "blob": "9a066a996413f35193bd8b9fdb30fc552db2a46b",
  "bytes": 4781
 },
 {
  "path": "小說/理惠/維護工具/檢查完整正文與狀態.mjs",
  "blob": "c449bd6b8927cd05498bfd44fe63f61e28dc89cb",
  "bytes": 6614
 },
 {
  "path": "小說/理惠/維護工具/檢查對話與圖庫.ps1",
  "blob": "c8039e06996c32c2491ed4436bda8354ea6d2fb0",
  "bytes": 3003
 },
 {
  "path": "小說/理惠/維護工具/檢查成人圖像細節.mjs",
  "blob": "fed37e5befe77f94df7b495510dbb10a522595c2",
  "bytes": 5910
 },
 {
  "path": "小說/理惠/維護工具/檢查正式篇章唯一性.mjs",
  "blob": "889d7f4a4a1cec3b8332a912c7ea4f1137940234",
  "bytes": 3228
 },
 {
  "path": "小說/理惠/維護工具/檢查正文嵌圖.py",
  "blob": "a0afb6f305b4cb3ef04806c6b21754783e765fbc",
  "bytes": 3493
 },
 {
  "path": "小說/理惠/維護工具/測試正式篇章唯一性.mjs",
  "blob": "d3740b7e0f5708d5123c88bb31d5e0b0c28ba359",
  "bytes": 2404
 },
 {
  "path": "小說/理惠/維護工具/重建圖片索引.ps1",
  "blob": "df65f76a65c82a75a8c246565458fe4ce00c6b9b",
  "bytes": 15469
 }
]);
// B03: broaden common inert original formats inside existing approved project
// boundaries only. Keep the pinned review policy and its historical counts intact.
// This is a private mirror grant, never a public-placement or reading grant.
const V6_COMMON_PRIVATE_ORIGINAL_EXTENSIONS=Object.freeze(["txt","md","markdown","json","csv","tsv","pdf","png","jpg","jpeg","webp","gif","docx","xlsx","pptx"]);
function v6PreparedMirrorPolicy(input){
 const r=v6ValidateMirrorReview(input);
 const explicit=r.policy.map(p=>({...p,extensions:[...new Set([...p.extensions,...V6_COMMON_PRIVATE_ORIGINAL_EXTENSIONS])],preparedReview:true,excludePaths:V6_REVIEW46_EXCLUDED_PATHS.filter(x=>x.startsWith(p.prefix+"/")),...(r.head===V6_REVIEW47_RAW_HEAD&&r.tree===V6_REVIEW47_RAW_TREE?{exactRaw:V6_REVIEW47_EXACT_RAW.filter(x=>x.path.startsWith(p.prefix+"/"))}:{})}));
 // B01: private-only project discovery within the approved novel root. The
 // reviewed input remains immutable; existing per-project policies win.
 return [...explicit,{prefix:"小說",discoverProjects:true,preparedReview:true,privateMirrorApproved:true,versionArchiveApproved:true,extensions:[...V6_COMMON_PRIVATE_ORIGINAL_EXTENSIONS]}];
}
function v6ReviewTreeCheck(input,tree){
 const r=v6ValidateMirrorReview(input);
 if(tree?.sha!==r.tree)throw Error("V6_REVIEW_TREE_PIN");
 const plan=v6AutomaticMirrorJobs(tree,r.policy,20*1024*1024);
 if(plan.jobs.length!==r.eligible||plan.held!==r.held||plan.jobs.reduce((s,j)=>s+j.autoMirrorSize,0)!==r.eligibleBytes)throw Error("V6_REVIEW_TREE_COUNTS");
 if(r.head===V6_REVIEW47_RAW_HEAD&&r.tree===V6_REVIEW47_RAW_TREE){
  const rows=new Map(tree.tree.map(e=>[e.path,e])),policy=v6PreparedMirrorPolicy(input),expanded=v6AutomaticMirrorJobs(tree,policy,20*1024*1024),by=new Map(expanded.jobs.map(j=>[j.path,j]));
  for(const x of V6_REVIEW47_EXACT_RAW){const e=rows.get(x.path),j=by.get(x.path);if(!e||e.sha!==x.blob||e.size!==x.bytes||!j||j.mime!=="application/octet-stream"||j.autoMirrorBlob!==x.blob)throw Error("V6_REVIEW47_RAW_PIN");}
 }
 return plan;
}
function v6ReviewedMirrorCapacity(input,reviewedTree,currentTree,head,quota){
 v6ReviewTreeCheck(input,reviewedTree);
 const review=v6ValidateMirrorReview(input),policy=v6PreparedMirrorPolicy(input),p=v6AutomaticMirrorJobs(currentTree,policy,20*1024*1024),cap=v6FreshCapacityPlan(currentTree,head,quota);
 return {...cap,eligible:p.jobs.length,held:p.held,eligibleBytes:p.jobs.reduce((s,j)=>s+j.autoMirrorSize,0),policy,reviewedHead:review.head,reviewedTree:review.tree};
}
function v6ReadReviewCarrier(S,io,root,pin,approved){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),F="application/vnd.google-apps.folder";
 if(approved!==true||!v6SharedFileId(root)||!io.current())throw Error("V6_REVIEW_CARRIER_APPROVAL");
 const seen=new Set([root]),witness=[];let parent=root;
 for(const [n,name] of [...pin.chain,pin.name].entries()){
  const last=n===pin.chain.length,page=io.children(parent,last?null:name);
  if(!page||page.incompleteSearch===true||page.nextPageToken||!Array.isArray(page.files)||page.files.length!==1||page.files[0].name!==name||!v6SharedFileId(page.files[0].id)||seen.has(page.files[0].id))throw Error("V6_REVIEW_CARRIER_AMBIGUOUS");
  const id=page.files[0].id,m=io.meta(id);
  if(!m||m.id!==id||m.name!==name||m.mimeType!==(last?"text/plain":F)||!same(m.parents,[parent])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||!io.ownerOnly(id))throw Error("V6_REVIEW_CARRIER_PRIVATE");
  if(last&&(String(m.size)!==String(pin.bytes)||m.sha256Checksum!==pin.digest))throw Error("V6_REVIEW_CARRIER_PIN");
  witness.push({m,id,parent,name,last});seen.add(id);parent=id;
 }
 const last=witness.at(-1),raw=io.read(last.id);
 if(!raw||typeof raw.text!=="string"||raw.bytes!==pin.bytes||raw.digest!==pin.digest||io.digest(raw.text)!==pin.digest)throw Error("V6_REVIEW_CARRIER_BYTES");
 const x=JSON.parse(raw.text);
 if(!x||x.ownerApproved!==false||x.rootId!==root||x.gitCommit!==pin.head||x.sources?.length!==pin.sources||x.mirrorReview?.tree!==pin.tree||x.carrier!==undefined)throw Error("V6_REVIEW_CARRIER_INPUT");
 v6ValidateMirrorReview(x);v6CompileInstalledPrivateDraft(createRuleCore(),createV6FormatPolicy(),x);
 for(const w of witness){const page=io.children(w.parent,w.last?null:w.name);if(!page||page.incompleteSearch===true||page.nextPageToken||page.files?.length!==1||page.files[0].id!==w.id||page.files[0].name!==w.name||!same(io.meta(w.id),w.m)||!io.ownerOnly(w.id))throw Error("V6_REVIEW_CARRIER_CHANGED");}
 if(!io.current())throw Error("V6_REVIEW_CARRIER_CHANGED");
 return {...x,ownerApproved:true,carrier:{fileId:last.id,folderId:last.parent,bytes:pin.bytes,digest:pin.digest}};
}
function v6SupplyReviewCarrier(S,io,root,pin){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),before=io.input(),next=v6ReadReviewCarrier(S,io,root,pin,true);
 if(before&&!same(before,next))throw Error("V6_REVIEW_CARRIER_CONFLICT");
 if(!io.current()||!same(io.input(),before))throw Error("V6_REVIEW_CARRIER_CHANGED");
 if(!before)io.save(next);
 if(!same(io.input(),next))throw Error("V6_REVIEW_CARRIER_READBACK");
 return {status:"PRIVATE_REVIEW_INPUT_READY_DISABLED",overall:"PARTIAL",activated:false,sourceCount:next.sources.length,scopeCount:next.mirrorReview.policy.length};
}
function novelV6ReviewCarrierIO_(current,p,inputKey){
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 return {current,input:()=>JSON.parse(p.getProperty(inputKey)||"null"),save:x=>{const s=JSON.stringify(x);if(Utilities.newBlob(s).getBytes().length>8500)throw Error("V6_REVIEW_PROPERTY_SIZE");p.setProperty(inputKey,s);},digest:s=>digest(Utilities.newBlob(s,"text/plain").getBytes()),meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";},children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"})),read:id=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=b.getBytes();return {text:b.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};}};
}
function novelV6LoadReviewedPrivateInput(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_PRIVATE_REVIEW_INPUT",retry="NOVEL_V6_REVIEW_CARRIER_RETRY",idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_REVIEW_NOT_IDLE");
 const h=novelV6ImportInstalledFreshHistory();if(h.status!=="INSTALL_FRESH_HISTORY_READY_DISABLED")return {status:"PRIVATE_REVIEW_HISTORY_REQUIRED",activated:false,overall:"PARTIAL"};
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_REVIEW_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:10});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),plan=v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===plan.root;
  return v6SupplyReviewCarrier(S,novelV6ReviewCarrierIO_(current,p,key),plan.root,V6_REVIEW46_PIN);
 }catch(e){return {status:e?.v5Deferred?"PRIVATE_REVIEW_DEFERRED":"PRIVATE_REVIEW_CARRIER_REVIEW",reason:/^V6_REVIEW_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_REVIEW_REQUIRED",activated:false,overall:"PARTIAL"};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6InstallPreparedPrivateMigration(){
 const p=PropertiesService.getScriptProperties();
 let r=novelV6InstallFreshMigration();
 if(r.status==="INSTALL_FRESH_HISTORY_READY_DISABLED"){
  if(!p.getProperty("NOVEL_V6_PRIVATE_REVIEW_INPUT"))r=novelV6LoadReviewedPrivateInput();
  else r=novelV6InstallReviewedPrivateControls();
 }
 console.log(JSON.stringify(r));return r;
}
/* Capacity credit is a quota diagnostic, not completion evidence.
 * Use the already byte-readback-verified immutable receipt plus current
 * provider checksum, size, quota usage, version, owner and parent chain.
 * Unknown or stale items get zero credit. The full raw reserve is retained. */
function v6CapacityCredit(jobs,receipts,live,b){
 const add=(a,z)=>{if(!Number.isSafeInteger(a)||a<0||!Number.isSafeInteger(z)||z<0||!Number.isSafeInteger(a+z))throw Error("V6_CAPACITY_SUM");return a+z;};
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null,F="application/vnd.google-apps.folder";
 if(!Array.isArray(jobs)||!Array.isArray(receipts)||!Array.isArray(live)||!b||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.at(-1).id!==b.mirrorId)throw Error("V6_CAPACITY_CREDIT_INPUT");
 const candidates=new Map(),rows=new Map(),names=new Map(),seenPath=new Set(),seenId=new Set(),badPath=new Set(),badId=new Set();
 for(const j of jobs){if(candidates.has(j.path))throw Error("V6_CAPACITY_DUPLICATE_JOB");candidates.set(j.path,j);}
 for(const m of live){if(!m||typeof m.id!=="string"||rows.has(m.id))throw Error("V6_CAPACITY_DUPLICATE_METADATA");rows.set(m.id,m);if(m.parents?.length===1){const k=JSON.stringify([m.parents[0],m.name]);names.set(k,(names.get(k)||0)+1);}}
 for(const r of receipts){if(seenPath.has(r.path))badPath.add(r.path);if(seenId.has(r.id))badId.add(r.id);seenPath.add(r.path);seenId.add(r.id);}
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&Array.isArray(m.permissions)&&m.permissions.length===1&&m.permissions[0].type==="user"&&m.permissions[0].role==="owner";
 let anchorParent=b.rootId;
 for(const x of b.anchor){const m=rows.get(x.id);if(!owner(m)||m.mimeType!==F||m.name!==x.name||m.parents[0]!==anchorParent||names.get(JSON.stringify([anchorParent,x.name]))!==1)return {verifiedBytes:0,verifiedPaths:0};anchorParent=x.id;}
 const belongs=(m,path)=>{
  const parts=path.split("/"),seen=new Set();if(parts.shift()!=="小說"||parts.length<2)return false;
  for(let i=parts.length-1;i>=0;i--){
   if(!owner(m)||seen.has(m.id)||m.name!==parts[i]||m.appProperties?.novelV6Writer!==b.writerId||!hex(m.appProperties?.novelV6Placement)||names.get(JSON.stringify([m.parents[0],m.name]))!==1||i<parts.length-1&&m.mimeType!==F)return false;
   seen.add(m.id);const parent=m.parents[0];
   if(i===0)return parent===b.mirrorId;
   m=rows.get(parent);
  }return false;
 };
 let bytes=0,count=0;
 for(const r of receipts){
  const j=candidates.get(r.path),m=rows.get(r.id);
  if(!j||badPath.has(r.path)||badId.has(r.id)||r.kind!=="MIRROR_PATH_OBSERVED"||r.blob!==j.autoMirrorBlob||r.bytes!==j.autoMirrorSize||!hex(r.sha256)||!owner(m)||m.mimeType!==j.mime||m.version!==r.version||m.parents[0]!==r.parentId||m.sha256Checksum!==r.sha256||num(m.size)!==r.bytes||num(m.quotaBytesUsed)===null||num(m.quotaBytesUsed)<r.bytes||!belongs(m,r.path))continue;
  bytes=add(bytes,r.bytes);count++;
 }
 return {verifiedBytes:bytes,verifiedPaths:count};
}
function v6CapacityAfterCredit(cap,credit){
 if(!Number.isSafeInteger(credit?.verifiedBytes)||credit.verifiedBytes<0||credit.verifiedBytes>cap.eligibleBytes||!Number.isSafeInteger(credit.verifiedPaths)||credit.verifiedPaths<0||credit.verifiedPaths>cap.eligible)throw Error("V6_CAPACITY_CREDIT_RANGE");
 const remainingBytes=cap.rawBytes-credit.verifiedBytes,plannedBytes=remainingBytes+cap.reserveBytes;
 return {...cap,...credit,remainingBytes,plannedBytes,status:cap.freeBytes===null?"CAPACITY_UNKNOWN":cap.freeBytes<plannedBytes?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT",otherPreservationBytes:null,capacityCreditAuthority:"CURRENT_PROVIDER_METADATA_AND_PRIOR_RAW_RECEIPT_ONLY"};
}
function novelV6CapacityCredit_(cfg,policy,tree,current){
 const b=cfg.bindings.placement,writer=ScriptApp.getScriptId(),S=NovelV5Store;
 if(b.writerId!==writer||b.isolated!==true||b.rootId!==cfg.bindings.transfer.rootId||!current())throw Error("V6_CAPACITY_CREDIT_BINDING");
 const j=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b),fields="id,name,mimeType,parents,version,size,sha256Checksum,quotaBytesUsed,ownedByMe,shared,trashed,driveId,permissions(type,role),appProperties";
 return j.lock(()=>{
  const receipts=j.mirrorCapacityReceipts(),jobs=v6AutomaticMirrorJobs(tree,policy,cfg.bindings.git.maxBytes).jobs;
  if(!receipts.length)return {verifiedBytes:0,verifiedPaths:0};
  const q="'me' in owners and trashed = false and appProperties has { key='novelV6Writer' and value='"+writer+"' }",rows=[],tokens=new Set();
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(writer))throw Error("V6_CAPACITY_WRITER");
  let token=null,complete=false;
  for(let i=0;i<100;i++){
   const page=novelV5Call_("drive",()=>Drive.Files.list({q,corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));
   if(!page||page.incompleteSearch===true||!Array.isArray(page.files))throw Error("V6_CAPACITY_LIST_INCOMPLETE");
   rows.push(...page.files);if(rows.length>100000)throw Error("V6_CAPACITY_LIST_LIMIT");
   if(!page.nextPageToken){complete=true;break;}
   if(typeof page.nextPageToken!=="string"||tokens.has(page.nextPageToken))throw Error("V6_CAPACITY_LIST_CURSOR");
   token=page.nextPageToken;tokens.add(token);
  }
  if(!complete||!current())throw Error("V6_CAPACITY_LIST_INCOMPLETE");
  // The installation anchor is tagged too; independently read it and require
  // the exact same metadata as the complete list before issuing any credit.
  for(const x of b.anchor){
   const m=novelV5Call_("drive",()=>Drive.Files.get(x.id,{fields,supportsAllDrives:true})),old=rows.find(v=>v.id===x.id);
   if(!old||S.canonical(old)!==S.canonical(m))return {verifiedBytes:0,verifiedPaths:0};
  }
  const result=v6CapacityCredit(jobs,receipts,rows,b);
  if(!current())throw Error("V6_CAPACITY_CREDIT_CHANGED");
  return result;
 });
}
function testV6CapacityCredit(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),G="b".repeat(40),F="application/vnd.google-apps.folder",b={writerId:"writer",rootId:"root",mirrorId:"mirror",anchor:[{id:"isolated",name:"isolated"},{id:"mirror",name:"小說"}]},owner={ownedByMe:true,shared:false,trashed:false,permissions:[{type:"user",role:"owner"}]},folder=(id,name,p)=>({id,name,mimeType:F,parents:[p],...owner,appProperties:{novelV6Writer:"writer",novelV6Placement:H}}),path="小說/P/a.txt",jobs=[{path,mime:"text/plain",autoMirrorBlob:G,autoMirrorSize:100}],r={kind:"MIRROR_PATH_OBSERVED",path,id:"file",parentId:"p",version:"1",blob:G,sha256:H,bytes:100},f={id:"file",name:"a.txt",mimeType:"text/plain",parents:["p"],version:"1",size:"100",quotaBytesUsed:"100",sha256Checksum:H,...owner,appProperties:{novelV6Writer:"writer",novelV6Placement:H}},rows=[folder("isolated","isolated","root"),folder("mirror","小說","isolated"),folder("p","P","mirror"),f],run=(rs=[r],ls=rows,js=jobs)=>v6CapacityCredit(js,rs,ls,b),change=(x)=>[...rows.slice(0,3),{...f,...x}];
 ok("current exact quota witness credited",run().verifiedBytes===100&&run().verifiedPaths===1);
 ok("historical without live file not credited",run([r],rows.slice(0,3)).verifiedBytes===0);
 ok("wrong SHA256 not credited",run([r],change({sha256Checksum:"c".repeat(64)})).verifiedBytes===0);
 ok("wrong size not credited",run([r],change({size:"99"})).verifiedBytes===0);
 ok("changed version not credited",run([r],change({version:"2"})).verifiedBytes===0);
 ok("changed parent not credited",run([r],change({parents:["other"]})).verifiedBytes===0);
 ok("changed MIME not credited",run([r],change({mimeType:"application/octet-stream"})).verifiedBytes===0);
 ok("unknown quota allocation not credited",run([r],change({quotaBytesUsed:undefined})).verifiedBytes===0);
 ok("insufficient quota allocation not credited",run([r],change({quotaBytesUsed:"99"})).verifiedBytes===0);
 ok("shared file not credited",run([r],change({shared:true})).verifiedBytes===0);
 ok("incomplete ACL not credited",run([r],change({permissions:undefined})).verifiedBytes===0);
 ok("wrong writer not credited",run([r],change({appProperties:{novelV6Writer:"other",novelV6Placement:H}})).verifiedBytes===0);
 ok("duplicate tagged sibling not credited",run([r],[...rows,{...f,id:"duplicate"}]).verifiedBytes===0);
 ok("duplicate file metadata rejected",fail(()=>run([r],[...rows,f])));
 ok("duplicate historical path not credited",run([r,{...r,id:"other"}]).verifiedBytes===0);
 ok("same object across two paths not credited",run([r,{...r,path:"小說/P/b.txt"}]).verifiedBytes===0);
 ok("wrong source blob not credited",run([{...r,blob:"c".repeat(40)}]).verifiedBytes===0);
 ok("bad ancestor permission not credited",run([r],[rows[0],rows[1],{...rows[2],shared:true},f]).verifiedBytes===0);
 ok("different root path anchor not credited",run([r],[{...rows[0],parents:["other"]},...rows.slice(1)]).verifiedBytes===0);
 const cap={eligible:1,eligibleBytes:100,rawBytes:120,reserveBytes:1000,freeBytes:1050};
 ok("credit reduces raw remainder but not held bytes or reserve",v6CapacityAfterCredit(cap,run()).remainingBytes===20&&v6CapacityAfterCredit(cap,run()).plannedBytes===1020);
 ok("known quota may recover baseline",v6CapacityAfterCredit(cap,run()).status==="CAPACITY_BASELINE_SUFFICIENT");
 ok("unknown quota stays held",v6CapacityAfterCredit({...cap,freeBytes:null},run()).status==="CAPACITY_UNKNOWN");
 ok("no credit remains held",v6CapacityAfterCredit(cap,{verifiedBytes:0,verifiedPaths:0}).status==="CAPACITY_REVIEW");
 ok("overcredit rejected",fail(()=>v6CapacityAfterCredit(cap,{verifiedBytes:101,verifiedPaths:1})));
 return t;
}
function testV6ExactRawScope(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},g="a".repeat(40),p="小說/P/a.svg",r={path:p,blob:g,bytes:10},scope={prefix:"小說/P",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"],preparedReview:true,exactRaw:[r]},entry={path:p,type:"blob",mode:"100644",sha:g,size:10},resolve=(e=entry,policy=[scope])=>v6MirrorScopeJob(e.path,policy,1024,e);
 ok("fixed SVG bytes are inert raw",resolve().mime==="application/octet-stream");
 ok("future special revision held",resolve({...entry,sha:"b".repeat(40)})===null);
 ok("future special path held",resolve({...entry,path:"小說/P/new.svg"})===null);
 ok("wrong size held",resolve({...entry,size:11})===null);
 ok("symlink held",resolve({...entry,mode:"120000"})===null);
 ok("ordinary approved text unaffected",resolve({...entry,path:"小說/P/new.txt"}).mime==="text/plain");
 ok("unreviewed exact grant rejected",fail(()=>resolve(entry,[{...scope,preparedReview:undefined}])));
 ok("cross-project grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/Q/a.svg"}]}])));
 ok("hidden path grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/.hidden.svg"}]}])));
 ok("history guard remains intact",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/99_歷史版本/a.svg"}]}])));
 ok("exclusion collision rejected",fail(()=>resolve(entry,[{...scope,excludePaths:[p]}])));
 ok("duplicate exact grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[r,r]}])));
 ok("unsupported exact type rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/a.exe"}]}])));
 return t;
}

function novelV6ReviewedMirrorPreflight_(props){
 const input=JSON.parse(props.getProperty("NOVEL_V6_PRIVATE_REVIEW_INPUT")||"null"),w=v6EffectivePrivateControl(props,"NOVEL_V6_RUNTIME_JOBS_BINDING",ScriptApp.getScriptId());
 if(!input||input.ownerApproved!==true||!input.carrier||input.carrier.digest!==V6_REVIEW46_PIN.digest||!w.active||!w.current()||!w.active.reviewCarrier||NovelV5Store.canonical(w.active.reviewCarrier)!==NovelV5Store.canonical(input.carrier))throw Error("V6_REVIEW_ACTIVE_REQUIRED");
 const r=v6ValidateMirrorReview(input),head=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+head),rc=head===r.head?c:nsGh_("/git/commits/"+r.head);
 if(c.sha!==head||rc.sha!==r.head||rc.tree?.sha!==r.tree)throw Error("V6_REVIEW_GIT_PIN");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1"),reviewed=head===r.head?tree:nsGh_("/git/trees/"+r.tree+"?recursive=1"),quota=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;
 if(tree.sha!==c.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head||!w.current())throw Error("V6_REVIEW_HEAD_CHANGED");
 let cap=v6ReviewedMirrorCapacity(input,reviewed,tree,head,quota);
 const raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),current=()=>w.current()&&props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,margin=raw?JSON.parse(raw).privatePreservationMarginBytes:undefined;
 // Only pay for the complete credit scan when the old conservative gate
 // would stop. A failed scan cannot lower the original capacity requirement.
 let credit={verifiedBytes:0,verifiedPaths:0};
 if(v6ApplyPreservationMargin49(cap,margin).status==="CAPACITY_REVIEW"&&raw){
  const cfg=JSON.parse(raw);
  credit=novelV6CapacityCredit_(cfg,cap.policy,tree,current);
  const latest=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;
  cap=v6ReviewedMirrorCapacity(input,reviewed,tree,head,latest);
 }
 if(!current()||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_REVIEW_HEAD_CHANGED");
 cap=v6CapacityAfterCredit(cap,credit);
 return {...v6ApplyPreservationMargin49(cap,margin),controlDigest:w.binding.digest};
}
function novelV6PreviewReviewedMirror(){
 const p=PropertiesService.getScriptProperties(),retry="NOVEL_V6_REVIEW_CAPACITY_RETRY";if(novelV5ActiveBudget_)throw Error("V6_REVIEW_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:30,drive:150,blob:60});novelV5ActiveBudget_=budget;
 try{const {policy,controlDigest,...out}=novelV6ReviewedMirrorPreflight_(p);return out;}
 catch(e){return {status:e?.v5Deferred?"CAPACITY_DEFERRED":"CAPACITY_REVIEW",activated:false,overall:"PARTIAL"};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6ReviewCarrier(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},h="a".repeat(40),tree={sha:"b".repeat(40),truncated:false,tree:[{type:"blob",mode:"100644",path:"小說/P/a.txt",sha:h,size:10},{type:"blob",mode:"100644",path:"小說/Q/b.txt",sha:h,size:20}]},policy=[{prefix:"小說/P",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"]}],r={schema:1,authority:"PRIVATE_MIRROR_REVIEW_DRAFT",head:h,tree:tree.sha,eligible:1,held:1,eligibleBytes:10,policy},input={schema:1,authority:"PRIVATE_REVIEW_DRAFT",ownerApproved:false,rootId:"root",gitCommit:h,routes:{schema:1,revision:1,rules:[]},jobs:{schema:1,ownerApproved:true,revision:1,jobs:[]},sources:[{id:"doc1",key:"r1",parentId:"root",name:"未定稿",mime:"application/vnd.google-apps.document",privateOwnerVerified:true,shared:false,reviewed:true,project:"P",projectId:"p",lineId:"noncanon",relativeFolder:["Drive來源保全_非正史"],leaf:"draft.txt",exportGitBlob:h,exportBytes:25,modifiedAt:"2026-12-12T00:00:00Z"}],mirrorReview:r},str=JSON.stringify(input),pin={chain:["db","maintenance","review"],name:"review.txt",bytes:1000,digest:"c".repeat(64),head:h,tree:tree.sha,sources:1};
 function fixture(){const f={live:true,input:null,saves:0,rows:[],raw:{text:str,bytes:pin.bytes,digest:pin.digest}};let parent="root";[...pin.chain,pin.name].forEach((name,i)=>{const id="id"+i;f.rows.push({id,name,parents:[parent],mimeType:i===3?"text/plain":"application/vnd.google-apps.folder",version:"1",ownedByMe:true,shared:false,trashed:false,...(i===3?{size:String(pin.bytes),sha256Checksum:pin.digest}:{})});parent=id;});const io={current:()=>f.live,input:()=>f.input,save:v=>{f.input=v;f.saves++;},digest:()=>pin.digest,read:()=>f.raw,meta:k=>({...f.rows.find(x=>x.id===k)}),ownerOnly:()=>true,children:(id,name)=>({files:f.rows.filter(x=>x.parents[0]===id&&(name===null||x.name===name)).map(x=>({id:x.id,name:x.name}))})};f.io=io;f.run=()=>v6SupplyReviewCarrier(S,io,"root",pin);return f;}
 let f=fixture();ok("explicit owner entry installs pinned private input only",f.run().status==="PRIVATE_REVIEW_INPUT_READY_DISABLED"&&f.input.ownerApproved===true&&f.input.carrier.folderId==="id2"&&f.saves===1);ok("rerun no rewrite",f.run().status==="PRIVATE_REVIEW_INPUT_READY_DISABLED"&&f.saves===1);
 f=fixture();ok("no approval rejected",fail(()=>v6ReadReviewCarrier(S,f.io,"root",pin,false))&&!f.input);
 f=fixture();f.rows[2].shared=true;ok("shared review ancestor rejected",fail(f.run)&&!f.input);
 f=fixture();f.rows.push({...f.rows[3],id:"extra",name:"extra"});ok("non-singleton rejected",fail(f.run));
 f=fixture();f.raw={...f.raw,digest:"d".repeat(64)};ok("changed raw pin blocked",fail(f.run)&&!f.input);
 f=fixture();f.raw={...f.raw,text:JSON.stringify({...input,ownerApproved:true})};ok("carrier cannot preapprove itself",fail(f.run));
 f=fixture();f.run();f.input={...f.input,gitCommit:"d".repeat(40)};ok("different installed input held",fail(f.run)&&f.saves===1);
 ok("fixed reviewed tree reproduces exact plan",v6ReviewTreeCheck(input,tree).jobs.length===1);
 // B03 regression: identical formats in different approved projects; original
 // review remains immutable and unapproved roots/derived/active files stay held.
 const formatInput={...input,mirrorReview:{...r,policy:[{...policy[0],extensions:["txt"]},{...policy[0],prefix:"小說/Q",extensions:["md","zip"]}]}},before=JSON.stringify(formatInput),expanded=v6PreparedMirrorPolicy(formatInput),resolver=v6MirrorScopeResolver(expanded,20*1024*1024);
 const formatEntry=(path,size=10,mode="100644")=>({path,size,mode,type:"blob",sha:h}),grant=(path,size=10,mode="100644")=>resolver(path,formatEntry(path,size,mode));
 ok("B03 all common original formats identical across approved projects",V6_COMMON_PRIVATE_ORIGINAL_EXTENSIONS.every(ext=>{const a=grant("小說/P/new."+ext),b=grant("小說/Q/new."+ext);return a&&b&&a.mime===b.mime&&a.privateMirrorApproved===true&&b.privateMirrorApproved===true&&!a.publicPlacementRequested&&!b.publicPlacementRequested;}));
 ok("B03 immutable baseline and existing archive permission retained",JSON.stringify(formatInput)===before&&grant("小說/Q/a.zip")!==null&&grant("小說/P/a.zip")===null);
 ok("B03 outside novel root, sensitive and executable paths remain held",["其他/New/a.png","小說/P/token.png","小說/P/.hidden.png","小說/P/99_歷史版本/a.png","小說/P/a.exe","小說/P/a.js","小說/P/05_Gemini_最新版閱讀分卷/a.md","小說/P/衍生閱讀/a.txt"].every(p=>grant(p)===null));
 ok("B03 size and mode checks retained",grant("小說/P/a.png",20*1024*1024)!==null&&grant("小說/P/a.png",20*1024*1024+1)===null&&grant("小說/P/a.png",10,"120000")===null);

 ok("mismatched tree counts or wrong commit refused",fail(()=>v6ReviewTreeCheck({...input,mirrorReview:{...r,eligible:2}},tree))&&fail(()=>v6ValidateMirrorReview({...input,gitCommit:"f".repeat(40)})));
 ok("non-project or ambiguous scope refused",fail(()=>v6ValidateMirrorReview({...input,mirrorReview:{...r,policy:[{...policy[0],prefix:"小說/P/child"}]}}))&&fail(()=>v6ValidateMirrorReview({...input,mirrorReview:{...r,policy:[...policy,...policy]}})));
 const next={...tree,sha:"d".repeat(40),tree:[...tree.tree,{type:"blob",mode:"100644",path:"小說/P/new.txt",sha:h,size:30},{type:"blob",mode:"100644",path:"小說/New/new.txt",sha:h,size:10}]};let cap=v6ReviewedMirrorCapacity(input,tree,next,"e".repeat(40),{limit:"500000000",usage:"1"});
 ok("B01 new projects automatically included in private capacity plan",cap.eligible===4&&cap.held===0&&cap.eligibleBytes===70&&cap.status==="CAPACITY_BASELINE_SUFFICIENT");
 const newPath="小說/新小說/01_正文/第一章.txt",fresh=grant(newPath);
 ok("B01 new project identity stable and private only",fresh?.autoMirrorPrefix==="小說/新小說"&&fresh.privateMirrorApproved===true&&!fresh.publicPlacementRequested&&JSON.stringify(fresh)===JSON.stringify(grant(newPath)));
 ok("B01 all common formats admitted for new project",V6_COMMON_PRIVATE_ORIGINAL_EXTENSIONS.every(ext=>grant("小說/新小說/a."+ext)?.autoMirrorPrefix==="小說/新小說"));
 ok("B01 no root fallback for explicit project exclusions or unsupported extension",grant("小說/P/a.zip")===null&&v6MirrorScopeJob("小說/P/a.txt",[...expanded.map(p=>p.prefix==="小說/P"?{...p,excludePaths:["小說/P/a.txt"]}:p)],1024,formatEntry("小說/P/a.txt"))===null);
 ok("B01 administrative roots and unsafe files held",["小說/00_新維護區/a.txt","小說/備份/a.txt","小說/control/a.txt","小說/新小說/05_Gemini_最新版閱讀分卷/a.md","小說/新小說/token.png","小說/新小說/a.zip","小說/新小說/a.exe","小說/README.md","其他/新小說/a.txt"].every(p=>grant(p)===null)&&grant("小說/新小說/a.txt",10,"100755")===null);
 ok("B01 root grant must be explicit and private, cannot be supplied by historical input",fail(()=>v6MirrorScopeResolver([{...expanded.at(-1),discoverProjects:undefined}],1024))&&fail(()=>v6MirrorScopeResolver([{...expanded.at(-1),publicPlacementRequested:true}],1024))&&fail(()=>v6ValidateMirrorReview({...input,mirrorReview:{...r,policy:[...policy,expanded.at(-1)]}})));
 ok("B01 incomplete or duplicate tree never accepted",fail(()=>v6AutomaticMirrorJobs({...next,truncated:true},expanded,1024))&&fail(()=>v6AutomaticMirrorJobs({...next,tree:[...next.tree,next.tree[0]]},expanded,1024)));
 ok("unknown capacity not authorized",v6ReviewedMirrorCapacity(input,tree,next,h,{}).status==="CAPACITY_UNKNOWN");
 const derived={type:"blob",mode:"100644",path:"小說/P/05_Gemini_最新版閱讀分卷/new.txt",sha:h,size:30};ok("new derived reading is held in prepared policy",v6AutomaticMirrorJobs({...next,tree:[...next.tree,derived]},v6PreparedMirrorPolicy(input),1024).held===1);
 const original={type:"blob",mode:"100644",path:"小說/P/00_完整文字下載分冊/原典.txt",sha:h,size:30};ok("original text volumes are not excluded as derived archives",v6AutomaticMirrorJobs({...next,tree:[...next.tree,original]},v6PreparedMirrorPolicy(input),1024).jobs.length===5);
 const denied=[{...policy[0],excludePaths:["小說/P/a.txt"]}];ok("exact reviewed exclusion and cross-project rejection",v6AutomaticMirrorJobs(tree,denied,1024).jobs.length===0&&fail(()=>v6AutomaticMirrorJobs(tree,[{...policy[0],excludePaths:["小說/Q/b.txt"]}],1024)));
 return out;
}


/* 48: exact fixed Git history/control preservation, outside live mirror.
 * These nine reviewed entries are never routed to Canon or executed.
 * All physical work is owner-run, create-only and independently read back. */
const V6_FIXED_ARCHIVE_48=Object.freeze([
 {
  "path": "小說/00_總索引與交接/Drive回補與圖像核驗/核驗清冊/20261208_自動分類硬閘門與根目錄調查.md",
  "blob": "648322dccaab087001e9404cf58f349401c3df99",
  "bytes": 1682
 },
 {
  "path": "小說/README.md",
  "blob": "e798303441e8238f3f67251dee63fb5027ef892f",
  "bytes": 4306
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/004_第四章_地下獵場與第一個進化種.txt",
  "blob": "879689edff0d6d1c240174b53f4e4d70e177c448",
  "bytes": 25531
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/00_重啟設定總綱與章節規劃_v1.0.txt",
  "blob": "082ccfec3d4fd1350985e4b8e0324472e30fab9b",
  "bytes": 30942
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/01_暗線與狀態台帳__1qm_nKsxnpr5YhpOErFMqD1MZeowxAFnrEOmZYspD2gU.txt",
  "blob": "962bff2795f032e5eb67dadef23da980b5b86793",
  "bytes": 10075
 },
 {
  "path": "小說/巨構世界（法月懷造物）/AGENTS.md",
  "blob": "ce527cf2b3a34d3593bd686be9671e90ff0ddef5",
  "bytes": 29702
 },
 {
  "path": "小說/方九×莉雅（改寫線）/AGENTS.md",
  "blob": "94ea40229ccce02d7bc1ecde8d6ea5be9019431e",
  "bytes": 16229
 },
 {
  "path": "小說/理惠/.gitattributes",
  "blob": "5777336ea6c2b4027dcd5c4f567595f1dfa620e3",
  "bytes": 86
 },
 {
  "path": "小說/理惠/AGENTS.md",
  "blob": "9a8889d6e114ffb751eeba971394a5c0d95e110f",
  "bytes": 27306
 }
]);
const V6_FIXED_ARCHIVE_HEAD_48="885676cce2d880dbe4858975bedebf879fadcbf6";
const V6_FIXED_ARCHIVE_TREE_48="a2070feb3f866e46372335f3f1342cf8382a1c26";
function v6FixedArchive48Step(S,env,entries){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>/^[a-f0-9]{64}$/.test(x||""),blob=x=>/^[a-f0-9]{40}$/.test(x||""),id=v6SharedFileId;
 if(!Array.isArray(entries)||entries.length!==9||new Set(entries.map(x=>x.path)).size!==entries.length||entries.some(x=>!x.path.startsWith("小說/")||!blob(x.blob)||!Number.isSafeInteger(x.bytes)||x.bytes<0||x.bytes>1024*1024)||!env.current())throw Error("V6_FIXED_ARCHIVE_INPUT");
 const pin=env.digest(S.canonical([env.writer,env.root,env.folder,entries])),name=(i)=>"NOVEL_V6_FIXED_ARCHIVE_48_"+String(i+1).padStart(2,"0")+"_"+entries[i].blob+".bin";
 let state=env.read();
 if(!state){state={schema:1,pin,next:0,rows:[]};env.write(state);}
 const validate=s=>s&&s.schema===1&&s.pin===pin&&Number.isSafeInteger(s.next)&&s.next>=0&&s.next<=entries.length&&Array.isArray(s.rows)&&(s.rows.length===s.next||s.next<entries.length&&s.rows.length===s.next+1)&&new Set(s.rows.map(r=>r.id)).size===s.rows.length&&s.rows.every((r,i)=>id(r.id)&&![env.root,env.folder].includes(r.id)&&r.name===name(i)&&r.blob===entries[i].blob&&r.bytes===entries[i].bytes&&hex(r.sha256)&&typeof r.version==="string"&&(i<s.next?/^[0-9]{1,40}$/.test(r.version):r.version===""));
 if(!validate(state)||state.finalSeal!==undefined&&(state.next!==entries.length||state.finalSeal!==env.digest(S.canonical([state.pin,state.rows])))||!env.current())throw Error("V6_FIXED_ARCHIVE_STATE");
 const stable=()=>env.current()&&same(env.read(),state);
 if(state.next===entries.length){
  for(let i=0;i<entries.length;i++)if(!stable()||env.verify(state.rows[i],entries[i])!==state.rows[i].version)throw Error("V6_FIXED_ARCHIVE_FINAL_READBACK");
  if(!stable())throw Error("V6_FIXED_ARCHIVE_CHANGED");
  if(state.finalSeal===undefined){const next={...state,finalSeal:env.digest(S.canonical([state.pin,state.rows]))};env.write(next);if(!same(env.read(),next))throw Error("V6_FIXED_ARCHIVE_FINAL_SEAL");}
  return {status:"FIXED_ARCHIVE_PRIVATE_VERIFIED",completed:state.next,total:entries.length,overall:"PARTIAL",activated:false};
 }
 const i=state.next,e=entries[i],bytes=env.source(e),sha=env.digestBytes(bytes);
 if(bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob||!hex(sha)||!stable())throw Error("V6_FIXED_ARCHIVE_SOURCE");
 let r=state.rows[i];
 if(!r){
  r={id:env.allocate(),name:name(i),blob:e.blob,bytes:e.bytes,sha256:sha,version:""};
  const next={...state,rows:[...state.rows,r]};if(!validate(next)||!stable())throw Error("V6_FIXED_ARCHIVE_ID");env.write(next);state=next;
 }
 if(r.sha256!==sha||!stable())throw Error("V6_FIXED_ARCHIVE_PIN");
 const found=env.lookup(r.name);
 if(!Array.isArray(found)||found.length>1||found.length===1&&found[0]!==r.id)throw Error("V6_FIXED_ARCHIVE_COLLISION");
 if(!found.length){if(env.exists(r.id)||!stable())throw Error("V6_FIXED_ARCHIVE_IDENTITY");env.create(r,bytes);}
 const version=env.verify(r,e);
 if(!/^[0-9]{1,40}$/.test(version||"")||!stable())throw Error("V6_FIXED_ARCHIVE_READBACK");
 const next={...state,next:i+1,rows:state.rows.map((x,k)=>k===i?{...x,version}:x)};
 if(!validate(next))throw Error("V6_FIXED_ARCHIVE_STATE");env.write(next);
 return {status:"FIXED_ARCHIVE_PRIVATE_PROGRESS",completed:next.next,total:entries.length,overall:"PARTIAL",activated:false};
}
function novelV6PreserveFixedGitArchive48(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_FIXED_ARCHIVE_48",cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),b=cfg?.bindings?.transfer;
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw;
 if(!b||b.writerId!==writer||cfg.enabled!==false||cfg.publicWritesEnabled!==false||!idle()||novelV5ActiveBudget_||!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))throw Error("V6_FIXED_ARCHIVE_NOT_IDLE");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_FIXED_ARCHIVE_BUSY");
 const retry="NOVEL_V6_FIXED_ARCHIVE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:40,drive:125,blob:30});novelV5ActiveBudget_=budget;
 try{
  const fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)",dig=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),digest=s=>dig(Utilities.newBlob(s).getBytes()),same=(a,z)=>S.canonical(a)===S.canonical(z);
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\b404\b|File not found/i.test(String(e?.message)))return null;throw e;}},ownerOnly=id=>{const a=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !a.nextPageToken&&a.permissions?.length===1&&a.permissions[0].type==="user"&&a.permissions[0].role==="owner";},priv=(m,id,parent,mime)=>m&&m.id===id&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  const installation=JSON.parse(p.getProperty("NOVEL_V6_INSTALL_STATE")||"null"),plan=v6InstallPlan(S,installation,digest),rawSpec=v6InstallSpecs(writer,digest).findIndex(x=>x.key==="raw"),obj=v6InstallObject(S,installation,v6InstallSpecs(writer,digest),rawSpec,digest);
  if(!same(plan.ready.config,cfg)||obj.id!==b.folderId||obj.parentId!==b.rootId||novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==b.rootId)throw Error("V6_FIXED_ARCHIVE_BINDING");
  const folder=()=>{const m=meta(b.folderId);return priv(m,b.folderId,b.rootId,"application/vnd.google-apps.folder")&&m.name===obj.name&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Intent===obj.intent;};
  const cap=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota,num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null,lim=num(cap?.limit),use=num(cap?.usage);
  if(lim===null||use===null||lim-use<100*1024*1024+V6_FIXED_ARCHIVE_48.reduce((s,x)=>s+x.bytes,0))return {status:"FIXED_ARCHIVE_CAPACITY_REVIEW",overall:"PARTIAL",activated:false};
  const c=nsGh_("/git/commits/"+V6_FIXED_ARCHIVE_HEAD_48),tree=nsGh_("/git/trees/"+V6_FIXED_ARCHIVE_TREE_48+"?recursive=1");
  if(c.sha!==V6_FIXED_ARCHIVE_HEAD_48||c.tree?.sha!==V6_FIXED_ARCHIVE_TREE_48||tree.sha!==V6_FIXED_ARCHIVE_TREE_48||tree.truncated!==false||!Array.isArray(tree.tree))throw Error("V6_FIXED_ARCHIVE_TREE");
  const by=new Map(tree.tree.map(x=>[x.path,x]));if(by.size!==tree.tree.length||V6_FIXED_ARCHIVE_48.some(x=>{const y=by.get(x.path);return !y||y.type!=="blob"||!["100644","100755"].includes(y.mode)||y.sha!==x.blob||y.size!==x.bytes;}))throw Error("V6_FIXED_ARCHIVE_PIN");
  const lookup=name=>{const q="'"+b.folderId+"' in parents and trashed = false and name = '"+name+"'",z=novelV5Call_("drive",()=>Drive.Files.list({q,corpora:"user",spaces:"drive",pageSize:100,fields:"nextPageToken,incompleteSearch,files(id,name,parents)"}));if(z.nextPageToken||z.incompleteSearch||!Array.isArray(z.files)||z.files.some(m=>m.name!==name||!same(m.parents,[b.folderId])))throw Error("V6_FIXED_ARCHIVE_LIST");return z.files.map(m=>m.id);};
  const verify=(r,e)=>{const m=meta(r.id);if(!priv(m,r.id,b.folderId,"application/octet-stream")||m.name!==r.name||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Derived!=="FIXED_ARCHIVE_48"||m.appProperties?.novelV6GitBlob!==e.blob||m.canDownload===false||m.capabilities?.canDownload!==true||String(m.size)!==String(e.bytes)||m.sha256Checksum&&m.sha256Checksum!==r.sha256||r.version&&m.version!==r.version||lookup(r.name).join(",")!==r.id)return null;const bytes=novelV5Call_("blob",()=>DriveApp.getFileById(r.id).getBlob().getBytes());return bytes.length===e.bytes&&dig(bytes)===r.sha256&&nsSha_(bytes)===e.blob&&same(m,meta(r.id))&&ownerOnly(r.id)&&folder()?m.version:null;};
  const env={writer,root:b.rootId,folder:b.folderId,current:()=>idle()&&folder(),digest,digestBytes:dig,gitBlob:nsSha_,source:e=>nsGitBytes_(e.blob),read:()=>JSON.parse(p.getProperty(key)||"null"),write:s=>{const t=JSON.stringify(s);if(Utilities.newBlob(t).getBytes().length>8500)throw Error("V6_FIXED_ARCHIVE_PROPERTY_SIZE");p.setProperty(key,t);if(p.getProperty(key)!==t)throw Error("V6_FIXED_ARCHIVE_STATE_READBACK");},lookup,exists:id=>!!meta(id),allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],create:(r,bytes)=>{if(!idle()||!folder())throw Error("V6_FIXED_ARCHIVE_CHANGED");const m=novelV5Call_("drive",()=>Drive.Files.create({id:r.id,name:r.name,mimeType:"application/octet-stream",parents:[b.folderId],appProperties:{novelV6Writer:writer,novelV6Derived:"FIXED_ARCHIVE_48",novelV6GitBlob:r.blob}},Utilities.newBlob(bytes,"application/octet-stream",r.name),{fields:"id"}));if(m.id!==r.id)throw Error("V6_FIXED_ARCHIVE_CREATE");},verify};
  return v6FixedArchive48Step(S,env,V6_FIXED_ARCHIVE_48);
 }catch(e){return {status:e?.v5Deferred?"FIXED_ARCHIVE_DEFERRED":"FIXED_ARCHIVE_REVIEW",overall:"PARTIAL",activated:false};}finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function testV6FixedArchive48(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),G="b".repeat(40),entries=Array.from({length:9},(_,i)=>({path:"小說/P/"+i+".txt",blob:G,bytes:2}));
 function fixture(){const x={live:true,state:null,files:new Map(),n:0,creates:0,lost:false,valid:true},env={writer:"writer",root:"root",folder:"raw",current:()=>x.live,digest:()=>H,digestBytes:()=>H,gitBlob:()=>G,source:()=>[1,2],read:()=>x.state,write:v=>{x.state=JSON.parse(JSON.stringify(v));},lookup:n=>[...x.files.values()].filter(r=>r.name===n).map(r=>r.id),exists:id=>x.files.has(id),allocate:()=>"obj"+(++x.n),create:r=>{x.creates++;x.files.set(r.id,r);if(x.lost)throw Error("lost");},verify:r=>x.valid&&x.files.has(r.id)?"1":null};x.env=env;x.step=()=>v6FixedArchive48Step(S,env,entries);return x;}
 let x=fixture();for(let i=0;i<9;i++)x.step();ok("nine private create only archives",x.creates===9&&x.state.next===9&&x.step().status==="FIXED_ARCHIVE_PRIVATE_VERIFIED");
 ok("repeat verifies no duplicate",x.step().status==="FIXED_ARCHIVE_PRIVATE_VERIFIED"&&x.creates===9);ok("all nine readback seals state",x.state.finalSeal===H);x.env.verify=()=>"2";ok("changed archive version blocks final seal",fail(x.step));x.env.verify=r=>x.valid&&x.files.has(r.id)?"1":null;
 x.valid=false;ok("final readback failure blocks",fail(x.step));
 x=fixture();x.lost=true;ok("lost create response reserves identity",fail(x.step)&&x.state.next===0&&x.state.rows.length===1&&x.creates===1);x.lost=false;ok("resume exact id",x.step().completed===1&&x.creates===1);
 x=fixture();x.env.source=()=>[1];ok("wrong source bytes no create",fail(x.step)&&x.creates===0);
 x=fixture();x.env.lookup=()=>["foreign"];ok("foreign collision no write",fail(x.step)&&x.creates===0);
 x=fixture();x.valid=false;ok("failed readback never advances",fail(x.step)&&x.state.next===0);
 x=fixture();x.live=false;ok("changed input no write",fail(x.step)&&x.creates===0);
 x=fixture();x.step();x.state.rows[0].version="";ok("invalid settled receipt blocked",fail(x.step));
 x=fixture();x.step();x.state.pin="changed";ok("stale archive pin blocked",fail(x.step));
 return out;
}


/* 49: explicit owner private start. No V3 edit, public writes, or hidden
 * configuration edits. The intent and base seals are pinned before enable.
 * A lost response is resumable; a later pause is never silently undone. */
const V6_PRIVATE_START_KEY_49="NOVEL_V6_PRIVATE_START_49";
const V6_PRESERVATION_MARGIN_49=128*1024*1024;
function v6ApplyPreservationMargin49(cap,margin){
 if(margin===undefined)return cap;
 if(margin!==V6_PRESERVATION_MARGIN_49)throw Error("V6_CAPACITY_MARGIN");
 const plannedBytes=cap.plannedBytes+margin;if(!Number.isSafeInteger(plannedBytes))throw Error("V6_CAPACITY_SUM");
 return {...cap,plannedBytes,otherPreservationBytes:margin,status:cap.freeBytes===null?"CAPACITY_UNKNOWN":cap.freeBytes<plannedBytes?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT"};
}
function v6PrivateStartConfig49(base,discovery=null){
 if(discovery!==null&&!v6DiscoveryBindingValid02(discovery))throw Error("V6_B02_INSTALL_BINDING");
 if(!base||base.enabled!==false||base.publicWritesEnabled!==false||base.scheduleApproved!==false||base.revision!==1||base.bootstrapApproved||base.nativeSetupApproved||base.readingSetupApproved||base.isolated!==true||!base.bindings?.git||base.bindings.git.enabled!==false||base.bindings.git.ownerApproved!==false)throw Error("V6_PRIVATE_START_BASE");
 return {...base,...(discovery===null?{}:{privateDiscovery02:discovery}),revision:2,enabled:true,publicWritesEnabled:false,scheduleApproved:true,intervalMinutes:5,initializeHealth:true,workIndexEnabled:true,initializeWorkIndex:true,inventoryBatchSize:4,mirrorBatchSize:4,driveBatchSize:4,catchUpMirror:true,binaryAuditEnabled:true,auditApproved:true,auditInitialize:true,auditPageSize:256,byteAuditApproved:true,byteAuditInitialize:true,byteAuditMaxBytes:20*1024*1024,byteAuditBatchSize:4,freshCoverageApproved:true,freshCoverageBucketsPerStep:16,freshCatalogEnabled:true,freshCatalogShardIdentityEnabled:true,freshDeltaCatalogEnabled:true,freshDeltaShardEnabled:true,freshDeltaCandidateReuseEnabled:true,freshCandidateProjectionEnabled:true,privatePreservationMarginBytes:V6_PRESERVATION_MARGIN_49,reverseMatchApproved:true,privateRouteReadingApproved:!!base.bindings.reading,privateProjectPlacement09:true,familyGenerationApproved04:true,lanes:["INVENTORY","MIRROR","DRIVE","NATIVE","FAMILY_GENERATION",...(base.bindings.reading&&base.bindings.native&&base.bindings.nativeEvidence?["ROUTE_NATIVE_READING","READING_ENTRY"]:[]),...(base.sharedMetadataApproved===true?["SHARED_INVENTORY"]:[]),...(base.sharedMetadataApproved===true&&base.sharedVisibilityApproved===true?["SHARED_VISIBILITY"]:[]),"AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH"],bindings:base.bindings};
}
function v6PrivateStart49(S,env,base,prerequisites,discovery=null){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),target=v6PrivateStartConfig49(base,discovery);
 if(!prerequisites||prerequisites.ready!==true||!/^([a-f0-9]{64})$/.test(prerequisites.pin||"")||!env.current())throw Error("V6_PRIVATE_START_PREREQUISITES");
 const intent={schema:1,pin:prerequisites.pin,baseDigest:env.digest(S.canonical(base)),targetDigest:env.digest(S.canonical(target))};
 let r=env.intent(),c=env.config(),handlers=env.handlers();
 if(!Array.isArray(handlers)||handlers.some(x=>x!=="novelV6RuntimeTick")||handlers.length>1)throw Error("V6_PRIVATE_START_TRIGGER_REVIEW");
 if(r&&!same(r,intent))throw Error("V6_PRIVATE_START_INTENT_CHANGED");
 if(same(c,target)){
  if(!r||!env.current())throw Error("V6_PRIVATE_START_UNSEALED");
  return {status:"PRIVATE_RUNTIME_CONFIG_READY",overall:"PARTIAL",activated:true,schedulePresent:handlers.length===1,publicWrites:false};
 }
 if(!same(c,base)||handlers.length||env.health())throw Error("V6_PRIVATE_START_CONFIG_CHANGED");
 if(!r){if(!env.current())throw Error("V6_PRIVATE_START_CHANGED");env.saveIntent(intent);r=env.intent();}
 if(!same(r,intent)||!env.current()||!same(env.config(),base)||env.handlers().length||env.health())throw Error("V6_PRIVATE_START_CHANGED");
 env.saveConfig(target);
 if(!same(env.config(),target)||!same(env.intent(),intent)||!env.current())throw Error("V6_PRIVATE_START_READBACK");
 return {status:"PRIVATE_RUNTIME_CONFIG_READY",overall:"PARTIAL",activated:true,schedulePresent:false,publicWrites:false};
}
function novelV6EnablePreparedPrivateRuntime49(discoveryInput){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",read=k=>JSON.parse(p.getProperty(k)||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 if(novelV5ActiveBudget_)throw Error("V6_PRIVATE_START_BUSY");
 const cfg=read(key),installation=read("NOVEL_V6_INSTALL_STATE"),plan=v6InstallPlan(S,installation,digest),base=plan.ready.config,same=(a,b)=>S.canonical(a)===S.canonical(b);
 const discoveryState=read(V6_DISCOVERY_INSTALL_KEY_02),discovery=discoveryState?.binding;
 if(!v6DiscoveryBindingValid02(discoveryInput)||discoveryState?.schema!==1||discoveryState.phase!=="VERIFIED"||!same(discoveryState.input,discoveryInput)||!v6DiscoveryBindingValid02(discovery)||!/^[a-f0-9]{64}$/.test(discoveryState.pin||""))throw Error("V6_B02_INSTALL_BINDING");
 if(installation.phase!=="READY"||base.writerId!==writer||!same(cfg,base)&&!same(cfg,v6PrivateStartConfig49(base,discovery)))throw Error("V6_PRIVATE_START_CONFIG_CHANGED");
 const names=["NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_PRIVATE_REVIEW_INPUT",V6_PRIVATE_CONTROL_ACTIVE,V6_PRIVATE_CONTROL_PENDING,"NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE","NOVEL_V6_FIXED_ARCHIVE_48","NOVEL_V6_SYNTHETIC_REPEAT_49",V6_DISCOVERY_INSTALL_KEY_02],raw=names.map(k=>p.getProperty(k)),v=raw.map(x=>JSON.parse(x||"null"));
 const acceptance=v[13],fixed=v[14],repeat=v[15],active=v[10],input=v[9],setupPin=digest(S.canonical(plan.ready)),archivePin=digest(S.canonical([writer,base.bindings.transfer.rootId,base.bindings.transfer.folderId,V6_FIXED_ARCHIVE_48]));
 if(!same(v[0],plan.ready.inventory)||!same(v[1],plan.ready.controls.jobs)||!same(v[2],plan.ready.controls.route)||!same(v[3],plan.ready.controls.scope)||!same(v[5],plan.bp)||!same(v[6],plan.np)||!same(v[7],plan.rp)||!v6MatchesFreshDiscoveryPin(v[8],V6_FRESH_DISCOVERY_PIN)||!input?.carrier||input.ownerApproved!==true||!active||!same(active.reviewCarrier,input.carrier)||!acceptance||acceptance.pin!==setupPin||acceptance.sourceId!==v[12]?.fileId||acceptance.bytes!==V6_PRIVATE_FIXTURE_TEXT.length||acceptance.sha256!==digest(V6_PRIVATE_FIXTURE_TEXT)||!fixed||fixed.pin!==archivePin||fixed.next!==V6_FIXED_ARCHIVE_48.length||fixed.rows?.length!==V6_FIXED_ARCHIVE_48.length||fixed.finalSeal!==digest(S.canonical([fixed.pin,fixed.rows]))||repeat?.schema!==1||repeat.evidenceDigest!==digest(raw[13])||repeat.configDigest!==digest(S.canonical(base)))throw Error("V6_PRIVATE_START_PREREQUISITES");
 const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer);
 if(!w.active||!w.current()||!same(v[16],discoveryState)||discovery.folderId!==w.active.route.folderId||w.active.routeSeal.revision!==2||w.active.refresh!==undefined||discoveryState.pin!==digest(S.canonical([writer,w.active.rootId,w.active.setupPin,w.active.route.digest,w.active.jobs.digest,discoveryInput,{folderId:discovery.folderId,bytes:discovery.bytes,digest:discovery.digest,schema:1,ownerApproved:true}])))throw Error("V6_PRIVATE_START_CONTROL");
 // Recheck current quota and Git access before first activation only. The
 // running config may already have committed if trigger creation lost a reply.
 const first=same(cfg,base),cap=first?novelV6PreviewReviewedMirror():null;
 if(first&&(cap.status!=="CAPACITY_BASELINE_SUFFICIENT"||cap.freeBytes<cap.plannedBytes+V6_PRESERVATION_MARGIN_49))return {status:"PRIVATE_START_CAPACITY_REVIEW",overall:"PARTIAL",activated:false};
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_PRIVATE_START_BUSY");
 try{
  const current=()=>names.every((k,i)=>p.getProperty(k)===raw[i])&&w.current()&&!!p.getProperty("NOVEL_V6_GITHUB_TOKEN");
  const write=(k,x)=>{const s=JSON.stringify(x);p.setProperty(k,s);if(p.getProperty(k)!==s)throw Error("V6_PRIVATE_START_READBACK");};
  return v6PrivateStart49(S,{current,digest,intent:()=>read(V6_PRIVATE_START_KEY_49),config:()=>read(key),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),handlers:()=>ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()),saveIntent:x=>write(V6_PRIVATE_START_KEY_49,x),saveConfig:x=>write(key,x)},base,{ready:true,pin:digest(S.canonical(raw))},discovery);
 }finally{l.releaseLock();}
}
/* Keep initial install activation and trigger readback separate. A caller
 * can retry the sealed prepared start; it never calls the explicit resume. */
function v6PrivateScheduleHandoff66(configResult,scheduleResult){
 if(configResult?.status!=="PRIVATE_RUNTIME_CONFIG_READY"||configResult.activated!==true||configResult.publicWrites!==false)return configResult;
 const status=typeof scheduleResult?.status==="string"&&/^SCHEDULE_[A-Z_]+$/.test(scheduleResult.status)?scheduleResult.status:"SCHEDULE_REVIEW",scheduled=["SCHEDULE_ALREADY_PRESENT","SCHEDULE_CREATED","SCHEDULE_RECOVERED"].includes(status)&&scheduleResult?.schedulePresent===true;
 return {status:scheduled?"PRIVATE_MIGRATION_SCHEDULED":status,overall:"PARTIAL",activated:scheduled,configEnabled:scheduled?true:null,schedulePresent:scheduled?true:null,publicWrites:false,fullLibraryVerified:false,v3Untouched:true,cutoverAuthorized:false};
}
function novelV6StartPreparedPrivateMigration(discoveryInput){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!v6DiscoveryBindingValid02(discoveryInput))return {status:"PRIVATE_DISCOVERY_POLICY_REQUIRED",overall:"PARTIAL",activated:false,publicWrites:false};
 // A recorded start or paused configuration must never rerun installation.
 if(!p.getProperty(V6_PRIVATE_START_KEY_49)){
  const r=novelV6InstallPreparedPrivateMigration();if(r.status!=="PRIVATE_CONTROLS_READY_DISABLED")return r;
  const h=novelV6PreserveFixedGitArchive48();if(h.status!=="FIXED_ARCHIVE_PRIVATE_VERIFIED")return h;
  const a=novelV6InstallAcceptance();if(a.status!=="INSTALL_PRIVATE_REPEAT_VERIFIED")return a;
 }
 // Provision before sealing activation. A retry after a committed config uses
 // the verified receipt; a paused or otherwise changed config is never reset.
 if(!p.getProperty(V6_PRIVATE_START_KEY_49)||cfg?.enabled===false){const d=novelV6ProvisionDiscovery02(discoveryInput);if(d.status!=="PRIVATE_DISCOVERY_POLICY_READY_DISABLED")return d;}
 const r=novelV6EnablePreparedPrivateRuntime49(discoveryInput);if(r.status!=="PRIVATE_RUNTIME_CONFIG_READY")return r;
 let s;try{s=novelV6RuntimeInstallSchedule();}catch(e){s={status:"SCHEDULE_REVIEW"};}
 return v6PrivateScheduleHandoff66(r,s);
}
function testV6PrivateStart49(S){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},base={revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,bindings:{git:{enabled:false,ownerApproved:false}}},H="a".repeat(64);
 function fixture(){const x={c:base,i:null,h:null,handlers:[],live:true,saves:0,changes:0};x.env={current:()=>x.live,digest:()=>H,intent:()=>x.i,config:()=>x.c,health:()=>x.h,handlers:()=>x.handlers,saveIntent:v=>{x.i=v;x.saves++;},saveConfig:v=>{x.c=v;x.changes++;}};x.run=(p={ready:true,pin:H},binding=null)=>v6PrivateStart49(S,x.env,base,p,binding);return x;}
 let x=fixture();ok("private only config enables bounded lanes",x.run().activated&&x.c.enabled&&x.c.publicWritesEnabled===false&&x.c.mirrorBatchSize===4&&x.c.driveBatchSize===4&&x.c.lanes.includes("FRESH_COVERAGE")&&x.c.bindings.git.enabled===false);
 ok("retry no property rewrite",x.run().activated&&x.saves===1&&x.changes===1);
 x.handlers=["novelV6RuntimeTick"];ok("existing private trigger reported",x.run().schedulePresent);
 x=fixture();x.env.saveConfig=()=>{throw Error("lost");};ok("intent persists on failed commit",fail(x.run)&&x.i&&x.c===base);x.env.saveConfig=v=>x.c=v;ok("resume sealed commit",x.run().activated&&x.saves===1);
 x=fixture();x.run();x.c={...x.c,revision:3,enabled:false,scheduleApproved:false};ok("pause never auto reenables",fail(x.run));
 x=fixture();x.handlers=["unrelated"];ok("foreign trigger blocked",fail(x.run)&&x.saves===0);
 x=fixture();x.h={lease:null};ok("preexisting runtime health blocked",fail(x.run)&&x.saves===0);
 x=fixture();ok("missing prerequisite denied",fail(()=>x.run({ready:false,pin:H}))&&x.saves===0);
 x=fixture();x.live=false;ok("changed controls denied",fail(x.run)&&x.saves===0);
 x=fixture();x.c=v6PrivateStartConfig49(base);ok("unsealed active config denied",fail(x.run));
 x=fixture();x.run();ok("changed prerequisite pin denied",fail(()=>x.run({ready:true,pin:"b".repeat(64)})));
 const binding={schema:1,ownerApproved:true,fileId:"policy",folderId:"controls",bytes:321,digest:H};
 x=fixture();ok("B02 provisioned discovery binding is included in sealed activation",x.run({ready:true,pin:H},binding).activated&&S.canonical(x.c.privateDiscovery02)===S.canonical(binding)&&x.c.publicWritesEnabled===false);
 // Fixture digest is constant, so equality of the committed config is the
 // additional guard against policy changes on a repeated call.
 ok("B02 cannot replace policy binding on active start retry",fail(()=>x.run({ready:true,pin:H},{...binding,fileId:"other"}))&&x.c.privateDiscovery02.fileId==="policy");
 x=fixture();ok("B02 invalid policy rejected before activation",fail(()=>x.run({ready:true,pin:H},{...binding,ownerApproved:false}))&&!x.i&&!x.c.enabled);
 const ready={status:"PRIVATE_RUNTIME_CONFIG_READY",activated:true,publicWrites:false},handoff=s=>v6PrivateScheduleHandoff66(ready,s);
 for(const status of ["SCHEDULE_CREATED","SCHEDULE_ALREADY_PRESENT","SCHEDULE_RECOVERED"]){const r=handoff({status,schedulePresent:true});ok("prepared start accepts verified "+status,r.status==="PRIVATE_MIGRATION_SCHEDULED"&&r.activated&&r.configEnabled&&r.schedulePresent&&!r.cutoverAuthorized&&!r.fullLibraryVerified);}
 for(const status of ["SCHEDULE_CREATE_UNCERTAIN","SCHEDULE_CONFIG_CHANGED","SCHEDULE_TRIGGER_REVIEW","SCHEDULE_REVIEW"]){const r=handoff({status,schedulePresent:false});ok("prepared start holds "+status,r.status===status&&!r.activated&&r.configEnabled===null&&r.schedulePresent===null);}
 ok("schedule success label without readback not activation",!handoff({status:"SCHEDULE_CREATED"}).activated);
 ok("unready config never upgraded by trigger",v6PrivateScheduleHandoff66({status:"PRIVATE_START_CAPACITY_REVIEW",activated:false},{status:"SCHEDULE_CREATED",schedulePresent:true}).status==="PRIVATE_START_CAPACITY_REVIEW");
 return t;
}

function testV6PreservationMargin49(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},M=V6_PRESERVATION_MARGIN_49,cap={plannedBytes:1000,freeBytes:M+999,status:"CAPACITY_BASELINE_SUFFICIENT"};
 ok("extra margin may block otherwise sufficient quota",v6ApplyPreservationMargin49(cap,M).status==="CAPACITY_REVIEW");
 ok("known allocated credit can recover margin gate",v6ApplyPreservationMargin49({...cap,plannedBytes:999},M).status==="CAPACITY_BASELINE_SUFFICIENT");
 ok("unknown quota remains held",v6ApplyPreservationMargin49({...cap,freeBytes:null},M).status==="CAPACITY_UNKNOWN");
 ok("fixed margin is added once",v6ApplyPreservationMargin49(cap,M).plannedBytes===M+1000);
 let bad=false;try{v6ApplyPreservationMargin49(cap,1);}catch(e){bad=true;}ok("cannot reduce fixed margin",bad);
 return t;
}


/* 51: distinguish exact private snapshot evidence, static text quality and
 * the two release hard gates. Neither a counter nor a static render grants
 * publication, changes V3, or claims full-library coverage. */
function v6ReleaseAssessment51(c,live){
 const out={authority:"PRIVATE_RELEASE_DIAGNOSTIC_ONLY",overall:"PARTIAL",status:"RELEASE_BLOCKED",goalGate:"BLOCKED",qualityGate:"BLOCKED",privateMirrorSnapshot:"REVIEW",privateRouteStageSnapshot:"REVIEW",staticTextSnapshot:"REVIEW",fullLibraryVerified:false,renderVerified:false,publicWritesAuthorized:false,v3SwitchAllowed:false,blockers:[]};
 const n=x=>Number.isSafeInteger(x)&&x>=0,hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),sum=o=>o&&Object.values(o).every(n)?Object.values(o).reduce((a,b)=>a+b,0):null;
 if(!c||!live||live.currentCatalogRechecked!==true||!hash(live.head)||c.context?.gitCommit!==live.head||c.complete!==true||c.indexAdvanced!==false||c.indexSequence!==c.latestSequence||!n(c.indexSequence)||c.next!==256||c.totalBuckets!==256||!n(c.total)||c.processed!==c.total||sum(c.counts)!==c.total||sum(c.readingCounts)!==c.total){out.blockers.push("CURRENT_COMPLETE_COVERAGE_REQUIRED");return out;}
 const d=c.denominators;
 if(!d||!["approvedMirror","approvedRoute","gitPaths","routeRows","unapprovedGitPaths","unapprovedRoute"].every(k=>n(d[k]))||d.approvedMirror+d.approvedRoute!==c.total||d.approvedMirror+d.unapprovedGitPaths!==d.gitPaths||d.approvedRoute+d.unapprovedRoute!==d.routeRows||sum(c.stageCounts)!==d.approvedRoute||Object.entries(c.counts).filter(([k])=>k.startsWith("MIRROR_")).reduce((a,[,v])=>a+v,0)!==d.approvedMirror||Object.entries(c.counts).filter(([k])=>k.startsWith("ROUTE_")).reduce((a,[,v])=>a+v,0)!==d.approvedRoute||Object.entries(c.readingCounts).filter(([k])=>k.startsWith("MIRROR_")).reduce((a,[,v])=>a+v,0)!==d.approvedMirror||Object.entries(c.readingCounts).filter(([k])=>k.startsWith("ROUTE_")).reduce((a,[,v])=>a+v,0)!==d.approvedRoute){out.blockers.push("DENOMINATOR_REVIEW");return out;}
 const raw=c.counts.MIRROR_RAW_EQUAL||0,stage=c.stageCounts.STAGE_EQUAL||0,qualityGood=Object.entries(c.readingCounts).filter(([k])=>/_(?:TEXT_STATIC_EXACT|TEXT_PAGED_STATIC_EXACT)$/.test(k)).reduce((a,[,v])=>a+v,0),nonText=(c.readingCounts.MIRROR_NON_TEXT||0)+(c.readingCounts.ROUTE_NON_TEXT||0);
 out.counts={mirrorExpected:d.approvedMirror,mirrorRawEqual:raw,routeStageExpected:d.approvedRoute,routeStageEqual:stage,staticTextExact:qualityGood,nonText,readingReview:c.total-qualityGood-nonText,unapprovedGitPaths:d.unapprovedGitPaths,unapprovedRoute:d.unapprovedRoute};
 if(d.approvedMirror>0&&raw===d.approvedMirror)out.privateMirrorSnapshot="EXACT_APPROVED_SCOPE_SNAPSHOT";else out.blockers.push("MIRROR_RAW_READBACK_PENDING");
 if(d.approvedRoute>0&&stage===d.approvedRoute)out.privateRouteStageSnapshot="EXACT_APPROVED_STAGE_SNAPSHOT";else out.blockers.push("ROUTE_STAGE_READBACK_PENDING");
 if(qualityGood>0&&qualityGood+nonText===c.total)out.staticTextSnapshot="EXACT_APPROVED_TEXT_STATIC_SNAPSHOT";else out.blockers.push("TEXT_STATIC_QUALITY_PENDING");
 if(d.unapprovedGitPaths||d.unapprovedRoute)out.blockers.push("HELD_SCOPE_DISPOSITION_REQUIRED");
 if(nonText)out.blockers.push("NON_TEXT_RENDER_OR_FORMAT_ACCEPTANCE_REQUIRED");
 // The following require independent live evidence not supplied by this
 // journal. In particular no guessed approval, native bundle or reverse state.
 out.blockers.push("REVERSE_DISCOVERY_AND_DISPOSITION_REQUIRED","NATIVE_BUNDLE_AND_SHARED_SOURCE_ACCEPTANCE_REQUIRED","BROWSER_AND_READING_ENTRY_ACCEPTANCE_REQUIRED","LIVE_BIDIRECTIONAL_CONFLICT_AND_SWITCH_ACCEPTANCE_REQUIRED");
 if(out.privateMirrorSnapshot.startsWith("EXACT")&&out.privateRouteStageSnapshot.startsWith("EXACT")&&out.staticTextSnapshot.startsWith("EXACT"))out.status="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED";
 return out;
}
function novelV6ReleaseCheckStep51(){
 const r=novelV6FreshCoverageStep(),c=r.coverage||null;
 // Only this fresh guarded coverage invocation can supply the current
 // catalog flag. The result remains snapshot evidence, not a new byte read.
 const result=v6ReleaseAssessment51(c,{currentCatalogRechecked:!!c&&r.status==="FRESH_COVERAGE_SNAPSHOT_COMPLETE",head:c?.context?.gitCommit||null});
 return {...result,coverageStatus:r.status,coverageProgress:c?{processed:c.processed,total:c.total,next:c.next,indexAdvanced:c.indexAdvanced}:null};
}
function novelV6ReleaseStatus51(){
 const c=novelV6FreshCoverageLatest();
 return {authority:"PRIVATE_HISTORICAL_STATUS_ONLY",overall:"PARTIAL",status:"RELEASE_BLOCKED",goalGate:"BLOCKED",qualityGate:"BLOCKED",fullLibraryVerified:false,publicWritesAuthorized:false,v3SwitchAllowed:false,coverage:c?{complete:c.record.complete,processed:c.record.processed,total:c.record.total,indexAdvanced:c.indexAdvanced,counts:c.record.counts,stageCounts:c.record.stageCounts,readingCounts:c.record.readingCounts||null}:null,blockers:["RUN_CURRENT_RELEASE_CHECK","REVERSE_DISCOVERY_AND_DISPOSITION_REQUIRED","LIVE_BIDIRECTIONAL_CONFLICT_AND_SWITCH_ACCEPTANCE_REQUIRED"]};
}
function testV6ReleaseAssessment51(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},H="a".repeat(40),live={currentCatalogRechecked:true,head:H},c={context:{gitCommit:H},complete:true,indexAdvanced:false,indexSequence:8,latestSequence:8,next:256,totalBuckets:256,total:3,processed:3,counts:{MIRROR_RAW_EQUAL:2,ROUTE_REVIEW:1},stageCounts:{STAGE_EQUAL:1},readingCounts:{MIRROR_TEXT_STATIC_EXACT:1,MIRROR_NON_TEXT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1},denominators:{approvedMirror:2,approvedRoute:1,gitPaths:3,routeRows:1,unapprovedGitPaths:1,unapprovedRoute:0}},run=(x=c,y=live)=>v6ReleaseAssessment51(x,y);
 let r=run();ok("approved exact private snapshots distinguish stage and public route",r.status==="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED"&&r.privateRouteStageSnapshot.startsWith("EXACT"));
 ok("even complete approved scope does not authorize switch",r.goalGate==="BLOCKED"&&r.qualityGate==="BLOCKED"&&!r.publicWritesAuthorized&&!r.v3SwitchAllowed&&!r.fullLibraryVerified);
 ok("held and binary counts stay visible",r.counts.unapprovedGitPaths===1&&r.counts.nonText===1);
 ok("stale catalog blocks",run(c,{...live,currentCatalogRechecked:false}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("changed Git head blocks",run(c,{...live,head:"b".repeat(40)}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("advanced index blocks",run({...c,indexAdvanced:true}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("incomplete coverage blocks",run({...c,complete:false}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("wrong reading denominator blocks",run({...c,readingCounts:{MIRROR_TEXT_STATIC_EXACT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1}}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("missing route stage does not pass",run({...c,stageCounts:{STAGE_REVIEW:1}}).privateRouteStageSnapshot==="REVIEW");
 ok("wrapper not raw mirror",run({...c,counts:{MIRROR_WRAPPED_PAYLOAD_EQUAL:2,ROUTE_REVIEW:1}}).privateMirrorSnapshot==="REVIEW");
 ok("historical text unmeasured stays held",run({...c,readingCounts:{MIRROR_TEXT_UNMEASURED:1,MIRROR_NON_TEXT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1}}).staticTextSnapshot==="REVIEW");
 ok("misclassified route versus mirror total blocks",run({...c,counts:{MIRROR_RAW_EQUAL:1,ROUTE_REVIEW:2}}).blockers[0]==="DENOMINATOR_REVIEW");
 return t;
}


/* 57: append-only reviewed PRIVATE route updates, using the existing
 * inventory lane and immutable paired controls. Never grants publication.
 * The initial install receipt and all old objects are retained. */
const V6_PRIVATE_REFRESH_57="NOVEL_V6_PRIVATE_CONTROL_REFRESH_PENDING",V6_PRIVATE_REFRESH_NAME_57="NOVEL_V6_PRIVATE_ROUTE_UPDATE.json";
function v6PrivateRefreshPlan57(S,core,routes,jobs,request,active){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),h=x=>/^[a-f0-9]{64}$/.test(x||""),keys=["schema","ownerApproved","expectedRouteRevision","expectedRouteDigest","expectedJobsDigest","additions"];
 core.validate(routes);
 if(!request||Object.keys(request).sort().join(",")!==keys.sort().join(",")||request.schema!==1||request.ownerApproved!==true||request.expectedRouteRevision!==routes.revision||request.expectedRouteDigest!==active.route.digest||request.expectedJobsDigest!==active.jobs.digest||!h(jobs.digest)||jobs.digest!==active.jobs.digest||active.routeSeal.revision!==routes.revision||!Array.isArray(request.additions)||!request.additions.length||request.additions.length>20||jobs.schema!==1||jobs.ownerApproved!==true||!Number.isSafeInteger(jobs.revision)||jobs.revision<1||!Array.isArray(jobs.jobs)||jobs.jobs.some(j=>j.publicPlacementRequested===true)||routes.revision>=Number.MAX_SAFE_INTEGER||jobs.revision>=Number.MAX_SAFE_INTEGER)throw Error("V6_REFRESH_REQUEST");
 const nextRoutes=JSON.parse(JSON.stringify(routes)),nextJobs=JSON.parse(JSON.stringify(jobs));delete nextJobs.digest;
 const allowed=new Set(["key","kind","sourceId","parentId","sourceName","destination","layout","format","reviewed","projectId","lineId","edition","descendants","firstChapter","allowZip","discoveryAnchor"]),priorKeys=new Set(routes.rules.map(x=>x.key)),priorIds=new Set(routes.rules.map(x=>x.sourceId));
 const overlap=(x,y)=>x===y||x.startsWith(y+"/")||y.startsWith(x+"/");
 for(const x of request.additions){
  if(!x||Object.keys(x).some(k=>!allowed.has(k))||!v6DiscoveryAnchorValid02(x,active.rootId)||priorKeys.has(x.key)||priorIds.has(x.sourceId)||x.sourceId===active.rootId||nextRoutes.rules.some(y=>overlap(x.destination,y.destination)))throw Error("V6_REFRESH_OVERLAP");
  priorKeys.add(x.key);priorIds.add(x.sourceId);nextRoutes.rules.push(x);
 }
 nextRoutes.revision++;nextJobs.revision++;core.validate(nextRoutes);
 const drive=nextJobs.autoDrive===undefined?[]:nextJobs.autoDrive,native=nextJobs.autoNative===undefined?[]:nextJobs.autoNative;
 if(!Array.isArray(drive)||!Array.isArray(native)||drive.some(x=>x.privateApproved!==true||x.publicPlacementRequested!==false||x.routeRevision!==routes.revision||!routes.rules.some(y=>y.key===x.routeKey))||native.some(x=>x.privateApproved!==true||x.routeRevision!==routes.revision||!routes.rules.some(y=>y.key===x.routeKey)))throw Error("V6_REFRESH_EXISTING_POLICY");
 nextJobs.autoDrive=drive.map(x=>({...x,routeRevision:nextRoutes.revision}));nextJobs.autoNative=native.map(x=>({...x,routeRevision:nextRoutes.revision}));
 for(const x of request.additions){
  nextJobs.autoDrive.push({routeKey:x.key,routeRevision:nextRoutes.revision,privateApproved:true,publicPlacementRequested:false,representations:x.format==="native_text"?["NATIVE_TEXT","NATIVE_DOCX"]:x.format==="raw"?["RAW"]:["RAW","NATIVE_TEXT","NATIVE_DOCX"]});
  if(x.format!=="raw")nextJobs.autoNative.push({routeKey:x.key,routeRevision:nextRoutes.revision,privateApproved:true,captureImages:true,captureRevisionExports:true});
 }
 // Reuse real native policy validation. Existing mirror and reading policies
 // are copied byte-for-byte at the object level and never widened here.
 v6NativeSourcePolicy(nextJobs,nextRoutes);
 if(nextJobs.autoDrive.length>1000||!same(nextJobs.autoMirror??null,jobs.autoMirror??null))throw Error("V6_REFRESH_POLICY");
 return {routes:nextRoutes,jobs:nextJobs};
}
// A new folder must not swallow an existing source, and a new source
// must not enter an existing folder scope. Check actual ancestry, not names.
function v6PrivateRefreshDisjoint57(prior,additions,root,meta){
 const cache=new Map(),get=id=>{if(!cache.has(id))cache.set(id,meta(id));return cache.get(id);};
 const ancestors=id=>{const seen=new Set([id]);let m=get(id);if(!m||m.id!==id||m.trashed!==false)return null;
  while(id!==root){if(!m||m.id!==id||m.trashed!==false||m.parents?.length!==1||seen.size>32)return null;id=m.parents[0];if(seen.has(id))return null;seen.add(id);if(id!==root){m=get(id);if(m?.mimeType!=="application/vnd.google-apps.folder")return null;}}
  return seen;};
 const seen=prior.slice();
 for(const x of additions){
  const a=ancestors(x.sourceId);if(!a)return false;
  for(const y of seen){
   if(x.sourceId===y.sourceId||y.kind==="folder"&&a.has(y.sourceId))return false;
   if(x.kind==="folder"){const b=ancestors(y.sourceId);if(!b||b.has(x.sourceId))return false;}
  }
  seen.push(x);
 }
 return true;
}
function v6PrivateRefreshObjects57(S,env,active,carrier,plan,state){
 const names=["NOVEL_RULE_ROUTES.json","NOVEL_V6_RUNTIME_JOBS.json"],initialIds=active.refresh?.initialIds||[active.route.folderId,active.route.fileId,active.jobs.fileId],folder=active.route.folderId;
 if(!Array.isArray(state.ids)||state.ids.length!==2||!state.ids.every(v6SharedFileId)||new Set([active.rootId,active.parentFolderId,...initialIds,active.route.fileId,active.jobs.fileId,carrier.id,...state.ids]).size!==(active.refresh?10:8))throw Error("V6_REFRESH_IDS");
 const specs=[plan.routes,plan.jobs].map((x,n)=>{const body=JSON.stringify(x);return {id:state.ids[n],parent:folder,name:names[n],mime:"application/json",body,intent:env.digest(S.canonical(["V6_CONTROL_REFRESH",active.setupPin,state.pin,state.ids[n],env.digest(body)]))};});
 const binding=o=>({writerId:active.writerId,folderId:folder,fileId:o.id,bytes:env.byteLength(o.body),digest:env.digest(o.body),ownerApproved:true});
 const route={...binding(specs[0]),controlFolderId:folder},jobs=binding(specs[1]);
 if([route,jobs].some(x=>x.bytes<2||x.bytes>1048576))throw Error("V6_REFRESH_SIZE");
 return {specs,active:{...active,route,jobs,routeSeal:{writerId:active.writerId,fileId:route.fileId,controlFolderId:folder,revision:plan.routes.revision,digest:route.digest},refresh:{initialIds,previousRevision:active.routeSeal.revision,previousRouteDigest:active.route.digest,previousJobsDigest:active.jobs.digest,carrierId:carrier.id,carrierDigest:carrier.digest}}};
}
function v6PrivateRefreshStep57(S,env,active,carrier,routes,jobs){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false});
 if(!env.current()||!same(env.active(),active))throw Error("V6_REFRESH_CHANGED");
 if(!carrier)return out("NO_PRIVATE_ROUTE_UPDATE");
 if(active.refresh?.carrierId===carrier.id&&active.refresh.carrierDigest===carrier.digest)return out("PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED");
 if(active.refresh&&active.refresh.carrierId!==carrier.id)throw Error("V6_REFRESH_CARRIER_ID");
 const plan=v6PrivateRefreshPlan57(S,createRuleCore(),routes,jobs,carrier.request,active),pin=env.digest(S.canonical([active.route.digest,active.jobs.digest,carrier.id,carrier.version,carrier.digest,plan]));
 let state=env.pending();
 const previousCommitted=state&&state.targetRevision===active.routeSeal.revision&&state.carrierDigest===active.refresh?.carrierDigest;
 const sourceOk=()=>env.current()&&same(env.active(),active)&&env.sources(carrier.request.additions);
 if(!sourceOk())throw Error("V6_REFRESH_SOURCE_CHANGED");
 if(!state||previousCommitted){
  state={schema:1,pin,carrierDigest:carrier.digest,targetRevision:plan.routes.revision,ids:env.allocate(),next:0};
  v6PrivateRefreshObjects57(S,env,active,carrier,plan,state);env.save(state);
 }
 if(state.schema!==1||state.pin!==pin||state.carrierDigest!==carrier.digest||state.targetRevision!==plan.routes.revision||!Number.isSafeInteger(state.next)||state.next<0||state.next>2)throw Error("V6_REFRESH_PENDING_CHANGED");
 const o=v6PrivateRefreshObjects57(S,env,active,carrier,plan,state),stable=()=>env.current()&&same(env.active(),active)&&same(env.pending(),state);
 if(!stable())throw Error("V6_REFRESH_CHANGED");
 if(state.next<2){
  const spec=o.specs[state.next];if(!env.exists(spec.id)){if(!stable())throw Error("V6_REFRESH_CHANGED");env.create(spec);}
  if(!env.verify(spec)||!stable())throw Error("V6_REFRESH_READBACK");
  env.save({...state,next:state.next+1});return out("PRIVATE_ROUTE_UPDATE_PROGRESS");
 }
 if(!o.specs.every(env.verify)||!sourceOk()||!stable())throw Error("V6_REFRESH_FINAL_REVIEW");
 env.commit(o.active);
 if(!same(env.active(),o.active)||!same(env.pending(),state))throw Error("V6_REFRESH_COMMIT_READBACK");
 return out("PRIVATE_ROUTE_UPDATE_APPLIED");
}
function novelV6PrivateControlRefresh57_(cfg,budget,atomic){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false});
 if(cfg.enabled!==true||cfg.isolated!==true||(cfg.publicWritesEnabled!==false&&cfg.scopedPublication58!==true)||cfg.writerId!==writer||!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))return out("PRIVATE_ROUTE_UPDATE_NOT_ENABLED");
 return atomic(()=>{
  const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer),active=w.active,b=cfg.bindings,inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),configRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG");
  if(!active||active.rootId!==b.transfer.rootId||S.canonical(JSON.parse(configRaw||"null"))!==S.canonical(cfg))throw Error("V6_REFRESH_CONFIG");
  const same=(x,y)=>S.canonical(x)===S.canonical(y),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),byteLength=s=>Utilities.newBlob(s,"application/json").getBytes().length,fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties";
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\\b404\\b|File not found/i.test(String(e?.message)))return null;throw e;}},ownerOnly=id=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner");},priv=(m,id,parent,mime)=>m&&m.id===id&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  const folder=active.route.folderId,F="application/vnd.google-apps.folder";
  if(!priv(meta(folder),folder,active.parentFolderId,F))throw Error("V6_REFRESH_FOLDER");
  const list=()=>{const x=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+folder+"' in parents and trashed=false and name='"+V6_PRIVATE_REFRESH_NAME_57+"'",fields:"nextPageToken,incompleteSearch,files(id,name)",pageSize:2,spaces:"drive"}));if(x.nextPageToken||x.incompleteSearch||!Array.isArray(x.files)||x.files.length>1)throw Error("V6_REFRESH_CARRIER_AMBIGUOUS");return x.files[0]||null;};
  const hit=list(),readBody=id=>{const q=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob());return {text:q.getDataAsString("UTF-8"),bytes:q.getBytes().length};};
  // Never interleave the manual carrier with a pending automatic transaction.
  const proposalRaw=p.getProperty(V6_DISCOVERY_PROPOSAL_KEY_02);
  if(hit&&JSON.parse(proposalRaw||"null"))return out("PRIVATE_DISCOVERY_CHANNEL_REVIEW");
  const auto=hit?null:cfg.privateDiscovery02;
  if(!hit&&!auto)return out("NO_PRIVATE_ROUTE_UPDATE");
  if(auto&&(!v6DiscoveryBindingValid02(auto)||!v6PrivateDiscoveryMode02(cfg)||auto.folderId!==folder))throw Error("V6_B02_POLICY_BINDING");
  const id=hit?.id||auto.fileId,m=meta(id),name=hit?V6_PRIVATE_REFRESH_NAME_57:V6_DISCOVERY_POLICY_NAME_02;
  if(!priv(m,id,folder,"application/json")||m.name!==name||!/^[0-9]{1,40}$/.test(m.version||"")||!Number.isSafeInteger(Number(m.size))||Number(m.size)<2||Number(m.size)>65536)throw Error("V6_REFRESH_CARRIER");
  const body=readBody(id),hash=digest(body.text);
  if(body.bytes!==Number(m.size)||byteLength(body.text)!==body.bytes||m.sha256Checksum!==hash||!same(meta(id),m)||auto&&(auto.digest!==hash||auto.bytes!==body.bytes))throw Error("V6_REFRESH_CARRIER_BYTES");
  if(hit&&active.refresh?.carrierId===id&&active.refresh.carrierDigest===hash)return out("PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED");
  const current=()=>w.current()&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===configRaw&&same(meta(id),m)&&ownerOnly(id)&&priv(meta(folder),folder,active.parentFolderId,F)&&(list()?.id||null)===(hit?.id||null);
  const routes=novelV6ReadRouteTable_(()=>true,false).table,jobs=novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>true),denied=new Set([...v6RuntimeExcludedIds(b,inv,p),id]);
  const read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,v)=>{const raw=JSON.stringify(v);p.setProperty(k,raw);if(p.getProperty(k)!==raw)throw Error("V6_REFRESH_PROPERTY_READBACK");};
  let carrier;
  if(hit)carrier={id,version:m.version,digest:hash,request:JSON.parse(body.text)};
  else {
   const d=v6AutoRouteCarrier02(S,{current,proposal:()=>read(V6_DISCOVERY_PROPOSAL_KEY_02),refreshPending:()=>read(V6_PRIVATE_REFRESH_57),save:v=>write(V6_DISCOVERY_PROPOSAL_KEY_02,v),digest,byteLength,snapshot:()=>novelV6ReadClaimSnapshotUnderLock_(()=>true,b.placement,false,"PRIVATE_USER"),excluded:()=>[...denied]},active,routes,jobs,auto,JSON.parse(body.text),m.version);
   if(!d.carrier)return out(d.status);carrier=d.carrier;
  }
  const sources=rs=>v6PrivateRefreshDisjoint57(routes.rules,rs,active.rootId,meta)&&rs.every(r=>{
   if(denied.has(r.sourceId)||r.sourceId===active.rootId)return false;
   const x=meta(r.sourceId),mime=r.kind==="folder"?F:x?.mimeType;
   if(!mime||r.kind==="file"&&mime===F||!priv(x,r.sourceId,r.parentId,mime)||x.name!==r.sourceName||Object.keys(x.appProperties||{}).some(k=>/^novelV[56]/.test(k)))return false;
   if(r.kind==="file"&&(r.format==="native_text"?mime!=="application/vnd.google-apps.document":mime.startsWith("application/vnd.google-apps.")))return false;
   const folders=Object.create(null);if(r.kind==="folder")folders[r.sourceId]={...x,mime:x.mimeType};
   let id=r.parentId,seen=new Set([r.sourceId]);while(id!==active.rootId){if(denied.has(id)||seen.has(id)||seen.size>32)return false;seen.add(id);const q=meta(id);if(!q||q.mimeType!==F||q.ownedByMe!==true||q.shared!==false||q.trashed!==false||q.driveId||q.parents?.length!==1||Object.keys(q.appProperties||{}).some(k=>/^novelV[56]/.test(k))||!ownerOnly(id))return false;folders[id]={...q,mime:q.mimeType};id=q.parents[0];}
   return v6DiscoveredRouteCurrent02(createRuleCore(),r,active.rootId,folders,r.kind==="file"?{...x,mime:x.mimeType}:null)&&same(meta(r.sourceId),x);
  });
  const verify=o=>{const x=meta(o.id);if(!priv(x,o.id,o.parent,o.mime)||x.name!==o.name||x.appProperties?.novelV6Writer!==writer||x.appProperties?.novelV6Derived!=="PRIVATE_CONTROL_REFRESH"||x.appProperties?.novelV6Intent!==o.intent||Number(x.size)!==byteLength(o.body))return false;const q=readBody(o.id);return q.text===o.body&&q.bytes===byteLength(o.body)&&same(meta(o.id),x);};
  return v6PrivateRefreshStep57(S,{current,active:()=>read(V6_PRIVATE_CONTROL_ACTIVE),pending:()=>read(V6_PRIVATE_REFRESH_57),save:v=>write(V6_PRIVATE_REFRESH_57,v),commit:v=>write(V6_PRIVATE_CONTROL_ACTIVE,v),digest,byteLength,sources,allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:2,space:"drive",type:"files"})).ids,exists:id=>!!meta(id),verify,create:o=>{const x=novelV5Call_("drive",()=>Drive.Files.create({id:o.id,name:o.name,mimeType:o.mime,parents:[o.parent],appProperties:{novelV6Writer:writer,novelV6Derived:"PRIVATE_CONTROL_REFRESH",novelV6Intent:o.intent}},Utilities.newBlob(o.body,o.mime),{fields:"id"}));if(x.id!==o.id)throw Error("V6_REFRESH_CREATE_ID");}},active,carrier,routes,jobs);
 });
}
function testV6PrivateRefresh57(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},same=(a,b)=>S.canonical(a)===S.canonical(b),D="a".repeat(64),J="b".repeat(64),baseRoute={folderId:"control",fileId:"oldr"},baseJobs={folderId:"control",fileId:"oldj"};
 const br={writerId:"writer",folderId:"activefolder",controlFolderId:"activefolder",fileId:"route2",bytes:30,digest:D,ownerApproved:true},bj={...br,fileId:"jobs2",digest:J};delete bj.controlFolderId;
 const initial={schema:1,writerId:"writer",rootId:"root",setupPin:D,parentFolderId:"control",route:br,jobs:bj,routeSeal:{writerId:"writer",fileId:"route2",controlFolderId:"activefolder",revision:2,digest:D},publicWritesAuthorized:false};
 const old={key:"old",kind:"file",sourceId:"oldsrc",parentId:"root",sourceName:"old.txt",destination:"小說/Old/old.txt",layout:"plain",format:"raw",reviewed:true,projectId:"old",lineId:"line",edition:"parallel"},rule={key:"new",kind:"folder",sourceId:"newfolder",parentId:"root",sourceName:"Gemini",destination:"小說/New/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"new",lineId:"line",edition:"parallel",firstChapter:120};
 const routes={schema:1,revision:2,rules:[old]},jobs={schema:1,ownerApproved:true,revision:2,digest:J,jobs:[],autoDrive:[{routeKey:"old",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],autoNative:[],autoMirror:[{prefix:"小說/Old",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"]}]},request={schema:1,ownerApproved:true,expectedRouteRevision:2,expectedRouteDigest:D,expectedJobsDigest:J,additions:[rule]},carrier={id:"carrier",version:"1",digest:"c".repeat(64),request};
 const plan=(q=request,j=jobs)=>v6PrivateRefreshPlan57(S,createRuleCore(),routes,j,q,initial);
 const n=plan();ok("new folder route appended, prior rule and mirror unchanged",same(n.routes.rules[0],old)&&same(n.jobs.autoMirror,jobs.autoMirror)&&n.routes.revision===3&&n.jobs.revision===3&&n.jobs.autoDrive.every(x=>x.routeRevision===3&&!x.publicPlacementRequested));
 ok("native and raw jobs attached for newly approved folder",n.jobs.autoDrive[1].representations.length===3&&n.jobs.autoNative[0].routeKey==="new");
 ok("stale digest, unapproved input, unknown fields rejected",fail(()=>plan({...request,expectedJobsDigest:D}))&&fail(()=>plan({...request,ownerApproved:false}))&&fail(()=>plan({...request,publicWritesEnabled:true})));
 ok("existing public rule cannot be repinned by private update",fail(()=>plan(request,{...jobs,autoDrive:[{...jobs.autoDrive[0],publicPlacementRequested:true}]})));
 ok("duplicate identity and overlapping destination rejected",fail(()=>plan({...request,additions:[{...rule,sourceId:old.sourceId}]}))&&fail(()=>plan({...request,additions:[{...rule,destination:old.destination}]})));
 const meta=(id,parent,mime="application/vnd.google-apps.folder")=>({id,parents:[parent],mimeType:mime,trashed:false}),m={oldsrc:meta("oldsrc","root","text/plain"),newfolder:meta("newfolder","root"),sub:meta("sub","newfolder"),nested:meta("nested","sub","text/plain")},lookup=id=>m[id];
 ok("independent source trees allowed",v6PrivateRefreshDisjoint57([old],[rule],"root",lookup));
 ok("new folder cannot absorb old file under a deep descendant",!v6PrivateRefreshDisjoint57([{...old,sourceId:"nested"}],[rule],"root",lookup));
 ok("new exact file cannot enter existing folder scope",!v6PrivateRefreshDisjoint57([rule],[{...old,sourceId:"nested"}],"root",lookup));
 ok("overlap between new additions rejected",!v6PrivateRefreshDisjoint57([],[rule,{...old,sourceId:"nested"}],"root",lookup));
 ok("unknown old ancestry holds a new folder instead of blocking prior routes",!v6PrivateRefreshDisjoint57([{...old,sourceId:"unknown"}],[rule],"root",lookup));
 const src={id:"chapter",name:"121_章.txt",mime:"text/plain",version:"1",parents:["newfolder"],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}},folder={id:"newfolder",name:"Gemini",mime:"application/vnd.google-apps.folder",version:"1",parents:["root"],epoch:"e"},mirror={id:"mirror",name:"小說",mime:"application/vnd.google-apps.folder",version:"1",parents:["root"],epoch:"e"},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows:{chapter:src,newfolder:folder,mirror}},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null};
 const auto=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,n.routes,n.jobs.autoDrive,[]);
 ok("existing automatic dispatcher discovers a new chapter without reinstall",auto.jobs.length===1&&auto.jobs[0].autoPath==="小說/New/01_章節/GEMINI_120章起/121_章_Gemini版.txt"&&!auto.jobs[0].publicPlacementRequested);
 function fixture(){
  const f={active:initial,pending:null,files:new Map(),live:true,source:true,alloc:0,creates:0,commits:0,lost:false};
  const e={current:()=>f.live,active:()=>f.active,pending:()=>f.pending,save:x=>{f.pending=JSON.parse(JSON.stringify(x));},commit:x=>{f.commits++;f.active=JSON.parse(JSON.stringify(x));},digest,byteLength:s=>unescape(encodeURIComponent(s)).length,sources:()=>f.source,allocate:()=>{f.alloc++;return ["r"+(f.alloc+2),"j"+(f.alloc+2)];},exists:id=>f.files.has(id),verify:o=>same(o,f.files.get(o.id)),create:o=>{f.files.set(o.id,o);f.creates++;if(f.lost)throw Error("lost");}};
  f.step=(c=carrier,r=routes,j=jobs)=>v6PrivateRefreshStep57(S,e,f.active,c,r,j);f.env=e;return f;
 }
 let f=fixture();ok("no request leaves active pair intact",f.step(null).status==="NO_PRIVATE_ROUTE_UPDATE"&&f.creates===0);
 f.step();f.step();ok("both files created before switching active pair",f.active===initial&&f.creates===2&&f.commits===0);
 ok("single pointer changes both bindings together",f.step().status==="PRIVATE_ROUTE_UPDATE_APPLIED"&&f.active.routeSeal.revision===3&&f.commits===1&&f.active.publicWritesAuthorized===false);
 ok("replayed carrier is idempotent",f.step().status==="PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED"&&f.creates===2);
 const props=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseRoute)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJobs)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(f.active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify({schema:1,next:3,setupPin:D,ids:["activefolder","route2","jobs2"]})]]),pp={getProperty:k=>props.get(k)||null};
 ok("existing effective reader accepts new pair, original receipt retained",v6EffectivePrivateControl(pp,"NOVEL_V6_ROUTE_TABLE_BINDING","writer").binding.fileId==="r3"&&v6EffectivePrivateControl(pp,"NOVEL_V6_RUNTIME_JOBS_BINDING","writer").binding.fileId==="j3");
 const prev=f.active,nt={...n.jobs,digest:prev.jobs.digest},q2={...request,expectedRouteRevision:3,expectedRouteDigest:prev.route.digest,expectedJobsDigest:prev.jobs.digest,additions:[{...rule,key:"third",sourceId:"third",destination:"小說/Third/01_章節/GEMINI_120章起"}]},c2={...carrier,version:"2",digest:"d".repeat(64),request:q2};
 f.step(c2,n.routes,nt);f.step(c2,n.routes,nt);ok("second revision reuses same update channel without reinstall",f.step(c2,n.routes,nt).status==="PRIVATE_ROUTE_UPDATE_APPLIED"&&f.active.routeSeal.revision===4&&f.creates===4&&same(f.active.refresh.initialIds,prev.refresh.initialIds));
 f=fixture();f.lost=true;ok("lost create response retains reserved IDs",fail(f.step)&&f.pending.next===0&&f.creates===1);f.lost=false;f.step();f.step();f.step();ok("resume after interruption creates no duplicate",f.creates===2&&f.alloc===1&&f.commits===1);
 f=fixture();f.step();f.source=false;ok("changed source prevents pointer update",fail(f.step)&&f.commits===0);
 f=fixture();f.step();f.step();f.files.get("r3").body="tampered";ok("tampered control never becomes active",fail(f.step)&&f.commits===0);
 f=fixture();f.step();ok("changed pending request stops without dropping previous controls",fail(()=>f.step({...carrier,digest:"e".repeat(64)}))&&f.active===initial&&f.commits===0);
 f=fixture();f.live=false;ok("runtime change blocks all writes",fail(f.step)&&f.creates===0);
 return out;
}


/* Explicit owner operation for a scoped publication pilot. It is not
 * production cutover, does not edit scope policy or touch V3 triggers. */
function v6ScopedPublicationConfig58(base,writer,enable){
 if(base?.githubReading62&&!v6GithubReadingEnabled62(base)||base?.privateDiscovery02!==undefined&&!v6DiscoveryBindingValid02(base.privateDiscovery02))throw Error("V6_SCOPED_PUBLIC_CONFIG");
 const git=base?.bindings?.git;
 if(!base||base.writerId!==writer||base.isolated!==true||base.enabled!==true||base.scheduleApproved!==true||base.bootstrapApproved===true||base.nativeSetupApproved===true||base.readingSetupApproved===true||!Number.isSafeInteger(base.revision)||base.revision<1||base.revision>=Number.MAX_SAFE_INTEGER||!Array.isArray(base.lanes)||!base.lanes.includes("DRIVE")||!git||git.repository!=="Secileya/Novel"||git.branch!=="main"||!Number.isSafeInteger(git.maxBytes)||git.maxBytes<1||git.maxBytes>20*1024*1024)throw Error("V6_SCOPED_PUBLIC_CONFIG");
 if(enable){
  if(base.scopedPublication58===true&&base.publicWritesEnabled===true&&git.enabled===true&&git.ownerApproved===true&&!base.lanes.includes("REVERSE_MATCH"))return base;
  if(base.publicWritesEnabled!==false||git.enabled!==false||git.ownerApproved!==false||base.lanes.includes("GITHUB_READING")&&!v6GithubReadingEnabled62(base))throw Error("V6_SCOPED_PUBLIC_BASE");
  return {...base,revision:base.revision+1,scopedPublication58:true,publicWritesEnabled:true,scopedPublication58RestoreReverse:base.lanes.includes("REVERSE_MATCH"),lanes:base.lanes.filter(x=>x!=="REVERSE_MATCH"),bindings:{...base.bindings,git:{...git,enabled:true,ownerApproved:true}}};
 }
 if(base.scopedPublication58!==true)throw Error("V6_SCOPED_PUBLIC_NOT_OURS");
 if(base.publicWritesEnabled===false&&git.enabled===false&&git.ownerApproved===false)return base;
 const lanes=base.scopedPublication58RestoreReverse===true&&!base.lanes.includes("REVERSE_MATCH")?[...base.lanes,"REVERSE_MATCH"]:base.lanes;
 return {...base,revision:base.revision+1,publicWritesEnabled:false,lanes,bindings:{...base.bindings,git:{...git,enabled:false,ownerApproved:false}}};
}
function novelV6ScopedPublication58_(enable){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",retry="NOVEL_V6_SCOPED_PUBLIC_RETRY",out=status=>({status,overall:"PARTIAL",cutoverAuthorized:false});
 if(novelV5ActiveBudget_)throw Error("V6_SCOPED_PUBLIC_BUSY");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("SCOPED_PUBLIC_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:120,drive:180,blob:90});novelV5ActiveBudget_=budget;
 try{
  const raw=p.getProperty(key),base=JSON.parse(raw||"null"),target=v6ScopedPublicationConfig58(base,writer,enable);
  if(enable){
   // An owner must explicitly run this operation after separate approval.
   // Existing V3 is untouched; this is only an opt-in scoped writer pilot.
   if(JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null")?.lease)return out("SCOPED_PUBLIC_LEASE_REVIEW");
   const triggers=ScriptApp.getProjectTriggers();if(triggers.length!==1||triggers[0].getHandlerFunction()!=="novelV6RuntimeTick")return out("SCOPED_PUBLIC_TRIGGER_REVIEW");
   if(!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("SCOPED_PUBLIC_TOKEN_REQUIRED");
   const b=base.bindings,w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer),table=novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>true),route=novelV6ReadRouteTable_(()=>true,false),scope=novelV6ReadScopePolicy_(()=>true,false),inv=nsRuleInventoryConfig_().cfg;
   if(!w.active||!w.current()||scope.policy.scopedRuntimeApproved!==true||!Array.isArray(table.autoDrive)||table.autoDrive.some(x=>x.publicPlacementRequested!==false)||!Array.isArray(table.jobs)||table.jobs.some(x=>x.publicPlacementRequested===true))return out("SCOPED_PUBLIC_POLICY_REVIEW");
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>true,b.placement),plan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,route.table,table.autoDrive,v6RuntimeExcludedIds(b,inv,p));
   const candidates=v6ScopedPublicationJobs58(route.table,scope,snapshot,plan.jobs).filter(x=>x.publicPlacementRequested);
   if(!candidates.length)return out("SCOPED_PUBLIC_NO_ELIGIBLE_SOURCE");
   const again=novelV6ReadScopePolicy_(()=>true,false);if(again.seal.digest!==scope.seal.digest||!w.current()||p.getProperty(key)!==raw)return out("SCOPED_PUBLIC_INPUT_CHANGED");
   // Read access verified; a write-capable owner token must be provided for
   // actual provider commit. No mutation probe, no claim about write rights.
   const head=nsGh_("/git/ref/heads/main").object.sha;if(!/^[a-f0-9]{40}$/.test(head||""))return out("SCOPED_PUBLIC_GIT_REVIEW");
  }
  if(p.getProperty(key)!==raw)return out("SCOPED_PUBLIC_INPUT_CHANGED");
  const next=JSON.stringify(target);if(next!==raw){p.setProperty(key,next);if(p.getProperty(key)!==next)throw Error("V6_SCOPED_PUBLIC_READBACK");}
  return {...out(enable?"SCOPED_PUBLIC_PILOT_ENABLED":"SCOPED_PUBLIC_DISABLED"),publicWritesEnabled:target.publicWritesEnabled,providerWriteVerified:false,v3Changed:false};
 }catch(e){return {...out(e?.v5Deferred?"SCOPED_PUBLIC_DEFERRED":"SCOPED_PUBLIC_REVIEW"),reason:/^V6_SCOPED_PUBLIC_[A-Z_]+$/.test(e?.message||"")?e.message:"SCOPED_PUBLIC_REVIEW"};}
 finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function novelV6EnableScopedPublication58(){return novelV6ScopedPublication58_(true);}
function novelV6DisableScopedPublication58(){return novelV6ScopedPublication58_(false);}
function testV6ScopedPublication58(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),prefix="小說/P/01_章節/GEMINI_120章起";
 const rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]};
 const grant={id:"g",effect:"allow",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,automaticTextScreeningApproved:true,privateDataScopeApproved:true,projectId:"p",lineId:"l",routeKey:"r",destinationPrefix:prefix,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"],mimes:["text/plain","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],maxBytes:1024};
 const scope={policy:{schema:1,repository:"Secileya/Novel",branch:"main",revision:2,scopedRuntimeApproved:true,rules:[grant]},seal:{revision:2,digest:H}};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),doc=(id,name,mime,parent="src")=>({id,name,mime,version:"1",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{},size:"5"}});
 const rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),a:doc("a","121_章.txt","text/plain"),b:doc("b","122_章","application/vnd.google-apps.document"),c:doc("c","123_章.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document")};
 const snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},policy=[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}];
 const plan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,policy,[]).jobs,project=(s=scope)=>v6ScopedPublicationJobs58(routes,s,snapshot,plan),publicJobs=x=>x.filter(j=>j.publicPlacementRequested);
 ok("existing dispatcher schedules only approved text; native companion remains private",plan.length===4&&publicJobs(project()).length===2&&publicJobs(project()).every(x=>x.publicScopeDigest===H&&x.publicScopeRevision===2)&&project().find(x=>x.representation==="NATIVE_DOCX").publicPlacementRequested===false);
 ok("route alone or missing scope opt-in never requests publication",publicJobs(project(null)).length===0&&publicJobs(project({...scope,policy:{...scope.policy,scopedRuntimeApproved:false}})).length===0);
 const change=(rules,extra={})=>({...scope,policy:{...scope.policy,rules,...extra}});
 ok("revoked scope reverts to private without losing jobs",project(change([])).length===plan.length&&publicJobs(project(change([]))).length===0);
 ok("explicit deny blocks child and entire folder",publicJobs(project(change([grant,{id:"deny",effect:"deny",kind:"file",sourceId:"a",descendants:false}]))).length===1&&publicJobs(project(change([grant,{id:"deny",effect:"deny",kind:"folder",sourceId:"src",descendants:true}]))).length===0);
 ok("broader, moved or ambiguous rule not selected",publicJobs(project(change([{...grant,destinationPrefix:"小說/P"}]))).length===0&&publicJobs(project(change([{...grant,sourceName:"other"}]))).length===0&&publicJobs(project(change([grant,{...grant,id:"second"}]))).length===0);
 ok("separate screening/rights opt-in is required",publicJobs(project(change([{...grant,automaticTextScreeningApproved:false}]))).length===0&&publicJobs(project(change([{...grant,privateDataScopeApproved:false}]))).length===0);
 const changed={...scope,policy:{...scope.policy,revision:3},seal:{revision:3,digest:"b".repeat(64)}};
 ok("new policy revision changes queue job identity even with same path",publicJobs(project(changed))[0].publicScopeDigest!==publicJobs(project())[0].publicScopeDigest&&S.canonical(publicJobs(project(changed))[0])!==S.canonical(publicJobs(project())[0]));
 const rootRule={...rule,kind:"file",sourceId:"rootdoc",sourceName:"稿.txt",destination:"小說/P/稿.txt",layout:"plain",format:"raw"};delete rootRule.firstChapter;
 const rootRoutes={schema:1,revision:2,rules:[rootRule]},rootRows={...rows,rootdoc:doc("rootdoc","稿.txt","text/plain","root")},rootSnapshot={...snapshot,ledger:{...snapshot.ledger,rows:rootRows}},rootPlan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),rootSnapshot,rootRoutes,policy,[]).jobs,rootGrant={...grant,kind:"file",sourceId:"rootdoc",sourceName:"稿.txt",destinationPrefix:"小說/P"};
 ok("root exact file may schedule without broad folder authorization",publicJobs(v6ScopedPublicationJobs58(rootRoutes,change([rootGrant]),rootSnapshot,rootPlan)).length===1&&publicJobs(v6ScopedPublicationJobs58(rootRoutes,scope,rootSnapshot,rootPlan)).length===0);
 const base={writerId:"writer",isolated:true,revision:2,enabled:true,scheduleApproved:true,publicWritesEnabled:false,lanes:["INVENTORY","MIRROR","DRIVE","NATIVE","REVERSE_MATCH"],bindings:{git:{repository:"Secileya/Novel",branch:"main",maxBytes:1024,enabled:false,ownerApproved:false}}},config=v6ScopedPublicationConfig58(base,"writer",true);
 ok("owner pilot transition changes only public binding and incompatible private diagnostic",config.publicWritesEnabled===true&&config.bindings.git.enabled===true&&config.revision===3&&config.lanes.join(",")==="INVENTORY,MIRROR,DRIVE,NATIVE"&&base.lanes.includes("REVERSE_MATCH"));
 ok("idempotent enable and foreign/disabled config rejected",v6ScopedPublicationConfig58(config,"writer",true)===config&&fail(()=>v6ScopedPublicationConfig58(base,"foreign",true))&&fail(()=>v6ScopedPublicationConfig58({...base,enabled:false},"writer",true)));
 const discovery={schema:1,fileId:"policyfile",folderId:"controls",digest:H,bytes:200,ownerApproved:true},discovered={...base,privateDiscovery02:discovery},discoveredPublic=v6ScopedPublicationConfig58(discovered,"writer",true);
 ok("prepared private discovery remains active alongside separately approved scoped writer",v6RuntimeConfigValid67(discoveredPublic,"writer")&&v6PrivateDiscoveryMode02(discoveredPublic)&&S.canonical(discoveredPublic.privateDiscovery02)===S.canonical(discovery));
 ok("private discovery binding never authorizes arbitrary public mode",!v6RuntimeConfigValid67({...discoveredPublic,scopedPublication58:false},"writer")&&!v6RuntimeConfigValid67({...discoveredPublic,privateDiscovery02:{...discovery,ownerApproved:false}},"writer"));
 const autoRule={...rule,key:"auto02_test"},autoRoutes={...routes,rules:[autoRule]},autoJobs=plan.map(j=>({...j,autoRouteKey:autoRule.key})),autoScope={...scope,policy:{...scope.policy,rules:[{...grant,routeKey:autoRule.key}]}};
 ok("even matching public scope cannot publish automatic private discovery routes",v6ScopedPublicationJobs58(autoRoutes,autoScope,snapshot,autoJobs).every(x=>x.publicPlacementRequested===false));
 const stopped=v6ScopedPublicationConfig58(config,"writer",false);
 ok("disable restores private sync and reverse diagnostic without stopping triggers",stopped.enabled&&stopped.scheduleApproved&&!stopped.publicWritesEnabled&&!stopped.bindings.git.enabled&&stopped.lanes.join(",")===base.lanes.join(",")&&stopped.revision===4&&v6ScopedPublicationConfig58(stopped,"writer",false)===stopped);
 ok("existing scheduler accepts pilot configuration and still dispatches ordinary lanes",(()=>{let s=null,ran=[];const e={writerId:()=>"writer",now:()=>1,day:()=>"day",uuid:()=>"x",atomic:f=>f(),read:()=>s,write:v=>s=v,run:k=>{ran.push(k);return {status:"DONE"};}};const R=createV6Runtime(e);return R.tick({...config,initializeHealth:true}).lane==="INVENTORY"&&R.tick({...config,initializeHealth:true}).lane==="MIRROR"&&ran.length===2;})());
 return out;
}

/* Owner places the single reviewed JSON in the installed private control
 * folder. Discover and seal it without manual file IDs. No source write
 * authority, and never activated by default private startup. */
function novelV6GithubReadingPilot62_(enable){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_RUNTIME_CONFIG",bk="NOVEL_V6_GITHUB_READING_BINDING",writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",providerWriteVerified:false,cutoverAuthorized:false,v3Changed:false});
 if(novelV5ActiveBudget_)throw Error("V6_GIT_READING_PILOT_BUSY");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("GIT_READING_PILOT_BUSY");
 const retry="NOVEL_V6_GIT_READING_PILOT_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:100,blob:60});novelV5ActiveBudget_=budget;
 try{
  const raw=p.getProperty(key),base=JSON.parse(raw||"null"),oldBinding=p.getProperty(bk);let pin=null,binding=oldBinding;
  if(enable){
   if(JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null")?.lease)return out("GIT_READING_PILOT_LEASE_REVIEW");
   const ts=ScriptApp.getProjectTriggers();if(ts.length!==1||ts[0].getHandlerFunction()!=="novelV6RuntimeTick")return out("GIT_READING_PILOT_TRIGGER_REVIEW");
   if(!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("GIT_READING_PILOT_TOKEN_REQUIRED");
   const control=JSON.parse(p.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null"),folder=control?.folderId;
   if(!v6SharedFileId(folder)||control.writerId!==writer)return out("GIT_READING_PILOT_CONTROL_REVIEW");
   const list=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+folder+"' in parents and trashed=false and name='NOVEL_V6_GITHUB_READING.json'",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:3,spaces:"drive"}));
   if(list.nextPageToken||list.incompleteSearch||list.files?.length!==1||!v6SharedFileId(list.files[0].id))return out("GIT_READING_PILOT_POLICY_REQUIRED");
   const id=list.files[0].id,digest=a=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,a).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"application/json").getBytes(),read=k=>{const x=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=x.getBytes();if(bytes.length>1024*1024)throw Error("V6_GIT_READING_POLICY_SIZE");return {text:x.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},m=k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly=k=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner";};
   // Verify ownership before downloading candidate policy bytes.
   if(!ownerOnly(folder)||!ownerOnly(id)||m(id)?.name!=="NOVEL_V6_GITHUB_READING.json")return out("GIT_READING_PILOT_CONTROL_REVIEW");
   const a=read(id),b={writerId:writer,fileId:id,folderId:folder,bytes:a.bytes,digest:a.digest,ownerApproved:true},snap=()=>readV6LegacySnapshot({held:()=>true,writerId:()=>writer,meta:k=>{const x=m(k);if(k===id&&x.name!=="NOVEL_V6_GITHUB_READING.json")throw Error("V6_GIT_READING_POLICY_NAME");return x;},ownerOnly,read,digestText:s=>digest(encode(s))},b);
   const R=createV6GithubReading(),s=snap(),policy=v6GithubReadingPilotPolicy62(R,s);pin={digest:policy.digest,revision:policy.revision};binding=JSON.stringify(b);
   if(!v6GithubReadingRepoPublic62())return out("GIT_READING_PILOT_REPO_REVIEW");
   const head=nsGh_("/git/ref/heads/main").object.sha,tree=novelV6ReadingTreeAt_(head);
   if(!v6GithubReadingPilotJobs62(R,s,pin,tree,base.bindings.git.maxBytes).some(j=>j.sourcePath))return out("GIT_READING_PILOT_NO_ELIGIBLE_SOURCE");
   v6GithubReadingPilotPolicy62(R,snap(),pin);
   if(nsGh_("/git/ref/heads/main").object.sha!==head||p.getProperty(bk)!==oldBinding)return out("GIT_READING_PILOT_INPUT_CHANGED");
  }
  const target=v6GithubReadingConfig62(base,writer,pin);
  if(p.getProperty(key)!==raw)return out("GIT_READING_PILOT_INPUT_CHANGED");
  // Pin high water mark across disable/re-enable; a half completed binding
  // update stops old runtime through digest mismatch, never widens scope.
  const hk="NOVEL_V6_GITHUB_READING_HIGH_WATER62",water=JSON.parse(p.getProperty(hk)||"null");
  if(enable){
   if(water&&(!v6GithubReadingPin62(water)||water.revision>pin.revision||water.revision===pin.revision&&water.digest!==pin.digest))return out("GIT_READING_PILOT_POLICY_ROLLBACK");
   p.setProperty(hk,JSON.stringify(pin));if(p.getProperty(hk)!==JSON.stringify(pin))throw Error("V6_GIT_READING_PILOT_READBACK");
   if(binding!==oldBinding){p.setProperty(bk,binding);if(p.getProperty(bk)!==binding)throw Error("V6_GIT_READING_PILOT_READBACK");}
  }
  if(target!==base){const s=JSON.stringify(target);p.setProperty(key,s);if(p.getProperty(key)!==s)throw Error("V6_GIT_READING_PILOT_READBACK");}
  return {...out(enable?"GIT_READING_PILOT_ENABLED":"GIT_READING_PILOT_DISABLED"),publicSourceWritesEnabled:target.publicWritesEnabled===true,derivativePilotEnabled:v6GithubReadingEnabled62(target)};
 }catch(e){return out(e?.v5Deferred?"GIT_READING_PILOT_DEFERRED":"GIT_READING_PILOT_REVIEW");}
 finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function novelV6EnableGithubReading62(){return novelV6GithubReadingPilot62_(true);}
function novelV6DisableGithubReading62(){return novelV6GithubReadingPilot62_(false);}

function testV6InstallDiagnostic07(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},B=NovelV5Budget,err=(httpStatus,providerReason,message="private account credential example")=>Object.assign(Error(message),{httpStatus,providerReason}),capture=f=>{try{f();}catch(e){return e;}throw Error("expected failure");};
 for(const [status,reason,kind,delay] of [[403,"userRateLimitExceeded","RATE",60000],[403,"dailyLimitExceeded","DAILY_RATE",3600000],[403,"storageQuotaExceeded","CAPACITY",0],[403,"insufficientFilePermissions","PERMISSION",0],[403,"accessNotConfigured","CONFIG",0],[403,"exportSizeLimitExceeded","EXPORT_LIMIT",0],[401,"authError","AUTH",0],[404,"notFound","NOT_FOUND",0],[503,"backendError","TRANSIENT",0],[429,null,"RATE",60000]]){const x=B.classify(err(status,reason));ok("structured "+kind,x.kind===kind&&x.delay===delay);}
 let now=1000,until=0,writes=0;const make=()=>B.create(()=>now,()=>until,t=>{until=t;writes++;},{ms:10000,fetch:10,drive:10,blob:10});
 let e=capture(()=>make().call("drive",()=>{throw err(403,"storageQuotaExceeded");},"LAYOUT_CREATE"));ok("capacity not retried as rate limit",!e.v5Deferred&&writes===0&&B.diagnostic(e).kind==="CAPACITY");
 e=capture(()=>make().http(403,{},"userRateLimitExceeded","FILE_METADATA"));ok("Google HTTP 403 reason creates cooldown",e.v5Deferred&&until===61000&&B.diagnostic(e).operation==="FILE_METADATA");
 e=capture(()=>make().call("drive",()=>{throw Error("must not run");},"GENERATE_IDS"));ok("persistent cooldown is not fresh provider evidence",B.diagnostic(e).kind==="LOCAL_COOLDOWN"&&B.diagnostic(e).operation==="GENERATE_IDS");
 now=61001;until=0;e=capture(()=>make().call("drive",()=>{throw Error("Service invoked too many times for one day: private id");},"LAYOUT_CREATE"));ok("daily Apps Script response recognized",e.v5Deferred&&B.diagnostic(e).kind==="DAILY_RATE"&&e.retryAt===now+3600000);
 const d=v6InstallDiagnostic07(e,{phase:"LAYOUT",ids:Array.from({length:16},(_,i)=>"SECRET_"+i),next:0},{drive:2,fetch:1,blob:0});ok("checkpoint progress without IDs or raw message",d.checkpoint.completed===0&&d.checkpoint.total===16&&d.service==="drive"&&d.quotaObserved&&!d.quotaExhaustionConfirmed&&!/SECRET_|private id/.test(JSON.stringify(d)));
 ok("unknown error and malformed state",v6InstallDiagnostic07(Error("token ABC"),{phase:"READY",ids:["x"],next:1},{}).category==="UNKNOWN"&&v6InstallDiagnostic07(Error("token ABC"),{phase:"READY",ids:["x"],next:1},{}).checkpoint===null);
 now=10000000;until=0;const local=B.create(()=>now,()=>0,()=>{throw Error("must not persist");},{ms:10000,fetch:0,drive:0,blob:0});e=capture(()=>local.call("drive",()=>true,"ROOT_METADATA"));ok("local budget never counted as provider quota",B.diagnostic(e).kind==="LOCAL_BUDGET"&&!v6InstallDiagnostic07(e,null,local.counts()).quotaObserved);
 function ioFor(status,reason,body){const res={getResponseCode:()=>status,getAllHeaders:()=>({}),getContentText:()=>body??JSON.stringify({error:{errors:[{reason}],message:"secret raw"}})};return createV6GasPrivateIO({fetch:()=>res,token:()=>"mock",scriptId:()=>"writer"},{read:()=>null},{lock:f=>f()},make());}
 until=0;e=capture(()=>ioFor(403,"insufficientPermissions").meta("root"));ok("actual HTTP adapter permission classification",B.diagnostic(e).kind==="PERMISSION"&&B.diagnostic(e).operation==="ROOT_METADATA"&&!e.v5Deferred);
 e=capture(()=>ioFor(403,"rateLimitExceeded").meta("file"));ok("actual HTTP adapter Google rate reason",e.v5Deferred&&B.diagnostic(e).kind==="RATE"&&B.diagnostic(e).operation==="FILE_METADATA");
 until=0;ok("missing reserved object normal",ioFor(404,"notFound").meta("reserved",true)===null);
 e=capture(()=>ioFor(403,null,"not JSON").meta("file"));ok("malformed body not quota",!e.v5Deferred&&B.diagnostic(e).kind==="PERMISSION");
 ok("diagnostics sanitized",JSON.stringify(B.diagnostic({v6ProviderDiagnostic:{kind:"RATE",httpStatus:403,lane:"private",operation:"secret"}}))==='{"kind":"RATE","httpStatus":403,"lane":null,"operation":null}');
 e=capture(()=>make().http(503,{"Retry-After":"60"},null,"FILE_METADATA"));ok("503 retry-after not called quota evidence",e.v5Deferred&&v6InstallDiagnostic07(e,null,{}).retryAfterObserved&&!v6InstallDiagnostic07(e,null,{}).quotaObserved);
 return out;
}
