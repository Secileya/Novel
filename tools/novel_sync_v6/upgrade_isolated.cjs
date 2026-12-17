'use strict';
// Owner-side isolated V6 source update. Never used by the runtime or CI to
// contact Google. No automatic installation, trigger, properties or V3 writes.
// The API replaces ALL project files and has no conditional write in this
// workflow: exclusive paused/no-inflight owner operation is mandatory.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const H=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const TITLE='Novel_Sync_V6_PRIVATE';
const names=['appsscript','Code1','Code2','Code3'];
const required=['Code1.gs','Code2.gs','Code3.gs','appsscript.json','import.json','INSTALL.md','acceptance.json'];
function check(ok,label){if(!ok)throw Error('V6_UPGRADE_'+label);}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));return x;}
function filesOf(x){
 check(Array.isArray(x)&&x.length===4,'FILE_SET');
 const by=new Map();
 for(const f of x){
  const type=f?.name==='appsscript'?'json':'server_js';
  check(f&&names.includes(f.name)&&!by.has(f.name)&&(f.type===type||f.type===type.toUpperCase())&&typeof f.source==='string'&&f.source.length>0,'FILE_IDENTITY');
  by.set(f.name,{name:f.name,type,source:f.source});
 }
 return names.map(n=>by.get(n));
}
function identity(files){
 const f=filesOf(files),manifest=JSON.parse(f[0].source);
 check(manifest.runtimeVersion==='V8','RUNTIME');
 let source=null;
 const bodies=f.slice(1).map((x,i)=>{
  const pos=x.source.indexOf('\n');
  const m=/^\/\* GENERATED V6 isolated build, source ([a-f0-9]{40})\. Part ([1-3]) of 3\. Do not edit\. \*\/$/.exec(x.source.slice(0,pos));
  check(m&&+m[2]===i+1&&(source===null||source===m[1]),'GENERATED_HEADER');source=m[1];
  return x.source.slice(pos+1);
 });
 const code='/* V6 isolated candidate. No credentials or installed trigger. */\n'+bodies.join('\n\n');
 check(!/function\s+(syncNovelBothWays|nsRun_|nsWriteMain_|nsForward_|nsReverse_)\s*\(/.test(code),'V3_SOURCE');
 new Function(code); // compile, never execute
 return {files:f,source,codeSha256:H(code),fileSetSha256:H(JSON.stringify(f)),manifestSha256:H(JSON.stringify(canonical(manifest)))};
}
// Legacy manually added OwnerConsole is allowed only as an explicitly
// pinned, backed-up installed source, never as part of the release package.
// The canonical four-file candidate replaces it; rollback restores it exactly.
function installedIdentity(files){
 check(Array.isArray(files)&&(files.length===4||files.length===5),'INSTALLED_FILE_SET');
 const extras=files.filter(f=>!names.includes(f?.name)),base=identity(files.filter(f=>names.includes(f?.name)));
 if(!extras.length)return {...base,ownerConsoleSha256:null};
 check(extras.length===1&&extras[0].name==='OwnerConsole'&&['server_js','SERVER_JS'].includes(extras[0].type)&&typeof extras[0].source==='string'&&extras[0].source.length>0,'UNKNOWN_INSTALLED_EXTRA');
 const helper={name:'OwnerConsole',type:'server_js',source:extras[0].source},all=[...base.files,helper];
 return {...base,files:all,fileSetSha256:H(JSON.stringify(all)),ownerConsoleSha256:H(helper.source)};
}
function packageAt(dir){
 const read=n=>fs.readFileSync(path.join(dir,n),'utf8'),sums=read('SHA256SUMS.txt').trimEnd().split('\n');
 check(sums.length===required.length,'PACKAGE_SUM_COUNT');
 const map=new Map();
 for(const line of sums){const m=/^([a-f0-9]{64})  ([A-Za-z0-9_.-]+)$/.exec(line);check(m&&required.includes(m[2])&&!map.has(m[2]),'PACKAGE_SUM_ENTRY');map.set(m[2],m[1]);}
 for(const n of required)check(map.get(n)===H(read(n)),'PACKAGE_SUM_MISMATCH');
 const files=filesOf(JSON.parse(read('import.json')).files);
 check(files[0].source===read('appsscript.json')&&files.slice(1).every((f,i)=>f.source===read('Code'+(i+1)+'.gs')),'PACKAGE_IMPORT_MISMATCH');
 const candidate=identity(files),e=JSON.parse(read('acceptance.json'));
 check(e.status==='OFFLINE_VERIFIED_NOT_DEPLOYED'&&e.deployed===false&&e.releaseAuthorized===false&&e.source===candidate.source&&e.sha256===candidate.codeSha256&&Number.isSafeInteger(e.totalWithAdapters)&&e.totalWithAdapters>0,'PACKAGE_EVIDENCE');
 return candidate;
}
async function observe(api,id){
 const p=await api.project(id);
 check(p&&p.scriptId===id&&p.title===TITLE&&!p.parentId,'TARGET_NOT_ISOLATED');
 const c=await api.content(id);
 check(c&&c.scriptId===id,'TARGET_CONTENT_ID');
 return installedIdentity(c.files);
}
// Only the non-public owner executable declaration may change. All
// OAuth scopes, services and remaining manifest fields must stay exact.
function ownerExecutableOnly(before,candidate){
 if(before.manifestSha256===candidate.manifestSha256)return true;
 const a=JSON.parse(before.files[0].source),b=JSON.parse(candidate.files[0].source);
 if(a.executionApi!==undefined||a.webapp!==undefined||b.webapp!==undefined||JSON.stringify(canonical(b.executionApi))!==JSON.stringify({access:"MYSELF"}))return false;
 const {executionApi,...rest}=b;return JSON.stringify(canonical(a))===JSON.stringify(canonical(rest));
}
// The real 2026-12-13 paused install predates the independent owner
// observer. Explicitly allow only the fixed three-to-seven scope upgrade;
// do not accept arbitrary manifest changes or any new write authority.
const LEGACY_SCOPES=['drive','script.external_request','script.scriptapp'].map(x=>'https://www.googleapis.com/auth/'+x);
const OBSERVER_SCOPES=['script.projects.readonly','script.deployments.readonly','script.processes','userinfo.email'].map(x=>'https://www.googleapis.com/auth/'+x);
function exactObserverManifestUpgrade(before,candidate){
 const a=JSON.parse(before.files[0].source),b=JSON.parse(candidate.files[0].source),sc=x=>Array.isArray(x)&&new Set(x).size===x.length?JSON.stringify([...x].sort()):null;
 if(sc(a.oauthScopes)!==sc(LEGACY_SCOPES)||sc(b.oauthScopes)!==sc([...LEGACY_SCOPES,...OBSERVER_SCOPES])||a.webapp!==undefined||b.webapp!==undefined||a.executionApi!==undefined&&JSON.stringify(canonical(a.executionApi))!==JSON.stringify({access:'MYSELF'})||JSON.stringify(canonical(b.executionApi))!==JSON.stringify({access:'MYSELF'}))return false;
 const {oauthScopes:oldScopes,executionApi:oldApi,...oldRest}=a,{oauthScopes:newScopes,executionApi:newApi,...newRest}=b;
 return JSON.stringify(canonical(oldRest))===JSON.stringify(canonical(newRest));
}
async function makePlan(api,id,candidate,expectedOld,expectedOwnerConsole=null,ownerObserverScopesApproved=false){
 check(typeof id==='string'&&/^[A-Za-z0-9_-]{12,160}$/.test(id)&&hex(expectedOld),'TARGET_INPUT');
 const before=await observe(api,id);
 check(before.codeSha256===expectedOld,'EXPECTED_OLD_SOURCE');
 check((expectedOwnerConsole===null||hex(expectedOwnerConsole))&&before.ownerConsoleSha256===expectedOwnerConsole,'OWNER_CONSOLE_EXACT_PIN_REQUIRED');
 const observerScopeUpgrade=!ownerExecutableOnly(before,candidate);
 check(!observerScopeUpgrade||ownerObserverScopesApproved===true&&exactObserverManifestUpgrade(before,candidate),'MANIFEST_CHANGE_REQUIRES_REVIEW');
 const plan={schema:1,scriptId:id,title:TITLE,oldSource:before.source,oldCodeSha256:before.codeSha256,oldFileSetSha256:before.fileSetSha256,oldOwnerConsoleSha256:before.ownerConsoleSha256,newSource:candidate.source,newCodeSha256:candidate.codeSha256,newFileSetSha256:candidate.fileSetSha256,manifestSha256:before.manifestSha256,newManifestSha256:candidate.manifestSha256,...(observerScopeUpgrade?{observerScopeUpgrade:true}:{}),productionAuthorized:false};
 return {plan,backup:{scriptId:id,files:before.files}};
}
function bound(plan,backup,candidate){
 check(plan?.schema===1&&plan.title===TITLE&&plan.productionAuthorized===false&&backup?.scriptId===plan.scriptId,'PLAN_IDENTITY');
 const old=installedIdentity(backup.files);
 check(old.ownerConsoleSha256===(plan.oldOwnerConsoleSha256??null),'OWNER_CONSOLE_BACKUP_BINDING');
 check(old.source===plan.oldSource&&old.codeSha256===plan.oldCodeSha256&&old.fileSetSha256===plan.oldFileSetSha256&&candidate.source===plan.newSource&&candidate.codeSha256===plan.newCodeSha256&&candidate.fileSetSha256===plan.newFileSetSha256&&old.manifestSha256===plan.manifestSha256&&candidate.manifestSha256===(plan.newManifestSha256??plan.manifestSha256)&&(plan.observerScopeUpgrade===true?exactObserverManifestUpgrade(old,candidate):plan.observerScopeUpgrade===undefined&&ownerExecutableOnly(old,candidate)),'PLAN_BINDING');
 return old;
}
async function replace(api,plan,backup,candidate,mode,exclusive,ownerObserverScopesApproved=false){
 check(exclusive===true&&['apply','rollback'].includes(mode),'OWNER_EXCLUSIVE_WINDOW_REQUIRED');
 const old=bound(plan,backup,candidate),from=mode==='apply'?old:candidate,to=mode==='apply'?candidate:old;
 check(mode==='rollback'||plan.observerScopeUpgrade!==true||ownerObserverScopesApproved===true,'OWNER_OBSERVER_SCOPE_APPROVAL_REQUIRED');
 const a=await observe(api,plan.scriptId);
 if(a.fileSetSha256===to.fileSetSha256)return {status:'ALREADY_AT_REQUESTED_SOURCE',writes:0,codeSha256:to.codeSha256};
 check(a.fileSetSha256===from.fileSetSha256,'REMOTE_ADVANCED');
 // Re-observe before PUT; the owner must keep triggers paused, no in-flight
 // execution and no other editor. GET + PUT is not atomic/CAS.
 const b=await observe(api,plan.scriptId);
 check(b.fileSetSha256===from.fileSetSha256,'REMOTE_ADVANCED');
 let uncertain=false;
 try{await api.update(plan.scriptId,to.files);}catch(e){uncertain=true;}
 let after;
 try{after=await observe(api,plan.scriptId);}catch(e){return {status:'UPDATE_READBACK_UNKNOWN_STOP',writes:1,reviewRequired:true};}
 if(after.fileSetSha256===to.fileSetSha256)return {status:uncertain?'UPDATED_RESPONSE_LOST_READBACK_EXACT':'UPDATED_READBACK_EXACT',writes:1,codeSha256:to.codeSha256};
 // Do not retry or automatically overwrite a third source.
 return {status:after.fileSetSha256===from.fileSetSha256?'UPDATE_NOT_APPLIED_STOP':'UPDATE_DIVERGED_STOP',writes:1,reviewRequired:true};
}
function restFiles(files){return filesOf(files).map(f=>({...f,type:f.type.toUpperCase()}));}
function transport(token){
 check(typeof token==='string'&&token.length>20,'LOCAL_OAUTH_REQUIRED');
 const call=async(id,suffix,method='GET',body)=>{
  const res=await fetch('https://script.googleapis.com/v1/projects/'+encodeURIComponent(id)+suffix,{method,redirect:'error',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!res.ok)throw Error('V6_UPGRADE_HTTP_'+res.status);
  return res.json();
 };
 return {project:id=>call(id,''),content:id=>call(id,'/content'),update:(id,files)=>call(id,'/content','PUT',{files:installedIdentity(files).files.map(f=>({...f,type:f.type.toUpperCase()}))})};
}
function writePlan(dir,x){
 fs.mkdirSync(dir,{mode:0o700,recursive:false});
 for(const [name,v] of Object.entries({'backup.json':x.backup,'plan.json':x.plan})){
  const s=JSON.stringify(v,null,2),p=path.join(dir,name);
  fs.writeFileSync(p,s,{encoding:'utf8',mode:0o600,flag:'wx'});
  check(fs.readFileSync(p,'utf8')===s,'LOCAL_BACKUP_READBACK');
 }
}
async function selfTest(){
 const ok=[],assert=(n,v)=>{check(v,'TEST');ok.push(n);},fails=async fn=>{try{await fn();return false;}catch(e){return true;}};
 const id='isolated_test_id_123456789';
 const mk=(ch,src)=>identity([{name:'appsscript',type:'json',source:'{"runtimeVersion":"V8","oauthScopes":["existing"]}'},...[1,2,3].map(i=>({name:'Code'+i,type:'server_js',source:'/* GENERATED V6 isolated build, source '+src+'. Part '+i+' of 3. Do not edit. */\n// '+ch+i}))]);
 const old=mk('old','a'.repeat(40)),next=mk('new','b'.repeat(40)),third=mk('third','c'.repeat(40));
 let current=old,puts=0,reads=0,title=TITLE,advanceAt=0,lost=false,failReadback=false;
 const api={project:async()=>({scriptId:id,title}),content:async()=>{reads++;if(advanceAt===reads)current=third;if(failReadback&&puts)throw Error('lost');return {scriptId:id,files:installedIdentity(current.files).files.map(f=>({...f,type:f.type.toUpperCase()})).reverse()}},update:async(_,files)=>{puts++;current=installedIdentity(files);if(lost)throw Error('lost');}};
 assert('REST uppercase file enums normalize to exact import identity',identity(restFiles(old.files).reverse()).fileSetSha256===old.fileSetSha256&&restFiles(old.files).map(f=>f.type).join(',')==='JSON,SERVER_JS,SERVER_JS,SERVER_JS');
 assert('unknown file enum blocked',await fails(async()=>identity(old.files.map((f,i)=>i===1?{...f,type:'HTML'}:f))));
 const p=await makePlan(api,id,next,old.codeSha256);
 assert('backup exact old file set and no write',p.plan.oldFileSetSha256===old.fileSetSha256&&puts===0);
 assert('wrong expected old source blocked',await fails(()=>makePlan(api,id,next,third.codeSha256)));
 title='V3';assert('foreign project rejected',await fails(()=>makePlan(api,id,next,old.codeSha256)));title=TITLE;
 assert('no exclusive owner window means no write',await fails(()=>replace(api,p.plan,p.backup,next,'apply',false))&&puts===0);
 const changed={...p.plan,newCodeSha256:third.codeSha256};
 assert('tampered plan rejected',await fails(()=>replace(api,changed,p.backup,next,'apply',true))&&puts===0);
 advanceAt=reads+2;assert('second observation detects concurrent editor',await fails(()=>replace(api,p.plan,p.backup,next,'apply',true))&&puts===0);advanceAt=0;current=old;
 lost=true;const a=await replace(api,p.plan,p.backup,next,'apply',true);
 assert('lost PUT response recovered only by exact readback',a.status==='UPDATED_RESPONSE_LOST_READBACK_EXACT'&&puts===1);
 lost=false;assert('idempotent apply does not write', (await replace(api,p.plan,p.backup,next,'apply',true)).writes===0&&puts===1);
 assert('rollback exact known candidate only', (await replace(api,p.plan,p.backup,next,'rollback',true)).status==='UPDATED_READBACK_EXACT'&&current.fileSetSha256===old.fileSetSha256&&puts===2);
 current=third;assert('unexpected remote source never overwritten',await fails(()=>replace(api,p.plan,p.backup,next,'apply',true))&&puts===2);
 current=old;failReadback=true;puts=0;const b=await replace(api,p.plan,p.backup,next,'apply',true);
 assert('unknown readback stops, never retries',b.status==='UPDATE_READBACK_UNKNOWN_STOP'&&puts===1);
 const wrong=[...old.files,{name:'Other',type:'server_js',source:'x'}];assert('unexpected extra source file refused',await fails(async()=>identity(wrong)));
 const different=identity(old.files.map(f=>f.name==='appsscript'?{...f,source:'{"runtimeVersion":"V8","oauthScopes":["extra"]}'}:f));current=old;puts=0;failReadback=false;
 assert('manifest or OAuth scope changes refused',await fails(()=>makePlan(api,id,different,old.codeSha256))&&puts===0);
 const helper={name:'OwnerConsole',type:'server_js',source:'function novelV6OwnerInstallStatus(){return 1;}'},withHelper=installedIdentity([...old.files,helper]);
 current=withHelper;puts=0;
 assert('legacy helper requires explicit exact pin',await fails(()=>makePlan(api,id,next,old.codeSha256))&&puts===0);
 assert('wrong legacy helper pin refused',await fails(()=>makePlan(api,id,next,old.codeSha256,third.codeSha256))&&puts===0);
 const helperPlan=await makePlan(api,id,next,old.codeSha256,withHelper.ownerConsoleSha256);
 assert('full five-file backup and identity',helperPlan.backup.files.length===5&&helperPlan.plan.oldFileSetSha256===withHelper.fileSetSha256&&puts===0);
 const changedHelper=installedIdentity([...old.files,{...helper,source:helper.source+'\n// changed'}]);current=changedHelper;
 assert('helper edit after plan prevents whole-project update',await fails(()=>replace(api,helperPlan.plan,helperPlan.backup,next,'apply',true))&&puts===0);
 current=withHelper;
 assert('authorized exact helper retirement to canonical candidate', (await replace(api,helperPlan.plan,helperPlan.backup,next,'apply',true)).status==='UPDATED_READBACK_EXACT'&&current.files.length===4&&puts===1);
 assert('rollback recovers exact legacy helper as well as core', (await replace(api,helperPlan.plan,helperPlan.backup,next,'rollback',true)).status==='UPDATED_READBACK_EXACT'&&current.fileSetSha256===withHelper.fileSetSha256&&puts===2);
 assert('arbitrary extra and extra helper duplicates rejected',await fails(async()=>installedIdentity([...old.files,{...helper,name:'Other'}]))&&await fails(async()=>installedIdentity([...old.files,helper,helper])));
 current=old;puts=0;
 const apiOwner=identity(next.files.map(f=>f.name==='appsscript'?{...f,source:JSON.stringify({...JSON.parse(f.source),executionApi:{access:'MYSELF'}})}:f));
 const apiPlan=await makePlan(api,id,apiOwner,old.codeSha256);
 assert('exact owner-only executable declaration may accompany source upgrade',apiPlan.plan.newManifestSha256===apiOwner.manifestSha256&&puts===0);
 assert('owner-only manifest update and exact old rollback', (await replace(api,apiPlan.plan,apiPlan.backup,apiOwner,'apply',true)).status==='UPDATED_READBACK_EXACT'&&(await replace(api,apiPlan.plan,apiPlan.backup,apiOwner,'rollback',true)).status==='UPDATED_READBACK_EXACT'&&current.fileSetSha256===old.fileSetSha256);
 const pub=identity(apiOwner.files.map(f=>f.name==='appsscript'?{...f,source:f.source.replace('MYSELF','ANYONE')}:f));
 assert('public executable manifest change denied',await fails(()=>makePlan(api,id,pub,old.codeSha256))&&puts===2);
 // Fixture the live legacy three-scope manifest and the exact tested
 // candidate observer scope set, including refusal of unapproved grants.
 const withManifest=(i,m)=>identity(i.files.map(f=>f.name==='appsscript'?{...f,source:JSON.stringify(m)}:f));
 const legacy=withManifest(old,{runtimeVersion:'V8',oauthScopes:LEGACY_SCOPES});
 const observer=withManifest(next,{runtimeVersion:'V8',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES],executionApi:{access:'MYSELF'}});
 current=legacy;puts=0;
 assert('exact legacy observer upgrade still requires explicit approval',await fails(()=>makePlan(api,id,observer,legacy.codeSha256))&&puts===0);
 const obsPlan=await makePlan(api,id,observer,legacy.codeSha256,null,true);
 assert('fixed observed read scopes are bound in plan with no write',obsPlan.plan.observerScopeUpgrade===true&&obsPlan.plan.newManifestSha256===observer.manifestSha256&&puts===0);
 assert('apply requires separate fixed observer approval',await fails(()=>replace(api,obsPlan.plan,obsPlan.backup,observer,'apply',true))&&puts===0);
 assert('scope plan cannot be converted to ordinary plan',await fails(()=>replace(api,{...obsPlan.plan,observerScopeUpgrade:undefined},obsPlan.backup,observer,'apply',true,true))&&puts===0);
 assert('authorized exact legacy observer transition and rollback', (await replace(api,obsPlan.plan,obsPlan.backup,observer,'apply',true,true)).status==='UPDATED_READBACK_EXACT'&&(await replace(api,obsPlan.plan,obsPlan.backup,observer,'rollback',true)).status==='UPDATED_READBACK_EXACT'&&current.fileSetSha256===legacy.fileSetSha256&&puts===2);
 for(const m of [
  {runtimeVersion:'V8',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES,'https://www.googleapis.com/auth/script.projects'],executionApi:{access:'MYSELF'}},
  {runtimeVersion:'V8',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES.slice(1)],executionApi:{access:'MYSELF'}},
  {runtimeVersion:'V8',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES,OBSERVER_SCOPES[0]],executionApi:{access:'MYSELF'}},
  {runtimeVersion:'V8',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES],executionApi:{access:'ANYONE'}},
  {runtimeVersion:'V8',timeZone:'changed',oauthScopes:[...LEGACY_SCOPES,...OBSERVER_SCOPES],executionApi:{access:'MYSELF'}}
 ])assert('explicit observer flag cannot authorize other manifest changes',await fails(()=>makePlan(api,id,withManifest(next,m),legacy.codeSha256,null,true))&&puts===2);
 return ok;
}
module.exports={identity,installedIdentity,packageAt,makePlan,replace,selfTest,restFiles};
if(require.main===module)(async()=>{
 const [mode,...args]=process.argv.slice(2);
 if(mode==='--self-test'){console.log(JSON.stringify({status:'UPGRADE_MOCK_PASS_NOT_AUTHORIZED',checks:(await selfTest()).length}));return;}
 if(mode==='--inspect'){
  check(args.length===1&&/^[A-Za-z0-9_-]{12,160}$/.test(args[0]),'USAGE_INSPECT_SCRIPTID');
  const x=await observe(transport(process.env.GOOGLE_APPS_SCRIPT_ACCESS_TOKEN),args[0]);
  console.log(JSON.stringify({status:'PRIVATE_SOURCE_INSPECTED_NO_WRITE',codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,ownerConsoleSha256:x.ownerConsoleSha256}));return;
 }
 if(mode==='--plan'){
  const approval=args.at(-1)==='--owner-confirms-v6-observer-scopes',planArgs=approval?args.slice(0,-1):args;
  check(planArgs.length===4||planArgs.length===5&&hex(planArgs[4]),'USAGE_PLAN_SCRIPTID_PACKAGE_EXPECTED_OLD_SHA_NEW_BACKUP_DIR_OPTIONAL_OWNER_CONSOLE_SHA');
  const [id,pkg,sha,dir,helper=null]=planArgs,candidate=packageAt(pkg),api=transport(process.env.GOOGLE_APPS_SCRIPT_ACCESS_TOKEN);
  const x=await makePlan(api,id,candidate,sha,helper,approval);writePlan(dir,x);
  console.log(JSON.stringify({status:'PRIVATE_UPGRADE_PLAN_WRITTEN_NO_CLOUD_WRITE',oldCodeSha256:x.plan.oldCodeSha256,newCodeSha256:x.plan.newCodeSha256}));return;
 }
 const approval=args.length===4&&args[3]==='--owner-confirms-v6-observer-scopes';
 check(['--apply','--rollback'].includes(mode)&&(args.length===3||approval)&&args[2]==='--owner-confirms-paused-no-inflight-exclusive','USAGE_APPLY_OR_ROLLBACK_PACKAGE_BACKUP_DIR_OWNER_CONFIRMATION');
 const [pkg,dir]=args,read=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')),candidate=packageAt(pkg),api=transport(process.env.GOOGLE_APPS_SCRIPT_ACCESS_TOKEN);
 const result=await replace(api,read('plan.json'),read('backup.json'),candidate,mode.slice(2),true,approval);
 console.log(JSON.stringify(result));if(result.reviewRequired)process.exitCode=2;
})().catch(e=>{console.error(/^(V6_UPGRADE_[A-Z0-9_]+)$/.test(e.message)?e.message:'V6_UPGRADE_REVIEW_REQUIRED');process.exitCode=1;});
