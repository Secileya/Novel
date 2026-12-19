"use strict";
/* Owner-side observation and explicitly authorized W5 native transport, no release grant.
 * The same generator is used by the candidate GAS adapter.
 * Tokens are read from process environment, never arguments or files. */
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),vm=require("node:vm"),S=require("../novel_sync_v5/checkpoint_store.js");
const C=S.canonical,digest=s=>crypto.createHash("sha256").update(s,"utf8").digest("hex"),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),slot=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,39}$/.test(x);
const source=fs.readFileSync(path.join(__dirname,"workspace_provider.js"),"utf8"),observe=vm.runInNewContext(source+"\nv6WorkspaceProjectObservation;");
function approvedScope(scope){
 if(!scope||C(Object.keys(scope).sort())!==C(["schema","kind","ownerApproved","projects","seal"].sort())||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_REST_READ_SCOPE_V1"||scope.ownerApproved!==true||!Array.isArray(scope.projects)||scope.projects.length<1||scope.projects.length>32)throw Error("OBSERVER_SCOPE_REQUIRED");
 const {seal,...body}=scope;if(seal!==digest(C(body))||new Set(scope.projects.map(p=>p.writerId)).size!==scope.projects.length||scope.projects.some(p=>!p||C(Object.keys(p).sort())!==C(["writerId","credentialSlot"].sort())||!id(p.writerId)||!slot(p.credentialSlot)))throw Error("OBSERVER_SCOPE_REQUIRED");
 return scope;
}
function requestURL(req,writer){
 const root="/v1/projects/"+encodeURIComponent(writer),paths=[root,root+"/content",root+"/deployments","/v1/processes:listScriptProcesses"];
 if(!req||req.method!=="GET"||!paths.includes(req.path)||!req.query||Object.keys(req.query).some(k=>!["scriptId","scriptProcessFilter.statuses","pageSize","pageToken"].includes(k))||req.path.endsWith(":listScriptProcesses")&&req.query.scriptId!==writer)throw Error("OBSERVER_REQUEST_SCOPE");
 const u=new URL("https://script.googleapis.com"+req.path);
 for(const [k,v] of Object.entries(req.query))for(const x of Array.isArray(v)?v:[v])u.searchParams.append(k,String(x));
 return u;
}
async function transport(req,writer,token,fetcher=fetch){
 if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("OBSERVER_TOKEN_REQUIRED");
 const u=requestURL(req,writer),r=await fetcher(u,{method:"GET",redirect:"error",headers:{Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(15000)});
 if(r.status!==200)throw Error("OBSERVER_HTTP_"+r.status);
 const limit=20*1024*1024,reader=r.body?.getReader();if(!reader)throw Error("OBSERVER_BODY");
 let length=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit)throw Error("OBSERVER_BODY_LIMIT");parts.push(Buffer.from(value));}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
}

// Owner-side independent refresh, never added to the writer runtime scopes.
// A refresh grant must already exist. No consent automation, scope request,
// secret output, refresh-token persistence, or fallback to broader scopes.
const REST_SCOPES=["script.projects.readonly","script.deployments.readonly","script.processes"].map(x=>"https://www.googleapis.com/auth/"+x);
function createReadOnlyCredentialProvider(io,required=REST_SCOPES){
 const scopes=required.slice().sort(),allowed=new Set(scopes),cache=new Map(),inflight=new Map(),generations=new Map();
 if(!scopes.length||allowed.size!==scopes.length||scopes.some(s=>![...REST_SCOPES,"https://www.googleapis.com/auth/drive.readonly"].includes(s)))throw Error("OBSERVER_CREDENTIAL_SCOPE");
 const valid=s=>typeof s==="string"&&s.length>0&&s.length<=8192&&!/[\r\n]/.test(s);
 const generation=k=>generations.get(k)||0;
 const invalidate=k=>{generations.set(k,generation(k)+1);cache.delete(k);inflight.delete(k);};
 const snapshot=k=>{
  const {clientId,clientSecret,refreshToken}=io.credentials(k)||{};
  if(![clientId,clientSecret,refreshToken].every(valid))throw Error("OBSERVER_REFRESH_REQUIRED");
  return {clientId,clientSecret,refreshToken};
 };
 const current=(k,pin,epoch)=>io.current()===true&&generation(k)===epoch&&digest(C(snapshot(k)))===pin;
 async function refresh(k,config,pin,epoch){
  if(!current(k,pin,epoch))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  const {clientId,clientSecret,refreshToken}=config;
  const response=await io.fetch("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:"refresh_token"}),signal:AbortSignal.timeout(15000)});
  if(response.status!==200||!current(k,pin,epoch))throw Error("OBSERVER_REFRESH_DENIED");
  // Google refresh responses normally contain scope. Reject an absent scope
  // rather than assuming the refresh token is least privilege.
  const reader=response.body?.getReader();if(!reader)throw Error("OBSERVER_REFRESH_RESPONSE");
  let n=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536)throw Error("OBSERVER_REFRESH_RESPONSE");parts.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  const p=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
  if(!valid(p.access_token)||String(p.token_type).toLowerCase()!=="bearer"||!Number.isSafeInteger(p.expires_in)||p.expires_in<180||p.expires_in>7200||typeof p.scope!=="string"||C([...new Set(p.scope.split(/\s+/).filter(Boolean))].sort())!==C(scopes)||p.refresh_token!==undefined)throw Error("OBSERVER_REFRESH_SCOPE_OR_RESPONSE");
  if(!current(k,pin,epoch))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  const x={token:p.access_token,expires:io.now()+p.expires_in*1000,configPin:pin,epoch};cache.set(k,x);return x.token;
 }
 async function token(k){
  if(!slot(k))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  if(io.current()!==true){invalidate(k);throw Error("OBSERVER_CREDENTIAL_REVOKED");}
  let config;
  try{config=snapshot(k);}catch(e){invalidate(k);throw e;}
  const pin=digest(C(config)),x=cache.get(k),old=inflight.get(k);
  if(x&&x.configPin===pin&&x.epoch===generation(k)&&io.now()+150000<x.expires)return x.token;
  cache.delete(k);
  if(old&&(old.pin!==pin||old.epoch!==generation(k)))invalidate(k);
  const epoch=generation(k);
  let work=inflight.get(k);
  if(!work){
   work={pin,epoch,promise:null};
   // Store the identity before the asynchronous request. A late completion
   // must not remove a replacement request or repopulate an invalidated cache.
   inflight.set(k,work);
   work.promise=Promise.resolve().then(()=>refresh(k,config,pin,epoch)).finally(()=>{if(inflight.get(k)===work)inflight.delete(k);});
  }
  const value=await work.promise;
  if(!current(k,pin,epoch))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  return value;
 }
 return {token,invalidate};
}
async function refreshTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}};
 let now=1000,live=true,mode="",requests=0,config={clientId:"fixture",clientSecret:"private-secret",refreshToken:"private-refresh"};
 const p=createReadOnlyCredentialProvider({current:()=>live,now:()=>now,credentials:()=>({...config}),fetch:async(url,opt)=>{
  requests++;if(url!=="https://oauth2.googleapis.com/token"||opt.method!=="POST"||opt.redirect!=="error"||opt.body.get("grant_type")!=="refresh_token"||opt.body.has("scope"))throw Error("unexpected OAuth request");
  if(mode==="revoked")live=false;
  return new Response(JSON.stringify({access_token:"access"+requests,expires_in:3600,token_type:"Bearer",...(mode==="noScope"?{}:{scope:REST_SCOPES.join(" ")+(mode==="broad"?" https://www.googleapis.com/auth/drive":"")})}),{status:mode==="denied"?400:200});
 }});
 const a=await Promise.all([p.token("OWNER"),p.token("OWNER")]);ok("parallel callers share one refresh",a[0]===a[1]&&requests===1);
 ok("reuse unexpired token without owner interaction",await p.token("OWNER")===a[0]&&requests===1);
 now+=3500000;ok("refresh before expiry",await p.token("OWNER")!==a[0]&&requests===2);
 config={...config,refreshToken:"changed"};ok("changed credential invalidates cache",await p.token("OWNER")==="access3");
 for(const m of ["noScope","broad","denied"]){p.invalidate("OWNER");mode=m;ok("reject "+m,await fails(()=>p.token("OWNER")));}
 mode="revoked";ok("mid-refresh revocation fails closed",await fails(()=>p.token("OWNER")));mode="";live=true;
 p.invalidate("OWNER");config={clientId:"fixture",clientSecret:"fixture"};ok("missing refresh grant never requests consent",await fails(()=>p.token("OWNER")));
 // Real asynchronous completion order: invalidate an issued request while
 // a new request is waiting, then resolve the old response first.
 config={clientId:"fixture",clientSecret:"fixture",refreshToken:"first"};
 const pending=[],response=t=>new Response(JSON.stringify({access_token:t,expires_in:3600,token_type:"Bearer",scope:REST_SCOPES.join(" ")}),{status:200});
 const q=createReadOnlyCredentialProvider({current:()=>live,now:()=>now,credentials:()=>config,fetch:async()=>new Promise(resolve=>pending.push(resolve))});
 const settle=async()=>{await Promise.resolve();await Promise.resolve();};
 const old=fails(()=>q.token("OWNER"));await settle();
 q.invalidate("OWNER");const next=q.token("OWNER");await settle();
 ok("invalidate starts a new request rather than sharing revoked inflight token",pending.length===2);
 pending[0](response("revoked"));ok("late revoked response never reaches caller or cache",await old);
 const shared=q.token("OWNER");await settle();ok("old completion cannot remove replacement in-flight request",pending.length===2);
 pending[1](response("fresh"));ok("replacement is shared and cached",await next==="fresh"&&await shared==="fresh"&&await q.token("OWNER")==="fresh");
 q.invalidate("OWNER");const rotated=fails(()=>q.token("OWNER"));await settle();
 config.refreshToken="second";const replacement=q.token("OWNER");await settle();
 ok("in-place credential rotation gets separate request",pending.length===4);
 pending[2](response("old-config"));ok("in-place mutation cannot approve old credential",await rotated);
 pending[3](response("new-config"));ok("new credential wins without stale cache",await replacement==="new-config"&&await q.token("OWNER")==="new-config");
 return out;
}

async function collect(scope,io){
 approvedScope(scope);
 const started=io.now(),scopePin=C(scope),current=()=>io.current()===true&&io.now()>=started&&io.now()-started<=120000&&C(scope)===scopePin,results=[];
 if(!current())throw Error("OBSERVER_SCOPE_REQUIRED");
 // Bound concurrent reads. Refuse stale aggregate instead of quietly
 // accepting a mixture of observations from different time windows.
 for(let i=0;i<scope.projects.length;i+=3){
  const part=await Promise.all(scope.projects.slice(i,i+3).map(async p=>{
   const token=await io.token(p.credentialSlot);if(!token||!current())throw Error("OBSERVER_TOKEN_REQUIRED");
   const gen=observe(S,{digest,now:io.now,current},p.writerId);let r=gen.next();
   while(!r.done){if(!current())throw Error("OBSERVER_SCOPE_CHANGED");r=gen.next(await io.get(r.value,p.writerId,token));}
   return r.value;
  }));results.push(...part);
 }
 if(!current())throw Error("OBSERVER_SCOPE_CHANGED");
 const body={schema:1,kind:"WORKSPACE_OWNER_REST_BATCH_V1",scopeSeal:scope.seal,startedAt:started,observedAt:io.now(),projects:results};
 return {...body,seal:digest(C(body)),triggerCoverage:"NOT_OBSERVED",principalCoverage:"NOT_OBSERVED",pendingPreservation:"NOT_OBSERVED",releaseAuthorized:false};
}
function privatePath(p,existing){
 const repo=fs.realpathSync(path.join(__dirname,"../..")),full=path.resolve(p),resolved=existing?fs.realpathSync(full):path.join(fs.realpathSync(path.dirname(full)),path.basename(full));
 if(resolved===repo||resolved.startsWith(repo+path.sep))throw Error("OBSERVER_PRIVATE_PATH_OUTSIDE_REPOSITORY_REQUIRED");
 if(existing){const st=fs.lstatSync(full);if(!st.isFile()||st.isSymbolicLink()||(process.platform!=="win32"&&(st.mode&0o077)!==0))throw Error("OBSERVER_PRIVATE_FILE_REQUIRED");}
 return resolved;
}
async function selfTest(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}};
 const body={schema:1,kind:"WORKSPACE_OWNER_REST_READ_SCOPE_V1",ownerApproved:true,projects:[{writerId:"old1",credentialSlot:"OWNER"},{writerId:"old2",credentialSlot:"OWNER"}]},scope={...body,seal:digest(C(body))};
 let now=1000,live=true,requests=0,mode="";
 const fake=async (url,opt)=>{
  requests++;ok("request stays Google Script HTTPS GET "+requests,url.origin==="https://script.googleapis.com"&&opt.method==="GET"&&opt.redirect==="error"&&opt.headers.Authorization==="Bearer fixture");
  const writer=url.searchParams.get("scriptId")||url.pathname.split("/")[3];let data={};
  if(url.pathname.endsWith("/content"))data={scriptId:writer,files:[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"secret fixture source"}]};
  else if(url.pathname.endsWith("/deployments"))data={};
  else if(url.pathname.includes("processes:")){if(mode==="active")data={processes:[{functionName:"writer",processStatus:"RUNNING"}]};}
  else data={scriptId:writer,title:"fixture"};
  if(mode==="revoked")live=false;
  return new Response(JSON.stringify(data),{status:mode==="http"?403:200});
 },io={now:()=>now,current:()=>live,token:()=> "fixture",get:(req,w,t)=>transport(req,w,t,fake)};
 const v=await collect(scope,io);
 ok("separate actual REST adapter uses exact generator and both projects",v.projects.length===2&&v.projects.every(p=>p.processReadPasses===2&&p.nonterminalProcesses===0));
 ok("no raw source/token or release authorization in report",!JSON.stringify(v).includes("secret fixture source")&&!JSON.stringify(v).includes("Bearer")&&v.releaseAuthorized===false&&v.triggerCoverage==="NOT_OBSERVED");
 mode="active";ok("actual transport carries active observation",(await collect(scope,io)).projects.every(p=>p.nonterminalProcesses===1));
 mode="http";ok("403 cannot become empty process result",await fails(()=>collect(scope,io)));mode="";
 ok("tampered owner scope rejected",await fails(()=>collect({...scope,ownerApproved:false},io)));
 ok("foreign target or non-GET rejected",await fails(()=>transport({method:"POST",path:"/v1/projects/old1",query:{}},"old1","fixture",fake))&&await fails(()=>transport({method:"GET",path:"/v1/projects/other",query:{}},"old1","fixture",fake)));
 mode="revoked";ok("mid-request scope revocation prevents batch",await fails(()=>collect(scope,io)));live=true;
 ok("no token no network",await fails(()=>collect(scope,{...io,token:()=>null})));
 return out.filter(n=>!n.startsWith("request stays"));
}

// Local owner API executable client. The execution token is deliberately
// separate from the independent read-only observer token. No deployment,
// credential creation, public endpoint, arbitrary function, or automatic retry.
const REMOTE_OPS={STATUS:"novelV6WorkspaceOwnerStatus",W4_STEP:"novelV6WorkspaceOwnerW4Step",READ_AUTHORIZE:"novelV6WorkspaceOwnerAuthorizeRead",READ_STEP:"novelV6WorkspaceOwnerReadStep"};
const DAILY_SYNC_OP="SYNC_NOW",DAILY_SCOPE_KIND="WORKSPACE_OWNER_DAILY_EXECUTABLE_V1";
function remoteScope(g,daily=false){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const {seal,...body}=g||{};
 if(!g||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","scriptId","deploymentId","versionNumber","codeSha256","fileSetSha256","allowed"].sort())||g.schema!==1||g.kind!==(daily?DAILY_SCOPE_KIND:"WORKSPACE_OWNER_EXECUTABLE_V1")||g.ownerApproved!==true||!id(g.scriptId)||!id(g.deploymentId)||!Number.isSafeInteger(g.versionNumber)||g.versionNumber<1||!H(g.codeSha256)||!H(g.fileSetSha256)||!Array.isArray(g.allowed)||!g.allowed.length||(daily?C(g.allowed)!==C([DAILY_SYNC_OP]):g.allowed.length>Object.keys(REMOTE_OPS).length||new Set(g.allowed).size!==g.allowed.length||g.allowed.some(k=>!Object.hasOwn(REMOTE_OPS,k)))||!H(seal)||seal!==digest(C(body)))throw Error("OBSERVER_REMOTE_SCOPE");
 return g;
}
async function remoteRead(url,token,fetcher,max,method="GET",body,timeoutMs=null){
 if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("OBSERVER_REMOTE_TOKEN");
 const r=await fetcher(url,{method,redirect:"error",headers:{Authorization:"Bearer "+token,Accept:"application/json",...(body?{"Content-Type":"application/json"}:{})},signal:AbortSignal.timeout(timeoutMs===null?(method==="POST"?380000:20000):Math.max(1,Math.min(timeoutMs,120000))),...(body?{body:JSON.stringify(body)}:{})});
 if(r.status!==200)throw Error("OBSERVER_REMOTE_HTTP_"+r.status);
 const reader=r.body?.getReader();if(!reader)throw Error("OBSERVER_REMOTE_BODY");
 let n=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max)throw Error("OBSERVER_REMOTE_BODY_LIMIT");parts.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
}
async function remotePreflight(g,io,daily=false){
 remoteScope(g,daily);const pin=C(g),current=()=>io.current()===true&&C(g)===pin,base="https://script.googleapis.com/v1/projects/"+encodeURIComponent(g.scriptId);
 if(!current())throw Error("OBSERVER_REMOTE_SCOPE");
 const get=async suffix=>{if(!current())throw Error("OBSERVER_REMOTE_SCOPE");return remoteRead(base+suffix,io.readToken(),io.fetch,20*1024*1024);};
 const p=await get(""),d=await get("/deployments/"+encodeURIComponent(g.deploymentId));
 if(p?.scriptId!==g.scriptId||p.title!=="Novel_Sync_V6_PRIVATE"||p.parentId||d?.deploymentId!==g.deploymentId||d.deploymentConfig?.scriptId!==g.scriptId||d.deploymentConfig?.versionNumber!==g.versionNumber||!Array.isArray(d.entryPoints)||d.entryPoints.length!==1||d.entryPoints[0].entryPointType!=="EXECUTION_API"||d.entryPoints[0].executionApi?.entryPointConfig?.access!=="MYSELF")throw Error("OBSERVER_REMOTE_DEPLOYMENT");
 const content=await get("/content?versionNumber="+g.versionNumber),{identity}=require("./upgrade_isolated.cjs");
 if(content.scriptId!==g.scriptId)throw Error("OBSERVER_REMOTE_SOURCE");
 const x=identity(content.files),manifest=JSON.parse(x.files[0].source);
 if(x.codeSha256!==g.codeSha256||x.fileSetSha256!==g.fileSetSha256||manifest.executionApi?.access!=="MYSELF"||manifest.webapp||!current())throw Error("OBSERVER_REMOTE_SOURCE");
 return {versionNumber:g.versionNumber,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256};
}
// W7 source/deployment component. Independently compare actual public main
// to the immutable candidate source and rebuild its code from Git objects.
// Then read BOTH installed HEAD and the pinned owner-only executable version.
// This does not prove W7 archival disposition, writer roster, or other gates.
const W7_GIT_BASE="https://api.github.com/repos/Secileya/Novel";
const gitSha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),sha256=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
function w7LocalSource(source){
 if(!gitSha(source))throw Error("OBSERVER_W7_SOURCE_PIN");
 const repo=path.resolve(__dirname,"../.."),{execFileSync}=require("node:child_process"),{MODULES,buildV6}=require("./build.cjs"),{required}=require("./audit_main_publication.cjs");
 const env={PATH:process.env.PATH,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_NO_REPLACE_OBJECTS:"1",GIT_NO_LAZY_FETCH:"1"};
 const git=args=>execFileSync("git",["-C",repo,"-c","protocol.allow=never","-c","core.hooksPath=/dev/null",...args],{env,encoding:"utf8",maxBuffer:32*1024*1024});
 if(git(["rev-parse",source+"^{commit}"]).trim()!==source)throw Error("OBSERVER_W7_SOURCE_PIN");
 const root=git(["rev-parse",source+"^{tree}"]).trim(),rows=new Map();
 for(const line of git(["ls-tree","-r","-z",source]).split("\0").filter(Boolean)){
  const m=/^([0-9]+) ([a-z]+) ([a-f0-9]{40})\t([\s\S]+)$/.exec(line);
  if(!m||rows.has(m[4]))throw Error("OBSERVER_W7_LOCAL_TREE");
  rows.set(m[4],{mode:m[1],type:m[2],sha:m[3]});
 }
 const files=required.map(p=>{const x=rows.get(p);if(x?.type!=="blob"||x.mode!=="100644")throw Error("OBSERVER_W7_REQUIRED_SOURCE");return {path:p,...x};});
 const built=buildV6(Object.fromEntries(MODULES.map(p=>[p,git(["show",source+":tools/"+p])])),digest,{ownerExecutable:true});
 return {source,root,files,codeSha256:built.sha256,manifestSha256:digest(C(built.manifest))};
}
async function w7PublicGitRead(p,fetcher=fetch){
 if(!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}\?recursive=1)$/.test(p))throw Error("OBSERVER_W7_GIT_PATH");
 const r=await fetcher(W7_GIT_BASE+p,{method:"GET",redirect:"error",headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},signal:AbortSignal.timeout(20000)});
 if(r.status!==200||!r.body?.getReader)throw Error("OBSERVER_W7_GIT_HTTP");
 const reader=r.body.getReader(),parts=[];let bytes=0;
 try{for(;;){const q=await reader.read();if(q.done)break;bytes+=q.value.byteLength;if(bytes>24*1024*1024)throw Error("OBSERVER_W7_GIT_LIMIT");parts.push(Buffer.from(q.value));}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
}
async function observeW7Source(g,source,main,io){
 remoteScope(g);const pin=C(g),start=io.now(),current=()=>io.current()===true&&C(g)===pin,check=()=>{const t=io.now();if(!current()||!Number.isSafeInteger(t)||t<start||t-start>120000)throw Error("OBSERVER_W7_EXPIRED");return t;};
 if(!gitSha(source)||!gitSha(main)||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_W7_PIN");
 check();const local=io.localSource(source);
 if(local?.source!==source||!gitSha(local.root)||local.codeSha256!==g.codeSha256||!sha256(local.manifestSha256)||!Array.isArray(local.files)||!local.files.length||local.files.length>512||new Set(local.files.map(x=>x.path)).size!==local.files.length||local.files.some(x=>!gitSha(x.sha)||x.mode!=="100644"||x.type!=="blob"||! /^(tools\/novel_sync_v[56]\/|tools\/google_drive_mirror\/|\.github\/workflows\/)/.test(x.path)))throw Error("OBSERVER_W7_LOCAL_SOURCE");
 const read=async p=>{check();const r=await io.gitRead(p);check();return r;};
 const head=async()=>{const x=await read("/git/ref/heads/main");if(x?.ref!=="refs/heads/main"||x.object?.type!=="commit"||x.object.sha!==main)throw Error("OBSERVER_W7_MAIN_CHANGED");};
 const commit=async sha=>{const x=await read("/git/commits/"+sha);if(x?.sha!==sha||!gitSha(x.tree?.sha))throw Error("OBSERVER_W7_COMMIT");return x.tree.sha;};
 await head();
 if(await commit(source)!==local.root)throw Error("OBSERVER_W7_SOURCE_TREE");
 const root=await commit(main),tree=await read("/git/trees/"+root+"?recursive=1");
 if(tree?.sha!==root||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("OBSERVER_W7_MAIN_TREE");
 const rows=new Map();
 for(const x of tree.tree){if(!x||typeof x.path!=="string"||!x.path||x.path.split("/").some(p=>!p||p==="."||p==="..")||rows.has(x.path)||!gitSha(x.sha))throw Error("OBSERVER_W7_MAIN_TREE");rows.set(x.path,x);}
 if(local.files.some(x=>{const r=rows.get(x.path);return !r||r.mode!==x.mode||r.type!==x.type||r.sha!==x.sha;}))throw Error("OBSERVER_W7_MAIN_SOURCE_DIFFERENT");
 const deployment=await remotePreflight(g,{...io,current}),base="https://script.googleapis.com/v1/projects/"+encodeURIComponent(g.scriptId),{identity}=require("./upgrade_isolated.cjs");
 async function installed(suffix){
  check();const r=await remoteRead(base+suffix,io.readToken(),io.fetch,20*1024*1024);check();
  if(r?.scriptId!==g.scriptId)throw Error("OBSERVER_W7_INSTALLED_SOURCE");
  const x=identity(r.files);
  if(x.source!==source||x.codeSha256!==local.codeSha256||x.manifestSha256!==local.manifestSha256||x.fileSetSha256!==g.fileSetSha256)throw Error("OBSERVER_W7_INSTALLED_SOURCE");
  return {source:x.source,codeSha256:x.codeSha256,manifestSha256:x.manifestSha256,fileSetSha256:x.fileSetSha256};
 }
 async function deployments(){
  const seen=new Set(),ids=new Set(),result=[];let token=null;
  for(let i=0;i<20;i++){
   check();const q=await remoteRead(base+"/deployments?pageSize=50"+(token?"&pageToken="+encodeURIComponent(token):""),io.readToken(),io.fetch,2*1024*1024);check();
   if(!q||q.error||Object.keys(q).some(k=>k!=="deployments"&&k!=="nextPageToken")||q.deployments!==undefined&&!Array.isArray(q.deployments)||q.deployments===undefined&&q.nextPageToken)throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
   for(const d of q.deployments||[]){
    if(!id(d?.deploymentId)||ids.has(d.deploymentId)||d.deploymentConfig?.scriptId!==g.scriptId||!Number.isSafeInteger(d.deploymentConfig?.versionNumber??0)||(d.deploymentConfig?.versionNumber??0)<0||!Array.isArray(d.entryPoints||[]))throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
    ids.add(d.deploymentId);const versionNumber=d.deploymentConfig.versionNumber??0,entries=d.entryPoints||[];
    // Allow the non-executable default HEAD entry but no second executable
    // or additional versioned endpoint. Never infer roster from one GET.
    if(d.deploymentId===g.deploymentId){
     if(versionNumber!==g.versionNumber||entries.length!==1||entries[0].entryPointType!=="EXECUTION_API"||entries[0].executionApi?.entryPointConfig?.access!=="MYSELF")throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
    }else if(versionNumber!==0||entries.length)throw Error("OBSERVER_W7_EXTRA_DEPLOYMENT");
    result.push({id:d.deploymentId,versionNumber,entries});
   }
   if(result.length>1000)throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
   token=q.nextPageToken;
   if(token===undefined||token===""){
    if(!ids.has(g.deploymentId))throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
    return result.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   }
   if(typeof token!=="string"||token.length>4096||seen.has(token))throw Error("OBSERVER_W7_DEPLOYMENT_LIST");seen.add(token);
  }throw Error("OBSERVER_W7_DEPLOYMENT_LIST");
 }
 const roster=await deployments(),a=await installed("/content"),v=await installed("/content?versionNumber="+g.versionNumber);
 if(C(a)!==C(v))throw Error("OBSERVER_W7_DEPLOYED_SOURCE");
 if(C(await remotePreflight(g,{...io,current}))!==C(deployment)||C(await installed("/content"))!==C(a)||C(await deployments())!==C(roster))throw Error("OBSERVER_W7_DEPLOYMENT_CHANGED");
 await head();const end=check(),body={schema:1,kind:"W7_MAIN_SOURCE_DEPLOYMENT_COMPONENT_V1",repository:"Secileya/Novel",main,mainTree:root,sourceCommit:source,sourceTree:local.root,requiredSourceCount:local.files.length,requiredSourceSha256:digest(C(local.files)),writerId:g.scriptId,deploymentId:g.deploymentId,versionNumber:g.versionNumber,deploymentRosterSha256:digest(C(roster)),deploymentCount:roster.length,...a,startedAt:start,observedAt:end};
 return {...body,seal:digest(C(body)),sourceAndDeploymentExact:true,archiveDispositionVerified:false,writerRosterVerified:false,gatePassed:false,releaseAuthorized:false,productionWrites:0};
}
async function w7Tests(){
 const {identity}=require("./upgrade_isolated.cjs"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}};
 const source="a".repeat(40),main="b".repeat(40),root="c".repeat(40),mainTree="d".repeat(40),file={path:"tools/novel_sync_v6/build.cjs",mode:"100644",type:"blob",sha:"e".repeat(40)},files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+source+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],x=identity(files),body={schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"script",deploymentId:"deployment",versionNumber:3,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,allowed:["STATUS"]},g={...body,seal:digest(C(body))};
 let mode="",live=true,now=1000,heads=0,requests=0,lists=0;
 const io={now:()=>now,current:()=>live,readToken:()=>"fixture",localSource:()=>({source,root,files:[file],codeSha256:mode==="build"?"f".repeat(64):x.codeSha256,manifestSha256:x.manifestSha256}),gitRead:async p=>{
  if(p==="/git/ref/heads/main"){heads++;return {ref:"refs/heads/main",object:{type:"commit",sha:mode==="race"&&heads>1?source:main}};}
  if(p==="/git/commits/"+source)return {sha:source,tree:{sha:mode==="tree"?mainTree:root}};
  if(p==="/git/commits/"+main)return {sha:main,tree:{sha:mainTree}};
  if(p==="/git/trees/"+mainTree+"?recursive=1")return {sha:mainTree,truncated:mode==="truncated",tree:mode==="missing"?[]:[{...file,sha:mode==="changed"?source:file.sha}]};
  throw Error("unexpected fixture Git path");
 },fetch:async(url,opt)=>{requests++;if(opt.method!=="GET"||opt.redirect!=="error"||opt.headers.Authorization!=="Bearer fixture"||!url.startsWith("https://script.googleapis.com/"))throw Error("unexpected fixture request");
  if(mode==="revoke")live=false;if(mode==="expire")now+=120001;
  const u=new URL(url),selected={deploymentId:"deployment",deploymentConfig:{scriptId:"script",versionNumber:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]};
  if(u.pathname.endsWith("/deployments")){
   lists++;
   const extra={...selected,deploymentId:"extra"};
   const list=mode==="pageExtra"&&!u.searchParams.has("pageToken")?{deployments:[selected],nextPageToken:"next"}:mode==="pageExtra"?{deployments:[extra]}:mode==="rosterDrift"&&lists>1?{deployments:[selected,{deploymentId:"newhead",deploymentConfig:{scriptId:"script"}}]}:mode==="missingDeployment"?{deployments:[]}:{deployments:[selected]};
   return new Response(JSON.stringify(list),{status:200});
  }
  const r=u.pathname.endsWith("/content")?{scriptId:"script",files:mode==="head"&&!u.searchParams.has("versionNumber")?files.slice(0,3):files}:u.pathname.includes("/deployments/")?{deploymentId:"deployment",deploymentConfig:{scriptId:"script",versionNumber:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:mode==="public"?"ANYONE":"MYSELF"}}}]}:{scriptId:"script",title:"Novel_Sync_V6_PRIVATE"};
  return new Response(JSON.stringify(r),{status:200});
 }};
 const run=()=>{heads=0;lists=0;return observeW7Source(g,source,main,io);};
 const z=await run();ok("main exact and both installed sources independently read, only partial component",z.sourceAndDeploymentExact&&z.gatePassed===false&&z.productionWrites===0&&heads===2&&requests>0);
 for(const m of ["build","tree","missing","changed","truncated","head","public","race","pageExtra","rosterDrift","missingDeployment"]){mode=m;ok("W7 rejects "+m,await fails(run));}
 mode="revoke";ok("W7 mid-read revocation held",await fails(run));live=true;mode="expire";ok("W7 bounded total observation",await fails(run));
 let urlSeen=false;await w7PublicGitRead("/git/ref/heads/main",async(url,opt)=>{urlSeen=url===W7_GIT_BASE+"/git/ref/heads/main"&&opt.method==="GET"&&opt.redirect==="error"&&!opt.headers.Authorization;return new Response("{}",{status:200});});ok("Git public read uses no Google credential",urlSeen);
 ok("arbitrary Git path denied",await fails(()=>w7PublicGitRead("/issues",()=>{throw Error("unexpected");})));
 return out;
}

// Only statuses actually returned by the selected owner entrypoint may
// settle its durable remote intent. A response from a different operation
// (even a read-only one) is not evidence that the requested step finished.
function remoteStatusForOperation(op,status){
 const readHolds=["WORKSPACE_OWNER_READ_BUSY","WORKSPACE_OWNER_READ_PAUSE_REQUIRED","WORKSPACE_OWNER_READ_REVIEW_REQUIRED"];
 const statuses={
  STATUS:["WORKSPACE_OWNER_STATUS_READ_ONLY","WORKSPACE_OWNER_STATUS_REVIEW_REQUIRED"],
  W4_STEP:["WORKSPACE_OWNER_W4_BUSY","WORKSPACE_OWNER_W4_PAUSE_REQUIRED","WORKSPACE_OWNER_W4_INITIALIZING","WORKSPACE_OWNER_W4_INITIALIZED","WORKSPACE_OWNER_W4_SCOPE_REVIEW","WORKSPACE_OWNER_W4_SCENARIO_STEP","WORKSPACE_OWNER_W4_SCENARIO_RECORDED","WORKSPACE_OWNER_W4_SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED","WORKSPACE_OWNER_W4_REVIEW_REQUIRED"],
  READ_AUTHORIZE:[...readHolds,"WORKSPACE_OWNER_READ_AUTHORIZATION"],
  READ_STEP:[...readHolds,"WORKSPACE_OWNER_READ_STEP"]
 };
 return Object.hasOwn(statuses,op)&&statuses[op].includes(status);
}
function safeRemoteResult(op,r){
 const x=r?.response?.result,word=v=>typeof v==="string"&&/^[A-Z][A-Z0-9_]{0,100}$/.test(v)?v:null;
 if(r?.done!==true||r.error||!x||!word(x.status)||!remoteStatusForOperation(op,x.status)||x.liveW4Passed!==false||x.releaseAuthorized===true||x.publicationAuthorized===true||op==="STATUS"&&x.releaseAuthorized!==false||op!=="STATUS"&&(x.productionWritesAuthorized!==false||x.activated!==false||x.publicWritesEnabled===true)||op.startsWith("READ_")&&(x.sourceWrites!==0||x.releaseAuthorized!==false))return null;
 const out={status:x.status,liveW4Passed:false,releaseAuthorized:false};
 for(const k of ["installPhase","scenarioCursor","activeScenario","scenario","operation","detail","reason","providerStatus","stage","nextStage","childStatus"])if(word(x[k]))out[k]=x[k];
 for(const k of ["layoutCompleted","layoutTotal","baseCompleted","nativeCompleted","readingCompleted","triggerCount","completedScenarios","totalScenarios","unifiedQueueWitnesses","unifiedPreviewWitnesses"])if(Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<=10000)out[k]=x[k];
 for(const k of ["cooldownActive","runtimeEnabled","scheduleApproved","publicWritesEnabled"])if(typeof x[k]==="boolean")out[k]=x[k];
 if(op.startsWith("READ_")&&Number.isSafeInteger(x.cycles)&&x.cycles>=0)out.cycles=x.cycles;
 if((op==="STATUS"||op==="W4_STEP"||op.startsWith("READ_"))&&Number.isSafeInteger(x.retryAt)&&x.retryAt>=0)out.retryAt=x.retryAt;
 return out;
}
// Daily RPC is a distinct owner approval, not another preactivation operation.
// These are the actual return states of novelV6SyncNow / unified wheel.
// A response records the bounded pass, never full two-way verification.
const DAILY_RUNTIME_STATES=new Set(["UNIFIED_RUNTIME_OBSERVER_REQUIRED","UNIFIED_RUNTIME_BINDINGS_REQUIRED","UNIFIED_RUNTIME_SCOPE_REQUIRED","UNIFIED_RUNTIME_INPUT_REVIEW","UNIFIED_RUNTIME_DAY_CLOCK_REVIEW","UNIFIED_RUNTIME_RELEASE_REQUIRED","UNIFIED_RUNTIME_STATE_REVIEW","UNIFIED_RUNTIME_BUSY","UNIFIED_RUNTIME_ALLOWANCE_REVIEW","UNIFIED_RUNTIME_ALLOWANCE_OVERRUN_REVIEW","UNIFIED_RUNTIME_DAILY_ALLOWANCE","UNIFIED_RUNTIME_PACED_ALLOWANCE","UNIFIED_RUNTIME_COOLDOWN","UNIFIED_RUNTIME_BUDGET_DEFERRED","UNIFIED_RUNTIME_LEASE_CHANGED","UNIFIED_RUNTIME_RELEASE_CHANGED","UNIFIED_RUNTIME_STEP_RECORDED","UNIFIED_RUNTIME_REVIEW"]);
function safeDailySyncResult(r){
 const x=r?.response?.result,word=v=>typeof v==="string"&&/^[A-Z][A-Z0-9_]{0,99}$/.test(v),count=v=>Number.isSafeInteger(v)&&v>=0;
 if(r?.done!==true||r.error||!x||!DAILY_RUNTIME_STATES.has(x.status)||x.overall!=="PARTIAL"||x.productionWritesAuthorized!==false||x.publicationAuthorized===true||x.releaseAuthorized===true)return null;
 if(x.status==="UNIFIED_RUNTIME_STEP_RECORDED"&&(!word(x.childStatus)||x.lane!=="ADMISSION"))return null;
 const out={status:x.status,overall:"PARTIAL",completeScopeVerified:false,continuationMayBeRequired:true};
 if(word(x.childStatus))out.childStatus=x.childStatus;
 for(const k of ["retryAt","durationMs","chargedMs"])if(count(x[k]))out[k]=x[k];
 if(x.syncNow!==undefined){
  const z=x.syncNow,stages=["DISCOVERY","METADATA","ADMISSION","RECOVERY","ADMISSION_RETRY","AUTHOR","PROMOTION"];
  if(!z||z.completeScopeVerified!==false||z.continuationMayBeRequired!==true||!Array.isArray(z.stages)||z.stages.length>stages.length||z.stages.some((r,i)=>!r||!word(r.status)||!stages.includes(r.stage)||i&&stages.indexOf(r.stage)<=stages.indexOf(z.stages[i-1].stage)))return null;
  out.stages=z.stages.map(r=>{const row={stage:r.stage,status:r.status};for(const k of ["steps","admitted","promoted","preserved"])if(count(r[k]))row[k]=r[k];return row;});
 }
 return out;
}
async function remoteRun(g,op,io,daily=false){
 remoteScope(g,daily);if((daily?op!==DAILY_SYNC_OP:!Object.hasOwn(REMOTE_OPS,op))||!g.allowed.includes(op))throw Error("OBSERVER_REMOTE_OPERATION");
 const proof=await remotePreflight(g,io,daily),pin=C(g),token=io.executionToken();
 if(!token||io.current()!==true)throw Error("OBSERVER_REMOTE_TOKEN");
 // One explicit invocation, durable local intent before network. Never
 // treat a lost/failed/unfinished response as permission to resend W4.
 const record={schema:1,kind:"WORKSPACE_OWNER_REMOTE_ATTEMPT",scopeSeal:g.seal,operation:op,proof,startedAt:io.now(),status:"PENDING",releaseAuthorized:false};
 io.begin(record);
 if(io.current()!==true||C(g)!==pin)throw Error("OBSERVER_REMOTE_SCOPE");
 let result=null;
 try{
  const r=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",token,io.fetch,2*1024*1024,"POST",{function:daily?"novelV6SyncNow":REMOTE_OPS[op],parameters:[],devMode:false});
  result=daily?safeDailySyncResult(r):safeRemoteResult(op,r);
  if(io.current()!==true||C(g)!==pin||C(await remotePreflight(g,io,daily))!==C(proof))result=null;
 }catch(_){}
 const receipt={...record,status:result?"RESPONSE_RECORDED":"REMOTE_EXECUTION_UNCERTAIN_STOP",finishedAt:io.now(),result,releaseAuthorized:false};
 io.finish(receipt);return receipt;
}
// Local process-independent W4 interlock. One project key per owner
// home, independent of the scope filename, deployment or attempt directory.
// A missing result, crash or uncertain response deliberately leaves the
// interlock in place. STATUS remains available for investigation.
function exclusiveRemoteBytes(file,bytes){
 if(!Buffer.isBuffer(bytes))throw Error("OBSERVER_REMOTE_RECEIPT");
 const fd=fs.openSync(file,"wx",0o600);
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 if(!fs.readFileSync(file).equals(bytes))throw Error("OBSERVER_REMOTE_RECEIPT");
}
function exclusiveRemoteFile(file,body){
 const text=JSON.stringify(body,null,2)+"\n";
 exclusiveRemoteBytes(file,Buffer.from(text,"utf8"));
 return text;
}
// Run the existing paused acceptance and private-read operations in a
// bounded owner session. Each call still uses remoteRun's durable intent,
// exact executable pin and independent completion. No new GAS operation,
// authority, retry of uncertain execution, or production mutation.
async function runPredeploymentBatch(g,mode,io,limit=128){
 remoteScope(g);
 const needed=mode==="W4"?["W4_STEP"]:mode==="READ"?["READ_AUTHORIZE","READ_STEP"]:mode==="ALL"?["W4_STEP","READ_AUTHORIZE","READ_STEP"]:null;
 if(!needed||!needed.every(k=>g.allowed.includes(k))||!Number.isSafeInteger(limit)||limit<1||limit>512||typeof io.run!=="function"||typeof io.current!=="function")throw Error("OBSERVER_PREDEPLOYMENT_SCOPE");
 const pin=C(g),current=()=>io.current()===true&&C(g)===pin,results=[];
 let phase=mode==="READ"?"READ_AUTHORIZE":"W4_STEP",last=null,repeat=0,cycle=null;
 const finish=(status)=>({status,phase,attempts:results.length,last,completedW4:phase!=="W4_STEP"&&mode!=="READ",privateReadCycleCompleted:status==="PREDEPLOYMENT_OPERATIONS_COMPLETE"&&mode!=="W4",gatePassed:false,releaseAuthorized:false});
 const blocked=x=>[x.operation,x.detail,x.reason,x.providerStatus,x.childStatus].filter(Boolean).some(v=>/(?:_BUSY|_REQUIRED|_REVIEW|_DEFERRED|_COOLDOWN|_UNCERTAIN|_FAILED|_HOLD|_HELD|_ERROR|_QUOTA|_DENIED)$/.test(v));
 for(let i=0;i<limit;i++){
  if(!current())return finish("PREDEPLOYMENT_SCOPE_CHANGED");
  const receipt=await io.run(phase,i);
  if(!current()||receipt?.status!=="RESPONSE_RECORDED"||receipt.operation!==phase||receipt.scopeSeal!==g.seal||receipt.releaseAuthorized!==false||!receipt.result||receipt.result.releaseAuthorized!==false||receipt.result.liveW4Passed!==false||!remoteStatusForOperation(phase,receipt.result.status))return finish("PREDEPLOYMENT_UNCERTAIN_STOP");
  const x=receipt.result,prior=last;last=x;results.push(phase);
  if(phase==="W4_STEP"){
   if(x.status==="WORKSPACE_OWNER_W4_SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED"){
    if(x.completedScenarios!==x.totalScenarios||!Number.isSafeInteger(x.totalScenarios)||x.totalScenarios<1)return finish("PREDEPLOYMENT_REVIEW_REQUIRED");
    if(mode==="W4"){phase="W4_FINISHED";return finish("PREDEPLOYMENT_OPERATIONS_COMPLETE");}
    phase="READ_AUTHORIZE";repeat=0;continue;
   }
   if(!["WORKSPACE_OWNER_W4_INITIALIZING","WORKSPACE_OWNER_W4_INITIALIZED","WORKSPACE_OWNER_W4_SCENARIO_STEP","WORKSPACE_OWNER_W4_SCENARIO_RECORDED"].includes(x.status)||blocked(x))return finish("PREDEPLOYMENT_REVIEW_REQUIRED");
  }else if(phase==="READ_AUTHORIZE"){
   if(x.status!=="WORKSPACE_OWNER_READ_AUTHORIZATION"||!["WORKSPACE_PREACTIVATION_READ_APPROVED","WORKSPACE_PREACTIVATION_READ_ALREADY_APPROVED"].includes(x.operation))return finish("PREDEPLOYMENT_REVIEW_REQUIRED");
   phase="READ_STEP";repeat=0;continue;
  }else{
   if(x.status!=="WORKSPACE_OWNER_READ_STEP"||x.operation!=="WORKSPACE_COORDINATOR_STEP_RECORDED"||blocked(x)||!Number.isSafeInteger(x.cycles)||x.cycles<0||x.retryAt>io.now())return finish("PREDEPLOYMENT_REVIEW_REQUIRED");
   if(cycle===null)cycle=x.cycles;
   else if(x.cycles<cycle)return finish("PREDEPLOYMENT_REVIEW_REQUIRED");
   if(x.cycles>cycle||x.stage==="DISPATCH_PREVIEW"&&x.nextStage==="USER"){phase="READ_FINISHED";return finish("PREDEPLOYMENT_OPERATIONS_COMPLETE");}
  }
  repeat=C(prior)===C(x)?repeat+1:0;
  // Some child steps advance private cursors without changing their public
  // summary. Bound repeated identical responses; do not reset their state.
  if(repeat>=15)return finish("PREDEPLOYMENT_PROGRESS_REVIEW_REQUIRED");
 }
 return finish("PREDEPLOYMENT_BATCH_LIMIT_REACHED");
}

function createRemoteInterlock(root,scriptId){
 if(!id(scriptId))throw Error("OBSERVER_REMOTE_SCOPE");
 if(!fs.existsSync(root)){try{fs.mkdirSync(root,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}}
 const st=fs.lstatSync(root);
 if(!st.isDirectory()||st.isSymbolicLink()||(process.platform!=="win32"&&(st.mode&0o077)!==0))throw Error("OBSERVER_REMOTE_INTERLOCK_PRIVATE_DIR");
 const real=fs.realpathSync(root),repo=fs.realpathSync(path.join(__dirname,"../.."));
 if(real===repo||real.startsWith(repo+path.sep))throw Error("OBSERVER_REMOTE_INTERLOCK_PRIVATE_DIR");
 const file=path.join(real,"W4_"+digest(scriptId)+".pending.json");
 let own=null;
 return {
  begin(record){
   if(own!==null||(!Object.hasOwn(REMOTE_OPS,record.operation)&&record.operation!==DAILY_SYNC_OP)||record.operation==="STATUS"||record.status!=="PENDING")throw Error("OBSERVER_REMOTE_INTERLOCK_STATE");
   try{own=exclusiveRemoteFile(file,record);}catch(e){if(e.code==="EEXIST")throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");throw e;}
  },
  reserveW5(scope,ticket,startedAt){
   // Share the existing per-project latch with W4/private-read commands.
   // No W5 result automatically releases it, even successful receive-pack.
   const {seal,...b}=scope||{},d=scope?.dispatchScope,g=remoteScope(scope?.executable);
   if(own!==null||!scope||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_W5_EXECUTABLE_V1"||scope.ownerApproved!==true||Object.keys(b).sort().join(",")!=="dispatchScope,executable,kind,ownerApproved,schema"||digest(C(b))!==seal||!dispatchCore.valid(S,digest,d)||d.writerId!==scriptId||g.scriptId!==scriptId||d.sourceSha256!==g.codeSha256||ticket?.seal!==d.ticketSeal||ticket?.operationSeal!==d.operationSeal||ticket?.writerId!==scriptId||!Number.isSafeInteger(startedAt)||startedAt<ticket.issuedAt||startedAt>=d.expiresAt)throw Error("OBSERVER_W5_PROJECT_INTERLOCK_SCOPE");
   const row={schema:1,kind:"W5_OWNER_PROJECT_INTERLOCK_V1",operation:"W5_DISPATCH",status:"PENDING",scopeSeal:seal,operationSeal:d.operationSeal,ticketSeal:d.ticketSeal,writerId:scriptId,startedAt,releaseAuthorized:false};
   try{own=exclusiveRemoteFile(file,row);}catch(e){if(e.code==="EEXIST")throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");throw e;}
   if(process.platform!=="win32"){const fd=fs.openSync(real,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
   if(fs.readFileSync(file,"utf8")!==own)throw Error("OBSERVER_REMOTE_INTERLOCK_CHANGED");
  },
  finish(receipt){
   if(own===null||fs.readFileSync(file,"utf8")!==own||["W5_DISPATCH","OWNER_READ_REVIEW"].includes(JSON.parse(own).operation))throw Error("OBSERVER_REMOTE_INTERLOCK_CHANGED");
   const start=JSON.parse(own);
   if(receipt.operation!==start.operation||receipt.scopeSeal!==start.scopeSeal||receipt.startedAt!==start.startedAt||C(receipt.proof)!==C(start.proof))throw Error("OBSERVER_REMOTE_INTERLOCK_CHANGED");
   if(receipt.status==="RESPONSE_RECORDED"&&(start.operation===DAILY_SYNC_OP?DAILY_RUNTIME_STATES.has(receipt.result?.status)&&receipt.result.overall==="PARTIAL"&&receipt.result.completeScopeVerified===false&&receipt.result.continuationMayBeRequired===true:receipt.result?.liveW4Passed===false&&receipt.result?.releaseAuthorized===false&&remoteStatusForOperation(start.operation,receipt.result.status))){fs.unlinkSync(file);own=null;}
  },
  reserveReview(scopeSeal,kind,startedAt){
   if(own!==null||!sha256(scopeSeal)||!["PREACTIVATION","PHASE_RECEIPTS","PRINCIPAL","W4_ARTIFACT","W4_SET","ROSTER","LEGACY_COVERAGE","W4_QUEUE_HISTORY","W4_QUEUE_HISTORY_REVIEW","LEGACY_INDEX_LOCATOR","LEGACY_CAPTURE_WITNESS","LEGACY_RETAINED_WITNESS","LEGACY_RETAINED_SWEEP","LEGACY_NATIVE_ARCHIVE","LEGACY_NATIVE_SWEEP","PHASE_HISTORY"].includes(kind)||!Number.isSafeInteger(startedAt)||startedAt<0)throw Error("OBSERVER_REVIEW_INTERLOCK_SCOPE");
   const row={schema:1,kind:"WORKSPACE_OWNER_READ_REVIEW_INTERLOCK_V1",operation:"OWNER_READ_REVIEW",reviewKind:kind,scopeSeal,writerId:scriptId,startedAt,status:"PENDING",releaseAuthorized:false};
   try{own=exclusiveRemoteFile(file,row);}catch(e){if(e.code==="EEXIST")throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");throw e;}
   if(process.platform!=="win32"){const fd=fs.openSync(real,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
   if(fs.readFileSync(file,"utf8")!==own)throw Error("OBSERVER_REMOTE_INTERLOCK_CHANGED");
  },
  reviewCurrent:()=>{try{return own!==null&&JSON.parse(own).operation==="OWNER_READ_REVIEW"&&fs.readFileSync(file,"utf8")===own;}catch(_){return false;}},
  finishReview(scopeSeal,kind,result,receiptReadback){
   if(own===null||fs.readFileSync(file,"utf8")!==own||receiptReadback!==true)throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");
   const row=JSON.parse(own);
   if(row.operation!=="OWNER_READ_REVIEW"||row.scopeSeal!==scopeSeal||row.reviewKind!==kind||!result||result.scopeSeal!==scopeSeal||result.gatePassed!==false||result.releaseAuthorized!==false)throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");
   // A completed partial observation may release the local lock only if
   // no scripts.run was ambiguous. Do not clear on cancellation, crash,
   // uncertain RPC, missing receipt, or an altered latch.
   if(kind==="PREACTIVATION"&&result.rpcUncertain!==false||kind==="ROSTER"&&result.holds?.some(x=>["CURRENT_PRINCIPAL_OBSERVATION_REQUIRED","CURRENT_PRINCIPAL_PREVIOUS_RPC_UNCERTAIN"].includes(x.reason)))return false;
   const expected={PREACTIVATION:"WORKSPACE_OWNER_PREACTIVATION_REVIEW_V1",PHASE_RECEIPTS:"WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_V1",PRINCIPAL:"OWNER_PRINCIPAL_COMPONENT_OBSERVED",W4_ARTIFACT:"OWNER_W4_ARTIFACT_COMPONENT_OBSERVED",W4_SET:"WORKSPACE_OWNER_W4_TRANSPORT_SET_V1",ROSTER:"WORKSPACE_OWNER_WRITER_ROSTER_COMPONENTS_V1",LEGACY_COVERAGE:"WORKSPACE_OWNER_LEGACY_COVERAGE_REVIEW_V1",W4_QUEUE_HISTORY:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_COMPONENT_V1",W4_QUEUE_HISTORY_REVIEW:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_REVIEW_V1",LEGACY_INDEX_LOCATOR:"WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_REVIEW_V1",LEGACY_CAPTURE_WITNESS:"WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1",LEGACY_RETAINED_WITNESS:"WORKSPACE_OWNER_LEGACY_RETAINED_WITNESS_REVIEW_V1",LEGACY_RETAINED_SWEEP:"WORKSPACE_OWNER_LEGACY_RETAINED_SWEEP_REVIEW_V1",LEGACY_NATIVE_ARCHIVE:"WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_REVIEW_V1",LEGACY_NATIVE_SWEEP:"WORKSPACE_OWNER_LEGACY_NATIVE_SWEEP_REVIEW_V1",PHASE_HISTORY:"WORKSPACE_OWNER_PHASE_HISTORY_REVIEW_V1"}[kind];
   if((kind==="PRINCIPAL"||kind==="W4_ARTIFACT"?result.status:result.kind)!==expected)throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");
   if(["LEGACY_INDEX_LOCATOR","LEGACY_RETAINED_WITNESS","LEGACY_RETAINED_SWEEP"].includes(kind)&&result.checkpointStable!==true){
    const {seal:stopSeal,...body}=result;
    if(result.checkpointStable!==false||result.providerStopped!==true||result.batchPlan!==null||result.sourceContentsRead!==false||result.providerHistoryVerified!==false||result.livePointerVerified!==false||result.originalVersionHistoryVerified!==false||!Array.isArray(result.holds)||!result.holds.includes("LEGACY_LOCATOR_PROVIDER_STOP")||!result.holds.includes("LEGACY_LOCATOR_CHECKPOINT_RECHECK_REQUIRED")||!sha256(stopSeal)||digest(C(body))!==stopSeal)throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");
   }
   if(kind==="LEGACY_COVERAGE"&&result.checkpointStable!==true){const {seal:stopSeal,...body}=result;if(result.checkpointStable!==false||result.providerStopped!==true||result.coverage!==null||result.providerHistoryReobserved!==false||result.livePointerVerified!==false||result.originalVersionHistoryVerified!==false||!Array.isArray(result.holds)||!result.holds.includes("LEGACY_BATCH_PROVIDER_STOP")||!result.holds.includes("LEGACY_BATCH_CHECKPOINT_RECHECK_REQUIRED")||!sha256(stopSeal)||digest(C(body))!==stopSeal)throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");}
   if(kind==="LEGACY_NATIVE_SWEEP"){const {seal,...body}=result;if(!sha256(seal)||digest(C(body))!==seal||result.sourceContentsRead!==false||result.providerHistoryVerified!==false||result.livePointerVerified!==false||result.originalVersionHistoryVerified!==false||result.checkpointStable!==true&&(result.checkpointStable!==false||result.providerStopped!==true||result.coverage!==null||result.complete!==false||!result.holds?.includes("LEGACY_NATIVE_SWEEP_PROVIDER_STOP")||!result.holds?.includes("LEGACY_NATIVE_SWEEP_CHECKPOINT_RECHECK_REQUIRED")))throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");}
   fs.unlinkSync(file);own=null;
   if(process.platform!=="win32"){const fd=fs.openSync(real,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
   return true;
  },
  held:()=>fs.existsSync(file),
  w5Current:()=>{try{return own!==null&&JSON.parse(own).operation==="W5_DISPATCH"&&fs.readFileSync(file,"utf8")===own;}catch(_){return false;}}
 };
}
function remoteInterlockTests(){
 const os=require("node:os"),root=fs.mkdtempSync(path.join(os.tmpdir(),"novel-v6-remote-test-")),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}};
 try{
  const rec={operation:"W4_STEP",status:"PENDING",scopeSeal:"scope",startedAt:1,proof:{versionNumber:3}},success={...rec,status:"RESPONSE_RECORDED",result:{status:"WORKSPACE_OWNER_W4_SCENARIO_STEP",liveW4Passed:false,releaseAuthorized:false}};
  const a=createRemoteInterlock(root,"fixture"),b=createRemoteInterlock(root,"fixture");
  a.begin(rec);ok("same project blocks second process before network",b.held()&&fails(()=>b.begin(rec)));
  ok("changed result cannot clear latch",fails(()=>a.finish({...success,scopeSeal:"different"}))&&a.held());
  a.finish({...success,result:{...success.result,status:"WORKSPACE_OWNER_STATUS_READ_ONLY"}});ok("different operation response does not release latch",a.held());
  a.finish(success);ok("confirmed response permits next explicit step",!b.held());b.begin({...rec,startedAt:2});
  b.finish({...rec,startedAt:2,status:"REMOTE_EXECUTION_UNCERTAIN_STOP",result:null});ok("uncertain response stays latched across process restart",createRemoteInterlock(root,"fixture").held()&&fails(()=>createRemoteInterlock(root,"fixture").begin(rec)));
  const other=createRemoteInterlock(root,"different");ok("separate script has independent latch",!other.held());const read={...rec,operation:"READ_STEP"};other.begin(read);ok("private scan and W4 share existing project interlock",fails(()=>createRemoteInterlock(root,"different").begin(rec)));other.finish({...success,operation:"READ_STEP",result:{...success.result,status:"WORKSPACE_OWNER_READ_STEP"}});ok("confirmed scan response releases same interlock",!other.held());
  const daily=createRemoteInterlock(root,"daily"),dailyPeer=createRemoteInterlock(root,"daily"),dr={...rec,operation:DAILY_SYNC_OP},done={...dr,status:"RESPONSE_RECORDED",result:{status:"UNIFIED_RUNTIME_STEP_RECORDED",overall:"PARTIAL",completeScopeVerified:false,continuationMayBeRequired:true}};
  daily.begin(dr);ok("daily shares canonical per-project latch with W4",dailyPeer.held()&&fails(()=>dailyPeer.begin(rec)));
  daily.finish({...done,result:{...done.result,completeScopeVerified:true}});ok("false full-sync result cannot release daily latch",dailyPeer.held());
  daily.finish(done);ok("recorded bounded daily response releases latch",!dailyPeer.held());
  dailyPeer.begin(dr);dailyPeer.finish({...dr,status:"REMOTE_EXECUTION_UNCERTAIN_STOP",result:null});ok("lost daily response remains latched across process restart",createRemoteInterlock(root,"daily").held());
  const z=createRemoteInterlock(root,"review"),peer=createRemoteInterlock(root,"review"),h=digest("scope"),result={kind:"WORKSPACE_OWNER_PREACTIVATION_REVIEW_V1",scopeSeal:h,rpcUncertain:false,gatePassed:false,releaseAuthorized:false};
  z.reserveReview(h,"PREACTIVATION",1);
  ok("read review holds the same canonical writer latch as mutation",z.reviewCurrent()&&peer.held()&&fails(()=>peer.begin(rec))&&fails(()=>peer.reserveReview(h,"PHASE_RECEIPTS",2)));
  ok("mutating response and wrong result cannot release read review",fails(()=>z.finish(success))&&fails(()=>z.finishReview(digest("wrong"),"PREACTIVATION",result,true))&&z.reviewCurrent());
  ok("unread or uncertain result retains durable latch",fails(()=>z.finishReview(h,"PREACTIVATION",result,false))&&z.finishReview(h,"PREACTIVATION",{...result,rpcUncertain:true},true)===false&&peer.held());
  ok("confirmed readback with no uncertain RPC releases lock",z.finishReview(h,"PREACTIVATION",result,true)&&!peer.held());
  peer.reserveReview(h,"PHASE_RECEIPTS",2);ok("independent receipt review shares lock after restart",peer.reviewCurrent()&&fails(()=>z.reserveReview(h,"PREACTIVATION",3)));
  const file=path.join(root,"W4_"+digest("review")+".pending.json");fs.appendFileSync(file," ");
  ok("altered local interlock cannot be cleared",!peer.reviewCurrent()&&fails(()=>peer.finishReview(h,"PHASE_RECEIPTS",{kind:"WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_V1",scopeSeal:h,gatePassed:false,releaseAuthorized:false},true)));
  if(process.platform!=="win32"){fs.chmodSync(root,0o755);ok("insecure directory denied",fails(()=>createRemoteInterlock(root,"fixture")));fs.chmodSync(root,0o700);}
  return out;
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
async function predeploymentBatchTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},H="a".repeat(64),b={schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"script",deploymentId:"deployment",versionNumber:1,codeSha256:H,fileSetSha256:H,allowed:Object.keys(REMOTE_OPS)},g={...b,seal:digest(C(b))};
 const W=(status,extra={})=>({status:"WORKSPACE_OWNER_W4_"+status,...extra}),R=(operation,extra={})=>({status:"WORKSPACE_OWNER_READ_STEP",operation,...extra}),A={status:"WORKSPACE_OWNER_READ_AUTHORIZATION",operation:"WORKSPACE_PREACTIVATION_READ_ALREADY_APPROVED"},finished=W("SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED",{completedScenarios:14,totalScenarios:14});
 const run=async(mode,steps,limit=128)=>{let n=0;const seen=[];const z=await runPredeploymentBatch(g,mode,{current:()=>true,now:()=>1000,run:async op=>{seen.push(op);const x=steps[n++];return {status:x?"RESPONSE_RECORDED":"REMOTE_EXECUTION_UNCERTAIN_STOP",scopeSeal:g.seal,operation:op,releaseAuthorized:false,result:x?{...x,releaseAuthorized:false,liveW4Passed:false}:null};}},limit);return {z,seen};};
 let x=await run("ALL",[W("INITIALIZING",{operation:"WORKSPACE_INITIALIZE_PROGRESS"}),W("SCENARIO_RECORDED",{completedScenarios:1}),finished,A,R("WORKSPACE_COORDINATOR_STEP_RECORDED",{cycles:0,stage:"USER",nextStage:"SHARED"}),R("WORKSPACE_COORDINATOR_STEP_RECORDED",{cycles:1,stage:"DISPATCH_PREVIEW",nextStage:"USER"})]);
 ok("one session runs existing W4 then private-read cycle without claiming gate pass",x.z.status==="PREDEPLOYMENT_OPERATIONS_COMPLETE"&&x.z.completedW4&&x.z.privateReadCycleCompleted&&!x.z.gatePassed&&x.seen.join(",")==="W4_STEP,W4_STEP,W4_STEP,READ_AUTHORIZE,READ_STEP,READ_STEP");
 x=await run("W4",[finished]);ok("W4-only stops at actual terminal scenario count",x.z.status==="PREDEPLOYMENT_OPERATIONS_COMPLETE"&&x.z.completedW4&&!x.z.privateReadCycleCompleted&&x.seen.length===1);
 x=await run("W4",[W("SCENARIO_STEP",{operation:"WORKSPACE_FIXTURE_PRIVATE_SETUP_REQUIRED"})]);ok("real setup blocker stops immediately",x.z.status==="PREDEPLOYMENT_REVIEW_REQUIRED"&&x.seen.length===1);
 x=await run("W4",[W("SCENARIO_STEP"),null,finished]);ok("uncertain execution never retries",x.z.status==="PREDEPLOYMENT_UNCERTAIN_STOP"&&x.seen.length===2);
 x=await run("W4",Array.from({length:30},()=>W("SCENARIO_STEP")));ok("bounded stall stops without changing remote cursor",x.z.status==="PREDEPLOYMENT_PROGRESS_REVIEW_REQUIRED"&&x.seen.length===16);
 x=await run("W4",[W("SCENARIO_STEP"),finished],1);ok("explicit session limit does not claim completion",x.z.status==="PREDEPLOYMENT_BATCH_LIMIT_REACHED"&&x.seen.length===1&&!x.z.completedW4);
 x=await run("READ",[A,R("WORKSPACE_COORDINATOR_CHILD_HELD",{cycles:2})]);ok("private inventory hold stops",x.z.status==="PREDEPLOYMENT_REVIEW_REQUIRED"&&x.seen.length===2);
 x=await run("READ",[A,R("WORKSPACE_COORDINATOR_STEP_RECORDED",{cycles:2,retryAt:1001})]);ok("no automatic busy loop during provider cooldown",x.z.status==="PREDEPLOYMENT_REVIEW_REQUIRED");
 x=await run("W4",[W("SCENARIO_RUNS_FINISHED_REVIEW_REQUIRED",{completedScenarios:13,totalScenarios:14})]);ok("incomplete terminal cannot claim W4 runs complete",x.z.status==="PREDEPLOYMENT_REVIEW_REQUIRED");
 return out;
}

async function remoteTests(){
 const {identity}=require("./upgrade_isolated.cjs"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}};
 const files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],x=identity(files),body={schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"script",deploymentId:"deployment",versionNumber:3,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,allowed:["STATUS","W4_STEP"]},g={...body,seal:digest(C(body))};
 let calls=0,posts=0,begun=0,finished=0,mode="",active=true,last;
 const io={current:()=>active,readToken:()=>"observer",executionToken:()=>"execute",now:()=>1000,begin:()=>{begun++;if(mode==="disk")throw Error("disk");},finish:r=>{finished++;last=r;},fetch:async(url,opt)=>{
  calls++;const u=new URL(url);if(u.origin!=="https://script.googleapis.com"||opt.redirect!=="error")throw Error("bad origin");
  let b={};if(opt.method==="POST"){posts++;if(opt.headers.Authorization!=="Bearer execute"||u.pathname!=="/v1/scripts/deployment:run"||!begun||JSON.parse(opt.body).devMode!==false)throw Error("wrong execution");
   if(mode==="lost")throw Error("network");
   const request=JSON.parse(opt.body),readOp=["novelV6WorkspaceOwnerAuthorizeRead","novelV6WorkspaceOwnerReadStep"].includes(request.function);
   if(readOp&&mode!=="read")throw Error("unexpected read execution");
   if(request.function==="novelV6SyncNow"){
    if(request.parameters.length||!["daily","dailyHold","dailyWrong","dailyLost","dailyChanged"].includes(mode))throw Error("unexpected daily call");
    if(mode==="dailyLost")throw Error("network");
    if(mode==="dailyChanged")active=false;
    b={done:true,response:{result:mode==="dailyWrong"?{status:"WORKSPACE_OWNER_STATUS_READ_ONLY",overall:"PARTIAL",productionWritesAuthorized:false}:mode==="dailyHold"?{status:"UNIFIED_RUNTIME_OBSERVER_REQUIRED",overall:"PARTIAL",productionWritesAuthorized:false}:{status:"UNIFIED_RUNTIME_STEP_RECORDED",overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,lane:"ADMISSION",childStatus:"UNIFIED_SYNC_NOW_PROGRESS_RECORDED",syncNow:{stages:[{stage:"DISCOVERY",status:"NO_CHANGE",privateField:"private secret"},{stage:"AUTHOR",status:"AUTHOR_WORK_STEP_RECORDED",steps:2}],completeScopeVerified:false,continuationMayBeRequired:true},privateField:"private secret"}}};
   }
   else if(readOp)b={done:true,response:{result:{status:request.function.endsWith("AuthorizeRead")?"WORKSPACE_OWNER_READ_AUTHORIZATION":"WORKSPACE_OWNER_READ_STEP",sourceWrites:0,liveW4Passed:false,releaseAuthorized:false,productionWritesAuthorized:false,activated:false,stage:"USER",nextStage:"PAIR",childStatus:"INVENTORY_PAGE_COMMITTED",cycles:2,privateField:"private secret"}}};
   else b=mode==="unfinished"?{done:false}:mode==="error"?{done:true,error:{message:"private secret"}}:{done:true,response:{result:{status:"WORKSPACE_OWNER_W4_SCENARIO_STEP",liveW4Passed:false,productionWritesAuthorized:false,activated:false,privateField:"private secret",scenario:"LITERAL"}}};
  }else{if(opt.headers.Authorization!=="Bearer observer")throw Error("wrong observer");if(u.pathname.endsWith("/content")){if(u.searchParams.get("versionNumber")!=="3")throw Error("version");b={scriptId:"script",files:mode==="source"?files.slice(0,3):files};}
   else if(u.pathname.includes("/deployments/"))b={deploymentId:"deployment",deploymentConfig:{scriptId:"script",versionNumber:mode==="version"?4:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:mode==="public"?"ANYONE":"MYSELF"}}}]};
   else b={scriptId:"script",title:"Novel_Sync_V6_PRIVATE"};
  }return new Response(JSON.stringify(b),{status:200});
 }};
 let r=await remoteRun(g,"W4_STEP",io);ok("exact owner deployment and pinned version execute once with separate tokens",posts===1&&begun===1&&finished===1&&r.status==="RESPONSE_RECORDED"&&r.result.scenario==="LITERAL"&&!JSON.stringify(r).includes("private secret"));
 for(const m of ["public","version","source","disk"]){mode=m;const n=posts;ok(m+" blocks send",await fails(()=>remoteRun(g,"W4_STEP",io))&&posts===n);}
 for(const m of ["lost","unfinished","error"]){mode=m;const n=posts;r=await remoteRun(g,"W4_STEP",io);ok(m+" stops without retry and redacts error",posts===n+1&&r.status==="REMOTE_EXECUTION_UNCERTAIN_STOP"&&r.result===null);}
 mode="";const n=calls;ok("arbitrary operation and tampered scope denied before network",await fails(()=>remoteRun(g,"deleteAll",io))&&await fails(()=>remoteRun({...g,ownerApproved:false},"W4_STEP",io))&&calls===n);
 const oldCalls=calls;ok("old scope cannot execute new private read",await fails(()=>remoteRun(g,"READ_STEP",io))&&calls===oldCalls);
 const rb={...body,allowed:[...body.allowed,"READ_AUTHORIZE","READ_STEP"]},rg={...rb,seal:digest(C(rb))};mode="read";
 r=await remoteRun(rg,"READ_AUTHORIZE",io);ok("explicit new scope invokes parameterless read authorization",r.status==="RESPONSE_RECORDED"&&r.result.status==="WORKSPACE_OWNER_READ_AUTHORIZATION");
 r=await remoteRun(rg,"READ_STEP",io);ok("actual read step response sanitized with progress",r.status==="RESPONSE_RECORDED"&&r.result.stage==="USER"&&r.result.nextStage==="PAIR"&&r.result.cycles===2&&!JSON.stringify(r).includes("private secret"));mode="";
 ok("read results reject accidental source writes",safeRemoteResult("READ_STEP",{done:true,response:{result:{status:"WORKSPACE_OWNER_READ_STEP",liveW4Passed:false,releaseAuthorized:false,productionWritesAuthorized:false,activated:false,sourceWrites:1}}})===null);
 const w4={status:"WORKSPACE_OWNER_W4_SCENARIO_STEP",liveW4Passed:false,productionWritesAuthorized:false,activated:false},read={status:"WORKSPACE_OWNER_READ_STEP",liveW4Passed:false,productionWritesAuthorized:false,activated:false,sourceWrites:0,releaseAuthorized:false},wrap=result=>({done:true,response:{result}});
 const deferred=safeRemoteResult("W4_STEP",wrap({...w4,status:"WORKSPACE_OWNER_W4_INITIALIZING",providerStatus:"FETCH_DOCS_READ",retryAt:3601000,raw:"private detail"}));
 ok("W4 preserves the bounded deadline and operation only",deferred.retryAt===3601000&&deferred.providerStatus==="FETCH_DOCS_READ"&&!Object.hasOwn(deferred,"raw"));
 const timer={status:"WORKSPACE_OWNER_STATUS_READ_ONLY",liveW4Passed:false,releaseAuthorized:false,cooldownActive:true,stage:"W4_BOOTSTRAP"};
 ok("status preserves only a numeric retry time",safeRemoteResult("STATUS",wrap({...timer,retryAt:3601000})).retryAt===3601000&&safeRemoteResult("STATUS",wrap({...timer,retryAt:"private"})).retryAt===undefined);
 ok("W4 cannot settle with another owner operation result",safeRemoteResult("W4_STEP",wrap(read))===null);
 ok("read authorization and read step successes are distinct",safeRemoteResult("READ_AUTHORIZE",wrap(read))===null&&safeRemoteResult("READ_STEP",wrap({...read,status:"WORKSPACE_OWNER_READ_AUTHORIZATION"}))===null);
 ok("explicit common read holds are valid for either read operation",["READ_STEP","READ_AUTHORIZE"].every(op=>safeRemoteResult(op,wrap({...read,status:"WORKSPACE_OWNER_READ_BUSY"}))!==null));
 ok("unknown owner status cannot settle remote intent",safeRemoteResult("W4_STEP",wrap({...w4,status:"WORKSPACE_OWNER_W4_UNKNOWN"}))===null);
 ok("unexpected release or publication is not silently redacted",["releaseAuthorized","publicationAuthorized","publicWritesEnabled"].every(k=>safeRemoteResult("W4_STEP",wrap({...w4,[k]:true}))===null));
 ok("status only projects safe fields",safeRemoteResult("STATUS",{done:true,response:{result:{status:"WORKSPACE_OWNER_STATUS_READ_ONLY",liveW4Passed:false,releaseAuthorized:false,layoutCompleted:3,secret:"secret"}}}).layoutCompleted===3);
 const dailyBody={...body,kind:DAILY_SCOPE_KIND,allowed:[DAILY_SYNC_OP]},daily={...dailyBody,seal:digest(C(dailyBody))};
 let before=calls;
 ok("daily scope and preactivation scope are mutually exclusive",await fails(()=>remoteRun(daily,"W4_STEP",io))&&await fails(()=>remoteRun(g,DAILY_SYNC_OP,io,true))&&await fails(()=>remoteRun(daily,"STATUS",io,true))&&calls===before);
 mode="daily";let priorPosts=posts;r=await remoteRun(daily,DAILY_SYNC_OP,io,true);
 ok("daily invokes exact parameterless pinned function once and reports partial",posts===priorPosts+1&&r.result?.childStatus==="UNIFIED_SYNC_NOW_PROGRESS_RECORDED"&&r.result.stages[1].steps===2&&r.result.completeScopeVerified===false&&!JSON.stringify(r).includes("private secret"));
 mode="dailyHold";r=await remoteRun(daily,DAILY_SYNC_OP,io,true);ok("inactive owner gate reported honestly",r.result?.status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED"&&r.result.completeScopeVerified===false);
 for(const m of ["dailyWrong","dailyLost","dailyChanged"]){mode=m;priorPosts=posts;r=await remoteRun(daily,DAILY_SYNC_OP,io,true);ok(m+" retains uncertainty without replay",posts===priorPosts+1&&r.status==="REMOTE_EXECUTION_UNCERTAIN_STOP"&&r.result===null);active=true;}
 mode="public";priorPosts=posts;ok("daily cannot invoke public deployment",await fails(()=>remoteRun(daily,DAILY_SYNC_OP,io,true))&&posts===priorPosts);
 ok("daily rejects claimed scope completion and foreign operation",safeDailySyncResult(wrap({status:"UNIFIED_RUNTIME_STEP_RECORDED",overall:"COMPLETE",productionWritesAuthorized:false}))===null&&safeDailySyncResult(wrap(w4))===null);

 return out;
}

// Independent read-only current-principal probe. Explicit separate scope:
// never extend the ordinary executable allowlist to a migration operation.
async function observePrincipal(scope,io,sharedChallenge=null){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),time=x=>Number.isSafeInteger(x)&&x>=0;
 const {seal,...body}=scope||{};
 if(!scope||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_PRINCIPAL_SCOPE_V1"||scope.ownerApproved!==true||!H(scope.principalSha256)||!H(seal)||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","executable","principalSha256"].sort())||digest(C(body))!==seal)throw Error("OBSERVER_PRINCIPAL_SCOPE");
 const g=remoteScope(scope.executable),pin=C(scope),start=io.now(),current=()=>io.current()===true&&C(scope)===pin;
 if(!time(start)||!current())throw Error("OBSERVER_PRINCIPAL_SCOPE");
 const challenge=sharedChallenge===null?crypto.randomBytes(32).toString("hex"):sharedChallenge;
 if(!H(challenge))throw Error("OBSERVER_PRINCIPAL_CHALLENGE");
 const proof=await remotePreflight(g,{...io,current});
 const token=io.executionToken(),sent=io.now();if(!current()||!time(sent)||sent<start||sent-start>=120000)throw Error("OBSERVER_PRINCIPAL_REVOKED");
 const response=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",token,io.fetch,262144,"POST",{function:"novelV6WorkspaceOwnerPrincipalProbe",parameters:[challenge],devMode:false},120000-(sent-start));
 const r=response?.response?.result;
 if(response?.done!==true||response.error||r?.status!=="WORKSPACE_OWNER_PRINCIPAL_COMPONENT"||r.releaseAuthorized!==false||r.gatePassed!==false||C(Object.keys(r).sort())!==C(["status","observation","releaseAuthorized","gatePassed"].sort()))throw Error("OBSERVER_PRINCIPAL_UNAVAILABLE");
 const x=r.observation,now=io.now();
 if(!x||x.schema!==1||x.kind!=="WORKSPACE_LOCAL_PRINCIPAL_OBSERVATION_V1"||x.writerId!==g.scriptId||x.principalSha256!==scope.principalSha256||x.challenge!==challenge||x.coverage!=="CURRENT_PROJECT_AND_PRINCIPAL_ONLY"||x.pendingPreservation!=="NOT_OBSERVED"||x.releaseAuthorized!==false||!H(x.scriptPropertiesSha256)||!H(x.userPropertiesSha256)||!H(x.seal)||!time(x.startedAt)||!time(x.observedAt)||!time(now)||x.startedAt<start||x.observedAt<x.startedAt||x.observedAt>now||now-start>120000||!Array.isArray(x.triggers)||x.triggers.length>128||new Set(x.triggers.map(t=>t.id)).size!==x.triggers.length||x.triggers.some(t=>!id(t.id)||typeof t.handler!=="string"||!t.handler||typeof t.clock!=="boolean"||C(Object.keys(t).sort())!==C(["id","handler","clock"].sort())))throw Error("OBSERVER_PRINCIPAL_IDENTITY");
 const {seal:xs,coverage,pendingPreservation,releaseAuthorized,...xb}=x,legacy=x.legacyControls;
 if(!legacy||C(Object.keys(legacy).sort())!==C(["v3StatePointerSha256","v3Runtime","v3ReverseMappingsSha256","v3ReverseRootsSha256","fullDeltaPointerSha256"].sort())||Object.values(legacy).some(v=>v!==null&&!H(v))||C(Object.keys(xb).sort())!==C(["schema","kind","writerId","principalSha256","challenge","startedAt","observedAt","triggers","scriptPropertiesSha256","userPropertiesSha256","legacyControls"].sort())||digest(C(xb))!==xs)throw Error("OBSERVER_PRINCIPAL_SEAL");
 const after=await remotePreflight(g,{...io,current}),end=io.now();
 if(!current()||C(after)!==C(proof)||!time(end)||end<now||end-start>120000)throw Error("OBSERVER_PRINCIPAL_CHANGED");
 return {status:"OWNER_PRINCIPAL_COMPONENT_OBSERVED",scopeSeal:seal,source:proof,observation:x,gatePassed:false,releaseAuthorized:false};
}
async function principalTests(){
 const {identity}=require("./upgrade_isolated.cjs"),core=vm.runInNewContext(source+"\nv6WorkspacePrincipalObservation;"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false}catch(_){return true}};
 const files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],x=identity(files),b={schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"script",deploymentId:"deployment",versionNumber:3,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,allowed:["STATUS"]},g={...b,seal:digest(C(b))},principal="fixture@example.invalid",sb={schema:1,kind:"WORKSPACE_OWNER_PRINCIPAL_SCOPE_V1",ownerApproved:true,executable:g,principalSha256:digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",principal]))},scope={...sb,seal:digest(C(sb))};
 let mode="",live=true,now=1000,posts=0,gets=0;
 const io={current:()=>live,now:()=>now,readToken:()=>"observer",executionToken:()=>"execution",fetch:async(u,o)=>{
  const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("fixture origin");
  if(o.method==="POST"){
   posts++;const q=JSON.parse(o.body);if(o.headers.Authorization!=="Bearer execution"||url.pathname!=="/v1/scripts/deployment:run"||q.function!=="novelV6WorkspaceOwnerPrincipalProbe"||q.devMode!==false||q.parameters.length!==1)throw Error("fixture execution");
   const obs=core(S,{now:()=>now,current:()=>live,writerId:()=>"script",digest,principal:()=>mode==="identity"?"other@example.invalid":principal,triggers:()=>[{id:"trigger",handler:"novelV6RuntimeTick",clock:true}],scriptProperties:()=>({secret:"private secret"}),userProperties:()=>({secret:"private user"}),lock:f=>f()},"script",q.parameters[0]);
   if(mode==="revoke")live=false;if(mode==="expired")now+=120001;
   return new Response(JSON.stringify({done:true,response:{result:{status:"WORKSPACE_OWNER_PRINCIPAL_COMPONENT",observation:mode==="tamper"?{...obs,scriptPropertiesSha256:"b".repeat(64)}:obs,gatePassed:false,releaseAuthorized:false}}}),{status:200});
  }
  gets++;if(o.headers.Authorization!=="Bearer observer")throw Error("fixture observer token");
  const r=url.pathname.endsWith("/content")?{scriptId:"script",files}:url.pathname.includes("/deployments/")?{deploymentId:"deployment",deploymentConfig:{scriptId:"script",versionNumber:mode==="changed"&&gets>3?4:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]}:{scriptId:"script",title:"Novel_Sync_V6_PRIVATE"};
  return new Response(JSON.stringify(r),{status:200});
 }};
 const run=()=>{gets=0;now=1000;live=true;return observePrincipal(scope,io);};
 const r=await run();ok("actual principal core observed through pinned owner-only endpoint; no raw properties returned",posts===1&&gets===6&&r.observation.triggers.length===1&&r.gatePassed===false&&!JSON.stringify(r).includes("private secret")&&!JSON.stringify(r).includes(principal));
 for(const m of ["identity","tamper","revoke","expired","changed"]){mode=m;ok("principal probe rejects "+m,await fail(run));}
 const before=posts;ok("invalid separate principal scope denied before execution",await fail(()=>observePrincipal({...scope,principalSha256:"a".repeat(64)},io))&&posts===before);
 return out;
}



// W4 read-only artifact transport. Separate sealed scope; ordinary STATUS
// permission alone does not authorize an artifact probe. No arbitrary RPC.
const W4_ARTIFACT_TERMINALS=Object.freeze({
 LITERAL:"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED",NEW_PROJECT:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",STRUCTURED:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",LISTS:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",TABLE:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",IMAGE:"WORKSPACE_IMAGE_FIXTURE_VERIFIED",FOLDER_DAG:"WORKSPACE_FOLDER_DAG_VERIFIED",GENERAL_FOLDER:"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",
 UNIFIED_LITERAL_QUEUE:"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED",UNIFIED_LITERAL_PREVIEW:"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED",UNIFIED_LITERAL_PAIR:"W4_LITERAL_PAIR_WITNESS_VERIFIED",WHEEL_METADATA:"W4_LITERAL_METADATA_WITNESS_VERIFIED",WHEEL_DISCOVERY:"W4_LITERAL_DISCOVERY_WITNESS_VERIFIED",WHEEL_READING:"W4_LITERAL_READING_WITNESS_VERIFIED",WHEEL_EXCEPTION:"W4_LITERAL_EXCEPTION_WITNESS_VERIFIED",WHEEL_FOLDER:"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",
 AUTHOR_HISTORY_CREATE:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",AUTHOR_HISTORY_D2G:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",AUTHOR_HISTORY_G2D:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",WHEEL_ADMISSION:"W4A_HISTORY_ADMISSION_COMPONENT_RECHECKED"
});
function w4ArtifactScope(scope){
 const {seal,...b}=scope||{},H=sha256;
 if(!scope||C(Object.keys(b).sort())!==C(["schema","kind","ownerApproved","executable","principalSha256","bootstrapPin","cursorSha256","scenarios"].sort())||b.schema!==1||b.kind!=="WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_V1"||b.ownerApproved!==true||![seal,b.principalSha256,b.bootstrapPin,b.cursorSha256].every(H)||digest(C(b))!==seal||!Array.isArray(b.scenarios)||!b.scenarios.length||new Set(b.scenarios).size!==b.scenarios.length||b.scenarios.some(k=>!Object.hasOwn(W4_ARTIFACT_TERMINALS,k)))throw Error("OBSERVER_W4_ARTIFACT_SCOPE");
 remoteScope(b.executable);return scope;
}
function validateW4Artifact(scope,kind,challenge,r,start,now){
 const H=sha256,time=x=>Number.isSafeInteger(x)&&x>=0,keys=(x,k)=>!!x&&C(Object.keys(x).sort())===C(k.split(",").sort());
 if(!Object.hasOwn(W4_ARTIFACT_TERMINALS,kind)||!scope.scenarios.includes(kind)||!H(challenge)||!time(start)||!time(now)||now<start||now-start>120000||!keys(r,"status,scenario,gatePassed,liveW4Passed,releaseAuthorized,sourceWrites,observation")||r.status!=="WORKSPACE_OWNER_W4_ARTIFACT_COMPONENT"||r.scenario!==kind||r.gatePassed!==false||r.liveW4Passed!==false||r.releaseAuthorized!==false||r.sourceWrites!==0)throw Error("OBSERVER_W4_ARTIFACT_RESPONSE");
 const x=r.observation;
 if(!keys(x,"schema,kind,scenario,writerId,principalSha256,challenge,bootstrapPin,cursorSha256,startedAt,observedAt,component,sourceWrites,gatePassed,releaseAuthorized,seal")||x.schema!==1||x.kind!=="WORKSPACE_OWNER_W4_ARTIFACT_OBSERVATION_V1"||x.scenario!==kind||x.writerId!==scope.executable.scriptId||x.principalSha256!==scope.principalSha256||x.challenge!==challenge||x.bootstrapPin!==scope.bootstrapPin||x.cursorSha256!==scope.cursorSha256||!time(x.startedAt)||!time(x.observedAt)||x.startedAt<start||x.observedAt<x.startedAt||x.observedAt>now||x.sourceWrites!==0||x.gatePassed!==false||x.releaseAuthorized!==false)throw Error("OBSERVER_W4_ARTIFACT_IDENTITY");
 const c=x.component;
 if(!keys(c,"schema,kind,scenario,stateSha256,observationSha256,terminalStatus,sourceWrites,gatePassed,releaseAuthorized,seal")||c.schema!==1||c.kind!=="WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1"||c.scenario!==(kind==="WHEEL_FOLDER"?"GENERAL_FOLDER":kind)||c.terminalStatus!==W4_ARTIFACT_TERMINALS[kind]||![c.stateSha256,c.observationSha256,c.seal,x.seal].every(H)||c.sourceWrites!==0||c.gatePassed!==false||c.releaseAuthorized!==false)throw Error("OBSERVER_W4_ARTIFACT_COMPONENT");
 const {seal:cs,...cb}=c,{seal:xs,...xb}=x;
 if(digest(C(cb))!==cs||digest(C(xb))!==xs)throw Error("OBSERVER_W4_ARTIFACT_SEAL");
 return JSON.parse(C(x));
}
async function observeW4Artifact(scope,kind,io){
 w4ArtifactScope(scope);
 if(!scope.scenarios.includes(kind))throw Error("OBSERVER_W4_ARTIFACT_SCOPE");
 const g=scope.executable,pin=C(scope),start=io.now(),current=()=>io.current()===true&&C(scope)===pin;
 if(!Number.isSafeInteger(start)||start<0||!current())throw Error("OBSERVER_W4_ARTIFACT_SCOPE");
 const challenge=crypto.randomBytes(32).toString("hex"),proof=await remotePreflight(g,{...io,current}),sent=io.now();
 if(!current()||!Number.isSafeInteger(sent)||sent<start||sent-start>120000)throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
 // One read-only call, no retries, no source or permission mutations.
 const token=io.executionToken();
 if(!current())throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
 const response=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",token,io.fetch,262144,"POST",{function:"novelV6WorkspaceOwnerW4ArtifactProbe",parameters:[kind,challenge],devMode:false},120000-(io.now()-start)),now=io.now();
 if(response?.done!==true||response.error||!current())throw Error("OBSERVER_W4_ARTIFACT_RESPONSE");
 const observation=validateW4Artifact(scope,kind,challenge,response.response?.result,sent,now);
 const after=await remotePreflight(g,{...io,current}),end=io.now();
 if(!current()||C(after)!==C(proof)||!Number.isSafeInteger(end)||end<now||end-start>120000)throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_TRANSPORT_COMPONENT_V1",scopeSeal:scope.seal,source:proof,startedAt:start,sentAt:sent,receivedAt:now,finishedAt:end,observation,gatePassed:false,releaseAuthorized:false};
 return {status:"OWNER_W4_ARTIFACT_COMPONENT_OBSERVED",...body,seal:digest(C(body))};
}

// A transport-set reconciliation, not an attestation or W4 gate. Seals
// are content commitments, not signatures. Never accept imported JSON as
// proof of an authenticated execution or of unchanged historical artifacts.
function reconcileW4ArtifactComponents(scope,records){
 w4ArtifactScope(scope);
 const kinds=Object.keys(W4_ARTIFACT_TERMINALS),time=x=>Number.isSafeInteger(x)&&x>=0,g=scope.executable,source={versionNumber:g.versionNumber,codeSha256:g.codeSha256,fileSetSha256:g.fileSetSha256},seen=new Set(),challenges=new Set(),components=[];
 if(!Array.isArray(records)||records.length>scope.scenarios.length)throw Error("OBSERVER_W4_ARTIFACT_SET");
 let previousEnd=null,authorState=null;const authorKinds=["AUTHOR_HISTORY_CREATE","AUTHOR_HISTORY_D2G","AUTHOR_HISTORY_G2D","WHEEL_ADMISSION"];
 for(const r of records){
  const {status,seal,...body}=r||{},o=body.observation,k=o?.scenario;
  if(status!=="OWNER_W4_ARTIFACT_COMPONENT_OBSERVED"||C(Object.keys(body).sort())!==C(["schema","kind","scopeSeal","source","startedAt","sentAt","receivedAt","finishedAt","observation","gatePassed","releaseAuthorized"].sort())||body.schema!==1||body.kind!=="WORKSPACE_OWNER_W4_TRANSPORT_COMPONENT_V1"||body.scopeSeal!==scope.seal||C(body.source)!==C(source)||body.gatePassed!==false||body.releaseAuthorized!==false||!sha256(seal)||digest(C(body))!==seal||![body.startedAt,body.sentAt,body.receivedAt,body.finishedAt].every(time)||body.startedAt>body.sentAt||body.sentAt>body.receivedAt||body.receivedAt>body.finishedAt||body.finishedAt-body.startedAt>120000||previousEnd!==null&&body.startedAt<previousEnd||seen.has(k)||challenges.has(o?.challenge))throw Error("OBSERVER_W4_ARTIFACT_SET");
  validateW4Artifact(scope,k,o.challenge,{status:"WORKSPACE_OWNER_W4_ARTIFACT_COMPONENT",scenario:k,gatePassed:false,liveW4Passed:false,releaseAuthorized:false,sourceWrites:0,observation:o},body.sentAt,body.receivedAt);
  if(authorKinds.includes(k)){if(authorState!==null&&authorState!==o.component.stateSha256)throw Error("OBSERVER_W4_AUTHOR_STATE_CHANGED");authorState=o.component.stateSha256;}
  seen.add(k);challenges.add(o.challenge);previousEnd=body.finishedAt;
  components.push({scenario:k,transportSeal:seal,observationSeal:o.seal,componentSeal:o.component.seal});
 }
 const missing=kinds.filter(k=>!seen.has(k)),missingRequested=scope.scenarios.filter(k=>!seen.has(k)),body={schema:1,kind:"WORKSPACE_OWNER_W4_TRANSPORT_SET_V1",scopeSeal:scope.seal,source,components,missingImplementedScenarios:missing,missingRequestedScenarios:missingRequested,implementedCoverageComplete:missing.length===0,authorComponentSetComplete:authorKinds.every(k=>seen.has(k)),authorStateSha256:authorState,receiptIntegrityOnly:true,historyVerified:false,atomicSnapshotVerified:false,gatePassed:false,liveW4Passed:false,releaseAuthorized:false};
 return {status:"OWNER_W4_ARTIFACT_SET_RECONCILED_NOT_AUTHORIZED",...body,seal:digest(C(body))};
}
// Gate-specific terminal artifact contract, deliberately a subset of W4.
// Recompute from actual validated component bodies, not receipt-provided
// hashes or caller counts. Challenge/timing seals are verified as transport
// but excluded from the stable terminal commitment. Full historical
// provider inspection is a separate mandatory obligation.
function reconstructW4TerminalArtifacts(scope,records){
 const set=reconcileW4ArtifactComponents(scope,records),kinds=Object.keys(W4_ARTIFACT_TERMINALS),by=new Map(records.map(r=>[r.observation.scenario,r.observation.component])),artifacts=[];
 for(const scenario of kinds){const c=by.get(scenario);if(c)artifacts.push({kind:"W4_TERMINAL_"+scenario,sha256:c.seal});}
 const requiredKinds=kinds.map(k=>"W4_TERMINAL_"+k).concat("W4_TERMINAL_SET");
 if(set.implementedCoverageComplete&&set.authorComponentSetComplete){
  const b={schema:1,kind:"WORKSPACE_W4_TERMINAL_ARTIFACT_SET_V1",writerId:scope.executable.scriptId,principalSha256:scope.principalSha256,bootstrapPin:scope.bootstrapPin,cursorSha256:scope.cursorSha256,source:set.source,artifacts:artifacts.slice()};
  artifacts.push({kind:"W4_TERMINAL_SET",sha256:digest(C(b))});
 }
 return {requiredKinds,artifacts,observedScenarioCount:set.components.length,missingScenarios:set.missingImplementedScenarios,authorComponentSetComplete:set.authorComponentSetComplete};
}
function compareW4TerminalReceiptArtifacts(scope,records,receiptArtifacts){
 const expected=reconstructW4TerminalArtifacts(scope,records);
 if(!Array.isArray(receiptArtifacts)||!receiptArtifacts.length||receiptArtifacts.length>128||receiptArtifacts.some(x=>!x||typeof x.kind!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(x.kind)||!sha256(x.sha256))||new Set(receiptArtifacts.map(x=>x.kind)).size!==receiptArtifacts.length)throw Error("OBSERVER_W4_RECEIPT_ARTIFACT_SHAPE");
 const seen=new Map(receiptArtifacts.map(x=>[x.kind,x])),expectedBy=new Map(expected.artifacts.map(x=>[x.kind,x])),missing=[],mismatch=[],unobserved=[],uninspected=[];
 for(const k of expected.requiredKinds){
  const a=seen.get(k),b=expectedBy.get(k);
  if(!b)unobserved.push(k);
  if(!a)missing.push(k);
  else if(b&&C(a)!==C(b))mismatch.push(k);
 }
 for(const a of receiptArtifacts)if(!expected.requiredKinds.includes(a.kind))uninspected.push(a.kind);
 const body={schema:1,kind:"WORKSPACE_W4_RECEIPT_TERMINAL_CONTRACT_V1",observedScenarioCount:expected.observedScenarioCount,expectedArtifactCount:expected.requiredKinds.length,recomputedArtifactCount:expected.artifacts.length,recomputedArtifactsSha256:digest(C(expected.artifacts)),missingReceiptKinds:missing,mismatchedReceiptKinds:mismatch,unobservedKinds:unobserved,uninspectedKinds:uninspected.sort(),terminalSubsetMatches:!missing.length&&!mismatch.length&&!unobserved.length,receiptObservationVerified:false,providerHistoryReobserved:false,independentGateInspectionVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// Independent REST readback of the immutable historical queue/preview
// manifests and selected shards, tied to the previously observed GAS
// terminal state, not merely the receipt's declared observation hash.
// The exact private state is an input commitment; it does not confer
// authority to read unrelated objects or mark W4/release as passed.
const w4QueueHistoryCore=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"workspace_coordinator.js"),"utf8")+"\n"+fs.readFileSync(path.join(__dirname,"workspace_acceptance.js"),"utf8")+"\n({summary:v6WorkspaceLiteralWitnessSummary,stages:v6WorkspaceLiteralQueueStages,seal:v6WorkspaceLiteralReceiptSeal,bucket:v6WorkspaceLiteralQueueBucket,route:v6WorkspaceLiteralPreviewRoute,telemetry:v6UnifiedTelemetryRows});");
function w4QueueHistoryInput(scope,w4Scope,records){
 const {seal,...b}=scope||{},keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),hash=x=>digest(C(x)),H=sha256;
 reconcileW4ArtifactComponents(w4Scope,records);
 const tr=records.find(x=>x.observation.scenario===b.scenario);
 if(!keys(b,"schema,kind,ownerApproved,w4ScopeSeal,transportSeal,scenario,state,journalFolderId,myDriveId")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_W4_QUEUE_HISTORY_SCOPE_V1"||b.ownerApproved!==true||b.w4ScopeSeal!==w4Scope.seal||!tr||tr.seal!==b.transportSeal||!["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(b.scenario)||![b.journalFolderId,b.myDriveId].every(id)||b.journalFolderId===b.myDriveId||!H(seal)||hash(b)!==seal||!keys(b.state,"acceptance,witness")||hash(b.state)!==tr.observation.component.stateSha256||b.state.acceptance?.stage!==12||b.state.acceptance.pending!==null)throw Error("OBSERVER_W4_QUEUE_HISTORY_SCOPE");
 const w=b.state.witness,stages=w4QueueHistoryCore.stages();
 if(w?.schema!==1||!H(w.pin)||!Array.isArray(w.receipts)||w.receipts.length!==stages.length)throw Error("OBSERVER_W4_QUEUE_HISTORY_WITNESS");
 const rowKey=w.receipts[0]?.rowKey,refs=new Map(),admit=(r,storageScope)=>{
  if(!r||!id(r.id)||!H(r.sha256)||[b.myDriveId,b.journalFolderId].includes(r.id))throw Error("OBSERVER_W4_QUEUE_HISTORY_REF");
  const x={id:r.id,sha256:r.sha256,storageScope};if(refs.has(r.id)&&C(refs.get(r.id))!==C(x))throw Error("OBSERVER_W4_QUEUE_HISTORY_REF_COLLISION");refs.set(r.id,x);return x;
 };
 if(!H(rowKey))throw Error("OBSERVER_W4_QUEUE_HISTORY_ROW");
 for(const [i,r] of w.receipts.entries()){
  if(r.stage!==stages[i][0]||r.action!==stages[i][1]||r.rowKey!==rowKey||![r.snapshot,r.rowSha256,r.queueHeadSha256,r.seal].every(H)||!w4QueueHistoryCore.telemetry(r.telemetry)||r.seal!==w4QueueHistoryCore.seal(hash,w.pin,r)||r.queueHead?.sha256!==r.queueHeadSha256)throw Error("OBSERVER_W4_QUEUE_HISTORY_RECEIPT");
  admit(r.queueHead,"v6_workspace_decision_queue");
  if(r.preview){if(r.preview.route!==w4QueueHistoryCore.route(r.action)||!H(r.preview.rowSha256))throw Error("OBSERVER_W4_QUEUE_HISTORY_PREVIEW");admit(r.preview.head,"v6_workspace_dispatch_preview");}
 }
 if(b.scenario==="UNIFIED_LITERAL_PREVIEW"&&w.receipts.filter(x=>x.preview).length!==5)throw Error("OBSERVER_W4_QUEUE_HISTORY_PREVIEW_INCOMPLETE");
 return {tr,w,rowKey,refs,admit};
}
// Obtain the exact private synthetic state through the fixed paused MYSELF
// RPC; derive the subsequent Drive read scope from this response and the
// existing terminal transport record. No caller-specified provider IDs.
async function acquireW4QueueHistoryInput(w4Scope,records,scenario,io){return acquireW4HistoryInput(w4Scope,records,scenario,io,false);}
async function acquireW4AuthorHistoryInput(w4Scope,records,io){return acquireW4HistoryInput(w4Scope,records,"WHEEL_ADMISSION",io,true);}
async function acquireW4HistoryInput(w4Scope,records,scenario,io,author){
 const H=sha256,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),hash=x=>digest(C(x));
 reconcileW4ArtifactComponents(w4Scope,records);
 const tr=records.find(x=>x.observation.scenario===scenario),g=w4Scope.executable,start=io.now(),pin=C([w4Scope,records]),readToken=io.readToken(),executionToken=io.executionToken();
 const tag=author?"WORKSPACE_W4_AUTHOR_HISTORY_INPUT":"WORKSPACE_W4_QUEUE_HISTORY_INPUT";
 if(!(author?scenario==="WHEEL_ADMISSION":["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(scenario))||!tr||!Number.isSafeInteger(start)||start<0||typeof readToken!=="string"||!readToken||typeof executionToken!=="string"||!executionToken)throw Error("OBSERVER_W4_HISTORY_INPUT_SCOPE");
 const current=()=>io.current()===true&&io.readToken()===readToken&&io.executionToken()===executionToken&&C([w4Scope,records])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 if(!current())throw Error("OBSERVER_W4_HISTORY_INPUT_REVOKED");
 const proof=await remotePreflight(g,{...io,current}),challenge=crypto.randomBytes(32).toString("hex"),sent=io.now(),expected=tr.observation.component.stateSha256;
 if(!current()||sent-start>=120000)throw Error("OBSERVER_W4_HISTORY_INPUT_CHANGED");
 const r=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",executionToken,io.fetch,262144,"POST",{function:author?"novelV6WorkspaceOwnerW4AuthorHistoryInput":"novelV6WorkspaceOwnerW4QueueHistoryInput",parameters:[scenario,challenge,expected],devMode:false},120000-(sent-start)),received=io.now(),result=r?.response?.result,o=result?.observation;
 if(!current()||r?.done!==true||r.error||!keys(result,"status,scenario,sourceWrites,gatePassed,releaseAuthorized,observation")||result.status!==tag+"_COMPONENT"||result.scenario!==scenario||result.sourceWrites!==0||result.gatePassed!==false||result.releaseAuthorized!==false||!keys(o,"schema,kind,scenario,writerId,principalSha256,challenge,bootstrapPin,cursorSha256,stateSha256,state,journalFolderId,myDriveId,startedAt,observedAt,sourceWrites,gatePassed,releaseAuthorized,seal")||o.schema!==1||o.kind!==tag+"_V1"||o.scenario!==scenario||o.writerId!==g.scriptId||o.principalSha256!==w4Scope.principalSha256||o.challenge!==challenge||o.bootstrapPin!==w4Scope.bootstrapPin||o.cursorSha256!==w4Scope.cursorSha256||o.stateSha256!==expected||!o.state||C(o.state).length>48000||hash(o.state)!==expected||![o.journalFolderId,o.myDriveId].every(id)||o.myDriveId===o.journalFolderId||![o.startedAt,o.observedAt,received].every(Number.isSafeInteger)||o.startedAt<sent||o.observedAt<o.startedAt||received<o.observedAt||o.sourceWrites!==0||o.gatePassed!==false||o.releaseAuthorized!==false||!H(o.seal))throw Error("OBSERVER_W4_HISTORY_INPUT_READBACK");
 const {seal,...body}=o;if(hash(body)!==seal)throw Error("OBSERVER_W4_HISTORY_INPUT_SEAL");
 const after=await remotePreflight(g,{...io,current}),end=io.now();
 if(!current()||C(proof)!==C(after)||end<received)throw Error("OBSERVER_W4_HISTORY_INPUT_CHANGED");
 const b={schema:1,kind:author?"WORKSPACE_OWNER_W4_AUTHOR_HISTORY_SCOPE_V1":"WORKSPACE_OWNER_W4_QUEUE_HISTORY_SCOPE_V1",ownerApproved:true,w4ScopeSeal:w4Scope.seal,transportSeal:tr.seal,scenario,state:o.state,journalFolderId:o.journalFolderId,myDriveId:o.myDriveId},scope={...b,seal:hash(b)};
 (author?w4AuthorHistoryInput:w4QueueHistoryInput)(scope,w4Scope,records);
 const receipt={schema:1,kind:"WORKSPACE_OWNER_W4_HISTORY_INPUT_TRANSPORT_V1",scopeSeal:scope.seal,w4ScopeSeal:w4Scope.seal,transportSeal:tr.seal,source:proof,startedAt:start,sentAt:sent,receivedAt:received,observedAt:end,inputObservationSeal:seal,stateSha256:expected,gatePassed:false,releaseAuthorized:false};
 return {scope,receipt:{...receipt,seal:hash(receipt)}};
}

function createW4PrivateJournalReader(scope,writer,io,current,maxObjects,allowedScopes=["v6_workspace_decision_queue","v6_workspace_dispatch_preview","v6_workspace_author_writer","v6_native_copy","v6_native_evidence","v6_transfer_journal"]){
 const token=io.token(),check=()=>{if(!current()||io.token()!==token)throw Error("OBSERVER_W4_HISTORY_REVOKED");};
 const observed=new Map(),raw=new Map(),storage={get:k=>{check();if(!raw.has(k))throw Error("OBSERVER_W4_QUEUE_HISTORY_UNOBSERVED");return raw.get(k);}};
 const transport={now:io.now,current,token:io.token,fetch:io.fetch};
 async function read(ref){
  check();if(!id(ref?.id)||!sha256(ref.sha256)||!allowedScopes.includes(ref.storageScope)||[scope.myDriveId,scope.journalFolderId].includes(ref.id))throw Error("OBSERVER_W4_HISTORY_OBJECT_REF");
  if(raw.has(ref.id)){if(C(observed.get(ref.id).ref)!==C(ref))throw Error("OBSERVER_W4_HISTORY_REF_COLLISION");return JSON.parse(raw.get(ref.id));}
  if(observed.size>=maxObjects)throw Error("OBSERVER_W4_QUEUE_HISTORY_LIMIT");
  const u=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(ref.id));u.searchParams.set("fields","id,name,mimeType,version,size,parents,trashed,ownedByMe,shared,driveId,capabilities(canDownload),appProperties");u.searchParams.set("supportsAllDrives","true");
  const m=await remoteRead(u.toString(),token,io.fetch,262144);check();
  const exact=x=>x?.id===ref.id&&x.name==="NOVEL_V5_PRIVATE_CHECKPOINT"&&x.mimeType==="application/json"&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId&&C(x.parents)===C([scope.journalFolderId])&&x.appProperties?.novelV5Writer===writer&&x.appProperties?.novelV5Scope===ref.storageScope&&x.capabilities?.canDownload===true;
  if(!exact(m)||typeof m.version!=="string"||!/^\d{1,40}$/.test(m.version)||typeof m.size!=="string"||!/^\d{1,8}$/.test(m.size)||Number(m.size)<1||Number(m.size)>20*1024*1024)throw Error("OBSERVER_W4_QUEUE_HISTORY_META");
  const spec={id:ref.id,parentId:scope.journalFolderId,version:m.version,mime:"application/json",bytes:Number(m.size),bytesSha256:ref.sha256},x=await observePrivateDriveObject(spec,transport,{kind:"RAW"});
  if(!exact(x.before)||!exact(x.after)||x.rootId!==scope.myDriveId||scope.requireDirectParent===true&&C(x.parent.parents)!==C([scope.myDriveId]))throw Error("OBSERVER_W4_QUEUE_HISTORY_IDENTITY");
  const value=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(x.bytes));if(digest(value)!==ref.sha256)throw Error("OBSERVER_W4_QUEUE_HISTORY_BYTES");
  const body=JSON.parse(value);raw.set(ref.id,value);observed.set(ref.id,{ref,spec,x});return body;
 }

 async function finish(){
 for(const {spec,x} of observed.values()){const y=await observePrivateDriveObject(spec,transport,{kind:"RAW",metadataOnly:true});if(C(x.after)!==C(y.before)||x.ancestrySha256!==y.ancestrySha256)throw Error("OBSERVER_W4_QUEUE_HISTORY_DRIFT");}
 check();
 const artifacts=[...observed.values()].map(({ref,spec,x})=>({id:ref.id,sha256:ref.sha256,version:spec.version,metadataSha256:digest(C(x.before)),ancestrySha256:x.ancestrySha256})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return artifacts;
 }
 return {read,storage,finish};
}

async function observeW4QueueHistory(scope,w4Scope,records,io){
 const v=w4QueueHistoryInput(scope,w4Scope,records),start=io.now(),pin=C([scope,w4Scope,records]),token=io.token(),writer=w4Scope.executable.scriptId,current=()=>io.current()===true&&io.token()===token&&C([scope,w4Scope,records])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000;
 const check=()=>{if(!current())throw Error("OBSERVER_W4_QUEUE_HISTORY_REVOKED");};check();
 if(typeof token!=="string"||!token)throw Error("OBSERVER_W4_QUEUE_HISTORY_TOKEN");
 const journal=createW4PrivateJournalReader(scope,writer,io,current,26),{read,storage}=journal;
 // The immutable manifests themselves select the historical row shard.
 // Do not accept a caller-provided list of shard IDs or scan other objects.
 for(const ref of [...v.refs.values()]){
  const m=await read(ref),i=w4QueueHistoryCore.bucket(v.rowKey);
  if(m?.schema!==1||m.scope!==ref.storageScope||m.shards?.length!==16||m.header?.binding!==digest(C(["W4_LITERAL_QUEUE_BINDING",v.w.pin]))||m.header?.policyPin!==digest(C(["W4_LITERAL_QUEUE_POLICY",v.w.pin])))throw Error("OBSERVER_W4_QUEUE_HISTORY_MANIFEST");
  await read(v.admit(m.shards[i],ref.storageScope));
 }
 const summary=w4QueueHistoryCore.summary(S,{current,read:()=>v.w,pin:v.w.pin,rowKey:v.rowKey,digest,storage});
 const observedHash=digest(C(summary));
 if(summary.status!=="WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED"||summary.completed!==8||scope.scenario==="UNIFIED_LITERAL_PREVIEW"&&summary.previewCompleted!==5||observedHash!==v.tr.observation.component.observationSha256)throw Error("OBSERVER_W4_QUEUE_HISTORY_RECONSTRUCTION");
 // No atomic snapshot claim: re-read metadata/ancestry after the complete
 // set, with the same sealed local scope and same private owner identity.
 const artifacts=await journal.finish();
 const objectsSha256=digest(C(artifacts)),matched=records.filter(r=>["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(r.observation.scenario)&&r.observation.component.stateSha256===v.tr.observation.component.stateSha256&&r.observation.component.observationSha256===observedHash&&(r.observation.scenario!=="UNIFIED_LITERAL_PREVIEW"||summary.previewCompleted===5)).map(r=>({scenario:r.observation.scenario,terminalComponentSeal:r.observation.component.seal,transportSeal:r.seal})).sort((a,b)=>a.scenario<b.scenario?-1:a.scenario>b.scenario?1:0);
 const evidenceArtifacts=matched.map(m=>({kind:m.scenario==="UNIFIED_LITERAL_QUEUE"?"W4_QUEUE_PROVIDER_JOURNAL":"W4_PREVIEW_PROVIDER_JOURNAL",sha256:digest(C(["W4_PROVIDER_JOURNAL_V1",m.scenario,m.terminalComponentSeal,v.tr.observation.component.stateSha256,observedHash,objectsSha256]))}));
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_COMPONENT_V1",scopeSeal:scope.seal,w4ScopeSeal:w4Scope.seal,transportSeal:v.tr.seal,scenario:scope.scenario,stateSha256:v.tr.observation.component.stateSha256,observationSha256:observedHash,terminalComponentSeal:v.tr.observation.component.seal,objects:artifacts.length,objectsSha256,matched,evidenceArtifacts,completed:summary.completed,previewCompleted:summary.previewCompleted,startedAt:start,observedAt:io.now(),providerJournalReconstructed:true,atomicSnapshotVerified:false,fullProviderHistoryVerified:false,independentGateInspectionVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// The author state includes the fixed synthetic context in the original
// terminal commitment. No caller-supplied archive IDs, property names or
// arbitrary paths are used. Rebuild admission/actor and transaction phases
// from the two immutable provider checkpoint heads using shared GAS logic.
const w4AuthorHistoryCore=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"workspace_sync_core.js"),"utf8")+"\n"+fs.readFileSync(path.join(__dirname,"workspace_fixture.js"),"utf8")+"\n({history:v6WorkspaceW4AuthorHistory,admission:v6WorkspaceW4AuthorAdmissionObservation,finalPin:v6WorkspaceW4FinalReviewPin,texts:v6WorkspaceFixtureTexts,test:v6WorkspaceW4AuthorHistoryTests_});");
function w4AuthorHistoryInput(scope,w4Scope,records){
 const {seal,...b}=scope||{},keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),H=sha256,hash=x=>digest(C(x)),v=b.state,ct=v?.context,root=ct?.root,sp=ct?.spec,bind=ct?.binding,initial=ct?.initial,g=w4Scope.executable;
 reconcileW4ArtifactComponents(w4Scope,records);
 const tr=records.find(x=>x.observation.scenario==="WHEEL_ADMISSION"),suffix=bind?.ref?.match(/^validation\/novel-v6-workspace-(w4a-[a-z0-9-]{1,40})$/)?.[1];
 if(!keys(b,"schema,kind,ownerApproved,w4ScopeSeal,transportSeal,scenario,state,journalFolderId,myDriveId")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_W4_AUTHOR_HISTORY_SCOPE_V1"||b.ownerApproved!==true||b.w4ScopeSeal!==w4Scope.seal||!tr||tr.seal!==b.transportSeal||b.scenario!=="WHEEL_ADMISSION"||!H(seal)||hash(b)!==seal||!keys(v,"progress,review,wheel,setupSha256,inventorySha256,context,author,queue,nativeArchive")||C(v).length>48000||hash(v)!==tr.observation.component.stateSha256||![v.setupSha256,v.inventorySha256].every(H)||!keys(ct,"binding,spec,root,initial,baseCommit,wheelPin,journalFolderId,transfer")||!keys(root,"myDriveId,workspaceId,writeRootId")||!keys(sp,"path,profile,mime")||!suffix||sp.path!=="小說/測試/V6-fixture-"+suffix+".txt"||sp.profile!=="DOC_TEXT_V1"||sp.mime!=="text/plain"||bind.repository!=="Secileya/Novel"||bind.writerId!==g.scriptId||bind.rootId!==root.workspaceId||bind.mode!=="ISOLATED_VALIDATION_ONLY"||bind.productionTarget!==false||!H(bind.fixtureSeal)||!initial||!id(initial.documentId)||!id(initial.parentId)||!/^\d{1,40}$/.test(initial.initialVersion||"")||!H(initial.initialSha256)||!H(ct.wheelPin)||! /^[a-f0-9]{40}$/.test(ct.baseCommit)||![root.myDriveId,root.workspaceId,root.writeRootId,b.journalFolderId,initial.documentId].every(id)||new Set([root.myDriveId,root.workspaceId,root.writeRootId,b.journalFolderId,initial.documentId]).size!==5||root.myDriveId!==b.myDriveId||ct.journalFolderId!==b.journalFolderId||!v.wheel||v.wheel.pin!==ct.wheelPin||v.wheel.lease)throw Error("OBSERVER_W4_AUTHOR_HISTORY_SCOPE");
 const t=ct.transfer;
 if(!keys(t,"writerId,rootId,folderId,journalFolderId,scope,approved,maxBytes")||t.writerId!==bind.writerId||t.rootId!==root.myDriveId||t.journalFolderId!==ct.journalFolderId||t.scope!=="PRIVATE_ISOLATED"||t.approved!==true||!id(t.folderId)||[root.myDriveId,root.workspaceId,root.writeRootId,ct.journalFolderId,initial.documentId,initial.parentId].includes(t.folderId)||!Number.isSafeInteger(t.maxBytes)||t.maxBytes<1||t.maxBytes>20*1024*1024)throw Error("OBSERVER_W4_AUTHOR_TRANSFER_SCOPE");
 if(v.nativeArchive!==null){
  const ar=v.nativeArchive,folders=[root.myDriveId,root.workspaceId,root.writeRootId,initial.documentId,initial.parentId,t.folderId,t.journalFolderId];
  if(!keys(ar,"native,evidence,transfer"))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_SCOPE");
  for(const k of ["native","evidence","transfer"]){const x=ar[k],q=x?.binding;
   if(!keys(x,"binding,head,bindingHead")||!keys(q,"writerId,rootId,folderId,journalFolderId,scope,approved,maxBytes")||q.writerId!==bind.writerId||q.rootId!==root.myDriveId||q.scope!=="PRIVATE_ISOLATED"||q.approved!==true||![q.folderId,q.journalFolderId].every(id)||q.folderId===q.journalFolderId||!Number.isSafeInteger(q.maxBytes)||q.maxBytes<1||q.maxBytes>20*1024*1024||!keys(x.head,"id,sha256")||!id(x.head.id)||!H(x.head.sha256)||!keys(x.bindingHead,"digest")||x.bindingHead.digest!==hash({writerId:q.writerId,rootId:q.rootId,folderId:q.folderId,journalFolderId:q.journalFolderId}))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_SCOPE");
   if(k==="transfer"){if(C(q)!==C(t))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_SCOPE");}else{if(q.maxBytes>8*1024*1024||folders.includes(q.folderId)||folders.includes(q.journalFolderId))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_SCOPE");folders.push(q.folderId,q.journalFolderId);}
  }
  if(new Set([v.author?.id,v.queue?.id,...Object.values(ar).map(x=>x.head.id)]).size!==5||Object.values(ar).some(x=>folders.includes(x.head.id)))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_SCOPE");
 }
 const pin=w4AuthorHistoryCore.finalPin(S,digest,v.progress,bind,sp,initial,ct.baseCommit,ct.wheelPin),r=v.review,lanes=["AUTHOR","ADMISSION","METADATA","DISCOVERY","READING","FOLDER","EXCEPTION"];
 if(!pin||!keys(r,"schema,pin,completed,seal")||r.schema!==1||r.pin!==pin||!Array.isArray(r.completed)||r.completed.length!==lanes.length||new Set(r.completed).size!==lanes.length||lanes.some(x=>!r.completed.includes(x))||r.seal!==hash({schema:1,pin,completed:r.completed}))throw Error("OBSERVER_W4_AUTHOR_HISTORY_FINAL");
 const blocked=new Set([root.myDriveId,root.workspaceId,root.writeRootId,b.journalFolderId,initial.documentId,initial.parentId]),ref=(p,storageScope)=>{if(!keys(p,"id,sha256")||!id(p.id)||!H(p.sha256)||blocked.has(p.id))throw Error("OBSERVER_W4_AUTHOR_HISTORY_REF");return {...p,storageScope};};
 const A="v6_workspace_author_writer",Q="v6_workspace_decision_queue",rowKey=hash(["PATH",sp.path,null,null]),ns="v6_w4a_"+hash(["W4A_LITERAL_V1",bind,sp,root,initial,ct.baseCommit])+"_author",qn=ns.slice(0,-6)+"queue",author=ref(v.author,A),queue=ref(v.queue,Q);
 if(author.id===queue.id)throw Error("OBSERVER_W4_AUTHOR_HISTORY_REF_COLLISION");
 return {tr,v,ct,A,Q,rowKey,ns,qn,author,queue,ref};
}
// Git object bytes are independently reconstructed; only tree metadata
// along the fixed synthetic path is fetched. The rest of the repository
// remains represented by verified unchanged sibling object IDs.
function w4GitOid(kind,bytes){return crypto.createHash("sha1").update(kind+" "+bytes.length+"\0").update(bytes).digest("hex");}
function w4DirectGitTreeOid(rows){
 const names=new Set(),entries=[];
 if(!Array.isArray(rows)||rows.length>100000)throw Error("OBSERVER_W4_GIT_TREE");
 for(const x of rows){
  if(!x||typeof x.path!=="string"||!x.path||x.path==="."||x.path===".."||/[\/\\\x00-\x1f\x7f]/.test(x.path)||names.has(x.path)||!gitSha(x.sha)||!(x.type==="tree"&&x.mode==="040000"||x.type==="blob"&&["100644","100755","120000"].includes(x.mode)||x.type==="commit"&&x.mode==="160000"))throw Error("OBSERVER_W4_GIT_TREE_ENTRY");
  names.add(x.path);const n=Buffer.from(x.path,"utf8");if(n.toString("utf8")!==x.path)throw Error("OBSERVER_W4_GIT_TREE_ENTRY");
  entries.push({sort:x.type==="tree"?Buffer.concat([n,Buffer.from("/")]):n,bytes:Buffer.concat([Buffer.from((x.type==="tree"?"40000":x.mode)+" "),n,Buffer.from([0]),Buffer.from(x.sha,"hex")])});
 }
 entries.sort((a,b)=>Buffer.compare(a.sort,b.sort));return w4GitOid("tree",Buffer.concat(entries.map(x=>x.bytes)));
}
async function observeW4AuthorGitObjects(v,chain,io,current){
 const b=v.ct.binding,sp=v.ct.spec,rows=chain.rows,headPath="/git/ref/heads/"+b.ref,final=rows[2].after.g,steps=[{from:rows[0].row.intent.git,to:rows[0].after.g,op:rows[0].row.intent.key},{from:rows[1].row.intent.git,to:rows[1].after.g,op:rows[1].row.intent.key},{from:rows[1].after.g,to:rows[2].row.intent.git,op:rows[2].actor?.plan?.key}],parts=sp.path.split("/"),commits=new Map(),trees=new Map(),blobs=new Map(),proofs=[],check=()=>{if(!current()||!chain.stable())throw Error("OBSERVER_W4_AUTHOR_GIT_REVOKED");};
 if(typeof io.gitFetch!=="function"||!/^validation\/novel-v6-workspace-w4a-[a-z0-9-]{1,40}$/.test(b.ref)||parts.length!==3||!steps.every(x=>sha256(x.op)&&gitSha(x.from.commit)&&gitSha(x.to.commit))||new Set([steps[0].from.commit,...steps.map(x=>x.to.commit)]).size!==4||C(steps[0].to)!==C(steps[1].from)||C(steps[1].to)!==C(steps[2].from)||C(steps[2].to)!==C(final))throw Error("OBSERVER_W4_AUTHOR_GIT_SCOPE");
 const get=async p=>{check();if(p!==headPath&&!/^\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(p))throw Error("OBSERVER_W4_AUTHOR_GIT_PATH");const r=await readPublicGitResponse(p,io.gitFetch);check();return r;};
 const head=async()=>{const q=await get(headPath);if(q?.ref!=="refs/heads/"+b.ref||q.object?.type!=="commit"||q.object.sha!==final.commit)throw Error("OBSERVER_W4_AUTHOR_GIT_HEAD");return q;};
 const first=await head();
 async function commit(sha){
  if(commits.has(sha))return commits.get(sha);
  if(commits.size>=4)throw Error("OBSERVER_W4_AUTHOR_GIT_LIMIT");
  const c=await get("/git/commits/"+sha);if(c?.sha!==sha||!gitSha(c.tree?.sha)||!Array.isArray(c.parents)||c.parents.some(p=>!gitSha(p.sha))||typeof c.message!=="string")throw Error("OBSERVER_W4_AUTHOR_GIT_COMMIT");
  commits.set(sha,c);return c;
 }
 async function tree(sha){
  if(sha===null)return new Map();
  if(trees.has(sha))return trees.get(sha);
  if(trees.size>=24)throw Error("OBSERVER_W4_AUTHOR_GIT_LIMIT");
  const t=await get("/git/trees/"+sha);if(t?.sha!==sha||t.truncated!==false||w4DirectGitTreeOid(t.tree)!==sha)throw Error("OBSERVER_W4_AUTHOR_GIT_TREE_OID");
  const m=new Map(t.tree.map(x=>[x.path,{path:x.path,sha:x.sha,mode:x.mode,type:x.type,...(x.type==="blob"?{size:x.size}:{})}]));
  trees.set(sha,m);return m;
 }
 async function locate(treeSha){
  let k=treeSha;
  for(let i=0;i<parts.length;i++){
   const x=(await tree(k)).get(parts[i]);if(!x)return null;
   if(i===parts.length-1){if(x.type!=="blob")throw Error("OBSERVER_W4_AUTHOR_GIT_PATH");return x;}
   if(x.type!=="tree")throw Error("OBSERVER_W4_AUTHOR_GIT_PATH");k=x.sha;
  }
  throw Error("OBSERVER_W4_AUTHOR_GIT_PATH");
 }
 const sameSiblings=(a,z,n)=>{const clean=x=>({path:x.path,sha:x.sha,mode:x.mode,type:x.type}),x=[...a].filter(([k])=>k!==n),y=[...z].filter(([k])=>k!==n);return x.length===y.length&&x.every(([k,r])=>z.has(k)&&C(clean(r))===C(clean(z.get(k))));};
 async function delta(a,z,i,expected){
  if(a===z)throw Error("OBSERVER_W4_AUTHOR_GIT_DELTA");
  const x=await tree(a),y=await tree(z),name=parts[i],old=x.get(name),now=y.get(name);
  if(!sameSiblings(x,y,name)||!now)throw Error("OBSERVER_W4_AUTHOR_GIT_DELTA");
  if(i===parts.length-1){
   if(now.type!=="blob"||now.mode!==expected.mode||now.sha!==expected.blob||old&&(old.type!=="blob"||old.mode!==expected.mode||old.sha===now.sha))throw Error("OBSERVER_W4_AUTHOR_GIT_DELTA");
  }else{
   if(now.type!=="tree"||old&&old.type!=="tree")throw Error("OBSERVER_W4_AUTHOR_GIT_DELTA");
   await delta(old?.sha??null,now.sha,i+1,expected);
  }
 }
 async function actual(o,c){
  const x=await locate(c.tree.sha);
  if(o.state==="ABSENT"){if(x!==null)throw Error("OBSERVER_W4_AUTHOR_GIT_ABSENCE");return 0;}
  if(o.state!=="PRESENT"||!x||x.sha!==o.blob||x.mode!==o.mode||!Number.isSafeInteger(x.size)||x.size<0||x.size>1024*1024)throw Error("OBSERVER_W4_AUTHOR_GIT_BLOB");
  if(!blobs.has(x.sha)){
   if(blobs.size>=3)throw Error("OBSERVER_W4_AUTHOR_GIT_LIMIT");
   const z=await get("/git/blobs/"+x.sha);
   if(z?.sha!==x.sha||z.encoding!=="base64"||typeof z.content!=="string"||z.size!==x.size)throw Error("OBSERVER_W4_AUTHOR_GIT_BLOB");
   const enc=z.content.replace(/\s/g,""),bytes=Buffer.from(enc,"base64");
   if(bytes.toString("base64")!==enc||bytes.length!==x.size||w4GitOid("blob",bytes)!==x.sha)throw Error("OBSERVER_W4_AUTHOR_GIT_BLOB");
   blobs.set(x.sha,{sha256:crypto.createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length});
  }
  const p=blobs.get(x.sha);if(p.sha256!==o.contentSha256||p.bytes!==x.size)throw Error("OBSERVER_W4_AUTHOR_GIT_BYTES");return p.bytes;
 }
 for(const [i,step] of steps.entries()){
  const a=await commit(step.from.commit),z=await commit(step.to.commit);
  if(z.parents.length!==1||z.parents[0].sha!==a.sha||z.message.trim()!=="V6 isolated exchange "+step.op)throw Error("OBSERVER_W4_AUTHOR_GIT_LINEAGE");
  const before=await actual(step.from,a),after=await actual(step.to,z);
  if(i<2&&after!==rows[i].row.preflight.byteLength||i===1&&before!==rows[1].admission.queue.candidate.git.bytes||i===2&&after!==rows[2].admission.queue.candidate.git.bytes)throw Error("OBSERVER_W4_AUTHOR_GIT_LENGTH");
  await delta(a.tree.sha,z.tree.sha,0,step.to);
  proofs.push({operationKey:step.op,parent:a.sha,commit:z.sha,beforeTree:a.tree.sha,afterTree:z.tree.sha,blob:step.to.blob,contentSha256:step.to.contentSha256,bytes:after,mode:step.to.mode});
 }
 if(C(first)!==C(await head())||!chain.stable())throw Error("OBSERVER_W4_AUTHOR_GIT_CHANGED");
 check();const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_GIT_HISTORY_V1",historySha256:digest(C(proofs)),commits:commits.size,trees:trees.size,blobs:blobs.size,exactPathTransitions:proofs.length,finalCommit:final.commit,gitHistoricalBytesVerified:true,gitTreeOidsVerified:true,commitLineageVerified:true,nativeArchiveContentVerified:false,fullProviderHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// The authoritative author checkpoint holds the exact prewrite record for
// every present side. A committed hash is not proof of a retained object.
const w4PrewriteCore=vm.runInNewContext(source+"\ncreateV6WorkspacePrivateVersions;");
async function observeW4AuthorPrewrite(v,chain,store,io,current){
 const t=v.ct.transfer,hash=x=>digest(C(x)),refs=chain.rows.flatMap(x=>x.row.preservation.refs),keys=refs.map(x=>x.key),data=S.build({...store,head:k=>k===v.A?v.v.author:null},v.A).loadKeys(keys),rows=data?.state?.receipts,objects=new Map(),byKey=new Map(),proofs=[];
 if(!rows||refs.length!==5||new Set(keys).size!==5||C(data.ptr)!==C(v.v.author)||!chain.stable()||!current())throw Error("OBSERVER_W4_PREWRITE_JOURNAL");
 const banned=new Set([v.ct.root.myDriveId,v.ct.root.workspaceId,v.ct.root.writeRootId,v.ct.initial.documentId,v.ct.initial.parentId,v.ct.journalFolderId,t.folderId,v.author.id,v.queue.id]),seen=new Set(),allowed=new Set(w4AuthorHistoryCore.texts().map(digest)),codec=b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex");
 // Validate the entire five-object plan before any object media read.
 for(const [index,x] of chain.rows.entries())for(const r of x.row.preservation.refs){
  const i=x.row.intent,o=r.side==="DRIVE"?i.drive:i.git,row=rows[r.key],expected={key:r.key,operationKey:i.key,side:r.side,path:i.path,profile:i.profile,name:"V6_WORKSPACE_VERSION_"+r.key,mime:"application/octet-stream",sha256:o.contentSha256,bytes:row?.bytes,objectId:row?.objectId,status:"PRIVATE_VERIFIED",version:r.version};
  if(!row||C(row)!==C(expected)||!id(row.objectId)||banned.has(row.objectId)||seen.has(row.objectId)||!allowed.has(row.sha256)||!Number.isSafeInteger(row.bytes)||row.bytes<1||row.bytes>Math.min(t.maxBytes,1024*1024))throw Error("OBSERVER_W4_PREWRITE_ROW");
  const text=w4AuthorHistoryCore.texts().find(s=>digest(s)===row.sha256);if(typeof text!=="string"||Buffer.byteLength(text,"utf8")!==row.bytes)throw Error("OBSERVER_W4_PREWRITE_LENGTH");
  seen.add(row.objectId);byKey.set(r.key,{row,index,text});
 }
 const exact=(m,row)=>m?.id===row.objectId&&m.name===row.name&&m.version===row.version&&m.mime===row.mime&&m.appProperties?.novelV6Writer===t.writerId&&m.appProperties?.novelV6Intent===row.key;
 for(const {row,index,text} of byKey.values()){
  const spec={id:row.objectId,parentId:t.folderId,version:row.version,mime:row.mime,bytes:row.bytes,bytesSha256:row.sha256},x=await observePrivateDriveObject(spec,{...io,current},{kind:"RAW"});
  if(x.rootId!==t.rootId||C(x.parent.parents)!==C([t.rootId])||!exact(x.before,row)||!exact(x.after,row)||!Buffer.from(x.bytes).equals(Buffer.from(text,"utf8"))||!chain.stable())throw Error("OBSERVER_W4_PREWRITE_OBJECT");
  objects.set(row.objectId,{spec,x,row});proofs.push({operationIndex:index,side:row.side,key:row.key,sha256:row.sha256,version:row.version,objectId:row.objectId,bytes:row.bytes,metadataSha256:hash(x.before),ancestrySha256:x.ancestrySha256});
 }
 const deny=()=>{throw Error("OBSERVER_W4_PREWRITE_WRITE_DENIED");},active=()=>current()&&chain.stable(),versions=w4PrewriteCore(S,{held:active,checkBinding:b=>active()&&C(b)===C(t),digestText:digest,digestBytes:codec,allocateId:deny,createPrivate:deny,privateOwnerOnly:k=>active()&&objects.has(k),readPrivate:k=>{if(!active()||!objects.has(k))throw Error("OBSERVER_W4_PREWRITE_UNOBSERVED");const v=objects.get(k).x;return {meta:v.after,bytes:v.bytes.slice()};}},t,{get:k=>{if(!active()||!byKey.has(k))throw Error("OBSERVER_W4_PREWRITE_UNOBSERVED");return byKey.get(k).row;},put:deny});
 for(const x of chain.rows){
  const i=x.row.intent,w=x.row.preservation,expected={verified:true,key:i.key,driveSha256:w.driveSha256,gitSha256:w.gitSha256,refs:w.refs};
  if(C(versions.verify(i.key,i.drive,i.git))!==C(expected))throw Error("OBSERVER_W4_PREWRITE_RECONSTRUCTION");
 }
 for(const {spec,x,row} of objects.values()){
  const y=await observePrivateDriveObject(spec,{...io,current},{kind:"RAW",metadataOnly:true});
  if(!exact(y.before,row)||C(x.after)!==C(y.before)||x.ancestrySha256!==y.ancestrySha256)throw Error("OBSERVER_W4_PREWRITE_DRIFT");
 }
 if(!active())throw Error("OBSERVER_W4_PREWRITE_REVOKED");
 const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_PREWRITE_HISTORY_V1",operations:3,objects:proofs.length,driveProjections:3,gitProjections:2,objectsSha256:hash(proofs),operationReceiptSetSha256:hash(chain.rows.map(x=>x.row.preservation.receiptSha256)),privatePrewriteBytesVerified:true,nativeArchiveContentVerified:false,fullProviderHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:hash(body)};
}

// Reuse the actual complete candidate's pure native evidence readers. The
// async REST adapter below prefetches only transaction-derived immutable
// pointers and exact private objects; the shared synchronous core never
// gets access to network, mutation, arbitrary IDs or live historical source.
let w4NativeCoreCache=null;
function w4NativeCore(){
 if(w4NativeCoreCache)return w4NativeCoreCache;
 const {MODULES,buildV6}=require("./build.cjs"),root=path.resolve(__dirname,".."),modules=Object.fromEntries(MODULES.map(p=>[p,fs.readFileSync(path.join(root,p),"utf8")])),built=buildV6(modules,digest);
 w4NativeCoreCache=new Function(built.code+"\nreturn {witness:createV6WorkspaceNativeWitness,inspect:inspectV6NativeDocument,plan:v6NativeEvidencePlan,key:v6NativeEvidenceKey,format:createV6FormatPolicy,patch:v6WorkspacePlainDocPlan,taskPlan:v6NativeTaskPlan};")();
 return w4NativeCoreCache;
}
async function observeW4AuthorNativeArchive(v,chain,io,current){
 const ar=v.v.nativeArchive,core=w4NativeCore(),hash=x=>digest(C(x)),db=x=>crypto.createHash("sha256").update(Buffer.from(x)).digest("hex"),encode=x=>Array.from(Buffer.from(x,"utf8")),texts=w4AuthorHistoryCore.texts(),DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",token=io.token(),check=()=>{if(!current()||io.token()!==token||!chain.stable())throw Error("OBSERVER_W4_NATIVE_ARCHIVE_REVOKED");};
 if(!ar)throw Error("OBSERVER_W4_NATIVE_ARCHIVE_INPUT_REQUIRED");check();
 const allFolders=new Set([v.ct.root.myDriveId,v.ct.root.workspaceId,v.ct.root.writeRootId,v.ct.initial.documentId,v.ct.initial.parentId,v.author.id,v.queue.id,...Object.values(ar).flatMap(x=>[x.binding.folderId,x.binding.journalFolderId,x.head.id])]),objects=new Map(),copies=new Map(),journals={},bindings=Object.fromEntries(Object.entries(ar).map(([k,x])=>[k,x.binding])),deny=()=>{throw Error("OBSERVER_W4_NATIVE_ARCHIVE_WRITE_DENIED");};
 for(const [kind,name] of [["native","v6_native_copy"],["evidence","v6_native_evidence"],["transfer","v6_transfer_journal"]]){
  const x=ar[kind],b=x.binding,reader=createW4PrivateJournalReader({journalFolderId:b.journalFolderId,myDriveId:b.rootId,requireDirectParent:true},b.writerId,io,current,17),ref=r=>{if(!r||!id(r.id)||!sha256(r.sha256)||r.id!==x.head.id&&allFolders.has(r.id))throw Error("OBSERVER_W4_NATIVE_JOURNAL_REF");return {...r,storageScope:name};},manifest=await reader.read(ref(x.head));
  if(manifest?.schema!==1||manifest.scope!==name||!Array.isArray(manifest.shards)||manifest.shards.length!==16||manifest.header?.binding!==x.bindingHead.digest)throw Error("OBSERVER_W4_NATIVE_JOURNAL_MANIFEST");
  const storeIO={...reader.storage,digest,head:k=>{check();return k===name?x.head:k===(name==="v6_transfer_journal"?"v6_transfer_binding":name+"_binding")?x.bindingHead:deny();},lock:fn=>{check();return fn();},put:deny,setHead:deny},store=S.build(storeIO,name);
  journals[kind]={b,reader,storeIO,async rows(keys){
   check();if(!Array.isArray(keys)||keys.length>128||keys.some(k=>!sha256(k)))throw Error("OBSERVER_W4_NATIVE_JOURNAL_KEYS");
   for(const bucket of new Set(keys.map(w4QueueHistoryCore.bucket)))await reader.read(ref(manifest.shards[bucket]));
   const q=store.loadKeys(keys);if(!q||C(q.ptr)!==C(x.head)||q.state.binding!==x.bindingHead.digest)throw Error("OBSERVER_W4_NATIVE_JOURNAL_STATE");
   return keys.map(k=>q.state.rows[k]||null);
  }};
 }
 const reserve=(k,collection)=>{if(!id(k)||allFolders.has(k)||objects.has(k)&&collection!==objects||copies.has(k)&&collection!==copies)throw Error("OBSERVER_W4_NATIVE_OBJECT_COLLISION");};
 const location=(x,b)=>x.rootId===b.rootId&&C(x.parent.parents)===C([b.rootId]);
 const docs=async k=>{check();const d=await remoteRead("https://docs.googleapis.com/v1/documents/"+encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE",token,io.fetch,8*1024*1024);check();if(d?.documentId!==k)throw Error("OBSERVER_W4_NATIVE_DOC_ID");return d;};
 async function binary(row,b,key,version,mime,name){
  if(!row||row.key!==key||row.mime!==mime||row.name!==name||!sha256(row.sha256)||!Number.isSafeInteger(row.bytes)||row.bytes<1||row.bytes>Math.min(b.maxBytes,8*1024*1024)||typeof version!=="string"||!/^\d{1,40}$/.test(version))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_ROW");
  reserve(row.objectId,objects);const spec={id:row.objectId,parentId:b.folderId,version,mime,bytes:row.bytes,bytesSha256:row.sha256};
  if(objects.has(row.objectId)){const z=objects.get(row.objectId);if(C(z.spec)!==C(spec)||z.key!==key)throw Error("OBSERVER_W4_NATIVE_OBJECT_COLLISION");return z.x.bytes;}
  if(objects.size>=72)throw Error("OBSERVER_W4_NATIVE_ARCHIVE_LIMIT");
  const exact=m=>m.name===name&&m.appProperties?.novelV6Writer===b.writerId&&m.appProperties?.novelV6Intent===key,x=await observePrivateDriveObject(spec,{...io,current},{kind:"RAW"});
  if(!location(x,b)||!exact(x.before)||!exact(x.after))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_LOCATION");
  objects.set(row.objectId,{spec,x,key,exact});return x.bytes;
 }
 const results=[],unique=new Set();
 for(const [index,x] of chain.rows.entries()){
  check();const i=x.row.intent,d=i.drive,sp=v.ct.spec,n=bindings.native,e=bindings.evidence,t=bindings.transfer,nkey=digest(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,d.id,d.version])),ek=(kind,item="")=>core.key(digest,e,d.id,d.version,kind,item),representation=core.format().planPrivate({id:d.id,name:"archive",version:d.version,mime:DOC,trashed:false}).representations?.find(r=>r.key==="NATIVE_DOCX"),tkey=representation&&digest(JSON.stringify([t.writerId,t.folderId,t.rootId,d.id,d.version,representation.key,representation.mime,representation.path]));
  if(!representation||!sha256(tkey))throw Error("OBSERVER_W4_NATIVE_TRANSFER_PLAN");
  if(!unique.has(d.version)){
   unique.add(d.version);if(unique.size>2)throw Error("OBSERVER_W4_NATIVE_ARCHIVE_VERSIONS");
   const [nr]=await journals.native.rows([nkey]),[structure,rev]=await journals.evidence.rows([ek("STRUCTURE"),ek("REVISION_INDEX")]),[transfer]=await journals.transfer.rows([tkey]);
   if(!nr||nr.phase!=="COPY_OBSERVED"||nr.key!==nkey||nr.sourceId!==d.id||nr.sourceVersion!==d.version||nr.name!=="V6_NATIVE_"+nkey||!sha256(nr.sha256)||!id(nr.objectId)||!/^\d{1,40}$/.test(nr.copyVersion||""))throw Error("OBSERVER_W4_NATIVE_COPY_ROW");
   reserve(nr.objectId,copies);if(copies.has(nr.objectId))throw Error("OBSERVER_W4_NATIVE_OBJECT_COLLISION");
   const spec={id:nr.objectId,parentId:n.folderId,version:nr.copyVersion,mime:DOC},exact=m=>m.name===nr.name&&m.appProperties?.novelV6Writer===n.writerId&&m.appProperties?.novelV6Native===nkey,a=await observePrivateDriveObject(spec,{...io,current},{kind:"METADATA"});
   if(!location(a,n)||!exact(a.before)||!exact(a.after))throw Error("OBSERVER_W4_NATIVE_COPY_LOCATION");
   const doc=await docs(nr.objectId),z=await observePrivateDriveObject(spec,{...io,current},{kind:"METADATA"});
   if(!exact(z.before)||C(a.after)!==C(z.before)||a.ancestrySha256!==z.ancestrySha256||core.inspect(doc,digest).sha256!==nr.sha256)throw Error("OBSERVER_W4_NATIVE_COPY_STRUCTURE");
   copies.set(nr.objectId,{spec,x:z,doc,key:nkey,exact});
   const evidence=async(row,kind,item,mime)=>{
    const k=ek(kind,item);
    if(row?.phase!=="VERIFIED"||row.kind!==kind||row.item!==item||row.sourceId!==d.id||row.sourceVersion!==d.version)throw Error("OBSERVER_W4_NATIVE_EVIDENCE_ROW");
    return binary(row,e,k,row.copyVersion,mime,"V6_EVIDENCE_"+k);
   };
   const sb=await evidence(structure,"STRUCTURE","","application/json"),archivedDoc=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(sb))),plan=core.plan(archivedDoc,true);
   if(archivedDoc.documentId!==d.id||plan.images.length||plan.unresolved.length||core.inspect(archivedDoc,digest).sha256!==nr.sha256)throw Error("OBSERVER_W4_NATIVE_LITERAL_ARCHIVE");
   const rb=await evidence(rev,"REVISION_INDEX","","application/json"),ri=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(rb))),ids=rev.summary?.revisionIds;
   if(rev.summary?.apiPagesComplete!==true||rev.summary?.providerHistoryMayBeIncomplete!==true||!Array.isArray(ids)||ids.length<1||ids.length>32||new Set(ids).size!==ids.length||ids.some(k=>!id(k))||ri.sourceId!==d.id||ri.sourceVersion!==d.version||ri.providerHistoryMayBeIncomplete!==true||!Array.isArray(ri.revisions)||C(ri.revisions.map(r=>r.id))!==C(ids))throw Error("OBSERVER_W4_NATIVE_REVISION_INDEX");
   const revisionRows=await journals.evidence.rows(ids.map(k=>ek("REVISION_DOCX",k)));
   for(const [j,k] of ids.entries()){
    const row=revisionRows[j];if(row?.summary?.revisionId!==k||row.summary.binaryDiagnostic?.crcVerified!==true)throw Error("OBSERVER_W4_NATIVE_REVISION_EXPORT");
    await evidence(row,"REVISION_DOCX",k,DOCX);
   }
   if(transfer?.status!=="PRIVATE_VERIFIED"||transfer.sourceId!==d.id||transfer.sourceVersion!==d.version||transfer.path!==representation.path||transfer.representation!=="NATIVE_DOCX"||transfer.mime!==DOCX||typeof transfer.name!=="string"||!transfer.name)throw Error("OBSERVER_W4_NATIVE_TRANSFER_ROW");
   await binary(transfer,t,tkey,transfer.destinationVersion,DOCX,transfer.name);
  }
  const source=texts.find(s=>digest(s)===d.contentSha256),targetDigest=index===0?chain.rows[1].row.intent.drive.contentSha256:index===2?chain.rows[2].after.d.contentSha256:null,target=texts.find(s=>targetDigest?digest(s)===targetDigest:s!==source&&s.endsWith("\n")===source?.endsWith("\n"));
  if(typeof source!=="string"||typeof target!=="string")throw Error("OBSERVER_W4_NATIVE_LITERAL_TEXT");
  const active=()=>current()&&chain.stable(),lookup=k=>{check();const v=objects.get(k)||copies.get(k);if(!v)throw Error("OBSERVER_W4_NATIVE_UNOBSERVED");return v;},privateIO={held:active,archiveCurrent:(o,s)=>active()&&C(o)===C(d)&&C(s)===C(sp),checkBinding:b=>active()&&Object.values(bindings).some(x=>C(b)===C(x)),meta:k=>lookup(k).x.after,ownerOnly:k=>active()&&(objects.has(k)||copies.has(k)),document:k=>{const v=lookup(k);if(!v.doc)throw Error("OBSERVER_W4_NATIVE_UNOBSERVED_DOC");return v.doc;},privateDocument:(k)=>{const v=lookup(k);if(!v.doc)throw Error("OBSERVER_W4_NATIVE_UNOBSERVED_DOC");return v.doc;},digestText:digest,digestBytes:db,readPrivate:(k,b)=>{const v=lookup(k);if(!objects.has(k)||v.spec.parentId!==b.folderId)throw Error("OBSERVER_W4_NATIVE_UNOBSERVED_BYTES");return {meta:v.x.after,bytes:v.x.bytes.slice()};},nativeStorage:journals.native.storeIO,evidenceStorage:journals.evidence.storeIO,transferStorage:journals.transfer.storeIO};
  const w=core.witness(S,privateIO,bindings).verifyArchivedLiteral(sp,d,x.row.preservation.nativeEvidenceSha256,encode(source),encode(target));
  if(w?.verified!==true||w.archived!==true||w.literalProjectionVerified!==true||w.fullProviderHistoryVerified!==false||w.coverage?.renderedImages!==0||w.coverage?.originalUploadDisposition!=="NO_IMAGE_LOCATORS_OBSERVED"||typeof w.sourceRevisionId!=="string"||!w.sourceRevisionId||!sha256(w.literalPatchSha256)||!w.fresh())throw Error("OBSERVER_W4_NATIVE_ARCHIVE_RECONSTRUCTION");
  if(index===0&&(chain.rows[1].actor.plan.revisionId!==w.sourceRevisionId||chain.rows[1].actor.plan.patchSha256!==w.literalPatchSha256)||index===1&&x.actor.response.revisionId!==w.sourceRevisionId||index===2&&(x.row.preflight.nativePatch.revisionId!==w.sourceRevisionId||x.row.preflight.nativePatch.patchSha256!==w.literalPatchSha256))throw Error("OBSERVER_W4_NATIVE_REVISION_PATCH");
  results.push({index,operationKey:i.key,sourceVersion:d.version,evidenceSha256:w.evidenceSha256,sourceRevisionSha256:digest(w.sourceRevisionId),literalPatchSha256:w.literalPatchSha256,listedRevisionExports:w.coverage.listedRevisionExports});
 }
 const journalProofs=[];for(const [k,j] of Object.entries(journals)){const set=await j.reader.finish();journalProofs.push({kind:k,objects:set.length,sha256:hash(set)});}
 for(const z of [...objects.values(),...copies.values()]){
  const raw=z.spec.mime!==DOC,y=await observePrivateDriveObject(z.spec,{...io,current},raw?{kind:"RAW",metadataOnly:true}:{kind:"METADATA"});
  if(!z.exact(y.before)||C(z.x.after)!==C(y.before)||z.x.ancestrySha256!==y.ancestrySha256)throw Error("OBSERVER_W4_NATIVE_ARCHIVE_DRIFT");
 }
 check();
 const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_NATIVE_ARCHIVE_HISTORY_V1",operations:3,versions:unique.size,copies:copies.size,binaryObjects:objects.size,journalObjects:journalProofs.reduce((n,x)=>n+x.objects,0),journalSha256:hash(journalProofs),objectsSha256:hash([...objects.values(),...copies.values()].map(z=>({id:z.spec.id,version:z.spec.version,key:z.key,metadataSha256:hash(z.x.before),ancestrySha256:z.x.ancestrySha256,contentSha256:z.spec.bytesSha256??core.inspect(z.doc,digest).sha256})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)),historySha256:hash(results),nativeArchiveContentVerified:true,literalPatchCommitmentsVerified:true,availableRevisionArchiveBytesVerified:true,originalUploadBytesVerified:false,fullProviderHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:hash(body)};
}

// Independently bind the final literal Docs export to the committed author
// dispatch, including its exact isolated path, provider version and Docs revision.
// Drive's version and Docs revision are distinct; do not substitute either.
async function observeW4AuthorFinalDocs(v,chain,io,current){
 const d=chain.rows[2].after.d,g=chain.rows[2].after.g,x=chain.rows[2].dispatch,ct=v.ct,sp=ct.spec,token=io.token(),core=w4NativeCore(),texts=w4AuthorHistoryCore.texts(),text=texts.find(t=>digest(t)===d.contentSha256),other=texts.find(t=>t!==text&&t.endsWith("\n")===text?.endsWith("\n")),check=()=>{if(!current()||io.token()!==token||!chain.stable())throw Error("OBSERVER_W4_AUTHOR_FINAL_REVOKED");};
 if(!x||d.id!==ct.initial.documentId||d.parentId!==ct.initial.parentId||d.path!==sp.path||d.profile!==sp.profile||d.contentSha256!==g.contentSha256||x.documentId!==d.id||x.version!==d.version||x.sha256!==d.contentSha256||typeof x.revisionId!=="string"||!x.revisionId||typeof text!=="string"||typeof other!=="string"||!id(d.id)||!id(d.parentId)||typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("OBSERVER_W4_AUTHOR_FINAL_SCOPE");
 check();
 const expected=Buffer.from(text,"utf8"),spec={id:d.id,parentId:d.parentId,version:d.version,mime:"application/vnd.google-apps.document"},suffix=ct.binding.ref.split("validation/novel-v6-workspace-")[1],layout=[{id:d.parentId,name:"測試"},{id:ct.root.writeRootId,name:"小說"},{id:ct.root.workspaceId,name:"V6_WORKSPACE_FIXTURE_"+suffix}],policy={kind:"METADATA",expectedAncestors:layout},readMeta=()=>observePrivateDriveObject(spec,{...io,current},policy),readDoc=async()=>{check();const z=await remoteRead("https://docs.googleapis.com/v1/documents/"+encodeURIComponent(d.id)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE",token,io.fetch,8*1024*1024);check();const proof=core.patch(z,Array.from(expected),Array.from(Buffer.from(other,"utf8")),sp.profile);if(z?.documentId!==d.id||z.revisionId!==x.revisionId||proof.status!=="DOC_LITERAL_PATCH"||proof.documentId!==d.id||proof.revisionId!==x.revisionId)throw Error("OBSERVER_W4_AUTHOR_FINAL_DOCS");return z;};
 const a=await readMeta();if(a.rootId!==ct.root.myDriveId||a.before.name!==d.name)throw Error("OBSERVER_W4_AUTHOR_FINAL_LOCATION");
 const doc=await readDoc(),u=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(d.id)+"/export");u.searchParams.set("mimeType","text/plain");
 check();const r=await io.fetch(u,{method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+token,Accept:"application/octet-stream"}});
 if(r.status!==200||!r.body?.getReader)throw Error("OBSERVER_W4_AUTHOR_FINAL_EXPORT");
 const reader=r.body.getReader(),parts=[];let size=0;
 try{for(;;){const q=await reader.read();if(q.done)break;size+=q.value.byteLength;if(size>expected.length)throw Error("OBSERVER_W4_AUTHOR_FINAL_EXPORT_BYTES");parts.push(Buffer.from(q.value));}}finally{await reader.cancel().catch(()=>{});}
 check();const bytes=Buffer.concat(parts);if(!bytes.equals(expected)||crypto.createHash("sha256").update(bytes).digest("hex")!==d.contentSha256)throw Error("OBSERVER_W4_AUTHOR_FINAL_EXPORT_BYTES");
 const lastDoc=await readDoc(),b=await readMeta();check();
 if(C(doc)!==C(lastDoc)||C(a.after)!==C(b.before)||a.ancestrySha256!==b.ancestrySha256||b.rootId!==a.rootId)throw Error("OBSERVER_W4_AUTHOR_FINAL_CHANGED");
 const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_FINAL_DOCS_V1",contentSha256:d.contentSha256,bytes:bytes.length,version:d.version,revisionSha256:digest(x.revisionId),metadataSha256:digest(C(b.after)),ancestrySha256:b.ancestrySha256,documentSha256:digest(C(doc)),literalExportVerified:true,requiredRevisionVerified:true,privateLocationVerified:true,atomicSnapshotVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
// These are the three existing GAS provider terminal observations, not
// additional receipt artifacts. Reconstruct their complete canonical bodies
// only after the actual independent history readers all succeed.
const W4_AUTHOR_PROVIDER_KINDS=["AUTHOR_HISTORY_CREATE","AUTHOR_HISTORY_D2G","AUTHOR_HISTORY_G2D"];
async function observeW4AuthorProviderTerminals(v,chain,records,proofs,io,current){
 const {gitHistory,prewriteHistory,nativeArchiveHistory,finalDocs}=proofs,check=()=>{if(!current()||!chain.stable())throw Error("OBSERVER_W4_AUTHOR_TERMINALS_REVOKED");};
 if(chain.status!=="W4A_HISTORY_CHAIN_RECHECKED"||chain.rows.length!==3||chain.missingAdmissions.length||chain.missingActors.length||!gitHistory?.gitHistoricalBytesVerified||!gitHistory.gitTreeOidsVerified||!gitHistory.commitLineageVerified||gitHistory.exactPathTransitions!==3||!prewriteHistory?.privatePrewriteBytesVerified||prewriteHistory.operations!==3||!nativeArchiveHistory?.nativeArchiveContentVerified||!nativeArchiveHistory.literalPatchCommitmentsVerified||nativeArchiveHistory.operations!==3||!finalDocs?.literalExportVerified||!finalDocs.requiredRevisionVerified||!finalDocs.privateLocationVerified||!Object.values(proofs).every(x=>x&&sha256(x.seal)))throw Error("OBSERVER_W4_AUTHOR_TERMINALS_INCOMPLETE");
 check();const final=chain.rows[2].after,head=await readPublicGitResponse("/git/ref/heads/"+v.ct.binding.ref,io.gitFetch);check();
 if(head?.ref!=="refs/heads/"+v.ct.binding.ref||head.object?.type!=="commit"||head.object.sha!==final.g.commit||gitHistory.finalCommit!==final.g.commit||finalDocs.contentSha256!==final.d.contentSha256||finalDocs.version!==final.d.version||finalDocs.revisionSha256!==digest(chain.rows[2].dispatch.revisionId))throw Error("OBSERVER_W4_AUTHOR_TERMINALS_FINAL_CHANGED");
 const observations=W4_AUTHOR_PROVIDER_KINDS.map((scenario,index)=>{
  const x=chain.rows[index],t=records.find(r=>r.observation.scenario===scenario),c=t?.observation.component;
  // Keep the complete GAS return contract, including its negative authority
  // fields. No producer hash is used to construct the observation itself.
  const observation={status:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false,operationIndex:index,operationSha256:digest(C(x.row.intent)),manifestSha256:chain.manifestSha256,phaseHistoryVerified:true,admissionSnapshotVerified:!!x.admission,actorReceiptVerified:index===0?false:!!x.actor,gitHistoricalBytesVerified:true,privatePrewriteBytesVerified:true,nativeArchiveLiteralVerified:true,fullProviderHistoryVerified:false};
  const observationSha256=digest(C(observation));
  if(!c||c.stateSha256!==v.tr.observation.component.stateSha256||c.observationSha256!==observationSha256||c.terminalStatus!==observation.status)throw Error("OBSERVER_W4_AUTHOR_PROVIDER_TERMINAL_MISMATCH_"+scenario);
  return {scenario,transportSeal:t.seal,terminalComponentSeal:c.seal,observationSha256,observation};
 });
 check();const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_PROVIDER_TERMINALS_V1",stateSha256:v.tr.observation.component.stateSha256,gitHistorySeal:gitHistory.seal,prewriteHistorySeal:prewriteHistory.seal,nativeArchiveHistorySeal:nativeArchiveHistory.seal,finalDocsSeal:finalDocs.seal,finalCommit:final.g.commit,observations,providerTerminalObservationsReconstructed:true,atomicSnapshotVerified:false,fullProviderHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
async function observeW4AuthorHistory(scope,w4Scope,records,io){
 const v=w4AuthorHistoryInput(scope,w4Scope,records),start=io.now(),pin=C([scope,w4Scope,records]),token=io.token(),current=()=>io.current()===true&&io.token()===token&&C([scope,w4Scope,records])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000;
 if(!current()||typeof token!=="string"||!token)throw Error("OBSERVER_W4_AUTHOR_HISTORY_REVOKED");
 const journal=createW4PrivateJournalReader(scope,w4Scope.executable.scriptId,io,current,19),{read,storage}=journal;
 // The author manifest has exactly 16 immutable shards. Read all of this
 // fixed synthetic transaction journal (no unrelated provider objects);
 // the final queue requires only the one row shard. Maximum 19 objects.
 const am=await read(v.author),qm=await read(v.queue);
 if(am?.schema!==1||am.scope!==v.A||!Array.isArray(am.shards)||am.shards.length!==16||qm?.schema!==1||qm.scope!==v.Q||!Array.isArray(qm.shards)||qm.shards.length!==16)throw Error("OBSERVER_W4_AUTHOR_HISTORY_MANIFEST");
 for(const ref of am.shards)await read(v.ref(ref,v.A));
 await read(v.ref(qm.shards[w4QueueHistoryCore.bucket(v.rowKey)],v.Q));
 const deny=()=>{throw Error("OBSERVER_W4_AUTHOR_HISTORY_WRITE_DENIED");},head=k=>{if(!current())throw Error("OBSERVER_W4_AUTHOR_HISTORY_REVOKED");if(k===v.ns)return v.v.author;if(k===v.qn)return v.v.queue;throw Error("OBSERVER_W4_AUTHOR_HISTORY_NAMESPACE");},store={...storage,digest,head,lock:fn=>{if(!current())throw Error("OBSERVER_W4_AUTHOR_HISTORY_REVOKED");return fn();},put:deny,setHead:deny},allowed=new Set(w4AuthorHistoryCore.texts().map(digest)),chain=w4AuthorHistoryCore.history(S,{...v.ct,progress:v.v.progress,storage:store,digest,current,allowedDigest:x=>allowed.has(x)}),q=S.build({...store,head:k=>k===v.Q?head(v.qn):deny()},v.Q).loadKeys([v.rowKey]),observation=w4AuthorHistoryCore.admission(S,chain,q,v.rowKey);
 if(!observation||digest(C(observation))!==v.tr.observation.component.observationSha256||!chain.stable()||!current())throw Error("OBSERVER_W4_AUTHOR_HISTORY_RECONSTRUCTION");
 const gitHistory=typeof io.gitFetch==="function"?await observeW4AuthorGitObjects(v,chain,io,current):null;
 const prewriteHistory=io.inspectPrewrite===true?await observeW4AuthorPrewrite(v,chain,store,io,current):null;
 const nativeArchiveHistory=io.inspectNative===true?await observeW4AuthorNativeArchive(v,chain,io,current):null;
 const finalDocs=io.inspectFinal===true?await observeW4AuthorFinalDocs(v,chain,io,current):null;
 const providerTerminals=io.inspectProvider===true?await observeW4AuthorProviderTerminals(v,chain,records,{gitHistory,prewriteHistory,nativeArchiveHistory,finalDocs},io,current):null;
 const objects=await journal.finish(),objectsSha256=digest(C(objects)),stateSha256=v.tr.observation.component.stateSha256,observationSha256=v.tr.observation.component.observationSha256,terminalComponentSeal=v.tr.observation.component.seal,artifact={kind:"W4_AUTHOR_ADMISSION_JOURNAL",sha256:digest(C(["W4_AUTHOR_ADMISSION_JOURNAL_V1",terminalComponentSeal,stateSha256,observationSha256,objectsSha256]))},gitArtifact=gitHistory?{kind:"W4_AUTHOR_GIT_HISTORY",sha256:digest(C(["W4_AUTHOR_GIT_HISTORY_V1",terminalComponentSeal,stateSha256,objectsSha256,gitHistory.seal]))}:null,prewriteArtifact=prewriteHistory?{kind:"W4_AUTHOR_PREWRITE_HISTORY",sha256:digest(C(["W4_AUTHOR_PREWRITE_HISTORY_V1",terminalComponentSeal,stateSha256,objectsSha256,prewriteHistory.seal]))}:null,nativeArchiveArtifact=nativeArchiveHistory?{kind:"W4_AUTHOR_NATIVE_ARCHIVE_HISTORY",sha256:digest(C(["W4_AUTHOR_NATIVE_ARCHIVE_HISTORY_V1",terminalComponentSeal,stateSha256,objectsSha256,nativeArchiveHistory.seal]))}:null;
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_AUTHOR_HISTORY_COMPONENT_V1",scopeSeal:scope.seal,w4ScopeSeal:w4Scope.seal,transportSeal:v.tr.seal,scenario:"WHEEL_ADMISSION",stateSha256,observationSha256,terminalComponentSeal,objects:objects.length,objectsSha256,artifact,gitHistory,gitArtifact,prewriteHistory,prewriteArtifact,privatePrewriteBytesVerified:!!prewriteHistory,nativeArchiveHistory,nativeArchiveArtifact,...(io.inspectFinal===true?{finalDocs,finalDocsVerified:!!finalDocs}:{}),...(io.inspectProvider===true?{providerTerminals}:{}),admissions:3,actorReceipts:2,operations:3,phaseReceipts:12,startedAt:start,observedAt:io.now(),providerJournalReconstructed:true,gitHistoricalBytesVerified:!!gitHistory,nativeArchiveContentVerified:!!nativeArchiveHistory,fullProviderHistoryVerified:false,atomicSnapshotVerified:false,independentGateInspectionVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
function compareW4AuthorJournalArtifact(scope,records,component,receiptArtifacts){
 const terminal=compareW4TerminalReceiptArtifacts(scope,records,receiptArtifacts),kind="W4_AUTHOR_ADMISSION_JOURNAL",tr=records.find(r=>r.observation.scenario==="WHEEL_ADMISSION"),found=receiptArtifacts.find(x=>x.kind===kind),gitFound=receiptArtifacts.find(x=>x.kind==="W4_AUTHOR_GIT_HISTORY"),prewriteFound=receiptArtifacts.find(x=>x.kind==="W4_AUTHOR_PREWRITE_HISTORY"),nativeFound=receiptArtifacts.find(x=>x.kind==="W4_AUTHOR_NATIVE_ARCHIVE_HISTORY");let expected=null,gitExpected=null,prewriteExpected=null,nativeExpected=null,providerExpected=[],providerMatches=false;
 if(component!==null){
  const {seal,...b}=component,c=tr?.observation.component;
  if(!tr||b.schema!==1||b.kind!=="WORKSPACE_OWNER_W4_AUTHOR_HISTORY_COMPONENT_V1"||b.w4ScopeSeal!==scope.seal||b.transportSeal!==tr.seal||b.scenario!=="WHEEL_ADMISSION"||b.stateSha256!==c.stateSha256||b.observationSha256!==c.observationSha256||b.terminalComponentSeal!==c.seal||![seal,b.scopeSeal,b.objectsSha256].every(sha256)||digest(C(b))!==seal||!Number.isSafeInteger(b.objects)||b.objects<3||b.objects>19||b.admissions!==3||b.actorReceipts!==2||b.operations!==3||b.phaseReceipts!==12||!Number.isSafeInteger(b.startedAt)||!Number.isSafeInteger(b.observedAt)||b.startedAt<0||b.observedAt<b.startedAt||b.observedAt-b.startedAt>3600000||b.providerJournalReconstructed!==true||b.gitHistoricalBytesVerified!==(b.gitHistory!==null)||b.privatePrewriteBytesVerified!==(b.prewriteHistory!==null)||b.nativeArchiveContentVerified!==(b.nativeArchiveHistory!==null)||[b.fullProviderHistoryVerified,b.atomicSnapshotVerified,b.independentGateInspectionVerified,b.phaseAuthorityVerified,b.gatePassed,b.releaseAuthorized].some(x=>x!==false))throw Error("OBSERVER_W4_AUTHOR_HISTORY_COMPONENT");
  expected={kind,sha256:digest(C(["W4_AUTHOR_ADMISSION_JOURNAL_V1",b.terminalComponentSeal,b.stateSha256,b.observationSha256,b.objectsSha256]))};
  if(C(expected)!==C(b.artifact))throw Error("OBSERVER_W4_AUTHOR_HISTORY_COMPONENT");
  if(b.gitHistory!==null){
   const {seal:gs,...gb}=b.gitHistory||{};
   if(gb.schema!==1||gb.kind!=="WORKSPACE_W4_AUTHOR_GIT_HISTORY_V1"||!sha256(gs)||digest(C(gb))!==gs||!sha256(gb.historySha256)||gb.commits!==4||!Number.isSafeInteger(gb.trees)||gb.trees<4||gb.trees>24||!Number.isSafeInteger(gb.blobs)||gb.blobs<1||gb.blobs>3||gb.exactPathTransitions!==3||!gitSha(gb.finalCommit)||[gb.gitHistoricalBytesVerified,gb.gitTreeOidsVerified,gb.commitLineageVerified].some(x=>x!==true)||[gb.nativeArchiveContentVerified,gb.fullProviderHistoryVerified,gb.gatePassed,gb.releaseAuthorized].some(x=>x!==false))throw Error("OBSERVER_W4_AUTHOR_GIT_HISTORY_COMPONENT");
   gitExpected={kind:"W4_AUTHOR_GIT_HISTORY",sha256:digest(C(["W4_AUTHOR_GIT_HISTORY_V1",b.terminalComponentSeal,b.stateSha256,b.objectsSha256,gs]))};
  }
  if(C(gitExpected)!==C(b.gitArtifact))throw Error("OBSERVER_W4_AUTHOR_GIT_HISTORY_COMPONENT");
  if(b.prewriteHistory!==null){const {seal:ps,...pb}=b.prewriteHistory||{};if(pb.schema!==1||pb.kind!=="WORKSPACE_W4_AUTHOR_PREWRITE_HISTORY_V1"||!sha256(ps)||digest(C(pb))!==ps||pb.operations!==3||pb.objects!==5||pb.driveProjections!==3||pb.gitProjections!==2||![pb.objectsSha256,pb.operationReceiptSetSha256].every(sha256)||pb.privatePrewriteBytesVerified!==true||[pb.nativeArchiveContentVerified,pb.fullProviderHistoryVerified,pb.gatePassed,pb.releaseAuthorized].some(x=>x!==false))throw Error("OBSERVER_W4_PREWRITE_COMPONENT");prewriteExpected={kind:"W4_AUTHOR_PREWRITE_HISTORY",sha256:digest(C(["W4_AUTHOR_PREWRITE_HISTORY_V1",b.terminalComponentSeal,b.stateSha256,b.objectsSha256,ps]))};}
  if(C(prewriteExpected)!==C(b.prewriteArtifact))throw Error("OBSERVER_W4_PREWRITE_COMPONENT");
  if(b.nativeArchiveHistory!==null){const {seal:ns,...nb}=b.nativeArchiveHistory||{};if(nb.schema!==1||nb.kind!=="WORKSPACE_W4_AUTHOR_NATIVE_ARCHIVE_HISTORY_V1"||!sha256(ns)||digest(C(nb))!==ns||nb.operations!==3||nb.versions!==2||nb.copies!==2||!Number.isSafeInteger(nb.binaryObjects)||nb.binaryObjects<8||nb.binaryObjects>72||!Number.isSafeInteger(nb.journalObjects)||nb.journalObjects<6||nb.journalObjects>51||![nb.journalSha256,nb.objectsSha256,nb.historySha256].every(sha256)||[nb.nativeArchiveContentVerified,nb.literalPatchCommitmentsVerified,nb.availableRevisionArchiveBytesVerified].some(x=>x!==true)||[nb.originalUploadBytesVerified,nb.fullProviderHistoryVerified,nb.gatePassed,nb.releaseAuthorized].some(x=>x!==false))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_COMPONENT");nativeExpected={kind:"W4_AUTHOR_NATIVE_ARCHIVE_HISTORY",sha256:digest(C(["W4_AUTHOR_NATIVE_ARCHIVE_HISTORY_V1",b.terminalComponentSeal,b.stateSha256,b.objectsSha256,ns]))};}
  if(C(nativeExpected)!==C(b.nativeArchiveArtifact))throw Error("OBSERVER_W4_NATIVE_ARCHIVE_COMPONENT");
  if(b.providerTerminals!==undefined){
   const {seal:ps,...pb}=b.providerTerminals||{},fd=b.finalDocs,{seal:fs,...fb}=fd||{};
   if(!sha256(fs)||digest(C(fb))!==fs||fb.kind!=="WORKSPACE_W4_AUTHOR_FINAL_DOCS_V1"||fb.schema!==1||[fb.literalExportVerified,fb.requiredRevisionVerified,fb.privateLocationVerified].some(x=>x!==true)||[fb.atomicSnapshotVerified,fb.gatePassed,fb.releaseAuthorized].some(x=>x!==false)||b.finalDocsVerified!==true||!sha256(ps)||digest(C(pb))!==ps||pb.schema!==1||pb.kind!=="WORKSPACE_W4_AUTHOR_PROVIDER_TERMINALS_V1"||pb.stateSha256!==b.stateSha256||!gitExpected||!prewriteExpected||!nativeExpected||pb.gitHistorySeal!==b.gitHistory.seal||pb.prewriteHistorySeal!==b.prewriteHistory.seal||pb.nativeArchiveHistorySeal!==b.nativeArchiveHistory.seal||pb.finalDocsSeal!==fs||pb.finalCommit!==b.gitHistory.finalCommit||pb.providerTerminalObservationsReconstructed!==true||[pb.atomicSnapshotVerified,pb.fullProviderHistoryVerified,pb.gatePassed,pb.releaseAuthorized].some(x=>x!==false)||!Array.isArray(pb.observations)||pb.observations.length!==3)throw Error("OBSERVER_W4_AUTHOR_PROVIDER_TERMINALS_COMPONENT");
   providerExpected=pb.observations.map((r,i)=>{
    const scenario=W4_AUTHOR_PROVIDER_KINDS[i],t=records.find(x=>x.observation.scenario===scenario),c=t?.observation.component,o=r.observation;
    if(!c||r.scenario!==scenario||r.transportSeal!==t.seal||r.terminalComponentSeal!==c.seal||r.observationSha256!==c.observationSha256||digest(C(o))!==r.observationSha256||o.operationIndex!==i||o.status!==W4_ARTIFACT_TERMINALS[scenario]||o.sourceWrites!==0||[o.productionWritesAuthorized,o.liveW4Passed,o.releaseAuthorized,o.fullProviderHistoryVerified].some(x=>x!==false)||[o.phaseHistoryVerified,o.admissionSnapshotVerified,o.gitHistoricalBytesVerified,o.privatePrewriteBytesVerified,o.nativeArchiveLiteralVerified].some(x=>x!==true)||o.actorReceiptVerified!==(i>0)||![o.operationSha256,o.manifestSha256].every(sha256))throw Error("OBSERVER_W4_AUTHOR_PROVIDER_TERMINALS_COMPONENT");
    return {kind:"W4_TERMINAL_"+scenario,sha256:c.seal};
   });
   providerMatches=providerExpected.every(a=>receiptArtifacts.some(x=>C(x)===C(a)))&&new Set(pb.observations.map(r=>r.observation.operationSha256)).size===3&&new Set(pb.observations.map(r=>r.observation.manifestSha256)).size===1;
  }
 }
 const body={schema:1,kind:"WORKSPACE_W4_AUTHOR_JOURNAL_RECEIPT_CONTRACT_V1",terminalContractSeal:terminal.seal,componentSeal:component?.seal??null,expected,receiptPresent:!!found,artifactMatches:!!expected&&!!found&&C(expected)===C(found),gitExpected,gitReceiptPresent:!!gitFound,gitArtifactMatches:!!gitExpected&&!!gitFound&&C(gitExpected)===C(gitFound),prewriteExpected,prewriteReceiptPresent:!!prewriteFound,prewriteArtifactMatches:!!prewriteExpected&&!!prewriteFound&&C(prewriteExpected)===C(prewriteFound),nativeExpected,nativeReceiptPresent:!!nativeFound,nativeArtifactMatches:!!nativeExpected&&!!nativeFound&&C(nativeExpected)===C(nativeFound),providerExpected,providerTerminalReceiptSubsetMatches:providerMatches,terminalSubsetMatches:terminal.terminalSubsetMatches,fullProviderHistoryVerified:false,independentGateInspectionVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// Recompute the stable provider-journal artifact subset from the freshly
// reconstructed components and their exact terminal transport rows. A
// successful subset comparison is not a gate receipt or phase authority.
function compareW4ProviderJournalArtifacts(scope,records,components,receiptArtifacts){
 const terminal=compareW4TerminalReceiptArtifacts(scope,records,receiptArtifacts),H=sha256,hash=x=>digest(C(x)),wanted={UNIFIED_LITERAL_QUEUE:"W4_QUEUE_PROVIDER_JOURNAL",UNIFIED_LITERAL_PREVIEW:"W4_PREVIEW_PROVIDER_JOURNAL"},expected=new Map(),covered=new Set(),seals=[];
 if(!Array.isArray(components)||components.length>2)throw Error("OBSERVER_W4_HISTORY_COMPONENT_SET");
 for(const v of components){
  const {seal,...b}=v||{},tr=records.find(x=>x.observation.scenario===b.scenario),c=tr?.observation.component;
  if(!tr||!Object.hasOwn(wanted,b.scenario)||b.schema!==1||b.kind!=="WORKSPACE_OWNER_W4_QUEUE_HISTORY_COMPONENT_V1"||b.w4ScopeSeal!==scope.seal||b.transportSeal!==tr.seal||b.stateSha256!==c.stateSha256||b.observationSha256!==c.observationSha256||b.terminalComponentSeal!==c.seal||![seal,b.scopeSeal,b.objectsSha256].every(H)||hash(b)!==seal||seals.includes(seal)||!Number.isSafeInteger(b.objects)||b.objects<1||b.objects>26||b.completed!==8||!Number.isSafeInteger(b.previewCompleted)||b.previewCompleted<0||b.previewCompleted>5||b.scenario==="UNIFIED_LITERAL_PREVIEW"&&b.previewCompleted!==5||!Number.isSafeInteger(b.startedAt)||!Number.isSafeInteger(b.observedAt)||b.startedAt<0||b.observedAt<b.startedAt||b.observedAt-b.startedAt>3600000||b.providerJournalReconstructed!==true||b.atomicSnapshotVerified!==false||b.fullProviderHistoryVerified!==false||b.independentGateInspectionVerified!==false||b.gatePassed!==false||b.releaseAuthorized!==false)throw Error("OBSERVER_W4_HISTORY_COMPONENT_SET");
  const matched=records.filter(r=>Object.hasOwn(wanted,r.observation.scenario)&&r.observation.component.stateSha256===b.stateSha256&&r.observation.component.observationSha256===b.observationSha256&&(r.observation.scenario!=="UNIFIED_LITERAL_PREVIEW"||b.previewCompleted===5)).map(r=>({scenario:r.observation.scenario,terminalComponentSeal:r.observation.component.seal,transportSeal:r.seal})).sort((a,b)=>a.scenario<b.scenario?-1:a.scenario>b.scenario?1:0);
  const artifacts=matched.map(m=>({kind:wanted[m.scenario],sha256:hash(["W4_PROVIDER_JOURNAL_V1",m.scenario,m.terminalComponentSeal,b.stateSha256,b.observationSha256,b.objectsSha256])}));
  if(!matched.some(m=>m.scenario===b.scenario)||C(matched)!==C(b.matched)||C(artifacts)!==C(b.evidenceArtifacts)||matched.some(m=>covered.has(m.scenario)))throw Error("OBSERVER_W4_HISTORY_COMPONENT_SET");
  for(const m of matched)covered.add(m.scenario);for(const a of artifacts)expected.set(a.kind,a);seals.push(seal);
 }
 const requiredKinds=Object.values(wanted),seen=new Map(receiptArtifacts.map(x=>[x.kind,x])),missingReceiptKinds=requiredKinds.filter(k=>!seen.has(k)),mismatchedReceiptKinds=requiredKinds.filter(k=>seen.has(k)&&expected.has(k)&&C(seen.get(k))!==C(expected.get(k))),unobservedKinds=requiredKinds.filter(k=>!expected.has(k)),uninspectedKinds=terminal.uninspectedKinds.filter(k=>!requiredKinds.includes(k));
 const body={schema:1,kind:"WORKSPACE_W4_PROVIDER_JOURNAL_RECEIPT_CONTRACT_V1",componentSeals:seals,terminalContractSeal:terminal.seal,recomputedArtifacts:requiredKinds.filter(k=>expected.has(k)).map(k=>expected.get(k)),missingReceiptKinds,mismatchedReceiptKinds,unobservedKinds,uninspectedKinds,providerJournalSubsetMatches:!missingReceiptKinds.length&&!mismatchedReceiptKinds.length&&!unobservedKinds.length,terminalSubsetMatches:terminal.terminalSubsetMatches,receiptIntegrityOnly:true,fullProviderHistoryVerified:false,atomicSnapshotVerified:false,independentGateInspectionVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:hash(body)};
}

// Build the first W4 receipt candidate from independently reconstructed
// provider artifacts. The receipt does not exist yet, so it cannot be
// an input to its own reconstruction. This is a private draft, not PASS,
// an installed index, a phase grant, or an independent release inspector.
function reconstructW4ReceiptEvidence(w4Scope,g,records,components,author,closing){
 if(!closing||closing.indexStable!==true||closing.principalsStable!==true||closing.authorPointerStable!==true||author?.finalDocsVerified!==true||g?.writerId!==w4Scope.executable.scriptId||g?.sourceSha256!==w4Scope.executable.codeSha256)return null;
 const terminal=reconstructW4TerminalArtifacts(w4Scope,records);
 if(terminal.missingScenarios.length||!terminal.authorComponentSetComplete||terminal.artifacts.length!==terminal.requiredKinds.length)return null;
 const history=components.flatMap(x=>x.evidenceArtifacts||[]),authorArtifacts=[author.artifact,author.gitArtifact,author.prewriteArtifact,author.nativeArchiveArtifact];
 if(authorArtifacts.some(x=>!x)||history.length!==2)return null;
 const artifacts=[...terminal.artifacts,...history,...authorArtifacts].sort((a,b)=>a.kind<b.kind?-1:a.kind>b.kind?1:0);
 if(new Set(artifacts.map(x=>x.kind)).size!==artifacts.length)return null;
 const t=compareW4TerminalReceiptArtifacts(w4Scope,records,artifacts),p=compareW4ProviderJournalArtifacts(w4Scope,records,components,artifacts),a=compareW4AuthorJournalArtifact(w4Scope,records,author,artifacts);
 if(!t.terminalSubsetMatches||!p.providerJournalSubsetMatches||!a.artifactMatches||!a.gitArtifactMatches||!a.prewriteArtifactMatches||!a.nativeArtifactMatches||!a.providerTerminalReceiptSubsetMatches)return null;
 const known=new Set([...terminal.requiredKinds,...p.recomputedArtifacts.map(x=>x.kind),a.expected.kind,a.gitExpected.kind,a.prewriteExpected.kind,a.nativeExpected.kind]);
 if(artifacts.length!==known.size||artifacts.some(x=>!known.has(x.kind)))return null;
 const stable=releaseReceiptCore.w4Observation(S,digest,g,artifacts);
 if(!stable)return null;
 const receipt={schema:1,kind:"WORKSPACE_RELEASE_GATE_RECEIPT_V1",gate:"W4_ISOLATED_CLOUD",writerId:g.writerId,sourceSha256:g.sourceSha256,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,workspaceRootId:g.workspaceRootId,observationSha256:stable.observationSha256,artifacts:stable.artifacts};
 if(!releaseReceiptCore.w4Commitment(S,digest,receipt,g))return null;
 // Keep the time-sensitive transport evidence in the audit journal, not
 // in the stable receipt commitment which must survive later observations.
 const replay={w4ScopeSeal:w4Scope.seal,terminalContractSeal:t.seal,providerContractSeal:p.seal,authorContractSeal:a.seal,finalDocsSeal:author.finalDocs.seal,closingEvidenceSeal:closing.seal};
 return {receipt,observation:stable.observation,replay,receiptSha256:digest(JSON.stringify(receipt))};
}
function buildW4ReceiptDraft(w4Scope,g,records,components,author,closing){
 if(closing?.indexAbsent!==true)return null;
 const observed=reconstructW4ReceiptEvidence(w4Scope,g,records,components,author,closing);
 if(!observed)return null;
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_RECEIPT_DRAFT_V1",...observed,independentGateInspectionVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
function compareInstalledW4Receipt(w4Scope,g,records,components,author,closing,installed){
 if(closing?.indexAbsent!==false||closing.receiptsStable!==true||installed?.receiptBytesVerified!==true)return null;
 const observed=reconstructW4ReceiptEvidence(w4Scope,g,records,components,author,closing);
 if(!observed||installed.gate!=="W4_ISOLATED_CLOUD"||installed.observationSha256!==observed.receipt.observationSha256||C(installed.artifacts)!==C(observed.receipt.artifacts))return null;
 const body={schema:1,kind:"WORKSPACE_OWNER_W4_EXACT_ARTIFACT_REPLAY_V1",receiptSha256:installed.receiptSha256,observationSha256:installed.observationSha256,artifactCount:observed.receipt.artifacts.length,replay:observed.replay,exactArtifactSetReobserved:true,independentGateInspectionVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// Sequential readback from the actual fixed executable; a later failure
// must not destroy already observed receipts or fabricate a complete set.
async function collectW4ArtifactComponents(scope,io){
 w4ArtifactScope(scope);
 const pin=C(scope),current=()=>io.current()===true&&C(scope)===pin;
 if(typeof io.record!=="function"||!current())throw Error("OBSERVER_W4_ARTIFACT_SCOPE");
 const records=[];
 for(const k of scope.scenarios){
  if(!current())throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
  const r=await observeW4Artifact(scope,k,{...io,current});
  if(!current())throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
  // Pass a copy; the local receipt writer cannot modify the in-memory set.
  await io.record(k,JSON.parse(C(r)));
  if(!current())throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
  records.push(r);
 }
 const result=reconcileW4ArtifactComponents(scope,records);
 if(result.missingRequestedScenarios.length||!current())throw Error("OBSERVER_W4_ARTIFACT_CHANGED");
 return result;
}

// Synthetic producer fixture for the actual native archive reader. Build
// immutable checkpoint shards, private bytes and copy document bodies;
// derive the expected historical witness using the shared live producer
// validator before the independent REST replay (never reuse its result).
function w4NativeArchiveRestFixture(ctx){
 const {binding,root,sp,transfer,before,after,texts}=ctx,core=w4NativeCore(),hash=x=>digest(C(x)),db=x=>crypto.createHash("sha256").update(Buffer.from(x)).digest("hex"),encode=x=>Array.from(Buffer.from(x,"utf8")),DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",mk=(folderId,journalFolderId)=>({writerId:binding.writerId,rootId:root.myDriveId,folderId,journalFolderId,scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024*1024}),bindings={native:mk("nativeCopies","nativeJournal"),evidence:mk("evidenceBytes","evidenceJournal"),transfer},states={native:{},evidence:{},transfer:{}},privateObjects=[],copyDocs=[],sourceDocs=new Map(),media=new Map(),metadata=new Map();
 const meta=(id,name,mime,version,parent,appProperties)=>({id,name,mime,version,parents:[parent],ownedByMe:true,shared:false,trashed:false,canDownload:true,appProperties});
 const binary=(b,k,name,mime,bits,version="1")=>{
  const id="nativeRaw"+privateObjects.length,bytes=Array.from(bits),m=meta(id,name,mime,version,b.folderId,{novelV6Writer:b.writerId,novelV6Intent:k});
  privateObjects.push({meta:m,bytes});metadata.set(id,m);media.set(id,{meta:m,bytes});return {objectId:id,sha256:db(bytes),bytes:bytes.length,name,mime};
 };
 // Deterministic uncompressed ZIP with an actual minimal OOXML document.
 // The archived-byte replay is not a claim of current provider revision
 // access, semantic DOCX rendering or a fresh binary diagnostic.
 function zip(text){
  const esc=x=>x.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),files={"[Content_Types].xml":'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',"_rels/.rels":'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',"word/document.xml":'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+esc(text)+'</w:t></w:r></w:p></w:body></w:document>'};
  const crc=x=>{let c=0xffffffff;for(const b of x){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;},local=[],central=[];let offset=0;
  for(const [name,content] of Object.entries(files)){
   const n=Buffer.from(name),v=Buffer.from(content),h=Buffer.alloc(30),c=Buffer.alloc(46),sum=crc(v);
   h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(sum,14);h.writeUInt32LE(v.length,18);h.writeUInt32LE(v.length,22);h.writeUInt16LE(n.length,26);
   c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(sum,16);c.writeUInt32LE(v.length,20);c.writeUInt32LE(v.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
   local.push(h,n,v);central.push(c,n);offset+=h.length+n.length+v.length;
  }
  const end=Buffer.alloc(22),cd=Buffer.concat(central);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,cd,end]);
 }
 const exactDocs=(id,revision,text)=>{const content=text.endsWith("\n")?text:text+"\n";return {documentId:id,revisionId:revision,title:"fixture",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+content.length,paragraph:{elements:[{startIndex:1,endIndex:1+content.length,textRun:{content,textStyle:{}}}],paragraphStyle:{namedStyleType:"NORMAL_TEXT"}}}]}}}]};};
 const unique=[before[0].d,before[1].d];
 for(const d of unique){
  const text=texts.find(x=>digest(x)===d.contentSha256),doc=exactDocs(d.id,"r"+d.version,text),st=core.inspect(doc,digest),n=bindings.native,e=bindings.evidence,t=bindings.transfer,nk=digest(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,d.id,d.version])),cid="nativeCopy"+copyDocs.length,cm=meta(cid,"V6_NATIVE_"+nk,DOC,"1",n.folderId,{novelV6Writer:n.writerId,novelV6Native:nk}),cd={...doc,documentId:cid,revisionId:"copyRev"+d.version};
  sourceDocs.set(d.version,doc);copyDocs.push({meta:cm,doc:cd});metadata.set(cid,cm);
  states.native[nk]={key:nk,phase:"COPY_OBSERVED",sourceId:d.id,sourceVersion:d.version,sha256:st.sha256,objectId:cid,name:cm.name,copyVersion:"1"};
  const record=(kind,item,mime,bits,summary)=>{const k=core.key(digest,e,d.id,d.version,kind,item),r=binary(e,k,"V6_EVIDENCE_"+k,mime,bits);states.evidence[k]={...r,key:k,phase:"VERIFIED",kind,item,sourceId:d.id,sourceVersion:d.version,copyVersion:"1",summary};};
  const p=core.plan(doc,true),ids=d.version==="1"?["rev1"]:["rev1","rev2"],ri={sourceId:d.id,sourceVersion:d.version,revisions:ids.map(id=>({id,modifiedTime:null,mimeType:DOC})),providerHistoryMayBeIncomplete:true};
  record("STRUCTURE","","application/json",encode(C(p.sanitized)),{structureSha256:st.sha256,docsRevision:doc.revisionId,imageLocators:[],unresolved:[]});
  record("REVISION_INDEX","","application/json",encode(C(ri)),{revisionIds:ids,apiPagesComplete:true,providerHistoryMayBeIncomplete:true});
  for(const id of ids){const bits=zip(text+" "+id);record("REVISION_DOCX",id,DOCX,bits,{revisionId:id,binaryDiagnostic:{crcVerified:true,sha256:db(bits)}});}
  const rep=core.format().planPrivate({id:d.id,name:"fixture",version:d.version,mime:DOC,trashed:false}).representations.find(x=>x.key==="NATIVE_DOCX"),tk=digest(JSON.stringify([t.writerId,t.folderId,t.rootId,d.id,d.version,rep.key,rep.mime,rep.path])),tr=binary(t,tk,"V6_TRANSFER_"+tk,DOCX,zip(text));
  states.transfer[tk]={...tr,key:tk,status:"PRIVATE_VERIFIED",sourceId:d.id,sourceVersion:d.version,representation:"NATIVE_DOCX",path:rep.path,destinationVersion:"1"};
 }
 const descriptor={},stores={},journalObjects=[];
 for(const [kind,name] of [["native","v6_native_copy"],["evidence","v6_native_evidence"],["transfer","v6_transfer_journal"]]){
  const b=bindings[kind],headMap=new Map(),rawMap=new Map(),bindSha=hash({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}),bk=kind==="transfer"?"v6_transfer_binding":name+"_binding",st={digest,lock:fn=>fn(),head:k=>headMap.get(k)||null,setHead:(k,v)=>headMap.set(k,v),put:(k,raw)=>{const id="archiveJournal"+journalObjects.length;rawMap.set(id,raw);journalObjects.push({id,raw,scope:k,parentId:b.journalFolderId});return id;},get:k=>rawMap.get(k)};
  headMap.set(bk,{digest:bindSha});S.build(st,name).transaction(null,()=>({schema:1,scope:name,binding:bindSha,revision:0,rows:states[kind],receipts:{}}));
  stores[kind]=st;descriptor[kind]={binding:b,head:st.head(name),bindingHead:st.head(bk)};
 }
 const evidenceSha256=[];
 for(const [index,x] of before.entries()){
  const d=x.d,doc=sourceDocs.get(d.version),text=texts.find(x=>digest(x)===d.contentSha256),sm=meta(d.id,d.name,DOC,d.version,d.parentId,{}),io={held:()=>true,current:()=>true,archiveCurrent:()=>true,checkBinding:()=>true,meta:k=>k===d.id?sm:metadata.get(k)||null,ownerOnly:()=>true,document:k=>k===d.id?doc:copyDocs.find(x=>x.meta.id===k)?.doc,readDrive:()=>({...d,bytes:encode(text)}),digestText:digest,digestBytes:db,readPrivate:k=>media.get(k)||null,nativeStorage:stores.native,evidenceStorage:stores.evidence,transferStorage:stores.transfer};
  const w=core.witness(S,io,bindings).verify(sp,d);if(!w.verified)throw Error("W4_NATIVE_PRODUCER_FIXTURE "+w.reason);
  evidenceSha256.push(w.evidenceSha256);
 }
 const text=x=>texts.find(t=>digest(t)===x.contentSha256),patch=(old,target)=>{const p=core.patch(sourceDocs.get(old.version),encode(text(old)),encode(text(target)),sp.profile);if(p.status!=="DOC_LITERAL_PATCH")throw Error("W4_NATIVE_FIXTURE_PATCH");return hash(p.body);};
 return {descriptor,evidenceSha256,actorPatchSha256:patch(before[0].d,before[1].d),nativePatchSha256:patch(before[2].d,after[2].d),journalObjects,privateObjects,copyDocs};
}

async function w4ArtifactTests(capture=null,fixtureWriter="script"){
 const {identity}=require("./upgrade_isolated.cjs"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false}catch(_){return true}};
 const acceptance=fs.readFileSync(path.join(__dirname,"workspace_acceptance.js"),"utf8"),core=vm.runInNewContext(acceptance+"\n({probe:v6WorkspaceW4ArtifactProbe,kinds:v6WorkspaceW4ArtifactKinds,stages:v6WorkspaceOwnerW4Stages,history:v6WorkspaceW4QueueHistoryInputProbe,authorHistory:v6WorkspaceW4AuthorHistoryInputProbe});");
 const kinds=Object.keys(W4_ARTIFACT_TERMINALS),stages=core.stages().map(x=>x[0]),H="a".repeat(64),P="b".repeat(64),cursor={schema:1,pin:H,next:stages.length,completed:stages};
 const files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],x=identity(files),b={schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:fixtureWriter,deploymentId:"deployment",versionNumber:3,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,allowed:["STATUS"]},g={...b,seal:digest(C(b))},sb={schema:1,kind:"WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_V1",ownerApproved:true,executable:g,principalSha256:P,bootstrapPin:H,cursorSha256:digest(C(cursor)),scenarios:kinds},scope={...sb,seal:digest(C(sb))};
 let mode="",now=1000,live=true,gets=0,posts=0;const challenges=new Set();
 const io={current:()=>live,now:()=>now,readToken:()=>"observer",executionToken:()=>"execution",fetch:async(u,o)=>{
  const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("fixture origin");
  if(o.method==="POST"){
   posts++;const q=JSON.parse(o.body),[k,ch]=q.parameters;
   if(o.headers.Authorization!=="Bearer execution"||url.pathname!=="/v1/scripts/deployment:run"||q.function!=="novelV6WorkspaceOwnerW4ArtifactProbe"||q.devMode!==false||q.parameters.length!==2||challenges.has(ch))throw Error("fixture execution");
   challenges.add(ch);
   if(mode==="lost")throw Error("lost");
   const r=core.probe(S,{now:()=>now,current:()=>live,pin:()=>H,cursor:()=>cursor,writer:()=>mode==="writer"?"other":fixtureWriter,principal:()=>mode==="principal"?H:P,digest,inspect:()=>{const cb={schema:1,kind:"WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1",scenario:k==="WHEEL_FOLDER"?"GENERAL_FOLDER":k,stateSha256:H,observationSha256:P,terminalStatus:mode==="terminal"?"WRONG":W4_ARTIFACT_TERMINALS[k],sourceWrites:0,gatePassed:false,releaseAuthorized:false};return {status:"WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED",component:{...cb,seal:digest(C(cb))},sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false};}},k,mode==="challenge"?H:ch);
   if(mode==="tamper")r.observation.component.stateSha256=P;
   if(mode==="extra")r.secret="private fixture";
   if(mode==="revoke")live=false;
   if(mode==="expired")now+=120001;
   return new Response(JSON.stringify(mode==="unfinished"?{done:false}:{done:true,response:{result:r}}),{status:200});
  }
  gets++;if(o.headers.Authorization!=="Bearer observer")throw Error("fixture observer token");
  const r=url.pathname.endsWith("/content")?{scriptId:fixtureWriter,files}:url.pathname.includes("/deployments/")?{deploymentId:"deployment",deploymentConfig:{scriptId:fixtureWriter,versionNumber:mode==="changed"&&gets>3?4:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:mode==="public"?"ANYONE":"MYSELF"}}}]}:{scriptId:fixtureWriter,title:"Novel_Sync_V6_PRIVATE"};
  return new Response(JSON.stringify(r),{status:200});
 }};
 const run=(kind="LITERAL",s=scope)=>{gets=0;now=1000;live=true;return observeW4Artifact(s,kind,io);};
 ok("exact GAS and Node artifact kind agreement",C(kinds)===C(core.kinds()));
 const records=[];for(const k of kinds){const r=await run(k);records.push(r);ok("actual GAS probe core pinned readback "+k,gets===6&&r.observation.scenario===k&&r.gatePassed===false&&r.releaseAuthorized===false);}
 for(const m of ["writer","principal","challenge","terminal","tamper","extra","revoke","expired","changed","lost","unfinished"]){mode=m;const n=posts;ok("W4 probe denies "+m,await fail(run)&&posts===n+1);}
 mode="public";let n=posts;ok("public deployment denied before POST",await fail(run)&&posts===n);mode="";
 ok("unknown kind and tampered scope denied before POST",await fail(()=>run("WHEEL_AUTHOR"))&&await fail(()=>run("LITERAL",{...scope,cursorSha256:P}))&&posts===n);

 const set=reconcileW4ArtifactComponents(scope,records);
 ok("all twenty implemented components reconciled, no history or W4 gate",set.implementedCoverageComplete&&set.components.length===20&&set.authorComponentSetComplete&&set.authorStateSha256===H&&set.historyVerified===false&&set.atomicSnapshotVerified===false&&set.gatePassed===false&&set.receiptIntegrityOnly===true);
 const partial=reconcileW4ArtifactComponents(scope,records.slice(0,-1));ok("missing component explicitly reported",!partial.implementedCoverageComplete&&C(partial.missingRequestedScenarios)===C(["WHEEL_ADMISSION"])&&!partial.authorComponentSetComplete);
 const rejects=f=>{try{f();return false}catch(_){return true}},reseal=(r,patch)=>{const {status,seal,...body}=r,b={...body,...patch};return {status,...b,seal:digest(C(b))};};
 ok("duplicate or tampered transport receipts rejected",rejects(()=>reconcileW4ArtifactComponents(scope,[records[0],records[0]]))&&rejects(()=>reconcileW4ArtifactComponents(scope,[{...records[0],finishedAt:1001}])));
 ok("foreign scope, source drift, and overlapping observation rejected even if re-sealed",rejects(()=>reconcileW4ArtifactComponents(scope,[reseal(records[0],{scopeSeal:P})]))&&rejects(()=>reconcileW4ArtifactComponents(scope,[reseal(records[0],{source:{...records[0].source,versionNumber:4}})]))&&rejects(()=>reconcileW4ArtifactComponents(scope,[reseal(records[0],{finishedAt:1001}),records[1]])));
 const [r0,r1]=records,{seal:old,...ob}=r1.observation,ob2={...ob,challenge:r0.observation.challenge},replayed=reseal(r1,{observation:{...ob2,seal:digest(C(ob2))}});
 ok("challenge replay across distinct scenarios rejected",rejects(()=>reconcileW4ArtifactComponents(scope,[r0,replayed])));
 const ar=records.find(x=>x.observation.scenario==="AUTHOR_HISTORY_D2G"),ac=ar.observation.component,{seal:acs,...acb}=ac,ac2={...acb,stateSha256:P},{seal:aos,...aob}=ar.observation,ao2={...aob,component:{...ac2,seal:digest(C(ac2))}},changedAuthor=reseal(ar,{observation:{...ao2,seal:digest(C(ao2))}});
 ok("author component set rejects mixed historical manifest/state even with correct seals",rejects(()=>reconcileW4ArtifactComponents(scope,records.map(x=>x===ar?changedAuthor:x))));

 const expected=reconstructW4TerminalArtifacts(scope,records),match=compareW4TerminalReceiptArtifacts(scope,records,expected.artifacts);
 ok("W4 fixed terminal contract reconstructs twenty components plus set without history or authority",expected.artifacts.length===21&&match.terminalSubsetMatches&&match.providerHistoryReobserved===false&&match.independentGateInspectionVerified===false&&match.gatePassed===false);
 const extra=compareW4TerminalReceiptArtifacts(scope,records,[...expected.artifacts,{kind:"W4_FULL_HISTORY",sha256:H}]);
 ok("uninspected history artifact explicitly separated from matched terminal subset",extra.terminalSubsetMatches&&C(extra.uninspectedKinds)===C(["W4_FULL_HISTORY"])&&extra.receiptObservationVerified===false);
 const absent=compareW4TerminalReceiptArtifacts(scope,records,expected.artifacts.slice(0,-1)),wrong=compareW4TerminalReceiptArtifacts(scope,records,expected.artifacts.map((x,i)=>i?x:{...x,sha256:P}));
 ok("missing fixed set and mismatched receipt commitment held",!absent.terminalSubsetMatches&&C(absent.missingReceiptKinds)===C(["W4_TERMINAL_SET"])&&!wrong.terminalSubsetMatches&&wrong.mismatchedReceiptKinds.length===1);
 const incom=compareW4TerminalReceiptArtifacts(scope,records.slice(0,-1),expected.artifacts);
 ok("partial observed history cannot satisfy complete terminal receipt even with all claimed hashes",!incom.terminalSubsetMatches&&incom.unobservedKinds.includes("W4_TERMINAL_WHEEL_ADMISSION")&&incom.unobservedKinds.includes("W4_TERMINAL_SET"));
 ok("duplicate or invalid receipt artifact refused",rejects(()=>compareW4TerminalReceiptArtifacts(scope,records,[expected.artifacts[0],expected.artifacts[0]]))&&rejects(()=>compareW4TerminalReceiptArtifacts(scope,records,[{kind:"FAKE",sha256:"bad"}])));

 // Actual independent REST fixture: build immutable historical manifests,
 // selected shards, and receipt pointers with the production summary code.
 const wc=w4QueueHistoryCore,objects=new Map(),hash=x=>digest(C(x)),rowKey=H,wb=hash(["W4_LITERAL_QUEUE_BINDING",H]),wp=hash(["W4_LITERAL_QUEUE_POLICY",H]),bucket=wc.bucket(rowKey);
 const store=(v,storageScope)=>{const raw=JSON.stringify(v),key="obj"+objects.size,sha256=digest(raw);objects.set(key,{raw,storageScope,version:"1"});return {id:key,sha256};};
 const head=(scope,row)=>{const shard=store({schema:1,scope,bucket,rows:{[rowKey]:row}},scope),shards=Array.from({length:16},()=>({id:"unused",sha256:H}));shards[bucket]=shard;return store({schema:1,scope,header:{binding:wb,policyPin:wp},shards},scope);};
 const witness={schema:1,pin:H,receipts:wc.stages().map(([stage,action])=>{
  const drive={stage,side:"d"},git={stage,side:"g"},snapshot=hash([drive,git]),row={lastObservation:{action,drive,git,digest:H}},queueHead=head("v6_workspace_decision_queue",row),route=wc.route(action),preview=route?(()=>{const pr={kind:"PRIVATE_DISPATCH_PLAN_ONLY",route,dispatchAllowed:false,scopeMatched:false,grantPin:null,productionWritesAuthorized:false,publicationAuthorized:false,queueObservationDigest:H,observation:{action,drive,git}};return {head:head("v6_workspace_dispatch_preview",pr),rowSha256:hash(pr),route};})():null;
  const r={stage,action,snapshot,rowSha256:hash(row),queueHeadSha256:queueHead.sha256,telemetry:[[11,1,0,0,0,0,0]],queueHead,rowKey,preview};return {...r,seal:wc.seal(hash,H,r)};
 })},state={acceptance:{stage:12,pending:null},witness},summ=wc.summary(S,{current:()=>true,read:()=>witness,pin:H,rowKey,digest,storage:{get:k=>objects.get(k).raw}});
 const target=records.find(x=>x.observation.scenario==="UNIFIED_LITERAL_PREVIEW"),{seal:cs,...cb}=target.observation.component,cBody={...cb,stateSha256:hash(state),observationSha256:hash(summ)},component={...cBody,seal:hash(cBody)},{seal:os,...ob3}=target.observation,ob4={...ob3,component},tr=reseal(target,{observation:{...ob4,seal:hash(ob4)}}),rows=records.map(x=>x===target?tr:x),sb2={schema:1,kind:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_SCOPE_V1",ownerApproved:true,w4ScopeSeal:scope.seal,transportSeal:tr.seal,scenario:"UNIFIED_LITERAL_PREVIEW",state,journalFolderId:"journal",myDriveId:"rootId"},historyScope={...sb2,seal:hash(sb2)};
 let getCount=0,media=0,mode2="",afterMedia=new Set(),seenMetadata=new Map();
 const owner={ownedByMe:true,shared:false,trashed:false},fixtureIO={now:()=>1000,current:()=>true,token:()=>"reader",fetch:async(u,o)=>{
  getCount++;const z=new URL(u),[, , , ,k,sub]=z.pathname.split("/");if(z.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("history fixture scope");
  if(sub==="permissions")return new Response(JSON.stringify({permissions:[{type:"user",role:mode2==="acl"&&k==="journal"?"writer":"owner"}]}));
  if(k==="root"||k==="journal")return new Response(JSON.stringify({id:k==="root"?"rootId":"journal",name:k,mimeType:"application/vnd.google-apps.folder",version:"1",...(k==="journal"?{parents:["rootId"]}:{}),...owner}));
  const x=objects.get(k);if(!x)throw Error("unknown history object");
  if(z.searchParams.get("alt")==="media"){media++;afterMedia.add(k);return new Response(mode2==="bytes"&&media===1?Buffer.alloc(Buffer.byteLength(x.raw)):x.raw);}
  const n=(seenMetadata.get(k)||0)+1;seenMetadata.set(k,n);
  return new Response(JSON.stringify({id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:mode2==="drift"&&n>3?"2":"1",size:String(Buffer.byteLength(x.raw)),parents:["journal"],capabilities:{canDownload:true},appProperties:{novelV5Writer:mode2==="writer"?"foreign":fixtureWriter,novelV5Scope:x.storageScope},...owner}));
 }};
 const hist=async(s=historyScope)=>{getCount=media=0;seenMetadata.clear();afterMedia.clear();return observeW4QueueHistory(s,scope,rows,fixtureIO);};
 const proof=await hist();ok("independent Drive REST reconstructs all eight queue and five preview historical manifest/shard pairs",proof.objects===26&&media===26&&proof.previewCompleted===5&&proof.observationSha256===tr.observation.component.observationSha256&&proof.providerJournalReconstructed===true&&proof.fullProviderHistoryVerified===false&&proof.gatePassed===false);
 for(const m of ["bytes","acl","writer","drift"]){mode2=m;ok("independent W4 historical artifact rejects "+m,await fail(hist));}mode2="";
 const badState={...sb2,state:{...state,acceptance:{...state.acceptance,stage:11}}};ok("unbound private state snapshot rejected before any REST",await fail(()=>hist({...badState,seal:hash(badState)}))&&getCount===0);

 // The production GAS probe core supplies the private input; independently
 // check transport binding before deriving any Drive object read scope.
 let historyPosts=0,historyMode="";
 const historyRPC={...io,fetch:async(u,o)=>{
  if(o.method!=="POST")return io.fetch(u,o);
  historyPosts++;const url=new URL(u),q=JSON.parse(o.body),[k,ch,expected]=q.parameters;
  if(url.pathname!=="/v1/scripts/deployment:run"||q.function!=="novelV6WorkspaceOwnerW4QueueHistoryInput"||q.devMode!==false||k!=="UNIFIED_LITERAL_PREVIEW"||expected!==hash(state)||o.headers.Authorization!=="Bearer execution")throw Error("history RPC fixture");
  if(historyMode==="lost")throw Error("lost");
  const r=core.history(S,{now:()=>now,current:()=>live,pin:()=>H,cursor:()=>cursor,writer:()=>fixtureWriter,principal:()=>P,digest,inspect:()=>({status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state,stateSha256:hash(state),journalFolderId:"journal",myDriveId:"rootId",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false})},k,historyMode==="challenge"?H:ch,expected);
  if(historyMode==="tamper")r.observation.state.acceptance.stage=11;
  return new Response(JSON.stringify({done:true,response:{result:r}}));
 }};
 const acquire=()=>{gets=0;now=1000;live=true;return acquireW4QueueHistoryInput(scope,rows,"UNIFIED_LITERAL_PREVIEW",historyRPC);};
 const input=await acquire();ok("actual paused GAS input probe roundtrip derives exact private scope, no manual artifact IDs",C(input.scope)===C(historyScope)&&input.receipt.stateSha256===hash(state)&&historyPosts===1&&gets===6&&input.receipt.releaseAuthorized===false);
 historyMode="challenge";ok("history input challenge mismatch denied",await fail(acquire));historyMode="lost";ok("history input lost RPC not automatically retried",await fail(acquire)&&historyPosts===3);historyMode="";
 const invalidStart=historyPosts;ok("non queue scenario cannot invoke private input RPC",await fail(()=>acquireW4QueueHistoryInput(scope,rows,"IMAGE",historyRPC))&&historyPosts===invalidStart);
 const qtr=rows.find(x=>x.observation.scenario==="UNIFIED_LITERAL_QUEUE"),{seal:qcSeal,...qc}=qtr.observation.component,qcb={...qc,stateSha256:hash(state),observationSha256:hash(summ)},{seal:qoSeal,...qo}=qtr.observation,qob={...qo,component:{...qcb,seal:hash(qcb)}},both=rows.map(x=>x===qtr?reseal(qtr,{observation:{...qob,seal:hash(qob)}}):x);
 media=0;seenMetadata.clear();const shared=await observeW4QueueHistory(historyScope,scope,both,fixtureIO);ok("identical exact queue and preview terminal state uses one provider traversal",shared.matched.length===2&&shared.evidenceArtifacts.length===2&&media===26);

 const combined=reconstructW4TerminalArtifacts(scope,both).artifacts.concat(shared.evidenceArtifacts),pc=compareW4ProviderJournalArtifacts(scope,both,[shared],combined);
 ok("two independently reconstructed provider journal artifacts compare with exact terminal and receipt commitments without gate authority",pc.providerJournalSubsetMatches&&pc.terminalSubsetMatches&&pc.recomputedArtifacts.length===2&&pc.uninspectedKinds.length===0&&pc.gatePassed===false&&pc.phaseAuthorityVerified===false);
 const noHistory=compareW4ProviderJournalArtifacts(scope,both,[],combined);ok("receipt claims alone never establish independent journal subset",!noHistory.providerJournalSubsetMatches&&noHistory.unobservedKinds.length===2);
 const wrongHistory=combined.map(x=>x.kind==="W4_QUEUE_PROVIDER_JOURNAL"?{...x,sha256:P}:x),mismatch=compareW4ProviderJournalArtifacts(scope,both,[shared],wrongHistory);
 ok("historical receipt mismatch does not disappear behind valid terminal set",mismatch.terminalSubsetMatches&&!mismatch.providerJournalSubsetMatches&&C(mismatch.mismatchedReceiptKinds)===C(["W4_QUEUE_PROVIDER_JOURNAL"]));
 const omitted=compareW4ProviderJournalArtifacts(scope,both,[shared],combined.filter(x=>x.kind!=="W4_PREVIEW_PROVIDER_JOURNAL"));
 ok("missing history artifact and extra uninspected receipt kind are explicit",!omitted.providerJournalSubsetMatches&&C(omitted.missingReceiptKinds)===C(["W4_PREVIEW_PROVIDER_JOURNAL"])&&compareW4ProviderJournalArtifacts(scope,both,[shared],combined.concat({kind:"OTHER",sha256:H})).uninspectedKinds.includes("OTHER"));
 const {seal:hs,...hb}=shared,forged={...hb,evidenceArtifacts:shared.evidenceArtifacts.map(x=>({...x,sha256:H}))};ok("resealed incorrect derived history or repeated component is refused",rejects(()=>compareW4ProviderJournalArtifacts(scope,both,[{...forged,seal:hash(forged)}],combined))&&rejects(()=>compareW4ProviderJournalArtifacts(scope,both,[shared,shared],combined)));





 {
 // Build the actual author journal using the existing GAS fixture and real
 // SHA256. Node only receives synthetic provider bytes, never a prebuilt
 // success proof. All four author terminals share the same exact state.
 let af;w4AuthorHistoryCore.test(S,x=>{af=x;},digest,fixtureWriter,t=>w4GitOid("blob",Buffer.from(t,"utf8")));
 const authorKinds=["AUTHOR_HISTORY_CREATE","AUTHOR_HISTORY_D2G","AUTHOR_HISTORY_G2D","WHEEL_ADMISSION"],ar=both.map(r=>{
  if(!authorKinds.includes(r.observation.scenario))return r;
  const {seal:ac,...ab}=r.observation.component,c={...ab,stateSha256:hash(af.state),...(r.observation.scenario==="WHEEL_ADMISSION"?{observationSha256:hash(af.observation)}:{})},{seal:ao,...aob}=r.observation,o={...aob,component:{...c,seal:hash(c)}};return reseal(r,{observation:{...o,seal:hash(o)}});
 }),atr=ar.find(r=>r.observation.scenario==="WHEEL_ADMISSION"),asb={schema:1,kind:"WORKSPACE_OWNER_W4_AUTHOR_HISTORY_SCOPE_V1",ownerApproved:true,w4ScopeSeal:scope.seal,transportSeal:atr.seal,scenario:"WHEEL_ADMISSION",state:af.state,journalFolderId:"journal",myDriveId:"root"},ascope={...asb,seal:hash(asb)};
 let amedia=0,agets=0,amode="",amet=new Map(),aobj=new Map(af.objects.map(x=>[x.id,x]));
 const aio={now:()=>1000,current:()=>true,token:()=>"reader",fetch:async(u,o)=>{
  agets++;const z=new URL(u),[,,,,k,sub]=z.pathname.split("/");if(z.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("author fixture scope");
  if(sub==="permissions")return new Response(JSON.stringify({permissions:[{type:"user",role:amode==="acl"&&k==="journal"?"writer":"owner"}]}));
  if(k==="root"||k==="journal")return new Response(JSON.stringify({id:k,name:k,mimeType:"application/vnd.google-apps.folder",version:"1",...(k==="journal"?{parents:["root"]}:{}),...owner}));
  const x=aobj.get(k);if(!x)throw Error("unknown author object");
  if(z.searchParams.get("alt")==="media"){amedia++;return new Response(amode==="bytes"&&amedia===1?Buffer.alloc(Buffer.byteLength(x.raw)):x.raw);}
  const n=(amet.get(k)||0)+1;amet.set(k,n);return new Response(JSON.stringify({id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:amode==="drift"&&n>3?"2":"1",size:String(Buffer.byteLength(x.raw)),parents:["journal"],capabilities:{canDownload:true},appProperties:{novelV5Writer:fixtureWriter,novelV5Scope:amode==="tag"?"foreign":x.scope},...owner}));
 }};
 const ahist=(s=ascope)=>{amedia=agets=0;amet.clear();return observeW4AuthorHistory(s,scope,ar,aio);};
 const ap=await ahist();ok("actual author journal REST reconstruction verifies twelve phases three admissions and two actor receipts with one final queue shard",ap.objects===19&&amedia===19&&ap.phaseReceipts===12&&ap.admissions===3&&ap.actorReceipts===2&&ap.observationSha256===hash(af.observation)&&!ap.gitHistoricalBytesVerified&&!ap.nativeArchiveContentVerified&&!ap.gatePassed);
 for(const m of ["bytes","acl","tag","drift"]){amode=m;ok("author journal rejects "+m,await fail(ahist));}amode="";
 ok("foreign private input fails before author REST",await fail(()=>ahist({...ascope,myDriveId:"other"}))&&agets===0);
 const all=reconstructW4TerminalArtifacts(scope,ar).artifacts.concat(ap.artifact),ac=compareW4AuthorJournalArtifact(scope,ar,ap,all);
 ok("author journal commitment matches exact actual receipt artifact, no phase authority",ac.artifactMatches&&ac.terminalSubsetMatches&&!ac.gatePassed&&!ac.phaseAuthorityVerified);
 ok("receipt alone or incorrect author journal digest cannot pass",!compareW4AuthorJournalArtifact(scope,ar,null,all).artifactMatches&&!compareW4AuthorJournalArtifact(scope,ar,ap,all.map(a=>a.kind===ap.artifact.kind?{...a,sha256:H}:a)).artifactMatches);

 // Git objects use real SHA1 blob and tree IDs, and actual immutable
 // author journal commitments. Only provider REST responses are mocked.
 const gTrees=new Map(),gCommits=new Map(),gBlobs=new Map(),gRows=af.gitRows,fixturePath=af.state.context.spec.path.split("/"),gRef=af.state.context.binding.ref,treeOf=xs=>{const sha=w4DirectGitTreeOid(xs);gTrees.set(sha,{sha,truncated:false,tree:xs});return sha;},unrelated=Buffer.from("unrelated"),unrelatedSha=w4GitOid("blob",unrelated),gText=new Map(w4AuthorHistoryCore.texts().map(t=>[digest(t),t]));
 const views=[];function loadGitFixture(rows){gTrees.clear();gCommits.clear();gBlobs.clear();views.splice(0,views.length,rows[0].row.intent.git,rows[0].after.g,rows[1].after.g,rows[2].row.intent.git);const ops=[null,rows[0].row.intent.key,rows[1].row.intent.key,rows[2].actor.plan.key];
 for(const [i,x] of views.entries()){
  let subtree=[];
  if(i){const bytes=Buffer.from(gText.get(x.contentSha256),"utf8"),oid=w4GitOid("blob",bytes);if(oid!==x.blob)throw Error("fixture oid");gBlobs.set(oid,{sha:oid,size:bytes.length,encoding:"base64",content:bytes.toString("base64")});subtree.push({path:fixturePath[2],type:"blob",mode:x.mode,sha:oid,size:bytes.length});}
  subtree.push({path:"existing.txt",type:"blob",mode:"100644",sha:unrelatedSha,size:unrelated.length});
  const testTree=treeOf(subtree),novelTree=treeOf([{path:fixturePath[1],type:"tree",mode:"040000",sha:testTree}]),rootTree=treeOf([{path:fixturePath[0],type:"tree",mode:"040000",sha:novelTree},{path:"README.md",type:"blob",mode:"100644",sha:unrelatedSha,size:unrelated.length}]);
  gCommits.set(x.commit,{sha:x.commit,tree:{sha:rootTree},parents:i?[{sha:views[i-1].commit}]:[],message:i?"V6 isolated exchange "+ops[i]:"base"});
 }}loadGitFixture(gRows);
 let gMode="",gPosts=0,gReads=0,gHeads=0;
 const gFetch=async(u,o)=>{
  gReads++;const z=new URL(u),p=z.pathname.slice("/repos/Secileya/Novel".length),resp=x=>new Response(JSON.stringify(x));
  if(z.origin!=="https://api.github.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization)throw Error("git scope");
  if(p==="/git/ref/heads/"+gRef){gHeads++;return resp({ref:"refs/heads/"+gRef,object:{type:"commit",sha:(gMode==="head"&&gHeads>1||gMode==="late-head"&&gHeads>2)?views[1].commit:views[3].commit}});}
  const [, ,type,k]=p.split("/");
  if(type==="commits"){const x=gCommits.get(k);return resp(gMode==="parent"&&k===views[2].commit?{...x,parents:[{sha:views[0].commit}]}:x);}
  if(type==="trees"){const x=gTrees.get(k);return resp(gMode==="tree"?{...x,tree:x.tree.slice(1)}:x);}
  if(type==="blobs"){gPosts++;const x=gBlobs.get(k);return resp(gMode==="blob"?{...x,content:Buffer.alloc(x.size).toString("base64")}:x);}
  throw Error("unknown git object");
 };
 const gitRun=()=>{gReads=gHeads=gPosts=0;amedia=agets=0;amet.clear();return observeW4AuthorHistory(ascope,scope,ar,{...aio,gitFetch:gFetch});};
 const gp=await gitRun();ok("independent actual blob and tree OIDs plus three exact Git transitions match author journal with bounded path reads",gp.gitHistoricalBytesVerified&&gp.gitHistory.gitTreeOidsVerified&&gp.gitHistory.exactPathTransitions===3&&gp.gitHistory.commits===4&&gHeads===2&&gPosts===3&&gp.nativeArchiveContentVerified===false&&gp.fullProviderHistoryVerified===false);
 for(const mode of ["head","parent","tree","blob"]){gMode=mode;ok("independent Git author history rejects "+mode,await fail(gitRun));}gMode="";
 const gr=compareW4AuthorJournalArtifact(scope,ar,gp,all.concat(gp.gitArtifact));ok("independent Git history artifact and admission artifact separately match receipts",gr.artifactMatches&&gr.gitArtifactMatches&&!gr.gatePassed);
 ok("Git receipt missing or wrong does not turn into provider history pass",!compareW4AuthorJournalArtifact(scope,ar,gp,all).gitArtifactMatches&&!compareW4AuthorJournalArtifact(scope,ar,gp,all.concat({...gp.gitArtifact,sha256:H})).gitArtifactMatches);


 // Real synthetic private prewrite objects: exact immutable receipt rows are
 // in the same author checkpoint, media and metadata come only from REST.
 const versionObjects=new Map(af.prewriteObjects.map(x=>[x.receipt.objectId,x]));let pMode="",pMedia=0,pMeta=new Map();
 const prewriteFetch=async(u,o)=>{
  const z=new URL(u),[,,,,k,sub]=z.pathname.split("/"),resp=x=>new Response(JSON.stringify(x));
  if(k!=="versions"&&!versionObjects.has(k))return aio.fetch(u,o);
  if(z.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.headers.Authorization!=="Bearer reader")throw Error("prewrite fixture");
  if(sub==="permissions")return resp({permissions:[{type:"user",role:pMode==="acl"?"writer":"owner"}]});
  if(k==="versions")return resp({id:k,name:k,mimeType:"application/vnd.google-apps.folder",version:"1",parents:["root"],...owner});
  const x=versionObjects.get(k),r=x.receipt;
  if(z.searchParams.get("alt")==="media"){pMedia++;return new Response(pMode==="bytes"?Buffer.alloc(Buffer.byteLength(x.text)):x.text);}
  const n=(pMeta.get(k)||0)+1;pMeta.set(k,n);
  return resp({id:k,name:r.name,mimeType:r.mime,version:pMode==="drift"&&n>2?"2":r.version,size:String(r.bytes),parents:["versions"],capabilities:{canDownload:true},appProperties:{novelV6Writer:fixtureWriter,novelV6Intent:pMode==="intent"?H:r.key},...owner});
 };
 const prewriteRun=()=>{pMedia=amedia=agets=0;pMeta.clear();amet.clear();return observeW4AuthorHistory(ascope,scope,ar,{...aio,fetch:prewriteFetch,inspectPrewrite:true});};
 const pp=await prewriteRun();ok("all five real private prewrite projections independently reconstructed from author journal and provider bytes",pp.privatePrewriteBytesVerified&&pp.prewriteHistory.objects===5&&pp.prewriteHistory.driveProjections===3&&pp.prewriteHistory.gitProjections===2&&pMedia===5&&amedia===19&&!pp.nativeArchiveContentVerified&&!pp.gatePassed);
 for(const m of ["bytes","acl","intent","drift"]){pMode=m;ok("private prewrite history rejects "+m,await fail(prewriteRun));}pMode="";
 const pr=compareW4AuthorJournalArtifact(scope,ar,pp,all.concat(pp.prewriteArtifact));ok("prewrite proof separately matches receipt without native archive authority",pr.artifactMatches&&pr.prewriteArtifactMatches&&!pr.gatePassed&&!pr.fullProviderHistoryVerified);
 ok("prewrite claim alone or changed digest cannot satisfy receipt",!compareW4AuthorJournalArtifact(scope,ar,ap,all.concat(pp.prewriteArtifact)).prewriteArtifactMatches&&!compareW4AuthorJournalArtifact(scope,ar,pp,all.concat({...pp.prewriteArtifact,sha256:H})).prewriteArtifactMatches);


 // Native archive replay begins with a separate, genuinely generated
 // checkpoint fixture whose historical evidence hashes are committed in
 // the author operation receipts, not supplied to the REST validator.
 let nf;w4AuthorHistoryCore.test(S,x=>{nf=x;},digest,fixtureWriter,t=>w4GitOid("blob",Buffer.from(t,"utf8")),w4NativeArchiveRestFixture);
 const nr=ar.map(r=>{
  if(!authorKinds.includes(r.observation.scenario))return r;
  const {seal:ac,...ab}=r.observation.component,c={...ab,stateSha256:hash(nf.state),...(r.observation.scenario==="WHEEL_ADMISSION"?{observationSha256:hash(nf.observation)}:{})},{seal:ao,...aob}=r.observation,o={...aob,component:{...c,seal:hash(c)}};return reseal(r,{observation:{...o,seal:hash(o)}});
 }),nt=nr.find(r=>r.observation.scenario==="WHEEL_ADMISSION"),nb={...asb,transportSeal:nt.seal,state:nf.state},nscope={...nb,seal:hash(nb)};
 const nObjects=new Map([...nf.objects.map(x=>({...x,parentId:"journal"})),...nf.nativeFixture.journalObjects].map(x=>[x.id,x])),nPrivate=new Map(nf.nativeFixture.privateObjects.map(x=>[x.meta.id,x])),nDocs=new Map(nf.nativeFixture.copyDocs.map(x=>[x.meta.id,x])),nFolders=new Set(["journal","versions","nativeCopies","nativeJournal","evidenceBytes","evidenceJournal"]);
 let nMode="",nMedia=0,nCopyReads=0,nCalls=0,nMeta=new Map();
 const nFetch=async(u,o)=>{
  nCalls++;const z=new URL(u),resp=x=>new Response(JSON.stringify(x));
  if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("native fixture scope");
  if(z.origin==="https://docs.googleapis.com"){
   const k=z.pathname.split("/").at(-1),x=nDocs.get(k);if(!x||z.searchParams.get("includeTabsContent")!=="true"||z.searchParams.get("suggestionsViewMode")!=="SUGGESTIONS_INLINE")throw Error("unexpected native docs read");
   nCopyReads++;return resp(nMode==="copy"?{...x.doc,tabs:[]}:x.doc);
  }
  if(z.origin!=="https://www.googleapis.com")throw Error("native fixture origin");
  const [,,,,k,sub]=z.pathname.split("/");
  if(k==="doc"||k==="parent"||k==="workspace"||k==="write")throw Error("historical source accessed");
  if(sub==="permissions")return resp({permissions:[{type:"user",role:nMode==="acl"&&k==="nativeCopies"?"writer":"owner"}]});
  if(k==="root"||nFolders.has(k))return resp({id:k,name:k,mimeType:"application/vnd.google-apps.folder",version:"1",...(k==="root"?{}:{parents:["root"]}),...owner});
  const j=nObjects.get(k),p=nPrivate.get(k),d=nDocs.get(k);
  if(j){
   if(z.searchParams.get("alt")==="media"){nMedia++;return new Response(j.raw);}
   return resp({id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:"1",size:String(Buffer.byteLength(j.raw)),parents:[j.parentId],capabilities:{canDownload:true},appProperties:{novelV5Writer:fixtureWriter,novelV5Scope:j.scope},...owner});
  }
  if(!p&&!d)throw Error("unexpected native archive object");
  const x=p||d,m=x.meta,n=(nMeta.get(k)||0)+1;nMeta.set(k,n);
  if(z.searchParams.get("alt")==="media"){if(!p)throw Error("native copy requested as media");nMedia++;return new Response(nMode==="bytes"?Buffer.alloc(p.bytes.length):Buffer.from(p.bytes));}
  const {mime,canDownload,...rest}=m;
  return resp({...rest,mimeType:mime,capabilities:{canDownload},...(p?{size:String(p.bytes.length)}:{}),version:nMode==="drift"&&n>2?"2":m.version});
 };
 const nativeRun=()=>{nMedia=nCopyReads=nCalls=0;nMeta.clear();return observeW4AuthorHistory(nscope,scope,nr,{...aio,fetch:nFetch,inspectNative:true});};
 // Reuse the real sealed author journal and fixture version/revision. The
 // final live source transport is intentionally separate from historical copies.
 let finalMode="",finalDocReads=0,finalMetaReads=0,finalExports=0;
 const finalState=nf.state.progress.expected.d,finalText=w4AuthorHistoryCore.texts().find(t=>digest(t)===finalState.contentSha256),finalContent=finalText.endsWith("\n")?finalText:finalText+"\n",finalDoc={documentId:"doc",revisionId:"r3",title:"fixture",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+finalContent.length,paragraph:{elements:[{startIndex:1,endIndex:1+finalContent.length,textRun:{content:finalContent,textStyle:{}}}],paragraphStyle:{namedStyleType:"NORMAL_TEXT"}}}]}}}]};
 const finalFetch=async(u,o)=>{
  const z=new URL(u),resp=x=>new Response(JSON.stringify(x));
  if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("final fixture scope");
  if(z.origin==="https://docs.googleapis.com"&&z.pathname==="/v1/documents/doc"){
   finalDocReads++;return resp(finalMode==="revision"||finalMode==="doc-drift"&&finalDocReads>1?{...finalDoc,revisionId:"foreign"}:finalMode==="structure"?{...finalDoc,tabs:[]}:finalDoc);
  }
  if(z.origin==="https://www.googleapis.com"){
   const [,,,,k,sub]=z.pathname.split("/");
   if(["doc","parent","write","workspace"].includes(k)){
    if(sub==="permissions")return resp({permissions:[{type:"user",role:finalMode==="acl"&&k==="parent"?"writer":"owner"}]});
    if(k==="doc"){
     if(sub==="export"){finalExports++;if(z.searchParams.get("mimeType")!=="text/plain")throw Error("final fixture export scope");return new Response(finalMode==="bytes"?"different":finalMode==="oversize"?finalText+"!":finalText);}
     finalMetaReads++;return resp({id:k,name:finalState.name,mimeType:"application/vnd.google-apps.document",version:finalMode==="version"||finalMode==="meta-drift"&&finalMetaReads>2?"4":finalState.version,parents:["parent"],capabilities:{canDownload:true},...owner});
    }
    const names={parent:"測試",write:"小說",workspace:"V6_WORKSPACE_FIXTURE_w4a-test"},parents={parent:finalMode==="ancestry"?"root":"write",write:"workspace",workspace:"root"};
    return resp({id:k,name:names[k],mimeType:"application/vnd.google-apps.folder",version:"1",parents:[parents[k]],...owner});
   }
  }
  return nFetch(u,o);
 };
 const finalRun=()=>{finalDocReads=finalMetaReads=finalExports=0;return observeW4AuthorHistory(nscope,scope,nr,{...aio,fetch:finalFetch,inspectFinal:true});};
 const fp=await finalRun();ok("final author Docs exact version revision literal bytes and isolated ancestry independently reobserved",fp.finalDocsVerified&&fp.finalDocs.literalExportVerified&&fp.finalDocs.requiredRevisionVerified&&fp.finalDocs.privateLocationVerified&&fp.finalDocs.contentSha256===finalState.contentSha256&&finalDocReads===2&&finalExports===1&&!fp.gatePassed);
 for(const m of ["revision","doc-drift","structure","acl","bytes","oversize","version","meta-drift","ancestry"]){finalMode=m;ok("final author Docs rejects "+m,await fail(finalRun));}finalMode="";

 const np=await nativeRun();ok("independent native archives replay two versions, two actual Docs copy reads and all retained revision and DOCX bytes without source reads",np.nativeArchiveContentVerified&&np.nativeArchiveHistory.copies===2&&np.nativeArchiveHistory.versions===2&&np.nativeArchiveHistory.binaryObjects===9&&np.nativeArchiveHistory.operations===3&&np.nativeArchiveHistory.literalPatchCommitmentsVerified&&nCopyReads===2&&!np.fullProviderHistoryVerified&&!np.gatePassed);
 for(const m of ["bytes","copy","acl","drift"]){nMode=m;ok("native archive rejects "+m,await fail(nativeRun));}nMode="";
 const na=reconstructW4TerminalArtifacts(scope,nr).artifacts.concat(np.artifact,np.nativeArchiveArtifact),nc=compareW4AuthorJournalArtifact(scope,nr,np,na);
 ok("native archive artifact must match actual receipt separately from journal and Git history",nc.artifactMatches&&nc.nativeArtifactMatches&&!nc.gitArtifactMatches&&!nc.gatePassed);
 ok("missing or wrong native archive receipt cannot satisfy native verification",!compareW4AuthorJournalArtifact(scope,nr,np,na.filter(x=>x.kind!==np.nativeArchiveArtifact.kind)).nativeArtifactMatches&&!compareW4AuthorJournalArtifact(scope,nr,np,na.map(x=>x.kind===np.nativeArchiveArtifact.kind?{...x,sha256:H}:x)).nativeArtifactMatches);

 // Joint provider replay: same actual sealed journal and provider bytes
 // supply all four readers. Build the expected producer bodies from the
 // existing GAS return contract, independently of the owner replay helper.
 loadGitFixture(nf.gitRows);versionObjects.clear();for(const x of nf.prewriteObjects)versionObjects.set(x.receipt.objectId,x);
 const jointRecords=nr.map(r=>{
  const k=W4_AUTHOR_PROVIDER_KINDS.indexOf(r.observation.scenario);if(k<0)return r;
  const x=nf.gitRows[k],o={status:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false,operationIndex:k,operationSha256:hash(x.row.intent),manifestSha256:hash(nf.state.author),phaseHistoryVerified:true,admissionSnapshotVerified:true,actorReceiptVerified:k!==0,gitHistoricalBytesVerified:true,privatePrewriteBytesVerified:true,nativeArchiveLiteralVerified:true,fullProviderHistoryVerified:false};
  const {seal:cs,...cb}=r.observation.component,c={...cb,observationSha256:hash(o)},{seal:os,...ob}=r.observation,z={...ob,component:{...c,seal:hash(c)}};return reseal(r,{observation:{...z,seal:hash(z)}});
 });
 const jointFetch=(u,o)=>{const z=new URL(u),k=z.pathname.split("/")[4];return z.origin==="https://www.googleapis.com"&&versionObjects.has(k)?prewriteFetch(u,o):finalFetch(u,o);};
 const jointRun=(rows=jointRecords,opts={})=>{gReads=gHeads=gPosts=pMedia=nMedia=nCopyReads=nCalls=finalDocReads=finalMetaReads=finalExports=0;pMeta.clear();nMeta.clear();return observeW4AuthorHistory(nscope,scope,rows,{...aio,fetch:jointFetch,gitFetch:gFetch,inspectPrewrite:true,inspectNative:true,inspectFinal:true,inspectProvider:true,...opts});};
 const joint=await jointRun(),jointReceipts=reconstructW4TerminalArtifacts(scope,jointRecords).artifacts.concat(joint.artifact,joint.gitArtifact,joint.prewriteArtifact,joint.nativeArchiveArtifact);
 ok("all three author provider terminals independently reconstructed from full four-reader REST replay",joint.providerTerminals.observations.length===3&&joint.providerTerminals.providerTerminalObservationsReconstructed&&gHeads===3&&gPosts===3&&pMedia===5&&nCopyReads===2&&finalDocReads===2&&finalExports===1&&!joint.gatePassed);
 const jc=compareW4AuthorJournalArtifact(scope,jointRecords,joint,jointReceipts);
 const draftGrant={writerId:scope.executable.scriptId,sourceSha256:scope.executable.codeSha256,binding:H,policyPin:H,scopeSeal:H,workspaceRootId:"fixtureRoot"},draftClosing={indexAbsent:true,indexStable:true,principalsStable:true,authorPointerStable:true,seal:H};
 const draft=buildW4ReceiptDraft(scope,draftGrant,jointRecords,[shared],joint,draftClosing);
 ok("first W4 candidate reconstructed from all twenty terminals and six independently replayed artifacts without requiring an existing receipt",draft?.receipt.artifacts.length===27&&draft.receiptSha256===digest(JSON.stringify(draft.receipt))&&draft.receipt.observationSha256===digest(C(draft.observation))&&draft.gatePassed===false&&draft.releaseAuthorized===false);
 ok("first W4 draft refuses missing history, terminal, final Docs or changed index",!buildW4ReceiptDraft(scope,draftGrant,jointRecords,[],joint,draftClosing)&&!buildW4ReceiptDraft(scope,draftGrant,jointRecords.slice(0,-1),[shared],joint,draftClosing)&&!buildW4ReceiptDraft(scope,draftGrant,jointRecords,[shared],{...joint,finalDocsVerified:false},draftClosing)&&!buildW4ReceiptDraft(scope,draftGrant,jointRecords,[shared],joint,{...draftClosing,indexStable:false}));
 ok("first W4 draft refuses foreign writer and source",!buildW4ReceiptDraft(scope,{...draftGrant,writerId:"foreign"},jointRecords,[shared],joint,draftClosing)&&!buildW4ReceiptDraft(scope,{...draftGrant,sourceSha256:"0".repeat(64)},jointRecords,[shared],joint,draftClosing));
 const freshDraft=buildW4ReceiptDraft(scope,draftGrant,jointRecords,[shared],joint,{...draftClosing,seal:P});
 ok("closing nonce changes audit evidence but never stable receipt identity",freshDraft.receiptSha256===draft.receiptSha256&&freshDraft.seal!==draft.seal);
 const installed={gate:"W4_ISOLATED_CLOUD",receiptBytesVerified:true,receiptSha256:draft.receiptSha256,observationSha256:draft.receipt.observationSha256,artifacts:draft.receipt.artifacts},closingReplay={...draftClosing,indexAbsent:false,receiptsStable:true,seal:P};
 const replay=compareInstalledW4Receipt(scope,draftGrant,jointRecords,[shared],joint,closingReplay,installed);
 ok("first W4 receipt exact readback uses independently reobserved evidence and no gate grant",replay?.exactArtifactSetReobserved===true&&replay.artifactCount===27&&!replay.gatePassed);
 ok("installed W4 replay rejects foreign observation, additional artifacts and changed closing state",!compareInstalledW4Receipt(scope,draftGrant,jointRecords,[shared],joint,closingReplay,{...installed,observationSha256:P})&&!compareInstalledW4Receipt(scope,draftGrant,jointRecords,[shared],joint,closingReplay,{...installed,artifacts:installed.artifacts.concat({kind:"EXTRA",sha256:H})})&&!compareInstalledW4Receipt(scope,draftGrant,jointRecords,[shared],joint,{...closingReplay,receiptsStable:false},installed));
 ok("independent author terminal hashes match exact existing three terminal receipts",jc.providerTerminalReceiptSubsetMatches&&jc.providerExpected.length===3&&jc.gitArtifactMatches&&jc.prewriteArtifactMatches&&jc.nativeArtifactMatches&&!jc.gatePassed);
 for(const kind of W4_AUTHOR_PROVIDER_KINDS){
  const wrong=jointRecords.map(r=>{if(r.observation.scenario!==kind)return r;const {seal:cs,...cb}=r.observation.component,c={...cb,observationSha256:H},{seal:os,...ob}=r.observation,z={...ob,component:{...c,seal:hash(c)}};return reseal(r,{observation:{...z,seal:hash(z)}});});
  ok("resealed producer observation mismatch rejected "+kind,await fail(()=>jointRun(wrong)));
  ok("missing actual terminal receipt stays held "+kind,!compareW4AuthorJournalArtifact(scope,jointRecords,joint,jointReceipts.filter(x=>x.kind!=="W4_TERMINAL_"+kind)).providerTerminalReceiptSubsetMatches);
 }
 ok("joint author replay requires final Docs independent read",await fail(()=>jointRun(jointRecords,{inspectFinal:false})));
 gMode="late-head";ok("late Git head drift after private and final Docs reads rejected",await fail(jointRun));gMode="";
 if(typeof capture==="function")capture({state:JSON.parse(C(nf.state)),terminals:Object.fromEntries(jointRecords.filter(r=>authorKinds.includes(r.observation.scenario)).map(r=>[r.observation.scenario,JSON.parse(C(r.observation.component))])),driveFetch:(u,o)=>jointFetch(u,{...o,headers:{...o.headers,Authorization:"Bearer reader"}}),gitFetch:gFetch,reset:()=>{gReads=gHeads=gPosts=pMedia=nMedia=nCopyReads=nCalls=finalDocReads=finalMetaReads=finalExports=0;pMeta.clear();nMeta.clear();},counts:()=>({gitHeads:gHeads,gitBlobs:gPosts,prewrite:pMedia,archiveCopies:nCopyReads,finalDocs:finalDocReads,exports:finalExports})});

 let apRpc=0,arpMode="";
 const arpc={...io,fetch:async(u,o)=>{
  if(o.method!=="POST")return io.fetch(u,o);apRpc++;const z=new URL(u),q=JSON.parse(o.body),[k,ch,expected]=q.parameters;
  if(z.pathname!=="/v1/scripts/deployment:run"||q.function!=="novelV6WorkspaceOwnerW4AuthorHistoryInput"||q.devMode!==false||k!=="WHEEL_ADMISSION"||expected!==hash(af.state)||o.headers.Authorization!=="Bearer execution")throw Error("author input fixture");
  if(arpMode==="lost")throw Error("lost");const r=core.authorHistory(S,{now:()=>now,current:()=>live,pin:()=>H,cursor:()=>cursor,writer:()=>fixtureWriter,principal:()=>P,digest,inspect:()=>({status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state:af.state,stateSha256:hash(af.state),journalFolderId:"journal",myDriveId:"root",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false})},k,arpMode==="challenge"?H:ch,expected);
  return new Response(JSON.stringify({done:true,response:{result:r}}));
 }};
 const aacquire=()=>{gets=0;now=1000;live=true;return acquireW4AuthorHistoryInput(scope,ar,arpc);};
 const ai=await aacquire();ok("fixed author RPC derives independently committed synthetic scope",C(ai.scope)===C(ascope)&&apRpc===1&&gets===6);
 arpMode="challenge";ok("author RPC challenge mismatch denied",await fail(aacquire));arpMode="lost";ok("lost author RPC is not retried",await fail(aacquire)&&apRpc===3);arpMode="";

 }
 const recorded=[];gets=0;now=1000;live=true;const batch=await collectW4ArtifactComponents(scope,{...io,record:(k,r)=>{recorded.push(k);r.observation=null;}});
 ok("live batch runs exact scopes and emits private copies",C(recorded)===C(kinds)&&batch.implementedCoverageComplete&&batch.gatePassed===false);
 gets=0;now=1000;live=true;let saved=0;const before=posts;ok("batch stops on failure without retry or fabricated completion",await fail(()=>collectW4ArtifactComponents(scope,{...io,record:()=>{saved++;mode="lost";}}))&&saved===1&&posts===before+2);mode="";

 return out;
}

// Independently obtain a stable owner-private Drive object via read-only
// REST. Never accept uploaded bytes as evidence of a provider readback.
// This component is not a gate inspector or a permission to write.
async function observePrivateDriveObject(spec,io,policy=null){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),start=io.now(),pin=C(spec),D=b=>crypto.createHash("sha256").update(b).digest("hex");
 const policyPin=C(policy),current=()=>io.current()===true&&C(spec)===pin&&C(policy)===policyPin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const raw=policy?.kind==="RAW",index=policy?.kind==="REVISION_INDEX",metadata=policy?.kind==="METADATA",revision=policy?.revision??null,version=v=>typeof v==="string"&&/^[0-9]{1,40}$/.test(v),mime=v=>typeof v==="string"&&v.length>0&&v.length<=255;
 if(!spec||!id(spec.id)||!id(spec.parentId)||spec.id===spec.parentId||!index&&!metadata&&!H(spec.bytesSha256)||!Number.isSafeInteger(start)||start<0||!current()||policy!==null&&(!raw&&!index&&!metadata||!version(spec.version)||!mime(spec.mime)||raw&&(spec.mime.startsWith("application/vnd.google-apps.")||!Number.isSafeInteger(spec.bytes)||spec.bytes<0||spec.bytes>20*1024*1024)||(index||metadata)&&["application/vnd.google-apps.folder","application/vnd.google-apps.shortcut"].includes(spec.mime)))throw Error("OBSERVER_PRIVATE_OBJECT_SCOPE");
 if(revision!==null&&(!index||spec.mime.startsWith("application/vnd.google-apps.")||!id(revision.id)||!H(revision.sha256)||!Number.isSafeInteger(revision.bytes)||revision.bytes<0||revision.bytes>20*1024*1024))throw Error("OBSERVER_REVISION_CONTENT_SCOPE");
 const token=io.token();if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("OBSERVER_PRIVATE_OBJECT_TOKEN");
 const base="https://www.googleapis.com/drive/v3/files/",fields="id,name,mimeType,version,size,parents,trashed,ownedByMe,shared,driveId,capabilities(canDownload)"+(policy?",sha256Checksum,headRevisionId,appProperties":"");
 async function call(k,suffix,q,max,raw=false){
  if(!current()||io.token()!==token||!id(k)||!["","/permissions","/revisions",...(revision&&k===spec.id?["/revisions/"+encodeURIComponent(revision.id)]:[])].includes(suffix))throw Error("OBSERVER_PRIVATE_OBJECT_REVOKED");
  const u=new URL(base+encodeURIComponent(k)+suffix);
  for(const [key,v] of Object.entries(q))u.searchParams.set(key,v);
  const r=await io.fetch(u,{method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+token,Accept:raw?"application/octet-stream":"application/json"}});
  if(r.status!==200||!r.body?.getReader){if([401,403,429].includes(r.status)||r.status>=500&&r.status<=599)throw Error("OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP");throw Error("OBSERVER_PRIVATE_OBJECT_HTTP");}
  const reader=r.body.getReader(),parts=[];let n=0;
  try{for(;;){const z=await reader.read();if(z.done)break;n+=z.value.byteLength;if(n>max)throw Error("OBSERVER_PRIVATE_OBJECT_LIMIT");parts.push(Buffer.from(z.value));}}
  finally{await reader.cancel().catch(()=>{});}
  if(!current()||io.token()!==token)throw Error("OBSERVER_PRIVATE_OBJECT_REVOKED");
  const bytes=Buffer.concat(parts);return raw?bytes:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 }
 const meta=k=>call(k,"",{fields,supportsAllDrives:"true"},262144);
 const own=m=>!!m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 async function acl(k){
  const r=await call(k,"/permissions",{fields:"nextPageToken,permissions(id,type,role,deleted)",supportsAllDrives:"true",pageSize:"100"},262144);
  return !r.nextPageToken&&Array.isArray(r.permissions)&&r.permissions.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner"&&r.permissions[0].deleted!==true;
 }
 async function ancestry(){
  const root=await meta("root"),chain=[],seen=new Set([spec.id]);let k=spec.parentId;
  if(!id(root?.id)||!own(root)||root.mimeType!=="application/vnd.google-apps.folder")throw Error("OBSERVER_PRIVATE_OBJECT_ROOT");
  while(k!==root.id){
   if(!id(k)||seen.has(k)||chain.length>=32)throw Error("OBSERVER_PRIVATE_OBJECT_ANCESTRY");seen.add(k);
   const m=await meta(k);
   if(m?.id!==k||!own(m)||m.mimeType!=="application/vnd.google-apps.folder"||!Array.isArray(m.parents)||m.parents.length!==1||!await acl(k))throw Error("OBSERVER_PRIVATE_OBJECT_ANCESTRY");
   chain.push(m);k=m.parents[0];
  }
  return {root,chain};
 }
 const exact=m=>{
  if(m?.id!==spec.id||!own(m)||C(m.parents)!==C([spec.parentId])||!version(m.version)||m.capabilities?.canDownload!==true)return false;
  if(policy&&(m.version!==spec.version||m.mimeType!==spec.mime))return false;
  if(index||metadata)return true;
  if(typeof m.size!=="string"||!/^(0|[1-9]\d{0,7})$/.test(m.size)||Number(m.size)>20*1024*1024)return false;
  return raw?Number(m.size)===spec.bytes&&(!m.sha256Checksum||m.sha256Checksum===spec.bytesSha256):["application/json","text/plain"].includes(m.mimeType)&&Number(m.size)>0;
 };
 // Revision IDs and Drive file versions are different namespaces. A
 // complete page traversal is only the API-visible revision index.
 async function revisions(){
  const seen=new Set(),tokens=new Set(),rows=[];let token="";
  for(let i=0;i<40;i++){
   const q=await call(spec.id,"/revisions",{fields:"nextPageToken,revisions(id,mimeType,modifiedTime,keepForever,size,md5Checksum,published)",pageSize:"100",...(token?{pageToken:token}:{})},2*1024*1024);
   if(!q||q.error||Object.keys(q).some(k=>!["nextPageToken","revisions"].includes(k))||!Array.isArray(q.revisions))throw Error("OBSERVER_REVISION_PAGE");
   for(const r of q.revisions){
    if(!r||!id(r.id)||seen.has(r.id)||Object.keys(r).some(k=>!["id","mimeType","modifiedTime","keepForever","size","md5Checksum","published"].includes(k))||r.mimeType!==undefined&&!mime(r.mimeType)||r.modifiedTime!==undefined&&(typeof r.modifiedTime!=="string"||!Number.isFinite(Date.parse(r.modifiedTime)))||r.keepForever!==undefined&&typeof r.keepForever!=="boolean"||r.published!==undefined&&typeof r.published!=="boolean"||r.size!==undefined&&(typeof r.size!=="string"||!/^\d{1,40}$/.test(r.size))||r.md5Checksum!==undefined&&!/^[a-f0-9]{32}$/.test(r.md5Checksum))throw Error("OBSERVER_REVISION_ROW");
    seen.add(r.id);rows.push(r);
   }
   if(rows.length>4000)throw Error("OBSERVER_REVISION_LIMIT");
   token=q.nextPageToken;
   if(token===undefined||token==="")return rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   if(typeof token!=="string"||token.length>4096||tokens.has(token))throw Error("OBSERVER_REVISION_PAGE_TOKEN");tokens.add(token);
  }
  throw Error("OBSERVER_REVISION_LIMIT");
 }
 const parents=await ancestry(),a=await meta(spec.id);
 if(policy?.expectedAncestors!==undefined&&(!metadata||!Array.isArray(policy.expectedAncestors)||C(parents.chain.map(m=>({id:m.id,name:m.name})))!==C(policy.expectedAncestors)))throw Error("OBSERVER_PRIVATE_OBJECT_EXPECTED_ANCESTRY");
 if(!exact(a)||!await acl(spec.id))throw Error("OBSERVER_PRIVATE_OBJECT_METADATA");
 let bytes=null,revisionRows=null;
 if(index){
  revisionRows=await revisions();
  if(revision){
   const row=revisionRows.find(r=>r.id===revision.id),path="/revisions/"+encodeURIComponent(revision.id);
   if(!row||row.keepForever!==true||row.mimeType!==spec.mime||row.size!==String(revision.bytes))throw Error("OBSERVER_REVISION_NOT_RETAINED");
   const get=()=>call(spec.id,path,{fields:"id,mimeType,modifiedTime,keepForever,size,md5Checksum,published"},262144);
   if(C(await get())!==C(row))throw Error("OBSERVER_REVISION_METADATA_CHANGED");
   bytes=await call(spec.id,path,{alt:"media"},revision.bytes,true);
   if(bytes.length!==revision.bytes||D(bytes)!==revision.sha256||row.md5Checksum&&crypto.createHash("md5").update(bytes).digest("hex")!==row.md5Checksum||C(await get())!==C(row))throw Error("OBSERVER_REVISION_BYTES_CHANGED");
  }
  if(!revisionRows.length||C(await revisions())!==C(revisionRows)||a.headRevisionId&&!revisionRows.some(r=>r.id===a.headRevisionId))throw Error("OBSERVER_REVISION_INDEX_CHANGED");
 }else if(!metadata&&!policy?.metadataOnly){
  bytes=await call(spec.id,"",{alt:"media",supportsAllDrives:"true"},Number(a.size),true);
  if(bytes.length!==Number(a.size)||D(bytes)!==spec.bytesSha256)throw Error("OBSERVER_PRIVATE_OBJECT_BYTES");
 }
 const b=await meta(spec.id),afterParents=await ancestry();
 if(!exact(b)||C(a)!==C(b)||!await acl(spec.id)||C(afterParents)!==C(parents)||!current())throw Error("OBSERVER_PRIVATE_OBJECT_CHANGED");
 const norm=m=>({...m,mime:m.mimeType,canDownload:m.capabilities?.canDownload===true});
 return {before:norm(a),after:norm(b),bytes:bytes===null?null:Array.from(bytes),parent:norm(parents.chain[0]||parents.root),rootId:parents.root.id,ancestrySha256:digest(C(parents)),revisionRows,observedAt:io.now()};
}

// Independent current-byte pair verification uses the same GAS raw-pair
// classifier. All source/backup identities derive from a sealed census
// and approved witness, not user-provided arbitrary download URLs.
// Cache only our own freshly parsed census snapshots, after deep freeze.
// Caller-supplied mutable census inputs still receive the original exact
// canonical-content fence at every provider boundary.
const immutableLegacyCensuses=new WeakMap();
function legacyCensusSnapshot(census){
 const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
 const byId=new Map();for(const x of census.objects){if(byId.has(x.id))throw Error("OBSERVER_LEGACY_CENSUS_DUPLICATE");byId.set(x.id,x);}
 freeze(census);immutableLegacyCensuses.set(census,{sha256:digest(C(census)),byId});return census;
}
function legacyCensusDigest(census){return immutableLegacyCensuses.get(census)?.sha256??digest(C(census));}
function legacyCensusMatches(census,k){const v=immutableLegacyCensuses.get(census);return v?(v.byId.has(k)?[v.byId.get(k)]:[]):census.objects.filter(x=>x?.id===k);}
function legacyCensusHas(census,k){const v=immutableLegacyCensuses.get(census);return v?v.byId.has(k):census.objects.some(x=>x?.id===k);}
function legacyCensusFence(scope,census){
 if(immutableLegacyCensuses.has(census)){const pin=C(scope);return ()=>C(scope)===pin;}
 const pin=C([scope,census]);return ()=>C([scope,census])===pin;
}
const legacyRawCore=vm.runInNewContext(source+"\nv6WorkspaceLegacyRawPair;");
async function observeLegacyRawPair(scope,census,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),start=io.now(),{seal,...body}=scope||{},w=scope?.witness;
 if(!scope||Object.keys(body).sort().join(",")!=="censusSha256,kind,ownerApproved,schema,witness,writerId"||scope.schema!==1||scope.kind!=="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"||scope.ownerApproved!==true||!id(scope.writerId)||!H(seal)||digest(C(body))!==seal||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||census.objects.length>100000||scope.censusSha256!==legacyCensusDigest(census)||!w||Object.keys(w).sort().join(",")!=="backupId,backupParentId,backupVersion,bytes,mime,sha256,sourceId,sourceParentId,sourceVersion"||![w.sourceId,w.sourceParentId,w.backupId,w.backupParentId].every(id)||new Set([w.sourceId,w.sourceParentId,w.backupId,w.backupParentId]).size!==4||!version(w.sourceVersion)||!version(w.backupVersion)||!H(w.sha256)||!Number.isSafeInteger(w.bytes)||w.bytes<0||w.bytes>20*1024*1024||typeof w.mime!=="string"||!w.mime||w.mime.length>255||w.mime.startsWith("application/vnd.google-apps.")||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_RAW_PAIR_SCOPE");
 const matches=legacyCensusMatches(census,w.sourceId);
 if(matches.length!==1||!Array.isArray(matches[0].recordedVersions)||legacyCensusHas(census,w.backupId))throw Error("OBSERVER_RAW_PAIR_CENSUS");
 const item=matches[0],pinned=legacyCensusFence(scope,census),current=()=>io.current()===true&&pinned()&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const held=reason=>({status:"OWNER_LEGACY_RAW_PAIR_HOLD",reason,scopeSeal:seal,sourceId:w.sourceId,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false});
 if(!current())throw Error("OBSERVER_RAW_PAIR_SCOPE");
 if(item.recordedVersions.some(v=>v!==w.sourceVersion))return held("HISTORICAL_VERSION_REQUIRED");
 const ss={id:w.sourceId,parentId:w.sourceParentId,version:w.sourceVersion,mime:w.mime,bytes:w.bytes,bytesSha256:w.sha256},bs={...ss,id:w.backupId,parentId:w.backupParentId,version:w.backupVersion};
 const token=io.token();if(typeof token!=="string"||!token)throw Error("OBSERVER_RAW_PAIR_TOKEN");
 const transport={...io,current:()=>current()&&io.token()===token};
 const a=await observePrivateDriveObject(ss,transport,{kind:"RAW"}),b=await observePrivateDriveObject(bs,transport,{kind:"RAW"});
 // Recheck BOTH objects after both byte reads, even if the provider
 // doesn't supply sha256Checksum. Metadata-only here is a race fence,
 // never standalone byte verification.
 const aa=await observePrivateDriveObject(ss,transport,{kind:"RAW",metadataOnly:true}),bb=await observePrivateDriveObject(bs,transport,{kind:"RAW",metadataOnly:true});
 const stable=(x,y)=>C(x.after)===C(y.before)&&x.ancestrySha256===y.ancestrySha256&&C(x.parent)===C(y.parent);
 if(!stable(a,aa)||!stable(b,bb)||!transport.current())throw Error("OBSERVER_RAW_PAIR_CHANGED");
 const pairs=new Map([[w.sourceId,[a.before,aa.after]],[w.backupId,[b.before,bb.after]],[w.backupParentId,[b.parent,bb.parent]]]),counts=new Map(),reads=new Set(),meta=k=>{const pair=pairs.get(k),i=counts.get(k)||0;if(!pair||i>=2)throw Error("OBSERVER_RAW_PAIR_READBACK");counts.set(k,i+1);return pair[i];};
 const result=legacyRawCore(S,{current:transport.current,meta,privateOwnerOnly:k=>pairs.has(k),readSource:(m,r,l)=>{if(![w.sourceId,w.backupId].includes(m.id)||reads.has(m.id)||r.method!=="DOWNLOAD"||l.maxBytes!==20*1024*1024)throw Error("OBSERVER_RAW_PAIR_READBACK");reads.add(m.id);return m.id===w.sourceId?a.bytes:b.bytes;},digestBytes:x=>crypto.createHash("sha256").update(Buffer.from(x)).digest("hex")},item,w);
 if(result?.status!=="RAW_CURRENT_PAIR_VERIFIED"||reads.size!==2||[...pairs.keys()].some(k=>counts.get(k)!==2)||!transport.current())throw Error("OBSERVER_RAW_PAIR_REVIEW");
 const evidence={schema:1,kind:"WORKSPACE_LEGACY_RAW_PAIR_COMPONENT_V1",scopeSeal:seal,censusSha256:scope.censusSha256,writerId:scope.writerId,sourceId:w.sourceId,backupId:w.backupId,proof:result,sourceMetadataSha256:digest(C(a.before)),backupMetadataSha256:digest(C(b.before)),startedAt:start,observedAt:io.now(),originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence)),pendingPreservation:"CURRENT_BYTES_ONLY"};
}
async function observeLegacyRevisionIndex(scope,census,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),{seal,...body}=scope||{},spec=scope?.source;
 if(!scope||Object.keys(body).sort().join(",")!=="censusSha256,kind,ownerApproved,schema,source,writerId"||scope.schema!==1||scope.kind!=="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"||scope.ownerApproved!==true||!id(scope.writerId)||!H(seal)||digest(C(body))!==seal||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||scope.censusSha256!==legacyCensusDigest(census)||!spec||!id(spec.id)||!id(spec.parentId)||typeof spec.version!=="string"||!/^\d{1,40}$/.test(spec.version)||typeof spec.mime!=="string"||!spec.mime||spec.mime.length>255||Object.keys(spec).sort().join(",")!=="id,mime,parentId,version"||legacyCensusMatches(census,spec.id).length!==1)throw Error("OBSERVER_REVISION_SCOPE");
 const pinned=legacyCensusFence(scope,census),current=()=>io.current()===true&&pinned(),start=io.now();
 const x=await observePrivateDriveObject(spec,{...io,current},{kind:"REVISION_INDEX"});
 if(!current()||!Array.isArray(x.revisionRows)||!x.revisionRows.length)throw Error("OBSERVER_REVISION_REVIEW");
 const evidence={schema:1,kind:"WORKSPACE_LEGACY_REVISION_INDEX_COMPONENT_V1",scopeSeal:seal,censusSha256:scope.censusSha256,writerId:scope.writerId,sourceId:spec.id,sourceVersion:spec.version,mime:spec.mime,metadataSha256:digest(C(x.before)),revisionIndexSha256:digest(C(x.revisionRows)),apiVisibleRevisions:x.revisionRows.length,revisionRows:x.revisionRows,startedAt:start,observedAt:x.observedAt,apiPaginationComplete:true,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence)),pendingPreservation:"REVISION_CONTENT_AND_COMPLETENESS_NOT_VERIFIED"};
}

// Binary revisions already marked keepForever can be independently read
// and compared against a fixed private archive. Do not change retention,
// do not treat Drive version numbers as revision IDs, and do not claim
// that all past revisions were retained or their contents preserved.
async function observeLegacyRetainedRevision(scope,census,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),version=x=>typeof x==="string"&&/^\d{1,40}$/.test(x),{seal,...body}=scope||{},spec=scope?.source,r=scope?.revision,b=scope?.archive,start=io.now();
 if(!scope||scope.schema!==1||scope.kind!=="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"||scope.ownerApproved!==true||Object.keys(body).sort().join(",")!=="archive,censusSha256,kind,ownerApproved,revision,schema,source,writerId"||!id(scope.writerId)||!H(seal)||digest(C(body))!==seal||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||scope.censusSha256!==legacyCensusDigest(census)||!spec||Object.keys(spec).sort().join(",")!=="id,mime,parentId,version"||!id(spec.id)||!id(spec.parentId)||!version(spec.version)||typeof spec.mime!=="string"||!spec.mime||spec.mime.length>255||spec.mime.startsWith("application/vnd.google-apps.")||!r||Object.keys(r).sort().join(",")!=="bytes,id,sha256"||!id(r.id)||!H(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024||!b||Object.keys(b).sort().join(",")!=="id,parentId,version"||!id(b.id)||!id(b.parentId)||!version(b.version)||new Set([spec.id,spec.parentId,b.id,b.parentId]).size!==4||legacyCensusMatches(census,spec.id).length!==1||legacyCensusHas(census,b.id)||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_RETAINED_REVISION_SCOPE");
 const pinned=legacyCensusFence(scope,census),token=io.token(),current=()=>io.current()===true&&pinned()&&io.token()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 if(typeof token!=="string"||!token||!current())throw Error("OBSERVER_RETAINED_REVISION_SCOPE");
 const read={...io,current},a=await observePrivateDriveObject(spec,read,{kind:"REVISION_INDEX",revision:r}),bs={...b,mime:spec.mime,bytes:r.bytes,bytesSha256:r.sha256};
 const archive=await observePrivateDriveObject(bs,read,{kind:"RAW"}),last=await observePrivateDriveObject(spec,read,{kind:"REVISION_INDEX"}),lastArchive=await observePrivateDriveObject(bs,read,{kind:"RAW",metadataOnly:true});
 if(C(a.after)!==C(last.before)||a.ancestrySha256!==last.ancestrySha256||C(a.revisionRows)!==C(last.revisionRows)||C(archive.after)!==C(lastArchive.before)||archive.ancestrySha256!==lastArchive.ancestrySha256||!Buffer.from(a.bytes).equals(Buffer.from(archive.bytes))||!current())throw Error("OBSERVER_RETAINED_REVISION_CHANGED");
 const evidence={schema:1,kind:"WORKSPACE_LEGACY_RETAINED_REVISION_COMPONENT_V1",scopeSeal:seal,censusSha256:scope.censusSha256,writerId:scope.writerId,sourceId:spec.id,sourceVersion:spec.version,revisionId:r.id,revisionIndexSha256:digest(C(a.revisionRows)),archiveId:b.id,archiveVersion:b.version,bytes:r.bytes,sha256:r.sha256,startedAt:start,observedAt:io.now(),retainedRevisionBytesVerified:true,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence)),pendingPreservation:"OTHER_REVISIONS_AND_VERSION_LINEAGE_NOT_VERIFIED"};
}

async function legacyRawRevisionTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false;}catch(_){return true;}},D=b=>crypto.createHash("sha256").update(b).digest("hex"),seal=b=>({...b,seal:digest(C(b))});
 const raw=Buffer.from([0,1,2,255]),w={sourceId:"original",sourceParentId:"sourceFolder",sourceVersion:"7",backupId:"backup",backupParentId:"backupFolder",backupVersion:"2",mime:"image/png",bytes:raw.length,sha256:D(raw)};
 let census={objects:[{id:"original",recordedVersions:["7"]},{id:"native",recordedVersions:["9"]}],holds:["DISCOVERY_INCOMPLETE"]},mode="",now=1000,live=true,calls=0,downloads=0,sourceMeta=0,lists=0,token="reader";
 const scope=()=>seal({schema:1,kind:"WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1",ownerApproved:true,writerId:"old",censusSha256:digest(C(census)),witness:w}),index=()=>seal({schema:1,kind:"WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1",ownerApproved:true,writerId:"old",censusSha256:digest(C(census)),source:{id:"native",parentId:"sourceFolder",version:"9",mime:"application/vnd.google-apps.document"}});
 const owner={ownedByMe:true,shared:false,trashed:false},F="application/vnd.google-apps.folder",rev1={id:"revA",mimeType:"application/vnd.google-apps.document",modifiedTime:"2026-01-01T00:00:00Z"},rev2={id:"revB",mimeType:rev1.mimeType,modifiedTime:"2026-01-02T00:00:00Z"};
 const io={now:()=>now,current:()=>live,token:()=>token,fetch:async(u,o)=>{
  calls++;const url=new URL(u),[, , , ,k,sub]=url.pathname.split("/");if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader"||!["root","sourceFolder","backupFolder","original","backup","native"].includes(k))throw Error("fixture scope");
  if(url.searchParams.get("alt")==="media"){downloads++;if(mode==="revoked")live=false;if(mode==="token")token="changed";return new Response(mode==="bytes"&&k==="backup"?Buffer.alloc(raw.length):raw,{status:200});}
  let b;
  if(sub==="permissions")b={permissions:[{type:"user",role:"owner"}],...(mode==="acl"&&k==="backup"?{nextPageToken:"next"}:{})};
  else if(sub==="revisions"){
   lists++;if(k!=="native")throw Error("wrong revisions");
   const next=url.searchParams.get("pageToken");
   b=next?{revisions:[mode==="duplicate"?rev1:mode==="revision-drift"&&lists>2?{...rev2,id:"revC"}:rev2],...(mode==="loop"?{nextPageToken:"next"}:{})}:{revisions:[rev1],nextPageToken:"next"};
  }else if(k==="root")b={id:"rootId",name:"root",mimeType:F,version:"1",...owner};
  else if(k.endsWith("Folder"))b={id:k,name:k,mimeType:F,version:"1",parents:["rootId"],...owner};
  else if(k==="native")b={id:k,name:k,mimeType:rev1.mimeType,version:"9",parents:["sourceFolder"],capabilities:{canDownload:true},...owner};
  else{
   if(k==="original")sourceMeta++;
   b={id:k,name:k,mimeType:w.mime,version:k==="original"?(mode==="late-version"&&sourceMeta>2?"8":"7"):"2",size:String(raw.length),parents:[k==="original"?"sourceFolder":"backupFolder"],capabilities:{canDownload:true},...owner};
  }
  return new Response(JSON.stringify(b),{status:200});
 }};
 const reset=()=>{calls=downloads=sourceMeta=lists=0;live=true;token="reader";now=1000;},pair=()=>{reset();return observeLegacyRawPair(scope(),census,io);},revisions=()=>{reset();return observeLegacyRevisionIndex(index(),census,io);};
 let r=await pair();ok("actual two private raw byte downloads and cross-object recheck share GAS classifier",r.proof.status==="RAW_CURRENT_PAIR_VERIFIED"&&downloads===2&&sourceMeta===4&&r.originalVersionHistoryVerified===false&&r.gatePassed===false);
 for(const m of ["bytes","acl","late-version","revoked","token"]){mode=m;ok("raw pair denies "+m,await fail(pair));}
 mode="";const old=census;census={...census,objects:[{id:"original",recordedVersions:["6","7"]},census.objects[1]]};r=await pair();ok("recorded prior Drive version remains held without any network",r.reason==="HISTORICAL_VERSION_REQUIRED"&&calls===0);census=old;
 r=await revisions();ok("two full paginated native revision index sweeps retain IDs but no history or bytes claim",lists===4&&downloads===0&&r.apiVisibleRevisions===2&&r.revisionRows[1].id==="revB"&&r.originalVersionHistoryVerified===false&&r.gatePassed===false);
 for(const m of ["duplicate","loop","revision-drift"]){mode=m;ok("revision index denies "+m,await fail(revisions));}
 mode="";reset();const {seal:ignored,...foreign}=index();ok("foreign source not in sealed census denied before network",await fail(()=>observeLegacyRevisionIndex(seal({...foreign,source:{...foreign.source,id:"foreign"}}),census,io))&&calls===0);
 // A separate raw revision fixture exercises only fixed GET paths.
 const history=Buffer.from([7,6,5]),rev={id:"historical",mimeType:"image/png",keepForever:true,size:String(history.length),md5Checksum:crypto.createHash("md5").update(history).digest("hex")};
 const hs=()=>seal({schema:1,kind:"WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1",ownerApproved:true,writerId:"old",censusSha256:digest(C(census)),source:{id:"original",parentId:"sourceFolder",version:"7",mime:"image/png"},revision:{id:rev.id,bytes:history.length,sha256:D(history)},archive:{id:"backup",parentId:"backupFolder",version:"2"}});
 let hmode="",hmedia=0,hgets=0;
 const hio={...io,fetch:async(u,o)=>{
  const url=new URL(u),[, , , ,k,sub,rid]=url.pathname.split("/");
  if(o.method!=="GET"||o.redirect!=="error"||url.origin!=="https://www.googleapis.com"||o.headers.Authorization!=="Bearer reader")throw Error("historical fixture scope");
  if(sub==="revisions"){
   if(k!=="original"||rid&&rid!==rev.id)throw Error("historical scope");
   const row={...rev,keepForever:hmode!=="purgeable"};
   if(url.searchParams.get("alt")==="media"){hmedia++;return new Response(hmode==="revision-bytes"?Buffer.alloc(history.length):history,{status:200});}
   hgets++;return new Response(JSON.stringify(rid?row:{revisions:[row]}),{status:200});
  }
  if(k==="backup"&&!sub){
   if(url.searchParams.get("alt")==="media")return new Response(hmode==="archive-bytes"?Buffer.alloc(history.length):history,{status:200});
   return new Response(JSON.stringify({id:k,name:k,mimeType:w.mime,version:"2",size:String(history.length),parents:["backupFolder"],capabilities:{canDownload:true},...owner}),{status:200});
  }
  return io.fetch(u,o);
 }};
 const retained=()=>{reset();hmedia=hgets=0;return observeLegacyRetainedRevision(hs(),census,hio);};
 r=await retained();ok("retained binary revision bytes match actual private archive; no full history claim",hmedia===1&&hgets===6&&r.retainedRevisionBytesVerified===true&&r.originalVersionHistoryVerified===false&&r.gatePassed===false);
 for(const m of ["purgeable","revision-bytes","archive-bytes"]){hmode=m;ok("retained revision holds "+m,await fail(retained));}
 hmode="purgeable";ok("purgeable revision never downloaded or mutated",await fail(retained)&&hmedia===0);

 // Actual checkpoint bytes -> shared census -> raw/current and native
 // revision observation, with the live-pointer / full-history hold retained.
 mode="";const state={schema:1,repo:"Secileya/Novel",controlFolder:"sourceFolder",files:{"小說/a.png":{id:"original",gitSha:"a".repeat(40)},"小說/b.md":{id:"native",gitSha:"b".repeat(40)}},watch:{original:{version:"7"},native:{version:"9"}},reversePending:{},candidates:{},routes:{},errors:{},discovery:{complete:true,queue:[]}},stateBytes=Buffer.from(JSON.stringify(state)),actualCensus=legacyCensusCore(S,{digest},"V3",state);
 census=actualCensus;
 const registry=seal({legacy:[{writerId:"old",stoppedStateSha256:actualCensus.stateSha256}]}),spec={kind:"V3",id:"checkpoint",parentId:"sourceFolder",version:"1",mime:"application/json",bytes:stateBytes.length,bytesSha256:D(stateBytes)},reviewBody={schema:1,kind:"WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_SCOPE_V1",ownerApproved:true,registrySeal:registry.seal,writerId:"old",state:spec,driveSlot:"DRIVE",observations:[scope(),index()]},reviewScope=seal(reviewBody);
 let reviewMode="",stateMeta=0,sourceReads=0,receipts=[];
 const rio={...io,record:(name,r)=>receipts.push([name,r]),fetch:async(u,o)=>{
  const z=new URL(u),[, , , ,k,sub]=z.pathname.split("/");if(k!=="checkpoint"){if(["original","native","backup"].includes(k))sourceReads++;return io.fetch(u,o);}
  if(z.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("checkpoint fixture");
  if(z.searchParams.get("alt")==="media")return new Response(reviewMode==="bytes"?Buffer.alloc(stateBytes.length):stateBytes,{status:200});
  const q=sub==="permissions"?{permissions:[{type:"user",role:"owner"}]}:{id:k,name:k,mimeType:"application/json",version:reviewMode==="drift"&&++stateMeta>2?"2":"1",size:String(stateBytes.length),parents:["sourceFolder"],capabilities:{canDownload:true},...owner};
  return new Response(JSON.stringify(q),{status:200});
 }};
 const review=(s=reviewScope)=>{reset();stateMeta=sourceReads=0;receipts=[];return collectLegacyPreservationReview(s,registry,rio);};
 r=await review();ok("actual legacy checkpoint bytes drive shared census and both current raw/native revision components without live-pointer or history claim",r.known===2&&r.currentRawPairs===1&&r.revisionIndexes===1&&r.checkpointStable&&r.livePointerVerified===false&&r.pendingUnpreserved===null&&r.gatePassed===false&&receipts.length===3&&r.holds.includes("LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED"));
 reviewMode="bytes";ok("changed checkpoint bytes block before original observations",await fail(review)&&receipts.length===0);
 reviewMode="drift";r=await review();ok("checkpoint drift after original reads retained as explicit hold",r.currentRawPairs===1&&r.revisionIndexes===1&&!r.checkpointStable&&r.holds.includes("LEGACY_CHECKPOINT_CHANGED"));
 reviewMode="";mode="bytes";r=await review();ok("one original failure does not conceal other independently read revision index",r.currentRawPairs===0&&r.revisionIndexes===1&&r.holds.includes("OBJECT_000_REVIEW_REQUIRED"));mode="";
 r=await review(seal({...reviewBody,observations:[scope()]}));ok("missing approved original scope remains explicit coverage hold",r.currentRawPairs===1&&r.revisionIndexes===0&&r.holds.includes("LEGACY_ORIGINAL_COVERAGE_INCOMPLETE"));
 const foreignOriginal={...index().source,id:"foreign"},badIndex=seal({...Object.fromEntries(Object.entries(index()).filter(([k])=>k!=="seal")),source:foreignOriginal});
 ok("foreign or duplicate original scope rejected, never downloaded",await fail(()=>review(seal({...reviewBody,observations:[badIndex]})))&&receipts.length===0&&await fail(()=>review(seal({...reviewBody,observations:[scope(),scope()]})))&&sourceReads===0);
 const wrongCensus=seal({...Object.fromEntries(Object.entries(index()).filter(([k])=>k!=="seal")),censusSha256:"f".repeat(64)});
 ok("caller census digest cannot substitute actual checkpoint census",await fail(()=>review(seal({...reviewBody,observations:[wrongCensus]})))&&receipts.length===0);

 const anchor=seal({...reviewBody,observations:[]}),capture=async observations=>{const s=seal({...reviewBody,observations}),summary=await review(s);return {scope:s,summary,records:receipts.map(x=>x[1])};};
 const batchA=await capture([scope()]),batchB=await capture([index()]),merge=xs=>mergeLegacyPreservationBatches(registry,anchor,census,xs);
 mode="bytes";const heldBatch=await capture([scope(),index()]);mode="";
 const heldCov=merge([heldBatch]);
 ok("failed component carries exact scope and source binding; other source evidence remains countable",heldBatch.records[1].scopeSeal===heldBatch.scope.observations[0].seal&&heldBatch.records[1].sourceId==="original"&&heldCov.failedSourceIds.includes("original")&&heldCov.uniqueRevisionIndexes===1&&heldCov.uniqueCurrentRawPairs===0&&heldCov.holds.includes("LEGACY_COMPONENT_REVIEW_REQUIRED")&&!heldCov.gatePassed);
 const corruptHeld={...heldBatch,records:heldBatch.records.slice()};corruptHeld.records[1]={...corruptHeld.records[1],sourceId:"native"};
 const {seal:hs0,...hb0}=heldBatch.summary;corruptHeld.summary=seal({...hb0,results:hb0.results.map((x,i)=>i?x:{...x,sha256:digest(C(corruptHeld.records[1]))})});
 ok("resealed component hold cannot be reassigned to another census source",await fail(()=>merge([corruptHeld])));
 let cov=merge([batchA,batchB]);ok("split legacy batches recompute unique coverage while retaining revision and authority holds",cov.known===2&&cov.uniqueCurrentRawPairs===1&&cov.uniqueRevisionIndexes===1&&cov.unobservedSourceIds.length===0&&cov.missingRevisionIndexSourceIds.length===1&&cov.gatePassed===false&&cov.originalVersionHistoryVerified===false);
 ok("duplicate batch replay rejected",await fail(()=>merge([batchA,batchA])));
 const bad={...batchA,records:batchA.records.slice()};bad.records[1]={...bad.records[1],sourceId:"foreign"};
 ok("tampered individual receipt rejected despite original summary",await fail(()=>merge([bad,batchB])));
 const {seal:oldSummary,...summaryBody}=batchA.summary;
 ok("re-sealed forged summary count rejected",await fail(()=>merge([{...batchA,summary:seal({...summaryBody,currentRawPairs:2})},batchB])));
 reviewMode="drift";const changed=await capture([scope()]);reviewMode="";
 cov=merge([changed,batchB]);ok("batch checkpoint drift removes affected source from merged coverage",cov.uniqueCurrentRawPairs===0&&cov.driftSourceIds.includes("original")&&cov.holds.includes("LEGACY_CROSS_BATCH_DRIFT"));

 // The registry seal in the anchor and all scopes must match the plan.
 const planRegistry=seal({writerId:"new",legacy:registry.legacy}),planAnchor=seal({...reviewBody,registrySeal:planRegistry.seal,observations:[]});
 const planFor=observations=>seal({schema:1,kind:"WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1",ownerApproved:true,registry:planRegistry,anchor:planAnchor,observations});
 const ebody=Object.fromEntries(Object.entries(index()).filter(([k])=>k!=="seal")),many=Array.from({length:8021},(_,i)=>seal({...ebody,source:{...ebody.source,id:"source"+i}})),chunks=legacyPreservationBatchPlan(planFor(many));
 ok("8021 approved tasks automatically partition into 63 bounded scopes without W4 or manual per-batch approvals",chunks.length===63&&chunks.slice(0,-1).every(x=>x.observations.length===128)&&chunks.at(-1).observations.length===85);
 ok("duplicate task across a 128-task boundary rejected",await fail(()=>legacyPreservationBatchPlan(planFor([...many.slice(0,128),many[0]]))));
 ok("mixed checkpoint census in batch plan rejected",await fail(()=>legacyPreservationBatchPlan(planFor([many[0],seal({...ebody,censusSha256:"f".repeat(64)})]))));

 const frozen=legacyCensusSnapshot(legacyCensusCore(S,{digest},"V3",state)),fh=legacyCensusDigest(frozen),ff=legacyCensusFence(scope(),frozen);
 ok("fresh internal census deeply frozen and cached with exact canonical hash and ID lookup",Object.isFrozen(frozen.objects[0].recordedVersions)&&Object.isFrozen(frozen.holds)&&fh===digest(C(frozen))&&legacyCensusMatches(frozen,"original").length===1&&ff());
 const mutable=JSON.parse(C(frozen)),mf=legacyCensusFence(scope(),mutable);mutable.holds.push("NEW_HOLD");
 ok("unregistered mutable census retains exact content drift fence",!mf());
 const tmp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-batches-"));
 try{
  const p=planFor([scope(),index()]);reset();stateMeta=sourceReads=0;reviewMode="";
  const first=await runLegacyBatchPlan(p,tmp,rio,1);
  ok("standalone bounded journal performs actual mock REST reads and recomputes private coverage",first.completedBatches===1&&first.processedBatches.length===1&&first.coverage.uniqueCurrentRawPairs===1&&first.coverage.uniqueRevisionIndexes===1&&first.gatePassed===false&&downloads===2);
  reset();stateMeta=sourceReads=0;
  const resumed=await runLegacyBatchPlan(p,tmp,rio,1);
  ok("resuming exact completed private journal rechecks checkpoint without source downloads or revisions",resumed.processedBatches.length===0&&resumed.completedBatches===1&&downloads===0&&lists===0&&resumed.coverage.uniqueCurrentRawPairs===1);
  ok("coverage identifies native history separately from binary raw and unknown representation",C(resumed.coverage.nativeHistoryRequiredSourceIds)===C(["native"])&&resumed.coverage.missingBinaryRawPairSourceIds.length===0&&resumed.coverage.unclassifiedRepresentationSourceIds.length===0&&resumed.holds.includes("LEGACY_NATIVE_HISTORY_CONTENT_REQUIRED"));
  const audit=await runLegacyBatchPlan(p,tmp,rio,1,true);
  ok("reconcile mode reads completed journal without replay or authority",audit.processedBatches.length===0&&audit.providerHistoryReobserved===false&&audit.releaseAuthorized===false);
  const file=path.join(tmp,"BATCH_0000","OBJECT_000.json"),bytes=fs.readFileSync(file,"utf8");fs.writeFileSync(file,bytes.replace("original","foreign"));
  ok("tampered persisted private object receipt blocks resume",await fail(()=>runLegacyBatchPlan(p,tmp,rio,1,true)));fs.writeFileSync(file,bytes);
  const summary=path.join(tmp,"BATCH_0000","summary.json");fs.unlinkSync(summary);
  reset();stateMeta=sourceReads=0;
  const interrupted=await runLegacyBatchPlan(p,tmp,rio,1,true);
  ok("observe-only reports incomplete exact prefix without source replay",interrupted.incompleteBatches.length===1&&interrupted.processedBatches.length===0&&interrupted.holds.includes("LEGACY_BATCH_JOURNAL_INCOMPLETE")&&downloads===0&&lists===0&&fs.existsSync(file));
  reset();stateMeta=sourceReads=0;const settled=await runLegacyBatchPlan(p,tmp,rio,1);
  ok("complete receipt prefix with lost summary settles without source or revision replay",settled.completedBatches===1&&settled.incompleteBatches.length===0&&downloads===0&&lists===0&&fs.existsSync(summary));
  const second=path.join(tmp,"BATCH_0000","OBJECT_001.json");fs.unlinkSync(summary);fs.unlinkSync(second);
  reset();stateMeta=sourceReads=0;const tail=await runLegacyBatchPlan(p,tmp,rio,1);
  ok("partial preservation batch resumes only missing revision index, not completed raw pair",tail.completedBatches===1&&tail.coverage.uniqueCurrentRawPairs===1&&tail.coverage.uniqueRevisionIndexes===1&&downloads===0&&lists>0);
  fs.unlinkSync(summary);fs.unlinkSync(file);
  reset();stateMeta=sourceReads=0;ok("non-prefix journal gap fails before source reads",await fail(()=>runLegacyBatchPlan(p,tmp,rio,1))&&downloads===0&&lists===0);

 }finally{fs.rmSync(tmp,{recursive:true,force:true});}


 {
 const preservationStopDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-batch-stop-"));
 try{
  const p=planFor([scope(),index()]),journal=path.join(preservationStopDir,"BATCH_0000");let stopMode="mid",anchorMedia=0;
  const stopIO={...rio,fetch:async(u,o)=>{const z=new URL(u),[,,,,k,sub]=z.pathname.split("/");
   if(stopMode==="mid"&&k==="native"&&sub==="revisions")return new Response("{}",{status:429});
   if(k==="checkpoint"&&z.searchParams.get("alt")==="media"){anchorMedia++;if(stopMode==="outer-close"&&anchorMedia===3)return new Response("{}",{status:429});}
   return rio.fetch(u,o);
  }};
  reset();stateMeta=sourceReads=anchorMedia=0;let sr=await runLegacyBatchPlan(p,preservationStopDir,stopIO,1);
  ok("actual REST quota during revision index leaves raw receipt, suppresses coverage and final summary",sr.providerStopped&&!sr.checkpointStable&&sr.coverage===null&&sr.incompleteBatches.length===1&&fs.existsSync(path.join(journal,"OBJECT_000.json"))&&!fs.existsSync(path.join(journal,"OBJECT_001.json"))&&!fs.existsSync(path.join(journal,"summary.json"))&&downloads===2);
  const stopLatch=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-batch-stop-latch-"));
  try{const l=createRemoteInterlock(stopLatch,planRegistry.writerId);l.reserveReview(p.seal,"LEGACY_COVERAGE",1000);ok("sealed controlled GET-only preservation stop releases review latch",l.finishReview(p.seal,"LEGACY_COVERAGE",sr,true)&&!l.held());}finally{fs.rmSync(stopLatch,{recursive:true,force:true});}
  stopMode="";reset();stateMeta=sourceReads=anchorMedia=0;sr=await runLegacyBatchPlan(p,preservationStopDir,stopIO,1);
  ok("actual REST resumes stopped preservation batch from exact raw receipt without repeat download",sr.completedBatches===1&&sr.coverage.uniqueCurrentRawPairs===1&&sr.coverage.uniqueRevisionIndexes===1&&downloads===0&&lists>0);
  fs.rmSync(journal,{recursive:true,force:true});stopMode="outer-close";reset();stateMeta=sourceReads=anchorMedia=0;sr=await runLegacyBatchPlan(p,preservationStopDir,stopIO,1);
  ok("actual final checkpoint quota retains completed batch but exports no coverage",sr.providerStopped&&!sr.checkpointStable&&sr.coverage===null&&sr.completedBatches===1&&fs.existsSync(path.join(journal,"summary.json")));
  stopMode="";reset();stateMeta=sourceReads=anchorMedia=0;sr=await runLegacyBatchPlan(p,preservationStopDir,stopIO,1);
  ok("fresh checkpoint reconciles completed batch after final quota without source replay",sr.checkpointStable&&sr.completedBatches===1&&sr.coverage.uniqueRevisionIndexes===1&&downloads===0&&lists===0);
 }finally{fs.rmSync(preservationStopDir,{recursive:true,force:true});}
 }

 const locBody={schema:1,kind:"WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_PLAN_V1",ownerApproved:true,registry:planRegistry,anchor:planAnchor},locPlan=seal(locBody),locDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-locator-"));
 try{
  reset();stateMeta=sourceReads=0;reviewMode="";
  const loc=await runLegacyIndexLocatorPlan(locPlan,locDir,rio,1);
  ok("completed locator result passes directly into the existing preservation runner",C(legacyPreservationPlanInput(loc))===C(loc.batchPlan));
  const {seal:ls,...lb}=loc;ok("partial or tampered locator result cannot become a preservation plan",await fail(()=>legacyPreservationPlanInput(seal({...lb,completedBatches:0})))&&await fail(()=>legacyPreservationPlanInput({...loc,locatedIndexTasks:3})));
  ok("actual checkpoint census derives exact native and binary index task scopes without original content or revision reads",loc.known===2&&loc.locatedIndexTasks===2&&loc.batchPlan.observations.length===2&&loc.completedBatches===1&&loc.sourceContentsRead===false&&downloads===0&&lists===0&&loc.gatePassed===false&&legacyPreservationBatchPlan(loc.batchPlan).length===1);
  reset();stateMeta=sourceReads=0;const resumed=await runLegacyIndexLocatorPlan(locPlan,locDir,rio,1);
  ok("completed locator private receipt reopens without rescanning originals",resumed.processedBatches.length===0&&resumed.locatedIndexTasks===2&&sourceReads===0&&C(resumed.batchPlan)===C(loc.batchPlan));
  const p=path.join(locDir,"LOCATOR_0000.json"),raw=fs.readFileSync(p,"utf8");fs.writeFileSync(p,raw.replace("original","foreign"));
  ok("tampered locator receipt refuses resume",await fail(()=>runLegacyIndexLocatorPlan(locPlan,locDir,rio,1,true)));fs.writeFileSync(p,raw);
  const fresh=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-locator-hold-"));
  try{mode="late-version";reset();stateMeta=sourceReads=0;const held=await runLegacyIndexLocatorPlan(locPlan,fresh,rio,1);ok("metadata drift remains explicit hold and other source still receives exact index task",held.locatedIndexTasks===1&&held.unlocated.some(x=>x.sourceId==="original")&&held.batchPlan.observations[0].source.id==="native");}finally{mode="";fs.rmSync(fresh,{recursive:true,force:true});}
 }finally{fs.rmSync(locDir,{recursive:true,force:true});}

 const [firstLocatorId,secondLocatorId]=actualCensus.objects.map(x=>x.id);
 const quotaDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-quota-"));
 try{
  let stopped=0,other=0;
  const qio={...rio,fetch:async(u,o)=>{const z=new URL(u),k=z.pathname.split("/")[4];if(k==="native")other++;if(k===firstLocatorId&&z.pathname.endsWith("/permissions")){stopped++;return new Response("{}",{status:429});}return rio.fetch(u,o);}};
  const stoppedResult=await runLegacyIndexLocatorPlan(locPlan,quotaDir,qio,1);
  ok("provider quota failure during source ACL stops locator, not a permanent source hold",stoppedResult.providerStopped&&stoppedResult.checkpointStable===false&&stoppedResult.batchPlan===null&&stoppedResult.unlocated.length===0&&stopped===1&&fs.readdirSync(quotaDir).length===0&&await fail(()=>legacyPreservationPlanInput(stoppedResult)));
 }finally{fs.rmSync(quotaDir,{recursive:true,force:true});}

 const resumeDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-locator-resume-"));
 try{
  let stop=0,reads=[];
  const qio={...rio,fetch:async(u,o)=>{const z=new URL(u),k=z.pathname.split("/")[4];if(k==="original"||k==="native")reads.push(k);if(k===secondLocatorId&&z.pathname.endsWith("/permissions")){stop++;return new Response("{}",{status:429});}return rio.fetch(u,o);}};
  reset();stateMeta=sourceReads=0;
  const stoppedResult=await runLegacyIndexLocatorPlan(locPlan,resumeDir,qio,1);
  ok("interrupted second source preserves first exact private row receipt",stoppedResult.providerStopped&&stoppedResult.checkpointStable===false&&stoppedResult.batchPlan===null&&stoppedResult.locatedIndexTasks===1&&stop===1&&C(fs.readdirSync(resumeDir))===C(["LOCATOR_0000_ROW_000.json"]));
  reset();stateMeta=sourceReads=0;const partial=await runLegacyIndexLocatorPlan(locPlan,resumeDir,rio,1,true);
  ok("observe-only partial locator reports durable progress without rescanning",partial.completedBatches===0&&partial.locatedIndexTasks===1&&C(partial.missingSourceIds)===C([secondLocatorId])&&sourceReads===0&&partial.holds.includes("LEGACY_LOCATOR_BATCHES_PENDING")&&await fail(()=>legacyPreservationPlanInput(partial)));
  const rp=path.join(resumeDir,"LOCATOR_0000_ROW_000.json"),raw=fs.readFileSync(rp,"utf8");fs.writeFileSync(rp,raw.replace(firstLocatorId,"foreign"));
  reset();stateMeta=sourceReads=0;ok("corrupted partial receipt stops before source reads",await fail(()=>runLegacyIndexLocatorPlan(locPlan,resumeDir,rio,1))&&sourceReads===0);fs.writeFileSync(rp,raw);
  reads=[];reset();stateMeta=sourceReads=0;const resumed=await runLegacyIndexLocatorPlan(locPlan,resumeDir,{...rio,fetch:async(u,o)=>{const k=new URL(u).pathname.split("/")[4];if(k==="original"||k==="native")reads.push(k);return rio.fetch(u,o);}},1);
  ok("resume reads only unfinished source and emits existing complete batch plan",resumed.completedBatches===1&&resumed.locatedIndexTasks===2&&!reads.includes(firstLocatorId)&&reads.includes(secondLocatorId)&&C(legacyPreservationPlanInput(resumed))===C(resumed.batchPlan));
  const full=path.join(resumeDir,"LOCATOR_0000.json"),fullRaw=fs.readFileSync(full,"utf8");fs.unlinkSync(full);
  reset();stateMeta=sourceReads=0;const rebuilt=await runLegacyIndexLocatorPlan(locPlan,resumeDir,rio,1);
  ok("all row receipts survive crash before full batch settlement; rebuild without original reads",rebuilt.completedBatches===1&&sourceReads===0&&fs.readFileSync(full,"utf8")===fullRaw);
  const partialReceipt=JSON.parse(raw),{seal:ps,...pb}=partialReceipt;const row=pb.rows[0],changed=seal({...pb,rows:[{...row,metadataSha256:"f".repeat(64)}]});fs.writeFileSync(rp,JSON.stringify(changed));
  reset();stateMeta=sourceReads=0;ok("resealed row versus full receipt mismatch blocks resume before source reads",await fail(()=>runLegacyIndexLocatorPlan(locPlan,resumeDir,rio,1,true))&&sourceReads===0);fs.writeFileSync(rp,raw);
  fs.unlinkSync(rp);reset();stateMeta=sourceReads=0;ok("missing first sidecar while later sidecar exists is never silently replayed",await fail(()=>runLegacyIndexLocatorPlan(locPlan,resumeDir,rio,1,true))&&sourceReads===0);fs.writeFileSync(rp,raw,{mode:0o600});
 }finally{fs.rmSync(resumeDir,{recursive:true,force:true});}
 const stopDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-locator-anchor-stop-")),latchDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-legacy-locator-stop-latch-"));
 try{
  let anchorMode="open",anchorReads=0,sourceCalls=0;
  const qio={...rio,fetch:async(u,o)=>{const z=new URL(u),k=z.pathname.split("/")[4];if(k==="original"||k==="native")sourceCalls++;if(k==="checkpoint"&&z.searchParams.get("alt")==="media"){anchorReads++;if(anchorMode==="open"||anchorMode==="close"&&anchorReads===2)return new Response("{}",{status:429});}return rio.fetch(u,o);}};
  reset();stateMeta=sourceReads=0;let r=await runLegacyIndexLocatorPlan(locPlan,stopDir,qio,1);
  ok("opening checkpoint quota returns no census or source claims",r.providerStopped&&r.checkpointStable===false&&r.known===null&&r.batchPlan===null&&sourceCalls===0);
  const latch=createRemoteInterlock(latchDir,planRegistry.writerId);latch.reserveReview(locPlan.seal,"LEGACY_INDEX_LOCATOR",1000);
  ok("unsealed or forged partial provider stop cannot clear read latch",await fail(()=>latch.finishReview(locPlan.seal,"LEGACY_INDEX_LOCATOR",{...r,providerStopped:false},true))&&latch.held());
  ok("durable negative GET-only stop receipt releases local latch for explicit resume",latch.finishReview(locPlan.seal,"LEGACY_INDEX_LOCATOR",r,true)&&!latch.held());
  anchorMode="close";anchorReads=sourceCalls=0;reset();stateMeta=sourceReads=0;r=await runLegacyIndexLocatorPlan(locPlan,stopDir,qio,1);
  ok("closing checkpoint quota preserves all sidecars but suppresses plan",r.providerStopped&&!r.checkpointStable&&r.completedBatches===1&&r.locatedIndexTasks===2&&r.batchPlan===null&&await fail(()=>legacyPreservationPlanInput(r)));
  anchorMode="";anchorReads=sourceCalls=0;reset();stateMeta=sourceReads=0;r=await runLegacyIndexLocatorPlan(locPlan,stopDir,qio,1);
  ok("fresh checkpoint readback after quota makes completed receipts eligible again without source replay",!r.providerStopped&&r.checkpointStable&&r.completedBatches===1&&sourceCalls===0&&!!legacyPreservationPlanInput(r));
 }finally{fs.rmSync(stopDir,{recursive:true,force:true});fs.rmSync(latchDir,{recursive:true,force:true});}

 // Actual capture core writes the same immutable checkpoint layout used
 // in paused GAS. The owner reader must derive scopes from those real bytes.
 const capCore=vm.runInNewContext(source+"\nrunV6WorkspaceLegacyCaptureStep;"),capObjects=new Map(),capHeads=new Map(),capBinding={writerId:"new",rootId:"rootId",folderId:"backupFolder",journalFolderId:"captureJournal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024},capPlan=seal({schema:1,kind:"WORKSPACE_LEGACY_CAPTURE_V1",ownerApproved:true,binding:capBinding,censusSha256:digest(C(actualCensus)),sourceParentIds:["sourceFolder"]}),capNs="v6_legacy_capture_"+capPlan.seal,capStorage={digest,head:k=>capHeads.get(k)||null,setHead:(k,v)=>capHeads.set(k,v),put:(k,v)=>{const key="captureObj"+capObjects.size;capObjects.set(key,{raw:v,scope:k});return key;},get:k=>capObjects.get(k).raw};
 const cm=k=>k==="backupFolder"?{id:k,mime:F,...owner}:{id:k,mime:k==="native"?rev1.mimeType:w.mime,version:k==="native"?"9":k==="backup"?"2":"7",size:String(raw.length),parents:[k==="backup"?"backupFolder":"sourceFolder"],canDownload:true,...owner};
 const capIO={digest,digestBytes:b=>D(Buffer.from(b)),current:()=>true,scopeCurrent:()=>true,checkBinding:()=>true,lock:f=>f(),storage:capStorage,meta:cm,privateOwnerOnly:()=>true,readSource:()=>Array.from(raw),transfer:()=>({status:"PRIVATE_VERIFIED",sourceId:w.sourceId,sourceVersion:w.sourceVersion,representation:"RAW",authority:"PRIVATE_UNCLASSIFIED_ONLY",privateParent:w.backupParentId,mime:w.mime,bytes:w.bytes,currentSourceVerified:true,objectId:w.backupId,destinationVersion:w.backupVersion,sha256:w.sha256,key:digest("transfer")})};
 const capStep=()=>capCore(S,capIO,actualCensus,capPlan);
 ok("actual capture core creates native hold and raw receipt",capStep().status==="LEGACY_CAPTURE_ITEM_HELD"&&capStep().status==="LEGACY_CAPTURE_ITEM_VERIFIED"&&capStep().status==="LEGACY_CAPTURE_SWEEP_COMPLETE");
 const capScope=seal({schema:1,kind:"WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_SCOPE_V1",ownerApproved:true,registry:planRegistry,anchor:planAnchor,capturePlan:capPlan,captureHead:capHeads.get(capNs)});let capMode="",capMedia=0;
 const capFetch=async(u,o)=>{const z=new URL(u),[,,,,k,sub]=z.pathname.split("/"),x=capObjects.get(k);if(!x&&k!=="captureJournal")return rio.fetch(u,o);
  if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("capture fixture scope");
  if(sub==="permissions")return new Response(JSON.stringify({permissions:[{type:"user",role:"owner"}]}));
  if(k==="captureJournal")return new Response(JSON.stringify({id:k,name:k,mimeType:F,version:"1",parents:["rootId"],...owner}));
  if(z.searchParams.get("alt")==="media"){capMedia++;return new Response(capMode==="bytes"?Buffer.alloc(Buffer.byteLength(x.raw)):x.raw);}
  return new Response(JSON.stringify({id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:"1",size:String(Buffer.byteLength(x.raw)),parents:["captureJournal"],capabilities:{canDownload:true},appProperties:{novelV5Writer:capMode==="writer"?"foreign":"new",novelV5Scope:x.scope},...owner}));
 };
 const capRead=(s=capScope)=>{reset();stateMeta=sourceReads=capMedia=0;return observeLegacyCaptureWitnessPlan(s,{...rio,fetch:capFetch});};
 const cw=await capRead();
 ok("immutable capture journal reconstructs exact raw scope and native hold without original reads",cw.locatedRawTasks===1&&cw.known===2&&cw.held[0].sourceId==="native"&&C(cw.batchPlan.observations[0].witness)===C(w)&&capMedia===17&&sourceReads===0&&cw.captureJournalReconstructed&&!cw.livePointerVerified&&!cw.gatePassed);
 ok("capture witness result feeds existing raw verification batch runner",C(legacyPreservationPlanInput(cw))===C(cw.batchPlan));

 // Use the actual capture journal's raw witness and independent archive
 // readback. Revision ID is deliberately unrelated to Drive version 7.

 // Native archive fixture uses the real shared planner and the real
 // immutable S.build manifest/shard representation, then independent
 // REST readback of the archived Docs and each captured binary artifact.
 const nc=w4NativeCore(),nb={writerId:"new",rootId:"rootId",folderId:"nativeArchive",journalFolderId:"nativeCopyJournal",scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:false,maxBytes:8*1024*1024},eb={...nb,folderId:"nativeEvidence",journalFolderId:"nativeEvidenceJournal"},np=seal({schema:1,kind:"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",ownerApproved:true,bindings:{native:nb,evidence:eb},censusSha256:digest(C(actualCensus)),sourceParentIds:["sourceFolder"]}),ns="v6_legacy_native_"+np.seal,nItem=actualCensus.objects.find(x=>x.id==="native"),nOrdinal=actualCensus.objects.indexOf(nItem),nDoc={documentId:"native",revisionId:"docsOriginal",title:"source",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:3,paragraph:{elements:[{startIndex:1,endIndex:3,textRun:{content:"x\n",textStyle:{}}}]}}]}}}]},nCopy={...nDoc,documentId:"nativeCopy",revisionId:"docsCopy",title:"copy"},nHash=nc.inspect(nDoc,digest).sha256,nCopyKey=digest(JSON.stringify(["V6_NATIVE_COPY",nb.writerId,nb.rootId,nb.folderId,"native","9"])),nCopyRow={key:nCopyKey,sourceId:"native",sourceVersion:"9",sha256:nHash,name:"V6_NATIVE_"+nCopyKey,phase:"COPY_OBSERVED",objectId:"nativeCopy",copyVersion:"2"},nCopied={objectId:"nativeCopy",version:"2",structureSha256:nHash},nArchive=new Map(),nJournal=new Map(),nHeads=new Map();
 function nReceipt(kind,item,mime,bytes,summary){
  const key=nc.key(digest,eb,"native","9",kind,item),objectId="nativeArtifact"+nArchive.size,b=Buffer.from(bytes),r={key,sourceId:"native",sourceVersion:"9",kind,item,objectId,name:"V6_EVIDENCE_"+key,mime,bytes:b.length,sha256:D(b),summary,phase:"VERIFIED",copyVersion:"3"};
  nArchive.set(objectId,{r,b});return r;
 }
 const nStructure=nReceipt("STRUCTURE","","application/json",C(nc.plan(nDoc).sanitized),{structureSha256:nHash,docsRevision:nDoc.revisionId,imageLocators:[],unresolved:[]}),nIndex=nReceipt("REVISION_INDEX","","application/json",C({sourceId:"native",sourceVersion:"9",revisions:[{id:"revA",modifiedTime:null,mimeType:rev1.mimeType}],providerHistoryMayBeIncomplete:true}),{revisionIds:["revA"],apiPagesComplete:true,providerHistoryMayBeIncomplete:true}),nRevision=nReceipt("REVISION_DOCX","revA","application/vnd.openxmlformats-officedocument.wordprocessingml.document",Buffer.from([80,75,3,4,1,2,3]),{revisionId:"revA",representation:"REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY",binaryDiagnostic:{crcVerified:true}}),nRows=Object.fromEntries([nStructure,nIndex,nRevision].map(x=>[x.key,x])),nTasks=nc.taskPlan(digest,eb,{sourceId:"native",captureImages:true,captureRevisionExports:true},"9",nStructure,nIndex);
 let nChain=digest(C([digest(C([])),"COPY",nCopied]));for(const t of nTasks.slice(1))nChain=digest(C([nChain,t.kind,digest(C(nRows[t.key]))]));
 const nCaptured={index:nOrdinal,itemPin:digest(C(nItem)),phase:"CAPTURED",pin:{sourceId:"native",sourceVersion:"9",sourceParentId:"sourceFolder",metadataSha256:digest("source meta")},nextTask:nTasks.length,copy:nCopied,structurePin:digest(C(nStructure)),indexPin:digest(C(nIndex)),taskPin:digest(C(nTasks)),chainSha256:nChain,renderedImages:0,revisionExports:1,providerHistoryMayBeIncomplete:true,originalUploadsUnverified:true,originalHistoryVerified:false,recordedVersionsUnmapped:nItem.recordedVersions.slice()},nCaptureRows=Object.fromEntries(actualCensus.objects.map((x,i)=>[digest(C([np.seal,i,x.id])),x.id==="native"?nCaptured:{index:i,itemPin:digest(C(x)),phase:"NON_NATIVE"}]));
 function nStore(name,b,header,rows){
  const storage={digest,lock:f=>f(),head:k=>nHeads.get(k)||null,setHead:(k,v)=>nHeads.set(k,v),put:(k,v)=>{const key="nativeJournalObj"+nJournal.size;nJournal.set(key,{raw:v,scope:k,parent:b.journalFolderId});return key;},get:k=>nJournal.get(k).raw};
  S.build(storage,name).transaction(null,()=>({schema:1,scope:name,revision:0,...header,rows,receipts:{}}));return nHeads.get(name);
 }
 const nBindingPin=b=>digest(C({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),nCapHead=nStore(ns,eb,{planSeal:np.seal,total:2,cursor:2,verifiedCurrent:1,held:0,nonNative:1},nCaptureRows),nCopyHead=nStore("v6_native_copy",nb,{binding:nBindingPin(nb)},{[nCopyKey]:nCopyRow}),nEvidenceHead=nStore("v6_native_evidence",eb,{binding:nBindingPin(eb)},nRows),nScope=seal({schema:1,kind:"WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_SCOPE_V1",ownerApproved:true,registry:planRegistry,anchor:planAnchor,capturePlan:np,captureHead:nCapHead,copyHead:nCopyHead,evidenceHead:nEvidenceHead,ordinal:0});
 let nMode="",nGets=0,nArchiveReads=0,nDocReads=0;
 const nFetch=async(u,o)=>{const z=new URL(u),[,,,,k,sub]=z.pathname.split("/");
  if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("native archive GET-only fixture");
  if(z.hostname==="docs.googleapis.com"){nDocReads++;if(z.pathname!=="/v1/documents/nativeCopy")throw Error("unexpected source Docs read");return new Response(JSON.stringify(nMode==="copy-drift"?{...nCopy,tabs:[]}:nCopy));}
  if(["native","original"].includes(k))throw Error("source read forbidden");const j=nJournal.get(k),a=nArchive.get(k),folders=[nb.folderId,nb.journalFolderId,eb.folderId,eb.journalFolderId];
  if(!j&&!a&&k!=="nativeCopy"&&!folders.includes(k))return rio.fetch(u,o);
  nGets++;if(sub==="permissions")return new Response(JSON.stringify({permissions:[{type:"user",role:"owner"}]}));
  if(folders.includes(k))return new Response(JSON.stringify({id:k,name:k,mimeType:F,version:"1",parents:["rootId"],...owner}));
  if(k==="nativeCopy")return new Response(JSON.stringify({id:k,name:nCopyRow.name,mimeType:rev1.mimeType,version:"2",parents:[nb.folderId],capabilities:{canDownload:true},appProperties:{novelV6Writer:"new",novelV6Native:nCopyKey},...owner}));
  if(z.searchParams.get("alt")==="media"){if(a)nArchiveReads++;const b=j?Buffer.from(j.raw):a.b;return new Response(nMode==="archive-bytes"&&a?Buffer.alloc(b.length):b);}
  return new Response(JSON.stringify(j?{id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:"1",size:String(Buffer.byteLength(j.raw)),parents:[j.parent],capabilities:{canDownload:true},appProperties:{novelV5Writer:"new",novelV5Scope:j.scope},...owner}:{id:k,name:a.r.name,mimeType:a.r.mime,version:"3",size:String(a.b.length),parents:[eb.folderId],capabilities:{canDownload:true},appProperties:{novelV6Writer:"new",novelV6Intent:nMode==="foreign-intent"?"wrong":a.r.key},...owner}));
 };
 const nRead=(x=nScope)=>{reset();stateMeta=sourceReads=nGets=nArchiveReads=nDocReads=0;return observeLegacyNativeArchivePage(x,{...rio,fetch:nFetch});};
 let na=await nRead();
 ok("native archive independently reconstructs fixed capture, copy and evidence journals and reads exact historical bytes",na.verifiedArchives===1&&na.archiveObjects===4&&nDocReads===1&&nArchiveReads===3&&sourceReads===0&&na.rows.find(x=>x.sourceId==="native").listedRevisionExports===1&&na.rows.find(x=>x.sourceId==="original").status==="NON_NATIVE_CAPTURE_CLASSIFICATION"&&na.checkpointStable&&!na.originalVersionHistoryVerified&&!na.gatePassed);
 for(const m of ["copy-drift","archive-bytes","foreign-intent"]){nMode=m;ok("native archive rejects "+m,await fail(nRead)&&sourceReads===0);}nMode="";
 const {seal:nss,...nsb}=nScope;
 ok("native archive rejects foreign binding or out-of-range ordinal before archive reads",await fail(()=>nRead(seal({...nsb,ordinal:1})))&&nGets===0&&await fail(()=>nRead(seal({...nsb,copyHead:nCapHead})))&&nGets===0);
 const badNative={...nCaptured,chainSha256:digest("wrong")};
 const nFixtureIO={check:()=>{},copyRows:async()=>[nCopyRow],evidenceRows:async ks=>ks.map(k=>nRows[k]),readCopy:async()=>nCopy,readBinary:async r=>Array.from(nArchive.get(r.objectId).b)};
 ok("native archive rejects a mismatched capture receipt chain even with exact archive bytes",await fail(()=>verifyLegacyNativeArchiveRow(nItem,nOrdinal,badNative,np,nc,nFixtureIO)));

 const nSweepDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-native-sweep-"));
 try{
  const sweep=async(reconcile=false)=>{reset();stateMeta=sourceReads=nGets=nArchiveReads=nDocReads=0;return runLegacyNativeArchiveSweep(nScope,nSweepDir,{...rio,fetch:nFetch},1,reconcile);};
  let result=await sweep();
  ok("native archive sweep commits exact completed page with private filesystem and leaves live gates held",result.complete&&result.coverage.counts.verified===1&&result.coverage.archiveObjects===4&&result.processedPages===1&&nArchiveReads===3&&sourceReads===0&&!result.gatePassed);
  result=await sweep(true);
  ok("native archive sweep reconcile rereads anchor but not archived content",result.complete&&result.processedPages===0&&nArchiveReads===0&&nDocReads===0&&sourceReads===0);
  const pagePath=path.join(nSweepDir,"PAGE_00000.json"),page=JSON.parse(fs.readFileSync(pagePath,"utf8")),ap={...page};delete ap.seal;
  // Multi-page composition exercises ordering and counts separately from
  // the two-source REST fixture above. No synthetic page is exported.
  const large={...actualCensus,objects:[...actualCensus.objects,...Array.from({length:7},(_,i)=>({id:"extra"+i,recordedVersions:[]}))]},largeHash=legacyCensusDigest(large),{seal:ignoredPlan,...largePlanBody}=np,largePlan=seal({...largePlanBody,censusSha256:largeHash}),largeScope=seal({...nsb,capturePlan:largePlan});
  const baseRows=large.objects.slice(0,8).map(x=>page.rows.find(y=>y.sourceId===x.id)||{sourceId:x.id,status:"NON_NATIVE_CAPTURE_CLASSIFICATION",reason:null}),lastRows=[{sourceId:large.objects[8].id,status:"NON_NATIVE_CAPTURE_CLASSIFICATION",reason:null}],summaryPin={censusSha256:largeHash,capturePlanSeal:largePlan.seal,plannedBatches:2,captureCounts:{verified:1,held:0,nonNative:8}},largePage0=seal({...ap,...summaryPin,scopeSeal:largeScope.seal,selectedSources:8,rows:baseRows}),largePage1=seal({...ap,...summaryPin,scopeSeal:legacyNativeArchivePageScope(largeScope,1).seal,ordinal:1,selectedSources:1,rows:lastRows,verifiedArchives:0,archiveObjects:0,archiveObjectIds:[],archiveObjectsSha256:digest(C([]))});
  const partial=mergeLegacyNativeArchivePages(largeScope,large,page.anchorSha256,[largePage0]),full=mergeLegacyNativeArchivePages(largeScope,large,page.anchorSha256,[largePage0,largePage1]);
  ok("native archive sweep merges exact multi-page source coverage without treating non-native classifications as verified archives",!partial.complete&&partial.completedSources===8&&full.complete&&full.completedSources===9&&full.counts.nonNative===8&&full.counts.verified===1);
  ok("native archive sweep rejects missing leading page and false final count",await fail(async()=>mergeLegacyNativeArchivePages(largeScope,large,page.anchorSha256,[largePage1]))&&await fail(async()=>mergeLegacyNativeArchivePages(largeScope,large,page.anchorSha256,[largePage0,seal({...Object.fromEntries(Object.entries(largePage1).filter(([k])=>k!=="seal")),captureCounts:{verified:0,held:1,nonNative:8}})])));
  ok("native archive sweep rejects duplicated archive identity even with resealed page",await fail(async()=>mergeLegacyNativeArchivePages(nScope,actualCensus,page.anchorSha256,[seal({...ap,archiveObjectIds:Array(page.archiveObjects).fill(page.archiveObjectIds[0])})])));
  fs.writeFileSync(pagePath,JSON.stringify(seal({...ap,ordinal:1})));
  ok("native archive sweep rejects foreign ordinal before archive reads",await fail(sweep)&&nArchiveReads===0);
 }finally{fs.rmSync(nSweepDir,{recursive:true,force:true});}
 const nStopDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-native-sweep-stop-"));
 try{
  reset();stateMeta=sourceReads=0;
  const stopFetch=async(u,o)=>{const z=new URL(u);if(z.pathname.includes("/nativeArtifact")&&z.searchParams.get("alt")==="media")return new Response("{}",{status:429});return nFetch(u,o);};
  const stop=await runLegacyNativeArchiveSweep(nScope,nStopDir,{...rio,fetch:stopFetch});
  ok("native archive sweep provider stop retains no incomplete page and exposes no coverage",stop.providerStopped&&!stop.checkpointStable&&stop.coverage===null&&stop.completedPages===0&&fs.readdirSync(nStopDir).length===0);
  reset();stateMeta=sourceReads=0;
  const docStop=await runLegacyNativeArchiveSweep(nScope,nStopDir,{...rio,fetch:async(u,o)=>new URL(u).hostname==="docs.googleapis.com"?new Response("{}",{status:429}):nFetch(u,o)});
  ok("native archive sweep also recognizes fixed Docs GET provider quota",docStop.providerStopped&&docStop.coverage===null&&docStop.completedPages===0);
  reset();stateMeta=sourceReads=0;let anchorReads=0;
  const closeStop=await runLegacyNativeArchiveSweep(nScope,nStopDir,{...rio,fetch:async(u,o)=>{const z=new URL(u);if(z.pathname.endsWith("/checkpoint")&&z.searchParams.get("alt")==="media"&&++anchorReads===4)return new Response("{}",{status:429});return nFetch(u,o);}});
  ok("native archive sweep closing quota preserves completed page but publishes no coverage",closeStop.providerStopped&&closeStop.completedPages===1&&closeStop.coverage===null&&!closeStop.complete&&fs.readdirSync(nStopDir).length===1);
  reset();stateMeta=sourceReads=nArchiveReads=nDocReads=0;
  const resumed=await runLegacyNativeArchiveSweep(nScope,nStopDir,{...rio,fetch:nFetch});
  ok("native archive sweep resumes after closing quota without rereading completed archive",resumed.complete&&resumed.processedPages===0&&nArchiveReads===0&&nDocReads===0&&!resumed.releaseAuthorized);
 }finally{fs.rmSync(nStopDir,{recursive:true,force:true});}
 const rwScope=makeLegacyRetainedWitnessScope(cw,0),match={id:"notDriveVersion",mimeType:w.mime,keepForever:true,size:String(w.bytes),md5Checksum:crypto.createHash("md5").update(raw).digest("hex")};
 let rwMode="",rwBodyReads=0,rwIndexReads=0,rwAnchorReads=0;
 const rwFetch=async(u,o)=>{const z=new URL(u),[,,,,k,sub,rid]=z.pathname.split("/");
  if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("retained locator fixture scope");
  if(k==="checkpoint"&&z.searchParams.get("alt")==="media"){rwAnchorReads++;if(rwMode==="close-quota"&&rwAnchorReads===2)return new Response("{}",{status:429});}
  if(k==="original"&&sub==="revisions"){
   if(rid||z.searchParams.get("alt")==="media")throw Error("locator must not download revision");
   rwIndexReads++;if(rwMode==="quota")return new Response("{}",{status:429});
   return new Response(JSON.stringify({revisions:[{...match,...(rwMode==="no-md5"?{md5Checksum:undefined}:rwMode==="index-drift"&&rwIndexReads>1?{id:"drift"}:{})},{...match,id:"purgeable",keepForever:false},{...match,id:"wrongSize",size:"99"},{...match,id:"wrongHash",md5Checksum:"f".repeat(32)}]}));
  }
  if(k==="original"&&z.searchParams.get("alt")==="media")throw Error("locator must not download source");
  if(k==="backup"&&z.searchParams.get("alt")==="media"){rwBodyReads++;if(rwMode==="archive-corrupt")return new Response(Buffer.alloc(raw.length));}
  return rio.fetch(u,o);
 };
 const rwRead=(s=rwScope)=>{reset();stateMeta=sourceReads=rwBodyReads=rwIndexReads=rwAnchorReads=0;return observeLegacyRetainedWitnessPlan(s,{...rio,fetch:rwFetch});};
 let rw=await rwRead();
 ok("retained locator derives only actual keepForever revision ID with size and archive byte MD5 match",rw.locatedRetainedTasks===1&&rw.rows[0].candidateRevisionIds[0]===match.id&&rwBodyReads===1&&rwIndexReads===2&&rw.batchPlan.observations[0].revision.sha256===w.sha256&&rw.sourceContentsRead===false&&rw.providerHistoryVerified===false&&!rw.gatePassed);
 ok("retained candidate review feeds existing bounded preservation runner directly",C(legacyPreservationPlanInput(rw))===C(rw.batchPlan));
 // Exercise the real downstream independent byte comparison, not only
 // the scope shape. Candidate and actual retained evidence stay separate.
 const rwRecords=[],rwVerifyFetch=async(u,o)=>{const z=new URL(u),[,,,,k,sub,rid]=z.pathname.split("/");
  if(k==="original"&&sub==="revisions"&&rid===match.id){if(o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer reader")throw Error("retained verification fixture scope");return new Response(z.searchParams.get("alt")==="media"?raw:JSON.stringify(match));}
  return rwFetch(u,o);
 };
 const rwTask=rw.batchPlan.observations[0],ib={schema:1,kind:"WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1",ownerApproved:true,writerId:rwTask.writerId,censusSha256:rwTask.censusSha256,source:rwTask.source},rwReviewScope=legacyPreservationBatchPlan(planFor([rwTask,seal(ib)]))[0];
 reset();stateMeta=sourceReads=rwBodyReads=rwIndexReads=rwAnchorReads=0;
 const rwSummary=await collectLegacyPreservationReview(rwReviewScope,planRegistry,{...rio,fetch:rwVerifyFetch,record:(name,value)=>rwRecords.push(value)});
 ok("actual retained candidate reaches independent revision byte and archive verification with separate index evidence",rwSummary.retainedRevisionComponents===1&&rwSummary.revisionIndexes===1&&rwSummary.checkpointStable&&rwRecords[1].retainedRevisionBytesVerified===true&&rwSummary.originalVersionHistoryVerified===false);
 const rwCoverage=mergeLegacyPreservationBatches(planRegistry,planAnchor,census,[{scope:rwReviewScope,summary:rwSummary,records:rwRecords}]);
 ok("actual retained evidence links to exact index while other visible revisions remain held",rwCoverage.indexLinkedRetainedRevisionComponents===1&&rwCoverage.missingVisibleRevisionBytes.find(x=>x.sourceId==="original")?.revisionIds.length===3&&rwCoverage.originalVersionHistoryVerified===false);
 const actualIndex=rwRecords[2];
 ok("retained linkage requires keepForever, same MIME and size as independently read bytes",legacyRetainedIndexRowMatches(actualIndex.revisionRows,match.id,w.mime,w.bytes)&&!legacyRetainedIndexRowMatches(actualIndex.revisionRows,"purgeable",w.mime,w.bytes)&&!legacyRetainedIndexRowMatches(actualIndex.revisionRows,"wrongSize",w.mime,w.bytes)&&!legacyRetainedIndexRowMatches(actualIndex.revisionRows,match.id,"image/jpeg",w.bytes));
 const {seal:rws,...rwb}=rw;
 ok("resealed candidate row versus task mismatch and false history rejected",await fail(()=>legacyPreservationPlanInput(seal({...rwb,rows:[{...rw.rows[0],candidateRevisionIds:["foreign"]}]})))&&await fail(()=>legacyPreservationPlanInput(seal({...rwb,originalVersionHistoryVerified:true}))));
 rwMode="no-md5";rw=await rwRead();ok("missing MD5, purgeable, size and hash mismatch do not create retained candidates",rw.batchPlan===null&&rw.rows[0].status==="HOLD_NO_MATCHING_RETAINED_REVISION"&&!rw.providerStopped);
 for(const m of ["archive-corrupt","index-drift"]){rwMode=m;ok("retained locator refuses "+m,await fail(rwRead));}
 rwMode="quota";rw=await rwRead();ok("retained locator quota produces negative result without tasks or history",rw.providerStopped&&!rw.checkpointStable&&rw.batchPlan===null&&rw.rows.length===0&&await fail(()=>legacyPreservationPlanInput(rw)));
 rwMode="close-quota";rw=await rwRead();ok("closing quota suppresses located tasks until fresh checkpoint",rw.providerStopped&&!rw.checkpointStable&&rw.locatedRetainedTasks===1&&rw.batchPlan===null&&await fail(()=>legacyPreservationPlanInput(rw)));
 const rwLatchDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-retained-latch-"));
 try{const l=createRemoteInterlock(rwLatchDir,planRegistry.writerId);l.reserveReview(rwScope.seal,"LEGACY_RETAINED_WITNESS",1000);ok("sealed GET-only retained locator stop can settle private latch",l.finishReview(rwScope.seal,"LEGACY_RETAINED_WITNESS",rw,true)&&!l.held());}finally{fs.rmSync(rwLatchDir,{recursive:true,force:true});}
 rwMode="";const {seal:rs,...rb}=rwScope;
 ok("out-of-range retained batch ordinal fails before provider read",await fail(()=>rwRead(seal({...rb,ordinal:1})))&&rwAnchorReads===0&&rwBodyReads===0);


 const sweepDir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-retained-sweep-"));
 try{
  const sweep=(observeOnly=false)=>{reset();stateMeta=sourceReads=rwBodyReads=rwIndexReads=rwAnchorReads=0;return runLegacyRetainedWitnessSweep(cw,sweepDir,{...rio,fetch:rwFetch},1,observeOnly);};
  rwMode="close-quota";let sr=await sweep();
  ok("retained sweep fsyncs source receipt before closing quota, suppresses plan",sr.providerStopped&&!sr.complete&&sr.completedSources===1&&sr.batchPlan===null&&rwBodyReads===1&&C(fs.readdirSync(sweepDir))===C(["RETAINED_00000.json"]));
  rwMode="";sr=await sweep(true);
  ok("retained sweep reconciles exact persisted prefix without source or archive re-read",sr.complete&&sr.completedSources===1&&sr.processedSources===0&&rwBodyReads===0&&rwIndexReads===0&&C(legacyPreservationPlanInput(sr))===C(sr.batchPlan));
  const rp=path.join(sweepDir,"RETAINED_00000.json"),rr=fs.readFileSync(rp,"utf8"),obj=JSON.parse(rr),{seal:ignore,...bb}=obj;
  fs.writeFileSync(rp,JSON.stringify(seal({...bb,row:{...bb.row,archiveId:"foreign"}})));
  ok("retained sweep refuses resealed foreign archive before provider reads",await fail(()=>sweep())&&rwAnchorReads===0&&rwBodyReads===0);fs.writeFileSync(rp,rr);
  fs.writeFileSync(path.join(sweepDir,"RETAINED_00001.json"),rr,{mode:0o600});
  ok("retained sweep refuses foreign or non-prefix file before provider reads",await fail(()=>sweep())&&rwAnchorReads===0);fs.unlinkSync(path.join(sweepDir,"RETAINED_00001.json"));
  const {seal:srSeal,...srBody}=sr;
  ok("retained sweep result cannot be consumed as complete with missing rows or re-sealed wrong count",await fail(()=>legacyPreservationPlanInput(seal({...srBody,complete:false})))&&await fail(()=>legacyPreservationPlanInput(seal({...srBody,completedSources:0}))));
  fs.unlinkSync(rp);rwMode="no-md5";sr=await sweep();
  ok("retained sweep completes zero-candidate review without inventing preservation plan",sr.complete&&sr.locatedRetainedTasks===0&&sr.batchPlan===null&&sr.holds.includes("LEGACY_RETAINED_REVISION_ARCHIVE_MATCH_REQUIRED"));
 }finally{rwMode="";fs.rmSync(sweepDir,{recursive:true,force:true});}

 const {seal:cws,...cwb}=cw;ok("resealed false authority or changed count cannot become raw plan",await fail(()=>legacyPreservationPlanInput(seal({...cwb,livePointerVerified:true})))&&await fail(()=>legacyPreservationPlanInput(seal({...cwb,locatedRawTasks:2}))));
 for(const m of ["writer","bytes"]){capMode=m;ok("capture witness rejects "+m,await fail(capRead)&&sourceReads===0);}capMode="";
 const {seal:cs,...cb}=capScope;ok("foreign capture plan writer denied before source read",await fail(()=>capRead(seal({...cb,capturePlan:seal({...Object.fromEntries(Object.entries(capPlan).filter(([k])=>k!=="seal")),binding:{...capBinding,writerId:"foreign"}})})))&&capMedia===0&&sourceReads===0);
 const st=S.build({...capStorage,lock:f=>f()},capNs),before=st.load();st.transaction(before.state.revision,z=>({...z,revision:z.revision+1,cursor:1,captured:0,held:1}));ok("incomplete capture manifest cannot produce witness plan",await fail(()=>capRead(seal({...cb,captureHead:capHeads.get(capNs)})))&&capMedia===1&&sourceReads===0);

 return out;
}

const legacyStateCore=vm.runInNewContext(source+"\n({valid:v6WorkspaceLegacyStateScopeValid,component:v6WorkspaceLegacyStateComponentFromIO,principal:v6WorkspacePrincipalObservation});");
async function observeLegacyState(scope,spec,principal,io,capture=false){
 const start=io.now(),pin=C([scope,spec,principal]),current=()=>io.current()===true&&C([scope,spec,principal])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const coreIO={digest,now:io.now,current,digestBytes:b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex"),utf8:b=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b))};
 if(!legacyStateCore.valid(S,coreIO,spec,scope,principal))throw Error("OBSERVER_LEGACY_STATE_SCOPE");
 let result,actual=null,reads=0,metas=0,acls=0;
 if(spec.kind==="FULL_DELTA")result=legacyStateCore.component(S,coreIO,spec,scope,principal);
 else{
  actual=await observePrivateDriveObject(spec,{...io,current});
  // Feed the two independently read provider observations to the existing
  // shared GAS validator, in its original order; no fabricated metadata.
  const scoped={...coreIO,meta:k=>{if(k!==spec.id||!current()||metas>=2)throw Error("OBSERVER_LEGACY_STATE_READBACK");return metas++===0?actual.before:actual.after;},privateOwnerOnly:k=>{if(k!==spec.id||!current()||acls>=2)throw Error("OBSERVER_LEGACY_STATE_READBACK");acls++;return true;},readSource:(m,r,b)=>{if(m.id!==spec.id||r.method!=="DOWNLOAD"||b.maxBytes!==20*1024*1024||!current()||reads++)throw Error("OBSERVER_LEGACY_STATE_READBACK");return actual.bytes;}};
  result=legacyStateCore.component(S,scoped,spec,scope,principal);
  if(metas!==2||acls!==2||reads!==1)throw Error("OBSERVER_LEGACY_STATE_READBACK");
 }
 if(!result||!current()||result.gatePassed!==false||result.releaseAuthorized!==false)throw Error("OBSERVER_LEGACY_STATE_REVIEW");
 const observation={status:"OWNER_LEGACY_STATE_COMPONENT_OBSERVED",scopeSeal:scope.seal,principalSeal:principal.seal,component:result,observationSource:actual?"INDEPENDENT_PRIVATE_DRIVE_REST":"PRINCIPAL_PROPERTY_COMMITMENT",pendingPreservation:"NOT_VERIFIED",gatePassed:false,releaseAuthorized:false};
 if(!capture)return observation;
 // Reuse the verified bytes, never serialize the parsed census or read the
 // state file a second time. Full Delta is the exact committed property text.
 const backupBytes=actual?Buffer.from(actual.bytes):Buffer.from(spec.propertyText,"utf8"),backupBytesSha256=crypto.createHash("sha256").update(backupBytes).digest("hex");
 if(!current()||actual&&backupBytesSha256!==spec.bytesSha256)throw Error("OBSERVER_LEGACY_STATE_REVIEW");
 return {observation,backupBytes,backupBytesSha256};
}
async function legacyStateTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}},D=b=>crypto.createHash("sha256").update(b).digest("hex");
 const state={schema:1,repo:"Secileya/Novel",controlFolder:"control",files:{chapter:{id:"original",gitSha:"a".repeat(40)}},watch:{original:{version:"7",dirty:true}},reversePending:{original:true},candidates:{},routes:{},errors:{},discovery:{complete:false,queue:[]}},raw=Buffer.from(JSON.stringify(state)),spec={kind:"V3",id:"state",parentId:"control",bytesSha256:D(raw)},delta=JSON.stringify({complete:"a".repeat(40),pending:null});
 let now=1000,mode="",live=true,token="observer",calls=0,media=0,metaReads=0,folderReads=0;
 const principal=(pointer="state")=>legacyStateCore.principal(S,{digest,now:()=>now,current:()=>live,writerId:()=>"old",principal:()=>"fixture@example.invalid",triggers:()=>[],scriptProperties:()=>({NOVEL_SYNC_STATE_ID:pointer,NOVEL_FULL_DELTA_V1:delta}),userProperties:()=>({}),lock:f=>f()},"old","a".repeat(64));
 const scope=(s,p)=>{const b={schema:1,kind:"WORKSPACE_LEGACY_STATE_READ_SCOPE_V1",ownerApproved:true,writerId:"old",stateSpecSha256:digest(C(s)),principalSha256:p.principalSha256};return {...b,seal:digest(C(b))};};
 const owner={ownedByMe:true,shared:false,trashed:false},F="application/vnd.google-apps.folder";
 const io={now:()=>now,current:()=>live,token:()=>token,fetch:async(u,o)=>{
  calls++;const url=new URL(u),parts=url.pathname.split("/"),k=parts[4];if(url.origin!=="https://www.googleapis.com"||!["root","control","state"].includes(k)||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer observer")throw Error("fixture scope");
  if(mode==="http")return new Response("",{status:403});
  if(url.searchParams.get("alt")==="media"){media++;if(mode==="revoked")live=false;if(mode==="token")token="changed";return new Response(mode==="bytes"?Buffer.alloc(raw.length):raw,{status:200});}
  let r;
  if(parts[5]==="permissions")r={permissions:[{type:"user",role:"owner"}],...(mode==="acl"?{nextPageToken:"next"}:{})};
  else if(k==="root")r={id:"actualRoot",name:"root",mimeType:F,version:"1",...owner};
  else if(k==="control"){folderReads++;r={id:k,name:"control",mimeType:F,version:mode==="ancestry"&&folderReads>1?"2":"1",parents:[mode==="cycle"?"control":"actualRoot"],...owner};}
  else{metaReads++;r={id:k,name:"state",mimeType:"application/json",version:mode==="version"&&metaReads>1?"2":"1",size:String(raw.length),parents:["control"],capabilities:{canDownload:true},...owner,...(mode==="shared"?{shared:true}:{})};}
  return new Response(JSON.stringify(r),{status:200});
 }};
 const run=(s=spec,p=principal(),capture=false)=>{media=0;metaReads=0;folderReads=0;return observeLegacyState(scope(s,p),s,p,io,capture);};
 const result=await run();ok("actual readonly REST feeds exact shared legacy census and preserves unresolved pending",media===1&&result.component.census.objects[0].id==="original"&&result.component.census.holds.includes("DISCOVERY_INCOMPLETE")&&result.component.census.pendingUnpreserved===null&&result.gatePassed===false&&result.releaseAuthorized===false);
 const before=calls;ok("wrong actual pointer blocks before any network",await fails(()=>run(spec,principal("different")))&&calls===before);
 for(const m of ["http","acl","shared","cycle","bytes","version","ancestry","revoked","token"]){mode=m;ok("legacy provider rejects "+m,await fails(()=>run()));live=true;token="observer";}
 mode="";const p=principal();now+=120001;const n=calls;ok("stale principal no network",await fails(()=>run(spec,p))&&calls===n);
 const ds={kind:"FULL_DELTA",propertyText:delta},d=await run(ds);ok("Full Delta uses exact principal property commitment, retains historical hold and never fetches Drive",d.component.census.holds.includes("DELTA_HISTORY_CHAIN_REVIEW")&&calls===n&&d.observationSource==="PRINCIPAL_PROPERTY_COMMITMENT");
 ok("no raw principal property or checkpoint text in private component",!JSON.stringify(result).includes("fixture@example.invalid")&&!JSON.stringify(result).includes("reversePending"));
 const captured=await run(spec,principal(),true);
 ok("capture preserves exact original state bytes with one provider download",media===1&&captured.backupBytes.equals(raw)&&captured.backupBytesSha256===spec.bytesSha256&&captured.observation.component.census.pendingUnpreserved===null&&!captured.observation.releaseAuthorized);
 const prior=calls,deltaCapture=await run(ds,principal(),true);
 ok("Full Delta capture preserves exact committed property without network",deltaCapture.backupBytes.equals(Buffer.from(delta))&&deltaCapture.backupBytesSha256===D(Buffer.from(delta))&&calls===prior&&!deltaCapture.observation.gatePassed);
 const denied=calls;ok("capture rejects wrong state pointer before read",await fails(()=>run(spec,principal("foreign"),true))&&calls===denied);
 mode="version";ok("capture rejects state drift",await fails(()=>run(spec,principal(),true)));
 mode="revoked";ok("capture rejects mid-download revocation",await fails(()=>run(spec,principal(),true)));live=true;mode="";
 const temp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"v6-state-backup-"));
 try{
  const f=path.join(temp,"state.json"),exact=Buffer.from(" {\r\n  \"name\": \"舊狀態\"\r\n}\r\n","utf8");
  exclusiveRemoteBytes(f,exact);
  ok("exclusive backup writer keeps non-ASCII CRLF and whitespace bytes",fs.readFileSync(f).equals(exact)&&(process.platform==="win32"||(fs.statSync(f).mode&0o077)===0));
  ok("existing backup cannot be overwritten",await fails(()=>exclusiveRemoteBytes(f,raw))&&fs.readFileSync(f).equals(exact));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
 return out;
}



// This independently compares a private backup's full source bytes with
// the actual stopped legacy project's live file-set. Two project sweeps
// bracket the Drive read; neither a backup file nor a prior report alone
// can certify source preservation. Other state/history remains unverified.
const projectSourceDigest=vm.runInNewContext(source+"\nv6WorkspaceProjectSourceDigest;");
// Capture the original file set before stopping a writer. Use the same
// two-pass REST observer, with no additional GETs or cloud writes. The
// private JSON is directly consumable by observeLegacySourceBackup once
// placed in the owner's approved backup folder. Never print source bytes.
async function captureLegacySourceBackup(scope,io){
 const approved=approvedScope(scope);
 if(approved.projects.length!==1)throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_SCOPE");
 const p=approved.projects[0],pin=C(scope),token=io.projectToken(p.credentialSlot),start=io.now();
 const current=()=>io.current()===true&&C(scope)===pin&&io.projectToken(p.credentialSlot)===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 if(typeof token!=="string"||!token||/[\r\n]/.test(token)||!Number.isSafeInteger(start)||start<0||!current())throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_SCOPE");
 const captures=[];
 const result=await collect(approved,{now:io.now,current,token:k=>k===p.credentialSlot&&current()?token:null,get:async(req,w,t)=>{
  if(!current()||w!==p.writerId||t!==token)throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_REVOKED");
  const q=await io.projectGet(req,w,t);
  if(!current())throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_REVOKED");
  if(req.path==="/v1/projects/"+encodeURIComponent(w)+"/content"){
   const identity=projectSourceDigest(S,{digest},w,q);
   const files=q.files.map(f=>({name:f.name,type:f.type,source:f.source})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
   captures.push({backup:{scriptId:w,files},identity});
  }
  return q;
 }});
 const x=result.projects[0],a=captures[0],z=captures[1];
 if(!current()||captures.length!==2||!a||!z||C(a.backup)!==C(z.backup)||a.identity.sha256!==x.sourceSha256||z.identity.sha256!==x.sourceSha256)throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_CHANGED");
 const bytes=JSON.stringify(z.backup,null,2)+"\n";
 return {backup:z.backup,sourceSha256:x.sourceSha256,backupBytesSha256:digest(bytes),fileCount:z.identity.fileCount,versionedDeployments:x.versionedDeployments,entryPoints:x.entryPoints,nonterminalProcesses:x.nonterminalProcesses,sourceCaptured:true,gatePassed:false,releaseAuthorized:false};
}
async function observeLegacySourceBackup(scope,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),start=io.now(),{seal,...body}=scope||{},backup=scope?.backup;
 if(!scope||scope.schema!==1||scope.kind!=="WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1"||scope.ownerApproved!==true||Object.keys(body).sort().join(",")!=="backup,kind,ownerApproved,projectScope,schema,stoppedSourceSha256,writerId"||!id(scope.writerId)||!H(scope.stoppedSourceSha256)||digest(C(body))!==seal||!backup||Object.keys(backup).sort().join(",")!=="bytesSha256,id,parentId,version"||!id(backup.id)||!id(backup.parentId)||backup.id===backup.parentId||!H(backup.bytesSha256)||typeof backup.version!=="string"||!/^\d{1,40}$/.test(backup.version)||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_SCOPE");
 const ps=approvedScope(scope.projectScope);
 if(ps.projects.length!==1||ps.projects[0].writerId!==scope.writerId)throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_SCOPE");
 const pin=C(scope),current=()=>io.current()===true&&C(scope)===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_REVOKED");};
 const projectIO={now:io.now,current,token:io.projectToken,get:io.projectGet};
 const exact=batch=>{const p=batch?.projects?.[0];return batch?.scopeSeal===ps.seal&&batch.projects.length===1&&p?.writerId===scope.writerId&&p.sourceSha256===scope.stoppedSourceSha256&&p.processReadPasses===2&&p.nonterminalProcesses===0&&p.versionedDeployments===0&&p.entryPoints===0&&p.releaseAuthorized===false;};
 check();const before=await collect(ps,projectIO);
 if(!exact(before))throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_PROJECT_REVIEW");
 const actual=await observePrivateDriveObject(backup,{now:io.now,current,token:io.driveToken,fetch:io.driveFetch});
 if(actual.before.version!==backup.version||actual.after.version!==backup.version)throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_VERSION");
 const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(actual.bytes)));
 if(!data||Object.keys(data).sort().join(",")!=="files,scriptId"||!Array.isArray(data.files)||data.files.some(f=>!f||Object.keys(f).sort().join(",")!=="name,source,type"))throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_SCHEMA");
 const backed=projectSourceDigest(S,{digest},scope.writerId,data,true);
 if(backed.sha256!==scope.stoppedSourceSha256)throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_CONTENT");
 const after=await collect(ps,projectIO);check();
 if(!exact(after)||before.projects[0].deploymentSha256!==after.projects[0].deploymentSha256||before.observedAt>actual.observedAt||actual.observedAt>after.startedAt)throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_CHANGED");
 const evidence={schema:1,kind:"WORKSPACE_LEGACY_SOURCE_BACKUP_COMPONENT_V1",scopeSeal:seal,writerId:scope.writerId,sourceSha256:backed.sha256,fileCount:backed.fileCount,backupId:backup.id,backupVersion:backup.version,backupBytesSha256:backup.bytesSha256,projectBeforeSeal:before.seal,projectAfterSeal:after.seal,startedAt:start,observedAt:io.now(),sourceBackupVerified:true,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence)),principalCoverage:"NOT_OBSERVED",pendingPreservation:"NOT_VERIFIED",originalHistoryVerified:false};
}
// Candidate only: make the old HEAD incapable of touching any service.
// No dynamic handlers, dependencies, OAuth scope expansion or old source
// copied into executable code. The four known scheduled names do nothing;
// any other old invocation finds no executable handler. Preserve the entire
// old project and state separately, and drain before an authorized update.
const legacyRetirementFiles=vm.runInNewContext(source+"\nv6WorkspaceLegacyRetirementFiles;");
const retiredSourceComponent=vm.runInNewContext(source+"\nv6WorkspaceRetiredSourceComponent;");
async function prepareLegacyRetirement(scope,io){
 // Reuse the existing actual source backup verifier, not a new grant or
 // caller assertion. This is a proposal, not a project mutation.
 const backup=await observeLegacySourceBackup(scope,io),files=legacyRetirementFiles(),retiredSourceSha256=projectSourceDigest(S,{digest},scope.writerId,{scriptId:scope.writerId,files}).sha256;
 if(backup.sourceSha256===retiredSourceSha256||io.current()!==true)throw Error("OBSERVER_LEGACY_RETIREMENT_REVIEW");
 const body={schema:1,kind:"WORKSPACE_LEGACY_RETIREMENT_CANDIDATE_V1",scopeSeal:scope.seal,writerId:scope.writerId,originalSourceSha256:backup.sourceSha256,retiredSourceSha256,backup,files,requiresExplicitOwnerApply:true,requiresStatePreservationAndDrain:true,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
// Read only after an explicitly authorized cutover. The exact inert source
// plus no versioned deployment is a different observation from enumerating
// every trigger owner. Never claim trigger absence or full preservation.
async function observeLegacyRetiredSource(scope,proposal,io){
 const {seal,...b}=proposal||{},start=io.now(),pin=C([scope,proposal]),current=()=>io.current()===true&&C([scope,proposal])===pin&&Number.isSafeInteger(start)&&start>=0&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_LEGACY_RETIREMENT_REVOKED");},files=legacyRetirementFiles(),backup=proposal?.backup,ps=approvedScope(scope?.projectScope);
 const {seal:scopeSeal,...sb}=scope||{},bb={...backup};for(const k of ["seal","principalCoverage","pendingPreservation","originalHistoryVerified"])delete bb[k];
 if(!current()||!sha256(seal)||digest(C(b))!==seal||proposal.schema!==1||proposal.kind!=="WORKSPACE_LEGACY_RETIREMENT_CANDIDATE_V1"||proposal.requiresExplicitOwnerApply!==true||proposal.requiresStatePreservationAndDrain!==true||proposal.gatePassed!==false||proposal.releaseAuthorized!==false||!sha256(scopeSeal)||digest(C(sb))!==scopeSeal||scope.kind!=="WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1"||scope.ownerApproved!==true||proposal.scopeSeal!==scopeSeal||proposal.writerId!==scope.writerId||proposal.originalSourceSha256!==scope.stoppedSourceSha256||proposal.retiredSourceSha256===proposal.originalSourceSha256||ps.projects.length!==1||ps.projects[0].writerId!==scope.writerId||C(files)!==C(proposal.files)||proposal.retiredSourceSha256!==projectSourceDigest(S,{digest},scope.writerId,{scriptId:scope.writerId,files}).sha256||!backup||!sha256(backup.seal)||digest(C(bb))!==backup.seal||backup.kind!=="WORKSPACE_LEGACY_SOURCE_BACKUP_COMPONENT_V1"||backup.sourceBackupVerified!==true||backup.gatePassed!==false||backup.releaseAuthorized!==false||backup.scopeSeal!==scopeSeal||backup.writerId!==scope.writerId||backup.sourceSha256!==scope.stoppedSourceSha256||backup.backupId!==scope.backup?.id||backup.backupVersion!==scope.backup?.version||backup.backupBytesSha256!==scope.backup?.bytesSha256)throw Error("OBSERVER_LEGACY_RETIREMENT_SCOPE");
 const projectIO={now:io.now,current,token:io.projectToken,get:io.projectGet},exact=x=>x?.projects?.length===1&&x.scopeSeal===ps.seal&&x.projects[0].sourceSha256===proposal.retiredSourceSha256&&retiredSourceComponent(S,{digest,now:io.now,current},scope.writerId,x.projects[0])?.retiredSourceVerified===true;
 const before=await collect(ps,projectIO);check();if(!exact(before))throw Error("OBSERVER_LEGACY_RETIREMENT_PROJECT_REVIEW");
 const actual=await observePrivateDriveObject(scope.backup,{now:io.now,current,token:io.driveToken,fetch:io.driveFetch});
 if(actual.before.version!==scope.backup.version||actual.after.version!==scope.backup.version)throw Error("OBSERVER_LEGACY_RETIREMENT_BACKUP");
 const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(actual.bytes)));
 if(projectSourceDigest(S,{digest},scope.writerId,data,true).sha256!==proposal.originalSourceSha256)throw Error("OBSERVER_LEGACY_RETIREMENT_BACKUP");
 const after=await collect(ps,projectIO);check();if(!exact(after)||before.projects[0].deploymentSha256!==after.projects[0].deploymentSha256)throw Error("OBSERVER_LEGACY_RETIREMENT_PROJECT_REVIEW");
 const body={schema:1,kind:"WORKSPACE_LEGACY_RETIRED_SOURCE_COMPONENT_V1",scopeSeal,proposalSeal:seal,writerId:scope.writerId,originalSourceSha256:proposal.originalSourceSha256,retiredSourceSha256:proposal.retiredSourceSha256,projectBeforeSeal:before.seal,projectAfterSeal:after.seal,sourceBackupVerified:true,retiredSourceVerified:true,startedAt:start,observedAt:io.now(),triggerCoverage:"NOT_OBSERVED",principalCoverage:"NOT_OBSERVED",statePreservationVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

async function legacySourceBackupTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false;}catch(_){return true;}},D=b=>crypto.createHash("sha256").update(b).digest("hex"),seal=b=>({...b,seal:digest(C(b))});
 const files=[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"// private original source"},{name:"OwnerConsole",type:"SERVER_JS",source:"// private helper"}],projectScope=seal({schema:1,kind:"WORKSPACE_OWNER_REST_READ_SCOPE_V1",ownerApproved:true,projects:[{writerId:"old",credentialSlot:"OLD"}]}),sourceSha256=projectSourceDigest(S,{digest},"old",{scriptId:"old",files}).sha256;
 const exactRaw=Buffer.from(JSON.stringify({scriptId:"old",files:files.slice().reverse().map(f=>({...f,type:f.type.toLowerCase()}))}));
 let now=1000,mode="",live=true,raw=exactRaw,projectReads=0,driveReads=0,sourceReads=0;
 const scope=()=>seal({schema:1,kind:"WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1",ownerApproved:true,writerId:"old",projectScope,stoppedSourceSha256:sourceSha256,backup:{id:"backup",parentId:"folder",version:"7",bytesSha256:D(raw)}});
 const projectFetch=async(u,o)=>{
  projectReads++;const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer project-token")throw Error("fixture project");
  let b={};
  if(url.pathname.endsWith("/content")){sourceReads++;b={scriptId:"old",files:mode==="retired"?legacyRetirementFiles():mode==="retired-drift"?sourceReads>2?files:legacyRetirementFiles():(mode==="source-drift"&&sourceReads>2||mode==="capture-drift"&&sourceReads>1)?files.slice(0,2):files};}
  else if(url.pathname.endsWith("/deployments"))b=mode==="deployment"?{deployments:[{deploymentId:"d",deploymentConfig:{scriptId:"old",versionNumber:1},entryPoints:[]}]}:{};
  else if(url.pathname.includes("processes:"))b=mode==="inflight"?{processes:[{functionName:"f",processStatus:"RUNNING"}]}:{};
  else b={scriptId:"old",title:"Legacy writer"};
  return new Response(JSON.stringify(b),{status:200});
 };
 const owner={ownedByMe:true,shared:false,trashed:false},folderMime="application/vnd.google-apps.folder";
 const io={now:()=>now,current:()=>live,projectToken:k=>k==="OLD"?"project-token":null,projectGet:(r,w,t)=>transport(r,w,t,projectFetch),driveToken:()=>"drive-token",driveFetch:async(u,o)=>{
  driveReads++;const url=new URL(u),[, , , ,k,sub]=url.pathname.split("/");if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer drive-token"||!["root","folder","backup"].includes(k))throw Error("fixture drive");
  if(url.searchParams.get("alt")==="media"){if(mode==="revoked")live=false;return new Response(mode==="bytes"?Buffer.alloc(raw.length):raw,{status:200});}
  let b=sub==="permissions"?{permissions:[{type:"user",role:"owner"}],...(mode==="acl"?{nextPageToken:"next"}:{})}:k==="root"?{id:"rootId",name:"root",mimeType:folderMime,version:"1",...owner}:k==="folder"?{id:k,name:k,mimeType:folderMime,version:"1",parents:["rootId"],...owner}:{id:k,name:k,mimeType:"application/json",version:mode==="version"?"8":"7",size:String(raw.length),parents:["folder"],capabilities:{canDownload:true},...owner};
  return new Response(JSON.stringify(b),{status:200});
 }};
 const run=(s=scope())=>{projectReads=driveReads=sourceReads=0;live=true;now=1000;return observeLegacySourceBackup(s,io);};
 const r=await run();ok("private source backup exact complete file set matches four actual project source reads",r.sourceBackupVerified===true&&r.fileCount===3&&sourceReads===4&&driveReads>0&&r.gatePassed===false&&r.pendingPreservation==="NOT_VERIFIED"&&!JSON.stringify(r).includes("private original source"));
 for(const m of ["source-drift","deployment","inflight","bytes","acl","version","revoked"]){mode=m;ok("source backup denies "+m,await fail(run));}
 mode="";raw=Buffer.from(JSON.stringify({scriptId:"old",files:files.slice(0,2)}));ok("even correctly hashed partial backup cannot pass complete live source check",await fail(run));
 raw=Buffer.from(JSON.stringify({scriptId:"foreign",files}));ok("foreign backup project rejected",await fail(run));raw=exactRaw;
 const bad={...scope(),writerId:"foreign"};ok("tampered scope blocks all REST before reads",await fail(()=>run(bad))&&projectReads===0&&driveReads===0);
 mode="";projectReads=driveReads=sourceReads=0;live=true;
 const captured=await captureLegacySourceBackup(projectScope,io);
 ok("capture reads actual complete source twice without requiring an existing Drive backup",sourceReads===2&&driveReads===0&&captured.sourceSha256===sourceSha256&&captured.fileCount===3&&captured.sourceCaptured&&!captured.gatePassed&&!captured.releaseAuthorized);
 ok("captured private JSON directly fits the existing backup verifier and exact byte commitment",projectSourceDigest(S,{digest},"old",captured.backup,true).sha256===sourceSha256&&captured.backupBytesSha256===D(Buffer.from(JSON.stringify(captured.backup,null,2)+"\n"))&&Object.keys(captured.backup).sort().join(",")==="files,scriptId");
 mode="inflight";const running=await captureLegacySourceBackup(projectScope,io);
 ok("capture may preserve a still-running writer but never claims stopped",running.nonterminalProcesses===1&&!running.releaseAuthorized);
 mode="deployment";const deployed=await captureLegacySourceBackup(projectScope,io);
 ok("capture preserves a deployed writer without claiming retirement",deployed.versionedDeployments===1&&!deployed.gatePassed);
 mode="capture-drift";sourceReads=0;ok("changed source between the two reads cannot produce a backup",await fail(()=>captureLegacySourceBackup(projectScope,io)));
 mode="";let credential="project-token";const driftIO={...io,projectToken:()=>credential,projectGet:async(...args)=>{const q=await io.projectGet(...args);credential="changed";return q;}};
 ok("credential change aborts capture before a second provider request",await fail(()=>captureLegacySourceBackup(projectScope,driftIO)));
 const many=seal({...Object.fromEntries(Object.entries(projectScope).filter(([k])=>k!=="seal")),projects:[...projectScope.projects,{writerId:"other",credentialSlot:"OLD"}]});
 const priorReads=projectReads;ok("one capture cannot silently choose from multiple approved projects",await fail(()=>captureLegacySourceBackup(many,io))&&projectReads===priorReads);
 mode="";const retirementScope=scope(),candidate=await prepareLegacyRetirement(retirementScope,io),sandbox=vm.createContext({});
 vm.runInContext(candidate.files[1].source,sandbox);
 ok("retirement proposal uses actual backup proof and only four inert handlers",candidate.backup.sourceBackupVerified&&candidate.originalSourceSha256===sourceSha256&&candidate.retiredSourceSha256!==sourceSha256&&Object.keys(sandbox).sort().join(",")==="fullNovelSyncNow,syncHourly,syncNovelBothWays,syncQuick"&&Object.values(sandbox).every(fn=>fn()==="NOVEL_LEGACY_RETIRED")&&!candidate.releaseAuthorized);
 ok("retirement manifest has no service dependencies, oauth expansion or entrypoints",Object.keys(JSON.parse(candidate.files[0].source)).sort().join(",")==="exceptionLogging,runtimeVersion,timeZone");
 const observe=async(p=candidate)=>{projectReads=driveReads=sourceReads=0;live=true;now=1000;return observeLegacyRetiredSource(retirementScope,p,io);};
 ok("retirement candidate does not certify unmodified live HEAD",await fail(observe));
 mode="retired";const retired=await observe();
 ok("exact retired HEAD and private original backup independently read back without pretending triggers were enumerated",retired.retiredSourceVerified&&retired.sourceBackupVerified&&retired.triggerCoverage==="NOT_OBSERVED"&&retired.principalCoverage==="NOT_OBSERVED"&&!retired.statePreservationVerified&&!retired.gatePassed&&sourceReads===4&&driveReads>0);
 const {seal:cs,...cb}=candidate;
 ok("resealed altered replacement source is denied before provider read",await fail(()=>observe(seal({...cb,files:[...candidate.files,{name:"Other",type:"SERVER_JS",source:"function f(){}"}]})))&&projectReads===0);
 mode="retired-drift";ok("restoring active source during readback is held",await fail(observe));
 mode="retired";raw=Buffer.from(JSON.stringify({scriptId:"old",files:files.slice(0,2)}));ok("original backup drift still blocks retirement readback",await fail(observe));raw=exactRaw;
 return out;
}



// Independently collect the declared registry's available components in
// one bounded window. This is NOT a closed live roster grant: the current
// owner executable can observe only its own principal. Old projects still
// need actual per-principal execution and preservation at the final cutover.
// Never let a caller supply an asserted "all principals enumerated" result.
function validateWriterRosterComponents(scope,registry,roster,start){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>C(a)===C(b),sealed=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return digest(C(b))===seal;},keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(",");
 if(!sealed(registry)||registry.schema!==1||registry.mode!=="WORKSPACE_WRITER_ROSTER_V1"||registry.ownerApproved!==true||!id(registry.writerId)||!id(registry.workspaceRootId)||![registry.binding,registry.sourceSha256,registry.manifestSha256,registry.fileSetSha256].every(H)||!gitSha(registry.sourceCommit)||registry.triggerId!==null&&!id(registry.triggerId)||!Array.isArray(registry.legacy)||!registry.legacy.length||registry.legacy.length>32||registry.legacy.some(x=>!id(x?.writerId)||x.writerId===registry.writerId||!H(x.stoppedSourceSha256)||!H(x.stoppedStateSha256)||(x.retirementSeal!==undefined&&!H(x.retirementSeal))||!Array.isArray(x.handlers)||!x.handlers.length||x.handlers.some(h=>typeof h!=="string"||!/^[A-Za-z_][A-Za-z0-9_]{0,79}$/.test(h))||new Set(x.handlers).size!==x.handlers.length)||new Set(registry.legacy.map(x=>x.writerId)).size!==registry.legacy.length)throw Error("OBSERVER_ROSTER_REGISTRY");
 const ids=[registry.writerId,...registry.legacy.map(x=>x.writerId)],sorted=x=>x.slice().sort();
 if(!sealed(roster)||!keys(roster,"schema,kind,ownerApproved,registrySeal,writerId,projects,seal")||roster.schema!==1||roster.kind!=="WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1"||roster.ownerApproved!==true||roster.registrySeal!==registry.seal||roster.writerId!==registry.writerId||!Array.isArray(roster.projects)||!same(sorted(roster.projects.map(x=>x?.writerId)),sorted(ids))||roster.projects.some(x=>!keys(x,"writerId,principals")||!id(x.writerId)||!Array.isArray(x.principals)||!x.principals.length||x.principals.length>32||x.principals.some(p=>!H(p))||new Set(x.principals).size!==x.principals.length))throw Error("OBSERVER_ROSTER_SCOPE");
 if(!sealed(scope)||!keys(scope,"schema,kind,ownerApproved,registrySeal,rosterSeal,legacyProjects,principalEntries,backupEntries,seal")||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_ROSTER_COMPONENT_SCOPE_V1"||scope.ownerApproved!==true||scope.registrySeal!==registry.seal||scope.rosterSeal!==roster.seal||!Array.isArray(scope.principalEntries)||!Array.isArray(scope.backupEntries)||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_ROSTER_SCOPE");
 const legacyScope=approvedScope(scope.legacyProjects),legacyIds=registry.legacy.map(x=>x.writerId),expected=roster.projects.find(x=>x.writerId===registry.writerId).principals;
 if(!same(sorted(legacyScope.projects.map(x=>x.writerId)),sorted(legacyIds))||scope.principalEntries.length>expected.length||new Set(scope.principalEntries.map(x=>x?.scope?.principalSha256)).size!==scope.principalEntries.length||scope.backupEntries.length>legacyIds.length||new Set(scope.backupEntries.map(x=>x?.scope?.writerId)).size!==scope.backupEntries.length)throw Error("OBSERVER_ROSTER_SCOPE");
 for(const e of scope.principalEntries){
  const p=e?.scope,g=remoteScope(p?.executable);
  if(!keys(e,"scope,readSlot,executionSlot")||!slot(e.readSlot)||!slot(e.executionSlot)||!sealed(p)||!keys(p,"schema,kind,ownerApproved,executable,principalSha256,seal")||p.schema!==1||p.kind!=="WORKSPACE_OWNER_PRINCIPAL_SCOPE_V1"||p.ownerApproved!==true||!expected.includes(p.principalSha256)||g.scriptId!==registry.writerId||g.codeSha256!==registry.sourceSha256||g.fileSetSha256!==registry.fileSetSha256)throw Error("OBSERVER_ROSTER_PRINCIPAL_SCOPE");
 }
 for(const e of scope.backupEntries){
  const b=e?.scope,old=registry.legacy.find(x=>x.writerId===b?.writerId),project=legacyScope.projects.find(x=>x.writerId===b?.writerId),ps=approvedScope(b?.projectScope),d=b?.backup,retired=old?.retirementSeal!==undefined,q=e?.retirementProposal;
  if(!keys(e,retired?"scope,driveSlot,retirementProposal":"scope,driveSlot")||!slot(e.driveSlot)||!sealed(b)||!keys(b,"schema,kind,ownerApproved,writerId,stoppedSourceSha256,projectScope,backup,seal")||b.schema!==1||b.kind!=="WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1"||b.ownerApproved!==true||!old||!H(b.stoppedSourceSha256)||(!retired&&b.stoppedSourceSha256!==old.stoppedSourceSha256)||(retired&&(!sealed(q)||q.kind!=="WORKSPACE_LEGACY_RETIREMENT_CANDIDATE_V1"||q.writerId!==old.writerId||q.scopeSeal!==b.seal||q.originalSourceSha256!==b.stoppedSourceSha256||q.retiredSourceSha256!==old.stoppedSourceSha256||q.originalSourceSha256===q.retiredSourceSha256))||!same(ps.projects,[project])||!keys(d,"id,parentId,version,bytesSha256")||!id(d.id)||!id(d.parentId)||d.id===d.parentId||!H(d.bytesSha256)||typeof d.version!=="string"||!/^\d{1,40}$/.test(d.version))throw Error("OBSERVER_ROSTER_BACKUP_SCOPE");
 }
 return {legacyScope,ids,expected};
}
async function observeWriterRosterComponents(scope,registry,roster,io){
 const start=io.now(),{legacyScope,ids,expected}=validateWriterRosterComponents(scope,registry,roster,start);
 const pin=C([scope,registry,roster]),current=()=>io.current()===true&&C([scope,registry,roster])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_ROSTER_REVOKED");},challenge=crypto.randomBytes(32).toString("hex"),principals=[],holds=[];
 check();let uncertainExecution=false;
 for(const p of expected){
  if(uncertainExecution){holds.push({writerId:registry.writerId,principalSha256:p,reason:"CURRENT_PRINCIPAL_PREVIOUS_RPC_UNCERTAIN"});continue;}
  const e=scope.principalEntries.find(x=>x.scope.principalSha256===p);
  if(!e){holds.push({writerId:registry.writerId,principalSha256:p,reason:"CURRENT_PRINCIPAL_SCOPE_MISSING"});continue;}
  try{
   const readToken=()=>io.readToken(e.readSlot),executionToken=()=>io.executionToken(e.executionSlot),result=await observePrincipal(e.scope,{now:io.now,current,readToken,executionToken,fetch:io.scriptFetch},challenge);
   check();principals.push(result.observation);
  }catch(_){check();uncertainExecution=true;holds.push({writerId:registry.writerId,principalSha256:p,reason:"CURRENT_PRINCIPAL_OBSERVATION_REQUIRED"});}
 }
 const triggers=principals.flatMap(x=>x.triggers);
 const triggerMatch=principals.length===expected.length&&new Set(principals.map(x=>x.scriptPropertiesSha256)).size===1&&new Set(triggers.map(x=>x.id)).size===triggers.length&&(registry.triggerId===null?triggers.length===0:triggers.length===1&&triggers[0].id===registry.triggerId&&triggers[0].handler==="novelV6RuntimeTick"&&triggers[0].clock===true);
 if(!triggerMatch)holds.push({writerId:registry.writerId,reason:"CURRENT_TRIGGER_OR_PRINCIPAL_ROSTER_REVIEW"});
 const legacy=[];
 // Per-project observation prevents one inaccessible project from hiding
 // successful independent observations of other registered writers.
 for(const old of registry.legacy){
  check();const p=legacyScope.projects.find(x=>x.writerId===old.writerId),body={schema:1,kind:"WORKSPACE_OWNER_REST_READ_SCOPE_V1",ownerApproved:true,projects:[p]},single={...body,seal:digest(C(body))};
  let project=null,backup=null;
  try{
   project=(await collect(single,{now:io.now,current,token:io.projectToken,get:(r,w,t)=>transport(r,w,t,io.scriptFetch)})).projects[0];check();
  }catch(_){check();holds.push({writerId:old.writerId,reason:"LEGACY_PROJECT_OBSERVATION_REQUIRED"});}
  const retired=old.retirementSeal!==undefined,stoppedComponent=!!project&&project.sourceSha256===old.stoppedSourceSha256&&project.nonterminalProcesses===0&&project.versionedDeployments===0&&project.entryPoints===0&&(!retired||retiredSourceComponent(S,{digest,now:io.now,current},old.writerId,project)?.retiredSourceVerified===true);
  if(!stoppedComponent)holds.push({writerId:old.writerId,reason:"LEGACY_SOURCE_DEPLOYMENT_OR_PROCESS_REVIEW"});
  const b=scope.backupEntries.find(x=>x.scope.writerId===old.writerId);
  if(stoppedComponent&&b){
   try{const backupIO={now:io.now,current,projectToken:io.projectToken,projectGet:(r,w,t)=>transport(r,w,t,io.scriptFetch),driveToken:()=>io.driveToken(b.driveSlot),driveFetch:io.driveFetch};backup=retired?await observeLegacyRetiredSource(b.scope,b.retirementProposal,backupIO):await observeLegacySourceBackup(b.scope,backupIO);check();}
   catch(_){check();holds.push({writerId:old.writerId,reason:"LEGACY_SOURCE_BACKUP_REVIEW"});}
  }else holds.push({writerId:old.writerId,reason:"LEGACY_SOURCE_BACKUP_NOT_VERIFIED"});
  const required=roster.projects.find(x=>x.writerId===old.writerId).principals;
  if(retired)holds.push({writerId:old.writerId,reason:"LEGACY_CUTOVER_PROOF_AND_STATE_READBACK_REQUIRED"});
  else for(const principalSha256 of required)holds.push({writerId:old.writerId,principalSha256,reason:"LEGACY_ACTUAL_PRINCIPAL_PROBE_REQUIRED"});
  holds.push({writerId:old.writerId,reason:"LEGACY_STATE_AND_ORIGINAL_HISTORY_REQUIRED"});
  legacy.push({writerId:old.writerId,project,sourceBackup:backup,requiredPrincipals:required.length,observedPrincipals:0,sourceDeploymentProcessComponentVerified:stoppedComponent,retiredSourceVerified:retired&&stoppedComponent&&backup?.retiredSourceVerified===true,pausedVerified:false,pendingPreservation:"NOT_VERIFIED"});
 }
 check();
 const evidence={schema:1,kind:"WORKSPACE_OWNER_WRITER_ROSTER_COMPONENTS_V1",scopeSeal:scope.seal,registrySeal:registry.seal,rosterSeal:roster.seal,startedAt:start,observedAt:io.now(),challenge,declaredProjectCount:ids.length,declaredPrincipalCount:roster.projects.reduce((n,x)=>n+x.principals.length,0),currentPrincipals:principals,currentTriggerRosterVerified:triggerMatch,legacy,holds,allPrincipalsEnumerated:false,allProjectsEnumerated:false,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence))};
}
async function rosterComponentTests(){
 const {identity}=require("./upgrade_isolated.cjs"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false;}catch(_){return true;}},seal=b=>({...b,seal:digest(C(b))}),H="a".repeat(64),email="fixture-owner@example.invalid",principal=digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email]));
 const files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],x=identity(files),executable=seal({schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"writer",deploymentId:"dep",versionNumber:3,codeSha256:x.codeSha256,fileSetSha256:x.fileSetSha256,allowed:["STATUS"]}),ps=seal({schema:1,kind:"WORKSPACE_OWNER_PRINCIPAL_SCOPE_V1",ownerApproved:true,executable,principalSha256:principal});
 const oldFiles=[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"// old source"}],oldSha=projectSourceDigest(S,{digest},"old",{scriptId:"old",files:oldFiles}).sha256,oldRaw=Buffer.from(JSON.stringify({scriptId:"old",files:oldFiles})),oldProject=seal({schema:1,kind:"WORKSPACE_OWNER_REST_READ_SCOPE_V1",ownerApproved:true,projects:[{writerId:"old",credentialSlot:"OLD"}]}),backup=seal({schema:1,kind:"WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1",ownerApproved:true,writerId:"old",stoppedSourceSha256:oldSha,projectScope:oldProject,backup:{id:"backup",parentId:"folder",version:"1",bytesSha256:crypto.createHash("sha256").update(oldRaw).digest("hex")}});
 const registry=seal({schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:"writer",binding:H,workspaceRootId:"root",sourceSha256:x.codeSha256,manifestSha256:x.manifestSha256,fileSetSha256:x.fileSetSha256,sourceCommit:x.source,triggerId:null,legacy:[{writerId:"old",stoppedSourceSha256:oldSha,stoppedStateSha256:H,handlers:["syncQuick"]}]});
 const roster=seal({schema:1,kind:"WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1",ownerApproved:true,registrySeal:registry.seal,writerId:"writer",projects:[{writerId:"writer",principals:[principal]},{writerId:"old",principals:[principal]}]}),body={schema:1,kind:"WORKSPACE_OWNER_ROSTER_COMPONENT_SCOPE_V1",ownerApproved:true,registrySeal:registry.seal,rosterSeal:roster.seal,legacyProjects:oldProject,principalEntries:[{scope:ps,readSlot:"READ",executionSlot:"EXEC"}],backupEntries:[{scope:backup,driveSlot:"DRIVE"}]},scope=seal(body);
 let mode="",now=1000,live=true,calls=0,posts=0,retired=false;
 const owner={ownedByMe:true,shared:false,trashed:false},F="application/vnd.google-apps.folder";
 const io={now:()=>now,current:()=>live,readToken:k=>k==="READ"?"read":null,executionToken:k=>k==="EXEC"?"exec":null,projectToken:k=>k==="OLD"?"legacy":null,driveToken:k=>k==="DRIVE"?"drive":null,scriptFetch:async(u,o)=>{
  calls++;const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("fixture");
  let b;
  if(o.method==="POST"){
   posts++;const q=JSON.parse(o.body);if(o.headers.Authorization!=="Bearer exec"||q.function!=="novelV6WorkspaceOwnerPrincipalProbe"||q.devMode!==false)throw Error("fixture request");
   const observation=legacyStateCore.principal(S,{digest,now:()=>now,current:()=>true,writerId:()=>"writer",principal:()=>mode==="wrong-principal"?"other@example.invalid":email,triggers:()=>mode==="trigger"?[{id:"extra",handler:"unknown",clock:true}]:[],scriptProperties:()=>({}),userProperties:()=>({}),lock:f=>f()},"writer",q.parameters[0]);b={done:true,response:{result:{status:"WORKSPACE_OWNER_PRINCIPAL_COMPONENT",observation,gatePassed:false,releaseAuthorized:false}}};
  }else if(url.pathname.includes("/projects/writer")){
   if(o.headers.Authorization!=="Bearer read")throw Error("fixture credential");
   b=url.pathname.endsWith("/content")?{scriptId:"writer",files}:url.pathname.includes("/deployments/")?{deploymentId:"dep",deploymentConfig:{scriptId:"writer",versionNumber:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]}:{scriptId:"writer",title:"Novel_Sync_V6_PRIVATE"};
  }else{
   if(o.headers.Authorization!=="Bearer legacy")throw Error("fixture legacy credential");
   if(mode==="legacy-denied")return new Response("",{status:403});
   b=url.pathname.endsWith("/content")?{scriptId:"old",files:retired&&mode!=="retired-drift"?legacyRetirementFiles():oldFiles}:url.pathname.endsWith("/deployments")?{}:url.pathname.includes("processes:")?mode==="legacy-running"?{processes:[{functionName:"syncQuick",processStatus:"RUNNING"}]}:{}:{scriptId:"old",title:"Legacy"};
  }
  return new Response(JSON.stringify(b),{status:200});
 },driveFetch:async(u,o)=>{
  calls++;const url=new URL(u),[,,,,k,sub]=url.pathname.split("/");
  if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer drive"||!["root","folder","backup"].includes(k))throw Error("fixture drive");
  if(url.searchParams.get("alt")==="media")return new Response(mode==="bad-backup"?Buffer.alloc(oldRaw.length):oldRaw,{status:200});
  const b=sub==="permissions"?{permissions:[{type:"user",role:"owner"}]}:k==="root"?{id:"rootId",name:k,mimeType:F,version:"1",...owner}:k==="folder"?{id:k,name:k,mimeType:F,version:"1",parents:["rootId"],...owner}:{id:k,name:k,mimeType:"application/json",version:"1",size:String(oldRaw.length),parents:["folder"],capabilities:{canDownload:true},...owner};
  return new Response(JSON.stringify(b),{status:200});
 }};
 const run=(s=scope,r=registry,t=roster)=>{calls=posts=0;return observeWriterRosterComponents(s,r,t,io);};
 let r=await run();ok("actual V6 principal, legacy REST project and private backup composed into partial closed registry observation",posts===1&&r.currentTriggerRosterVerified===true&&r.legacy[0].sourceBackup.sourceBackupVerified===true&&r.legacy[0].sourceDeploymentProcessComponentVerified===true&&r.allPrincipalsEnumerated===false&&r.gatePassed===false&&r.holds.some(x=>x.reason==="LEGACY_ACTUAL_PRINCIPAL_PROBE_REQUIRED"));
 for(const m of ["wrong-principal","trigger"]){mode=m;r=await run();ok("current "+m+" stays hold",r.currentTriggerRosterVerified===false&&r.holds.some(x=>x.reason==="CURRENT_TRIGGER_OR_PRINCIPAL_ROSTER_REVIEW"));}
 for(const m of ["legacy-denied","legacy-running"]){mode=m;r=await run();ok("old "+m+" remains explicitly unverified",r.legacy[0].sourceDeploymentProcessComponentVerified===false&&r.legacy[0].sourceBackup===null);}
 mode="bad-backup";r=await run();ok("actual backup drift prevents source preservation component",r.legacy[0].sourceBackup===null&&r.holds.some(x=>x.reason==="LEGACY_SOURCE_BACKUP_REVIEW"));
 mode="";r=await run(seal({...body,principalEntries:[],backupEntries:[]}));ok("missing component scopes retained as holds without pretending all known principals observed",posts===0&&r.currentTriggerRosterVerified===false&&r.legacy[0].sourceBackup===null);
 const {seal:ignored,...rb}=roster;ok("omitted declared legacy project blocks before network",await fail(()=>run(scope,registry,seal({...rb,projects:[roster.projects[0]]})))&&calls===0);
 ok("foreign principal scope blocks before network",await fail(()=>run(seal({...body,principalEntries:[{...body.principalEntries[0],scope:seal({...Object.fromEntries(Object.entries(ps).filter(([k])=>k!=="seal")),principalSha256:H})}]})))&&calls===0);
 mode="";const proposal=await prepareLegacyRetirement(backup,{now:io.now,current:io.current,projectToken:io.projectToken,projectGet:(q,w,t)=>transport(q,w,t,io.scriptFetch),driveToken:()=>io.driveToken("DRIVE"),driveFetch:io.driveFetch});
 const unsigned=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=="seal")),rr=seal({...unsigned(registry),legacy:[{...registry.legacy[0],stoppedSourceSha256:proposal.retiredSourceSha256,retirementSeal:H}]}),rt=seal({...unsigned(roster),registrySeal:rr.seal}),rs=seal({...body,registrySeal:rr.seal,rosterSeal:rt.seal,backupEntries:[{scope:backup,driveSlot:"DRIVE",retirementProposal:proposal}]});
 retired=true;r=await run(rs,rr,rt);ok("retired registry checks live inert HEAD and original private backup with no legacy executable RPC or fresh principal requirement",posts===1&&r.legacy[0].retiredSourceVerified===true&&r.legacy[0].sourceBackup.sourceBackupVerified===true&&!r.holds.some(x=>x.reason==="LEGACY_ACTUAL_PRINCIPAL_PROBE_REQUIRED")&&r.holds.some(x=>x.reason==="LEGACY_CUTOVER_PROOF_AND_STATE_READBACK_REQUIRED")&&!r.gatePassed);
 for(const m of ["bad-backup","retired-drift","legacy-running"]){mode=m;r=await run(rs,rr,rt);ok("retired "+m+" holds",!r.legacy[0].retiredSourceVerified&&!r.gatePassed);}
 mode="";ok("retired proposal cannot be omitted or substituted",await fail(()=>run(seal({...unsigned(rs),backupEntries:[{scope:backup,driveSlot:"DRIVE"}]}),rr,rt))&&calls===0&&await fail(()=>run(seal({...unsigned(rs),backupEntries:[{scope:backup,driveSlot:"DRIVE",retirementProposal:seal({...unsigned(proposal),retiredSourceSha256:H})}]}),rr,rt))&&calls===0);
 live=false;ok("revoked scope no provider access",await fail(run)&&calls===0);
 return out;
}

// Read-only independent W5 Git evidence, separate from native sender and
// transaction journals. The immutable approved private manifest supplies
// the exact edits; the actual receiver supplies both full trees and blobs.
// This component proves Git only, never Drive migration or the W5 gate.
const w5ProofCore=vm.runInNewContext(source+"\n({proof:v6WorkspaceW5ExactManifestProof,tree:(io,rows)=>v6WorkspaceW5GitTreeOid(io,new Map(rows)),inspect:v6WorkspaceInspectW5GitReadback});");
async function w5PublicGitRead(p,fetcher=fetch){
 if(!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}\?recursive=1|blobs\/[a-f0-9]{40})$/.test(p))throw Error("OBSERVER_W5_GIT_PATH");return readPublicGitResponse(p,fetcher);
}
async function readPublicGitResponse(p,fetcher){
 const r=await fetcher(W7_GIT_BASE+p,{method:"GET",redirect:"error",headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},signal:AbortSignal.timeout(20000)});
 if(r.status!==200||!r.body?.getReader)throw Error("OBSERVER_W5_GIT_HTTP");
 const reader=r.body.getReader(),parts=[];let bytes=0;
 try{for(;;){const q=await reader.read();if(q.done)break;bytes+=q.value.byteLength;if(bytes>24*1024*1024)throw Error("OBSERVER_W5_GIT_LIMIT");parts.push(Buffer.from(q.value));}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
}
function validateW5PublishedGitScope(scope){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),{seal,...body}=scope||{},p=scope?.plan,d=scope?.manifest;
 const planKeys=["baselineHead","candidateHead","candidateTree","kind","manifestSha256","moves","originalTree","referenceEdits","ref","repository","rollbackTree","schema"].sort().join(",");
 if(!scope||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_W5_GIT_READBACK_SCOPE_V1"||scope.ownerApproved!==true||Object.keys(body).sort().join(",")!=="kind,manifest,operationSeal,ownerApproved,plan,schema"||!H(seal)||digest(C(body))!==seal||!p||Object.keys(p).sort().join(",")!==planKeys||p.schema!==1||p.kind!=="W5_EXACT_GIT_MIGRATION_V1"||p.repository!=="Secileya/Novel"||p.ref!=="main"||![p.baselineHead,p.candidateHead,p.originalTree,p.candidateTree,p.rollbackTree].every(G)||p.baselineHead===p.candidateHead||p.originalTree!==p.rollbackTree||p.originalTree===p.candidateTree||!H(p.manifestSha256)||!Number.isSafeInteger(p.moves)||p.moves<1||!Number.isSafeInteger(p.referenceEdits)||p.referenceEdits<0||!H(scope.operationSeal)||digest(C(p))!==scope.operationSeal||!d)throw Error("OBSERVER_W5_GIT_SCOPE");
 const {seal:ds,...db}=d;
 if(Object.keys(db).sort().join(",")!=="binding,bytes,folderId,grantSeal,kind,objectId,operationSeal,ownerApproved,schema,sha256,version,writerId"||d.schema!==1||d.kind!=="WORKSPACE_W5_PRIVATE_MANIFEST_V1"||d.ownerApproved!==true||![d.writerId,d.folderId,d.objectId].every(id)||d.folderId===d.objectId||![d.binding,d.grantSeal,d.sha256,ds].every(H)||digest(C(db))!==ds||d.operationSeal!==scope.operationSeal||d.sha256!==p.manifestSha256||typeof d.version!=="string"||!/^\d{1,40}$/.test(d.version)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>4*1024*1024)throw Error("OBSERVER_W5_GIT_MANIFEST_SCOPE");
 return {seal,p,d,ds};
}
// Both owner observations must fetch the immutable original text addressed
// by a line-pin repair as well as the edited index blob. Deduplicate reads;
// the shared exact proof still validates the URL, byte hash and line range.
function w5ManifestPatchReadRows(report,rows,error){
 const root="小說/家庭總檔/03_互動文案/99_絲蒂莉雅與薇絲莉雅早期文案回收_2026-08/",out=new Map();
 function add(path,sha){const r=rows.get(path);if(!r||r.mode!=="100644"||r.sha!==sha||r.size>8*1024*1024)throw Error(error);out.set(r.sha,r);}
 for(const q of report.review.patches){
  if(!q.edits.length)continue;add(q.path,q.sha);
  for(const e of q.edits){if(e?.reason!=="ORIGINAL_LINE_PIN_PROPOSED")continue;
   const h=e.originalLineTarget;
   if(q.path!==root+"00_原件及版本索引.md"||!h||h.pin!==report.ref||typeof h.path!=="string"||!h.path.startsWith(root)||h.path.slice(root.length).includes("/")||!h.path.endsWith(".txt")||!gitSha(h.blob))throw Error(error);
   add(h.path,h.blob);
  }
 }
 if(out.size>256)throw Error(error);return [...out.values()];
}
async function observeW5PublishedGit(scope,io){
 const {seal,p,d,ds}=validateW5PublishedGitScope(scope),start=io.now(),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_W5_GIT_SCOPE");
 const pin=C(scope),token=io.driveToken(),current=()=>io.current()===true&&C(scope)===pin&&io.driveToken()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_W5_GIT_REVOKED");},get=async path=>{check();const q=await w5PublicGitRead(path,io.gitFetch);check();return q;};
 if(typeof token!=="string"||!token||!current())throw Error("OBSERVER_W5_GIT_SCOPE");
 const headPath="/git/ref/heads/main",head=async()=>{const x=await get(headPath);if(x?.ref!=="refs/heads/main"||x.object?.type!=="commit"||!G(x.object.sha))throw Error("OBSERVER_W5_GIT_HEAD");return x;};
 const firstHead=await head(),spec={id:d.objectId,parentId:d.folderId,version:d.version,mime:"application/json",bytes:d.bytes,bytesSha256:d.sha256},dio={now:io.now,current,token:io.driveToken,fetch:io.driveFetch};
 const manifest=await observePrivateDriveObject(spec,dio,{kind:"RAW"});
 const exactMeta=m=>m.name==="V6_W5_MANIFEST_"+d.sha256+".json"&&m.appProperties?.novelV6Writer===d.writerId&&m.appProperties?.novelV6Intent===scope.operationSeal;
 if(!exactMeta(manifest.before))throw Error("OBSERVER_W5_GIT_MANIFEST_METADATA");
 const raw=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(manifest.bytes)),report=JSON.parse(raw);
 if(JSON.stringify(report)!==raw||report?.schema!==2||report.ref!==p.baselineHead||!H(report.sourceReportSha256)||report.scan?.mode!=="FULL"||!Array.isArray(report.review?.patches)||report.review.patches.length>128||report.review.patches.some(q=>!q||!Array.isArray(q.edits)||!G(q.sha)||typeof q.path!=="string"))throw Error("OBSERVER_W5_GIT_MANIFEST");
 const cache=new Map(),blobs=new Map(),save=async path=>{const r=await get(path);cache.set(path,r);return r;};
 for(const sha of [p.baselineHead,p.candidateHead])await save("/git/commits/"+sha);
 const observedMainHead=firstHead.object.sha,historical=observedMainHead!==p.candidateHead;
 // A concurrent family/index publisher or author commit may have advanced
 // main since the consumed CAS. Read the actual bounded ancestry, then
 // independently prove the original exact migration; never move main back.
 let ancestor=observedMainHead;const seenAncestors=new Set();
 for(let depth=0;ancestor!==p.candidateHead;depth++){
  if(depth>=32||seenAncestors.has(ancestor))throw Error("OBSERVER_W5_GIT_ANCESTRY");
  seenAncestors.add(ancestor);
  const k="/git/commits/"+ancestor,x=cache.has(k)?cache.get(k):await save(k);
  if(x?.sha!==ancestor||!Array.isArray(x.parents)||x.parents.length!==1||!G(x.parents[0]?.sha))throw Error("OBSERVER_W5_GIT_ANCESTRY");
  ancestor=x.parents[0].sha;
 }
 const codec={digest,current,digestBytes:b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex"),encode:t=>Array.from(Buffer.from(t,"utf8")),decode:b=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b)),gitObject:(kind,b)=>crypto.createHash("sha1").update(kind+" "+b.length+"\0").update(Buffer.from(b)).digest("hex")};
 codec.gitBlob=b=>codec.gitObject("blob",b);
 const trees=[];
 for(const sha of [p.originalTree,p.candidateTree]){
  const x=await save("/git/trees/"+sha+"?recursive=1");
  if(x?.sha!==sha||x.truncated!==false||!Array.isArray(x.tree)||x.tree.length>100000)throw Error("OBSERVER_W5_GIT_TREE");
  const rows=new Map(),seen=new Set();
  for(const q of x.tree){
   if(!q||typeof q.path!=="string"||!q.path||q.path.split("/").some(k=>!k||k==="."||k===".."||/[\\\x00-\x1f\x7f]/.test(k))||seen.has(q.path)||!G(q.sha))throw Error("OBSERVER_W5_GIT_TREE");
   seen.add(q.path);
   if(q.type==="tree"){if(q.mode!=="040000")throw Error("OBSERVER_W5_GIT_TREE");continue;}
   if(q.type!=="blob"||!["100644","100755","120000"].includes(q.mode)||!Number.isSafeInteger(q.size)||q.size<0)throw Error("OBSERVER_W5_GIT_TREE");
   rows.set(q.path,{mode:q.mode,sha:q.sha,size:q.size});
  }
  if(w5ProofCore.tree(codec,rows)!==sha)throw Error("OBSERVER_W5_GIT_TREE_OID");
  trees.push(rows);
 }
 // Immutable Git objects can be fetched concurrently. Bound concurrency
 // to four, preserve the same 120-second fence and exact blob verification.
 const requests=w5ManifestPatchReadRows(report,trees[0],"OBSERVER_W5_GIT_PATCH_BLOB");
 for(let i=0;i<requests.length;i+=4){
  const batch=await Promise.all(requests.slice(i,i+4).map(async row=>{
   const x=await get("/git/blobs/"+row.sha);
   if(x?.sha!==row.sha||x.encoding!=="base64"||typeof x.content!=="string"||x.size!==row.size)throw Error("OBSERVER_W5_GIT_BLOB");
   const encoded=x.content.replace(/\s/g,""),b=Buffer.from(encoded,"base64");
   if(b.toString("base64")!==encoded||b.length!==row.size||codec.gitBlob(Array.from(b))!==row.sha)throw Error("OBSERVER_W5_GIT_BLOB");
   return [row.sha,Array.from(b)];
  }));
  check();for(const [sha,bytes] of batch)blobs.set(sha,bytes);
 }
 const lastHead=await head(),lastManifest=await observePrivateDriveObject(spec,dio,{kind:"RAW",metadataOnly:true});
 if(C(firstHead)!==C(lastHead)||!exactMeta(lastManifest.before)||C(manifest.after)!==C(lastManifest.before)||manifest.ancestrySha256!==lastManifest.ancestrySha256)throw Error("OBSERVER_W5_GIT_CHANGED");
 // Use actual immutable provider observations only. A final actual head
 // re-read brackets both shared proofs; cached head is not a freshness grant.
 cache.set(headPath,lastHead);
 const bound={...codec,settlementHead:observedMainHead,get:k=>{check();if(!cache.has(k))throw Error("OBSERVER_W5_GIT_SCOPE");return cache.get(k);},readBlob:k=>{check();if(!blobs.has(k))throw Error("OBSERVER_W5_GIT_SCOPE");return blobs.get(k);}};
 const exact=w5ProofCore.proof(S,bound,p,scope.operationSeal,report,true),structural=w5ProofCore.inspect(S,bound,p,scope.operationSeal);
 if(exact?.manifestExactVerified!==true||structural?.verified!==true||structural.files!==exact.files||structural.changedDocuments!==exact.changedDocuments||exact.observedMainHead!==observedMainHead||structural.observedMainHead!==observedMainHead||exact.historical!==historical||structural.historical!==historical||C(await head())!==C(lastHead)||!current())throw Error("OBSERVER_W5_GIT_EXACT_REVIEW");
 const evidence={schema:1,kind:"WORKSPACE_OWNER_W5_GIT_READBACK_COMPONENT_V1",scopeSeal:seal,operationSeal:scope.operationSeal,manifestDescriptorSeal:ds,manifestSha256:d.sha256,commit:p.candidateHead,tree:p.candidateTree,originalTree:p.originalTree,rollbackTree:p.rollbackTree,parent:p.baselineHead,files:exact.files,moves:p.moves,referenceEdits:p.referenceEdits,changedDocuments:exact.changedDocuments,providerProofSha256:structural.sha256,exactProofSha256:digest(C(exact)),observedMainHead,historical,startedAt:start,observedAt:io.now(),gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...evidence,seal:digest(C(evidence))};
}


// Bind the existing native sender and independent readback to ONE exact
// approved operation. A provider response is not a migration receipt.
// Never resend, clear a project latch, or infer Drive/phase completion.
function bindW5DispatchReadback(scope,ticket,readback){
 const {p,d,ds}=validateW5PublishedGitScope(readback),g=scope?.dispatchScope;
 if(!g||!ticket||g.operationSeal!==readback.operationSeal||ticket.operationSeal!==readback.operationSeal||g.ticketSeal!==ticket.seal||g.writerId!==d.writerId||ticket.writerId!==d.writerId||ticket.grantSeal!==d.grantSeal||ticket.descriptorSeal!==ds||ticket.manifestSha256!==p.manifestSha256||ticket.baselineHead!==p.baselineHead||ticket.candidateHead!==p.candidateHead)throw Error("OBSERVER_W5_DISPATCH_READBACK_BINDING");
 return readback.operationSeal;
}
async function runW5NativeAndReadback(scope,ticket,readback,io){
 const key=bindW5DispatchReadback(scope,ticket,readback),pin=C([scope,ticket,readback]),current=()=>io.current()===true&&C([scope,ticket,readback])===pin;
 if(!current())throw Error("OBSERVER_W5_DISPATCH_REVOKED");
 // The existing sender verifies the entire capsule, live phase permit,
 // exclusive local journals and exact Git ref CAS. Never retry it here.
 const attempt=await io.send(key,current);
 if(!attempt||attempt.operationSeal!==key||attempt.ticketSeal!==ticket.seal||attempt.writerId!==ticket.writerId||attempt.releaseAuthorized!==false||attempt.gatePassed!==false||attempt.independentReadbackRequired!==true||!["PROVIDER_RESPONSE_ONLY","UNKNOWN_OR_NOT_SENT"].includes(attempt.status))throw Error("OBSERVER_W5_DISPATCH_ATTEMPT");
 await io.record("attempt",attempt);
 let proof=null;
 if(current()){
  try{
   const q=await io.readback(readback,current);
   const {p,d,ds}=validateW5PublishedGitScope(readback),{seal,...body}=q||{};
   if(current()&&q?.kind==="WORKSPACE_OWNER_W5_GIT_READBACK_COMPONENT_V1"&&q.scopeSeal===readback.seal&&q.operationSeal===key&&q.manifestDescriptorSeal===ds&&q.manifestSha256===d.sha256&&q.commit===p.candidateHead&&q.tree===p.candidateTree&&q.originalTree===p.originalTree&&q.rollbackTree===p.rollbackTree&&q.parent===p.baselineHead&&w5HistoricalHeadValid(q,p.candidateHead)&&q.gitVerified===true&&q.driveVerified===false&&q.gatePassed===false&&q.releaseAuthorized===false&&seal===digest(C(body)))proof=q;
  }catch(_){/* unknown or drift: retain the attempt and project latch */}
 }
 if(proof)await io.record("git-readback",proof);
 return {status:proof?"W5_GIT_READBACK_VERIFIED_PHASE_SETTLEMENT_REQUIRED":"W5_NATIVE_ATTEMPT_REVIEW_REQUIRED",operationSeal:key,gitVerified:!!proof,driveVerified:false,gatePassed:false,releaseAuthorized:false,projectInterlockRetained:true};
}
// The existing native transaction holds a project-wide latch. Only
// independent Git verification AND an authenticated, exact GAS journal
// settlement can unlock it. Never send again or claim Drive/W5 passed.
function w5HistoricalHeadValid(proof,candidate){return !!proof&&typeof proof.observedMainHead==="string"&&/^[a-f0-9]{40}$/.test(proof.observedMainHead)&&proof.historical===(proof.observedMainHead!==candidate);}
function verifyW5OwnerSettlement(scope,ticket,readback,git,response,challenge,started,finished){
 const key=bindW5DispatchReadback(scope,ticket,readback),{p,d,ds}=validateW5PublishedGitScope(readback),sc=scope.dispatchScope,q=response?.proof,{seal,...b}=q||{}, {seal:gs,...gb}=git||{};
 const receipt={kind:"W5_GIT_CAS_READBACK_V1",operationSeal:key,manifestSha256:p.manifestSha256,commit:p.candidateHead,tree:p.candidateTree,parent:p.baselineHead,rollbackTree:p.rollbackTree};
 if(!git||git.kind!=="WORKSPACE_OWNER_W5_GIT_READBACK_COMPONENT_V1"||git.scopeSeal!==readback.seal||git.operationSeal!==key||git.manifestDescriptorSeal!==ds||git.manifestSha256!==d.sha256||git.commit!==receipt.commit||git.tree!==receipt.tree||git.parent!==receipt.parent||git.rollbackTree!==receipt.rollbackTree||git.originalTree!==p.originalTree||!w5HistoricalHeadValid(git,p.candidateHead)||git.gitVerified!==true||git.driveVerified!==false||git.gatePassed!==false||git.releaseAuthorized!==false||!sha256(gs)||digest(C(gb))!==gs)return false;
 return !!q&&response.status==="WORKSPACE_W5_OWNER_SETTLEMENT_VERIFIED"&&response.gitVerified===true&&response.driveVerified===false&&response.gatePassed===false&&response.releaseAuthorized===false&&q.schema===1&&q.kind==="WORKSPACE_W5_OWNER_SETTLEMENT_V1"&&q.challenge===challenge&&q.operationSeal===key&&q.scopeSeal===sc.seal&&q.ticketSeal===ticket.seal&&q.writerId===sc.writerId&&q.principalSha256===sc.principalSha256&&q.sourceSha256===sc.sourceSha256&&q.pendingSha256===ticket.pendingSha256&&sha256(q.dispatchSeal)&&sha256(q.journalRowSha256)&&C(q.receipt)===C(receipt)&&w5HistoricalHeadValid(q,p.candidateHead)&&q.observedMainHead===git.observedMainHead&&q.historical===git.historical&&Number.isSafeInteger(q.observedAt)&&q.observedAt>=started&&q.observedAt<=finished&&finished-started<=240000&&q.gitVerified===true&&q.driveVerified===false&&q.gatePassed===false&&q.releaseAuthorized===false&&sha256(seal)&&digest(C(b))===seal;
}
function w5SettlementTokenValid(t){return typeof t==="string"&&t.length>0&&!/[\r\n]/.test(t);}
async function settleW5OwnerProject(scope,ticket,readback,io,home=require("node:os").homedir()){
 const key=bindW5DispatchReadback(scope,ticket,readback),{seal,...body}=scope||{},ds=scope.dispatchScope,g=remoteScope(scope.executable),pin=C([scope,ticket,readback]),tokens=[io.readToken(),io.executionToken(),io.driveToken()],current=()=>io.current()===true&&C([scope,ticket,readback])===pin&&C([io.readToken(),io.executionToken(),io.driveToken()])===C(tokens);
 if(scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_W5_EXECUTABLE_V1"||scope.ownerApproved!==true||Object.keys(body).sort().join(",")!=="dispatchScope,executable,kind,ownerApproved,schema"||digest(C(body))!==seal||!dispatchCore.valid(S,digest,ds)||ds.writerId!==g.scriptId||ds.sourceSha256!==g.codeSha256||!sha256(ticket.pendingSha256)||!tokens.every(w5SettlementTokenValid)||!current())throw Error("OBSERVER_W5_SETTLEMENT_SCOPE");
 const root=path.join(home,".novel-v6-remote"),file=privatePath(path.join(root,"W4_"+digest(g.scriptId)+".pending.json"),true),archive=path.join(root,"W5_SETTLED_"+key+".json"),raw=fs.readFileSync(file,"utf8"),latch=JSON.parse(raw);
 if(latch.kind!=="W5_OWNER_PROJECT_INTERLOCK_V1"||latch.operation!=="W5_DISPATCH"||latch.status!=="PENDING"||latch.scopeSeal!==seal||latch.operationSeal!==key||latch.ticketSeal!==ticket.seal||latch.writerId!==g.scriptId||fs.existsSync(archive))throw Error("OBSERVER_W5_SETTLEMENT_LATCH");
 const fence=()=>current()&&fs.readFileSync(file,"utf8")===raw&&!fs.existsSync(archive);
 const git=await observeW5PublishedGit(readback,{...io,current:fence});
 if(!fence())throw Error("OBSERVER_W5_SETTLEMENT_CHANGED");
 const before=await remotePreflight(g,{...io,current:fence}),challenge=crypto.randomBytes(32).toString("hex"),started=io.now();
 const resp=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",tokens[1],io.fetch,262144,"POST",{function:"novelV6WorkspaceOwnerW5Readback",parameters:[{schema:1,operationSeal:key,challenge}],devMode:false}),finished=io.now();
 const result=resp?.response?.result;
 if(resp?.done!==true||resp.error||!verifyW5OwnerSettlement(scope,ticket,readback,git,result,challenge,started,finished)||!fence())throw Error("OBSERVER_W5_SETTLEMENT_REVIEW");
 const after=await remotePreflight(g,{...io,current:fence});
 if(C(before)!==C(after)||!fence())throw Error("OBSERVER_W5_SETTLEMENT_CHANGED");
 // Exclusive archive doubles as the single settlement winner. Never
 // remove a latch if archiving or readback failed. An interrupted archive
 // remains evidence for manual review, not permission to remove a latch.
 const record={schema:1,kind:"W5_OWNER_PROJECT_SETTLEMENT_V1",latch,git,settlement:result.proof,source:after,gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false};
 const bytes=exclusiveRemoteFile(archive,record);
 if(fs.readFileSync(archive,"utf8")!==bytes||!current()||fs.readFileSync(file,"utf8")!==raw)throw Error("OBSERVER_W5_SETTLEMENT_ARCHIVE");
 fs.unlinkSync(file);
 if(process.platform!=="win32"){const fd=fs.openSync(root,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
 return {status:"W5_OWNER_GIT_SETTLED",operationSeal:key,observedMainHead:git.observedMainHead,historical:git.historical,gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false,projectInterlockRetained:false};
}
async function w5DispatchReadbackTests(){
 const H=x=>x.repeat(64),G=x=>x.repeat(40),seal=b=>({...b,seal:digest(C(b))});
 const p={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:G("a"),candidateHead:G("b"),originalTree:G("c"),candidateTree:G("d"),rollbackTree:G("c"),manifestSha256:H("e"),moves:1,referenceEdits:0},key=digest(C(p));
 const d=seal({schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:"writer",folderId:"folder",binding:H("a"),grantSeal:H("b"),operationSeal:key,objectId:"object",version:"1",bytes:1,sha256:p.manifestSha256});
 const rb=seal({schema:1,kind:"WORKSPACE_OWNER_W5_GIT_READBACK_SCOPE_V1",ownerApproved:true,plan:p,manifest:d,operationSeal:key}),t={seal:H("c"),operationSeal:key,writerId:d.writerId,grantSeal:d.grantSeal,descriptorSeal:d.seal,manifestSha256:p.manifestSha256,baselineHead:p.baselineHead,candidateHead:p.candidateHead},scope={dispatchScope:{operationSeal:key,ticketSeal:t.seal,writerId:t.writerId}};
 const proof=seal({kind:"WORKSPACE_OWNER_W5_GIT_READBACK_COMPONENT_V1",scopeSeal:rb.seal,operationSeal:key,manifestDescriptorSeal:d.seal,manifestSha256:d.sha256,commit:p.candidateHead,tree:p.candidateTree,originalTree:p.originalTree,rollbackTree:p.rollbackTree,parent:p.baselineHead,observedMainHead:p.candidateHead,historical:false,gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false});
 const checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);};
 let sends=0,reads=0,records=[],live=true,mode="UNKNOWN_OR_NOT_SENT",observed=proof;
 const io={current:()=>live,send:async()=>{sends++;return {status:mode,operationSeal:key,ticketSeal:t.seal,writerId:t.writerId,releaseAuthorized:false,gatePassed:false,independentReadbackRequired:true};},readback:async()=>{reads++;if(observed===null)throw Error("offline");return observed;},record:async(k)=>records.push(k)};
 let result=await runW5NativeAndReadback(scope,t,rb,io);ok("unknown send independently read back without resend",sends===1&&reads===1&&result.gitVerified&&result.projectInterlockRetained&&result.gatePassed===false&&records.join(",")==="attempt,git-readback");
 mode="PROVIDER_RESPONSE_ONLY";observed=null;result=await runW5NativeAndReadback(scope,t,rb,io);ok("provider response never substitutes for readback",sends===2&&reads===2&&!result.gitVerified);
 observed={...proof,commit:G("f")};result=await runW5NativeAndReadback(scope,t,rb,io);ok("mismatched proof held",!result.gitVerified&&sends===3);
 let refused=false;try{await runW5NativeAndReadback(scope,{...t,descriptorSeal:H("f")},rb,io);}catch(_){refused=true;}ok("wrong operation descriptor rejected before send",refused&&sends===3);
 live=false;refused=false;try{await runW5NativeAndReadback(scope,t,rb,io);}catch(_){refused=true;}ok("revoked operation rejected before send",refused&&sends===3);
 const sc={...scope.dispatchScope,seal:H("d"),principalSha256:H("e"),sourceSha256:H("f")},ticket={...t,pendingSha256:H("a")},outer={dispatchScope:sc},challenge=H("b"),receipt={kind:"W5_GIT_CAS_READBACK_V1",operationSeal:key,manifestSha256:p.manifestSha256,commit:p.candidateHead,tree:p.candidateTree,parent:p.baselineHead,rollbackTree:p.rollbackTree};
 const q=seal({schema:1,kind:"WORKSPACE_W5_OWNER_SETTLEMENT_V1",challenge,operationSeal:key,scopeSeal:sc.seal,ticketSeal:t.seal,writerId:t.writerId,principalSha256:sc.principalSha256,sourceSha256:sc.sourceSha256,dispatchSeal:H("c"),pendingSha256:ticket.pendingSha256,journalRowSha256:H("d"),receipt,observedMainHead:p.candidateHead,historical:false,observedAt:1100,gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false}),result2={status:"WORKSPACE_W5_OWNER_SETTLEMENT_VERIFIED",gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false,proof:q},verify=(r=result2,g=proof)=>verifyW5OwnerSettlement(outer,ticket,rb,g,r,challenge,1000,1200);
 ok("latch settlement requires exact independent Git and authenticated GAS receipt",verify());
 ok("settlement accepts normal bearer characters and refuses actual header line breaks",["normal-token","refresh_123","ya29.A0rNnR"].every(w5SettlementTokenValid)&&["",null,"bad\rvalue","bad\nvalue"].every(t=>!w5SettlementTokenValid(t)));
 ok("provider response or absent GAS journal cannot unlock",!verify({...result2,proof:null})&&!verify(result2,null));
 const resign=(x,fields)=>{const {seal:old,...body}=x;return seal({...body,...fields});};
 const later={observedMainHead:G("f"),historical:true},historicGit=resign(proof,later),historicGas={...result2,proof:resign(q,later)};
 ok("matching historical main proof permits exact journal settlement without claiming current tree",verify(historicGas,historicGit));
 ok("main advanced between independent and GAS readbacks must be retried without resending",!verify(historicGas,proof)&&!verify(result2,historicGit));
 ok("historical flag cannot misrepresent observed head",!verify({...result2,proof:resign(q,{...later,historical:false})},resign(proof,{...later,historical:false})));
 ok("altered receipt, challenge or independent tree cannot unlock",!verify({...result2,proof:{...q,challenge:H("f")}})&&!verify(result2,{...proof,tree:G("f")}));

 return checks;
}

// Independent PRE-send baseline proof. Read the already staged private
// input, not a caller's report or an unpublished public candidate object.
// Reconstruct the candidate tree from the real current main and exact
// patch bytes. This is one phase component, never execution authority.
async function observeW5Baseline(scope,io){
 const {seal,...body}=scope||{},p=scope?.plan,u=scope?.inputScope,d=scope?.descriptor,start=io.now(),H=sha256,G=gitSha;
 const keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(",");
 if(!keys(body,"schema,kind,ownerApproved,plan,inputScope,descriptor,operationSeal")||body.schema!==1||body.kind!=="WORKSPACE_OWNER_W5_BASELINE_SCOPE_V1"||body.ownerApproved!==true||!H(seal)||digest(C(body))!==seal||!keys(p,"baselineHead,candidateHead,candidateTree,kind,manifestSha256,moves,originalTree,referenceEdits,ref,repository,rollbackTree,schema")||p.schema!==1||p.kind!=="W5_EXACT_GIT_MIGRATION_V1"||p.repository!=="Secileya/Novel"||p.ref!=="main"||![p.baselineHead,p.candidateHead,p.originalTree,p.candidateTree,p.rollbackTree].every(G)||p.baselineHead===p.candidateHead||p.originalTree!==p.rollbackTree||p.originalTree===p.candidateTree||!H(p.manifestSha256)||!Number.isSafeInteger(p.moves)||p.moves<1||!Number.isSafeInteger(p.referenceEdits)||p.referenceEdits<0||digest(C(p))!==body.operationSeal||!w5InputCore.scope(S,digest,u)||u.operationSeal!==body.operationSeal||!d||C(w5InputCore.descriptor(S,digest,u,d.objectId,d.version))!==C(d)||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_W5_BASELINE_SCOPE");
 const pin=C(scope),token=io.driveToken(),current=()=>io.current()===true&&C(scope)===pin&&io.driveToken()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_W5_BASELINE_REVOKED");},get=async k=>{check();const x=await w5PublicGitRead(k,io.gitFetch);check();return x;};
 if(typeof token!=="string"||!token||!current())throw Error("OBSERVER_W5_BASELINE_SCOPE");
 const headPath="/git/ref/heads/main",head=async()=>{const x=await get(headPath);if(x?.ref!=="refs/heads/main"||x.object?.type!=="commit"||x.object.sha!==p.baselineHead)throw Error("OBSERVER_W5_BASELINE_HEAD");return x;};
 const initialHead=await head(),spec={id:d.objectId,parentId:u.folderId,version:d.version,mime:"application/json",bytes:u.inputBytes,bytesSha256:u.inputSha256},dio={now:io.now,current,token:io.driveToken,fetch:io.driveFetch};
 const input=await observePrivateDriveObject(spec,dio,{kind:"RAW"}),exact=x=>x.before.name==="V6_W5_INPUT_"+u.inputSha256+".json"&&x.rootId===u.rootId&&x.parent.id===u.folderId&&C(x.parent.parents)===C([u.rootId]);
 if(!exact(input))throw Error("OBSERVER_W5_BASELINE_INPUT_LOCATION");
 const codec={digest,current,digestBytes:b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex"),encode:t=>Array.from(Buffer.from(t,"utf8")),decode:b=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b)),base64Decode:s=>Array.from(Buffer.from(s,"base64")),base64Encode:b=>Buffer.from(b).toString("base64"),gitObject:(kind,b)=>crypto.createHash("sha1").update(kind+" "+b.length+"\0").update(Buffer.from(b)).digest("hex")};
 codec.gitBlob=b=>codec.gitObject("blob",b);
 const raw=codec.decode(input.bytes),decoded=w5InputCore.decode(S,codec,raw,p,body.operationSeal);
 if(!decoded)throw Error("OBSERVER_W5_BASELINE_INPUT");
 const reportText=codec.decode(decoded.manifestBytes),report=JSON.parse(reportText);
 if(JSON.stringify(report)!==reportText||report?.schema!==2||report.ref!==p.baselineHead||!H(report.sourceReportSha256)||report.scan?.mode!=="FULL"||!Array.isArray(report.review?.patches)||report.review.patches.length>128||report.review.patches.some(q=>!q||!Array.isArray(q.edits)||!G(q.sha)||typeof q.path!=="string"))throw Error("OBSERVER_W5_BASELINE_MANIFEST");
 const cache=new Map(),blobs=new Map(),save=async k=>{const x=await get(k);cache.set(k,x);return x;};
 await save("/git/commits/"+p.baselineHead);
 const tree=await save("/git/trees/"+p.originalTree+"?recursive=1");
 if(tree?.sha!==p.originalTree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("OBSERVER_W5_BASELINE_TREE");
 const rows=new Map(),seen=new Set();
 for(const q of tree.tree){
  if(!q||typeof q.path!=="string"||!q.path||q.path.split("/").some(k=>!k||k==="."||k===".."||/[\\\x00-\x1f\x7f]/.test(k))||seen.has(q.path)||!G(q.sha))throw Error("OBSERVER_W5_BASELINE_TREE");
  seen.add(q.path);if(q.type==="tree"){if(q.mode!=="040000")throw Error("OBSERVER_W5_BASELINE_TREE");continue;}
  if(q.type!=="blob"||!["100644","100755","120000"].includes(q.mode)||!Number.isSafeInteger(q.size)||q.size<0)throw Error("OBSERVER_W5_BASELINE_TREE");
  rows.set(q.path,{mode:q.mode,sha:q.sha,size:q.size});
 }
 if(w5ProofCore.tree(codec,rows)!==p.originalTree)throw Error("OBSERVER_W5_BASELINE_TREE_OID");
 for(const r of w5ManifestPatchReadRows(report,rows,"OBSERVER_W5_BASELINE_PATCH")){
  const x=await get("/git/blobs/"+r.sha);
  if(x?.sha!==r.sha||x.encoding!=="base64"||typeof x.content!=="string"||x.size!==r.size)throw Error("OBSERVER_W5_BASELINE_BLOB");
  const encoded=x.content.replace(/\s/g,""),bytes=Buffer.from(encoded,"base64");
  if(bytes.toString("base64")!==encoded||bytes.length!==r.size||codec.gitBlob(Array.from(bytes))!==r.sha)throw Error("OBSERVER_W5_BASELINE_BLOB");
  blobs.set(r.sha,Array.from(bytes));
 }
 const finalInput=await observePrivateDriveObject(spec,dio,{kind:"RAW",metadataOnly:true}),finalHead=await head();
 if(!exact(finalInput)||C(input.after)!==C(finalInput.before)||input.ancestrySha256!==finalInput.ancestrySha256||C(initialHead)!==C(finalHead))throw Error("OBSERVER_W5_BASELINE_CHANGED");
 cache.set(headPath,finalHead);
 const proof=w5ProofCore.proof(S,{...codec,candidateCommitBytes:decoded.candidateCommitBytes,get:k=>{check();if(!cache.has(k))throw Error("OBSERVER_W5_BASELINE_GET");return cache.get(k);},readBlob:k=>{check();if(!blobs.has(k))throw Error("OBSERVER_W5_BASELINE_BLOB");return blobs.get(k);}},p,body.operationSeal,report,false);
 if(proof?.manifestExactVerified!==true||proof.verified!==true||C(await head())!==C(finalHead)||!current())throw Error("OBSERVER_W5_BASELINE_EXACT_REVIEW");
 const e={schema:1,kind:"WORKSPACE_OWNER_W5_BASELINE_COMPONENT_V1",scopeSeal:seal,operationSeal:body.operationSeal,inputScopeSeal:u.seal,inputDescriptorSeal:d.seal,inputSha256:u.inputSha256,manifestSha256:p.manifestSha256,baselineHead:p.baselineHead,originalTree:p.originalTree,rollbackTree:p.rollbackTree,candidateHead:p.candidateHead,candidateTree:p.candidateTree,files:proof.files,moves:p.moves,referenceEdits:p.referenceEdits,changedDocuments:proof.changedDocuments,exactProofSha256:digest(C(proof)),startedAt:start,observedAt:io.now(),sourceBaselineVerified:true,rollbackTreeIdentityVerified:true,candidatePublished:false,driveMigrationVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...e,seal:digest(C(e))};
}


// Verify the actual two-level author workspace before migration. Metadata
// and fully paginated exact-name listings are independent of the W5 plan.
// Owner-only ACL, direct ancestry and duplicate detection are mandatory.
async function observeWorkspaceRoot(scope,io){
 const {seal,...b}=scope||{},start=io.now(),H=sha256,folder="application/vnd.google-apps.folder";
 if(!scope||Object.keys(b).sort().join(",")!=="kind,myDriveId,operationSeal,ownerApproved,schema,workspaceId,writeRootId,writerId"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_WORKSPACE_ROOT_SCOPE_V1"||b.ownerApproved!==true||![b.writerId,b.myDriveId,b.workspaceId,b.writeRootId].every(id)||new Set([b.myDriveId,b.workspaceId,b.writeRootId]).size!==3||!H(b.operationSeal)||!H(seal)||digest(C(b))!==seal||!Number.isSafeInteger(start)||start<0)throw Error("OBSERVER_WORKSPACE_ROOT_SCOPE");
 const pin=C(scope),token=io.token(),current=()=>io.current()===true&&C(scope)===pin&&io.token()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_WORKSPACE_ROOT_REVOKED");};
 const base="https://www.googleapis.com/drive/v3/files",fields="id,name,mimeType,version,parents,trashed,ownedByMe,shared,driveId";
 async function get(path,params){check();const u=new URL(base+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const x=await remoteRead(u.toString(),token,io.fetch,1024*1024);check();return x;}
 const meta=k=>get("/"+encodeURIComponent(k),{fields,supportsAllDrives:"true"}),own=x=>x&&x.mimeType===folder&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId&&typeof x.version==="string"&&/^\d{1,40}$/.test(x.version);
 async function acl(k){
  const r=await get("/"+encodeURIComponent(k)+"/permissions",{fields:"nextPageToken,permissions(id,type,role,deleted)",pageSize:"100",supportsAllDrives:"true"});
  if(r?.error||r.nextPageToken||!Array.isArray(r.permissions)||r.permissions.length!==1||!id(r.permissions[0].id)||r.permissions[0].type!=="user"||r.permissions[0].role!=="owner"||r.permissions[0].deleted===true)throw Error("OBSERVER_WORKSPACE_ROOT_ACL");
  return digest(C(r.permissions));
 }
 async function children(parent,name){
  let token="",rows=[],seen=new Set(),tokens=new Set();
  for(let i=0;i<40;i++){
   const r=await get("",{q:"'"+parent+"' in parents and trashed = false and name = '"+name+"'",fields:"nextPageToken,incompleteSearch,files("+fields+")",pageSize:"100",spaces:"drive",corpora:"user",supportsAllDrives:"true",includeItemsFromAllDrives:"false",...(token?{pageToken:token}:{})});
   if(r?.error||r.incompleteSearch===true||!Array.isArray(r.files)||r.files.some(x=>!id(x?.id)||seen.has(x.id)||x.name!==name||x.trashed!==false||C(x.parents)!==C([parent])))throw Error("OBSERVER_WORKSPACE_ROOT_LIST");
   for(const x of r.files){if(seen.has(x.id))throw Error("OBSERVER_WORKSPACE_ROOT_LIST");seen.add(x.id);rows.push(x);}
   if(rows.length>1000)throw Error("OBSERVER_WORKSPACE_ROOT_LIMIT");
   token=r.nextPageToken;if(token===undefined||token==="")return rows;
   if(typeof token!=="string"||token.length>4096||tokens.has(token))throw Error("OBSERVER_WORKSPACE_ROOT_PAGE");tokens.add(token);
  }
  throw Error("OBSERVER_WORKSPACE_ROOT_LIMIT");
 }
 async function inspect(){
  const root=await meta("root"),w=await meta(b.workspaceId),r=await meta(b.writeRootId);
  if(root?.id!==b.myDriveId||!own(root)||w?.id!==b.workspaceId||!own(w)||w.name!=="Novel_小說工作區"||C(w.parents)!==C([b.myDriveId])||r?.id!==b.writeRootId||!own(r)||r.name!=="小說"||C(r.parents)!==C([b.workspaceId]))throw Error("OBSERVER_WORKSPACE_ROOT_IDENTITY");
  const a=await children(b.myDriveId,"Novel_小說工作區"),z=await children(b.workspaceId,"小說");
  if(a.length!==1||z.length!==1||C(a[0])!==C(w)||C(z[0])!==C(r))throw Error("OBSERVER_WORKSPACE_ROOT_AMBIGUITY");
  const wa=await acl(b.workspaceId),ra=await acl(b.writeRootId);check();
  return {root,w,r,wa,ra};
 }
 if(typeof token!=="string"||!token||!current())throw Error("OBSERVER_WORKSPACE_ROOT_SCOPE");
 const before=await inspect(),after=await inspect();
 if(C(before)!==C(after)||!current())throw Error("OBSERVER_WORKSPACE_ROOT_CHANGED");
 const e={schema:1,kind:"WORKSPACE_OWNER_WORKSPACE_ROOT_COMPONENT_V1",scopeSeal:seal,operationSeal:b.operationSeal,writerId:b.writerId,rootId:b.writeRootId,workspaceId:b.workspaceId,rootIdentitySha256:digest(C(after)),identityVerified:true,ancestryVerified:true,ownerOnlyVerified:true,uniquePathVerified:true,fullInventoryVerified:false,startedAt:start,observedAt:io.now(),gatePassed:false,releaseAuthorized:false};
 return {...e,seal:digest(C(e))};
}
async function workspaceRootTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false}catch(_){return true}},b={schema:1,kind:"WORKSPACE_OWNER_WORKSPACE_ROOT_SCOPE_V1",ownerApproved:true,writerId:"writer",myDriveId:"drive",workspaceId:"work",writeRootId:"novel",operationSeal:digest("operation")},scope={...b,seal:digest(C(b))};
 let mode="",calls=0,lists=0,live=true,now=1000;
 const mk=(id,name,parents)=>({id,name,mimeType:"application/vnd.google-apps.folder",version:"1",...(parents?{parents}:{}),trashed:false,ownedByMe:true,shared:false}),root=mk("drive","My Drive"),w=mk("work","Novel_小說工作區",["drive"]),r=mk("novel","小說",["work"]);
 const io={now:()=>now,current:()=>live,token:()=>"fixture",fetch:async(u,o)=>{
  calls++;const url=new URL(u),k=url.pathname.split("/").pop(),respond=x=>new Response(JSON.stringify(x),{status:200});
  if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture")throw Error("fixture transport");
  if(k==="permissions")return respond({permissions:[{id:"owner",type:"user",role:"owner"},...(mode==="acl"?[{id:"reader",type:"user",role:"reader"}]:[])]});
  if(k==="root")return respond(mode==="root"?{...root,id:"wrong"}:root);
  if(k==="work")return respond(mode==="shared"?{...w,shared:true}:w);
  if(k==="novel")return respond(mode==="drift"&&lists>=4?{...r,version:"2"}:r);
  if(k==="files"){
   lists++;const q=url.searchParams.get("q"),row=q.includes("'drive' in parents")?w:r,pt=url.searchParams.get("pageToken");
   if(mode==="revoke")live=false;if(mode==="expired")now+=120001;
   if(mode==="incomplete")return respond({incompleteSearch:true,files:[row]});
   if(mode==="loop")return respond({files:[],nextPageToken:"same"});
   if(mode==="duplicate")return respond(pt?{files:[{...row,id:"other"}]}:{files:[row],nextPageToken:"page2"});
   return respond(pt?{files:[row]}:{files:[],nextPageToken:"page2"});
  }
  throw Error("fixture path");
 }};
 const run=(x=scope)=>{lists=0;live=true;now=1000;return observeWorkspaceRoot(x,io);};
 const e=await run();ok("actual paginated exact root names, owner ACL and twice verified ancestry",lists===8&&e.rootId==="novel"&&e.identityVerified===true&&e.fullInventoryVerified===false&&e.gatePassed===false);
 for(const m of ["duplicate","incomplete","loop","shared","acl","root","drift","revoke","expired"]){mode=m;ok("workspace root rejects "+m,await fail(run));}
 mode="";const n=calls;ok("invalid approval or replaced scope refused before network",await fail(()=>run({...scope,ownerApproved:false}))&&await fail(()=>run({...scope,writeRootId:"foreign"}))&&calls===n);
 return out;
}



// Direct legacy checkpoint bytes can corroborate an approved stopped-state
// census, even when the actual old project's local principal is unavailable.
// They cannot establish that the checkpoint is still the live pointer, or
// that the old writer cannot resume. All original/history reads stay held
// at that authority boundary.
const legacyCensusCore=vm.runInNewContext(source+"\nv6WorkspaceLegacyStateCensus;");
function validateLegacyPreservationReview(scope,registry){
 const {seal,...b}=scope||{},H=sha256,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),sealed=x=>{if(!x||!H(x.seal))return false;const {seal,...body}=x;return digest(C(body))===seal;},state=b.state;
 const old=registry?.legacy?.find(x=>x.writerId===b.writerId);
 if(!keys(b,"schema,kind,ownerApproved,registrySeal,writerId,state,driveSlot,observations")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_SCOPE_V1"||b.ownerApproved!==true||!sealed(scope)||!sealed(registry)||b.registrySeal!==registry.seal||!old||!slot(b.driveSlot)||!keys(state,"kind,id,parentId,version,mime,bytes,bytesSha256")||!["V3","ONE_WAY_MIRROR"].includes(state.kind)||![state.id,state.parentId].every(id)||state.id===state.parentId||typeof state.version!=="string"||!/^\d{1,40}$/.test(state.version)||!["application/json","text/plain"].includes(state.mime)||!Number.isSafeInteger(state.bytes)||state.bytes<1||state.bytes>20*1024*1024||!H(state.bytesSha256)||!Array.isArray(b.observations)||b.observations.length>128)throw Error("OBSERVER_LEGACY_REVIEW_SCOPE");
 const seen=new Set();
 for(const e of b.observations){
  if(!sealed(e)||e.ownerApproved!==true||e.schema!==1||e.writerId!==old.writerId||!H(e.censusSha256))throw Error("OBSERVER_LEGACY_REVIEW_TASK");
  const type=e.kind,sourceId=type==="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"?e.witness?.sourceId:e.source?.id,revision=type==="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"?e.revision?.id:null;
  if(!["WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1","WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1","WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"].includes(type)||!id(sourceId)||revision!==null&&!id(revision)||type==="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"&&!revision)throw Error("OBSERVER_LEGACY_REVIEW_TASK");
  const key=C([type,sourceId,revision]);if(seen.has(key))throw Error("OBSERVER_LEGACY_REVIEW_DUPLICATE");seen.add(key);
 }
 return old;
}

function legacyPreservationStateRecord(scope,census){
 const spec=scope.state;return {kind:"LEGACY_APPROVED_CHECKPOINT_BYTES_OBSERVED",stateKind:spec.kind,stateSha256:census.stateSha256,censusSha256:legacyCensusDigest(census),bytesSha256:spec.bytesSha256,version:spec.version,known:census.objects.length,censusHolds:census.holds.slice(),livePointerVerified:false,gatePassed:false,releaseAuthorized:false};
}
// A partial GET-only journal is descriptive historical evidence. Reuse
// the exact existing coverage verifier on its bounded prefix, not a
// relaxed second component validator. No final summary is fabricated on
// disk and no provider-history/current-source claim is promoted.
function validateLegacyPreservationPrefix(scope,registry,census,records){
 validateLegacyPreservationReview(scope,registry);
 if(!Array.isArray(records)||records.length>scope.observations.length+1)throw Error("OBSERVER_LEGACY_BATCH_PREFIX");
 if(!records.length)return {reviewRequired:false};
 if(C(records[0])!==C(legacyPreservationStateRecord(scope,census)))throw Error("OBSERVER_LEGACY_BATCH_PREFIX_STATE");
 if(records.length===1)return {reviewRequired:false};
 const {seal:unused,...base}=scope,sign=b=>({...b,seal:digest(C(b))}),anchor=sign({...base,observations:[]}),prefix=sign({...base,observations:scope.observations.slice(0,records.length-1)}),items=records.slice(1),results=items.map((r,i)=>({name:"OBJECT_"+String(i).padStart(3,"0"),scopeSeal:prefix.observations[i].seal,sha256:digest(C(r))})),count=k=>items.filter(r=>r.kind===k).length;
 const summary=sign({schema:1,kind:"WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_V1",scopeSeal:prefix.seal,registrySeal:registry.seal,writerId:scope.writerId,stateSha256:census.stateSha256,censusSha256:legacyCensusDigest(census),known:census.objects.length,checkpointStable:true,currentRawPairs:count("WORKSPACE_LEGACY_RAW_PAIR_COMPONENT_V1"),revisionIndexes:count("WORKSPACE_LEGACY_REVISION_INDEX_COMPONENT_V1"),retainedRevisionComponents:count("WORKSPACE_LEGACY_RETAINED_REVISION_COMPONENT_V1"),results,livePointerVerified:false,pausedVerified:false,pendingUnpreserved:null,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false});
 const cov=mergeLegacyPreservationBatches(registry,anchor,census,[{scope:prefix,summary,records}]);
 return {reviewRequired:cov.holds.some(h=>["LEGACY_CROSS_BATCH_DRIFT","LEGACY_COMPONENT_REVIEW_REQUIRED","LEGACY_BATCH_CHECKPOINT_CHANGED"].includes(h))};
}

async function collectLegacyPreservationReview(scope,registry,io){
 const old=validateLegacyPreservationReview(scope,registry),start=io.now(),pin=C([scope,registry]),token=io.token(),current=()=>io.current()===true&&C([scope,registry])===pin&&io.token()===token&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=60*60*1000;
 const check=()=>{if(!current())throw Error("OBSERVER_LEGACY_REVIEW_REVOKED");},spec=scope.state,transport={now:io.now,current,token:io.token,fetch:io.fetch};
 if(typeof token!=="string"||!token||typeof io.record!=="function"||!current())throw Error("OBSERVER_LEGACY_REVIEW_SCOPE");
 const input=await observePrivateDriveObject(spec,transport,{kind:"RAW"}),raw=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(input.bytes)),state=JSON.parse(raw);
 const census=legacyCensusSnapshot(legacyCensusCore(S,{digest},spec.kind,state)),censusSha256=legacyCensusDigest(census);
 if(census.stateSha256!==old.stoppedStateSha256||spec.kind==="V3"&&state.controlFolder!==spec.parentId||scope.observations.some(e=>e.censusSha256!==censusSha256))throw Error("OBSERVER_LEGACY_REVIEW_CENSUS");
 const rows=new Map(census.objects.map(x=>[x.id,x]));
 // Refuse any foreign original before starting preservation reads.
 for(const e of scope.observations){
  const original=e.witness?.sourceId??e.source?.id;
  if(!rows.has(original)||rows.has(e.witness?.backupId??e.archive?.id))throw Error("OBSERVER_LEGACY_REVIEW_CENSUS");
 }
 const prior=io.priorRecords||[],prefix=validateLegacyPreservationPrefix(scope,registry,census,prior);
 if(prefix.reviewRequired)throw Error("OBSERVER_LEGACY_BATCH_PREFIX_REVIEW_REQUIRED");
 check();if(!prior.length)await io.record("STATE",legacyPreservationStateRecord(scope,census));check();
 const results=[],rawIds=new Set(),indexes=new Map(),retained=[],holds=[];
 for(let i=0;i<scope.observations.length;i++){
  check();const e=scope.observations[i],name="OBJECT_"+String(i).padStart(3,"0"),type=e.kind;
  let r;
  try{
   r=i+1<prior.length?prior[i+1]:await (type==="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"?observeLegacyRawPair:type==="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"?observeLegacyRevisionIndex:observeLegacyRetainedRevision)(e,census,transport);check();
   if(r?.scopeSeal!==e.seal||r.gatePassed!==false||r.releaseAuthorized!==false||r.originalVersionHistoryVerified!==false)throw Error("OBSERVER_LEGACY_REVIEW_COMPONENT");
   if(r.status==="OWNER_LEGACY_RAW_PAIR_HOLD"){holds.push(name+"_HISTORICAL_VERSION_REQUIRED");}
   else{
    const {seal,pendingPreservation,...body}=r;
    if(!sha256(seal)||digest(C(body))!==seal)throw Error("OBSERVER_LEGACY_REVIEW_COMPONENT");
    if(type==="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"&&r.proof?.status==="RAW_CURRENT_PAIR_VERIFIED")rawIds.add(r.sourceId);
    else if(type==="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"&&r.apiPaginationComplete===true)indexes.set(r.sourceId,r);
    else if(type==="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"&&r.retainedRevisionBytesVerified===true)retained.push(r);
    else throw Error("OBSERVER_LEGACY_REVIEW_COMPONENT");
   }
  }catch(err){check();if(err.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP")throw err;holds.push(name+"_REVIEW_REQUIRED");r={status:"COMPONENT_HOLD",reason:name+"_REVIEW_REQUIRED",scopeSeal:e.seal,sourceId:e.witness?.sourceId??e.source?.id,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};}
  if(i+1>=prior.length)await io.record(name,r);else if(C(r)!==C(prior[i+1]))throw Error("OBSERVER_LEGACY_BATCH_PREFIX_CHANGED");check();results.push({name,scopeSeal:e.seal,sha256:digest(C(r))});
 }
 for(const r of retained){const x=indexes.get(r.sourceId);if(x&&(x.sourceVersion!==r.sourceVersion||x.revisionIndexSha256!==r.revisionIndexSha256||!legacyRetainedIndexRowMatches(x.revisionRows,r.revisionId,x.mime,r.bytes)))holds.push("REVISION_INDEX_CROSS_READBACK_CHANGED");}
 let stable=false;
 try{const last=await observePrivateDriveObject(spec,transport,{kind:"RAW",metadataOnly:true});stable=C(input.after)===C(last.before)&&input.ancestrySha256===last.ancestrySha256;}catch(e){check();if(e?.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP")throw e;}
 if(!stable)holds.push("LEGACY_CHECKPOINT_CHANGED");
 if(census.holds.length)holds.push("LEGACY_CENSUS_UNRESOLVED");
 if(new Set([...rawIds,...indexes.keys(),...retained.map(x=>x.sourceId)]).size<census.objects.length)holds.push("LEGACY_ORIGINAL_COVERAGE_INCOMPLETE");
 holds.push("LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED");
 check();const body={schema:1,kind:"WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_V1",scopeSeal:scope.seal,registrySeal:registry.seal,writerId:old.writerId,stateSha256:census.stateSha256,censusSha256,checkpointStable:stable,known:census.objects.length,currentRawPairs:rawIds.size,revisionIndexes:indexes.size,retainedRevisionComponents:retained.length,results,holds:[...new Set(holds)],startedAt:start,observedAt:io.now(),livePointerVerified:false,pausedVerified:false,pendingUnpreserved:null,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// Merge exact private batch evidence, not summary counts. Coverage is
// descriptive only: a listed revision is not preserved content, and a
// stable checkpoint is not proof of a stopped writer or its live pointer.
function legacyRetainedIndexRowMatches(rows,revisionId,mime,bytes){
 return Array.isArray(rows)&&rows.some(r=>r?.id===revisionId&&r.keepForever===true&&r.mimeType===mime&&r.size===String(bytes));
}
function mergeLegacyPreservationBatches(registry,anchor,census,batches){
 const old=validateLegacyPreservationReview(anchor,registry),pin=legacyCensusDigest(census),ids=new Set(census.objects.map(x=>x.id)),H=sha256;
 if(anchor.observations.length||ids.size!==census.objects.length||census.stateSha256!==old.stoppedStateSha256||!Array.isArray(batches)||!batches.length||batches.length>256)throw Error("OBSERVER_LEGACY_COVERAGE_SCOPE");
 const sources=new Map(),seen=new Set(),holds=new Set(["LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED"]),batchSeals=[];
 const row=k=>{if(!sources.has(k))sources.set(k,{versions:new Set(),indexes:new Set(),raw:null,index:null,mimes:new Set(),retained:new Map(),drift:false,failed:false});return sources.get(k);};
 const checkSeal=(x,extra=false)=>{const {seal,pendingPreservation,...b}=x||{};return H(seal)&&digest(C(extra?b:{...b,...(pendingPreservation===undefined?{}:{pendingPreservation})}))===seal;};
 for(const batch of batches){
  const {scope:s,summary:z,records}=batch;
  validateLegacyPreservationReview(s,registry);
  if(s.writerId!==anchor.writerId||C(s.state)!==C(anchor.state)||s.driveSlot!==anchor.driveSlot||!checkSeal(z)||z.kind!=="WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_V1"||z.scopeSeal!==s.seal||z.registrySeal!==registry.seal||z.writerId!==old.writerId||z.censusSha256!==pin||z.stateSha256!==census.stateSha256||z.known!==ids.size||z.gatePassed!==false||z.releaseAuthorized!==false||z.livePointerVerified!==false||z.pausedVerified!==false||z.pendingUnpreserved!==null||z.originalVersionHistoryVerified!==false||typeof z.checkpointStable!=="boolean"||!Array.isArray(z.results)||!Array.isArray(records)||records.length!==s.observations.length+1||z.results.length!==s.observations.length||seen.has(z.seal))throw Error("OBSERVER_LEGACY_COVERAGE_BATCH");
  seen.add(z.seal);batchSeals.push(z.seal);
  const st=records[0];
  if(st.kind!=="LEGACY_APPROVED_CHECKPOINT_BYTES_OBSERVED"||st.stateKind!==anchor.state.kind||st.stateSha256!==census.stateSha256||st.censusSha256!==pin||st.bytesSha256!==anchor.state.bytesSha256||st.version!==anchor.state.version||st.known!==ids.size||C(st.censusHolds)!==C(census.holds)||st.livePointerVerified!==false||st.gatePassed!==false||st.releaseAuthorized!==false)throw Error("OBSERVER_LEGACY_COVERAGE_STATE");
  let nr=0,ni=0,nt=0;
  for(const [i,e] of s.observations.entries()){
   const v=records[i+1],name="OBJECT_"+String(i).padStart(3,"0"),k=e.witness?.sourceId??e.source?.id;
   if(!ids.has(k)||e.censusSha256!==pin||ids.has(e.witness?.backupId??e.archive?.id)||C(z.results[i])!==C({name,scopeSeal:e.seal,sha256:digest(C(v))})||v.gatePassed!==false||v.releaseAuthorized!==false)throw Error("OBSERVER_LEGACY_COVERAGE_RECEIPT");
   const x=row(k),version=e.witness?.sourceVersion??e.source?.version;
   if(!z.checkpointStable){x.drift=true;holds.add("LEGACY_BATCH_CHECKPOINT_CHANGED");}
   if(v.status==="COMPONENT_HOLD"||v.status==="OWNER_LEGACY_RAW_PAIR_HOLD"){
    if((v.status==="COMPONENT_HOLD"?v.reason!==name+"_REVIEW_REQUIRED":v.reason!=="HISTORICAL_VERSION_REQUIRED")||v.scopeSeal!==e.seal||v.sourceId!==k||v.originalVersionHistoryVerified!==false)throw Error("OBSERVER_LEGACY_COVERAGE_HOLD");
    x.failed=true;continue;
   }
   if(!checkSeal(v,true)||v.scopeSeal!==e.seal||v.writerId!==old.writerId||v.censusSha256!==pin||v.sourceId!==k||v.originalVersionHistoryVerified!==false)throw Error("OBSERVER_LEGACY_COVERAGE_COMPONENT");
   x.versions.add(version);x.mimes.add(e.witness?.mime??e.source?.mime);
   if(e.kind==="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"){
    if(v.kind!=="WORKSPACE_LEGACY_RAW_PAIR_COMPONENT_V1"||v.backupId!==e.witness.backupId||v.proof?.status!=="RAW_CURRENT_PAIR_VERIFIED"||!H(v.sourceMetadataSha256)||!H(v.backupMetadataSha256))throw Error("OBSERVER_LEGACY_COVERAGE_RAW");
    nr++;const sig=C([e.witness,v.proof,v.sourceMetadataSha256,v.backupMetadataSha256]);if(x.raw!==null&&x.raw!==sig)x.drift=true;x.raw=sig;
   }else if(e.kind==="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"){
    if(v.kind!=="WORKSPACE_LEGACY_REVISION_INDEX_COMPONENT_V1"||v.sourceVersion!==version||v.mime!==e.source.mime||v.apiPaginationComplete!==true||!Array.isArray(v.revisionRows)||!v.revisionRows.length||v.apiVisibleRevisions!==v.revisionRows.length||new Set(v.revisionRows.map(q=>q.id)).size!==v.revisionRows.length||v.revisionIndexSha256!==digest(C(v.revisionRows)))throw Error("OBSERVER_LEGACY_COVERAGE_INDEX");
    ni++;x.indexes.add(v.revisionIndexSha256);x.index=v.revisionRows;
   }else{
    if(v.kind!=="WORKSPACE_LEGACY_RETAINED_REVISION_COMPONENT_V1"||v.sourceVersion!==version||v.revisionId!==e.revision.id||v.archiveId!==e.archive.id||v.archiveVersion!==e.archive.version||v.bytes!==e.revision.bytes||v.sha256!==e.revision.sha256||!H(v.revisionIndexSha256)||v.retainedRevisionBytesVerified!==true)throw Error("OBSERVER_LEGACY_COVERAGE_REVISION");
    nt++;x.indexes.add(v.revisionIndexSha256);const sig=C([e.archive,v.sha256,v.bytes]),previous=x.retained.get(v.revisionId);if(previous!==undefined&&previous!==sig)x.drift=true;x.retained.set(v.revisionId,sig);
   }
  }
  if(nr!==z.currentRawPairs||ni!==z.revisionIndexes||nt!==z.retainedRevisionComponents)throw Error("OBSERVER_LEGACY_COVERAGE_SUMMARY");
 }
 let raw=0,index=0,retained=0,linkedRetained=0;const missing=[],drift=[],failed=[],missingIndex=[],missingRevisionBytes=[],missingBinaryRaw=[],nativeHistory=[],unknownRepresentation=[];
 for(const k of [...ids].sort()){
  const x=sources.get(k);
  if(!x){missing.push(k);missingIndex.push(k);unknownRepresentation.push(k);continue;}
  if(x.versions.size>1||x.indexes.size>1||x.mimes.size>1||x.index&&[...x.retained].some(([q,sig])=>!legacyRetainedIndexRowMatches(x.index,q,[...x.mimes][0],JSON.parse(sig)[2])))x.drift=true;
  if(x.failed)failed.push(k);
  if(x.drift){drift.push(k);missingIndex.push(k);unknownRepresentation.push(k);continue;}
  const mime=x.mimes.size===1?[...x.mimes][0]:null;if(!mime)unknownRepresentation.push(k);else if(mime.startsWith("application/vnd.google-apps."))nativeHistory.push(k);else if(x.raw===null)missingBinaryRaw.push(k);
  if(x.raw!==null)raw++;
  retained+=x.retained.size;
  if(x.index){index++;linkedRetained+=x.retained.size;const absent=x.index.filter(v=>!x.retained.has(v.id)).map(v=>v.id);if(absent.length)missingRevisionBytes.push({sourceId:k,revisionIds:absent});}
  else missingIndex.push(k);
  if(x.raw===null&&!x.index&&!x.retained.size)missing.push(k);
 }
 if(census.holds.length)holds.add("LEGACY_CENSUS_UNRESOLVED");
 if(missing.length)holds.add("LEGACY_ORIGINAL_COVERAGE_INCOMPLETE");
 if(missingIndex.length)holds.add("LEGACY_REVISION_INDEX_COVERAGE_INCOMPLETE");
 if(missingRevisionBytes.length)holds.add("LEGACY_VISIBLE_REVISION_BYTES_INCOMPLETE");
 if(missingBinaryRaw.length)holds.add("LEGACY_BINARY_RAW_PAIR_COVERAGE_INCOMPLETE");if(nativeHistory.length)holds.add("LEGACY_NATIVE_HISTORY_CONTENT_REQUIRED");if(unknownRepresentation.length)holds.add("LEGACY_REPRESENTATION_UNCLASSIFIED");
 if(drift.length)holds.add("LEGACY_CROSS_BATCH_DRIFT");
 if(failed.length)holds.add("LEGACY_COMPONENT_REVIEW_REQUIRED");
 return {known:ids.size,batchCount:batches.length,batchSeals,uniqueCurrentRawPairs:raw,uniqueRevisionIndexes:index,uniqueRetainedRevisionComponents:retained,indexLinkedRetainedRevisionComponents:linkedRetained,unobservedSourceIds:missing,driftSourceIds:drift,failedSourceIds:failed,missingRevisionIndexSourceIds:missingIndex,missingVisibleRevisionBytes:missingRevisionBytes,missingBinaryRawPairSourceIds:missingBinaryRaw,nativeHistoryRequiredSourceIds:nativeHistory,unclassifiedRepresentationSourceIds:unknownRepresentation,holds:[...holds].sort(),receiptIntegrityOnly:true,originalVersionHistoryVerified:false,pendingUnpreserved:null,gatePassed:false,releaseAuthorized:false};
}

async function collectLegacyCoverageReview(scope,io){
 const {seal,...b}=scope||{},a=b.anchor,r=b.registry;
 if(Object.keys(b).sort().join(",")!=="anchor,journals,kind,ownerApproved,registry,schema"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_COVERAGE_SCOPE_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||!id(r?.writerId)||!Array.isArray(b.journals)||!b.journals.length||b.journals.length>256||b.journals.some(j=>!j||Object.keys(j).sort().join(",")!=="directory,resultSeal,reviewPath,scopeSeal"||![j.directory,j.reviewPath].every(p=>typeof p==="string"&&path.isAbsolute(p))||!sha256(j.resultSeal)||!sha256(j.scopeSeal))||new Set(b.journals.map(j=>j.resultSeal)).size!==b.journals.length)throw Error("OBSERVER_LEGACY_COVERAGE_SCOPE");
 const old=validateLegacyPreservationReview(a,r);if(a.observations.length)throw Error("OBSERVER_LEGACY_COVERAGE_SCOPE");
 const start=io.now(),pin=C(scope),token=io.token(),current=()=>io.current()===true&&C(scope)===pin&&io.token()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000;
 const check=()=>{if(!current())throw Error("OBSERVER_LEGACY_COVERAGE_REVOKED");};check();
 const transport={now:io.now,current,token:io.token,fetch:io.fetch};
 const first=await observePrivateDriveObject(a.state,transport,{kind:"RAW"}),state=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(first.bytes))),census=legacyCensusSnapshot(legacyCensusCore(S,{digest},a.state.kind,state));
 if(census.stateSha256!==old.stoppedStateSha256||a.state.kind==="V3"&&state.controlFolder!==a.state.parentId)throw Error("OBSERVER_LEGACY_COVERAGE_STATE");
 const batches=[],fences=[];
 for(const j of b.journals){
  check();const entry=io.readJournal(j);
  if(entry.scope.seal!==j.scopeSeal||entry.result.seal!==j.resultSeal||entry.scope.registry.seal!==r.seal||!entry.current(true))throw Error("OBSERVER_LEGACY_COVERAGE_JOURNAL");
  const i=r.legacy.findIndex(x=>x.writerId===a.writerId),s=entry.scope.legacyStateReviews.find(x=>x.writerId===a.writerId),by=new Map(entry.rows.map(x=>[x.name,x.value])),prefix="LEGACY_"+i+"_";
  if(!s||!by.has(prefix+"SUMMARY")||by.get(prefix+"SUMMARY").status==="COMPONENT_HOLD")throw Error("OBSERVER_LEGACY_COVERAGE_JOURNAL");
  batches.push({scope:s,summary:by.get(prefix+"SUMMARY"),records:[by.get(prefix+"STATE"),...s.observations.map((_,n)=>by.get(prefix+"OBJECT_"+String(n).padStart(3,"0")))]});fences.push(entry.current);
 }
 const coverage=mergeLegacyPreservationBatches(r,a,census,batches);
 const last=await observePrivateDriveObject(a.state,transport,{kind:"RAW"});check();
 if(C(first.after)!==C(last.before)||first.ancestrySha256!==last.ancestrySha256||!Buffer.from(first.bytes).equals(Buffer.from(last.bytes))||fences.some(f=>!f(true)))throw Error("OBSERVER_LEGACY_COVERAGE_CHANGED");
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_COVERAGE_REVIEW_V1",scopeSeal:seal,registrySeal:r.seal,writerId:a.writerId,stateSha256:census.stateSha256,censusSha256:legacyCensusDigest(census),checkpointStable:true,providerHistoryReobserved:false,livePointerVerified:false,pausedVerified:false,startedAt:start,observedAt:io.now(),...coverage};
 return {...result,seal:digest(C(result))};
}

// One approved plan produces bounded private review batches; no repeated
// W4 RPC, no provider mutation, no automatic deletion or failed-batch retry.
function legacyPreservationBatchPlan(plan){
 const {seal,...b}=plan||{},a=b.anchor,r=b.registry,sign=x=>({...x,seal:digest(C(x))});
 if(Object.keys(b).sort().join(",")!=="anchor,kind,observations,ownerApproved,registry,schema"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||!id(r?.writerId)||!Array.isArray(b.observations)||b.observations.length<1||b.observations.length>32768)throw Error("OBSERVER_LEGACY_BATCH_PLAN");
 validateLegacyPreservationReview(a,r);if(a.observations.length)throw Error("OBSERVER_LEGACY_BATCH_PLAN");
 const seen=new Set(),censusPins=new Set(),{seal:ignored,...base}=a,scopes=[];
 for(const e of b.observations){
  const key=C([e?.kind,e?.witness?.sourceId??e?.source?.id??null,e?.revision?.id??null]);if(seen.has(key))throw Error("OBSERVER_LEGACY_BATCH_DUPLICATE");seen.add(key);censusPins.add(e?.censusSha256);
 }
 if(censusPins.size!==1)throw Error("OBSERVER_LEGACY_BATCH_CENSUS");
 for(let i=0;i<b.observations.length;i+=128){const s=sign({...base,observations:b.observations.slice(i,i+128)});validateLegacyPreservationReview(s,r);scopes.push(s);}
 return scopes;
}
function legacyBatchDirectory(root){
 const full=path.resolve(root),st=fs.lstatSync(full),real=fs.realpathSync(full),repo=fs.realpathSync(path.join(__dirname,"../.."));
 if(!st.isDirectory()||st.isSymbolicLink()||process.platform!=="win32"&&(st.mode&0o077)!==0||real===repo||real.startsWith(repo+path.sep))throw Error("OBSERVER_LEGACY_BATCH_PRIVATE_DIR");
 return real;
}
function legacyBatchName(i){return "BATCH_"+String(i).padStart(4,"0");}
function readLegacyBatchJournal(dir,scope,allowPartial=false){
 const real=legacyBatchDirectory(dir),names=["STATE.json",...scope.observations.map((_,i)=>"OBJECT_"+String(i).padStart(3,"0")+".json"),"summary.json"],files=new Map(),listed=fs.readdirSync(real).sort(),partial=!listed.includes("summary.json"),expected=partial?names.slice(0,listed.length):names;
 if(partial&&!allowPartial||C(listed)!==C(expected.slice().sort()))throw Error("OBSERVER_LEGACY_BATCH_PREFIX");
 const stamp=x=>C([String(x.dev),String(x.ino),String(x.size),String(x.mtimeNs),String(x.ctimeNs),String(x.mode),String(x.nlink)]),stamps=new Map();
 const read=n=>{const p=path.join(real,n),st=fs.lstatSync(p,{bigint:true});if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1n||st.size<1n||st.size>24n*1024n*1024n||process.platform!=="win32"&&(st.mode&0o077n)!==0n)throw Error("OBSERVER_LEGACY_BATCH_PRIVATE_FILE");const raw=fs.readFileSync(p,"utf8");files.set(n,raw);stamps.set(n,stamp(st));return JSON.parse(raw);};
 const records=(partial?expected:names.slice(0,-1)).map(read),summary=partial?null:read("summary.json");
 const current=(exact=true,allowAppend=false)=>{try{const present=fs.readdirSync(real).sort(),wanted=allowAppend?names.slice(0,present.length).sort():expected.slice().sort();return legacyBatchDirectory(dir)===real&&present.length>=expected.length&&C(present)===C(wanted)&&[...files].every(([n,raw])=>{const p=path.join(real,n),st=fs.lstatSync(p,{bigint:true});return st.isFile()&&!st.isSymbolicLink()&&st.nlink===1n&&(process.platform==="win32"||(st.mode&0o077n)===0n)&&stamp(st)===stamps.get(n)&&(!exact||fs.readFileSync(p,"utf8")===raw);});}catch(_){return false;}};
 if(!current(true))throw Error("OBSERVER_LEGACY_BATCH_CHANGED");
 return {scope,summary,records,current,partial};
}
async function readLegacyBatchAnchor(plan,io){
 const a=plan.anchor,old=validateLegacyPreservationReview(a,plan.registry),input=await observePrivateDriveObject(a.state,io,{kind:"RAW"}),state=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(input.bytes))),census=legacyCensusSnapshot(legacyCensusCore(S,{digest},a.state.kind,state));
 const digestOnce=legacyCensusDigest(census);
 if(census.stateSha256!==old.stoppedStateSha256||a.state.kind==="V3"&&state.controlFolder!==a.state.parentId||plan.observations.some(e=>e.censusSha256!==digestOnce||!legacyCensusHas(census,e.witness?.sourceId??e.source?.id)||legacyCensusHas(census,e.witness?.backupId??e.archive?.id)))throw Error("OBSERVER_LEGACY_BATCH_CENSUS");
 return {input,census};
}

async function runLegacyBatchPlan(inputPlan,dir,io,limit=1,observeOnly=false){
 const inputPin=C(inputPlan),plan=JSON.parse(inputPin),scopes=legacyPreservationBatchPlan(plan),real=legacyBatchDirectory(dir),names=scopes.map((_,i)=>legacyBatchName(i)),start=io.now(),token=io.token(),current=()=>io.current()===true&&io.token()===token&&legacyBatchDirectory(dir)===real&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current())throw Error("OBSERVER_LEGACY_BATCH_REVOKED");},transport={...io,current},providerStop=e=>e?.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP";
 if(!Number.isSafeInteger(limit)||limit<1||limit>8||typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_BATCH_LIMIT");check();
 let before=null,after=null,stopped=false,blocked=false,prior=null;
 const by=new Map(),partial=new Map(),processed=[],present=new Set(fs.readdirSync(real));
 for(const n of present)if(!names.includes(n))throw Error("OBSERVER_LEGACY_BATCH_UNKNOWN_ENTRY");
 // Every prior file is read and fenced before any new source observation.
 for(const [i,n] of names.entries()){
  check();if(!present.has(n))continue;const p=path.join(real,n);
  if(legacyBatchDirectory(p)!==p)throw Error("OBSERVER_LEGACY_BATCH_CHANGED");
  const v=readLegacyBatchJournal(p,scopes[i],true);(v.partial?partial:by).set(i,v);
 }
 const values=()=>[...by.keys()].sort((a,b)=>a-b).map(i=>by.get(i));
 try{before=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 if(before){
  prior=by.size?mergeLegacyPreservationBatches(plan.registry,plan.anchor,before.census,values()):null;
  blocked=!!prior?.holds.some(h=>["LEGACY_BATCH_CHECKPOINT_CHANGED","LEGACY_CROSS_BATCH_DRIFT","LEGACY_COMPONENT_REVIEW_REQUIRED"].includes(h));
  for(const [i,v] of partial){const q=validateLegacyPreservationPrefix(scopes[i],plan.registry,before.census,v.records);if(q.reviewRequired)blocked=true;}
  for(const [i,n] of names.entries()){
   check();if(by.has(i))continue;
   if(observeOnly||blocked||stopped||processed.length>=limit||processed.some(x=>x.stop))continue;
   if(C(inputPlan)!==inputPin||values().some(v=>!v.current(false))||[...partial.values()].some(v=>!v.current(false)))throw Error("OBSERVER_LEGACY_BATCH_CHANGED");
   const p=path.join(real,n),old=partial.get(i);
   if(!old){fs.mkdirSync(p,{mode:0o700});present.add(n);}
   const guard=()=>{check();if(legacyBatchDirectory(p)!==p||old&&!old.current(false,true))throw Error("OBSERVER_LEGACY_BATCH_CHANGED");};
   try{
    const summary=await collectLegacyPreservationReview(scopes[i],plan.registry,{...transport,priorRecords:old?.records||[],record:(name,value)=>{guard();exclusiveRemoteFile(path.join(p,name+".json"),value);if(process.platform!=="win32"){const fd=fs.openSync(p,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}});
    guard();exclusiveRemoteFile(path.join(p,"summary.json"),summary);
    if(process.platform!=="win32"){for(const d of [p,real]){const fd=fs.openSync(d,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}
    const v=readLegacyBatchJournal(p,scopes[i]);partial.delete(i);by.set(i,v);
    const one=mergeLegacyPreservationBatches(plan.registry,plan.anchor,before.census,[v]);
    processed.push({name:n,stop:!summary.checkpointStable||one.holds.some(h=>["LEGACY_BATCH_CHECKPOINT_CHANGED","LEGACY_CROSS_BATCH_DRIFT","LEGACY_COMPONENT_REVIEW_REQUIRED"].includes(h))||summary.holds.includes("REVISION_INDEX_CROSS_READBACK_CHANGED")});
   }catch(e){guard();if(!providerStop(e))throw e;const v=readLegacyBatchJournal(p,scopes[i],true);if(!v.partial)throw Error("OBSERVER_LEGACY_BATCH_CHANGED");validateLegacyPreservationPrefix(scopes[i],plan.registry,before.census,v.records);partial.set(i,v);stopped=true;}
  }
  if(!stopped)try{after=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 }
 check();const batches=values(),incomplete=[...partial.keys()].sort((a,b)=>a-b).map(i=>names[i]),missing=names.filter(n=>!present.has(n));
 if(C(inputPlan)!==inputPin||!stopped&&(!before||!after||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes)))||batches.some(v=>!v.current(true))||[...partial.values()].some(v=>!v.current(true))||C(fs.readdirSync(real).sort())!==C([...present].sort()))throw Error("OBSERVER_LEGACY_BATCH_CHANGED");
 const coverage=!stopped&&batches.length?(processed.length===0?prior:mergeLegacyPreservationBatches(plan.registry,plan.anchor,before.census,batches)):null,holds=new Set(coverage?.holds??["LEGACY_ORIGINAL_COVERAGE_INCOMPLETE","LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED"]);
 if(missing.length)holds.add("LEGACY_BATCHES_PENDING");if(incomplete.length)holds.add("LEGACY_BATCH_JOURNAL_INCOMPLETE");if(blocked)holds.add("LEGACY_PRIOR_BATCH_REVIEW_REQUIRED");if(stopped){holds.add("LEGACY_BATCH_PROVIDER_STOP");holds.add("LEGACY_BATCH_CHECKPOINT_RECHECK_REQUIRED");}
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_COVERAGE_REVIEW_V1",scopeSeal:plan.seal,registrySeal:plan.registry.seal,writerId:plan.anchor.writerId,stateSha256:before?.census.stateSha256??null,censusSha256:before?legacyCensusDigest(before.census):null,known:before?.census.objects.length??null,plannedBatches:scopes.length,completedBatches:batches.length,processedBatches:processed,missingBatches:missing,incompleteBatches:incomplete,coverage,holds:[...holds].sort(),startedAt:start,observedAt:io.now(),checkpointStable:!stopped,providerStopped:stopped,providerHistoryReobserved:false,receiptIntegrityOnly:true,livePointerVerified:false,pausedVerified:false,pendingUnpreserved:null,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...result,seal:digest(C(result))};
}

// Exact checkpoint source IDs, not names, are the locator authority.
 // Metadata-only discovery prepares the existing read-only revision-index
 // tasks. A backup pair or retained revision needs independent provenance;
 // never guess a backup or upgrade metadata into content preservation.
// The completed locator result is directly consumable by the preservation
// runner: do not ask the owner to extract or edit thousands of task IDs.
// A completed private RAW capture journal is a source of candidate read
// scopes, never evidence of present bytes or a live script pointer. Read
// its actual immutable manifest and all sixteen shards exactly once.
function legacyCaptureWitnessScope(scope){
 const {seal,...b}=scope||{},r=b.registry,a=b.anchor,p=b.capturePlan,h=b.captureHead,t=p?.binding,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(",");
 if(!keys(b,"anchor,captureHead,capturePlan,kind,ownerApproved,registry,schema")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_SCOPE_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||!id(r?.writerId)||!keys(h,"id,sha256")||!id(h.id)||!sha256(h.sha256))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_SCOPE");
 validateLegacyPreservationReview(a,r);if(a.observations.length)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_SCOPE");
 const {seal:ps,...pb}=p||{};
 if(!keys(pb,"binding,censusSha256,kind,ownerApproved,schema,sourceParentIds")||pb.schema!==1||pb.kind!=="WORKSPACE_LEGACY_CAPTURE_V1"||pb.ownerApproved!==true||!sha256(ps)||digest(C(pb))!==ps||!sha256(p.censusSha256)||!t||t.writerId!==r.writerId||t.scope!=="PRIVATE_ISOLATED"||t.approved!==true||![t.rootId,t.folderId,t.journalFolderId].every(id)||new Set([t.rootId,t.folderId,t.journalFolderId,a.state.id,h.id]).size!==5||[t.folderId,t.journalFolderId].includes(a.state.parentId)||!Number.isSafeInteger(t.maxBytes)||t.maxBytes<1||t.maxBytes>20*1024*1024||!Array.isArray(p.sourceParentIds)||p.sourceParentIds.length>100000||new Set(p.sourceParentIds).size!==p.sourceParentIds.length||p.sourceParentIds.some(k=>!id(k)||[t.folderId,t.journalFolderId,h.id].includes(k)))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_PLAN");
 return scope;
}
async function observeLegacyCaptureWitnessPlan(scope,io){
 legacyCaptureWitnessScope(scope);
 const {registry,anchor,capturePlan:p,captureHead:h}=scope,t=p.binding,start=io.now(),token=io.token(),pin=C(scope),current=()=>io.current()===true&&io.token()===token&&C(scope)===pin&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current())throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_REVOKED");};
 if(typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_SCOPE");check();
 const transport={...io,current},base={registry,anchor,observations:[]},before=await readLegacyBatchAnchor(base,transport),census=before.census,hash=legacyCensusDigest(census),items=census.objects,ids=new Set(items.map(x=>x.id)),parents=new Set(p.sourceParentIds),storageScope="v6_legacy_capture_"+p.seal,blocked=new Set([t.rootId,t.folderId,t.journalFolderId,anchor.state.id,anchor.state.parentId]);
 if(before.input.rootId!==t.rootId||hash!==p.censusSha256||items.length>100000||ids.size!==items.length||items.some(x=>blocked.has(x.id)&&x.id!==anchor.state.parentId||!Array.isArray(x.recordedVersions)))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_CENSUS");
 const reader=createW4PrivateJournalReader({myDriveId:t.rootId,journalFolderId:t.journalFolderId,requireDirectParent:true},t.writerId,io,current,17,[storageScope]),ref=x=>{if(!x||C(Object.keys(x).sort())!==C(["id","sha256"])||!id(x.id)||!sha256(x.sha256)||blocked.has(x.id)||ids.has(x.id)||parents.has(x.id))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_REF");return {...x,storageScope};};
 const manifest=await reader.read(ref(h));check();
 if(manifest?.schema!==1||manifest.scope!==storageScope||!Number.isSafeInteger(manifest.revision)||!Array.isArray(manifest.shards)||manifest.shards.length!==16||new Set([h.id,...manifest.shards.map(x=>x?.id)]).size!==17||manifest.header?.planSeal!==p.seal||manifest.header.total!==items.length||manifest.header.cursor!==items.length||!Number.isSafeInteger(manifest.header.captured)||!Number.isSafeInteger(manifest.header.held)||manifest.header.captured<0||manifest.header.held<0||manifest.header.captured+manifest.header.held!==items.length)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_INCOMPLETE");
 for(const x of manifest.shards)await reader.read(ref(x));
 const snap=S.build({...reader.storage,digest,head:k=>k===storageScope?h:null},storageScope).load(),z=snap?.state;
 if(!z||z.schema!==1||z.planSeal!==p.seal||z.total!==items.length||z.cursor!==items.length||Object.keys(z.rows).length!==items.length||Object.keys(z.receipts).length)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_JOURNAL");
 const tasks=[],held=[],history=[],backups=new Set(),transfers=new Set(),keys=new Set(),ver=x=>typeof x==="string"&&/^\d{1,40}$/.test(x);
 for(const [i,item] of items.entries()){
  const k=digest(C([p.seal,i,item.id])),row=z.rows[k];if(keys.has(k)||!row||row.index!==i||row.itemPin!==digest(C(item))||!["CAPTURED","HOLD"].includes(row.phase))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_ROW");keys.add(k);
  if(row.phase==="HOLD"){if(typeof row.reason!=="string"||!row.reason||row.reason.length>128)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_ROW");held.push({sourceId:item.id,reason:row.reason});continue;}
  const w=row.witness,q=row.pin;
  if(!w||C(Object.keys(w).sort())!=="[\"backupId\",\"backupParentId\",\"backupVersion\",\"bytes\",\"mime\",\"sha256\",\"sourceId\",\"sourceParentId\",\"sourceVersion\"]"||!q||w.sourceId!==item.id||q.sourceId!==item.id||w.sourceVersion!==q.sourceVersion||w.sourceParentId!==q.sourceParentId||!parents.has(w.sourceParentId)||w.backupParentId!==t.folderId||![w.sourceId,w.sourceParentId,w.backupId,w.backupParentId].every(id)||new Set([w.sourceId,w.sourceParentId,w.backupId,w.backupParentId]).size!==4||!ver(w.sourceVersion)||!ver(w.backupVersion)||ids.has(w.backupId)||blocked.has(w.backupId)||parents.has(w.backupId)||backups.has(w.backupId)||!sha256(row.transferKey)||transfers.has(row.transferKey)||!sha256(q.metadataSha256)||!sha256(w.sha256)||w.mime!==q.mime||typeof w.mime!=="string"||!w.mime||w.mime.length>255||w.mime.startsWith("application/vnd.google-apps.")||!Number.isSafeInteger(w.bytes)||w.bytes<0||w.bytes>t.maxBytes||String(w.bytes)!==q.size||row.originalHistoryVerified!==false||C(row.historicalVersionsUnverified)!==C(item.recordedVersions.filter(v=>v!==w.sourceVersion)))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_ROW");
  backups.add(w.backupId);transfers.add(row.transferKey);if(row.historicalVersionsUnverified.length)history.push(item.id);
  const b={schema:1,kind:"WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1",ownerApproved:true,writerId:anchor.writerId,censusSha256:hash,witness:w};tasks.push({...b,seal:digest(C(b))});
 }
 if(tasks.length!==z.captured||held.length!==z.held)throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_COUNTS");
 const objects=await reader.finish(),after=await readLegacyBatchAnchor(base,transport);check();
 if(objects.length!==17||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes)))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_CHANGED");
 const b={schema:1,kind:"WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1",ownerApproved:true,registry,anchor,observations:tasks},batchPlan=tasks.length&&tasks.length<=32768?{...b,seal:digest(C(b))}:null;
 if(batchPlan)legacyPreservationBatchPlan(batchPlan);
 const holds=["LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_RAW_PAIR_INDEPENDENT_READBACK_REQUIRED"];if(held.length)holds.push("LEGACY_CAPTURE_SOURCE_HOLDS");if(history.length)holds.push("LEGACY_RECORDED_VERSION_LINEAGE_REVIEW");if(tasks.length>32768)holds.push("LEGACY_CAPTURE_WITNESS_PLAN_CAPACITY_REVIEW");if(census.holds.length)holds.push("LEGACY_CENSUS_UNRESOLVED");
 const out={schema:1,kind:"WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1",scopeSeal:scope.seal,registrySeal:registry.seal,writerId:anchor.writerId,stateSha256:census.stateSha256,censusSha256:hash,capturePlanSeal:p.seal,captureHeadSha256:h.sha256,captureObjectsSha256:digest(C(objects)),captureObjects:objects.length,known:items.length,locatedRawTasks:tasks.length,held,historyReviewSourceIds:history,batchPlan,holds,startedAt:start,observedAt:io.now(),checkpointStable:true,captureJournalReconstructed:true,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};return {...out,seal:digest(C(out))};
}


// Locate retained binary revisions using only the already-approved RAW
// capture witnesses. The archive bytes supply SHA256 and a search MD5;
// matching size/MD5 is a candidate, not revision content verification.
// Never create retention or archives, guess IDs, or download source revisions.

// Independent legacy-native archive readback. The completed capture
// journal selects a fixed census row and the existing native journals
// select every archive object. No caller-supplied object list, source
// content read, export URL, mutation, or live pointer claim.
function legacyNativeArchiveScope(scope){
 const {seal,...b}=scope||{},p=b.capturePlan,a=b.anchor,r=b.registry,n=p?.bindings?.native,e=p?.bindings?.evidence,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),ref=h=>keys(h,"id,sha256")&&id(h.id)&&sha256(h.sha256);
 if(!keys(b,"schema,kind,ownerApproved,registry,anchor,capturePlan,captureHead,copyHead,evidenceHead,ordinal")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_SCOPE_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||!id(r?.writerId)||![b.captureHead,b.copyHead,b.evidenceHead].every(ref)||!Number.isSafeInteger(b.ordinal)||b.ordinal<0)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_SCOPE");
 validateLegacyPreservationReview(a,r);
 const {seal:ps,...pb}=p||{},binding=x=>x?.writerId===r.writerId&&x.scope==="PRIVATE_ISOLATED"&&x.approved===true&&x.allowInitialize===false&&[x.rootId,x.folderId,x.journalFolderId].every(id)&&Number.isSafeInteger(x.maxBytes)&&x.maxBytes>=1&&x.maxBytes<=8*1024*1024;
 if(a.observations.length||!keys(pb,"schema,kind,ownerApproved,bindings,censusSha256,sourceParentIds")||pb.schema!==1||pb.kind!=="WORKSPACE_LEGACY_NATIVE_CAPTURE_V1"||pb.ownerApproved!==true||!sha256(ps)||digest(C(pb))!==ps||!sha256(p.censusSha256)||!keys(p.bindings,"native,evidence")||!binding(n)||!binding(e)||n.rootId!==e.rootId||!Array.isArray(p.sourceParentIds)||p.sourceParentIds.length>100000||new Set(p.sourceParentIds).size!==p.sourceParentIds.length)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_PLAN");
 const deny=[n.rootId,n.folderId,n.journalFolderId,e.folderId,e.journalFolderId,a.state.id,b.captureHead.id,b.copyHead.id,b.evidenceHead.id];
 if(new Set(deny).size!==deny.length||deny.includes(a.state.parentId)||p.sourceParentIds.some(k=>!id(k)||deny.includes(k)))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_PLAN");
 return {plan:p,native:n,evidence:e,deny:new Set(deny)};
}
// Rebuild the exact original capture task sequence using the shared
// provider task planner. Verify the archived source structure and all
// captured object bytes, not just their stored summary counts.
async function verifyLegacyNativeArchiveRow(item,index,row,plan,core,io){
 const n=plan.bindings.native,e=plan.bindings.evidence,p=row?.pin,ver=x=>typeof x==="string"&&/^\d{1,40}$/.test(x),DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 if(!row||row.index!==index||row.itemPin!==digest(C(item))||!["CAPTURED","HOLD","NON_NATIVE"].includes(row.phase))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_ROW");
 if(row.phase!=="CAPTURED"){
  if(row.phase==="HOLD"&&(typeof row.reason!=="string"||!row.reason||row.reason.length>128))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_ROW");
  return {sourceId:item.id,status:row.phase==="HOLD"?"CAPTURE_HELD":"NON_NATIVE_CAPTURE_CLASSIFICATION",reason:row.phase==="HOLD"?row.reason:null};
 }
 if(!p||p.sourceId!==item.id||!ver(p.sourceVersion)||!plan.sourceParentIds.includes(p.sourceParentId)||!sha256(p.metadataSha256)||!row.copy||!id(row.copy.objectId)||!ver(row.copy.version)||![row.copy.structureSha256,row.structurePin,row.indexPin,row.taskPin,row.chainSha256].every(sha256)||row.originalHistoryVerified!==false||row.providerHistoryMayBeIncomplete!==true||row.originalUploadsUnverified!==true||C(row.recordedVersionsUnmapped)!==C(item.recordedVersions))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_ROW");
 const nk=digest(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,p.sourceId,p.sourceVersion])),ek=(kind,k="")=>core.key(digest,e,p.sourceId,p.sourceVersion,kind,k),[nr]=await io.copyRows([nk]),[structure,ri]=await io.evidenceRows([ek("STRUCTURE"),ek("REVISION_INDEX")]);io.check();
 if(!nr||nr.key!==nk||nr.phase!=="COPY_OBSERVED"||nr.sourceId!==p.sourceId||nr.sourceVersion!==p.sourceVersion||nr.objectId!==row.copy.objectId||nr.copyVersion!==row.copy.version||nr.sha256!==row.copy.structureSha256||nr.name!=="V6_NATIVE_"+nk||!structure||!ri||digest(C(structure))!==row.structurePin||digest(C(ri))!==row.indexPin)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_CHAIN");
 const tasks=core.taskPlan(digest,e,{sourceId:p.sourceId,captureImages:true,captureRevisionExports:true},p.sourceVersion,structure,ri);
 if(tasks.length!==row.nextTask||digest(C(tasks))!==row.taskPin||tasks.length<3||tasks.length>1024||ri.summary?.apiPagesComplete!==true||ri.summary?.providerHistoryMayBeIncomplete!==true||!Array.isArray(ri.summary.revisionIds))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_TASKS");
 const copied=await io.readCopy(nr,n);io.check();
 if(copied?.documentId!==nr.objectId||core.inspect(copied,digest).sha256!==nr.sha256)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_COPY");
 let chain=digest(C([digest(C([])),"COPY",row.copy])),images=0,revisions=0,bytes=0,originalUploadReview=false;const archiveIds=new Set([nr.objectId]),json=b=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b)));
 // Read the already-derived evidence rows in one journal query; do not
 // follow any source contentUri or revision export URL from those rows.
 const receipts=await io.evidenceRows(tasks.slice(1).map(t=>t.key));io.check();
 for(const [i,t] of tasks.slice(1).entries()){
  const r=receipts[i],itemKey=t.locator||t.revisionId||"",mime=t.kind==="STRUCTURE"||t.kind==="REVISION_INDEX"?"application/json":t.kind==="REVISION_DOCX"?DOCX:r?.mime;
  if(!r||r.phase!=="VERIFIED"||r.key!==t.key||r.sourceId!==p.sourceId||r.sourceVersion!==p.sourceVersion||r.kind!==t.kind||r.item!==itemKey||r.name!=="V6_EVIDENCE_"+t.key||!id(r.objectId)||archiveIds.has(r.objectId)||!ver(r.copyVersion)||!sha256(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>e.maxBytes||r.mime!==mime||t.kind==="IMAGE"&&!["image/png","image/jpeg","image/gif","image/webp"].includes(mime))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_EVIDENCE");
  if(t.kind==="STRUCTURE"&&C(r)!==C(structure)||t.kind==="REVISION_INDEX"&&C(r)!==C(ri))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_CHAIN");
  archiveIds.add(r.objectId);const raw=await io.readBinary(r,e);io.check();
  if(!Array.isArray(raw)||raw.length!==r.bytes||crypto.createHash("sha256").update(Buffer.from(raw)).digest("hex")!==r.sha256)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_BYTES");
  bytes+=raw.length;
  if(t.kind==="STRUCTURE"){
   const doc=json(raw),v=core.plan(doc,true),st=core.inspect(doc,digest);
   if(doc.documentId!==item.id||doc.revisionId!==r.summary?.docsRevision||st.sha256!==nr.sha256||r.summary?.structureSha256!==nr.sha256||C(v.images.map(x=>x.locator))!==C(r.summary.imageLocators)||C(v.unresolved)!==C(r.summary.unresolved))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_STRUCTURE");
   originalUploadReview=st.attachmentReviewRequired||v.images.length>0||v.unresolved.length>0;
  }else if(t.kind==="REVISION_INDEX"){
   const v=json(raw);
   if(v.sourceId!==item.id||v.sourceVersion!==p.sourceVersion||v.providerHistoryMayBeIncomplete!==true||!Array.isArray(v.revisions)||C(v.revisions.map(x=>x.id))!==C(ri.summary.revisionIds))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_INDEX");
  }else if(t.kind==="IMAGE"){
   if(r.summary?.representation!=="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"||r.summary.locator!==t.locator||r.summary.structureSha256!==nr.sha256||r.summary.docsRevision!==structure.summary.docsRevision)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_IMAGE");images++;
  }else if(t.kind==="REVISION_DOCX"){
   if(r.summary?.representation!=="REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY"||r.summary.revisionId!==t.revisionId||r.summary.binaryDiagnostic?.crcVerified!==true)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_REVISION");revisions++;
  }
  chain=digest(C([chain,t.kind,digest(C(r))]));
 }
 if(chain!==row.chainSha256||images!==row.renderedImages||revisions!==row.revisionExports)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_CHAIN");
 return {sourceId:item.id,status:"CAPTURED_ARCHIVE_BYTES_VERIFIED",sourceVersion:p.sourceVersion,copyStructureSha256:nr.sha256,archiveObjects:archiveIds.size,archiveBytes:bytes,listedRevisionExports:revisions,renderedImages:images,originalUploadReview,chainSha256:chain,recordedVersionsUnmapped:item.recordedVersions.slice(),fullProviderHistoryVerified:false,originalUploadBytesVerified:false};
}
async function observeLegacyNativeArchivePage(scope,io){
 const input=C(scope),snapshot=JSON.parse(input),v=legacyNativeArchiveScope(snapshot),{registry,anchor,captureHead,copyHead,evidenceHead,ordinal}=snapshot,p=v.plan,n=v.native,e=v.evidence,start=io.now(),token=io.token(),current=()=>io.current()===true&&io.token()===token&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current())throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_REVOKED");};
 if(typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_SCOPE");check();
 const transport={...io,current},base={registry,anchor,observations:[]},before=await readLegacyBatchAnchor(base,transport),census=before.census,items=census.objects,hash=legacyCensusDigest(census),ids=new Set(items.map(x=>x.id)),parents=new Set(p.sourceParentIds),total=Math.ceil(items.length/8);
 if(before.input.rootId!==n.rootId||hash!==p.censusSha256||items.length>100000||ids.size!==items.length||ordinal>=total||items.some(x=>v.deny.has(x.id)||!Array.isArray(x.recordedVersions)))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_CENSUS");
 const used=new Set([...v.deny,...ids,...parents,anchor.state.parentId]),captureScope="v6_legacy_native_"+p.seal,core=w4NativeCore(),reserve=k=>{if(!id(k)||used.has(k))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_COLLISION");used.add(k);};
 async function journal(binding,head,name,expectedBinding=null){
  const j=createW4PrivateJournalReader({myDriveId:binding.rootId,journalFolderId:binding.journalFolderId,requireDirectParent:true},binding.writerId,io,current,17,[name]),ref=x=>{if(!x||C(Object.keys(x).sort())!==C(["id","sha256"])||!id(x.id)||!sha256(x.sha256))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_REF");return {...x,storageScope:name};},manifest=await j.read(ref(head));
  if(manifest?.schema!==1||manifest.scope!==name||!Number.isSafeInteger(manifest.revision)||!Array.isArray(manifest.shards)||manifest.shards.length!==16||new Set([head.id,...manifest.shards.map(x=>x?.id)]).size!==17||!manifest.header||expectedBinding!==null&&manifest.header.binding!==expectedBinding)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_MANIFEST");
  for(const x of manifest.shards){ref(x);reserve(x.id);}
  const store=S.build({...j.storage,digest,head:k=>k===name?head:null},name);
  return {manifest,j,async rows(keys){check();if(!Array.isArray(keys)||keys.length>1024||new Set(keys).size!==keys.length||keys.some(k=>!sha256(k)))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_KEYS");for(const bucket of new Set(keys.map(w4QueueHistoryCore.bucket)))await j.read(ref(manifest.shards[bucket]));const z=store.loadKeys(keys);if(!z||C(z.ptr)!==C(head)||z.state.revision!==manifest.revision)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_JOURNAL");return keys.map(k=>z.state.rows[k]||null);}};
 }
 const bindingPin=b=>digest(C({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),cap=await journal(e,captureHead,captureScope),h=cap.manifest.header;
 if(h.planSeal!==p.seal||h.total!==items.length||h.cursor!==items.length||![h.verifiedCurrent,h.held,h.nonNative].every(x=>Number.isSafeInteger(x)&&x>=0)||h.verifiedCurrent+h.held+h.nonNative!==items.length)throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_INCOMPLETE");
 const copies=await journal(n,copyHead,"v6_native_copy",bindingPin(n)),evidence=await journal(e,evidenceHead,"v6_native_evidence",bindingPin(e)),selected=items.slice(ordinal*8,(ordinal+1)*8),rows=await cap.rows(selected.map((x,i)=>digest(C([p.seal,ordinal*8+i,x.id])))),results=[],objects=[];
 const readArchive=async(r,b,copy)=>{
  reserve(r.objectId);const spec={id:r.objectId,parentId:b.folderId,version:r.copyVersion,mime:copy?"application/vnd.google-apps.document":r.mime,...(copy?{}:{bytes:r.bytes,bytesSha256:r.sha256})},policy={kind:copy?"METADATA":"RAW"},exact=m=>m.name===r.name&&m.appProperties?.novelV6Writer===b.writerId&&m.appProperties?.[copy?"novelV6Native":"novelV6Intent"]===r.key,x=await observePrivateDriveObject(spec,transport,policy);
  if(x.rootId!==b.rootId||C(x.parent.parents)!==C([b.rootId])||!exact(x.before)||!exact(x.after))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_LOCATION");
  let value=x.bytes;if(copy){value=await remoteRead("https://docs.googleapis.com/v1/documents/"+encodeURIComponent(r.objectId)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE",token,io.fetch,8*1024*1024);check();}
  const last=await observePrivateDriveObject(spec,transport,copy?policy:{kind:"RAW",metadataOnly:true});
  if(C(x.after)!==C(last.before)||x.ancestrySha256!==last.ancestrySha256||!exact(last.before)||!exact(last.after))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_DRIFT");
  objects.push({id:spec.id,version:spec.version,metadataSha256:digest(C(last.after)),ancestrySha256:last.ancestrySha256,sha256:r.sha256});return value;
 };
 for(const [i,item] of selected.entries()){check();results.push(await verifyLegacyNativeArchiveRow(item,ordinal*8+i,rows[i],p,core,{check,copyRows:copies.rows,evidenceRows:evidence.rows,readCopy:(r,b)=>readArchive(r,b,true),readBinary:(r,b)=>readArchive(r,b,false)}));}
 const journals=[];for(const x of [cap,copies,evidence])journals.push(...await x.j.finish());
 const after=await readLegacyBatchAnchor(base,transport);check();
 if(C(scope)!==input||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes)))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_CHANGED");
 const body={schema:1,kind:"WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_REVIEW_V1",scopeSeal:snapshot.seal,registrySeal:registry.seal,writerId:anchor.writerId,censusSha256:hash,capturePlanSeal:p.seal,captureHeadSha256:captureHead.sha256,copyHeadSha256:copyHead.sha256,evidenceHeadSha256:evidenceHead.sha256,ordinal,plannedBatches:total,selectedSources:selected.length,rows:results,verifiedArchives:results.filter(x=>x.status==="CAPTURED_ARCHIVE_BYTES_VERIFIED").length,journalObjects:journals.length,journalObjectsSha256:digest(C(journals)),archiveObjects:objects.length,archiveObjectsSha256:digest(C(objects)),archiveObjectIds:objects.map(x=>x.id),anchorSha256:legacyNativeArchiveAnchorPin(before),captureCounts:{verified:h.verifiedCurrent,held:h.held,nonNative:h.nonNative},startedAt:start,observedAt:io.now(),checkpointStable:true,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false,holds:["LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_NATIVE_CAPTURE_INDEX_NOT_LIVE","LEGACY_ORIGINAL_UPLOAD_BYTES_REQUIRED_WHERE_APPLICABLE",...(results.some(x=>x.status==="CAPTURE_HELD")?["LEGACY_NATIVE_CAPTURE_SOURCE_HOLDS"]:[]),...(total>1?["LEGACY_NATIVE_ARCHIVE_OTHER_PAGES_REQUIRED"]:[])]};return {...body,seal:digest(C(body))};
}

// Snapshot-only page sweep. Reuse completed independently observed pages
// across provider stops; never present their historical checks as live proof.
function legacyNativeArchiveAnchorPin(a){
 return digest(C([a.input.after,a.input.ancestrySha256,crypto.createHash("sha256").update(Buffer.from(a.input.bytes)).digest("hex")]));
}
function legacyNativeArchivePageScope(base,ordinal){
 const {seal,...b}=base,body={...b,ordinal};return {...body,seal:digest(C(body))};
}
function mergeLegacyNativeArchivePages(base,census,anchorPin,pages){
 const total=Math.ceil(census.objects.length/8),p=base.capturePlan,seen=new Set(),archives=new Set(),counts={verified:0,held:0,nonNative:0};
 let captureCounts=null;
 if(!Array.isArray(pages)||pages.length>total||legacyCensusDigest(census)!==p.censusSha256)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_PREFIX");
 for(const [i,r] of pages.entries()){
  const {seal,...b}=r||{},scope=legacyNativeArchivePageScope(base,i),selected=census.objects.slice(i*8,(i+1)*8);
  if(!sha256(seal)||digest(C(b))!==seal||r.schema!==1||r.kind!=="WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_REVIEW_V1"||r.scopeSeal!==scope.seal||r.registrySeal!==base.registry.seal||r.writerId!==base.anchor.writerId||r.censusSha256!==p.censusSha256||r.capturePlanSeal!==p.seal||r.captureHeadSha256!==base.captureHead.sha256||r.copyHeadSha256!==base.copyHead.sha256||r.evidenceHeadSha256!==base.evidenceHead.sha256||r.anchorSha256!==anchorPin||r.ordinal!==i||r.plannedBatches!==total||r.selectedSources!==selected.length||!Array.isArray(r.rows)||C(r.rows.map(x=>x?.sourceId))!==C(selected.map(x=>x.id))||!Array.isArray(r.archiveObjectIds)||r.archiveObjectIds.length!==r.archiveObjects||!sha256(r.archiveObjectsSha256)||r.checkpointStable!==true||!["sourceContentsRead","providerHistoryVerified","livePointerVerified","pausedVerified","originalVersionHistoryVerified","gatePassed","releaseAuthorized"].every(k=>r[k]===false)||!Number.isSafeInteger(r.startedAt)||!Number.isSafeInteger(r.observedAt)||r.startedAt<0||r.observedAt<r.startedAt)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_PAGE");
  const c=r.captureCounts;
  if(!c||Object.keys(c).sort().join(",")!=="held,nonNative,verified"||!Object.values(c).every(x=>Number.isSafeInteger(x)&&x>=0)||c.verified+c.held+c.nonNative!==census.objects.length||captureCounts&&C(c)!==C(captureCounts))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_COUNTS");
  captureCounts=c;
  let verified=0,objects=0;
  for(const row of r.rows){
   if(seen.has(row.sourceId))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_COLLISION");seen.add(row.sourceId);
   if(row.status==="CAPTURED_ARCHIVE_BYTES_VERIFIED"){
    if(!Number.isSafeInteger(row.archiveObjects)||row.archiveObjects<3||row.fullProviderHistoryVerified!==false||row.originalUploadBytesVerified!==false||!sha256(row.chainSha256))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_ROW");
    verified++;objects+=row.archiveObjects;counts.verified++;
   }else if(row.status==="CAPTURE_HELD")counts.held++;
   else if(row.status==="NON_NATIVE_CAPTURE_CLASSIFICATION")counts.nonNative++;
   else throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_ROW");
  }
  if(verified!==r.verifiedArchives||objects!==r.archiveObjects)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_COUNTS");
  for(const k of r.archiveObjectIds){if(!id(k)||archives.has(k)||legacyCensusHas(census,k))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_COLLISION");archives.add(k);}
 }
 const complete=pages.length===total&&total>0;
 if(captureCounts&&(Object.keys(counts).some(k=>counts[k]>captureCounts[k])||complete&&C(counts)!==C(captureCounts)))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_COUNTS");
 return {total,complete,counts,archiveObjects:archives.size,completedSources:seen.size};
}
async function runLegacyNativeArchiveSweep(input,dir,io,limit=1,reconcile=false){
 const pin=C(input),base=JSON.parse(pin);legacyNativeArchiveScope(base);
 if(base.ordinal!==0||!Number.isSafeInteger(limit)||limit<1||limit>8)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_SCOPE");
 const root=legacyBatchDirectory(dir),start=io.now(),token=io.token(),current=()=>io.current()===true&&io.token()===token&&legacyBatchDirectory(dir)===root&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current()||C(input)!==pin)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_REVOKED");};
 if(typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_SCOPE");
 const name=i=>"PAGE_"+String(i).padStart(5,"0")+".json",names=fs.readdirSync(root).sort(),pages=[],raws=[];
 function read(n){const file=path.join(root,n),st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size<1||st.size>24*1024*1024||process.platform!=="win32"&&(st.mode&0o077)!==0)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_PRIVATE_FILE");return fs.readFileSync(file,"utf8");}
 if(names.length>12500||names.some((n,i)=>n!==name(i)))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_PREFIX");
 for(const n of names){check();const raw=read(n);raws.push(raw);pages.push(JSON.parse(raw));}
 const journalCurrent=()=>{check();if(C(fs.readdirSync(root).sort())!==C(raws.map((_,i)=>name(i)))||raws.some((raw,i)=>read(name(i))!==raw))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_CHANGED");};
 // The native page uses both the private Drive reader and fixed GET-only
 // Docs / journal metadata remoteRead. Both can stop on provider quotas.
 const providerStop=e=>e?.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP"||/^OBSERVER_REMOTE_HTTP_(?:401|403|429|5\d\d)$/.test(e?.message||""),transport={...io,current},anchor={registry:base.registry,anchor:base.anchor,observations:[]};
 let before=null,after=null,stopped=false,merged=null,processed=0;
 try{before=await readLegacyBatchAnchor(anchor,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 if(before){
  const census=before.census,anchorPin=legacyNativeArchiveAnchorPin(before);
  merged=mergeLegacyNativeArchivePages(base,census,anchorPin,pages);
  while(!reconcile&&!stopped&&processed<limit&&pages.length<merged.total){
   journalCurrent();let result;
   try{result=await observeLegacyNativeArchivePage(legacyNativeArchivePageScope(base,pages.length),transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;break;}
   const next=mergeLegacyNativeArchivePages(base,census,anchorPin,[...pages,result]);journalCurrent();
   const raw=exclusiveRemoteFile(path.join(root,name(pages.length)),result);
   if(process.platform!=="win32"){const fd=fs.openSync(root,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
   pages.push(result);raws.push(raw);merged=next;processed++;
  }
  if(!stopped)try{after=await readLegacyBatchAnchor(anchor,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
  if(!stopped&&legacyNativeArchiveAnchorPin(after)!==anchorPin)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_CHANGED");
 }
 journalCurrent();
 const stable=!stopped&&!!after,complete=stable&&merged?.complete===true,holds=["LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_NATIVE_CAPTURE_INDEX_NOT_LIVE","LEGACY_ORIGINAL_UPLOAD_BYTES_REQUIRED_WHERE_APPLICABLE"];
 if(!complete)holds.push("LEGACY_NATIVE_ARCHIVE_OTHER_PAGES_REQUIRED");
 if(merged?.counts.held)holds.push("LEGACY_NATIVE_CAPTURE_SOURCE_HOLDS");
 if(stopped)holds.push("LEGACY_NATIVE_SWEEP_PROVIDER_STOP","LEGACY_NATIVE_SWEEP_CHECKPOINT_RECHECK_REQUIRED");
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_NATIVE_SWEEP_REVIEW_V1",scopeSeal:base.seal,registrySeal:base.registry.seal,writerId:base.anchor.writerId,censusSha256:base.capturePlan.censusSha256,completedPages:pages.length,processedPages:processed,plannedBatches:merged?.total??null,coverage:stable?{...merged,pageSealsSha256:digest(C(pages.map(x=>x.seal)))}:null,complete,checkpointStable:stable,providerStopped:stopped,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false,holds,startedAt:start,observedAt:io.now()};
 return {...result,seal:digest(C(result))};
}

function makeLegacyRetainedWitnessScope(captureReview,ordinal){
 const b={schema:1,kind:"WORKSPACE_OWNER_LEGACY_RETAINED_WITNESS_SCOPE_V1",ownerApproved:true,captureReview,ordinal},scope={...b,seal:digest(C(b))};
 legacyRetainedWitnessScope(scope);return scope;
}
function legacyRetainedWitnessScope(scope){
 const {seal,...b}=scope||{},p=b.captureReview;
 if(Object.keys(b).sort().join(",")!=="captureReview,kind,ordinal,ownerApproved,schema"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_RETAINED_WITNESS_SCOPE_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||p?.kind!=="WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1"||!Number.isSafeInteger(b.ordinal)||b.ordinal<0)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_SCOPE");
 const plan=legacyPreservationPlanInput(p),total=Math.ceil(plan.observations.length/8);
 if(b.ordinal>=total)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_ORDINAL");
 return {plan,total,tasks:plan.observations.slice(b.ordinal*8,(b.ordinal+1)*8)};
}

function validateLegacyRetainedRawWitness(t,census){
 const w=t?.witness,ver=x=>typeof x==="string"&&/^\d{1,40}$/.test(x);
 if(t?.kind!=="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"||t.censusSha256!==legacyCensusDigest(census)||!w||Object.keys(w).sort().join(",")!=="backupId,backupParentId,backupVersion,bytes,mime,sha256,sourceId,sourceParentId,sourceVersion"||![w.sourceId,w.sourceParentId,w.backupId,w.backupParentId].every(id)||new Set([w.sourceId,w.sourceParentId,w.backupId,w.backupParentId]).size!==4||!ver(w.sourceVersion)||!ver(w.backupVersion)||!sha256(w.sha256)||!Number.isSafeInteger(w.bytes)||w.bytes<0||w.bytes>20*1024*1024||typeof w.mime!=="string"||!w.mime||w.mime.length>255||w.mime.startsWith("application/vnd.google-apps.")||!legacyCensusHas(census,w.sourceId)||legacyCensusHas(census,w.backupId))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_TASK");
 return w;
}
function legacyRetainedRowTasks(t,row,countOnly=false){
 const w=t.witness,ids=row?.candidateRevisionIds;
 if(!row||Object.keys(row).sort().join(",")!=="apiVisibleRevisions,archiveId,archiveSha256,candidateRevisionIds,revisionIndexSha256,sourceId,status"||row.sourceId!==w.sourceId||row.archiveId!==w.backupId||row.archiveSha256!==w.sha256||!sha256(row.revisionIndexSha256)||!Number.isSafeInteger(row.apiVisibleRevisions)||row.apiVisibleRevisions<1||row.apiVisibleRevisions>4000||!Array.isArray(ids)||ids.length>row.apiVisibleRevisions||ids.some((k,i)=>!id(k)||i>0&&k<=ids[i-1])||row.status!==(ids.length?"CANDIDATES_LOCATED":"HOLD_NO_MATCHING_RETAINED_REVISION"))throw Error("OBSERVER_LEGACY_RETAINED_ROW");
 if(countOnly)return ids.length;
 const source={id:w.sourceId,parentId:w.sourceParentId,version:w.sourceVersion,mime:w.mime},archive={id:w.backupId,parentId:w.backupParentId,version:w.backupVersion};
 return ids.map(k=>{const b={schema:1,kind:"WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1",ownerApproved:true,writerId:t.writerId,censusSha256:t.censusSha256,source,revision:{id:k,bytes:w.bytes,sha256:w.sha256},archive};return {...b,seal:digest(C(b))};});
}
async function locateLegacyRetainedRow(t,census,transport,check){
 const w=validateLegacyRetainedRawWitness(t,census),source={id:w.sourceId,parentId:w.sourceParentId,version:w.sourceVersion,mime:w.mime},archive={id:w.backupId,parentId:w.backupParentId,version:w.backupVersion},spec={...archive,mime:w.mime,bytes:w.bytes,bytesSha256:w.sha256};
 const a=await observePrivateDriveObject(spec,transport,{kind:"RAW"}),index=await observePrivateDriveObject(source,transport,{kind:"REVISION_INDEX"}),last=await observePrivateDriveObject(spec,transport,{kind:"RAW",metadataOnly:true});check();
 if(C(a.after)!==C(last.before)||a.ancestrySha256!==last.ancestrySha256||a.rootId!==index.rootId||!Array.isArray(a.bytes)||a.bytes.length!==w.bytes||crypto.createHash("sha256").update(Buffer.from(a.bytes)).digest("hex")!==w.sha256)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_CHANGED");
 const md5=crypto.createHash("md5").update(Buffer.from(a.bytes)).digest("hex"),matches=index.revisionRows.filter(r=>r.keepForever===true&&r.mimeType===w.mime&&r.size===String(w.bytes)&&r.md5Checksum===md5);
 const row={sourceId:w.sourceId,archiveId:w.backupId,revisionIndexSha256:digest(C(index.revisionRows)),archiveSha256:w.sha256,apiVisibleRevisions:index.revisionRows.length,candidateRevisionIds:matches.map(r=>r.id),status:matches.length?"CANDIDATES_LOCATED":"HOLD_NO_MATCHING_RETAINED_REVISION"};
 legacyRetainedRowTasks(t,row,true);return row;
}

async function observeLegacyRetainedWitnessPlan(scope,io){
 // All requests derive from the parsed private snapshot, never a mutable
 // caller object. Check its exact original at source boundaries and close;
 // avoid serializing the full 8000-source plan for every small GET.
 const input=C(scope),snapshot=JSON.parse(input),{plan,total,tasks}=legacyRetainedWitnessScope(snapshot),start=io.now(),token=io.token(),current=()=>io.current()===true&&io.token()===token&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current()||C(scope)!==input)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_REVOKED");};
 if(typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_SCOPE");check();
 const transport={...io,current},rows=[],observations=[],holds=["LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_RETAINED_REVISION_INDEPENDENT_READBACK_REQUIRED"],providerStop=e=>e?.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP";
 let before=null,after=null,stopped=false;
 try{before=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 if(before){
  const census=before.census;
  // Validate every selected witness before touching any archive or source.
  for(const t of tasks)validateLegacyRetainedRawWitness(t,census);
  for(const t of tasks){
   check();if(stopped)break;
   try{
    const row=await locateLegacyRetainedRow(t,census,transport,check);rows.push(row);observations.push(...legacyRetainedRowTasks(t,row));
   }catch(e){check();if(!providerStop(e))throw e;stopped=true;}
  }
  if(!stopped)try{after=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 }
 check();
 if(!stopped&&(!before||!after||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes))))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_CHANGED");
 if(stopped)holds.push("LEGACY_LOCATOR_PROVIDER_STOP","LEGACY_LOCATOR_CHECKPOINT_RECHECK_REQUIRED");
 if(rows.some(r=>r.status!=="CANDIDATES_LOCATED"))holds.push("LEGACY_RETAINED_REVISION_ARCHIVE_MATCH_REQUIRED");
 if(snapshot.captureReview.held.length)holds.push("LEGACY_CAPTURE_SOURCE_HOLDS");
 if(snapshot.ordinal+1<total||snapshot.ordinal>0)holds.push("LEGACY_RETAINED_LOCATOR_OTHER_BATCHES_REQUIRED");
 // A stopped batch never exports usable tasks. Retry only this bounded
 // ordinal with a fresh checkpoint. No source or revision body was read.
 const b={schema:1,kind:"WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1",ownerApproved:true,registry:plan.registry,anchor:plan.anchor,observations},batchPlan=!stopped&&observations.length?{...b,seal:digest(C(b))}:null;
 if(batchPlan)legacyPreservationBatchPlan(batchPlan);
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_RETAINED_WITNESS_REVIEW_V1",scopeSeal:snapshot.seal,registrySeal:plan.registry.seal,writerId:plan.anchor.writerId,captureReviewSeal:snapshot.captureReview.seal,censusSha256:before?legacyCensusDigest(before.census):null,ordinal:snapshot.ordinal,plannedBatches:total,selectedSources:tasks.length,rows,locatedRetainedTasks:observations.length,batchPlan,holds,startedAt:start,observedAt:io.now(),checkpointStable:!stopped,providerStopped:stopped,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...result,seal:digest(C(result))};
}


// One private durable source-prefix for the complete capture review.
// Exact row seals are candidate evidence only: independent byte checks
// still run downstream. No filename or guessed revision becomes authority.
function readLegacyRetainedSweepRow(file,review,task,ordinal){
 const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size<1||st.size>24*1024*1024||process.platform!=="win32"&&(st.mode&0o077)!==0)throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_PRIVATE_FILE");
 const raw=fs.readFileSync(file,"utf8"),r=JSON.parse(raw),{seal,...b}=r||{};
 if(Object.keys(b).sort().join(",")!=="captureReviewSeal,censusSha256,gatePassed,kind,ordinal,releaseAuthorized,row,schema,taskSeal"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_RETAINED_SWEEP_ROW_V1"||b.captureReviewSeal!==review.seal||b.censusSha256!==task.censusSha256||b.taskSeal!==task.seal||b.ordinal!==ordinal||b.gatePassed!==false||b.releaseAuthorized!==false||!sha256(seal)||digest(C(b))!==seal)throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_RECEIPT");
 const count=legacyRetainedRowTasks(task,b.row,true),current=()=>{try{const x=fs.lstatSync(file);return x.isFile()&&!x.isSymbolicLink()&&x.nlink===1&&(process.platform==="win32"||(x.mode&0o077)===0)&&fs.readFileSync(file,"utf8")===raw;}catch(_){return false;}};
 if(!current())throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_CHANGED");return {row:b.row,count,seal,current};
}
async function runLegacyRetainedWitnessSweep(captureReview,dir,io,limit=8,observeOnly=false){
 const input=C(captureReview),review=JSON.parse(input);
 if(review.kind!=="WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1")throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_SCOPE");
 const plan=legacyPreservationPlanInput(review),tasks=plan.observations,root=legacyBatchDirectory(dir),start=io.now(),token=io.token(),current=()=>io.current()===true&&io.token()===token&&legacyBatchDirectory(dir)===root&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current())throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_REVOKED");};
 if(!Number.isSafeInteger(limit)||limit<1||limit>64||typeof token!=="string"||!token)throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_LIMIT");check();
 const transport={...io,current},providerStop=e=>e?.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP",names=tasks.map((_,i)=>"RETAINED_"+String(i).padStart(5,"0")+".json"),present=fs.readdirSync(root).sort(),receipts=[];
 if(present.length>names.length||present.some((n,i)=>n!==names[i]))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_PREFIX");
 // Verify all existing rows before new provider reads, not merely counts.
 for(const [i,n] of present.entries())receipts.push(readLegacyRetainedSweepRow(path.join(root,n),review,tasks[i],i));
 let before=null,after=null,stopped=false,processed=0;
 try{before=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 if(before){
  for(const t of tasks)validateLegacyRetainedRawWitness(t,before.census);
  for(let i=receipts.length;i<tasks.length&&!observeOnly&&processed<limit&&!stopped;i++){
   check();if(C(captureReview)!==input)throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_CHANGED");
   let row;try{row=await locateLegacyRetainedRow(tasks[i],before.census,transport,check);}catch(e){check();if(!providerStop(e))throw e;stopped=true;break;}
   const b={schema:1,kind:"WORKSPACE_OWNER_LEGACY_RETAINED_SWEEP_ROW_V1",captureReviewSeal:review.seal,censusSha256:tasks[i].censusSha256,taskSeal:tasks[i].seal,ordinal:i,row,gatePassed:false,releaseAuthorized:false};
   exclusiveRemoteFile(path.join(root,names[i]),{...b,seal:digest(C(b))});
   if(process.platform!=="win32"){const fd=fs.openSync(root,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
   receipts.push(readLegacyRetainedSweepRow(path.join(root,names[i]),review,tasks[i],i));processed++;
  }
  if(!stopped)try{after=await readLegacyBatchAnchor(plan,transport);}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 }
 check();
 if(C(captureReview)!==input||receipts.some(r=>!r.current())||C(fs.readdirSync(root).sort())!==C(names.slice(0,receipts.length))||!stopped&&(!before||!after||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes))))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_CHANGED");
 // A failed opening checkpoint cannot establish a current census.
 // Preserve private receipts, but report no current source observations.
 const rows=before?receipts.map(x=>x.row):[],located=before?receipts.reduce((n,x)=>n+x.count,0):0,complete=!!before&&!stopped&&receipts.length===tasks.length,holds=["LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_RETAINED_REVISION_INDEPENDENT_READBACK_REQUIRED"];
 if(!complete)holds.push("LEGACY_RETAINED_SWEEP_PENDING");if(stopped)holds.push("LEGACY_LOCATOR_PROVIDER_STOP","LEGACY_LOCATOR_CHECKPOINT_RECHECK_REQUIRED");if(rows.some(r=>r.status!=="CANDIDATES_LOCATED"))holds.push("LEGACY_RETAINED_REVISION_ARCHIVE_MATCH_REQUIRED");if(review.held.length)holds.push("LEGACY_CAPTURE_SOURCE_HOLDS");if(located>32768)holds.push("LEGACY_RETAINED_SWEEP_PLAN_CAPACITY_REVIEW");
 const b={schema:1,kind:"WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1",ownerApproved:true,registry:plan.registry,anchor:plan.anchor,observations:complete&&located<=32768?receipts.flatMap((x,i)=>legacyRetainedRowTasks(tasks[i],x.row)):[]},batchPlan=complete&&located>0&&located<=32768?{...b,seal:digest(C(b))}:null;
 if(batchPlan)legacyPreservationBatchPlan(batchPlan);
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_RETAINED_SWEEP_REVIEW_V1",scopeSeal:review.seal,registrySeal:plan.registry.seal,writerId:plan.anchor.writerId,captureReviewSeal:review.seal,censusSha256:before?legacyCensusDigest(before.census):null,selectedSources:tasks.length,completedSources:rows.length,processedSources:processed,complete,rows,locatedRetainedTasks:located,rowReceiptsSha256:digest(C(receipts.map(x=>x.seal))),batchPlan,holds,startedAt:start,observedAt:io.now(),checkpointStable:!stopped,providerStopped:stopped,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...result,seal:digest(C(result))};
}

function legacyPreservationPlanInput(input){
 if(input?.kind==="WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1"){legacyPreservationBatchPlan(input);return input;}
 const {seal,...b}=input||{},p=b.batchPlan;
 if(b.kind==="WORKSPACE_OWNER_LEGACY_RETAINED_SWEEP_REVIEW_V1"){
  if(b.schema!==1||!sha256(seal)||digest(C(b))!==seal||b.scopeSeal!==b.captureReviewSeal||!sha256(b.captureReviewSeal)||!sha256(b.censusSha256)||!sha256(b.rowReceiptsSha256)||b.complete!==true||b.checkpointStable!==true||b.providerStopped!==false||b.gatePassed!==false||b.releaseAuthorized!==false||b.sourceContentsRead!==false||b.providerHistoryVerified!==false||b.livePointerVerified!==false||b.pausedVerified!==false||b.originalVersionHistoryVerified!==false||!Number.isSafeInteger(b.selectedSources)||b.selectedSources<1||b.selectedSources>32768||b.completedSources!==b.selectedSources||!Array.isArray(b.rows)||b.rows.length!==b.selectedSources||new Set(b.rows.map(r=>r.sourceId)).size!==b.selectedSources||!Number.isSafeInteger(b.locatedRetainedTasks)||b.locatedRetainedTasks<1||!p||p.registry?.seal!==b.registrySeal||p.anchor?.writerId!==b.writerId||p.observations?.length!==b.locatedRetainedTasks||!p.observations.every(t=>t.kind==="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"&&t.censusSha256===b.censusSha256))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_RESULT_NOT_READY");
  const keys=b.rows.flatMap(r=>r.candidateRevisionIds.map(k=>C([r.sourceId,r.archiveId,k,r.archiveSha256])));
  if(keys.length!==b.locatedRetainedTasks||new Set(keys).size!==keys.length||C(keys.slice().sort())!==C(p.observations.map(t=>C([t.source.id,t.archive.id,t.revision.id,t.revision.sha256])).sort()))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_RESULT_NOT_READY");
  legacyPreservationBatchPlan(p);return p;
 }
 if(b.kind==="WORKSPACE_OWNER_LEGACY_RETAINED_WITNESS_REVIEW_V1"){
  if(b.schema!==1||!sha256(seal)||digest(C(b))!==seal||b.gatePassed!==false||b.releaseAuthorized!==false||b.checkpointStable!==true||b.providerStopped!==false||b.sourceContentsRead!==false||b.providerHistoryVerified!==false||b.livePointerVerified!==false||b.originalVersionHistoryVerified!==false||!sha256(b.captureReviewSeal)||!sha256(b.censusSha256)||!Number.isSafeInteger(b.ordinal)||!Number.isSafeInteger(b.plannedBatches)||b.ordinal<0||b.ordinal>=b.plannedBatches||!Number.isSafeInteger(b.selectedSources)||b.selectedSources<1||b.selectedSources>8||!Array.isArray(b.rows)||b.rows.length!==b.selectedSources||!Number.isSafeInteger(b.locatedRetainedTasks)||!p||p.registry?.seal!==b.registrySeal||p.anchor?.writerId!==b.writerId||p.observations?.length!==b.locatedRetainedTasks||!p.observations.every(t=>t.kind==="WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1"&&t.censusSha256===b.censusSha256))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_RESULT_NOT_READY");
  const keys=b.rows.flatMap(r=>r.candidateRevisionIds.map(k=>C([r.sourceId,r.archiveId,k,r.archiveSha256])));
  if(keys.length!==b.locatedRetainedTasks||new Set(keys).size!==keys.length||C(keys.slice().sort())!==C(p.observations.map(t=>C([t.source.id,t.archive.id,t.revision.id,t.revision.sha256])).sort()))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_RESULT_NOT_READY");
  legacyPreservationBatchPlan(p);return p;
 }
 if(b.kind==="WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1"){
  if(b.schema!==1||!sha256(seal)||digest(C(b))!==seal||b.gatePassed!==false||b.releaseAuthorized!==false||b.checkpointStable!==true||b.captureJournalReconstructed!==true||b.captureObjects!==17||![b.capturePlanSeal,b.captureHeadSha256,b.captureObjectsSha256].every(sha256)||b.sourceContentsRead!==false||b.providerHistoryVerified!==false||b.livePointerVerified!==false||b.originalVersionHistoryVerified!==false||!Number.isSafeInteger(b.known)||!Number.isSafeInteger(b.locatedRawTasks)||!Array.isArray(b.held)||b.known!==b.locatedRawTasks+b.held.length||!p||p.registry?.seal!==b.registrySeal||p.anchor?.writerId!==b.writerId||p.observations?.length!==b.locatedRawTasks||!p.observations.every(t=>t.kind==="WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1"&&t.censusSha256===b.censusSha256))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_RESULT_NOT_READY");
  legacyPreservationBatchPlan(p);return p;
 }
 if(b.kind!=="WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_REVIEW_V1"||b.schema!==1||!sha256(seal)||digest(C(b))!==seal||b.gatePassed!==false||b.releaseAuthorized!==false||b.checkpointStable!==true||b.sourceContentsRead!==false||b.providerHistoryVerified!==false||b.originalVersionHistoryVerified!==false||!Number.isSafeInteger(b.plannedBatches)||b.plannedBatches<1||b.completedBatches!==b.plannedBatches||!Array.isArray(b.missingSourceIds)||b.missingSourceIds.length!==0||!Array.isArray(b.unlocated)||!Number.isSafeInteger(b.known)||b.known!==b.locatedIndexTasks+b.unlocated.length||!p||p.registry?.seal!==b.registrySeal||p.anchor?.writerId!==b.writerId||p.observations?.length!==b.locatedIndexTasks||!p.observations.every(t=>t.kind==="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"&&t.censusSha256===b.censusSha256))throw Error("OBSERVER_LEGACY_LOCATOR_RESULT_NOT_READY");
 legacyPreservationBatchPlan(p);return p;
}
function legacyIndexLocatorPlan(plan){
 const {seal,...b}=plan||{},r=b.registry,a=b.anchor;
 if(Object.keys(b).sort().join(",")!=="anchor,kind,ownerApproved,registry,schema"||b.schema!==1||b.kind!=="WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_PLAN_V1"||b.ownerApproved!==true||!sha256(seal)||digest(C(b))!==seal||!id(r?.writerId))throw Error("OBSERVER_LEGACY_LOCATOR_SCOPE");
 validateLegacyPreservationReview(a,r);if(a.observations.length)throw Error("OBSERVER_LEGACY_LOCATOR_SCOPE");return plan;
}
async function locateLegacyIndexSource(plan,census,row,io){
 const anchor=plan.anchor,writer=anchor.writerId,pin=legacyCensusDigest(census),start=io.now(),token=io.token(),scope=legacyCensusMatches(census,row.id);
 if(scope.length!==1||C(scope[0])!==C(row)||!id(row.id)||!token||io.current()!==true)throw Error("OBSERVER_LEGACY_LOCATOR_SOURCE");
 const current=()=>io.current()===true&&io.token()===token&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_LEGACY_LOCATOR_REVOKED");};
 const u=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(row.id));u.searchParams.set("fields","id,mimeType,version,parents,trashed,ownedByMe,shared,driveId,capabilities(canDownload)");u.searchParams.set("supportsAllDrives","true");
 const hold=reason=>({sourceId:row.id,status:"HOLD",reason,recordedVersions:row.recordedVersions.slice(),gatePassed:false,releaseAuthorized:false});
 let m;
 try{check();m=await remoteRead(u.toString(),token,io.fetch,262144);check();}catch(e){check();if(/HTTP_401|HTTP_429|HTTP_403|HTTP_5[0-9][0-9]/.test(String(e.message)))throw Error("OBSERVER_LEGACY_LOCATOR_PROVIDER_STOP");return hold("SOURCE_METADATA_UNAVAILABLE");}
 if(m?.id!==row.id||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||!id(m.parents[0])||m.parents[0]===row.id||typeof m.version!=="string"||!/^\d{1,40}$/.test(m.version)||typeof m.mimeType!=="string"||!m.mimeType||m.mimeType.length>255)return hold("SOURCE_PRIVATE_IDENTITY_REVIEW");
 if(["application/vnd.google-apps.folder","application/vnd.google-apps.shortcut"].includes(m.mimeType)||m.capabilities?.canDownload!==true)return hold("SOURCE_REPRESENTATION_REVIEW");
 const spec={id:row.id,parentId:m.parents[0],version:m.version,mime:m.mimeType};
 let actual;
 try{actual=await observePrivateDriveObject(spec,{...io,current},{kind:"METADATA"});check();}catch(e){check();if(e.message==="OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP")throw Error("OBSERVER_LEGACY_LOCATOR_PROVIDER_STOP");return hold("SOURCE_METADATA_OR_ANCESTRY_CHANGED");}
 if(actual.bytes!==null||actual.revisionRows!==null||actual.before.id!==row.id||actual.before.version!==spec.version||actual.before.mime!==spec.mime||C(actual.before.parents)!==C([spec.parentId]))throw Error("OBSERVER_LEGACY_LOCATOR_READBACK");
 const b={schema:1,kind:"WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1",ownerApproved:true,writerId:writer,censusSha256:pin,source:spec},task={...b,seal:digest(C(b))};
 return {sourceId:row.id,status:"INDEX_TASK_LOCATED",task,metadataSha256:digest(C(actual.before)),ancestrySha256:actual.ancestrySha256,recordedVersions:row.recordedVersions.slice(),lineageReview:row.recordedVersions.length!==1||row.recordedVersions[0]!==spec.version,gatePassed:false,releaseAuthorized:false};
}
function readLegacyLocatorReceipt(file,plan,census,expected,ordinal){
 const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size<1||st.size>24*1024*1024||process.platform!=="win32"&&(st.mode&0o077)!==0)throw Error("OBSERVER_LEGACY_LOCATOR_PRIVATE_FILE");
 const raw=fs.readFileSync(file,"utf8"),v=JSON.parse(raw),{seal,...b}=v||{},keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),pin=legacyCensusDigest(census);
 if(!keys(b,"schema,kind,planSeal,censusSha256,ordinal,rows,gatePassed,releaseAuthorized")||b.schema!==1||b.kind!=="WORKSPACE_LEGACY_INDEX_LOCATOR_BATCH_V1"||b.planSeal!==plan.seal||b.censusSha256!==pin||b.ordinal!==ordinal||b.gatePassed!==false||b.releaseAuthorized!==false||!sha256(seal)||digest(C(b))!==seal||!Array.isArray(b.rows)||b.rows.length!==expected.length)throw Error("OBSERVER_LEGACY_LOCATOR_RECEIPT");
 for(const [i,x] of b.rows.entries()){
  const r=expected[i];if(x?.sourceId!==r.id||C(x.recordedVersions)!==C(r.recordedVersions)||x.gatePassed!==false||x.releaseAuthorized!==false)throw Error("OBSERVER_LEGACY_LOCATOR_ROW");
  if(x.status==="HOLD"){
   if(!keys(x,"sourceId,status,reason,recordedVersions,gatePassed,releaseAuthorized")||!["SOURCE_METADATA_UNAVAILABLE","SOURCE_PRIVATE_IDENTITY_REVIEW","SOURCE_REPRESENTATION_REVIEW","SOURCE_METADATA_OR_ANCESTRY_CHANGED"].includes(x.reason))throw Error("OBSERVER_LEGACY_LOCATOR_HOLD");continue;
  }
  const t=x.task,{seal:ts,...tb}=t||{},sp=t?.source;
  if(x.status!=="INDEX_TASK_LOCATED"||!keys(x,"sourceId,status,task,metadataSha256,ancestrySha256,recordedVersions,lineageReview,gatePassed,releaseAuthorized")||!keys(tb,"schema,kind,ownerApproved,writerId,censusSha256,source")||tb.schema!==1||tb.kind!=="WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1"||tb.ownerApproved!==true||tb.writerId!==plan.anchor.writerId||tb.censusSha256!==pin||!sha256(ts)||digest(C(tb))!==ts||!keys(sp,"id,parentId,version,mime")||sp.id!==r.id||!id(sp.parentId)||sp.parentId===sp.id||typeof sp.version!=="string"||!/^\d{1,40}$/.test(sp.version)||typeof sp.mime!=="string"||!sp.mime||sp.mime.length>255||["application/vnd.google-apps.folder","application/vnd.google-apps.shortcut"].includes(sp.mime)||![x.metadataSha256,x.ancestrySha256].every(sha256)||x.lineageReview!==(r.recordedVersions.length!==1||r.recordedVersions[0]!==sp.version))throw Error("OBSERVER_LEGACY_LOCATOR_TASK");
 }
 const current=()=>{try{const x=fs.lstatSync(file);return x.isFile()&&!x.isSymbolicLink()&&x.nlink===1&&(process.platform==="win32"||(x.mode&0o077)===0)&&fs.readFileSync(file,"utf8")===raw;}catch(_){return false;}};
 if(!current())throw Error("OBSERVER_LEGACY_LOCATOR_CHANGED");return {receipt:v,current};
}
async function runLegacyIndexLocatorPlan(plan,dir,io,limit=1,observeOnly=false){
 legacyIndexLocatorPlan(plan);const root=legacyBatchDirectory(dir),start=io.now(),token=io.token(),planPin=digest(C(plan)),current=()=>io.current()===true&&io.token()===token&&legacyBatchDirectory(dir)===root&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000,check=()=>{if(!current())throw Error("OBSERVER_LEGACY_LOCATOR_REVOKED");};
 if(!Number.isSafeInteger(limit)||limit<1||limit>8||!token)throw Error("OBSERVER_LEGACY_LOCATOR_LIMIT");check();
 const providerStop=e=>["OBSERVER_LEGACY_LOCATOR_PROVIDER_STOP","OBSERVER_PRIVATE_OBJECT_PROVIDER_STOP"].includes(e?.message);
 const baseResult={schema:1,kind:"WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_REVIEW_V1",scopeSeal:plan.seal,registrySeal:plan.registry.seal,writerId:plan.anchor.writerId,startedAt:start,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 const stopHolds=["LEGACY_LOCATOR_PROVIDER_STOP","LEGACY_LOCATOR_CHECKPOINT_RECHECK_REQUIRED","LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_RAW_BACKUP_AND_RETAINED_REVISION_WITNESS_REQUIRED"];
 let before;
 try{before=await readLegacyBatchAnchor({...plan,observations:[]},{...io,current});}catch(e){
  check();if(!providerStop(e)||planPin!==digest(C(plan)))throw e;
  // No opening census is available: do not interpret on-disk sidecars
  // or claim any source is observed. This was GET-only, not an RPC.
  const result={...baseResult,stateSha256:null,censusSha256:null,known:null,plannedBatches:null,completedBatches:0,processedBatches:[],locatedIndexTasks:0,unlocated:[],missingSourceIds:[],lineageReviewSourceIds:[],batchPlan:null,holds:stopHolds,observedAt:io.now(),checkpointStable:false,providerStopped:true};
  return {...result,seal:digest(C(result))};
 }
 const census=before.census,groups=[];let stopped=false;
 for(let i=0;i<census.objects.length;i+=128)groups.push(census.objects.slice(i,i+128));
 const names=groups.map((_,i)=>"LOCATOR_"+String(i).padStart(4,"0")+".json"),rowName=(i,j)=>names[i].slice(0,-5)+"_ROW_"+String(j).padStart(3,"0")+".json",done=new Map(),partial=new Map(),processed=[],present=new Set(),allReceipts=new Map();
 // A provider interruption must not discard up to 127 completed source
 // observations. Each source receipt is durable before the next GET.
 // Existing full-batch journals remain valid without row sidecars.
 const index=new Map(names.map((n,i)=>[n,{i,j:null}]));
 for(const [i,g] of groups.entries())for(const [j] of g.entries())index.set(rowName(i,j),{i,j});
 function install(n,p){const {i,j}=p,expected=j===null?groups[i]:[groups[i][j]],r=readLegacyLocatorReceipt(path.join(root,n),plan,census,expected,i);present.add(n);allReceipts.set(n,r);if(j===null)done.set(i,r);else{if(!partial.has(i))partial.set(i,new Map());partial.get(i).set(j,r);}}
 for(const n of fs.readdirSync(root)){const p=index.get(n);if(!p)throw Error("OBSERVER_LEGACY_LOCATOR_UNKNOWN_ENTRY");install(n,p);}
 function prefix(i){const p=partial.get(i)||new Map(),keys=[...p.keys()].sort((a,b)=>a-b);if(keys.some((j,k)=>j!==k))throw Error("OBSERVER_LEGACY_LOCATOR_PARTIAL_GAP");const rows=keys.map(j=>p.get(j).receipt.rows[0]),full=done.get(i);if(full&&rows.some((r,j)=>C(r)!==C(full.receipt.rows[j])))throw Error("OBSERVER_LEGACY_LOCATOR_PARTIAL_MISMATCH");return rows;}
 for(const i of partial.keys())prefix(i);
 const fsync=()=>{if(process.platform!=="win32"){const fd=fs.openSync(root,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}};
 function persist(n,rows,i,j){check();if(present.has(n)||planPin!==digest(C(plan)))throw Error("OBSERVER_LEGACY_LOCATOR_CHANGED");const b={schema:1,kind:"WORKSPACE_LEGACY_INDEX_LOCATOR_BATCH_V1",planSeal:plan.seal,censusSha256:legacyCensusDigest(census),ordinal:i,rows,gatePassed:false,releaseAuthorized:false};exclusiveRemoteFile(path.join(root,n),{...b,seal:digest(C(b))});fsync();install(n,{i,j});}
 outer:for(let i=0;i<groups.length;i++){
  check();if(done.has(i)||observeOnly||processed.length>=limit)continue;
  const rows=prefix(i);
  for(let j=rows.length;j<groups[i].length;j++){
   check();let row;try{row=await locateLegacyIndexSource(plan,census,groups[i][j],{...io,current});}catch(e){check();if(!providerStop(e))throw e;stopped=true;break outer;}
   persist(rowName(i,j),[row],i,j);rows.push(row);
  }
  // Only the existing full receipt shape makes a completed batch. Sidecars
  // are retained and audited, including after crash between row and batch.
  if(C(prefix(i))!==C(rows)||rows.length!==groups[i].length)throw Error("OBSERVER_LEGACY_LOCATOR_PARTIAL_MISMATCH");
  persist(names[i],rows,i,null);processed.push(i);
 }
 let after=null;
 if(!stopped)try{after=await readLegacyBatchAnchor({...plan,observations:[]},{...io,current});}catch(e){check();if(!providerStop(e))throw e;stopped=true;}
 check();
 if(planPin!==digest(C(plan))||!stopped&&(!after||C(before.input.after)!==C(after.input.before)||before.input.ancestrySha256!==after.input.ancestrySha256||!Buffer.from(before.input.bytes).equals(Buffer.from(after.input.bytes)))||[...allReceipts.values()].some(x=>!x.current())||C(fs.readdirSync(root).sort())!==C([...present].sort()))throw Error("OBSERVER_LEGACY_LOCATOR_CHANGED");
 const observedRows=groups.map((_,i)=>done.has(i)?done.get(i).receipt.rows:prefix(i)),rows=observedRows.flat(),eligible=rows.filter(x=>x.status==="INDEX_TASK_LOCATED"),unlocated=rows.filter(x=>x.status==="HOLD").map(x=>({sourceId:x.sourceId,reason:x.reason})),missing=groups.flatMap((g,i)=>g.slice(observedRows[i].length).map(x=>x.id)),lineage=eligible.filter(x=>x.lineageReview).map(x=>x.sourceId);
 // Reuse the existing bounded preservation runner. This is an explicit
 // owner-approved read-only task plan, not source-publication permission.
 const body={schema:1,kind:"WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1",ownerApproved:true,registry:plan.registry,anchor:plan.anchor,observations:eligible.map(x=>x.task)},batchPlan=!stopped&&eligible.length&&eligible.length<=32768?{...body,seal:digest(C(body))}:null;
 if(batchPlan)legacyPreservationBatchPlan(batchPlan);
 const holds=["LEGACY_LIVE_POINTER_AND_PRINCIPAL_REQUIRED","LEGACY_COMPLETE_ORIGINAL_HISTORY_REQUIRED","LEGACY_RAW_BACKUP_AND_RETAINED_REVISION_WITNESS_REQUIRED"];if(unlocated.length)holds.push("LEGACY_LOCATOR_SOURCE_REVIEW");if(done.size!==groups.length)holds.push("LEGACY_LOCATOR_BATCHES_PENDING");if(lineage.length)holds.push("LEGACY_RECORDED_VERSION_LINEAGE_REVIEW");if(eligible.length>32768)holds.push("LEGACY_LOCATOR_PLAN_CAPACITY_REVIEW");if(census.holds.length)holds.push("LEGACY_CENSUS_UNRESOLVED");if(stopped)holds.push("LEGACY_LOCATOR_PROVIDER_STOP","LEGACY_LOCATOR_CHECKPOINT_RECHECK_REQUIRED");
 const result={schema:1,kind:"WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_REVIEW_V1",scopeSeal:plan.seal,registrySeal:plan.registry.seal,writerId:plan.anchor.writerId,stateSha256:census.stateSha256,censusSha256:legacyCensusDigest(census),known:census.objects.length,plannedBatches:groups.length,completedBatches:done.size,processedBatches:processed,locatedIndexTasks:eligible.length,unlocated,missingSourceIds:missing,lineageReviewSourceIds:lineage,batchPlan,holds,startedAt:start,observedAt:io.now(),checkpointStable:!stopped,providerStopped:stopped,sourceContentsRead:false,providerHistoryVerified:false,livePointerVerified:false,pausedVerified:false,originalVersionHistoryVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...result,seal:digest(C(result))};
}

// One owner-approved migration review, with actual provider reads and
// exclusive per-component receipts. Never turn a persisted receipt into
// authority: all observations here are partial and are deliberately kept
// outside the GAS phase-grant / dispatch contract.
function preactivationReviewScope(scope){
 const {seal,...b}=scope||{},H=sha256,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(","),sealed=x=>{if(!x||!H(x.seal))return false;const {seal,...body}=x;return digest(C(body))===seal;};
 if(!keys(b,"schema,kind,ownerApproved,registry,roster,rosterScope,w4Scope,baselineScope,rootScope,driveSlot,legacyStateReviews")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_PREACTIVATION_REVIEW_SCOPE_V1"||b.ownerApproved!==true||!sealed(scope)||!slot(b.driveSlot))throw Error("OBSERVER_PREACTIVATION_SCOPE");
 const r=b.registry,w=w4ArtifactScope(b.w4Scope),g=w.executable,p=b.baselineScope,k=b.rootScope;
 const {expected}=validateWriterRosterComponents(b.rosterScope,r,b.roster,0);
 const principalEntry=b.rosterScope.principalEntries.find(e=>e.scope.principalSha256===w.principalSha256);
 if(r.triggerId!==null||g.scriptId!==r.writerId||g.codeSha256!==r.sourceSha256||g.fileSetSha256!==r.fileSetSha256||!expected.includes(w.principalSha256)||!principalEntry||C(principalEntry.scope.executable)!==C(g)||C(w.scenarios.slice().sort())!==C(Object.keys(W4_ARTIFACT_TERMINALS).sort()))throw Error("OBSERVER_PREACTIVATION_W4_SCOPE");
 if(!sealed(p)||p.kind!=="WORKSPACE_OWNER_W5_BASELINE_SCOPE_V1"||p.ownerApproved!==true||!H(p.operationSeal)||!p.plan||digest(C(p.plan))!==p.operationSeal||p.plan.repository!=="Secileya/Novel"||p.plan.ref!=="main"||!w5InputCore.scope(S,digest,p.inputScope)||p.inputScope.writerId!==r.writerId||p.inputScope.operationSeal!==p.operationSeal||!p.descriptor||C(w5InputCore.descriptor(S,digest,p.inputScope,p.descriptor.objectId,p.descriptor.version))!==C(p.descriptor))throw Error("OBSERVER_PREACTIVATION_BASELINE_SCOPE");
 if(!sealed(k)||k.kind!=="WORKSPACE_OWNER_WORKSPACE_ROOT_SCOPE_V1"||k.ownerApproved!==true||k.writerId!==r.writerId||k.writeRootId!==r.workspaceRootId||k.operationSeal!==p.operationSeal||k.myDriveId!==p.inputScope.rootId||![k.myDriveId,k.workspaceId,k.writeRootId].every(id)||new Set([k.myDriveId,k.workspaceId,k.writeRootId,p.inputScope.folderId]).size!==4||r.binding!==digest(C(["WORKSPACE_PAIR_SCOPE_V1",k.myDriveId,k.workspaceId,k.writeRootId])))throw Error("OBSERVER_PREACTIVATION_ROOT_SCOPE");
 if(!Array.isArray(b.legacyStateReviews)||b.legacyStateReviews.length>r.legacy.length||new Set(b.legacyStateReviews.map(x=>x?.writerId)).size!==b.legacyStateReviews.length||b.legacyStateReviews.reduce((n,x)=>n+(Array.isArray(x?.observations)?x.observations.length:0),0)>128)throw Error("OBSERVER_PREACTIVATION_LEGACY_SCOPE");
 for(const x of b.legacyStateReviews)validateLegacyPreservationReview(x,r);
 return {scope,principalEntry};
}
async function collectPreactivationReview(scope,io){
 const {principalEntry:e}=preactivationReviewScope(scope),start=io.now(),pin=C(scope),r=scope.registry,w=scope.w4Scope,p=scope.baselineScope,k=scope.rootScope;let journalFailed=false;
 const current=()=>!journalFailed&&io.current()===true&&C(scope)===pin&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=60*60*1000;
 const check=()=>{if(!current())throw Error("OBSERVER_PREACTIVATION_REVOKED");};
 if(typeof io.record!=="function"||!current())throw Error("OBSERVER_PREACTIVATION_SCOPE");
 const records=[],holds=[],w4=[],saved=new Set(),seal=b=>({...b,seal:digest(C(b))});
 async function record(name,value){
  check();if(saved.has(name))throw Error("OBSERVER_PREACTIVATION_DUPLICATE");
  const body={schema:1,kind:"WORKSPACE_PREACTIVATION_REVIEW_RECEIPT_V1",scopeSeal:scope.seal,name,recordedAt:io.now(),value,gatePassed:false,releaseAuthorized:false},receipt=seal(body);
  try{await io.record(name,JSON.parse(C(receipt)));}catch(e){journalFailed=true;throw e;}check();saved.add(name);records.push({name,receiptSeal:receipt.seal,valueSha256:digest(C(value))});
 }
 async function capture(name,fn,validate){
  check();let result;
  try{result=await fn();check();if(!validate(result))throw Error("OBSERVER_PREACTIVATION_COMPONENT");}
  catch(_){check();holds.push(name+"_REVIEW_REQUIRED");await record(name,{status:"COMPONENT_HOLD",reason:name+"_REVIEW_REQUIRED",gatePassed:false,releaseAuthorized:false});return null;}
  await record(name,result);return result;
 }
 const valid=(x,kind,scopeSeal)=>{if(!x||x.kind!==kind||x.scopeSeal!==scopeSeal||x.gatePassed!==false||x.releaseAuthorized!==false||!sha256(x.seal))return false;const {seal,...body}=x;return digest(C(body))===seal;};
 const drive={now:io.now,current,token:()=>io.driveToken(scope.driveSlot),fetch:io.driveFetch},script={now:io.now,current,readToken:()=>io.readToken(e.readSlot),executionToken:()=>io.executionToken(e.executionSlot),fetch:io.scriptFetch};
 const root=()=>observeWorkspaceRoot(k,drive),baseline=()=>observeW5Baseline(p,{now:io.now,current,driveToken:drive.token,driveFetch:io.driveFetch,gitFetch:io.gitFetch});
 const rootOK=x=>valid(x,"WORKSPACE_OWNER_WORKSPACE_ROOT_COMPONENT_V1",k.seal)&&x.rootId===r.workspaceRootId&&x.operationSeal===p.operationSeal&&x.identityVerified===true&&x.ancestryVerified===true&&x.ownerOnlyVerified===true&&x.uniquePathVerified===true;
 const baselineOK=x=>valid(x,"WORKSPACE_OWNER_W5_BASELINE_COMPONENT_V1",p.seal)&&x.operationSeal===p.operationSeal&&x.inputDescriptorSeal===p.descriptor.seal&&x.baselineHead===p.plan.baselineHead&&x.candidateHead===p.plan.candidateHead&&x.sourceBaselineVerified===true&&x.rollbackTreeIdentityVerified===true&&x.candidatePublished===false;
 const firstRoot=await capture("ROOT_OPEN",root,rootOK),firstBase=await capture("BASELINE_OPEN",baseline,baselineOK);
 const roster=await capture("ROSTER",()=>observeWriterRosterComponents(scope.rosterScope,r,scope.roster,{...io,current}),x=>valid(x,"WORKSPACE_OWNER_WRITER_ROSTER_COMPONENTS_V1",scope.rosterScope.seal)&&x.registrySeal===r.seal&&x.rosterSeal===scope.roster.seal&&Array.isArray(x.holds));
 const principal=roster?.currentPrincipals.find(x=>x.principalSha256===w.principalSha256);
 let rpcUncertain=!roster||roster.holds.some(x=>["CURRENT_PRINCIPAL_OBSERVATION_REQUIRED","CURRENT_PRINCIPAL_PREVIOUS_RPC_UNCERTAIN"].includes(x.reason));
 // A known active trigger or ambiguous principal blocks any further
 // scripts.run. Missing legacy evidence is preserved but does not stop
 // read-only observation of an otherwise paused, isolated V6.
 if(roster?.currentTriggerRosterVerified===true&&principal){
  for(const kind of w.scenarios){
   const x=await capture("W4_"+kind,()=>observeW4Artifact(w,kind,script),v=>{
    try{return reconcileW4ArtifactComponents(w,w4.concat([v])).components.length===w4.length+1;}catch(_){return false;}
   });
   if(!x){rpcUncertain=true;break;} // unknown execution: no retry and no more scripts.run
   w4.push(x);
  }
 }else holds.push("W4_CURRENT_PRINCIPAL_OR_TRIGGER_REVIEW");
 const set=reconcileW4ArtifactComponents(w,w4);await record("W4_SET",set);
 let closing=null,closedPrincipals=[];
 if(set.implementedCoverageComplete&&!rpcUncertain){
  const ordered=[e,...scope.rosterScope.principalEntries.filter(x=>x.scope.principalSha256!==w.principalSha256)];
  for(let i=0;i<ordered.length;i++){
   const entry=ordered[i],opening=roster.currentPrincipals.find(x=>x.principalSha256===entry.scope.principalSha256),name=i===0?"CURRENT_PRINCIPAL_CLOSE":"CURRENT_PRINCIPAL_CLOSE_"+String(i).padStart(3,"0");
   if(!opening){holds.push(name+"_OPENING_REQUIRED");continue;}
   const x=await capture(name,()=>observePrincipal(entry.scope,{now:io.now,current,readToken:()=>io.readToken(entry.readSlot),executionToken:()=>io.executionToken(entry.executionSlot),fetch:io.scriptFetch}),z=>z?.status==="OWNER_PRINCIPAL_COMPONENT_OBSERVED"&&z.scopeSeal===entry.scope.seal&&z.gatePassed===false&&z.releaseAuthorized===false&&z.observation?.scriptPropertiesSha256===opening.scriptPropertiesSha256&&z.observation?.userPropertiesSha256===opening.userPropertiesSha256&&C(z.observation.triggers)===C(opening.triggers)&&C(z.observation.legacyControls)===C(opening.legacyControls));
   if(!x){rpcUncertain=true;break;}
   if(i===0)closing=x;closedPrincipals.push(entry.scope.principalSha256);
  }
 }
 // Provider GETs remain safe after a failed read-only RPC. Do not claim
 // an atomic snapshot: even matching opening/closing pins cannot prove
 // that no transient mutation occurred between independent calls.
 const legacyReviews=[];
 for(let i=0;i<r.legacy.length;i++){
  const old=r.legacy[i],x=scope.legacyStateReviews.find(z=>z.writerId===old.writerId);
  if(!x){holds.push("LEGACY_"+i+"_CHECKPOINT_SCOPE_REQUIRED");continue;}
  const result=await capture("LEGACY_"+i+"_SUMMARY",()=>collectLegacyPreservationReview(x,r,{now:io.now,current,token:()=>io.driveToken(x.driveSlot),fetch:io.driveFetch,record:(name,value)=>record("LEGACY_"+i+"_"+name,value)}),z=>valid(z,"WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_V1",x.seal)&&z.writerId===old.writerId&&z.stateSha256===old.stoppedStateSha256);
  if(result){legacyReviews.push({writerId:old.writerId,known:result.known,currentRawPairs:result.currentRawPairs,revisionIndexes:result.revisionIndexes,retainedRevisionComponents:result.retainedRevisionComponents,checkpointStable:result.checkpointStable,holdCount:result.holds.length});holds.push("LEGACY_"+i+"_PRESERVATION_REVIEW_REQUIRED");}
 }
 const lastRoot=await capture("ROOT_CLOSE",root,rootOK),lastBase=await capture("BASELINE_CLOSE",baseline,baselineOK);
 const rootStable=!!firstRoot&&!!lastRoot&&firstRoot.rootIdentitySha256===lastRoot.rootIdentitySha256,baselineStable=!!firstBase&&!!lastBase&&firstBase.exactProofSha256===lastBase.exactProofSha256;
 if(!rootStable)holds.push("ROOT_DRIFT_OR_MISSING");
 if(!baselineStable)holds.push("BASELINE_DRIFT_OR_MISSING");
 if(!set.implementedCoverageComplete)holds.push("W4_ARTIFACT_COVERAGE_INCOMPLETE");
 if(!set.authorComponentSetComplete)holds.push("W4_AUTHOR_HISTORY_COMPONENTS_INCOMPLETE");
 if(!closing)holds.push("CURRENT_PRINCIPAL_CLOSING_READBACK_REQUIRED");
 const allCurrentPrincipalsStable=closedPrincipals.length===scope.roster.projects.find(x=>x.writerId===r.writerId).principals.length;
 if(!allCurrentPrincipalsStable)holds.push("ALL_CURRENT_PRINCIPALS_CLOSING_READBACK_REQUIRED");
 if(rpcUncertain)holds.push("OWNER_RPC_UNCERTAIN_INTERLOCK_REQUIRED");
 if(!roster?.allPrincipalsEnumerated||!roster?.allProjectsEnumerated)holds.push("LEGACY_PRINCIPAL_PROJECT_COVERAGE_REQUIRED");
 if(roster?.holds.length)holds.push("LEGACY_ROSTER_HOLDS");
 // Never erase the remaining safety obligations by collecting 20
 // terminal components or merely matching the baseline twice.
 holds.push("W4_CROSS_SCENARIO_HISTORY_AND_GATE_AUTHORITY_REQUIRED","LEGACY_PENDING_AND_ORIGINAL_HISTORY_REQUIRED","INDEPENDENT_PHASE_RECEIPT_AUTHORITY_REQUIRED");
 check();const result={schema:1,kind:"WORKSPACE_OWNER_PREACTIVATION_REVIEW_V1",status:"PREACTIVATION_COMPONENTS_COLLECTED_REVIEW_REQUIRED",scopeSeal:scope.seal,operationSeal:p.operationSeal,registrySeal:r.seal,startedAt:start,observedAt:io.now(),records,holds:[...new Set(holds)],rootStable,baselineStable,w4Components:w4.length,w4Missing:set.missingImplementedScenarios,w4AuthorComponentSetComplete:set.authorComponentSetComplete,currentPrincipalStable:!!closing,allCurrentPrincipalsStable,closedCurrentPrincipalCount:closedPrincipals.length,rpcUncertain,legacyHolds:roster?.holds.length??null,legacyReviews,atomicSnapshotVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return seal(result);
}



// Read existing private evidence, never recreate missing receipts or trust
// a terminal summary's counts. This is integrity/audit only; even a valid
// journal may have been fabricated outside the controlled execution.
function auditPreactivationReview(scope,result,rows){
 const {principalEntry:e}=preactivationReviewScope(scope),{seal,...b}=result||{},Ceq=(a,b)=>C(a)===C(b),H=sha256,t=x=>Number.isSafeInteger(x)&&x>=0,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(",");
 if(!keys(b,"schema,kind,status,scopeSeal,operationSeal,registrySeal,startedAt,observedAt,records,holds,rootStable,baselineStable,w4Components,w4Missing,w4AuthorComponentSetComplete,currentPrincipalStable,allCurrentPrincipalsStable,closedCurrentPrincipalCount,rpcUncertain,legacyHolds,legacyReviews,atomicSnapshotVerified,phaseAuthorityVerified,gatePassed,releaseAuthorized")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_PREACTIVATION_REVIEW_V1"||b.status!=="PREACTIVATION_COMPONENTS_COLLECTED_REVIEW_REQUIRED"||b.scopeSeal!==scope.seal||b.operationSeal!==scope.baselineScope.operationSeal||b.registrySeal!==scope.registry.seal||!H(seal)||digest(C(b))!==seal||!t(b.startedAt)||!t(b.observedAt)||b.observedAt<b.startedAt||b.observedAt-b.startedAt>3600000||b.atomicSnapshotVerified!==false||b.phaseAuthorityVerified!==false||b.gatePassed!==false||b.releaseAuthorized!==false||!Array.isArray(b.records)||!Array.isArray(rows)||rows.length!==b.records.length||rows.length>256||!Array.isArray(b.holds)||new Set(b.holds).size!==b.holds.length||!b.holds.every(x=>typeof x==="string"&&/^[A-Z0-9_]{1,150}$/.test(x)))throw Error("OBSERVER_REVIEW_JOURNAL_SUMMARY");
 const by=new Map(),sequence=[],holds=[];
 let previous=b.startedAt;
 for(const [i,row] of rows.entries()){
  const {seal:rs,...v}=row||{},ref=b.records[i];
  if(!keys(v,"schema,kind,scopeSeal,name,recordedAt,value,gatePassed,releaseAuthorized")||v.schema!==1||v.kind!=="WORKSPACE_PREACTIVATION_REVIEW_RECEIPT_V1"||v.scopeSeal!==scope.seal||!H(rs)||rs!==digest(C(v))||!t(v.recordedAt)||v.recordedAt<previous||v.recordedAt>b.observedAt||typeof v.name!=="string"||!/^[A-Z0-9_]{1,100}$/.test(v.name)||by.has(v.name)||v.gatePassed!==false||v.releaseAuthorized!==false||v.value?.gatePassed!==false||v.value?.releaseAuthorized!==false||!Ceq(ref,{name:v.name,receiptSeal:rs,valueSha256:digest(C(v.value))}))throw Error("OBSERVER_REVIEW_JOURNAL_RECEIPT");
  previous=v.recordedAt;by.set(v.name,v.value);sequence.push(v.name);
  if(v.value.status==="COMPONENT_HOLD"){
   const nested=/^LEGACY_\d+_(OBJECT_\d+)$/.exec(v.name);
   if(v.value.reason!==(nested?nested[1]:v.name)+"_REVIEW_REQUIRED")throw Error("OBSERVER_REVIEW_JOURNAL_HOLD");
   if(!nested)holds.push(v.value.reason);
  }
 }
 const read=(n,k,seal)=>{const x=by.get(n);if(!x)throw Error("OBSERVER_REVIEW_JOURNAL_MISSING");if(x.status==="COMPONENT_HOLD")return null;const {seal:s,...body}=x;if(x.kind!==k||x.scopeSeal!==seal||!H(s)||digest(C(body))!==s)throw Error("OBSERVER_REVIEW_JOURNAL_COMPONENT");return x;};
 const r=scope.registry,p=scope.baselineScope,k=scope.rootScope,w=scope.w4Scope,root=n=>{const x=read(n,"WORKSPACE_OWNER_WORKSPACE_ROOT_COMPONENT_V1",k.seal);if(x&&(x.operationSeal!==p.operationSeal||x.writerId!==r.writerId||x.rootId!==r.workspaceRootId||x.workspaceId!==k.workspaceId||!H(x.rootIdentitySha256)||x.fullInventoryVerified!==false||![x.identityVerified,x.ancestryVerified,x.ownerOnlyVerified,x.uniquePathVerified].every(v=>v===true)))throw Error("OBSERVER_REVIEW_JOURNAL_ROOT");return x;},base=n=>{const x=read(n,"WORKSPACE_OWNER_W5_BASELINE_COMPONENT_V1",p.seal);if(x&&(x.operationSeal!==p.operationSeal||x.inputDescriptorSeal!==p.descriptor.seal||x.baselineHead!==p.plan.baselineHead||x.candidateHead!==p.plan.candidateHead||x.sourceBaselineVerified!==true||x.rollbackTreeIdentityVerified!==true||x.candidatePublished!==false||!H(x.exactProofSha256)))throw Error("OBSERVER_REVIEW_JOURNAL_BASELINE");return x;};
 const ro=root("ROOT_OPEN"),rc=root("ROOT_CLOSE"),bo=base("BASELINE_OPEN"),bc=base("BASELINE_CLOSE"),roster=read("ROSTER","WORKSPACE_OWNER_WRITER_ROSTER_COMPONENTS_V1",scope.rosterScope.seal);
 if(roster&&(roster.registrySeal!==r.seal||roster.rosterSeal!==scope.roster.seal||!Array.isArray(roster.currentPrincipals)||!Array.isArray(roster.holds)||roster.allPrincipalsEnumerated!==false||roster.allProjectsEnumerated!==false))throw Error("OBSERVER_REVIEW_JOURNAL_ROSTER");
 const ordered=["ROOT_OPEN","BASELINE_OPEN","ROSTER"],w4=[],possible=roster?.currentTriggerRosterVerified===true&&roster.currentPrincipals.some(x=>x.principalSha256===w.principalSha256);
 let uncertain=!roster||roster.holds.some(x=>["CURRENT_PRINCIPAL_OBSERVATION_REQUIRED","CURRENT_PRINCIPAL_PREVIOUS_RPC_UNCERTAIN"].includes(x.reason));
 if(possible){
  for(const scenario of w.scenarios){
   const n="W4_"+scenario,x=by.get(n);if(!x)throw Error("OBSERVER_REVIEW_JOURNAL_W4");ordered.push(n);
   if(x.status==="COMPONENT_HOLD"){uncertain=true;break;}
   if(x.observation?.scenario!==scenario)throw Error("OBSERVER_REVIEW_JOURNAL_W4");w4.push(x);
  }
 }else holds.push("W4_CURRENT_PRINCIPAL_OR_TRIGGER_REVIEW");
 const set=reconcileW4ArtifactComponents(w,w4);ordered.push("W4_SET");
 if(!Ceq(by.get("W4_SET"),set))throw Error("OBSERVER_REVIEW_JOURNAL_W4_SET");
 let closed=0,primary=false;
 if(set.implementedCoverageComplete&&!uncertain){
  const principals=[e,...scope.rosterScope.principalEntries.filter(x=>x.scope.principalSha256!==w.principalSha256)];
  for(let i=0;i<principals.length;i++){
   const entry=principals[i],n=i===0?"CURRENT_PRINCIPAL_CLOSE":"CURRENT_PRINCIPAL_CLOSE_"+String(i).padStart(3,"0"),opening=roster.currentPrincipals.find(x=>x.principalSha256===entry.scope.principalSha256);
   if(!opening){holds.push(n+"_OPENING_REQUIRED");continue;}
   const x=by.get(n);if(!x)throw Error("OBSERVER_REVIEW_JOURNAL_PRINCIPAL");ordered.push(n);
   if(x.status==="COMPONENT_HOLD"){uncertain=true;break;}
   const o=x.observation,{seal:os,coverage,pendingPreservation,releaseAuthorized,...ob}=o||{};
   if(x.status!=="OWNER_PRINCIPAL_COMPONENT_OBSERVED"||x.scopeSeal!==entry.scope.seal||!H(os)||digest(C(ob))!==os||o.writerId!==r.writerId||o.principalSha256!==entry.scope.principalSha256||o.scriptPropertiesSha256!==opening.scriptPropertiesSha256||o.userPropertiesSha256!==opening.userPropertiesSha256||!Ceq(o.triggers,opening.triggers)||!Ceq(o.legacyControls,opening.legacyControls)||o.challenge===opening.challenge||coverage!=="CURRENT_PROJECT_AND_PRINCIPAL_ONLY"||pendingPreservation!=="NOT_OBSERVED"||releaseAuthorized!==false)throw Error("OBSERVER_REVIEW_JOURNAL_PRINCIPAL");
   closed++;if(i===0)primary=true;
  }
 }
 const legacyReviews=[];
 for(let i=0;i<r.legacy.length;i++){
  const old=r.legacy[i],x=scope.legacyStateReviews.find(z=>z.writerId===old.writerId),prefix="LEGACY_"+i+"_";
  if(!x){holds.push(prefix+"CHECKPOINT_SCOPE_REQUIRED");continue;}
  const z=read(prefix+"SUMMARY","WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_V1",x.seal);
  // A failed legacy read may have recorded a strict prefix of tasks.
  const state=by.get(prefix+"STATE");if(state){if(state.kind!=="LEGACY_APPROVED_CHECKPOINT_BYTES_OBSERVED"||state.stateSha256!==old.stoppedStateSha256||state.livePointerVerified!==false||state.bytesSha256!==x.state.bytesSha256||state.version!==x.state.version)throw Error("OBSERVER_REVIEW_JOURNAL_LEGACY");ordered.push(prefix+"STATE");}
  for(let j=0;j<x.observations.length;j++){
   const n="OBJECT_"+String(j).padStart(3,"0"),v=by.get(prefix+n);if(!v)break;
   if(!state||v.status!=="COMPONENT_HOLD"&&v.scopeSeal!==x.observations[j].seal)throw Error("OBSERVER_REVIEW_JOURNAL_LEGACY");ordered.push(prefix+n);
   if(z&&!Ceq(z.results[j],{name:n,scopeSeal:x.observations[j].seal,sha256:digest(C(v))}))throw Error("OBSERVER_REVIEW_JOURNAL_LEGACY");
  }
  ordered.push(prefix+"SUMMARY");
  if(z){if(!state||z.writerId!==old.writerId||z.stateSha256!==old.stoppedStateSha256||z.censusSha256!==state.censusSha256||z.results.length!==x.observations.length||z.results.some(q=>!by.has(prefix+q.name))||z.livePointerVerified!==false||z.pausedVerified!==false||z.pendingUnpreserved!==null||z.originalVersionHistoryVerified!==false)throw Error("OBSERVER_REVIEW_JOURNAL_LEGACY");legacyReviews.push({writerId:old.writerId,known:z.known,currentRawPairs:z.currentRawPairs,revisionIndexes:z.revisionIndexes,retainedRevisionComponents:z.retainedRevisionComponents,checkpointStable:z.checkpointStable,holdCount:z.holds.length});holds.push(prefix+"PRESERVATION_REVIEW_REQUIRED");}
 }
 ordered.push("ROOT_CLOSE","BASELINE_CLOSE");
 if(!Ceq(ordered,sequence))throw Error("OBSERVER_REVIEW_JOURNAL_ORDER");
 const rootStable=!!ro&&!!rc&&ro.rootIdentitySha256===rc.rootIdentitySha256,baselineStable=!!bo&&!!bc&&bo.exactProofSha256===bc.exactProofSha256,all=closed===scope.roster.projects.find(x=>x.writerId===r.writerId).principals.length;
 if(!rootStable)holds.push("ROOT_DRIFT_OR_MISSING");if(!baselineStable)holds.push("BASELINE_DRIFT_OR_MISSING");if(!set.implementedCoverageComplete)holds.push("W4_ARTIFACT_COVERAGE_INCOMPLETE");if(!set.authorComponentSetComplete)holds.push("W4_AUTHOR_HISTORY_COMPONENTS_INCOMPLETE");if(!primary)holds.push("CURRENT_PRINCIPAL_CLOSING_READBACK_REQUIRED");if(!all)holds.push("ALL_CURRENT_PRINCIPALS_CLOSING_READBACK_REQUIRED");if(uncertain)holds.push("OWNER_RPC_UNCERTAIN_INTERLOCK_REQUIRED");if(!roster?.allPrincipalsEnumerated||!roster?.allProjectsEnumerated)holds.push("LEGACY_PRINCIPAL_PROJECT_COVERAGE_REQUIRED");if(roster?.holds.length)holds.push("LEGACY_ROSTER_HOLDS");
 holds.push("W4_CROSS_SCENARIO_HISTORY_AND_GATE_AUTHORITY_REQUIRED","LEGACY_PENDING_AND_ORIGINAL_HISTORY_REQUIRED","INDEPENDENT_PHASE_RECEIPT_AUTHORITY_REQUIRED");
 if(b.rootStable!==rootStable||b.baselineStable!==baselineStable||b.w4Components!==w4.length||!Ceq(b.w4Missing,set.missingImplementedScenarios)||b.w4AuthorComponentSetComplete!==set.authorComponentSetComplete||b.currentPrincipalStable!==primary||b.allCurrentPrincipalsStable!==all||b.closedCurrentPrincipalCount!==closed||b.rpcUncertain!==uncertain||b.legacyHolds!==(roster?.holds.length??null)||!Ceq(b.legacyReviews,legacyReviews)||!Ceq(b.holds.slice().sort(),[...new Set(holds)].sort()))throw Error("OBSERVER_REVIEW_JOURNAL_SUMMARY_MISMATCH");
 const body={schema:1,kind:"WORKSPACE_OWNER_PREACTIVATION_JOURNAL_INTEGRITY_V1",scopeSeal:scope.seal,resultSeal:seal,recordsSha256:digest(C(rows)),receiptCount:rows.length,w4SetSeal:set.seal,rootStable,baselineStable,allCurrentPrincipalsStable:all,rpcUncertain:uncertain,holds:holds.slice().sort(),receiptIntegrityOnly:true,providerReobserved:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}
function readPreactivationJournal(scope,dir){
 const full=path.resolve(dir),st=fs.lstatSync(full),real=fs.realpathSync(full),repo=fs.realpathSync(path.join(__dirname,"../.."));
 if(!st.isDirectory()||st.isSymbolicLink()||process.platform!=="win32"&&(st.mode&0o077)!==0||real===repo||real.startsWith(repo+path.sep))throw Error("OBSERVER_REVIEW_JOURNAL_PRIVATE_DIR");
 const raw=new Map(),read=name=>{if(!/^(review|[A-Z0-9_]{1,100})\.json$/.test(name))throw Error("OBSERVER_REVIEW_JOURNAL_PATH");const p=path.join(real,name),x=fs.lstatSync(p);if(!x.isFile()||x.isSymbolicLink()||x.nlink!==1||x.size<1||x.size>24*1024*1024||process.platform!=="win32"&&(x.mode&0o077)!==0)throw Error("OBSERVER_REVIEW_JOURNAL_PRIVATE_FILE");const b=fs.readFileSync(p,"utf8");raw.set(name,b);return JSON.parse(b);};
 const result=read("review.json");if(!Array.isArray(result.records)||result.records.length>256)throw Error("OBSERVER_REVIEW_JOURNAL_SUMMARY");
 const rows=result.records.map(x=>read(x.name+".json")),audit=auditPreactivationReview(scope,result,rows);
 const stamp=s=>C([String(s.dev),String(s.ino),String(s.size),String(s.mtimeNs),String(s.ctimeNs),String(s.mode),String(s.nlink)]),stamps=new Map([...raw.keys()].map(n=>[n,stamp(fs.lstatSync(path.join(real,n),{bigint:true}))]));
 const current=(exact=false)=>{try{return fs.realpathSync(full)===real&&C(fs.readdirSync(real).sort())===C([...raw.keys()].sort())&&[...raw].every(([n,v])=>{const p=path.join(real,n),s=fs.lstatSync(p,{bigint:true});return s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&(process.platform==="win32"||(s.mode&0o077n)===0n)&&stamp(s)===stamps.get(n)&&(!exact||fs.readFileSync(p,"utf8")===v);});}catch(_){return false;}};
 if(!current(true))throw Error("OBSERVER_REVIEW_JOURNAL_CHANGED");
 return {result,rows,audit,current};
}

// Independent readback of the configured receipt index and actual private
// predecessor receipts. Shared GAS validators enforce the same envelope
// and metadata rules. None of these checks independently inspects a gate.
const releaseReceiptCore=vm.runInNewContext(source+"\n({index:v6WorkspaceReleaseReceiptIndexValid,meta:v6WorkspaceReleaseReceiptMetaValid,shape:v6WorkspaceReleaseReceiptShapeValid,w4Observation:v6WorkspaceW4ReceiptObservation,w4Commitment:v6WorkspaceW4ReceiptCommitmentValid,gates:v6WorkspacePreactivationGates,observe:v6WorkspaceReleaseIndexObservation});");
function phaseReceiptReviewScope(scope,review){
 const {principalEntry}=preactivationReviewScope(review),{seal,...b}=scope||{},r=review.registry,H=sha256,keys=(x,k)=>!!x&&Object.keys(x).sort().join(",")===k.split(",").sort().join(",");
 if(!keys(b,"schema,kind,ownerApproved,reviewScopeSeal,reviewResultSeal,phase,operationSeal,privateRootId,receiptFolderId,journalFolderId,policyPin,scopeSeal,index")||b.schema!==1||b.kind!=="WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_SCOPE_V1"||b.ownerApproved!==true||b.reviewScopeSeal!==review.seal||!H(b.reviewResultSeal)||b.operationSeal!==review.baselineScope.operationSeal||!releaseReceiptCore.gates(b.phase)||!H(b.policyPin)||!H(b.scopeSeal)||!H(seal)||digest(C(b))!==seal||![b.privateRootId,b.receiptFolderId,b.journalFolderId].every(id)||(b.privateRootId!==review.rootScope.myDriveId||new Set([b.privateRootId,b.receiptFolderId,b.journalFolderId,review.rootScope.workspaceId,review.rootScope.writeRootId,review.baselineScope.inputScope.folderId]).size!==6))throw Error("OBSERVER_PHASE_RECEIPT_SCOPE");
 const g={writerId:r.writerId,workspaceRootId:r.workspaceRootId,sourceSha256:r.sourceSha256,binding:r.binding,policyPin:b.policyPin,scopeSeal:b.scopeSeal};
 // Null is an explicit expected absence, never an empty successful index.
 if(b.index!==null&&!releaseReceiptCore.index(S,digest,b.index,g,b.receiptFolderId,b.phase))throw Error("OBSERVER_PHASE_RECEIPT_INDEX");
 if(b.index&&Object.values(b.index.entries).some(x=>[b.privateRootId,b.receiptFolderId,b.journalFolderId,review.rootScope.myDriveId,review.rootScope.workspaceId,review.rootScope.writeRootId,review.baselineScope.inputScope.folderId,review.baselineScope.descriptor.objectId].includes(x.objectId)))throw Error("OBSERVER_PHASE_RECEIPT_SCOPE");
 return {g,principalEntry,required:releaseReceiptCore.gates(b.phase)};
}
async function observeReleaseIndexCommitment(executable,principalSha256,io){
 const g=remoteScope(executable),start=io.now(),pin=C([executable,principalSha256]),current=()=>io.current()===true&&C([executable,principalSha256])===pin&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 if(!sha256(principalSha256)||!Number.isSafeInteger(start)||start<0||!current())throw Error("OBSERVER_PHASE_INDEX_SCOPE");
 const proof=await remotePreflight(g,{...io,current}),challenge=crypto.randomBytes(32).toString("hex"),token=io.executionToken(),sent=io.now();
 if(!current()||sent-start>=120000)throw Error("OBSERVER_PHASE_INDEX_SCOPE");
 const response=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",token,io.fetch,262144,"POST",{function:"novelV6WorkspaceOwnerReleaseIndexProbe",parameters:[challenge],devMode:false},120000-(sent-start)),received=io.now(),r=response?.response?.result,x=r?.observation,{seal,...b}=x||{};
 if(response?.done!==true||response.error||r?.status!=="WORKSPACE_OWNER_RELEASE_INDEX_COMPONENT"||r.gatePassed!==false||r.releaseAuthorized!==false||C(Object.keys(r).sort())!==C(["status","observation","gatePassed","releaseAuthorized"].sort())||!x||Object.keys(b).sort().join(",")!=="challenge,gatePassed,indexPresent,indexRawSha256,indexSha256,kind,observedAt,principalSha256,releaseAuthorized,schema,startedAt,writerId"||b.schema!==1||b.kind!=="WORKSPACE_LOCAL_RELEASE_INDEX_OBSERVATION_V1"||b.writerId!==g.scriptId||b.principalSha256!==principalSha256||b.challenge!==challenge||b.gatePassed!==false||b.releaseAuthorized!==false||typeof b.indexPresent!=="boolean"||(b.indexPresent?!sha256(b.indexSha256)||!sha256(b.indexRawSha256):b.indexSha256!==null||b.indexRawSha256!==null)||![b.startedAt,b.observedAt,received].every(Number.isSafeInteger)||b.startedAt<sent||b.observedAt<b.startedAt||received<b.observedAt||!sha256(seal)||digest(C(b))!==seal||!current())throw Error("OBSERVER_PHASE_INDEX_READBACK");
 const after=await remotePreflight(g,{...io,current});if(!current()||C(proof)!==C(after)||io.executionToken()!==token)throw Error("OBSERVER_PHASE_INDEX_CHANGED");
 return {schema:1,kind:"WORKSPACE_OWNER_RELEASE_INDEX_TRANSPORT_V1",source:proof,startedAt:start,finishedAt:io.now(),observation:x,gatePassed:false,releaseAuthorized:false};
}
// Actual GAS private binding uses the provider's MyDrive root and two
// distinct direct children, not a caller-chosen intermediate folder.
async function observePhaseReceiptBinding(scope,io){
 const fields="id,name,mimeType,version,parents,trashed,ownedByMe,shared,driveId",token=io.token(),base="https://www.googleapis.com/drive/v3/files/",ids=[scope.privateRootId,scope.receiptFolderId,scope.journalFolderId],folder="application/vnd.google-apps.folder";
 const current=()=>io.current()===true&&io.token()===token;
 async function read(k,sub,q){
  if(!current()||!["root",...ids].includes(k)||!["","/permissions"].includes(sub))throw Error("OBSERVER_PHASE_BINDING_SCOPE");
  const u=new URL(base+encodeURIComponent(k)+sub);for(const [a,b] of Object.entries(q))u.searchParams.set(a,b);
  const x=await remoteRead(u.toString(),token,io.fetch,262144);if(!current())throw Error("OBSERVER_PHASE_BINDING_REVOKED");return x;
 }
 const meta=k=>read(k,"",{fields,supportsAllDrives:"true"}),own=m=>m?.mimeType===folder&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^\d{1,40}$/.test(m.version);
 async function acl(k){const x=await read(k,"/permissions",{fields:"nextPageToken,permissions(id,type,role,deleted)",pageSize:"100",supportsAllDrives:"true"});if(x?.error||x.nextPageToken||!Array.isArray(x.permissions)||x.permissions.length!==1||!id(x.permissions[0].id)||x.permissions[0].role!=="owner"||x.permissions[0].type!=="user"||x.permissions[0].deleted===true)throw Error("OBSERVER_PHASE_BINDING_ACL");return digest(C(x.permissions));}
 const root=await meta("root"),receipt=await meta(ids[1]),journal=await meta(ids[2]);
 if(root?.id!==ids[0]||!own(root)||receipt?.id!==ids[1]||journal?.id!==ids[2]||!own(receipt)||!own(journal)||C(receipt.parents)!==C([ids[0]])||C(journal.parents)!==C([ids[0]]))throw Error("OBSERVER_PHASE_BINDING_IDENTITY");
 const ra=await acl(ids[1]),ja=await acl(ids[2]);if(!current())throw Error("OBSERVER_PHASE_BINDING_REVOKED");
 return {root,receipt,journal,ra,ja};
}

async function observePhaseReceiptComponents(scope,review,io){
 const {g,principalEntry:e,required}=phaseReceiptReviewScope(scope,review),audit=auditPreactivationReview(review,io.reviewResult,io.reviewRows);
 if(audit.resultSeal!==scope.reviewResultSeal||audit.rpcUncertain!==false)throw Error("OBSERVER_PHASE_REVIEW_JOURNAL");
 const start=io.now(),pin=C([scope,review]),token=io.driveToken(review.driveSlot),current=()=>io.current()===true&&C([scope,review])===pin&&io.driveToken(review.driveSlot)===token&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=120000;
 const check=()=>{if(!current())throw Error("OBSERVER_PHASE_RECEIPT_REVOKED");};
 if(typeof token!=="string"||!token||typeof io.record!=="function"||!current())throw Error("OBSERVER_PHASE_RECEIPT_SCOPE");
 const holds=[],receipts=[],records=[],observed=new Map(),w4Transport=io.reviewRows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET"&&x.value.status!=="COMPONENT_HOLD").map(x=>x.value),script={now:io.now,current,readToken:()=>io.readToken(e.readSlot),executionToken:()=>io.executionToken(e.executionSlot),fetch:io.scriptFetch},drive={now:io.now,current,token:()=>io.driveToken(review.driveSlot),fetch:io.driveFetch};
 async function record(name,value){check();await io.record(name,JSON.parse(C(value)));check();records.push({name,sha256:digest(C(value))});}
 const index=scope.index,expected=index===null?null:digest(C(index)),matches=x=>x.observation.indexPresent===(index!==null)&&x.observation.indexSha256===expected;
 const first=await observeReleaseIndexCommitment(e.scope.executable,e.scope.principalSha256,script);
 await record("INDEX_OPEN",first);
 if(!matches(first))holds.push("CONFIGURED_INDEX_MISMATCH");
 if(index===null)holds.push("REQUIRED_GATE_RECEIPTS_ABSENT");
 // Never accept receipts merely because the supplied index is sealed.
 // The exact current installed index must have been read by the RPC.
 let bindingOpen=null,bindingStable=false;
 if(matches(first)&&index!==null){
  try{bindingOpen=await observePhaseReceiptBinding(scope,drive);}catch(_){check();holds.push("PRIVATE_RECEIPT_JOURNAL_BINDING_REQUIRED");}
  await record("BINDING_OPEN",{bindingSha256:bindingOpen?digest(C(bindingOpen)):null,bindingVerified:!!bindingOpen,gatePassed:false,releaseAuthorized:false});
 }
 if(bindingOpen){
  for(const gate of required){
   const p=index.entries[gate],spec={id:p.objectId,parentId:scope.receiptFolderId,version:p.version,mime:"application/json",bytes:p.bytes,bytesSha256:p.sha256};
   let value;
   try{
    const x=await observePrivateDriveObject(spec,drive,{kind:"RAW"});check();
    if(!releaseReceiptCore.meta(S,x.before,p,gate,g.writerId,scope.receiptFolderId)||!releaseReceiptCore.meta(S,x.after,p,gate,g.writerId,scope.receiptFolderId)||x.rootId!==review.rootScope.myDriveId||C(x.parent.parents)!==C([scope.privateRootId])||x.parent.version!==bindingOpen.receipt.version)throw Error("OBSERVER_PHASE_RECEIPT_METADATA");
    const receipt=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(x.bytes)));
    if(!releaseReceiptCore.shape(receipt,gate,g)||gate==="W4_ISOLATED_CLOUD"&&!releaseReceiptCore.w4Commitment(S,digest,receipt,g))throw Error("OBSERVER_PHASE_RECEIPT_SHAPE");
    const terminalContract=gate==="W4_ISOLATED_CLOUD"?compareW4TerminalReceiptArtifacts(review.w4Scope,w4Transport,receipt.artifacts):null;
    if(terminalContract&&!terminalContract.terminalSubsetMatches)holds.push("W4_TERMINAL_ARTIFACT_CONTRACT_INCOMPLETE_OR_MISMATCH");
    observed.set(gate,{x,spec});
    value={schema:1,kind:"WORKSPACE_OWNER_RELEASE_RECEIPT_BYTES_COMPONENT_V1",gate,indexSeal:index.seal,receiptSha256:p.sha256,metadataSha256:digest(C(x.before)),ancestrySha256:x.ancestrySha256,observationSha256:receipt.observationSha256,artifacts:receipt.artifacts,terminalContract,observedAt:x.observedAt,receiptBytesVerified:true,independentGateInspectionVerified:false,gatePassed:false,releaseAuthorized:false};
   }catch(_){check();holds.push(gate+"_RECEIPT_READBACK_REQUIRED");value={status:"COMPONENT_HOLD",reason:gate+"_RECEIPT_READBACK_REQUIRED",gatePassed:false,releaseAuthorized:false};}
   await record(gate,value);if(value.receiptBytesVerified)receipts.push(value);
  }
  // Re-read every object after the entire set, then recheck the installed
  // index. This fences cross-object drift without claiming atomicity.
  for(const [gate,{x,spec}] of observed){
   try{
    const y=await observePrivateDriveObject(spec,drive,{kind:"RAW",metadataOnly:true});check();
    if(C(x.after)!==C(y.before)||x.ancestrySha256!==y.ancestrySha256)throw Error("OBSERVER_PHASE_RECEIPT_CHANGED");
   }catch(_){check();holds.push(gate+"_RECEIPT_CHANGED");}
  }
  let endBinding=null;try{endBinding=await observePhaseReceiptBinding(scope,drive);bindingStable=C(endBinding)===C(bindingOpen);}catch(_){check();}
  await record("BINDING_CLOSE",{bindingSha256:endBinding?digest(C(endBinding)):null,bindingVerified:bindingStable,gatePassed:false,releaseAuthorized:false});
  if(!bindingStable)holds.push("PRIVATE_RECEIPT_JOURNAL_BINDING_CHANGED");
 }
 const last=await observeReleaseIndexCommitment(e.scope.executable,e.scope.principalSha256,script);await record("INDEX_CLOSE",last);
 const stable=matches(first)&&matches(last)&&first.observation.indexRawSha256===last.observation.indexRawSha256&&first.observation.challenge!==last.observation.challenge;
 if(!stable)holds.push("CONFIGURED_INDEX_CHANGED_OR_UNVERIFIED");
 // The private folder binding is only identity/ACL, not journal content
 // or the independent gate-specific historical evidence.
 if(receipts.length!==required.length)holds.push("PREDECESSOR_RECEIPTS_INCOMPLETE");
 holds.push("PRIVATE_JOURNAL_CONTENT_AND_GATE_ARTIFACT_INSPECTION_REQUIRED","FULL_LEGACY_STOP_DRAIN_AND_HISTORY_REQUIRED","INDEPENDENT_PHASE_AUTHORITY_REQUIRED");
 check();const body={schema:1,kind:"WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_V1",scopeSeal:scope.seal,reviewScopeSeal:review.seal,reviewResultSeal:scope.reviewResultSeal,reviewJournalAuditSeal:audit.seal,operationSeal:scope.operationSeal,phase:scope.phase,indexStable:stable,privateFolderBindingVerified:bindingStable,indexPresent:index!==null,required,receiptComponents:receipts.map(x=>({gate:x.gate,receiptSha256:x.receiptSha256,observationSha256:x.observationSha256,artifactCount:x.artifacts.length,terminalContract:x.terminalContract?{seal:x.terminalContract.seal,terminalSubsetMatches:x.terminalContract.terminalSubsetMatches,recomputedArtifactCount:x.terminalContract.recomputedArtifactCount,uninspectedKinds:x.terminalContract.uninspectedKinds}:null})),records,holds:[...new Set(holds)],startedAt:start,observedAt:io.now(),receiptBytesVerified:stable&&bindingStable&&receipts.length===required.length&&!holds.some(h=>h.endsWith("_RECEIPT_CHANGED")),atomicSnapshotVerified:false,independentGateInspectionVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:digest(C(body))};
}

// The entire history + receipt review owns one durable local interlock.
// Recheck the configured index before any long history read, reconstruct
// only from actual hash-matched synthetic RPC state and REST objects, then
// re-read actual indexed receipt bytes with the ordinary 120s reader.
// An ambiguous scripts.run aborts the entire invocation (no retry).
// Final author-specific fence, after all author/queue pointer probes.
// Reobserve every declared current principal against its audited closing
// snapshot. Then reread all indexed receipt bytes, not just the index.
// An uncertain RPC aborts; a changed receipt is an explicit hold.
async function closePhaseAuthorEvidence(scope,review,io,phaseRows,principalPins,record,current){
 const {g,principalEntry:e,required}=phaseReceiptReviewScope(scope,review),by=new Map(io.reviewRows.map(r=>[r.name,r.value])),roster=by.get("ROSTER"),drive={now:io.now,current,token:()=>io.driveToken(review.driveSlot),fetch:io.driveFetch},ordered=[e,...review.rosterScope.principalEntries.filter(x=>x.scope.principalSha256!==e.scope.principalSha256)],challenges=new Set(),principals=[];
 for(const r of io.reviewRows){const ch=r.value?.observation?.challenge;if(ch)challenges.add(ch);}
 for(const p of roster?.currentPrincipals||[])challenges.add(p.challenge);
 for(const [i,entry] of ordered.entries()){
  const name=i===0?"CURRENT_PRINCIPAL_CLOSE":"CURRENT_PRINCIPAL_CLOSE_"+String(i).padStart(3,"0"),old=by.get(name),p=principalPins.get(entry.scope.principalSha256);
  if(!old||old.status!=="OWNER_PRINCIPAL_COMPONENT_OBSERVED"||!p||!current())throw Error("OBSERVER_W4_AUTHOR_PRINCIPAL_BASELINE_REQUIRED");
  const x=await observePrincipal(entry.scope,{now:io.now,current,readToken:()=>p.read,executionToken:()=>p.exec,fetch:io.scriptFetch}),z=x.observation,b=old.observation;
  await record("HISTORY_AUTHOR_PRINCIPAL_CLOSE_"+String(i).padStart(3,"0"),x);
  if(!current()||C(x.source)!==C(old.source)||z.principalSha256!==b.principalSha256||z.scriptPropertiesSha256!==b.scriptPropertiesSha256||z.userPropertiesSha256!==b.userPropertiesSha256||C(z.triggers)!==C(b.triggers)||C(z.legacyControls)!==C(b.legacyControls)||challenges.has(z.challenge)||z.startedAt<b.observedAt)throw Error("OBSERVER_W4_AUTHOR_PRINCIPAL_CHANGED");
  challenges.add(z.challenge);principals.push({principalSha256:z.principalSha256,observationSeal:z.seal});
 }
 // A first receipt cannot be required as evidence of its own creation.
 // Still reobserve every declared principal, and require the actual
 // installed index to have remained absent throughout this review.
 if(scope.index===null&&scope.phase==="PRODUCTION_MIGRATION"){
  const a=phaseRows.get("INDEX_OPEN"),z=phaseRows.get("INDEX_CLOSE"),indexAbsent=a?.observation?.indexPresent===false&&z?.observation?.indexPresent===false&&a.observation.indexSha256===null&&z.observation.indexSha256===null&&a.observation.indexRawSha256===null&&z.observation.indexRawSha256===null&&a.observation.challenge!==z.observation.challenge;
  const body={schema:1,kind:"WORKSPACE_OWNER_PHASE_AUTHOR_CLOSING_V1",scopeSeal:scope.seal,principals,principalsStable:principals.length===ordered.length,receipts:[],receiptStable:false,indexAbsent,bindingSha256:null,atomicSnapshotVerified:false,gatePassed:false,releaseAuthorized:false},result={...body,seal:digest(C(body))};
  await record("HISTORY_AUTHOR_RECEIPTS_CLOSE",result);return result;
 }
 let binding=null,receiptStable=true;const receipts=[];
 try{
  const before=phaseRows.get("BINDING_CLOSE");binding=await observePhaseReceiptBinding(scope,drive);
  if(before?.bindingVerified!==true||digest(C(binding))!==before.bindingSha256)throw Error("OBSERVER_W4_AUTHOR_RECEIPT_BINDING_CHANGED");
  for(const gate of required){
   const old=phaseRows.get(gate),p=scope.index.entries[gate],spec={id:p.objectId,parentId:scope.receiptFolderId,version:p.version,mime:"application/json",bytes:p.bytes,bytesSha256:p.sha256},x=await observePrivateDriveObject(spec,drive,{kind:"RAW"});
   if(old?.receiptBytesVerified!==true||old.receiptSha256!==p.sha256||!releaseReceiptCore.meta(S,x.before,p,gate,g.writerId,scope.receiptFolderId)||!releaseReceiptCore.meta(S,x.after,p,gate,g.writerId,scope.receiptFolderId)||x.rootId!==scope.privateRootId||digest(C(x.before))!==old.metadataSha256||x.ancestrySha256!==old.ancestrySha256||x.parent.version!==binding.receipt.version)throw Error("OBSERVER_W4_AUTHOR_RECEIPT_CHANGED");
   receipts.push({gate,receiptSha256:p.sha256,metadataSha256:old.metadataSha256,ancestrySha256:old.ancestrySha256});
  }
  if(C(await observePhaseReceiptBinding(scope,drive))!==C(binding))throw Error("OBSERVER_W4_AUTHOR_RECEIPT_BINDING_CHANGED");
 }catch(_){if(!current())throw Error("OBSERVER_PHASE_HISTORY_REVOKED");receiptStable=false;}
 const body={schema:1,kind:"WORKSPACE_OWNER_PHASE_AUTHOR_CLOSING_V1",scopeSeal:scope.seal,principals,principalsStable:principals.length===ordered.length,receipts,receiptStable:receiptStable&&receipts.length===required.length,bindingSha256:binding?digest(C(binding)):null,atomicSnapshotVerified:false,gatePassed:false,releaseAuthorized:false},result={...body,seal:digest(C(body))};
 await record("HISTORY_AUTHOR_RECEIPTS_CLOSE",result);return result;
}
async function observePhaseReceiptWithHistory(scope,review,io){
 const {principalEntry:e,g}=phaseReceiptReviewScope(scope,review),audit=auditPreactivationReview(review,io.reviewResult,io.reviewRows);
 if(audit.resultSeal!==scope.reviewResultSeal||audit.rpcUncertain!==false||typeof io.record!=="function")throw Error("OBSERVER_PHASE_REVIEW_JOURNAL");
 const start=io.now(),pin=C([scope,review]),driveToken=io.driveToken(review.driveSlot),readToken=io.readToken(e.readSlot),executionToken=io.executionToken(e.executionSlot);
 const principalPins=new Map((io.includeAuthorHistory===true?review.rosterScope.principalEntries:[]).map(p=>[p.scope.principalSha256,{read:io.readToken(p.readSlot),exec:io.executionToken(p.executionSlot),readSlot:p.readSlot,execSlot:p.executionSlot}]));
 const current=()=>io.current()===true&&C([scope,review])===pin&&io.driveToken(review.driveSlot)===driveToken&&io.readToken(e.readSlot)===readToken&&io.executionToken(e.executionSlot)===executionToken&&[...principalPins.values()].every(p=>typeof p.read==="string"&&p.read&&typeof p.exec==="string"&&p.exec&&io.readToken(p.readSlot)===p.read&&io.executionToken(p.execSlot)===p.exec)&&Number.isSafeInteger(io.now())&&io.now()>=start&&io.now()-start<=3600000;
 const check=()=>{if(!current())throw Error("OBSERVER_PHASE_HISTORY_REVOKED");};check();
 const journal=[],record=async(name,value)=>{check();const copy=JSON.parse(C(value));await io.record(name,copy);check();journal.push({name,sha256:digest(C(value))});};
 const script={now:io.now,current,readToken:()=>readToken,executionToken:()=>executionToken,fetch:io.scriptFetch},drive={now:io.now,current,token:()=>driveToken,fetch:io.driveFetch},w4Transport=io.reviewRows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET"&&x.value.status!=="COMPONENT_HOLD").map(x=>x.value),components=[],covered=new Set(),holds=[],queueInputs=[];
 const includeAuthor=io.includeAuthorHistory===true;let authorComponent=null,authorInput=null,authorClosing=null;
 const opening=await observeReleaseIndexCommitment(e.scope.executable,e.scope.principalSha256,script);await record("HISTORY_INDEX_OPEN",opening);
 const expected=scope.index===null?null:digest(C(scope.index)),matched=opening.observation.indexPresent===(scope.index!==null)&&opening.observation.indexSha256===expected,firstW4Draft=includeAuthor&&scope.phase==="PRODUCTION_MIGRATION"&&scope.index===null&&matched&&opening.observation.indexRawSha256===null;
 if(matched&&(scope.index!==null||firstW4Draft)){
  for(const scenario of ["UNIFIED_LITERAL_PREVIEW","UNIFIED_LITERAL_QUEUE"]){
   if(covered.has(scenario)||!w4Transport.some(x=>x.observation.scenario===scenario))continue;
   // Do not catch uncertain RPCs or retry them; leave the interlock held.
   const input=await acquireW4QueueHistoryInput(review.w4Scope,w4Transport,scenario,script);check();
   if(input.scope.myDriveId!==review.rootScope.myDriveId||[scope.receiptFolderId,review.rootScope.workspaceId,review.rootScope.writeRootId,review.baselineScope.inputScope.folderId].includes(input.scope.journalFolderId))throw Error("OBSERVER_W4_QUEUE_HISTORY_ROOT");
   await record("HISTORY_INPUT_"+scenario,input); // private only
   queueInputs.push(input);
   const component=await observeW4QueueHistory(input.scope,review.w4Scope,w4Transport,drive);
   await record("HISTORY_COMPONENT_"+scenario,component);components.push(component);for(const m of component.matched)covered.add(m.scenario);
  }
  if(includeAuthor&&w4Transport.some(x=>x.observation.scenario==="WHEEL_ADMISSION")){
   const input=await acquireW4AuthorHistoryInput(review.w4Scope,w4Transport,script);check();
   if(input.scope.myDriveId!==review.rootScope.myDriveId||[scope.receiptFolderId,review.rootScope.workspaceId,review.rootScope.writeRootId,review.baselineScope.inputScope.folderId].includes(input.scope.journalFolderId)||[review.rootScope.workspaceId,review.rootScope.writeRootId].includes(input.scope.state.context.root.workspaceId)||[review.rootScope.workspaceId,review.rootScope.writeRootId].includes(input.scope.state.context.root.writeRootId))throw Error("OBSERVER_W4_AUTHOR_HISTORY_ROOT");
   await record("HISTORY_INPUT_WHEEL_ADMISSION",input);authorInput=input;authorComponent=await observeW4AuthorHistory(input.scope,review.w4Scope,w4Transport,{...drive,gitFetch:io.gitFetch,inspectPrewrite:true,inspectNative:true,inspectFinal:true,inspectProvider:true});await record("HISTORY_COMPONENT_WHEEL_ADMISSION",authorComponent);
  }
 }else holds.push("W4_HISTORY_INDEX_ABSENT_OR_MISMATCH");
 const phaseRows=new Map(),phase=await observePhaseReceiptComponents(scope,review,{...io,current,record:async(name,value)=>{phaseRows.set(name,JSON.parse(C(value)));await record("PHASE_"+name,value);}});
 // Independently reacquire the exact author/queue pointers and principal after
 // provider and receipt reads. Never treat cached heads as live pointers.
 if(authorInput){authorClosing=await acquireW4AuthorHistoryInput(review.w4Scope,w4Transport,script);await record("HISTORY_INPUT_WHEEL_ADMISSION_CLOSE",authorClosing);if(C(authorClosing.scope)!==C(authorInput.scope)||C(authorClosing.receipt.source)!==C(authorInput.receipt.source)||authorClosing.receipt.inputObservationSeal===authorInput.receipt.inputObservationSeal||authorClosing.receipt.startedAt<authorInput.receipt.observedAt)throw Error("OBSERVER_W4_AUTHOR_LIVE_POINTER_CHANGED");}
 const authorPointerStable=!!authorInput&&!!authorClosing;
 // A receipt/index read can itself race with the later pointer probe. Close
 // every distinct history input, then re-read the installed index again.
 // Fresh challenges bind each observation; this remains non-atomic.
 for(const input of queueInputs){
  const end=await acquireW4QueueHistoryInput(review.w4Scope,w4Transport,input.scope.scenario,script);
  await record("HISTORY_INPUT_"+input.scope.scenario+"_CLOSE",end);
  if(C(end.scope)!==C(input.scope)||C(end.receipt.source)!==C(input.receipt.source)||end.receipt.inputObservationSeal===input.receipt.inputObservationSeal||end.receipt.startedAt<input.receipt.observedAt)throw Error("OBSERVER_W4_QUEUE_LIVE_POINTER_CHANGED");
 }
 const authorClosure=includeAuthor&&authorPointerStable&&(phase.receiptBytesVerified||firstW4Draft&&phase.indexStable&&phase.indexPresent===false)?await closePhaseAuthorEvidence(scope,review,io,phaseRows,principalPins,record,current):null;
 const historyReceiptStable=phase.receiptBytesVerified&&(!includeAuthor||authorClosure?.principalsStable===true&&authorClosure?.receiptStable===true);
 if(includeAuthor&&!authorClosure?.principalsStable)holds.push("W4_AUTHOR_CLOSING_PRINCIPAL_REQUIRED");
 if(includeAuthor&&!authorClosure?.receiptStable)holds.push("W4_AUTHOR_CLOSING_RECEIPT_REQUIRED");
 const finalIndex=await observeReleaseIndexCommitment(e.scope.executable,e.scope.principalSha256,script);await record("HISTORY_INDEX_CLOSE",finalIndex);
 const w4=phaseRows.get("W4_ISOLATED_CLOUD"),opening2=phaseRows.get("INDEX_OPEN"),closing=phaseRows.get("INDEX_CLOSE");
 const indexStable=matched&&phase.indexStable===true&&opening.observation.indexRawSha256===opening2?.observation.indexRawSha256&&opening.observation.indexRawSha256===closing?.observation.indexRawSha256&&finalIndex.observation.indexPresent===opening.observation.indexPresent&&finalIndex.observation.indexSha256===opening.observation.indexSha256&&finalIndex.observation.indexRawSha256===opening.observation.indexRawSha256&&new Set([opening.observation.challenge,opening2?.observation.challenge,closing?.observation.challenge,finalIndex.observation.challenge]).size===4;
 if(!indexStable)holds.push("W4_HISTORY_CONFIGURED_INDEX_CHANGED");
 // This is the same independently observed history, not a new test path.
 // Only an explicit first-W4 review with stable absence can prepare it.
 let w4ReceiptDraft=null;
 if(firstW4Draft&&indexStable&&authorPointerStable&&authorClosure?.indexAbsent===true&&authorClosure.principalsStable===true){
  w4ReceiptDraft=buildW4ReceiptDraft(review.w4Scope,g,w4Transport,components,authorComponent,{indexAbsent:true,indexStable:true,principalsStable:true,authorPointerStable:true,seal:authorClosure.seal});
  if(w4ReceiptDraft)await record("W4_RECEIPT_CANDIDATE",w4ReceiptDraft);
  else holds.push("W4_RECEIPT_DRAFT_EVIDENCE_INCOMPLETE");
 }
 let exactW4Replay=null;
 if(includeAuthor&&indexStable&&authorPointerStable&&historyReceiptStable&&authorClosure?.principalsStable===true){
  exactW4Replay=compareInstalledW4Receipt(review.w4Scope,g,w4Transport,components,authorComponent,{indexAbsent:false,indexStable:true,principalsStable:true,authorPointerStable:true,receiptsStable:true,seal:authorClosure.seal},w4);
  if(exactW4Replay)await record("W4_EXACT_ARTIFACT_REPLAY",exactW4Replay);
  else holds.push("W4_EXACT_ARTIFACT_REPLAY_REQUIRED");
 }
 const contract=w4?.receiptBytesVerified===true?compareW4ProviderJournalArtifacts(review.w4Scope,w4Transport,components,w4.artifacts):null;
 if(contract)await record("W4_PROVIDER_JOURNAL_CONTRACT",contract);
 if(!contract?.providerJournalSubsetMatches)holds.push("W4_PROVIDER_JOURNAL_SUBSET_INCOMPLETE_OR_MISMATCH");
 const authorContract=includeAuthor&&w4?.receiptBytesVerified===true?compareW4AuthorJournalArtifact(review.w4Scope,w4Transport,authorComponent,w4.artifacts):null;
 if(authorContract)await record("W4_AUTHOR_JOURNAL_CONTRACT",authorContract);
 if(includeAuthor&&!authorContract?.artifactMatches)holds.push("W4_AUTHOR_JOURNAL_SUBSET_INCOMPLETE_OR_MISMATCH");
 if(includeAuthor&&!authorContract?.gitArtifactMatches)holds.push("W4_AUTHOR_GIT_SUBSET_INCOMPLETE_OR_MISMATCH");
 if(includeAuthor&&!authorContract?.prewriteArtifactMatches)holds.push("W4_AUTHOR_PREWRITE_SUBSET_INCOMPLETE_OR_MISMATCH");
 if(includeAuthor&&!authorContract?.nativeArtifactMatches)holds.push("W4_AUTHOR_NATIVE_ARCHIVE_SUBSET_INCOMPLETE_OR_MISMATCH");
 if(includeAuthor&&!authorPointerStable)holds.push("W4_AUTHOR_LIVE_POINTER_READBACK_REQUIRED");
 if(includeAuthor&&authorComponent?.finalDocsVerified!==true)holds.push("W4_AUTHOR_FINAL_DOCS_REQUIRED");
 if(includeAuthor&&!authorContract?.providerTerminalReceiptSubsetMatches)holds.push("W4_AUTHOR_PROVIDER_TERMINALS_SUBSET_INCOMPLETE_OR_MISMATCH");
 if(!phase.receiptBytesVerified)holds.push("W4_HISTORY_RECEIPT_READBACK_REQUIRED");
 const body={schema:1,kind:"WORKSPACE_OWNER_PHASE_HISTORY_REVIEW_V1",scopeSeal:scope.seal,reviewScopeSeal:review.seal,reviewResultSeal:audit.resultSeal,phase:scope.phase,phaseReviewSeal:phase.seal,phaseReview:phase,historyIndexStable:indexStable,historyComponents:components.map(x=>({seal:x.seal,scenario:x.scenario,matched:x.matched.map(m=>m.scenario),objects:x.objects})),historyContract:contract,...(includeAuthor?{authorHistoryComponentSeal:authorComponent?.seal??null,authorClosingEvidenceSeal:authorClosure?.seal??null,authorClosingPrincipalsStable:authorClosure?.principalsStable===true,authorClosingReceiptsStable:authorClosure?.receiptStable===true,authorFinalDocsSeal:authorComponent?.finalDocs?.seal??null,authorFinalDocsReobserved:indexStable&&authorPointerStable&&historyReceiptStable&&authorComponent?.finalDocsVerified===true,authorHistoryContract:authorContract,authorProviderTerminalReceiptSubsetMatches:indexStable&&authorPointerStable&&historyReceiptStable&&authorContract?.providerTerminalReceiptSubsetMatches===true,authorLivePointerReobserved:authorPointerStable,authorClosingInputTransportSeal:authorClosing?.receipt.seal??null,authorJournalReceiptSubsetMatches:indexStable&&authorPointerStable&&historyReceiptStable&&authorContract?.artifactMatches===true,authorGitReceiptSubsetMatches:indexStable&&authorPointerStable&&historyReceiptStable&&authorContract?.gitArtifactMatches===true,authorPrewriteReceiptSubsetMatches:indexStable&&authorPointerStable&&historyReceiptStable&&authorContract?.prewriteArtifactMatches===true,authorNativeArchiveReceiptSubsetMatches:indexStable&&authorPointerStable&&historyReceiptStable&&authorContract?.nativeArtifactMatches===true}:{}),records:journal,holds:[...new Set([...holds,...phase.holds])],startedAt:start,observedAt:io.now(),w4ReceiptDraftSeal:w4ReceiptDraft?.seal??null,w4ReceiptDraftPrepared:!!w4ReceiptDraft,w4ExactArtifactReplaySeal:exactW4Replay?.seal??null,w4ExactArtifactSetReobserved:!!exactW4Replay,providerJournalSubsetObserved:components.length>0,providerJournalReceiptSubsetMatches:indexStable&&historyReceiptStable&&contract?.providerJournalSubsetMatches===true,receiptBytesVerified:indexStable&&historyReceiptStable,atomicSnapshotVerified:false,fullProviderHistoryVerified:false,independentGateInspectionVerified:false,phaseAuthorityVerified:false,gatePassed:false,releaseAuthorized:false};check();
 return {...body,seal:digest(C(body))};
}

// W5 request transport is separate from ordinary remoteRun. It may only
// consume an independently issued exact ticket and an installed scope.
// It is an integration library: no CLI or live server endpoint is enabled
// until the independent full phase authority and native sender are wired.
const dispatchCore=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"workspace_sync_core.js"),"utf8")+"\n"+source+"\n({valid:v6WorkspaceW5DispatchScopeValid,request:v6WorkspaceW5DispatchRequest,dispatch:createV6WorkspaceW5Dispatch});");
function createW5DispatchRemoteClient(scope,ticket,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),time=x=>Number.isSafeInteger(x)&&x>=0,eq=(a,b)=>C(a)===C(b);
 const {seal,...body}=scope||{},g=remoteScope(scope?.executable),d=scope?.dispatchScope,{seal:ts,...tb}=ticket||{};
 if(!scope||Object.keys(body).sort().join(",")!=="dispatchScope,executable,kind,ownerApproved,schema"||scope.schema!==1||scope.kind!=="WORKSPACE_OWNER_W5_EXECUTABLE_V1"||scope.ownerApproved!==true||!H(seal)||digest(C(body))!==seal||!dispatchCore.valid(S,digest,d)||d.writerId!==g.scriptId||d.sourceSha256!==g.codeSha256||!ticket||ticket.schema!==1||ticket.kind!=="WORKSPACE_W5_NATIVE_DISPATCH_V1"||ticket.state!=="ISSUED"||ticket.claimId!==null||ticket.claimedAt!==null||ticket.claimExpiresAt!==null||ts!==d.ticketSeal||digest(C(tb))!==ts||ticket.writerId!==d.writerId||ticket.sourceSha256!==d.sourceSha256||ticket.operationSeal!==d.operationSeal||ticket.grantSeal!==d.grantSeal||ticket.expiresAt!==d.expiresAt||![ticket.challengeHash,ticket.descriptorSeal,ticket.pendingSha256,ticket.evidenceSha256,ticket.manifestSha256,ticket.scopeSeal].every(H)||![ticket.baselineHead,ticket.candidateHead].every(G)||ticket.baselineHead===ticket.candidateHead||!time(ticket.issuedAt)||!time(ticket.expiresAt)||!time(ticket.grantExpiresAt)||ticket.expiresAt>Math.min(ticket.issuedAt+600000,ticket.grantExpiresAt)||typeof io.read!=="function"||typeof io.begin!=="function"||typeof io.finish!=="function")throw Error("OBSERVER_W5_REMOTE_SCOPE");
 const pin=C([scope,ticket]),current=()=>io.current()===true&&C([scope,ticket])===pin&&time(io.now())&&io.now()>=ticket.issuedAt&&io.now()<ticket.expiresAt;
 function validateClaim(q,id,started,now){
  if(!q||!time(q.claimedAt)||!time(q.claimExpiresAt)||q.claimedAt<started||q.claimedAt>now||q.claimExpiresAt<=now||q.claimExpiresAt>Math.min(q.claimedAt+120000,ticket.expiresAt))return false;
  const b={...tb,state:"CLAIMED",claimId:id,claimedAt:q.claimedAt,claimExpiresAt:q.claimExpiresAt};
  return eq(q,{...b,seal:digest(C(b))});
 }
 function validatePermit(v,q,id,now){
  if(!v||!time(v.observedAt)||!time(v.expiresAt)||v.observedAt<q.claimedAt||v.observedAt>now||v.expiresAt<=now||v.expiresAt>Math.min(v.observedAt+15000,q.claimExpiresAt))return false;
  const b={schema:1,kind:"WORKSPACE_W5_NATIVE_DISPATCH_CHECK_V1",claimSeal:q.seal,claimId:id,operationSeal:ticket.operationSeal,writerId:ticket.writerId,sourceSha256:ticket.sourceSha256,grantSeal:ticket.grantSeal,descriptorSeal:ticket.descriptorSeal,baselineHead:ticket.baselineHead,candidateHead:ticket.candidateHead,observedAt:v.observedAt,expiresAt:v.expiresAt,releaseAuthorized:false,gatePassed:false};
  return eq(v,{...b,seal:digest(C(b))});
 }
 async function run(operation,proofSeal,challenge,claimId){
  if(!current()||!["CLAIM","AUTHORIZE"].includes(operation)||![proofSeal,challenge,claimId].every(H)||digest(challenge)!==ticket.challengeHash)throw Error("OBSERVER_W5_REMOTE_REQUEST");
  if(io.read(operation)!==null)throw Error("OBSERVER_W5_REMOTE_PREVIOUS_REVIEW");
  let claimed=null;
  if(operation==="CLAIM"){
   if(proofSeal!==ts)throw Error("OBSERVER_W5_REMOTE_REQUEST");
  }else{
   const prior=io.read("CLAIM"),p=prior?.intent,r=prior?.result;
   if(!p||!r||p.schema!==1||p.kind!=="W5_OWNER_REMOTE_INTENT_V1"||p.operation!=="CLAIM"||p.scopeSeal!==seal||p.operationSeal!==d.operationSeal||p.ticketSeal!==ts||p.claimId!==claimId||p.proofSeal!==ts||!time(p.startedAt)||r.status!=="WORKSPACE_W5_DISPATCH_CLAIMED"||r.claim?.seal!==proofSeal||!validateClaim(r.claim,claimId,p.startedAt,io.now()))throw Error("OBSERVER_W5_REMOTE_CLAIM_REQUIRED");
   claimed=r.claim;
  }
  const active=()=>current()&&(!claimed||io.now()<claimed.claimExpiresAt);
  const proof=await remotePreflight(g,{...io,current:active});
  if(!active()||io.read(operation)!==null||proof.codeSha256!==d.sourceSha256)throw Error("OBSERVER_W5_REMOTE_CHANGED");
  const startedAt=io.now(),intent={schema:1,kind:"W5_OWNER_REMOTE_INTENT_V1",scopeSeal:seal,operationSeal:d.operationSeal,ticketSeal:ts,operation,claimId,proofSeal,startedAt,releaseAuthorized:false};
  io.begin(operation,intent);
  if(!active()||!eq(io.read(operation),{intent,result:null}))throw Error("OBSERVER_W5_REMOTE_JOURNAL");
  const request={schema:1,scopeSeal:d.seal,operation,proofSeal,challenge,claimId};
  let result;
  // Exactly one POST, devMode false, same pinned MYSELF executable.
  // A lost reply leaves the durable intent in place forever for review.
  try{
   const response=await remoteRead("https://script.googleapis.com/v1/scripts/"+encodeURIComponent(g.deploymentId)+":run",io.executionToken(),io.fetch,262144,"POST",{function:"novelV6WorkspaceOwnerW5Dispatch",parameters:[request],devMode:false}),r=response?.response?.result,now=io.now(),field=operation==="CLAIM"?"claim":"check",status=operation==="CLAIM"?"WORKSPACE_W5_DISPATCH_CLAIMED":"WORKSPACE_W5_DISPATCH_CURRENT";
   if(!active()||response?.done!==true||response.error||!r||r.status!==status||r.releaseAuthorized!==false||r.gatePassed!==false||r.driveVerified!==false||Object.keys(r).sort().join(",")!==[field,"driveVerified","gatePassed","releaseAuthorized","status"].sort().join(",")||!(operation==="CLAIM"?validateClaim(r.claim,claimId,startedAt,now):validatePermit(r.check,claimed,claimId,now)))throw Error("OBSERVER_W5_REMOTE_RESPONSE");
   result=JSON.parse(C(r));
  }catch(_){throw Error("OBSERVER_W5_REMOTE_UNCERTAIN_STOP");}
  if(!active()||!eq(io.read(operation),{intent,result:null}))throw Error("OBSERVER_W5_REMOTE_UNCERTAIN_STOP");
  io.finish(operation,result);
  if(!eq(io.read(operation),{intent,result})||!active()||operation==="AUTHORIZE"&&io.now()>=result.check.expiresAt)throw Error("OBSERVER_W5_REMOTE_UNCERTAIN_STOP");
  return result;
 }
 return {claim:(seal,challenge,id)=>run("CLAIM",seal,challenge,id),authorize:(seal,challenge,id)=>run("AUTHORIZE",seal,challenge,id)};
}
// One canonical private journal per approved operation; caller cannot
// choose an alternate attempt directory. Raw challenge/token never stored.
function w5DispatchOwnerJournal(scope,home=require("node:os").homedir()){
 if(!dispatchCore.valid(S,digest,scope?.dispatchScope))throw Error("OBSERVER_W5_REMOTE_SCOPE");
 const root=path.join(home,".novel-v6-remote"),dir=path.join(root,"W5_DISPATCH_"+scope.dispatchScope.operationSeal);
 for(const p of [root,dir]){
  try{fs.mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}
  w5InputLocalJournal(p);
 }
 const name=(op,suffix)=>{if(!["CLAIM","AUTHORIZE"].includes(op))throw Error("OBSERVER_W5_REMOTE_REQUEST");return path.join(dir,op+"."+suffix+".json");};
 function readFile(p){if(!fs.existsSync(p))return null;const f=privatePath(p,true);if(fs.lstatSync(f).size>65536)throw Error("OBSERVER_W5_REMOTE_JOURNAL");return JSON.parse(fs.readFileSync(f,"utf8"));}
 function save(p,x){exclusiveRemoteFile(p,x);if(process.platform!=="win32"){const fd=fs.openSync(dir,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}
 return {read:op=>{const intent=readFile(name(op,"intent")),result=readFile(name(op,"result"));if(!intent&&result)throw Error("OBSERVER_W5_REMOTE_JOURNAL");return intent?{intent,result}:null;},begin:(op,x)=>save(name(op,"intent"),x),finish:(op,x)=>save(name(op,"result"),x)};
}
async function w5DispatchTransportTests(){
 const {identity}=require("./upgrade_isolated.cjs"),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=async f=>{try{await f();return false;}catch(_){return true;}},H="a".repeat(64),A="a".repeat(40),B="b".repeat(40),secret="b".repeat(64),claimId="c".repeat(64),seal=b=>({...b,seal:digest(C(b))});
 const files=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(i=>({name:"Code"+i,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+i+" of 3. Do not edit. */\n// fixture"}))],ident=identity(files),exec=seal({schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:"writer",deploymentId:"deployment",versionNumber:3,codeSha256:ident.codeSha256,fileSetSha256:ident.fileSetSha256,allowed:["STATUS"]});
 const plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:A,candidateHead:B,originalTree:"c".repeat(40),candidateTree:"d".repeat(40),rollbackTree:"c".repeat(40),manifestSha256:H,moves:1,referenceEdits:1},key=digest(C(plan)),expected={writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",head:A};
 function fixture(){
  let now=1000,active=true,head=A,row=null,mode="",posts=0,writes=0,records=new Map();
  const workspace={rootId:"root",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:A,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:A,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,activeWriters:0},e={transition:{phase:"PRODUCTION_MIGRATION",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:"root"}},receipts:{W4_ISOLATED_CLOUD:H}},g=seal({schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:"PRODUCTION_MIGRATION",ownerApproved:true,repository:plan.repository,ref:plan.ref,writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",sourceSha256:exec.codeSha256,evidenceSha256:digest(C(e)),expiresAt:1000000}),desc=seal({schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:"writer",folderId:"private",binding:H,grantSeal:g.seal,operationSeal:key,objectId:"manifest",version:"1",bytes:100,sha256:H}),pending={schema:1,phase:"PENDING",operationSeal:key,grantSeal:g.seal,plan};
  const coreIO={digest,now:()=>now,head:()=>head,held:()=>active,runtimeCurrent:()=>active,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>active,pending:()=>pending,manifestDescriptor:()=>desc,verifyManifest:()=>mode!=="manifest",record:()=>row,save:x=>{writes++;row=JSON.parse(JSON.stringify(x));},verifyPreactivationReceipts:()=>mode!=="receipt",inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:A,workspaceRootId:"root",baselineManifestSha256:H,legacyStateSha256:H,rollbackVerified:true,sourceBaselineVerified:true,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:"writer",sourceSha256:exec.codeSha256,workspaceRootId:"root",activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true})};
  const ticket=dispatchCore.dispatch(S,coreIO,plan,expected).issue(digest(secret),()=>true).ticket;
  if(!ticket)throw Error("fixture ticket");
  const principal=digest("owner"),ds=seal({schema:1,kind:"WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",operationSeal:key,grantSeal:g.seal,sourceSha256:exec.codeSha256,principalSha256:principal,ticketSeal:ticket.seal,expiresAt:ticket.expiresAt}),scope=seal({schema:1,kind:"WORKSPACE_OWNER_W5_EXECUTABLE_V1",ownerApproved:true,executable:exec,dispatchScope:ds});
  const endpoint={...coreIO,scope:()=>ds,writerId:()=>"writer",principalSha256:()=>mode==="principal"?H:principal,dispatch:fence=>dispatchCore.dispatch(S,{...coreIO,runtimeCurrent:()=>active&&fence()},plan,expected)};
  const io={now:()=>now,current:()=>active,readToken:()=>"observer",executionToken:()=>"execute",read:k=>records.get(k)||null,begin:(k,x)=>{if(records.has(k)||mode==="disk")throw Error("fixture disk");records.set(k,{intent:x,result:null});},finish:(k,x)=>{if(mode==="finish")throw Error("fixture disk");records.get(k).result=x;},fetch:async(u,o)=>{
   const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("fixture scope");
   if(o.method==="POST"){
    posts++;const q=JSON.parse(o.body);if(o.headers.Authorization!=="Bearer execute"||q.function!=="novelV6WorkspaceOwnerW5Dispatch"||q.devMode!==false||q.parameters.length!==1||url.pathname!=="/v1/scripts/deployment:run")throw Error("fixture request");
    const r=dispatchCore.request(S,endpoint,q.parameters[0]);
    if(mode==="lost")throw Error("lost");
    if(mode==="expiry")now+=15001;
    return new Response(JSON.stringify({done:true,response:{result:mode==="tamper"?{...r,releaseAuthorized:true}:r}}),{status:200});
   }
   if(o.headers.Authorization!=="Bearer observer")throw Error("fixture observer");
   const r=url.pathname.endsWith("/content")?{scriptId:"writer",files}:url.pathname.includes("/deployments/")?{deploymentId:"deployment",deploymentConfig:{scriptId:"writer",versionNumber:mode==="version"?4:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]}:{scriptId:"writer",title:"Novel_Sync_V6_PRIVATE"};
   return new Response(JSON.stringify(r),{status:200});
  }};
  const client=createW5DispatchRemoteClient(scope,ticket,io),claim=()=>client.claim(ticket.seal,secret,claimId),authorize=q=>client.authorize(q.claim.seal,secret,claimId);
  return {scope,ticket,io,client,claim,authorize,set:m=>{mode=m;},state:()=>({posts,writes,row,records}),head:k=>{head=k;}};
 }
 let f=fixture(),r=await f.claim();ok("authenticated fixed REST request executes real durable claim",r.status==="WORKSPACE_W5_DISPATCH_CLAIMED"&&f.state().posts===1&&f.state().writes===2&&f.state().row.state==="CLAIMED");
 ok("same claim cannot be resent",await fails(f.claim)&&f.state().posts===1);
 const v=await f.authorize(r);ok("actual single-use final permit is consumed before response",v.status==="WORKSPACE_W5_DISPATCH_CURRENT"&&f.state().posts===2&&f.state().writes===3&&f.state().row.state==="SEND_RESERVED"&&v.gatePassed===false);
 ok("no second authorization or secret persisted",await fails(()=>f.authorize(r))&&f.state().posts===2&&!JSON.stringify([...f.state().records.values()]).includes('"challenge":'));
 for(const m of ["version","disk"]){f=fixture();f.set(m);ok(m+" denies POST before durable reservation",await fails(f.claim)&&f.state().posts===0);}
 for(const m of ["lost","tamper","finish"]){f=fixture();f.set(m);ok(m+" leaves pending and blocks resend",await fails(f.claim)&&await fails(f.claim)&&f.state().posts===1&&f.state().records.get("CLAIM").result===null);}
 f=fixture();f.set("principal");ok("wrong effective principal cannot consume actual claim",await fails(f.claim)&&f.state().writes===1);
 f=fixture();r=await f.claim();f.set("manifest");ok("independent manifest recheck required at final permit",await fails(()=>f.authorize(r))&&f.state().writes===2);
 f=fixture();r=await f.claim();f.head(B);ok("advanced main blocks final permit",await fails(()=>f.authorize(r))&&f.state().writes===2);
 f=fixture();r=await f.claim();f.set("expiry");ok("expired final permit cannot be returned",await fails(()=>f.authorize(r))&&f.state().row.state==="SEND_RESERVED");
 const home=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"novel-w5-request-"));try{
  const j=w5DispatchOwnerJournal(f.scope,home);j.begin("CLAIM",{fixture:true});const second=w5DispatchOwnerJournal(f.scope,home);ok("canonical owner journal survives restart and duplicate claim",C(second.read("CLAIM"))===C({intent:{fixture:true},result:null})&&await fails(()=>second.begin("CLAIM",{fixture:true})));
  const root=path.join(home,".novel-v6-remote"),a=createRemoteInterlock(root,f.scope.executable.scriptId),b=createRemoteInterlock(root,f.scope.executable.scriptId),rec={operation:"W4_STEP",status:"PENDING",scopeSeal:"fixture",startedAt:1,proof:{versionNumber:3}};
  a.begin(rec);ok("W4 already pending blocks W5 project reservation",await fails(()=>b.reserveW5(f.scope,f.ticket,1000))&&a.held());
  a.finish({...rec,status:"RESPONSE_RECORDED",result:{status:"WORKSPACE_OWNER_W4_SCENARIO_STEP",liveW4Passed:false,releaseAuthorized:false}});
  b.reserveW5(f.scope,f.ticket,1000);ok("W5 holds same project against W4 and private scan across restart",createRemoteInterlock(root,f.scope.executable.scriptId).held()&&await fails(()=>createRemoteInterlock(root,f.scope.executable.scriptId).begin(rec))&&await fails(()=>createRemoteInterlock(root,f.scope.executable.scriptId).begin({...rec,operation:"READ_STEP"})));
  ok("W5 latch is never cleared by provider success or ordinary response",await fails(()=>b.finish({operation:"W5_DISPATCH",status:"RESPONSE_RECORDED",result:{releaseAuthorized:false,liveW4Passed:false}}))&&b.held());
 }finally{fs.rmSync(home,{recursive:true,force:true});}
 return out;
}

// Private W5 input upload: separately approved scope, no source writes.
// A reserved Drive ID is persisted before the only POST. Every subsequent
// invocation is GET-only, including after an unknown upload result.
const w5InputCore=vm.runInNewContext(source+"\n({scope:v6WorkspaceW5InputScope,descriptor:v6WorkspaceW5InputDescriptor,decode:v6WorkspaceW5PrivateStageInput,read:v6WorkspaceReadW5PrivateInput});");
async function stageW5PrivateInput(scope,raw,io){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),pin=C(scope),bytes=Buffer.from(raw,"utf8"),D=b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex"),current=()=>io.current()===true&&C(scope)===pin,check=()=>{if(!current())throw Error("OBSERVER_W5_INPUT_REVOKED");};
 const out=status=>({status,releaseAuthorized:false,gatePassed:false,productionWrites:0});
 if(!w5InputCore.scope(S,digest,scope)||typeof raw!=="string"||bytes.length!==scope.inputBytes||D(bytes)!==scope.inputSha256||!current())throw Error("OBSERVER_W5_INPUT_SCOPE");
 const codec={digest,digestBytes:D,decode:b=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b)),encode:s=>Array.from(Buffer.from(s,"utf8")),base64Decode:s=>Array.from(Buffer.from(s,"base64")),base64Encode:b=>Buffer.from(b).toString("base64"),gitObject:(t,b)=>crypto.createHash("sha1").update(t+" "+b.length+"\0").update(Buffer.from(b)).digest("hex"),current};
 const plan=JSON.parse(raw).plan;if(!w5InputCore.decode(S,codec,raw,plan,scope.operationSeal))throw Error("OBSERVER_W5_INPUT_BYTES");
 const base="https://www.googleapis.com/drive/v3/files/",fields="id,name,mimeType,version,size,ownedByMe,shared,trashed,driveId,parents,capabilities(canDownload)";
 function url(p,q){const u=new URL(p);for(const [k,v] of Object.entries(q))u.searchParams.set(k,v);return u.toString();}
 async function call(u,{method="GET",body,contentType,max=262144,missing=false}={}){
  check();const token=io.token();if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("OBSERVER_W5_INPUT_TOKEN");
  const r=await io.fetch(u,{method,redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Bearer "+token,Accept:"application/json",...(contentType?{"Content-Type":contentType}:{})},...(body?{body}:{})});check();
  if(missing&&r.status===404)return null;
  if(r.status!==200||!r.body?.getReader)throw Error("OBSERVER_W5_INPUT_HTTP");
  const reader=r.body.getReader(),parts=[];let n=0;try{for(;;){const q=await reader.read();if(q.done)break;n+=q.value.byteLength;if(n>max)throw Error("OBSERVER_W5_INPUT_LIMIT");parts.push(Buffer.from(q.value));}}finally{await reader.cancel().catch(()=>{});}check();return Buffer.concat(parts);
 }
 const json=async(u,opt)=>{const r=await call(u,opt);return r===null?null:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(r));};
 const meta=(k,missing=false)=>json(url(base+encodeURIComponent(k),{fields,supportsAllDrives:"true"}),{missing});
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 async function acl(k){
  const r=await json(url(base+encodeURIComponent(k)+"/permissions",{fields:"nextPageToken,permissions(id,type,role,deleted)",pageSize:"100",supportsAllDrives:"true"}));
  return !r.nextPageToken&&Array.isArray(r.permissions)&&r.permissions.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner"&&r.permissions[0].deleted!==true;
 }
 async function folder(){
  const root=await meta("root"),m=await meta(scope.folderId);
  return root?.id===scope.rootId&&owner(root)&&root.mimeType==="application/vnd.google-apps.folder"&&m?.id===scope.folderId&&owner(m)&&m.mimeType==="application/vnd.google-apps.folder"&&C(m.parents)===C([scope.rootId])&&await acl(scope.folderId)&&current();
 }
 const name="V6_W5_INPUT_"+scope.inputSha256+".json",intent=k=>{const b={schema:1,kind:"W5_PRIVATE_INPUT_UPLOAD_INTENT_V1",scopeSeal:scope.seal,operationSeal:scope.operationSeal,objectId:k,inputSha256:scope.inputSha256,inputBytes:scope.inputBytes,state:"PENDING"};return {...b,seal:digest(C(b))};};
 const exact=(m,k)=>owner(m)&&m.id===k&&m.name===name&&m.mimeType==="application/json"&&typeof m.version==="string"&&/^\d{1,40}$/.test(m.version)&&String(m.size)===String(scope.inputBytes)&&m.capabilities?.canDownload===true&&C(m.parents)===C([scope.folderId]);
 if(!await folder())return out("W5_INPUT_PRIVATE_FOLDER_REVIEW");
 let row=io.intent(),descriptor=io.descriptor();
 if(row===null){
  if(descriptor!==null)return out("W5_INPUT_ORPHAN_DESCRIPTOR_REVIEW");
  const r=await json(url(base+"generateIds",{count:"1",space:"drive",type:"files"}));
  const k=r?.ids?.[0];
  if(!Array.isArray(r?.ids)||r.ids.length!==1||!id(k)||[scope.rootId,scope.folderId].includes(k)||await meta(k,true)!==null||!current()||io.intent()!==null||io.descriptor()!==null||!await folder())return out("W5_INPUT_ID_REVIEW");
  row=intent(k);io.saveIntent(row);
  if(C(io.intent())!==C(row)||io.descriptor()!==null||!current()||!await folder()||C(io.intent())!==C(row))return out("W5_INPUT_PENDING_REVIEW");
  const boundary="novel_w5_"+crypto.randomBytes(24).toString("hex");
  const m={id:k,name,mimeType:"application/json",parents:[scope.folderId]},body=Buffer.concat([Buffer.from("--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(m)+"\r\n--"+boundary+"\r\nContent-Type: application/json\r\n\r\n"),bytes,Buffer.from("\r\n--"+boundary+"--\r\n")]);
  if(bytes.includes(Buffer.from(boundary)))return out("W5_INPUT_PENDING_REVIEW");
  try{const z=await json(url("https://www.googleapis.com/upload/drive/v3/files",{uploadType:"multipart",fields:"id",supportsAllDrives:"true"}),{method:"POST",contentType:"multipart/related; boundary="+boundary,body});if(z.id!==k)throw Error("OBSERVER_W5_INPUT_ID");}catch(_){return out("W5_INPUT_PENDING_REVIEW");}
  return out("W5_INPUT_PENDING_READBACK");
 }
 if(!id(row?.objectId)||[scope.rootId,scope.folderId].includes(row.objectId)||C(row)!==C(intent(row.objectId)))return out("W5_INPUT_PREVIOUS_REVIEW");
 const k=row.objectId,before=await meta(k,true);
 if(!exact(before,k)||!await acl(k)||!current()||C(io.intent())!==C(row))return out("W5_INPUT_PENDING_REVIEW");
 const d=w5InputCore.descriptor(S,digest,scope,k,before.version);
 if(!d||descriptor!==null&&C(descriptor)!==C(d))return out("W5_INPUT_PREVIOUS_REVIEW");
 const actual=await call(url(base+encodeURIComponent(k),{alt:"media",supportsAllDrives:"true"}),{max:scope.inputBytes});
 if(!actual.equals(bytes)||C(await meta(k))!==C(before)||!await acl(k)||!await folder()||!current()||C(io.intent())!==C(row)||C(io.descriptor())!==C(descriptor))return out("W5_INPUT_PENDING_REVIEW");
 if(descriptor!==null)return out("W5_INPUT_ALREADY_VERIFIED");
 io.saveDescriptor(d);if(C(io.descriptor())!==C(d)||!current())throw Error("OBSERVER_W5_INPUT_DESCRIPTOR_READBACK");
 return out("W5_INPUT_VERIFIED");
}
function w5InputLocalJournal(root){
 const st=fs.lstatSync(root),dir=fs.realpathSync(root),repo=fs.realpathSync(path.join(__dirname,"../.."));
 if(!st.isDirectory()||st.isSymbolicLink()||process.platform!=="win32"&&(st.mode&0o077)!==0||dir===repo||dir.startsWith(repo+path.sep))throw Error("OBSERVER_W5_INPUT_PRIVATE_DIRECTORY");
 function read(name){const f=path.join(dir,name);if(!fs.existsSync(f))return null;const p=privatePath(f,true),a=fs.lstatSync(p);if(a.size>65536)throw Error("OBSERVER_W5_INPUT_JOURNAL");return JSON.parse(fs.readFileSync(p,"utf8"));}
 function save(name,x){exclusiveRemoteFile(path.join(dir,name),x);if(process.platform!=="win32"){const fd=fs.openSync(dir,"r");try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}
 return {intent:()=>read("w5-input.pending.json"),descriptor:()=>read("w5-input.descriptor.json"),saveIntent:x=>save("w5-input.pending.json",x),saveDescriptor:x=>save("w5-input.descriptor.json",x)};
}
// One canonical owner journal directory per operation, independent of
// input/scope file paths or process. The CLI cannot choose a new latch.
function w5InputOwnerJournal(scope,home=require("node:os").homedir()){
 if(!w5InputCore.scope(S,digest,scope))throw Error("OBSERVER_W5_INPUT_SCOPE");
 const base=path.join(home,".novel-v6-remote"),dir=path.join(base,"W5_INPUT_"+scope.operationSeal);
 for(const p of [base,dir]){
  try{fs.mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}
  w5InputLocalJournal(p);
 }
 return w5InputLocalJournal(dir);
}
async function w5InputTests(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=async f=>{try{await f();return false}catch(_){return true}},D=b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex"),G=(t,b)=>crypto.createHash("sha1").update(t+" "+b.length+"\0").update(Buffer.from(b)).digest("hex");
 const baseline="a".repeat(40),tree="b".repeat(40),rawCommit=Buffer.from("tree "+tree+"\nparent "+baseline+"\nauthor A <a@example.invalid> 1 +0000\ncommitter A <a@example.invalid> 1 +0000\n\nprivate\n"),manifest=Buffer.from('{"schema":2}'),plan={baselineHead:baseline,candidateHead:G("commit",rawCommit),candidateTree:tree,manifestSha256:D(manifest)},key=digest(C(plan)),raw=JSON.stringify({schema:1,kind:"W5_PRIVATE_STAGE_INPUT_V1",plan,operationSeal:key,manifestBytes:manifest.length,manifestBase64:manifest.toString("base64"),candidateCommitBytes:rawCommit.length,candidateCommitSha256:D(rawCommit),candidateCommitBase64:rawCommit.toString("base64"),releaseAuthorized:false}),body={schema:1,kind:"W5_PRIVATE_INPUT_UPLOAD_SCOPE_V1",ownerApproved:true,writerId:"writer",rootId:"rootid",folderId:"private",operationSeal:key,inputSha256:digest(raw),inputBytes:Buffer.byteLength(raw)},scope={...body,seal:digest(C(body))};
 const root=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"w5-input-test-"));
 function fixture(name){
  const dir=path.join(root,name);fs.mkdirSync(dir,{mode:0o700});const j=w5InputLocalJournal(dir),f={live:true,mode:"",posts:0,reads:0,object:null,bits:null};
  const common={ownedByMe:true,shared:false,trashed:false,mimeType:"application/vnd.google-apps.folder"};
  f.io={...j,current:()=>f.live,token:()=>"fixture",fetch:async(u,o)=>{
   const url=new URL(u),k=url.pathname.split("/").pop(),resp=(x,status=200)=>new Response(JSON.stringify(x),{status});
   if(url.origin!=="https://www.googleapis.com"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture")throw Error("bad provider");
   if(o.method==="POST"){
    f.posts++;if(!url.pathname.startsWith("/upload/")||!j.intent()||!Buffer.from(o.body).includes(Buffer.from(raw)))throw Error("invalid send");
    f.object={id:"object",name:"V6_W5_INPUT_"+scope.inputSha256+".json",mimeType:"application/json",version:"1",size:String(scope.inputBytes),ownedByMe:true,shared:false,trashed:false,parents:["private"],capabilities:{canDownload:true}};f.bits=Buffer.from(raw);
    if(f.mode==="lost")throw Error("lost");if(f.mode==="absent"){f.object=null;throw Error("lost");}return resp({id:"object"});
   }
   if(k==="generateIds")return resp({ids:["object"]});
   if(k==="permissions")return resp({permissions:[{id:"owner",type:"user",role:"owner"}],...(f.mode==="acl"?{nextPageToken:"extra"}:{})});
   if(k==="root")return resp({...common,id:"rootid"});
   if(k==="private")return resp({...common,id:k,parents:["rootid"],shared:f.mode==="shared"});
   if(k==="object"&&url.searchParams.get("alt")==="media"){f.reads++;if(f.mode==="revoke")f.live=false;return new Response(f.mode==="bytes"?Buffer.from(raw+" "):f.bits,{status:200});}
   if(k==="object")return f.object?resp(f.object):resp({},404);
   throw Error("unexpected provider");
  }};f.run=()=>stageW5PrivateInput(scope,raw,f.io);f.j=j;return f;
 }
 try{
  let f=fixture("one");ok("private upload persists intent before single POST",(await f.run()).status==="W5_INPUT_PENDING_READBACK"&&f.posts===1&&!!f.j.intent());
  ok("second invocation independently pins bytes ACL and version",(await f.run()).status==="W5_INPUT_VERIFIED"&&f.j.descriptor()?.version==="1"&&f.posts===1);
  ok("verified rerun GET only",(await f.run()).status==="W5_INPUT_ALREADY_VERIFIED"&&f.posts===1);
  const descriptor=f.j.descriptor(),binding={scope:"PRIVATE_ISOLATED",approved:true,writerId:scope.writerId,rootId:scope.rootId,folderId:scope.folderId,maxBytes:6*1024*1024},metadata=()=>({...f.object,mime:f.object.mimeType,canDownload:f.object.capabilities.canDownload}),readBytes=()=>Array.from(f.bits),readIO={digest,digestBytes:D,decode:b=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(b)),encode:s=>Array.from(Buffer.from(s,"utf8")),base64Decode:s=>Array.from(Buffer.from(s,"base64")),base64Encode:b=>Buffer.from(b).toString("base64"),gitObject:G,current:()=>f.live,descriptorCurrent:(x,y)=>C(x)===C(scope)&&C(y)===C(descriptor),checkBinding:()=>true,meta:metadata,privateOwnerOnly:()=>true,readPrivate:()=>({meta:metadata(),bytes:readBytes()})};
  const gasRead=(d=descriptor,b=binding,io=readIO)=>w5InputCore.read(S,io,scope,d,b,plan,key);
  const loaded=gasRead();ok("owner REST descriptor feeds exact GAS input decoder and returns original manifest and commit",loaded&&Buffer.from(loaded.manifestBytes).equals(manifest)&&Buffer.from(loaded.candidateCommitBytes).equals(rawCommit));
  const discover=(io=readIO,k=key)=>w5InputCore.read(S,io,scope,descriptor,binding,null,k);
  const selected=discover();ok("GAS owner discovers plan only from exact approved private capsule bytes",selected&&C(selected.plan)===C(plan)&&Buffer.from(selected.manifestBytes).equals(manifest)&&Buffer.from(selected.candidateCommitBytes).equals(rawCommit));
  ok("plan discovery rejects changed operation seal or changed private bytes",!discover(readIO,"f".repeat(64))&&!discover({...readIO,readPrivate:()=>({meta:metadata(),bytes:readBytes().map((x,i)=>i===0?x^1:x)})}));
  ok("plan discovery cannot bypass ACL and descriptor fences",!discover({...readIO,privateOwnerOnly:()=>false})&&!discover({...readIO,descriptorCurrent:()=>false}));
  ok("GAS reader refuses a different folder or pointer",!gasRead(descriptor,{...binding,folderId:"foreign"})&&!gasRead({...descriptor,objectId:"foreign"}));
  ok("GAS reader denies nonprivate ACL or stale descriptor",!gasRead(descriptor,binding,{...readIO,privateOwnerOnly:()=>false})&&!gasRead(descriptor,binding,{...readIO,descriptorCurrent:()=>false}));
  ok("GAS reader denies changed bytes and mid-read revoke",!gasRead(descriptor,binding,{...readIO,readPrivate:()=>({meta:metadata(),bytes:readBytes().map((x,i)=>i===0?x^1:x)})})&&!gasRead(descriptor,binding,{...readIO,readPrivate:()=>{f.live=false;return {meta:metadata(),bytes:readBytes()};}}));f.live=true;

  f.object.version="2";ok("new version never silently accepted",(await f.run()).status==="W5_INPUT_PREVIOUS_REVIEW"&&f.posts===1);
  f=fixture("lost");f.mode="lost";ok("lost reply recovered by GET without resend",(await f.run()).status==="W5_INPUT_PENDING_REVIEW"&&(await f.run()).status==="W5_INPUT_VERIFIED"&&f.posts===1);
  f=fixture("absent");f.mode="absent";ok("absent after send held forever without resend",(await f.run()).status==="W5_INPUT_PENDING_REVIEW"&&(await f.run()).status==="W5_INPUT_PENDING_REVIEW"&&f.posts===1);
  f=fixture("shared");f.mode="shared";ok("shared folder no send",(await f.run()).status==="W5_INPUT_PRIVATE_FOLDER_REVIEW"&&f.posts===0);
  f=fixture("acl");f.mode="acl";ok("incomplete ACL cannot authorize upload",(await f.run()).status==="W5_INPUT_PRIVATE_FOLDER_REVIEW"&&f.posts===0);
  f=fixture("revoke");await f.run();f.mode="revoke";ok("revocation during bytes read forbids descriptor",await fail(f.run)&&f.j.descriptor()===null&&f.posts===1);
  f=fixture("tamper");await f.run();f.bits[0]^=1;ok("changed same-length bytes cannot settle",(await f.run()).status==="W5_INPUT_PENDING_REVIEW"&&f.j.descriptor()===null);
  ok("altered approval or bytes rejected before network",await fail(()=>stageW5PrivateInput({...scope,ownerApproved:false},raw,f.io))&&await fail(()=>stageW5PrivateInput(scope,raw+" ",f.io)));
  f=fixture("concurrent");const results=await Promise.allSettled([f.run(),f.run()]);ok("two concurrent callers sharing durable journal can send at most once",f.posts===1&&results.some(x=>x.status==="fulfilled")&&f.j.intent()?.state==="PENDING");
  const home=path.join(root,"owner");fs.mkdirSync(home,{mode:0o700});const j1=w5InputOwnerJournal(scope,home),j2=w5InputOwnerJournal(scope,home);j1.saveIntent({test:"fixture"});ok("canonical owner operation latch survives alternate scope paths and restarts",C(j2.intent())===C({test:"fixture"})&&await fail(()=>j2.saveIntent({test:"second"})));
  return out;
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}

module.exports={approvedScope,requestURL,transport,collect,selfTest,createReadOnlyCredentialProvider,refreshTests,remoteScope,remotePreflight,remoteRun,remoteTests,createRemoteInterlock,remoteInterlockTests,observeW7Source,w7LocalSource,w7Tests,stageW5PrivateInput,w5InputLocalJournal,w5InputOwnerJournal,w5InputTests,observePrincipal,principalTests,observeW4Artifact,w4ArtifactScope,reconcileW4ArtifactComponents,reconstructW4TerminalArtifacts,compareW4TerminalReceiptArtifacts,compareW4ProviderJournalArtifacts,w4QueueHistoryInput,acquireW4QueueHistoryInput,observeW4QueueHistory,w4AuthorHistoryInput,acquireW4AuthorHistoryInput,observeW4AuthorHistory,compareW4AuthorJournalArtifact,collectW4ArtifactComponents,w4ArtifactTests,observePrivateDriveObject,observeLegacyState,legacyStateTests,observeLegacyRawPair,observeLegacyRevisionIndex,observeLegacyRetainedRevision,legacyRawRevisionTests,observeLegacySourceBackup,legacySourceBackupTests,observeWriterRosterComponents,rosterComponentTests,observeW5PublishedGit,observeW5Baseline,observeWorkspaceRoot,workspaceRootTests,preactivationReviewScope,collectPreactivationReview,validateLegacyPreservationReview,collectLegacyPreservationReview,mergeLegacyPreservationBatches,collectLegacyCoverageReview,legacyPreservationBatchPlan,readLegacyBatchJournal,runLegacyBatchPlan,legacyPreservationPlanInput,legacyIndexLocatorPlan,runLegacyIndexLocatorPlan,legacyCaptureWitnessScope,observeLegacyCaptureWitnessPlan,legacyNativeArchiveScope,verifyLegacyNativeArchiveRow,observeLegacyNativeArchivePage,makeLegacyRetainedWitnessScope,legacyRetainedWitnessScope,observeLegacyRetainedWitnessPlan,runLegacyRetainedWitnessSweep,phaseReceiptReviewScope,observeReleaseIndexCommitment,observePhaseReceiptComponents,observePhaseReceiptWithHistory,auditPreactivationReview,readPreactivationJournal,createW5DispatchRemoteClient,w5DispatchOwnerJournal,w5DispatchTransportTests};
function ownerReviewLease(scopeSeal,kind,writerId,current){
 const latch=createRemoteInterlock(path.join(require("node:os").homedir(),".novel-v6-remote"),writerId);
 if(current()!==true)throw Error("OBSERVER_REVIEW_INTERLOCK_SCOPE");
 latch.reserveReview(scopeSeal,kind,Date.now());
 return {current:()=>current()===true&&latch.reviewCurrent(),finish:result=>{if(current()!==true||!latch.reviewCurrent())throw Error("OBSERVER_REVIEW_INTERLOCK_STATE");return latch.finishReview(scopeSeal,kind,result,true);}};
}
if(require.main===module)(async()=>{
 const [mode,scopePath,outPath,...extra]=process.argv.slice(2);
 if(mode==="--self-test"&&!scopePath){console.log(JSON.stringify({status:"OWNER_REST_OBSERVER_MOCK_PASS_NOT_AUTHORIZED",checks:(await selfTest()).length,refreshChecks:(await refreshTests()).length,remoteChecks:(await remoteTests()).length,predeploymentBatchChecks:(await predeploymentBatchTests()).length,remoteInterlockChecks:remoteInterlockTests().length,w7ComponentChecks:(await w7Tests()).length,w5PrivateInputChecks:(await w5InputTests()).length,workspaceRootComponentChecks:(await workspaceRootTests()).length,principalComponentChecks:(await principalTests()).length,w4ArtifactComponentChecks:(await w4ArtifactTests()).length,legacyStateComponentChecks:(await legacyStateTests()).length,legacyRawRevisionChecks:(await legacyRawRevisionTests()).length,legacySourceBackupChecks:(await legacySourceBackupTests()).length,rosterComponentChecks:(await rosterComponentTests()).length,w5DispatchTransportChecks:(await w5DispatchTransportTests()).length,w5DispatchReadbackChecks:(await w5DispatchReadbackTests()).length}));return;}
 if(mode==="--reconstruct-w4-queue-history"){
  if(!scopePath||!outPath||extra.length!==3||!["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(extra[1])||extra[2]!=="--owner-confirms-private-w4-queue-history")throw Error("OBSERVER_W4_QUEUE_HISTORY_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),review=JSON.parse(raw),{principalEntry:e}=preactivationReviewScope(review),j=readPreactivationJournal(review,extra[0]),records=j.rows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET"&&x.value.status!=="COMPONENT_HOLD").map(x=>x.value);
  if(j.audit.rpcUncertain!==false||!records.some(r=>r.observation.scenario===extra[1]))throw Error("OBSERVER_W4_QUEUE_HISTORY_JOURNAL");
  fs.mkdirSync(dest,{mode:0o700});
  const lease=ownerReviewLease(review.w4Scope.seal,"W4_QUEUE_HISTORY_REVIEW",review.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw&&j.current());
  const input=await acquireW4QueueHistoryInput(review.w4Scope,records,extra[1],{now:()=>Date.now(),current:lease.current,readToken:()=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+e.readSlot],executionToken:()=>process.env["NOVEL_V6_OWNER_EXECUTION_TOKEN_"+e.executionSlot],fetch});
  if(input.scope.myDriveId!==review.rootScope.myDriveId||!j.current(true))throw Error("OBSERVER_W4_QUEUE_HISTORY_ROOT");
  exclusiveRemoteFile(path.join(dest,"input.json"),{review,scope:input.scope});exclusiveRemoteFile(path.join(dest,"input-transport.json"),input.receipt);
  const component=await observeW4QueueHistory(input.scope,review.w4Scope,records,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+review.driveSlot],fetch});
  if(!j.current(true))throw Error("OBSERVER_REVIEW_JOURNAL_CHANGED");
  const body={schema:1,kind:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_REVIEW_V1",scopeSeal:review.w4Scope.seal,reviewScopeSeal:review.seal,reviewResultSeal:j.result.seal,inputTransportSeal:input.receipt.seal,component,gatePassed:false,releaseAuthorized:false},result={...body,seal:digest(C(body))};
  exclusiveRemoteFile(path.join(dest,"history-review.json"),result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,matchedScenarios:component.matched.map(x=>x.scenario),objects:component.objects,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-w4-queue-history"){
  if(!scopePath||!outPath||extra.length!==2||extra[1]!=="--owner-confirms-read-only-w4-queue-history")throw Error("OBSERVER_W4_QUEUE_HISTORY_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),input=JSON.parse(raw);
  if(C(Object.keys(input).sort())!==C(["review","scope"]))throw Error("OBSERVER_W4_QUEUE_HISTORY_SCOPE");
  preactivationReviewScope(input.review);
  const j=readPreactivationJournal(input.review,extra[0]),records=j.rows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET"&&x.value.status!=="COMPONENT_HOLD").map(x=>x.value);
  if(j.audit.rpcUncertain!==false||input.scope.myDriveId!==input.review.rootScope.myDriveId)throw Error("OBSERVER_W4_QUEUE_HISTORY_JOURNAL");
  w4QueueHistoryInput(input.scope,input.review.w4Scope,records);
  const lease=ownerReviewLease(input.scope.seal,"W4_QUEUE_HISTORY",input.review.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw&&j.current());
  const result=await observeW4QueueHistory(input.scope,input.review.w4Scope,records,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+input.review.driveSlot],fetch});
  if(!j.current(true))throw Error("OBSERVER_REVIEW_JOURNAL_CHANGED");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,scenario:result.scenario,objects:result.objects,providerJournalReconstructed:true,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-phase-receipts"||mode==="--observe-phase-history"||mode==="--observe-phase-author-history"){
  const withAuthor=mode==="--observe-phase-author-history",withHistory=mode==="--observe-phase-history"||withAuthor;
  if(!scopePath||!outPath||extra.length!==2||extra[1]!== (withAuthor?"--owner-confirms-private-phase-author-history":withHistory?"--owner-confirms-private-phase-history":"--owner-confirms-read-only-phase-receipts"))throw Error("OBSERVER_PHASE_RECEIPT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),input=JSON.parse(raw);
  if(C(Object.keys(input).sort())!==C(["review","scope"]))throw Error("OBSERVER_PHASE_RECEIPT_SCOPE");
  phaseReceiptReviewScope(input.scope,input.review);
  const journal=readPreactivationJournal(input.review,extra[0]);
  if(journal.audit.resultSeal!==input.scope.reviewResultSeal||journal.audit.rpcUncertain!==false)throw Error("OBSERVER_PHASE_REVIEW_JOURNAL");
  fs.mkdirSync(dest,{mode:0o700});
  const lease=ownerReviewLease(input.scope.seal,withHistory?"PHASE_HISTORY":"PHASE_RECEIPTS",input.review.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw&&journal.current());
  const result=await (withHistory?observePhaseReceiptWithHistory:observePhaseReceiptComponents)(input.scope,input.review,{includeAuthorHistory:withAuthor,reviewResult:journal.result,reviewRows:journal.rows,now:()=>Date.now(),current:lease.current,readToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],executionToken:k=>process.env["NOVEL_V6_OWNER_EXECUTION_TOKEN_"+k],driveToken:k=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+k],scriptFetch:fetch,driveFetch:fetch,gitFetch:fetch,record:(k,r)=>exclusiveRemoteFile(path.join(dest,k+".json"),r)});
  if(!journal.current(true))throw Error("OBSERVER_REVIEW_JOURNAL_CHANGED");
  exclusiveRemoteFile(path.join(dest,"receipt-review.json"),result);lease.finish(result);console.log(JSON.stringify({status:withHistory?"PHASE_HISTORY_REVIEW_SAVED":"PHASE_RECEIPT_COMPONENT_REVIEW_SAVED",receipts:(withHistory?result.phaseReview:result).receiptComponents.length,indexStable:withHistory?result.historyIndexStable:result.indexStable,providerJournalReceiptSubsetMatches:withHistory?result.providerJournalReceiptSubsetMatches:false,authorJournalReceiptSubsetMatches:withAuthor?result.authorJournalReceiptSubsetMatches:false,authorGitReceiptSubsetMatches:withAuthor?result.authorGitReceiptSubsetMatches:false,authorPrewriteReceiptSubsetMatches:withAuthor?result.authorPrewriteReceiptSubsetMatches:false,authorNativeArchiveReceiptSubsetMatches:withAuthor?result.authorNativeArchiveReceiptSubsetMatches:false,authorProviderTerminalReceiptSubsetMatches:withAuthor?result.authorProviderTerminalReceiptSubsetMatches:false,w4ReceiptDraftPrepared:withAuthor&&result.w4ReceiptDraftPrepared===true,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--collect-preactivation-review"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-preactivation-review")throw Error("OBSERVER_PREACTIVATION_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  preactivationReviewScope(scope);fs.mkdirSync(dest,{mode:0o700});
  const lease=ownerReviewLease(scope.seal,"PREACTIVATION",scope.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await collectPreactivationReview(scope,{now:()=>Date.now(),current:lease.current,readToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],executionToken:k=>process.env["NOVEL_V6_OWNER_EXECUTION_TOKEN_"+k],projectToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],driveToken:k=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+k],scriptFetch:fetch,driveFetch:fetch,gitFetch:fetch,record:(k,r)=>exclusiveRemoteFile(path.join(dest,k+".json"),r)});
  exclusiveRemoteFile(path.join(dest,"review.json"),result);readPreactivationJournal(scope,dest);lease.finish(result);console.log(JSON.stringify({status:result.status,w4Components:result.w4Components,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--collect-w4-artifacts"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-w4-artifacts")throw Error("OBSERVER_W4_ARTIFACT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=w4ArtifactScope(JSON.parse(raw));
  fs.mkdirSync(dest,{mode:0o700});
  const lease=ownerReviewLease(scope.seal,"W4_SET",scope.executable.scriptId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await collectW4ArtifactComponents(scope,{current:lease.current,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,fetch,record:(k,r)=>exclusiveRemoteFile(path.join(dest,k+".json"),r)});
  exclusiveRemoteFile(path.join(dest,"reconciled.json"),result);lease.finish(result);console.log(JSON.stringify({status:result.status,components:result.components.length,implementedCoverageComplete:result.implementedCoverageComplete,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-w4-artifact"){
  if(!scopePath||!outPath||extra.length!==2||extra[1]!=="--owner-confirms-read-only-w4-artifact")throw Error("OBSERVER_W4_ARTIFACT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=w4ArtifactScope(JSON.parse(raw));
  const lease=ownerReviewLease(scope.seal,"W4_ARTIFACT",scope.executable.scriptId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await observeW4Artifact(scope,extra[0],{current:lease.current,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,fetch});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({status:result.status,scenario:result.observation.scenario,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-principal"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-principal")throw Error("OBSERVER_PRINCIPAL_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const lease=ownerReviewLease(scope.seal,"PRINCIPAL",scope.executable.scriptId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await observePrincipal(scope,{current:lease.current,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,fetch});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({status:result.status,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--locate-legacy-raw-witnesses"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-capture-witness")throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=legacyCaptureWitnessScope(JSON.parse(raw));
  if(fs.existsSync(dest))throw Error("OBSERVER_LEGACY_CAPTURE_WITNESS_OUTPUT");
  const lease=ownerReviewLease(scope.seal,"LEGACY_CAPTURE_WITNESS",scope.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await observeLegacyCaptureWitnessPlan(scope,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+scope.anchor.driveSlot],fetch});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,known:result.known,locatedRawTasks:result.locatedRawTasks,held:result.held.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--sweep-legacy-native-archive"||mode==="--reconcile-legacy-native-archive"){
  if(!scopePath||!outPath||extra.length<2||extra.length>3||extra[1]!=="--owner-confirms-read-only-legacy-native-sweep"||extra.length===3&&!/^[1-8]$/.test(extra[2]))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_USAGE");
  const p=privatePath(scopePath,true),root=legacyBatchDirectory(outPath),dest=privatePath(extra[0],false),st=fs.lstatSync(p),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  if(st.nlink!==1||st.size>24*1024*1024||dest===root||dest.startsWith(root+path.sep)||p.startsWith(root+path.sep)||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_PRIVATE_SCOPE");
  legacyNativeArchiveScope(scope);if(scope.ordinal!==0)throw Error("OBSERVER_LEGACY_NATIVE_SWEEP_SCOPE");
  const lease=ownerReviewLease(scope.seal,"LEGACY_NATIVE_SWEEP",scope.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await runLegacyNativeArchiveSweep(scope,root,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+scope.anchor.driveSlot],fetch},extra.length===3?Number(extra[2]):1,mode==="--reconcile-legacy-native-archive");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,completedPages:result.completedPages,processedPages:result.processedPages,plannedBatches:result.plannedBatches,complete:result.complete,providerStopped:result.providerStopped,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-legacy-native-archive"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-native-archive")throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),st=fs.lstatSync(p),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  if(st.nlink!==1||st.size>24*1024*1024||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_NATIVE_ARCHIVE_PRIVATE_SCOPE");legacyNativeArchiveScope(scope);
  const lease=ownerReviewLease(scope.seal,"LEGACY_NATIVE_ARCHIVE",scope.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await observeLegacyNativeArchivePage(scope,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+scope.anchor.driveSlot],fetch});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,ordinal:result.ordinal,plannedBatches:result.plannedBatches,selectedSources:result.selectedSources,verifiedArchives:result.verifiedArchives,archiveObjects:result.archiveObjects,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--sweep-legacy-retained-witnesses"||mode==="--reconcile-legacy-retained-witnesses"){
  if(!scopePath||!outPath||extra.length<2||extra.length>3||extra[1]!=="--owner-confirms-read-only-legacy-retained-sweep"||extra.length===3&&!/^[1-9]\d*$/.test(extra[2]))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_USAGE");
  const p=privatePath(scopePath,true),root=legacyBatchDirectory(outPath),dest=privatePath(extra[0],false),st=fs.lstatSync(p,{bigint:true}),stamp=x=>C([String(x.dev),String(x.ino),String(x.size),String(x.mtimeNs),String(x.ctimeNs),String(x.mode),String(x.nlink)]),initial=stamp(st),unchanged=()=>{try{return stamp(fs.lstatSync(p,{bigint:true}))===initial;}catch(_){return false;}};
  if(st.nlink!==1n||st.size>24n*1024n*1024n||dest===root||dest.startsWith(root+path.sep)||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_PRIVATE_SCOPE");
  const raw=fs.readFileSync(p,"utf8"),review=JSON.parse(raw);if(review.kind!=="WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1"||!unchanged())throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_SCOPE");
  const plan=legacyPreservationPlanInput(review),lease=ownerReviewLease(review.seal,"LEGACY_RETAINED_SWEEP",plan.registry.writerId,unchanged);
  const result=await runLegacyRetainedWitnessSweep(review,root,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+plan.anchor.driveSlot],fetch},extra.length===3?Number(extra[2]):8,mode==="--reconcile-legacy-retained-witnesses");
  if(!unchanged()||fs.readFileSync(p,"utf8")!==raw)throw Error("OBSERVER_LEGACY_RETAINED_SWEEP_CHANGED");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,selectedSources:result.selectedSources,completedSources:result.completedSources,processedSources:result.processedSources,locatedRetainedTasks:result.locatedRetainedTasks,complete:result.complete,providerStopped:result.providerStopped,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--locate-legacy-retained-witnesses"){
  if(!scopePath||!outPath||extra.length<1||extra.length>2||extra[0]!=="--owner-confirms-read-only-legacy-retained-witness"||extra.length===2&&!/^(0|[1-9]\d*)$/.test(extra[1]))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),st=fs.lstatSync(p,{bigint:true}),stamp=x=>C([String(x.dev),String(x.ino),String(x.size),String(x.mtimeNs),String(x.ctimeNs),String(x.mode),String(x.nlink)]),initial=stamp(st),unchanged=()=>{try{return stamp(fs.lstatSync(p,{bigint:true}))===initial;}catch(_){return false;}};
  if(st.nlink!==1n||st.size>24n*1024n*1024n)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_PRIVATE_SCOPE");
  const raw=fs.readFileSync(p,"utf8"),input=JSON.parse(raw),scope=extra.length===2?makeLegacyRetainedWitnessScope(input,Number(extra[1])):input,v=legacyRetainedWitnessScope(scope);
  if(!unchanged()||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_OUTPUT");
  const lease=ownerReviewLease(scope.seal,"LEGACY_RETAINED_WITNESS",v.plan.registry.writerId,unchanged);
  const result=await observeLegacyRetainedWitnessPlan(scope,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+v.plan.anchor.driveSlot],fetch});
  if(!unchanged()||fs.readFileSync(p,"utf8")!==raw)throw Error("OBSERVER_LEGACY_RETAINED_WITNESS_CHANGED");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,ordinal:result.ordinal,plannedBatches:result.plannedBatches,selectedSources:result.selectedSources,locatedRetainedTasks:result.locatedRetainedTasks,providerStopped:result.providerStopped,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--locate-legacy-index-tasks"||mode==="--reconcile-legacy-index-tasks"){
  if(!scopePath||!outPath||extra.length<2||extra.length>3||extra[1]!=="--owner-confirms-read-only-legacy-index-locator")throw Error("OBSERVER_LEGACY_LOCATOR_USAGE");
  const p=privatePath(scopePath,true),raw=fs.readFileSync(p,"utf8"),plan=legacyIndexLocatorPlan(JSON.parse(raw)),dest=privatePath(extra[0],false),root=legacyBatchDirectory(outPath),limit=extra.length===3?Number(extra[2]):1;
  if(dest===root||dest.startsWith(root+path.sep)||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_LOCATOR_OUTPUT");
  const lease=ownerReviewLease(plan.seal,"LEGACY_INDEX_LOCATOR",plan.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await runLegacyIndexLocatorPlan(plan,root,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+plan.anchor.driveSlot],fetch},limit,mode==="--reconcile-legacy-index-tasks");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,known:result.known,locatedIndexTasks:result.locatedIndexTasks,completedBatches:result.completedBatches,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-legacy-batches"||mode==="--reconcile-legacy-batches"){
  if(!scopePath||!outPath||extra.length<2||extra.length>3||extra[1]!=="--owner-confirms-read-only-legacy-batches")throw Error("OBSERVER_LEGACY_BATCH_USAGE");
  const p=privatePath(scopePath,true),raw=fs.readFileSync(p,"utf8"),plan=legacyPreservationPlanInput(JSON.parse(raw)),dest=privatePath(extra[0],false),root=legacyBatchDirectory(outPath),limit=extra.length===3?Number(extra[2]):1;
  if(dest===root||dest.startsWith(root+path.sep)||fs.existsSync(dest))throw Error("OBSERVER_LEGACY_BATCH_OUTPUT");
  const st=fs.lstatSync(p,{bigint:true}),stamp=x=>C([String(x.dev),String(x.ino),String(x.size),String(x.mtimeNs),String(x.ctimeNs),String(x.mode),String(x.nlink)]),initial=stamp(st);
  if(st.nlink!==1n)throw Error("OBSERVER_LEGACY_BATCH_PRIVATE_SCOPE");
  const lease=ownerReviewLease(plan.seal,"LEGACY_COVERAGE",plan.registry.writerId,()=>{try{return stamp(fs.lstatSync(p,{bigint:true}))===initial;}catch(_){return false;}});
  const result=await runLegacyBatchPlan(plan,root,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+plan.anchor.driveSlot],fetch},limit,mode==="--reconcile-legacy-batches");
  if(fs.readFileSync(p,"utf8")!==raw)throw Error("OBSERVER_LEGACY_BATCH_CHANGED");
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,known:result.known,plannedBatches:result.plannedBatches,completedBatches:result.completedBatches,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--reconcile-legacy-coverage"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-coverage")throw Error("OBSERVER_LEGACY_COVERAGE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const lease=ownerReviewLease(scope.seal,"LEGACY_COVERAGE",scope.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await collectLegacyCoverageReview(scope,{now:()=>Date.now(),current:lease.current,token:()=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+scope.anchor.driveSlot],fetch,readJournal:j=>{const q=privatePath(j.reviewPath,true),st=fs.lstatSync(q);if(st.nlink!==1||st.size>24*1024*1024)throw Error("OBSERVER_LEGACY_COVERAGE_PRIVATE_SCOPE");const bytes=fs.readFileSync(q,"utf8"),review=JSON.parse(bytes),v=readPreactivationJournal(review,j.directory);return {...v,scope:review,current:exact=>fs.readFileSync(q,"utf8")===bytes&&v.current(exact)};}});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({kind:result.kind,known:result.known,batchCount:result.batchCount,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-legacy-raw-pair"||mode==="--observe-legacy-revision-index"||mode==="--observe-legacy-retained-revision"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-preservation")throw Error("OBSERVER_LEGACY_PRESERVATION_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),input=JSON.parse(raw);
  if(C(Object.keys(input).sort())!==C(["census","scope"]))throw Error("OBSERVER_LEGACY_PRESERVATION_SCOPE");
  const result=await (mode==="--observe-legacy-raw-pair"?observeLegacyRawPair:mode==="--observe-legacy-revision-index"?observeLegacyRevisionIndex:observeLegacyRetainedRevision)(input.scope,input.census,{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),token:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,fetch});
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:result.status||"OWNER_LEGACY_PRESERVATION_COMPONENT_SAVED",gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-roster-components"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-roster-components")throw Error("OBSERVER_ROSTER_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),input=JSON.parse(raw);
  if(C(Object.keys(input).sort())!==C(["registry","roster","scope"]))throw Error("OBSERVER_ROSTER_SCOPE");
  const lease=ownerReviewLease(input.scope.seal,"ROSTER",input.registry.writerId,()=>fs.readFileSync(p,"utf8")===raw);
  const result=await observeWriterRosterComponents(input.scope,input.registry,input.roster,{now:()=>Date.now(),current:lease.current,readToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],executionToken:k=>process.env["NOVEL_V6_OWNER_EXECUTION_TOKEN_"+k],projectToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],driveToken:k=>process.env["NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_"+k],scriptFetch:fetch,driveFetch:fetch});
  exclusiveRemoteFile(dest,result);lease.finish(result);console.log(JSON.stringify({status:"OWNER_ROSTER_COMPONENTS_SAVED",declaredProjects:result.declaredProjectCount,holds:result.holds.length,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-workspace-root"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-workspace-root")throw Error("OBSERVER_WORKSPACE_ROOT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const result=await observeWorkspaceRoot(scope,{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),token:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,fetch});
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:"OWNER_WORKSPACE_ROOT_COMPONENT_SAVED",identityVerified:true,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-w5-baseline"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-w5-baseline")throw Error("OBSERVER_W5_BASELINE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const result=await observeW5Baseline(scope,{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),driveToken:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,driveFetch:fetch,gitFetch:fetch});
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:"OWNER_W5_BASELINE_COMPONENT_SAVED",sourceBaselineVerified:true,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--settle-w5-native"){
  if(!scopePath||!outPath||extra.length!==3||extra[2]!=="--owner-confirms-exact-w5-readback")throw Error("OBSERVER_W5_SETTLEMENT_USAGE");
  const inputs=[scopePath,extra[0],extra[1]].map(x=>privatePath(x,true)),raw=inputs.map(x=>fs.readFileSync(x,"utf8")),[scope,ticket,readback]=raw.map(JSON.parse),dest=privatePath(outPath,false);
  if(fs.existsSync(dest))throw Error("OBSERVER_W5_SETTLEMENT_OUTPUT");
  const current=()=>inputs.every((x,i)=>fs.readFileSync(x,"utf8")===raw[i]),io={current,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,driveToken:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,fetch,driveFetch:fetch,gitFetch:fetch};
  const result=await settleW5OwnerProject(scope,ticket,readback,io);exclusiveRemoteFile(dest,result);console.log(JSON.stringify(result));return;
 }
 if(mode==="--run-w5-native-and-readback"){
  if(!scopePath||!outPath||extra.length!==5||extra[4]!=="--owner-confirms-exact-w5-production-migration")throw Error("OBSERVER_W5_NATIVE_USAGE");
  const [ticketPath,readbackPath,repo,indir]=extra,inputs=[scopePath,ticketPath,readbackPath].map(x=>privatePath(x,true)),raw=inputs.map(x=>fs.readFileSync(x,"utf8")),[scope,ticket,readback]=raw.map(JSON.parse),dest=privatePath(outPath,false);
  const challenge=process.env.NOVEL_V6_W5_CHALLENGE,writeToken=process.env.NOVEL_V6_W5_GITHUB_WRITE_TOKEN,readToken=process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken=process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,driveToken=process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN;
  if(!/^[a-f0-9]{64}$/.test(challenge||"")||![writeToken,readToken,executionToken,driveToken].every(x=>typeof x==="string"&&x.length>0))throw Error("OBSERVER_W5_NATIVE_CREDENTIAL_REQUIRED");
  bindW5DispatchReadback(scope,ticket,readback);
  fs.mkdirSync(dest,{mode:0o700});
  const current=()=>inputs.every((x,i)=>fs.readFileSync(x,"utf8")===raw[i])&&process.env.NOVEL_V6_W5_CHALLENGE===challenge&&process.env.NOVEL_V6_W5_GITHUB_WRITE_TOKEN===writeToken&&process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN===readToken&&process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN===executionToken&&process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN===driveToken;
  const {withVerifiedW5NativeDispatchRemote}=require("./workspace_migration_cas.cjs");
  const result=await runW5NativeAndReadback(scope,ticket,readback,{current,send:(key,live)=>withVerifiedW5NativeDispatchRemote(repo,indir,key,{mode:"PRODUCTION_PHASE_TRANSPORT",current:live,writeToken:()=>writeToken},ticket,scope,{current:live,now:()=>Date.now(),readToken:()=>readToken,executionToken:()=>executionToken,fetch},challenge),readback:(rb,live)=>observeW5PublishedGit(rb,{current:live,now:()=>Date.now(),driveToken:()=>driveToken,driveFetch:fetch,gitFetch:fetch}),record:(name,row)=>exclusiveRemoteFile(path.join(dest,name+".json"),row)});
  exclusiveRemoteFile(path.join(dest,"summary.json"),result);console.log(JSON.stringify(result));if(!result.gitVerified)process.exitCode=2;return;
 }
 if(mode==="--observe-w5-published-git"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-w5-git")throw Error("OBSERVER_W5_GIT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const result=await observeW5PublishedGit(scope,{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),driveToken:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,driveFetch:fetch,gitFetch:fetch});
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:"OWNER_W5_GIT_COMPONENT_SAVED",gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--capture-legacy-source-backup"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-source")throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw),current=()=>fs.readFileSync(p,"utf8")===raw;
  if(fs.existsSync(dest))throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_EXISTS");
  const result=await captureLegacySourceBackup(scope,{current,now:()=>Date.now(),projectToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],projectGet:transport});
  if(!current())throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_REVOKED");
  const bytes=exclusiveRemoteFile(dest,result.backup);
  if(digest(bytes)!==result.backupBytesSha256)throw Error("OBSERVER_LEGACY_SOURCE_CAPTURE_CHANGED");
  const {backup,...summary}=result;
  console.log(JSON.stringify({status:"OWNER_LEGACY_SOURCE_CAPTURE_SAVED_PRIVATE_LOCAL_ONLY",...summary}));return;
 }
 if(mode==="--prepare-legacy-retirement"||mode==="--observe-legacy-retired-source"){
  const verifying=mode==="--observe-legacy-retired-source";
  if(!scopePath||!outPath||extra.length!==(verifying?2:1)||extra[extra.length-1]!=="--owner-confirms-read-only-legacy-source")throw Error("OBSERVER_LEGACY_RETIREMENT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw),q=verifying?privatePath(extra[0],true):null,proposalRaw=q?fs.readFileSync(q,"utf8"):null;
  const io={current:()=>fs.readFileSync(p,"utf8")===raw&&(!q||fs.readFileSync(q,"utf8")===proposalRaw),now:()=>Date.now(),projectToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],projectGet:transport,driveToken:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,driveFetch:fetch};
  const result=verifying?await observeLegacyRetiredSource(scope,JSON.parse(proposalRaw),io):await prepareLegacyRetirement(scope,io);
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({kind:result.kind,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-legacy-source-backup"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-read-only-legacy-source")throw Error("OBSERVER_LEGACY_SOURCE_BACKUP_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const result=await observeLegacySourceBackup(scope,{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),projectToken:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],projectGet:transport,driveToken:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,driveFetch:fetch});
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:"OWNER_LEGACY_SOURCE_BACKUP_COMPONENT_SAVED",gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--observe-legacy-state"||mode==="--capture-legacy-state-backup"){
  const capture=mode==="--capture-legacy-state-backup";
  if(!scopePath||!outPath||extra.length!==2||extra[1]!=="--owner-confirms-read-only-legacy")throw Error("OBSERVER_LEGACY_STATE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),pp=privatePath(extra[0],true),raw=fs.readFileSync(p,"utf8"),principalRaw=fs.readFileSync(pp,"utf8"),input=JSON.parse(raw),principal=JSON.parse(principalRaw);
  if(C(Object.keys(input).sort())!==C(["scope","spec"])||principal.status!=="OWNER_PRINCIPAL_COMPONENT_OBSERVED"||principal.gatePassed!==false||principal.releaseAuthorized!==false)throw Error("OBSERVER_LEGACY_STATE_SCOPE");
  const current=()=>fs.readFileSync(p,"utf8")===raw&&fs.readFileSync(pp,"utf8")===principalRaw;
  if(capture&&fs.existsSync(dest))throw Error("OBSERVER_LEGACY_STATE_CAPTURE_EXISTS");
  const result=await observeLegacyState(input.scope,input.spec,principal.observation,{current,now:()=>Date.now(),token:()=>process.env.NOVEL_V6_LEGACY_DRIVE_READ_TOKEN,fetch},capture);
  if(capture){
   if(!current())throw Error("OBSERVER_LEGACY_STATE_REVIEW");
   exclusiveRemoteBytes(dest,result.backupBytes);
   console.log(JSON.stringify({status:"OWNER_LEGACY_STATE_CAPTURE_SAVED_PRIVATE_LOCAL_ONLY",backupBytes:result.backupBytes.length,backupBytesSha256:result.backupBytesSha256,stateKind:input.spec.kind,known:result.observation.component.census.objects.length,pendingPreservation:"NOT_VERIFIED",gatePassed:false,releaseAuthorized:false}));return;
  }
  exclusiveRemoteFile(dest,result);console.log(JSON.stringify({status:result.status,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--stage-w5-input"){
  if(!scopePath||!outPath||extra.length!==1||extra[0]!=="--owner-confirms-private-upload")throw Error("OBSERVER_W5_INPUT_USAGE");
  const p=privatePath(scopePath,true),input=privatePath(outPath,true),scopeRaw=fs.readFileSync(p,"utf8"),raw=fs.readFileSync(input,"utf8"),scope=JSON.parse(scopeRaw),journal=w5InputOwnerJournal(scope);
  const result=await stageW5PrivateInput(scope,raw,{...journal,current:()=>fs.readFileSync(p,"utf8")===scopeRaw&&fs.readFileSync(input,"utf8")===raw,token:()=>process.env.NOVEL_V6_W5_PRIVATE_DRIVE_TOKEN,fetch});
  console.log(JSON.stringify(result));return;
 }
 if(mode==="--observe-w7"){
  if(!scopePath||!outPath||extra.length!==3||extra[2]!=="--owner-confirms-read-only-w7")throw Error("OBSERVER_W7_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=remoteScope(JSON.parse(raw));
  const result=await observeW7Source(scope,extra[0],extra[1],{current:()=>fs.readFileSync(p,"utf8")===raw,now:()=>Date.now(),localSource:w7LocalSource,gitRead:w7PublicGitRead,readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,fetch});
  const bytes=JSON.stringify(result,null,2)+"\n";fs.writeFileSync(dest,bytes,{mode:0o600,flag:"wx"});if(fs.readFileSync(dest,"utf8")!==bytes)throw Error("OBSERVER_PRIVATE_READBACK");
  console.log(JSON.stringify({status:"W7_SOURCE_DEPLOYMENT_COMPONENT_SAVED_NOT_AUTHORIZED",requiredSourceCount:result.requiredSourceCount,gatePassed:false,releaseAuthorized:false}));return;
 }
 if(mode==="--plan-run"||mode==="--plan-daily-sync"){
  const daily=mode==="--plan-daily-sync";
  if(!scopePath||!outPath||extra.length!==4||!(daily?extra[3]==="--owner-confirms-daily-sync":["--owner-confirms-private-executable","--owner-confirms-private-preactivation"].includes(extra[3])))throw Error("OBSERVER_REMOTE_PLAN_USAGE");
  const [scriptId,deploymentId,version]=extra,{packageAt}=require("./upgrade_isolated.cjs"),candidate=packageAt(scopePath),dest=privatePath(outPath,false);
  const body={schema:1,kind:daily?DAILY_SCOPE_KIND:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId,deploymentId,versionNumber:Number(version),codeSha256:candidate.codeSha256,fileSetSha256:candidate.fileSetSha256,allowed:daily?[DAILY_SYNC_OP]:extra[3]==="--owner-confirms-private-preactivation"?Object.keys(REMOTE_OPS):["STATUS","W4_STEP"]},scope=remoteScope({...body,seal:digest(C(body))},daily);
  await remotePreflight(scope,{current:()=>true,readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,fetch},daily);
  const bytes=JSON.stringify(scope,null,2)+"\n";fs.writeFileSync(dest,bytes,{mode:0o600,flag:"wx"});if(fs.readFileSync(dest,"utf8")!==bytes)throw Error("OBSERVER_REMOTE_RECEIPT");
  console.log(JSON.stringify({status:daily?"DAILY_SYNC_SCOPE_SAVED_NO_EXECUTION":"PRIVATE_EXECUTABLE_SCOPE_SAVED_NO_EXECUTION",releaseAuthorized:false}));return;
 }
 if(mode==="--run-predeployment"){
  if(!scopePath||!outPath||extra.length<2||extra.length>3||extra[1]!=="--owner-confirms-private-preactivation"||!["W4","READ","ALL"].includes(extra[0])||extra.length===3&&!/^[1-9]\d{0,2}$/.test(extra[2]))throw Error("OBSERVER_PREDEPLOYMENT_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=remoteScope(JSON.parse(raw)),limit=extra.length===3?Number(extra[2]):128,current=()=>fs.readFileSync(p,"utf8")===raw;
  if(limit>512||!current())throw Error("OBSERVER_PREDEPLOYMENT_SCOPE");
  const latch=createRemoteInterlock(path.join(require("node:os").homedir(),".novel-v6-remote"),scope.scriptId);
  if(latch.held())throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");
  fs.mkdirSync(dest,{mode:0o700});
  const result=await runPredeploymentBatch(scope,extra[0],{current,now:()=>Date.now(),run:async(op,i)=>{
   if(!current()||latch.held())throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");
   const dir=path.join(dest,String(i+1).padStart(4,"0"));fs.mkdirSync(dir,{mode:0o700});
   const x=await remoteRun(scope,op,{current,fetch,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,begin:r=>{latch.begin(r);exclusiveRemoteFile(path.join(dir,"pending.json"),r);},finish:r=>{exclusiveRemoteFile(path.join(dir,"result.json"),r);latch.finish(r);}});
   console.log(JSON.stringify({attempt:i+1,operation:op,status:x.status,result:x.result,releaseAuthorized:false}));return x;
  }},limit);
  exclusiveRemoteFile(path.join(dest,"summary.json"),result);
  console.log(JSON.stringify(result));if(result.status!=="PREDEPLOYMENT_OPERATIONS_COMPLETE")process.exitCode=2;return;
 }
 if(mode==="--run"||mode==="--run-daily-sync"){
  const daily=mode==="--run-daily-sync";
  if(!scopePath||!outPath||extra.length!==1||daily&&extra[0]!=="--owner-confirms-daily-sync")throw Error("OBSERVER_REMOTE_USAGE");
  const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
  const current=()=>fs.readFileSync(p,"utf8")===raw;
  // Exclusive new receipt directory. Never reuse a previous attempt path.
  remoteScope(scope,daily);
  const op=daily?DAILY_SYNC_OP:extra[0];
  const latch=op!=="STATUS"?createRemoteInterlock(path.join(require("node:os").homedir(),".novel-v6-remote"),scope.scriptId):null;
  if(latch?.held())throw Error("OBSERVER_REMOTE_PREVIOUS_W4_PENDING");
  fs.mkdirSync(dest,{mode:0o700});const write=(name,x)=>exclusiveRemoteFile(path.join(dest,name),x);
  const result=await remoteRun(scope,op,{current,fetch,now:()=>Date.now(),readToken:()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN,executionToken:()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,begin:x=>{latch?.begin(x);write("pending.json",x);},finish:x=>{write("result.json",x);latch?.finish(x);}},daily);
  console.log(JSON.stringify({status:result.status,result:result.result,releaseAuthorized:false}));if(!result.result)process.exitCode=2;return;
 }
 if(!["--collect","--collect-refresh"].includes(mode)||!scopePath||!outPath||extra.length)throw Error("OBSERVER_USAGE");
 const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
 const current=()=>fs.readFileSync(p,"utf8")===raw;
 const provider=mode==="--collect-refresh"?createReadOnlyCredentialProvider({current,now:()=>Date.now(),fetch,credentials:k=>({clientId:process.env["NOVEL_V6_OBSERVER_CLIENT_ID_"+k],clientSecret:process.env["NOVEL_V6_OBSERVER_CLIENT_SECRET_"+k],refreshToken:process.env["NOVEL_V6_OBSERVER_REFRESH_TOKEN_"+k]})}):null;
 const result=await collect(scope,{now:()=>Date.now(),current,token:k=>provider?provider.token(k):process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],get:transport});
 const bytes=JSON.stringify(result,null,2)+"\n";fs.writeFileSync(dest,bytes,{mode:0o600,flag:"wx"});
 if(fs.readFileSync(dest,"utf8")!==bytes)throw Error("OBSERVER_PRIVATE_READBACK");
 console.log(JSON.stringify({status:"OWNER_REST_PARTIAL_OBSERVATION_SAVED",projects:result.projects.length,nonterminal:result.projects.reduce((n,p)=>n+p.nonterminalProcesses,0),releaseAuthorized:false}));
})().catch(e=>{if(process.argv.length===3&&process.argv[2]==="--self-test")console.error(e.stack||e.message);else console.error(/^OBSERVER_[A-Z0-9_]+$/.test(e.message)||/^WORKSPACE_OBSERVER_[A-Z0-9_]+$/.test(e.message)?e.message:"OBSERVER_REVIEW_REQUIRED");process.exitCode=1;});
