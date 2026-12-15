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
async function collect(scope,io){
 approvedScope(scope);
 const started=io.now(),current=()=>io.current()===true&&io.now()>=started&&io.now()-started<=120000&&approvedScope(scope).seal===scope.seal,results=[];
 if(!current())throw Error("OBSERVER_SCOPE_REQUIRED");
 // Bound concurrent reads. Refuse stale aggregate instead of quietly
 // accepting a mixture of observations from different time windows.
 for(let i=0;i<scope.projects.length;i+=3){
  const part=await Promise.all(scope.projects.slice(i,i+3).map(async p=>{
   const token=io.token(p.credentialSlot);if(!token||!current())throw Error("OBSERVER_TOKEN_REQUIRED");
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
module.exports={approvedScope,requestURL,transport,collect,selfTest};
if(require.main===module)(async()=>{
 const [mode,scopePath,outPath,...extra]=process.argv.slice(2);
 if(mode==="--self-test"&&!scopePath){console.log(JSON.stringify({status:"OWNER_REST_OBSERVER_MOCK_PASS_NOT_AUTHORIZED",checks:(await selfTest()).length}));return;}
 if(mode!=="--collect"||!scopePath||!outPath||extra.length)throw Error("OBSERVER_USAGE");
 const p=privatePath(scopePath,true),dest=privatePath(outPath,false),raw=fs.readFileSync(p,"utf8"),scope=JSON.parse(raw);
 const result=await collect(scope,{now:()=>Date.now(),current:()=>fs.readFileSync(p,"utf8")===raw,token:k=>process.env["NOVEL_V6_OBSERVER_TOKEN_"+k],get:transport});
 const bytes=JSON.stringify(result,null,2)+"\n";fs.writeFileSync(dest,bytes,{mode:0o600,flag:"wx"});
 if(fs.readFileSync(dest,"utf8")!==bytes)throw Error("OBSERVER_PRIVATE_READBACK");
 console.log(JSON.stringify({status:"OWNER_REST_PARTIAL_OBSERVATION_SAVED",projects:result.projects.length,nonterminal:result.projects.reduce((n,p)=>n+p.nonterminalProcesses,0),releaseAuthorized:false}));
})().catch(e=>{console.error(/^OBSERVER_[A-Z0-9_]+$/.test(e.message)||/^WORKSPACE_OBSERVER_[A-Z0-9_]+$/.test(e.message)?e.message:"OBSERVER_REVIEW_REQUIRED");process.exitCode=1;});
