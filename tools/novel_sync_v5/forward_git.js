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
 function pathHasHistory(path){if(!valid(path)||typeof env.history!=="function")throw Error("V6_GIT_HISTORY_REQUIRED");const c=head(),r=env.history(c,path);if(typeof r!=="boolean"||head()!==c)throw Error("V6_GIT_HISTORY_UNVERIFIED");return r;}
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
  const input={branch:{repositoryNameWithOwner:b.repository,branchName:b.branch},expectedHeadOid:x.expectedHead,message:{headline:mode==="CREATE"?"V6 preserve approved source":"V6 update verified parallel source"},fileChanges:{additions:[{path:x.path,contents}]}};
  if(env.beforeCommit!==undefined&&(typeof env.beforeCommit!=="function"||env.beforeCommit(x,mode)!==true))throw Error("V6_GIT_MUTATION_AUTHORITY");
  held();const response=env.commit(input);
  const oid=response&&response.oid;if(!h40(oid)||oid===x.expectedHead)throw Error("V6_GIT_WRITE_RESPONSE");
  const r=at(oid,x.path);
  if(!r||r.blob!==wanted||r.sha256!==x.sha256||r.bytes.length!==x.bytes.length)throw Error("V6_GIT_COMMIT_READBACK");
  const current=readGit(x.path);
  if(!current||current.blob!==wanted||current.sha256!==x.sha256)throw Error("V6_GIT_WRITE_HISTORICAL_REVIEW");
  return {...current,writeCommit:oid,previousCommit:x.expectedHead,previousBlob:prior?prior.blob:null};
 }
 return {head,readGit,readAt:at,inspectAt:entry,pathHasHistory,gitBlob:env.gitBlob,createOnly:(x,g)=>write(x,g,"CREATE"),updateOnly:(x,g)=>write(x,g,"UPDATE")};
}

