"use strict";
/* Owner-side read-only observation, no cloud writes, no release grant.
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
 const scopes=required.slice().sort(),allowed=new Set(scopes),cache=new Map(),inflight=new Map();
 if(!scopes.length||allowed.size!==scopes.length||scopes.some(s=>![...REST_SCOPES,"https://www.googleapis.com/auth/drive.readonly"].includes(s)))throw Error("OBSERVER_CREDENTIAL_SCOPE");
 const valid=s=>typeof s==="string"&&s.length>0&&s.length<=8192&&!/[\r\n]/.test(s);
 async function refresh(k){
  if(io.current()!==true||!slot(k))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  const config=io.credentials(k),{clientId,clientSecret,refreshToken}=config||{};
  if(![clientId,clientSecret,refreshToken].every(valid))throw Error("OBSERVER_REFRESH_REQUIRED");
  const response=await io.fetch("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:"refresh_token"}),signal:AbortSignal.timeout(15000)});
  if(response.status!==200||io.current()!==true)throw Error("OBSERVER_REFRESH_DENIED");
  // Google refresh responses normally contain scope. Reject an absent scope
  // rather than assuming the refresh token is least privilege.
  const reader=response.body?.getReader();if(!reader)throw Error("OBSERVER_REFRESH_RESPONSE");
  let n=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536)throw Error("OBSERVER_REFRESH_RESPONSE");parts.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  const p=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
  if(!valid(p.access_token)||String(p.token_type).toLowerCase()!=="bearer"||!Number.isSafeInteger(p.expires_in)||p.expires_in<180||p.expires_in>7200||typeof p.scope!=="string"||C([...new Set(p.scope.split(/\s+/).filter(Boolean))].sort())!==C(scopes)||p.refresh_token!==undefined)throw Error("OBSERVER_REFRESH_SCOPE_OR_RESPONSE");
  if(io.current()!==true||C(io.credentials(k))!==C(config))throw Error("OBSERVER_CREDENTIAL_REVOKED");
  const x={token:p.access_token,expires:io.now()+p.expires_in*1000,configPin:digest(C(config))};cache.set(k,x);return x.token;
 }
 async function token(k){
  if(io.current()!==true||!slot(k)){cache.delete(k);throw Error("OBSERVER_CREDENTIAL_REVOKED");}
  const x=cache.get(k),config=io.credentials(k);
  if(x&&x.configPin===digest(C(config))&&io.now()+150000<x.expires)return x.token;
  cache.delete(k);if(inflight.has(k))return inflight.get(k);
  const p=refresh(k).finally(()=>inflight.delete(k));inflight.set(k,p);return p;
 }
 return {token,invalidate:k=>cache.delete(k)};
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
module.exports={approvedScope,requestURL,transport,collect,selfTest,createReadOnlyCredentialProvider,refreshTests};
if(require.main===module)(async()=>{
 const [mode,scopePath,outPath,...extra]=process.argv.slice(2);
 if(mode==="--self-test"&&!scopePath){console.log(JSON.stringify({status:"OWNER_REST_OBSERVER_MOCK_PASS_NOT_AUTHORIZED",checks:(await selfTest()).length,refreshChecks:(await refreshTests()).length}));return;}
 if(!["--collect","--collect-refresh"].includes(mode)||!scopePath||!outPath||extra.length)throw Error("OBSERVER_USAGE");
 const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
 const current=()=>fs.readFileSync(p,"utf8")===raw;
 const provider=mode==="--collect-refresh"?createReadOnlyCredentialProvider({current,now:()=>Date.now(),fetch,credentials:k=>({clientId:process.env["NOVEL_V6_OBSERVER_CLIENT_ID_"+k],clientSecret:process.env["NOVEL_V6_OBSERVER_CLIENT_SECRET_"+k],refreshToken:process.env["NOVEL_V6_OBSERVER_REFRESH_TOKEN_"+k]})}):null;
 const result=await collect(scope,{now:()=>Date.now(),current,token:k=>provider?provider.token(k):process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],get:transport});
 const bytes=JSON.stringify(result,null,2)+"\n";fs.writeFileSync(dest,bytes,{mode:0o600,flag:"wx"});
 if(fs.readFileSync(dest,"utf8")!==bytes)throw Error("OBSERVER_PRIVATE_READBACK");
 console.log(JSON.stringify({status:"OWNER_REST_PARTIAL_OBSERVATION_SAVED",projects:result.projects.length,nonterminal:result.projects.reduce((n,p)=>n+p.nonterminalProcesses,0),releaseAuthorized:false}));
})().catch(e=>{console.error(/^OBSERVER_[A-Z0-9_]+$/.test(e.message)||/^WORKSPACE_OBSERVER_[A-Z0-9_]+$/.test(e.message)?e.message:"OBSERVER_REVIEW_REQUIRED");process.exitCode=1;});
