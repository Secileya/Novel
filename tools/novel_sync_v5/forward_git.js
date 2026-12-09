/* Main-branch candidate, exact attested path only. Uses GitHub Contents PUT
 * without update SHA (create-only) rather than exposing loose public blobs.
 * No force push, delete, overwrite, branch creation or Canon path. */
var NovelV5ForwardGit=(function(){
'use strict';
var h40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function build(env,approval){
 if(!approval||!h64(approval.sha256)||!h64(approval.pathSha256)||!Number.isSafeInteger(approval.bytes)||approval.bytes<1||approval.bytes>1048576||!['text/plain','text/markdown','application/json'].includes(approval.mime)||typeof approval.projectPath!=='string'||!approval.projectPath.startsWith('小說/')||approval.projectPath.split('/').length!==2||!approval.sourceId||!/^[A-Za-z0-9_-]{1,160}$/.test(approval.sourceId))throw Error('FORWARD_DESTINATION_APPROVAL');
 var prefix=approval.projectPath+'/來源原件/drive/user/'+approval.sourceId+'/'+approval.sha256+'/raw/';
 function check(p){if(!env.held()||typeof p!=='string'||!p.startsWith(prefix)||p.slice(prefix.length).length<1||p.slice(prefix.length).includes('/')||/[\\\u0000-\u001f\u007f]/.test(p)||p.split('/').some(s=>!s||s==='.'||s==='..')||env.digestText(p)!==approval.pathSha256)throw Error('FORWARD_PATH_NOT_APPROVED');}
 function head(){if(!env.held())throw Error('FORWARD_LOCK_REQUIRED');var h=env.provider.head();if(!h40(h))throw Error('FORWARD_HEAD_INVALID');return h;}
 function read(p){
  check(p);var commit=head(),entry=env.provider.locate(commit,p);if(!entry)return null;
  if(entry.type!=='blob'||entry.mode!=='100644'||!h40(entry.blob)||!Number.isSafeInteger(entry.bytes)||entry.bytes<0||entry.bytes>1048576)throw Error('FORWARD_DESTINATION_NOT_REGULAR_RAW');
  var b=env.provider.raw(entry),sha=env.digestBytes(b);if(b.length!==entry.bytes||env.gitSha(b)!==entry.blob||!h64(sha))throw Error('FORWARD_GIT_READBACK');
  return {bytes:b,sha256:sha,receiptId:'git:'+entry.blob,blob:entry.blob,commit,mode:entry.mode,path:p};
 }
 function createOnly(x,guard){
  check(x.path);
  if(typeof guard!=='function'||x.expectedAbsent!==true||!h40(x.expectedHead)||x.sha256!==approval.sha256||x.mime!==approval.mime||!x.bytes||x.bytes.length!==approval.bytes||env.digestBytes(x.bytes)!==approval.sha256)throw Error('FORWARD_BYTES_NOT_APPROVED');
  if(head()!==x.expectedHead||read(x.path))throw Error('FORWARD_DESTINATION_CHANGED');
  if(env.reserveReadback)env.reserveReadback();
  guard();check(x.path);if(head()!==x.expectedHead)throw Error('FORWARD_HEAD_CHANGED');
  // Contents API requires sha when updating; deliberately omit it. A concurrent
  // unrelated commit may be accepted, but a concurrent existing file must not be
  // overwritten. The provider's actual create-only behavior requires live tests.
  var r=env.gh('/contents/'+x.path.split('/').map(encodeURIComponent).join('/'),'put',{message:'V5 preserve approved source original',content:env.base64(x.bytes),branch:'main'});
  if(!r||!r.content||r.content.path!==x.path||r.content.sha!==env.gitSha(x.bytes)||!r.commit||!h40(r.commit.sha))throw Error('FORWARD_WRITE_RESPONSE_UNVERIFIED');
  var actual=read(x.path);
  if(!actual||actual.sha256!==approval.sha256||actual.bytes.length!==approval.bytes||actual.blob!==r.content.sha)throw Error('FORWARD_DESTINATION_READBACK_FAILED');
  return actual;
 }
 return {head,read,createOnly};
}
return {build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ForwardGit;

/* V6 adaptation: atomic expectedHeadOid GraphQL write candidate. Historical V5 writer unchanged. */
function createV6GitWriter(env,b){
 const h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const valid=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!b||b.repository!=="Secileya/Novel"||b.branch!=="main"||b.enabled!==true||b.ownerApproved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_GIT_WRITE_BINDING");
 const held=()=>{if(env.held()!==true)throw Error("V6_GIT_WRITER_LOCK");};
 function head(){held();const c=env.reader.head();if(!h40(c))throw Error("V6_GIT_HEAD");return c;}
 function entry(commit,path){held();if(!h40(commit)||!valid(path))throw Error("V6_GIT_PATH");const e=env.reader.locate(commit,path);if(e===null)return null;if(!e||e.commit!==commit||e.path!==path||e.mode!=="100644"||!h40(e.blob)||!Number.isSafeInteger(e.bytes)||e.bytes<0||e.bytes>b.maxBytes)throw Error("V6_GIT_ENTRY");return e;}
 function at(commit,path){
  const e=entry(commit,path);if(!e)return null;
  const bytes=env.raw(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob)throw Error("V6_GIT_RAW_READBACK");
  const sha256=env.digestBytes(bytes);if(!h64(sha256))throw Error("V6_GIT_SHA256");
  return {...e,bytes,sha256};
 }
 function readGit(path){const c=head(),r=at(c,path);if(head()!==c)throw Error("V6_GIT_READ_RACE");return r;}
 function write(x,guard,mode){
  held();
  if(!x||!valid(x.path)||!h40(x.expectedHead)||!h64(x.sha256)||typeof x.mime!=="string"||x.mime.startsWith("application/vnd.google-apps.")||!x.bytes||!Number.isSafeInteger(x.bytes.length)||x.bytes.length>b.maxBytes||env.digestBytes(x.bytes)!==x.sha256||typeof guard!=="function")throw Error("V6_GIT_WRITE_REQUEST");
  const wanted=env.gitBlob(x.bytes);if(!h40(wanted))throw Error("V6_GIT_BLOB");
  if(mode==="CREATE"&&x.expectedAbsent!==true||mode==="UPDATE"&&(!h40(x.expectedBlob)||x.expectedBlob===wanted))throw Error("V6_GIT_WRITE_MODE");
  if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const prior=entry(x.expectedHead,x.path);
  if(mode==="CREATE"?prior!==null:!prior||prior.blob!==x.expectedBlob)throw Error("V6_GIT_DESTINATION_CHANGED");
  env.reserve(x.bytes.length);const contents=env.base64(x.bytes);
  if(typeof contents!=="string"||contents.length!==4*Math.ceil(x.bytes.length/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(contents))throw Error("V6_GIT_BASE64");
  // No loose public objects, no force push, no deletions. FileAddition is
  // replace-capable, so absence/old blob MUST be verified at expectedHead.
  // The provider atomically compares that same expectedHeadOid.
  if(guard(x,mode)!==true)throw Error("V6_GIT_FINAL_AUTHORITY");
  held();if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const input={branch:{repositoryNameWithOwner:b.repository,refName:"refs/heads/"+b.branch},expectedHeadOid:x.expectedHead,message:{headline:mode==="CREATE"?"V6 preserve approved source":"V6 update verified parallel source"},fileChanges:{additions:[{path:x.path,contents}]}};
  const response=env.commit(input);
  const oid=response&&response.oid;if(!h40(oid)||oid===x.expectedHead)throw Error("V6_GIT_WRITE_RESPONSE");
  const r=at(oid,x.path);
  if(!r||r.blob!==wanted||r.sha256!==x.sha256||r.bytes.length!==x.bytes.length)throw Error("V6_GIT_COMMIT_READBACK");
  const current=readGit(x.path);
  if(!current||current.blob!==wanted||current.sha256!==x.sha256)throw Error("V6_GIT_WRITE_HISTORICAL_REVIEW");
  return {...current,writeCommit:oid,previousCommit:x.expectedHead,previousBlob:prior?prior.blob:null};
 }
 return {head,readGit,readAt:at,createOnly:(x,g)=>write(x,g,"CREATE"),updateOnly:(x,g)=>write(x,g,"UPDATE")};
}

function novelV6GitWriterFromGas_(binding,held,budget,token,reader){
 // Token is supplied by existing private runtime, never returned or logged.
 const digest=(algorithm,bytes)=>Utilities.computeDigest(algorithm,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const gitBlob=bytes=>digest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes)));
 function req(url,method,payload){
  if(held()!==true||typeof token()!=="string"||!token())throw Error("V6_GIT_RUNTIME_AUTH");
  const opts={method,headers:{Authorization:"Bearer "+token(),Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false};
  if(payload!==undefined){opts.contentType="application/json";opts.payload=JSON.stringify(payload);}
  const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,opts)),code=r.getResponseCode();
  budget.http(code,r.getAllHeaders());if(code!==200)throw Error("V6_GIT_HTTP_"+code);
  return JSON.parse(r.getContentText());
 }
 function raw(blob){const r=req("https://api.github.com/repos/Secileya/Novel/git/blobs/"+blob,"get");if(!r||r.sha!==blob||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(r.size!==bytes.length)throw Error("V6_GIT_BLOB_SIZE");return bytes;}
 return createV6GitWriter({held,reader,raw,gitBlob,digestBytes:b=>digest(Utilities.DigestAlgorithm.SHA_256,b),base64:b=>Utilities.base64Encode(b),reserve:n=>budget.reserve({fetch:12},3000),commit:input=>{
  const r=req("https://api.github.com/graphql","post",{query:"mutation V6Commit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}",variables:{input}});
  if(!r||r.errors&&r.errors.length||!r.data||!r.data.createCommitOnBranch||!r.data.createCommitOnBranch.commit)throw Error("V6_GIT_GRAPHQL_REJECTED");
  return r.data.createCommitOnBranch.commit;
 }},binding);
}

function testV6GitWriter(make){
 const checks=[],ok=(n,f)=>{if(!f())throw Error(n);checks.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),OLDH="b".repeat(64),G="c".repeat(40),OLD="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),OTHER="1".repeat(40),path="小說/作品/01_章節/121_正文.txt",raw=[1,2,3],old=[4,5,6];
 const b={repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:20*1024*1024};
 const x={path,expectedHead:C,expectedAbsent:true,bytes:raw,sha256:H,mime:"text/plain"};
 function fixture(existing=false){
  const f={head:C,tree:new Map([[C,existing?OLD:null]]),calls:0,held:true,grant:true,mode:"100644"};
  const env={held:()=>f.held,reader:{head:()=>f.head,locate:(c,p)=>{const blob=f.tree.get(c);return blob?{commit:c,path:p,mode:f.mode,blob,bytes:3}:null}},raw:sha=>sha===G?raw:old,gitBlob:bytes=>bytes[0]===1?G:OLD,digestBytes:bytes=>bytes[0]===1?H:OLDH,base64:()=>"AQID",reserve:()=>{},commit:i=>{f.calls++;f.input=i;if(i.expectedHeadOid!==f.head)throw Error("atomic conflict");f.tree.set(NEXT,G);f.head=NEXT;return {oid:NEXT}}};
  f.env=env;f.w=make(env,b);f.guard=()=>f.grant;return f;
 }
 ok("create-only exact commit and raw readback",()=>{let f=fixture(),r=f.w.createOnly(x,f.guard);return r.blob===G&&r.writeCommit===NEXT&&r.previousBlob===null&&f.input.expectedHeadOid===C&&f.input.fileChanges.additions[0].contents==="AQID"&&!f.input.fileChanges.deletions;});
 ok("existing path cannot be replaced by create",()=>{let f=fixture(true);return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("update checks exact old blob and expected head",()=>{let f=fixture(true),r=f.w.updateOnly({...x,expectedBlob:OLD},f.guard);return r.previousBlob===OLD&&r.blob===G&&f.tree.get(C)===OLD;});
 ok("wrong update baseline rejected",()=>{let f=fixture(true);return fails(()=>f.w.updateOnly({...x,expectedBlob:"2".repeat(40)},f.guard))&&f.calls===0;});
 ok("update never creates missing file",()=>{let f=fixture();return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("head race blocked at provider CAS",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{f.head=OTHER;return c(i)};return fails(()=>f.w.createOnly(x,f.guard))&&!f.tree.has(NEXT);});
 ok("late revocation no mutation",()=>{let f=fixture();f.grant=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("network lost response not blindly repeated",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{c(i);throw Error("lost")};return fails(()=>f.w.createOnly(x,f.guard))&&f.w.readGit(path).blob===G&&f.calls===1;});
 ok("readback tampering rejected",()=>{let f=fixture();f.env.raw=()=>old;return fails(()=>f.w.createOnly(x,f.guard));});
 ok("nonregular file rejected",()=>{let f=fixture(true);f.mode="120000";return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("path escape rejected",()=>{let f=fixture();return fails(()=>f.w.createOnly({...x,path:"小說/../AGENTS.md"},f.guard))&&f.calls===0;});
 ok("no lock no write",()=>{let f=fixture();f.held=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("20 MiB configured boundary accepts bytes with no normalization",()=>{let f=fixture(),n=20*1024*1024,bytes=new Uint8Array(n);bytes[0]=1;bytes[n-1]=255;f.env.base64=()=>("A".repeat(4*Math.ceil(n/3)-1)+"=");f.env.raw=()=>bytes;const c=f.env.reader.locate;f.env.reader.locate=(k,p)=>{const e=c(k,p);return e?{...e,bytes:n}:null};return f.w.createOnly({...x,bytes},f.guard).bytes.length===n;});
 return checks;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6GitWriter=createV6GitWriter;module.exports.testV6GitWriter=testV6GitWriter;if(require.main===module)console.log(JSON.stringify(testV6GitWriter(createV6GitWriter)));}