function novelV6GitWriterFromGas_(binding,held,budget,token,reader,beforeCommit=undefined){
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
 return createV6GitWriter({held,reader,raw,gitBlob,beforeCommit,history:(commit,path)=>{const r=req("https://api.github.com/repos/Secileya/Novel/commits?sha="+encodeURIComponent(commit)+"&path="+encodeURIComponent(path)+"&per_page=1","get");if(!Array.isArray(r)||r.some(x=>!x||!/^[a-f0-9]{40}$/.test(x.sha||"")))throw Error("V6_GIT_HISTORY_RESPONSE");return r.length>0;},digestBytes:b=>digest(Utilities.DigestAlgorithm.SHA_256,b),base64:b=>Utilities.base64Encode(b),reserve:n=>budget.reserve({fetch:12},3000),commit:input=>{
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
 ok("GraphQL CommittableBranch exact schema",()=>{let f=fixture();f.w.createOnly(x,f.guard);return Object.keys(f.input.branch).sort().join(",")==="branchName,repositoryNameWithOwner"&&f.input.branch.branchName==="main"&&f.input.branch.repositoryNameWithOwner==="Secileya/Novel";});
 ok("existing path cannot be replaced by create",()=>{let f=fixture(true);return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("update checks exact old blob and expected head",()=>{let f=fixture(true),r=f.w.updateOnly({...x,expectedBlob:OLD},f.guard);return r.previousBlob===OLD&&r.blob===G&&f.tree.get(C)===OLD;});
 ok("wrong update baseline rejected",()=>{let f=fixture(true);return fails(()=>f.w.updateOnly({...x,expectedBlob:"2".repeat(40)},f.guard))&&f.calls===0;});
 ok("update never creates missing file",()=>{let f=fixture();return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("head race blocked at provider CAS",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{f.head=OTHER;return c(i)};return fails(()=>f.w.createOnly(x,f.guard))&&!f.tree.has(NEXT);});
 ok("separate mutation authority refusal and success",()=>{let f=fixture(),n=0;f.env.beforeCommit=()=>{n++;return false};if(!fails(()=>f.w.createOnly(x,f.guard))||f.calls!==0||n!==1)return false;f.env.beforeCommit=()=>{n++;return true};return f.w.createOnly(x,f.guard).blob===G&&f.calls===1&&n===2;});
 ok("revocation during mutation authority check blocks provider",()=>{let f=fixture();f.env.beforeCommit=()=>{f.held=false;return true};return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("late revocation no mutation",()=>{let f=fixture();f.grant=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("network lost response not blindly repeated",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{c(i);throw Error("lost")};return fails(()=>f.w.createOnly(x,f.guard))&&f.w.readGit(path).blob===G&&f.calls===1;});
 ok("readback tampering rejected",()=>{let f=fixture();f.env.raw=()=>old;return fails(()=>f.w.createOnly(x,f.guard));});
 ok("nonregular file rejected",()=>{let f=fixture(true);f.mode="120000";return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("path escape rejected",()=>{let f=fixture();return fails(()=>f.w.createOnly({...x,path:"小說/../AGENTS.md"},f.guard))&&f.calls===0;});
 ok("no lock no write",()=>{let f=fixture();f.held=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("20 MiB configured boundary accepts bytes with no normalization",()=>{let f=fixture(),n=20*1024*1024,bytes=new Uint8Array(n);bytes[0]=1;bytes[n-1]=255;f.env.base64=()=>("A".repeat(4*Math.ceil(n/3)-1)+"=");f.env.raw=()=>bytes;const c=f.env.reader.locate;f.env.reader.locate=(k,p)=>{const e=c(k,p);return e?{...e,bytes:n}:null};return f.w.createOnly({...x,bytes},f.guard).bytes.length===n;});
 ok("path history requires trusted pinned provider",()=>{let f=fixture();return fails(()=>f.w.pathHasHistory(path));});
 ok("path history queried at exact head and race rejected",()=>{let f=fixture();f.env.history=(c,p)=>c===C&&p===path;let yes=f.w.pathHasHistory(path);f.env.history=()=>{f.head=OTHER;return false;};return yes&&fails(()=>f.w.pathHasHistory(path));});
 return checks;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6GitWriter=createV6GitWriter;module.exports.testV6GitWriter=testV6GitWriter;if(require.main===module)console.log(JSON.stringify(testV6GitWriter(createV6GitWriter)));}

function createV6GitPlacementIO(env,journal,writer,privateIO,b){
 function held(){if(journal.isHeld()!==true)throw Error("V6_PLACEMENT_ADAPTER_LOCK");}
 function readPrivateStage(s){
  held();
  const j=env.readTransferReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.mime!==s.mime||j.bytes!==s.bytes||!privateIO.checkBinding(b))throw Error("V6_STAGE_JOURNAL_REQUIRED");
  const o=privateIO.readPrivate(j.objectId,b),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==j.bytes||privateIO.digestBytes(o.bytes)!==j.sha256)throw Error("V6_STAGE_READBACK");
  return {objectId:j.objectId,version:j.destinationVersion,key:j.key,privateVerified:true,bytes:o.bytes};
 }
 function verifyBaseline(old){held();const stage=readPrivateStage(old),r=writer.readAt(old.commit,old.path);return !!(r&&r.blob===old.blob&&r.sha256===old.sha256&&r.bytes.length===old.bytes&&env.gitBlob(stage.bytes)===old.blob);}
 function sourceCurrent(s){
  held();
  const m=privateIO.meta(s.sourceId),control=privateIO.control(s.sourceId,b);
  if(!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||m.canDownload!==true||!control||control.privateApproved!==true||!control.route)return false;
  const p=env.format.plan(m,control.route);
  return p.status==="PLANNED"&&p.representations.some(r=>r.key===s.representation&&r.mime===s.mime&&r.path===s.path)&&env.sourceIdentityCurrent(s,m,control)===true;
 }
 return {lock:journal.lock,publicationGrant:s=>{held();return env.publicationGrant(s);},claim:(p,s)=>{held();return env.claim(p,s);},readPrivateStage,sourceCurrent,head:writer.head,readGit:writer.readGit,pathHasHistory:writer.pathHasHistory,digestText:privateIO.digestText,digestBytes:privateIO.digestBytes,gitBlob:env.gitBlob,getIntent:journal.get,putIntent:journal.put,getBaseline:journal.getBaseline,recordBaseline:journal.recordBaseline,recordConflict:journal.recordConflict,conflictClaim:typeof env.conflictClaim==='function'?(s,x)=>{held();return env.conflictClaim(s,x);}:undefined,conflictGrant:typeof env.conflictGrant==='function'?(s,x)=>{held();return env.conflictGrant(s,x);}:undefined,verifyBaseline,reserve:()=>{held();env.reserve();},createGitOnly:writer.createOnly,updateGitOnly:writer.updateOnly};
}

function testV6GitPlacementIO(make,build,placement,journalFactory,S){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const path="小說/作品/章節/原稿.txt",H="a".repeat(64),H2="b".repeat(64),B="c".repeat(40),B2="d".repeat(40),C="e".repeat(40),C2="f".repeat(40),C3="1".repeat(40),raw1=[1,2,3],raw2=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 function fixture(){
  let f={head:C,tree:new Map([[C,null]]),raw:new Map([[B,raw1],[B2,raw2]]),version:"1",granted:true,calls:0,receipts:new Map(),objects:new Map(),heads:new Map(),seq:0,stages:new Map()};
  const storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const dg=b=>b[0]===1?H:H2,gb=b=>b[0]===1?B:B2;
  f.job=(v,b,h)=>{const key=digest(v),s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:v,representation:"RAW",path,mime:"text/plain",sha256:h,bytes:3,objectId:"stage"+v,destinationVersion:"1",key};const j={...s,status:"PRIVATE_VERIFIED",name:"原件"+v};f.receipts.set(key,j);f.stages.set(s.objectId,{meta:{id:s.objectId,version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:b});return s;};
  f.s1=f.job("1",raw1,H);f.s2=f.job("2",raw2,H2);
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init});
   const reader={head:()=>f.head,locate:(c,p)=>{const b=f.tree.get(c);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>f.raw.get(b),gitBlob:gb,digestBytes:dg,base64:b=>b[0]===1?"AQID":"BAUG",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const n=f.head===C?C2:C3;f.tree.set(n,i.fileChanges.additions[0].contents==="AQID"?B:B2);f.head=n;f.calls++;return {oid:n};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true,managedUpdateApproved:true};
   const io=make({readTransferReceipt:k=>f.receipts.get(k),publicationGrant:s=>f.granted?{...s,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1}:null,claim:()=>claim,format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:"text/plain",path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{}},j,writer,{checkBinding:()=>true,readPrivate:id=>f.stages.get(id),meta:id=>({id,version:f.version,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j,writer};
  };
  return f;
 }
 ok("integrated creation then reopened managed update and idempotent retry",()=>{const f=fixture();let x=f.open(true);if(placement.driveToGit(x.io,f.s1).status!=="CORRECT_LOCATION_VERIFIED")return false;f.version="2";x=f.open(false);if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;return f.calls===2&&f.tree.get(C2)===B&&f.tree.get(C3)===B2&&x.j.lock(()=>x.j.getBaseline(f.s2).sourceVersion)==="2";});
 ok("missing historical stage prevents replacement",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.stages.delete(f.s1.objectId);x=f.open(false);return fails(()=>placement.driveToGit(x.io,f.s2))&&f.calls===1;});
 ok("current stage modified prevents any publication",()=>{const f=fixture(),x=f.open(true);f.stages.get(f.s1.objectId).meta.version="9";return fails(()=>placement.driveToGit(x.io,f.s1))&&f.calls===0;});
 ok("source changed after staging blocks write",()=>{const f=fixture(),x=f.open(true);f.version="2";return placement.driveToGit(x.io,f.s1).status==="SOURCE_ADVANCED"&&f.calls===0;});
 ok("missing grant leaves existing file untouched",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.granted=false;x=f.open(false);return placement.driveToGit(x.io,f.s2).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.calls===1;});
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6GitPlacementIO=createV6GitPlacementIO;module.exports.testV6GitPlacementIO=testV6GitPlacementIO;}

/* V6 GAS wiring candidate: requires real owner-controlled evidence adapter. */
function novelV6BuildGitPlacementIO_(cfg,journal,privateIO,budget,token){
 // Production candidate uses only sealed control readers and provider evidence.
 // Tests may inject adapters into createV6GitPlacementIO, never this factory.
 if(!cfg||!cfg.git||!cfg.transfer||!cfg.placement)throw Error("V6_GIT_PLACEMENT_CONTROL");
 const control=novelV6PublicationControlFromGas_(cfg,journal,privateIO);
 const held=journal.isHeld;
 const reader=novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget),writer=novelV6GitWriterFromGas_(cfg.git,held,budget,token,reader);
 return createV6GitPlacementIO({
  readTransferReceipt:key=>novelV6ReadTransferReceiptUnderLock_(cfg.transfer,key,held),
  publicationGrant:s=>control.publicationGrant(s),claim:(p,s)=>control.claim(p,s),conflictGrant:typeof control.conflictGrant==='function'?(s,x)=>control.conflictGrant(s,x):undefined,conflictClaim:typeof control.conflictClaim==='function'?(s,x)=>control.conflictClaim(s,x):undefined,sourceIdentityCurrent:(s,m,c)=>control.sourceIdentityCurrent(s,m,c),
  format:createV6FormatPolicy(),gitBlob:writer.gitBlob,reserve:()=>budget.reserve({fetch:12,drive:8},3000)
 },journal,writer,privateIO,cfg.transfer);
}

function testV6ConflictGitPlacement(make,build,placement,journalFactory,S,authority){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const prefix="小說/作品/01_章節/GEMINI_120章起",path=prefix+"/121_正文_Gemini版.txt",H="a".repeat(64),OH="b".repeat(64),B="c".repeat(40),OB="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),raw=[1,2,3],old=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 const s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:3,objectId:"stage",destinationVersion:"1",key:"7".repeat(64)};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},seal={revision:1,digest:H};
 const evidence={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:H,bytes:3,mime:s.mime,representation:s.representation,path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:s.mime,representation:"RAW",bytes:3},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path}};
 function fixture(){
  let f={head:C,trees:new Map([[C,new Map([[path,OB]])]]),objects:new Map(),heads:new Map(),seq:0,calls:0,policy:JSON.parse(JSON.stringify(policy)),occupied:false};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const dg=b=>b[0]===1?H:OH,gb=b=>b[0]===1?B:OB;
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init}),reader={head:()=>f.head,locate:(c,p)=>{const b=f.trees.get(c)?.get(p);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>b===B?raw:old,gitBlob:gb,digestBytes:dg,base64:()=>"AQID",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const next=new Map(f.trees.get(f.head));for(const a of i.fileChanges.additions){if(a.path===path||next.has(a.path))throw Error("overwrite");next.set(a.path,B);}f.trees.set(NEXT,next);f.head=NEXT;f.calls++;if(f.lose)throw Error("lost");return {oid:NEXT};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:s.sourceId,representation:"RAW",path,conflict:false,parallelPathApproved:true},receipt={...s,status:"PRIVATE_VERIFIED",name:"stage"};
   const io=make({readTransferReceipt:k=>k===s.key?receipt:null,publicationGrant:()=>authority.issue(f.policy,seal,s,evidence).grant,claim:()=>claim,conflictGrant:(s,x)=>authority.issueConflict(f.policy,seal,s,evidence,x,placement.conflictPath,digest).grant,conflictClaim:(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:f.occupied,parallelPathApproved:true,conflictArchiveApproved:true}),format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:s.mime,path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{if(f.revoke)f.policy.rules[0].conflictArchiveApproved=false;}},j,writer,{checkBinding:()=>true,readPrivate:()=>({meta:{id:s.objectId,version:"1",name:"stage",mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}},bytes:raw}),meta:()=>({id:s.sourceId,version:s.sourceVersion,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j};
  };return f;
 }
 ok("actual scope writer placement and journal preserve both versions across invocations",()=>{let f=fixture(),x=f.open(true),r=placement.driveToGit(x.io,s);if(r.status!=="CONFLICT_ARCHIVED")return false;x=f.open(false);let q=placement.driveToGit(x.io,s);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.calls===1&&f.trees.get(NEXT).get(path)===OB&&f.trees.get(NEXT).get(r.archivePath)===B&&x.j.lock(()=>x.j.getBaseline(s))===null;});
 ok("scope opt out leaves original unchanged",()=>{let f=fixture();f.policy.rules[0].conflictArchiveApproved=false;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 ok("scope revoked at final boundary stops commit",()=>{let f=fixture();f.revoke=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.calls===0;});
 ok("lost atomic response recovers conflict with same durable intent",()=>{let f=fixture(),x=f.open(true);f.lose=true;let lost=fails(()=>placement.driveToGit(x.io,s));f.lose=false;return lost&&placement.driveToGit(f.open(false).io,s).status==="CONFLICT_ARCHIVED"&&f.calls===1;});
 ok("collision at alternate path claim blocks write",()=>{let f=fixture();f.occupied=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports.testV6ConflictGitPlacement=testV6ConflictGitPlacement;if(require.main===module)console.log(JSON.stringify(testV6ConflictGitPlacement(createV6GitPlacementIO,createV6GitWriter,require('../novel_sync_v6/placement.js').createV6Placement(),require('../novel_sync_v6/placement_journal.js').buildV6PlacementJournal,require('./checkpoint_store.js'),require('./scope_authority.js').createV6ScopeAuthority())));}

/* V6 provider-backed control wiring, not an installed trigger. */
function novelV6PublicationControlFromGas_(cfg,journal,privateIO){
 if(!cfg||!cfg.transfer||!cfg.placement||cfg.transfer.writerId!==cfg.placement.writerId||cfg.transfer.rootId!==cfg.placement.rootId||cfg.transfer.writerId!==ScriptApp.getScriptId())throw Error("V6_PUBLIC_CONTROL_CONFIG");
 const held=journal.isHeld,t=cfg.transfer,p=cfg.placement,props=PropertiesService.getScriptProperties();
 // Only known private control bindings are excluded. No folder-name inference.
 const route=JSON.parse(props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING")||"null"),scope=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null"),inventory=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
 if(!route||!scope||!inventory||[route.writerId,scope.writerId,inventory.writerId].some(x=>x!==t.writerId))throw Error("V6_PUBLIC_CONTROL_PRIVATE_BINDINGS");
 const excludedIds=v6RuntimeExcludedIds(cfg,inventory,props);
 const sameBytes=(a,z)=>a.length===z.length&&a.every((v,i)=>(v&255)===(z[i]&255));
 const decodeUtf8Exact=bytes=>{const s=Utilities.newBlob(bytes,"application/octet-stream").getDataAsString("UTF-8"),round=Utilities.newBlob(s,"text/plain").getBytes();return sameBytes(bytes,round)?s:null;};
 return createV6PublicationControl(createRuleCore(),createV6FormatPolicy(),createV6ScopeAuthority(),createV6Placement(),{
  held,readRoute:()=>novelV6ReadRouteTable_(held,false),readScope:()=>{const x=novelV6ReadScopePolicy_(held,false),live=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
   if(live?.scopedPublication58===true&&(!live.publicWritesEnabled||x.policy.scopedRuntimeApproved!==true))return null;
   return x;},readSnapshot:()=>novelV6ReadClaimSnapshotUnderLock_(held,p),buildIndex:buildV6ClaimIndex,
  meta:k=>privateIO.meta(k),privateControl:k=>privateIO.control(k,t),readReceipt:k=>novelV6ReadTransferReceiptUnderLock_(t,k,held),checkPrivateBinding:()=>privateIO.checkBinding(t),readPrivate:k=>privateIO.readPrivate(k,t),digestBytes:privateIO.digestBytes,digestText:privateIO.digestText,decodeUtf8Exact
 },{rootId:t.rootId,folderId:t.folderId,writerId:t.writerId,excludedIds:[...new Set(excludedIds)]});
}
