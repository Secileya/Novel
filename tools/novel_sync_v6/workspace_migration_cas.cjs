"use strict";
/* W5 real local Git CAS rehearsal. No production remote or credentials accepted.
 * Reuses the full migration planner's exact byte/tree/inverse verification.
 * Git's explicit lease is used ONLY with a verified single-parent forward
 * commit; never a ref rewind. The fixed HTTPS transport is library-only;
 * actual phase observer/owner handoff remains held. CLI and CI stay local. */
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process"),{rehearse}=require("./rehearse_workspace_migration.cjs");
const H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),D=x=>crypto.createHash("sha256").update(x).digest("hex"),ref="refs/heads/main";
// Carry only the independently checked execution manifest across the
// owner/private runtime boundary. The complete planner report is kept as
// immutable audit input; the compact representation keeps every move,
// exact patch span, old/new digest and pin. No authorization is minted.
function compactW5Report(report){
 if(report?.schema!==2||!H(report.ref)||report.plan?.applyAllowed!==false||report.manifest?.applyAllowed!==false||report.scan?.mode!=="FULL"||!Array.isArray(report.scan.skipped)||report.scan.skipped.length||report.scan.documentsAudited!==report.scan.textCandidates||!Array.isArray(report.plan.holds)||report.plan.holds.length||!Array.isArray(report.plan.collisions)||report.plan.collisions.length||!Array.isArray(report.review?.patches)||!Array.isArray(report.plan.moves)||!Array.isArray(report.manifest.moves))throw Error("W5_FULL_REPORT_REQUIRED");
 const out={schema:2,ref:report.ref,files:report.files,sourceReportSha256:D(JSON.stringify(report)),plan:{applyAllowed:false,holds:[],collisions:[],moves:report.plan.moves},manifest:{applyAllowed:false,moves:report.manifest.moves},review:{patches:report.review.patches.filter(p=>p.edits.length).map(({path,sourceAfter,sha,beforeDigest,afterDigest,edits,applyAllowed})=>({path,sourceAfter,sha,beforeDigest,afterDigest,edits,applyAllowed}))},scan:{mode:"FULL",skipped:[],documentsAudited:report.scan.documentsAudited,textCandidates:report.scan.textCandidates}};
 if(out.review.patches.reduce((n,p)=>n+p.edits.length,0)!==report.review.patchCounts.edits||out.plan.moves.length!==out.manifest.moves.length||Buffer.byteLength(JSON.stringify(out))>4*1024*1024)throw Error("W5_COMPACT_MANIFEST_SCOPE");
 return out;
}
// Explicit local-only preparation. The private capsule is never written
// inside the repo or committed. Candidate objects are generated in a
// disposable clone, and the bundle contains precisely the forward commit
// and required Git objects relative to the pinned main baseline.
function prepareW5Capsule(repo,report,outdir){
 const source=fs.realpathSync(repo),dest=fs.realpathSync(outdir);
 if(dest===source||dest.startsWith(source+path.sep)||fs.readdirSync(dest).length||process.platform!=="win32"&&(fs.statSync(dest).mode&0o077)!==0)throw Error("W5_PRIVATE_EMPTY_DIRECTORY_REQUIRED");
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-w5-capsule-")),work=path.join(temp,"work");
 const env={PATH:process.env.PATH,HOME:temp,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_AUTHOR_NAME:"Novel W5 migration candidate",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"Novel W5 migration candidate",GIT_COMMITTER_EMAIL:"fixture@example.invalid"};
 const git=(cwd,args,input)=>{const r=spawnSync("git",["-C",cwd,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always",...args],{input,env,maxBuffer:128*1024*1024});if(r.error||r.status!==0)throw Error("W5_CAPSULE_LOCAL_GIT_"+args[0]);return r.stdout;},str=(cwd,args,input)=>git(cwd,args,input).toString("utf8").trim(),write=(n,b)=>fs.writeFileSync(path.join(dest,n),b,{mode:0o600,flag:"wx"});
 try{
  if(str(source,["rev-parse","HEAD"])!==report.ref)throw Error("W5_CAPSULE_PIN_CHANGED");
  const compact=compactW5Report(report),raw=JSON.stringify(compact),manifestSha256=D(raw);
  str(temp,["clone","--shared","--no-checkout","--",source,work]);
  const proof=rehearse(work,report,env),reduced=rehearse(work,compact,env);
  if(!proof.exactRollback||!reduced.exactRollback||proof.candidateTree!==reduced.candidateTree||proof.rollbackTree!==reduced.rollbackTree||proof.referenceEdits!==reduced.referenceEdits||proof.moves!==reduced.moves)throw Error("W5_CAPSULE_COMPACT_DIFFERS");
  const candidate=str(work,["commit-tree",proof.candidateTree,"-p",report.ref],"V6 W5 migration candidate "+manifestSha256+"\n");
  const plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:report.ref,candidateHead:candidate,originalTree:proof.originalTree,candidateTree:proof.candidateTree,rollbackTree:proof.rollbackTree,manifestSha256,moves:proof.moves,referenceEdits:proof.referenceEdits},S=require("../novel_sync_v5/checkpoint_store.js"),operationSeal=D(S.canonical(plan));
  const bundle=path.join(temp,"candidate.bundle");str(work,["update-ref","refs/heads/novel-w5-candidate",candidate]);str(work,["bundle","create",bundle,"refs/heads/novel-w5-candidate","^"+report.ref]);str(source,["bundle","verify",bundle]);
  const bits=fs.readFileSync(bundle),meta={schema:1,kind:"W5_PRIVATE_CANDIDATE_CAPSULE_V1",plan,operationSeal,sourceReportSha256:compact.sourceReportSha256,manifestBytes:Buffer.byteLength(raw),bundleSha256:D(bits),bundleBytes:bits.length,releaseAuthorized:false,productionWrites:0};
  // Metadata last. An interrupted export is incomplete, never a valid
  // capsule and never overwritten. Owner need not hand-edit a manifest.
  write("manifest.json",raw);write("candidate.bundle",bits);write("capsule.json",JSON.stringify(meta,null,2)+"\n");
  return {status:"W5_PRIVATE_CAPSULE_PREPARED_NOT_APPLIED",operationSeal,manifestSha256,manifestBytes:meta.manifestBytes,bundleBytes:meta.bundleBytes,productionWrites:0,releaseAuthorized:false};
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}

// Independent receiver: validate private capsule bytes and the externally
// pinned operation seal before importing a local snapshot into a disposable
// clone. Reconstruct the exact forward and inverse trees from the manifest.
// No production endpoint, push, authorization or source ref mutation.
function inspectW5Capsule(repo,indir,expectedOperationSeal,consume=null,allowAsync=false){
 const S=require("../novel_sync_v5/checkpoint_store.js"),C=S.canonical,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),source=fs.realpathSync(repo),full=path.resolve(indir),st=fs.lstatSync(full),dir=fs.realpathSync(full);
 const privateMode=x=>process.platform==="win32"||(x.mode&0o077)===0;
 if(!hex(expectedOperationSeal)||!st.isDirectory()||st.isSymbolicLink()||!privateMode(st)||dir===source||dir.startsWith(source+path.sep)||C(fs.readdirSync(dir).sort())!==C(["candidate.bundle","capsule.json","manifest.json"]))throw Error("W5_CAPSULE_PRIVATE_INPUT_REQUIRED");
 function read(n,max){
  const p=path.join(dir,n),before=fs.lstatSync(p);
  if(!before.isFile()||before.isSymbolicLink()||!privateMode(before)||before.size<1||before.size>max)throw Error("W5_CAPSULE_PRIVATE_FILE");
  const fd=fs.openSync(p,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
  try{
   const a=fs.fstatSync(fd);
   if(!a.isFile()||!privateMode(a)||a.dev!==before.dev||a.ino!==before.ino||a.size!==before.size||a.size>max)throw Error("W5_CAPSULE_FILE_CHANGED");
   const bits=Buffer.alloc(a.size);let off=0;
   while(off<bits.length){const n=fs.readSync(fd,bits,off,bits.length-off,off);if(!n)throw Error("W5_CAPSULE_FILE_CHANGED");off+=n;}
   const b=fs.fstatSync(fd);if(b.size!==a.size||b.mtimeMs!==a.mtimeMs||b.ctimeMs!==a.ctimeMs)throw Error("W5_CAPSULE_FILE_CHANGED");
   return bits;
  }finally{fs.closeSync(fd);}
 }
 const json=b=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b)),metaBits=read("capsule.json",65536),meta=json(metaBits),p=meta.plan,
  fields=["baselineHead","candidateHead","candidateTree","kind","manifestSha256","moves","originalTree","referenceEdits","ref","repository","rollbackTree","schema"];
 if(C(Object.keys(meta).sort())!==C(["schema","kind","plan","operationSeal","sourceReportSha256","manifestBytes","bundleSha256","bundleBytes","releaseAuthorized","productionWrites"].sort())||meta.schema!==1||meta.kind!=="W5_PRIVATE_CANDIDATE_CAPSULE_V1"||meta.releaseAuthorized!==false||meta.productionWrites!==0||!hex(meta.sourceReportSha256)||!hex(meta.bundleSha256)||!p||C(Object.keys(p).sort())!==C(fields.sort())||p.schema!==1||p.kind!=="W5_EXACT_GIT_MIGRATION_V1"||p.repository!=="Secileya/Novel"||p.ref!=="main"||![p.baselineHead,p.candidateHead,p.originalTree,p.candidateTree,p.rollbackTree].every(H)||p.baselineHead===p.candidateHead||p.originalTree!==p.rollbackTree||p.originalTree===p.candidateTree||!hex(p.manifestSha256)||!Number.isSafeInteger(p.moves)||p.moves<1||!Number.isSafeInteger(p.referenceEdits)||p.referenceEdits<0||meta.operationSeal!==expectedOperationSeal||D(C(p))!==expectedOperationSeal)throw Error("W5_CAPSULE_PLAN_PIN");
 const manifest=read("manifest.json",4*1024*1024),bundle=read("candidate.bundle",64*1024*1024),report=json(manifest);
 if(meta.manifestBytes!==manifest.length||meta.bundleBytes!==bundle.length||D(manifest)!==p.manifestSha256||D(bundle)!==meta.bundleSha256||report.ref!==p.baselineHead||report.sourceReportSha256!==meta.sourceReportSha256||report.scan?.mode!=="FULL"||!Array.isArray(report.scan.skipped)||report.scan.skipped.length||report.scan.documentsAudited!==report.scan.textCandidates)throw Error("W5_CAPSULE_BYTES_PIN");
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-w5-receiver-")),work=path.join(temp,"work"),snap=path.join(temp,"snapshot.bundle");
 const env={PATH:process.env.PATH,HOME:temp,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0"};
 const gitRaw=(cwd,args)=>{const r=spawnSync("git",["-C",cwd,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always",...args],{env,maxBuffer:128*1024*1024});if(r.error||r.status!==0)throw Error("W5_RECEIVER_LOCAL_GIT_"+args[0]);return r.stdout;},git=(cwd,args)=>gitRaw(cwd,args).toString("utf8").trim();
 let deferredCleanup=false;
 try{
  if(git(source,["rev-parse","HEAD"])!==p.baselineHead)throw Error("W5_CAPSULE_BASELINE_CHANGED");
  fs.writeFileSync(snap,bundle,{mode:0o600,flag:"wx"});
  git(temp,["clone","--shared","--no-checkout","--",source,work]);
  git(work,["bundle","verify",snap]);
  if(git(work,["bundle","list-heads",snap])!==p.candidateHead+" refs/heads/novel-w5-candidate")throw Error("W5_CAPSULE_BUNDLE_HEAD");
  git(work,["fetch","--no-tags","--",snap,"refs/heads/novel-w5-candidate"]);
  if(git(work,["rev-parse","FETCH_HEAD"])!==p.candidateHead||git(work,["rev-list","--parents","-n","1",p.candidateHead])!==p.candidateHead+" "+p.baselineHead||git(work,["rev-parse",p.candidateHead+"^{tree}"])!==p.candidateTree)throw Error("W5_CAPSULE_COMMIT_PIN");
  const proof=rehearse(work,report,env);
  if(!proof.exactRollback||proof.originalTree!==p.originalTree||proof.candidateTree!==p.candidateTree||proof.rollbackTree!==p.rollbackTree||proof.moves!==p.moves||proof.referenceEdits!==p.referenceEdits||git(source,["rev-parse","HEAD"])!==p.baselineHead)throw Error("W5_CAPSULE_EXACT_REHEARSAL");
  // Detect replacement of private input while the isolated proof was running.
  if(!read("capsule.json",65536).equals(metaBits)||!read("manifest.json",4*1024*1024).equals(manifest)||!read("candidate.bundle",64*1024*1024).equals(bundle))throw Error("W5_CAPSULE_INPUT_CHANGED");
  const result={status:"W5_PRIVATE_CAPSULE_RECEIVER_VERIFIED_NOT_APPLIED",operationSeal:expectedOperationSeal,manifestSha256:p.manifestSha256,candidateHead:p.candidateHead,candidateTree:p.candidateTree,rollbackTree:p.rollbackTree,moves:p.moves,referenceEdits:p.referenceEdits,productionWrites:0,releaseAuthorized:false,driveVerified:false};
  if(consume===null)return result;
  const current=()=>git(source,["rev-parse","HEAD"])===p.baselineHead&&read("capsule.json",65536).equals(metaBits)&&read("manifest.json",4*1024*1024).equals(manifest)&&read("candidate.bundle",64*1024*1024).equals(bundle)&&D(C(p))===expectedOperationSeal;
  // The verified disposable clone stays alive through the explicit async
  // consumer. The legacy synchronous consumer remains fail-closed.
  const commit=gitRaw(work,["cat-file","commit",p.candidateHead]);
  if(commit.length<1||commit.length>65536||crypto.createHash("sha1").update("commit "+commit.length+"\0").update(commit).digest("hex")!==p.candidateHead||!current())throw Error("W5_CAPSULE_COMMIT_BYTES");
  const output=consume({root:temp,work,plan:p,operationSeal:expectedOperationSeal,current,result,manifestBytes:Buffer.from(manifest),candidateCommitBytes:Buffer.from(commit)});
  if(output&&typeof output.then==="function"){
   if(!allowAsync){Promise.resolve(output).catch(()=>{});throw Error("W5_CAPSULE_SYNCHRONOUS_CONSUMER_REQUIRED");}
   deferredCleanup=true;
   return Promise.resolve(output).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
  }
  return output;
 }finally{if(!deferredCleanup)fs.rmSync(temp,{recursive:true,force:true});}
}

function verifyW5Capsule(repo,indir,expectedOperationSeal){return inspectW5Capsule(repo,indir,expectedOperationSeal);}
// Export the exact verified capsule inputs into a new owner-private file.
// No upload, output of raw contents to stdout, or publication permission.
function exportW5PrivateStageInput(repo,indir,expectedOperationSeal,output){
 const source=fs.realpathSync(repo),codeRepo=fs.realpathSync(path.join(__dirname,"../..")),capsule=fs.realpathSync(indir),full=path.resolve(output),parent=fs.realpathSync(path.dirname(full)),dest=path.join(parent,path.basename(full)),st=fs.lstatSync(parent),within=(p,r)=>p===r||p.startsWith(r+path.sep);
 if(!st.isDirectory()||process.platform!=="win32"&&(st.mode&0o077)!==0||[source,codeRepo,capsule].some(r=>within(dest,r))||fs.existsSync(dest))throw Error("W5_PRIVATE_INPUT_OUTPUT_REQUIRED");
 return inspectW5Capsule(repo,indir,expectedOperationSeal,ctx=>{
  if(!ctx.current())throw Error("W5_CAPSULE_INPUT_CHANGED");
  const raw=JSON.stringify({schema:1,kind:"W5_PRIVATE_STAGE_INPUT_V1",plan:ctx.plan,operationSeal:ctx.operationSeal,manifestBytes:ctx.manifestBytes.length,manifestBase64:ctx.manifestBytes.toString("base64"),candidateCommitBytes:ctx.candidateCommitBytes.length,candidateCommitSha256:D(ctx.candidateCommitBytes),candidateCommitBase64:ctx.candidateCommitBytes.toString("base64"),releaseAuthorized:false});
  if(Buffer.byteLength(raw)>6*1024*1024)throw Error("W5_PRIVATE_INPUT_LIMIT");
  const fd=fs.openSync(dest,"wx",0o600);try{fs.writeFileSync(fd,raw,"utf8");fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  if(fs.readFileSync(dest,"utf8")!==raw||!ctx.current())throw Error("W5_PRIVATE_INPUT_READBACK");
  return {status:"W5_PRIVATE_STAGE_INPUT_EXPORTED_NOT_UPLOADED",operationSeal:expectedOperationSeal,sha256:D(raw),bytes:Buffer.byteLength(raw),productionWrites:0,releaseAuthorized:false};
 });
}

// Exact ref CAS at the Git receive-pack provider. No REST non-force update,
// force-only push, ref rewind, arbitrary endpoint, extra ref, or blind retry.
// The phase transaction still supplies its live guard and independent
// post-send readback. A successful Git response alone is never W5 evidence.
const W5_GITHUB_REMOTE="https://github.com/Secileya/Novel.git";
function createW5GitProtocolPublisher(ctx,control){
 const C=require("../novel_sync_v5/checkpoint_store.js").canonical,p=ctx.plan,key=ctx.operationSeal,pin=C(p),root=fs.realpathSync(ctx.root),work=fs.realpathSync(ctx.work),local=control.mode==="LOCAL_REHEARSAL";
 if(!p||p.schema!==1||p.kind!=="W5_EXACT_GIT_MIGRATION_V1"||p.repository!=="Secileya/Novel"||p.ref!=="main"||![p.baselineHead,p.candidateHead,p.originalTree,p.candidateTree,p.rollbackTree].every(H)||p.baselineHead===p.candidateHead||p.originalTree===p.candidateTree||p.originalTree!==p.rollbackTree||D(pin)!==key||!work.startsWith(root+path.sep)||typeof ctx.current!=="function"||typeof control.current!=="function"||!local&&control.mode!=="PRODUCTION_PHASE_TRANSPORT")throw Error("W5_PROTOCOL_SCOPE");
 const remote=local?fs.realpathSync(control.receiver):W5_GITHUB_REMOTE;
 if(local&&(!remote.startsWith(root+path.sep)||remote===work||remote.startsWith(work+path.sep)||typeof control.writeToken==="function")||!local&&(control.receiver!==undefined||typeof control.writeToken!=="function"))throw Error("W5_PROTOCOL_REMOTE");
 const current=()=>ctx.current()===true&&control.current()===true&&C(p)===pin&&D(pin)===key;
 const env={PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_NO_REPLACE_OBJECTS:"1",GIT_NO_LAZY_FETCH:"1",GIT_ASKPASS:"/bin/false"};
 function command(cwd,args,{network=false,send=false}={}){
  if(!current())throw Error("W5_PROTOCOL_REVOKED");
  const e={...env};
  if(send&&!local){
   const token=control.writeToken();
   if(typeof token!=="string"||token.length<1||token.length>8192||/[\r\n]/.test(token))throw Error("W5_PROTOCOL_CREDENTIAL");
   // The credential lives only in the child environment. Never in args,
   // URL, stored configuration, journal, provider diagnostic or console.
   e.GIT_CONFIG_COUNT="1";e.GIT_CONFIG_KEY_0="http.https://github.com/Secileya/Novel.git.extraHeader";e.GIT_CONFIG_VALUE_0="Authorization: Basic "+Buffer.from("x-access-token:"+token,"utf8").toString("base64");
  }
  return ()=>{const r=spawnSync("git",["-C",cwd,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c",network&&!local?"protocol.https.allow=always":"protocol.file.allow=always","-c","http.followRedirects=false","-c","http.sslVerify=true","-c","credential.helper=","-c","push.followTags=false","-c","push.recurseSubmodules=no",...args],{env:e,maxBuffer:128*1024*1024,timeout:120000});
  // No stderr is propagated: it may contain provider/private details.
  if(r.error||r.status!==0)throw Error(send?"W5_PROTOCOL_SEND_UNKNOWN_REVIEW":"W5_PROTOCOL_READ_REVIEW");
  return r.stdout.toString("utf8").trim();};
 }
 function git(cwd,args,opt={}){
  const run=command(cwd,args,opt);
  if(!current()||opt.send&&(typeof opt.guard!=="function"||opt.guard()!==true||!current()))throw Error("W5_PROTOCOL_REVOKED");
  return run();
 }
 if(local&&git(remote,["rev-parse","--is-bare-repository"])!=="true")throw Error("W5_PROTOCOL_LOCAL_RECEIVER");
 function head(){
  const raw=git(work,["ls-remote","--refs","--exit-code","--",remote,ref],{network:true}),m=/^([a-f0-9]{40})\trefs\/heads\/main$/.exec(raw);
  if(!m||!current())throw Error("W5_PROTOCOL_HEAD_REVIEW");return m[1];
 }
 function candidate(){
  return current()&&git(work,["rev-list","--parents","-n","1",p.candidateHead])===p.candidateHead+" "+p.baselineHead&&git(work,["rev-parse",p.candidateHead+"^{tree}"])===p.candidateTree&&git(work,["rev-parse",p.baselineHead+"^{tree}"])===p.originalTree;
 }
 const outcome=()=>({status:"W5_PROTOCOL_PROVIDER_RESPONSE_ONLY",operationSeal:key,gatePassed:false,releaseAuthorized:false});
 const pushArgs=(old,next)=>["push","--porcelain","--no-follow-tags","--force-with-lease="+ref+":"+old,"--",remote,next+":"+ref];
 return {head,publishExactCAS:(old,next,k,guard)=>{
  if(old!==p.baselineHead||next!==p.candidateHead||k!==key||typeof guard!=="function"||!candidate()||head()!==old||guard()!==true||!current())throw Error("W5_PROTOCOL_PRECONDITION");
  // The final authorization may do independent provider observations; the
  // exact receiver lease still protects against a concurrent ref change
  // during/after those observations. Only one send is ever made per call.
  git(work,pushArgs(old,next),{network:true,send:true,guard});
  return outcome();
 },publishExactCASAsync:async(old,next,k,authorize,fence)=>{
  if(old!==p.baselineHead||next!==p.candidateHead||k!==key||typeof authorize!=="function"||typeof fence!=="function"||!candidate()||head()!==old||!current())throw Error("W5_PROTOCOL_PRECONDITION");
  // Prepare the complete command (including credential) before the
  // one-shot remote authorization. No asynchronous work after the permit.
  const send=command(work,pushArgs(old,next),{network:true,send:true});
  if(!current()||await authorize()!==true||!current()||fence()!==true)throw Error("W5_PROTOCOL_REVOKED");
  send();return outcome();
 }};
}
// Internal owner-side integration library. No CLI dispatch to production,
// no owner approval creation, no installation and no credential fallback.
// The caller must bind the returned sender to the actual phase transaction,
// live observer, durable PENDING intent and independent readback.
function withVerifiedW5GitProtocolPublisher(repo,indir,operationSeal,control,consume){
 if(typeof consume!=="function"||control?.mode!=="PRODUCTION_PHASE_TRANSPORT"||typeof control.current!=="function"||typeof control.writeToken!=="function")throw Error("W5_PROTOCOL_PHASE_REQUIRED");
 return inspectW5Capsule(repo,indir,operationSeal,ctx=>consume(createW5GitProtocolPublisher(ctx,control),JSON.parse(JSON.stringify(ctx.plan)),ctx.result));
}

// The owner process consumes a single script-issued ticket. Durable local
// attempt precedes claim; the script burns its final permit before reply.
// Neither a lost response nor a process restart allows another send.
function beginW5NativeDispatch(publisher,plan,ticket,control){
 const C=require("../novel_sync_v5/checkpoint_store.js").canonical,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),time=x=>Number.isSafeInteger(x)&&x>=0,eq=(a,b)=>C(a)===C(b),key=D(C(plan)),seal=b=>({...b,seal:D(C(b))}),{challenge,expectedTicketSeal,expectedWriterId,expectedSourceSha256}=control;
 const planPin=C(plan),ticketPin=C(ticket),t=control.now();
 const {seal:ts,...tb}=ticket||{};
 if(!ticket||!hex(challenge)||!hex(expectedTicketSeal)||ts!==expectedTicketSeal||!id(expectedWriterId)||!hex(expectedSourceSha256)||ticket.writerId!==expectedWriterId||ticket.sourceSha256!==expectedSourceSha256||ticket.schema!==1||ticket.kind!=="WORKSPACE_W5_NATIVE_DISPATCH_V1"||ticket.state!=="ISSUED"||ticket.claimId!==null||ticket.claimedAt!==null||ticket.claimExpiresAt!==null||ticket.challengeHash!==D(challenge)||ticket.operationSeal!==key||ticket.baselineHead!==plan.baselineHead||ticket.candidateHead!==plan.candidateHead||ticket.manifestSha256!==plan.manifestSha256||![ticket.grantSeal,ticket.evidenceSha256,ticket.descriptorSeal,ticket.pendingSha256,ticket.scopeSeal].every(hex)||!time(t)||!time(ticket.issuedAt)||!time(ticket.expiresAt)||!time(ticket.grantExpiresAt)||ticket.issuedAt>t||t>=ticket.expiresAt||ticket.expiresAt>Math.min(ticket.issuedAt+600000,ticket.grantExpiresAt)||D(C(tb))!==ts||typeof control.claim!=="function"||typeof control.authorize!=="function"||typeof control.current!=="function")throw Error("W5_DISPATCH_OWNER_SCOPE");
 const root=fs.realpathSync(control.journalDirectory),st=fs.lstatSync(control.journalDirectory),repo=fs.realpathSync(path.join(__dirname,"../.."));
 if(!st.isDirectory()||st.isSymbolicLink()||process.platform!=="win32"&&(st.mode&0o077)!==0||root===repo||root.startsWith(repo+path.sep))throw Error("W5_DISPATCH_OWNER_PRIVATE");
 const name="W5_NATIVE_"+D("Secileya/Novel/main"),file=path.join(root,name+".pending.json"),resultFile=path.join(root,name+".result.json");
 function write(f,value){
  const raw=JSON.stringify(value)+"\n",fd=fs.openSync(f,"wx",0o600);try{fs.writeFileSync(fd,raw,"utf8");fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  if(process.platform!=="win32"){const dir=fs.openSync(root,"r");try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}}
  if(fs.readFileSync(f,"utf8")!==raw)throw Error("W5_DISPATCH_OWNER_JOURNAL");
  return raw;
 }
 if(fs.existsSync(file)||fs.existsSync(resultFile)||control.current()!==true||publisher.head()!==plan.baselineHead)throw Error("W5_DISPATCH_OWNER_PREVIOUS_REVIEW");
 const claimId=crypto.randomBytes(32).toString("hex"),record={schema:1,kind:"W5_OWNER_NATIVE_ATTEMPT_V1",ticketSeal:ts,operationSeal:key,writerId:ticket.writerId,claimId,startedAt:t,status:"PENDING",releaseAuthorized:false};
 const raw=write(file,record);
 let claim=null,check=null,finished=false;
 const current=()=>{const now=control.now();return control.current()===true&&C(plan)===planPin&&C(ticket)===ticketPin&&fs.readFileSync(file,"utf8")===raw&&time(now)&&now>=t&&now<ticket.expiresAt&&(!claim||now<claim.claimExpiresAt)&&(!check||now<check.expiresAt);};
 function acceptClaim(r){
  if(claim||!current()||r?.status!=="WORKSPACE_W5_DISPATCH_CLAIMED"||r.releaseAuthorized!==false||r.gatePassed!==false||!r.claim)throw Error("W5_DISPATCH_OWNER_CLAIM");
  const q=r.claim,now=control.now(),body={...tb,state:"CLAIMED",claimId,claimedAt:q.claimedAt,claimExpiresAt:q.claimExpiresAt};
  if(!time(q.claimedAt)||!time(q.claimExpiresAt)||q.claimedAt<t||q.claimedAt>now||q.claimExpiresAt<=now||q.claimExpiresAt>Math.min(q.claimedAt+120000,ticket.expiresAt)||!eq(q,seal(body)))throw Error("W5_DISPATCH_OWNER_CLAIM");
  claim=JSON.parse(C(q));if(!current())throw Error("W5_DISPATCH_OWNER_REVOKED");
 }
 function acceptPermit(a){
  if(!claim||check||!current())return false;
  const v=a?.check,n=control.now();
  if(a?.status!=="WORKSPACE_W5_DISPATCH_CURRENT"||a.releaseAuthorized!==false||a.gatePassed!==false||!v||!time(v.observedAt)||!time(v.expiresAt)||v.observedAt<claim.claimedAt||v.observedAt>n||v.expiresAt<=n||v.expiresAt>Math.min(v.observedAt+15000,claim.claimExpiresAt))return false;
  const b={schema:1,kind:"WORKSPACE_W5_NATIVE_DISPATCH_CHECK_V1",claimSeal:claim.seal,claimId,operationSeal:key,writerId:ticket.writerId,sourceSha256:ticket.sourceSha256,grantSeal:ticket.grantSeal,descriptorSeal:ticket.descriptorSeal,baselineHead:plan.baselineHead,candidateHead:plan.candidateHead,observedAt:v.observedAt,expiresAt:v.expiresAt,releaseAuthorized:false,gatePassed:false};
  if(!eq(v,seal(b)))return false;check=JSON.parse(C(v));return current();
 }
 function finish(result){
  if(finished)throw Error("W5_DISPATCH_OWNER_RESULT");finished=true;
  const sendOutcome=check&&result?.status==="W5_PROTOCOL_PROVIDER_RESPONSE_ONLY"&&result.operationSeal===key&&result.releaseAuthorized===false&&result.gatePassed===false?"PROVIDER_RESPONSE_ONLY":"UNKNOWN_OR_NOT_SENT";
  const row={...record,status:sendOutcome,claimSeal:claim?.seal||null,permitSeal:check?.seal||null,finishedAt:control.now(),gatePassed:false,releaseAuthorized:false,independentReadbackRequired:true};
  // Never clear pending. Even a provider response is not independent readback.
  write(resultFile,row);return row;
 }
 return {current,acceptClaim,acceptPermit,finish,claim:()=>control.claim(ts,challenge,claimId),authorize:()=>{if(!claim||!current())throw Error("W5_DISPATCH_OWNER_REVOKED");return control.authorize(claim.seal,challenge,claimId);},fence:()=>!!check&&current()&&control.now()<check.expiresAt};
}
function executeW5NativeDispatch(publisher,plan,ticket,control){
 const session=beginW5NativeDispatch(publisher,plan,ticket,control);let result=null,guards=0;
 try{
  if(!session.current())throw Error("W5_DISPATCH_OWNER_REVOKED");
  session.acceptClaim(session.claim());
  const r=publisher.publishExactCAS(plan.baselineHead,plan.candidateHead,ticket.operationSeal,()=>{
   if(!session.current())return false;
   guards++;if(guards===1)return true;if(guards!==2)return false;
   return session.acceptPermit(session.authorize())&&session.fence();
  });
  if(guards===2)result=r;
 }catch(_){}
 return session.finish(result);
}
async function executeW5NativeDispatchAsync(publisher,plan,ticket,control){
 if(typeof publisher.publishExactCASAsync!=="function")throw Error("W5_DISPATCH_ASYNC_PROVIDER_REQUIRED");
 const session=beginW5NativeDispatch(publisher,plan,ticket,control);let result=null,guards=0,fences=0;
 try{
  if(!session.current())throw Error("W5_DISPATCH_OWNER_REVOKED");
  session.acceptClaim(await session.claim());
  const r=await publisher.publishExactCASAsync(plan.baselineHead,plan.candidateHead,ticket.operationSeal,async()=>{
   if(++guards!==1||!session.current())return false;
   return session.acceptPermit(await session.authorize());
  },()=>++fences===1&&session.fence());
  if(guards===1&&fences===1)result=r;
 }catch(_){}
 return session.finish(result);
}
function withVerifiedW5NativeDispatch(repo,indir,operationSeal,transport,ticket,control){
 return withVerifiedW5GitProtocolPublisher(repo,indir,operationSeal,transport,(publisher,plan)=>executeW5NativeDispatch(publisher,plan,ticket,control));
}

// Production-capable library only. Its fixed owner REST client is the only
// source of claim/permit; no caller-supplied arbitrary dispatch callbacks.
// Not invoked by CLI, and a live endpoint remains deliberately absent.
async function withVerifiedW5NativeDispatchRemote(repo,indir,operationSeal,transport,ticket,scope,remoteIO,challenge){
 if(transport?.mode!=="PRODUCTION_PHASE_TRANSPORT"||typeof transport.current!=="function"||typeof transport.writeToken!=="function"||typeof remoteIO?.current!=="function"||scope?.dispatchScope?.operationSeal!==operationSeal)throw Error("W5_PROTOCOL_PHASE_REQUIRED");
 const {createW5DispatchRemoteClient,w5DispatchOwnerJournal,createRemoteInterlock}=require("./workspace_owner_observer.cjs"),C=require("../novel_sync_v5/checkpoint_store.js").canonical,pin=C([scope,ticket]);
 const journal=w5DispatchOwnerJournal(scope),journalDirectory=path.join(os.homedir(),".novel-v6-remote"),interlock=createRemoteInterlock(journalDirectory,scope.dispatchScope.writerId);
 let reserved=false;
 const current=()=>transport.current()===true&&remoteIO.current()===true&&C([scope,ticket])===pin&&(!reserved||interlock.w5Current());
 const client=createW5DispatchRemoteClient(scope,ticket,{...remoteIO,...journal,current});
 if(interlock.held())throw Error("W5_DISPATCH_OWNER_PREVIOUS_REVIEW");
 return inspectW5Capsule(repo,indir,operationSeal,async ctx=>{
  const live=()=>current()&&ctx.current(),publisher=createW5GitProtocolPublisher(ctx,{...transport,current});
  return executeW5NativeDispatchAsync(publisher,JSON.parse(JSON.stringify(ctx.plan)),ticket,{...client,claim:(...args)=>{interlock.reserveW5(scope,ticket,remoteIO.now());reserved=true;if(!current())throw Error("W5_DISPATCH_OWNER_REVOKED");return client.claim(...args);},challenge,expectedTicketSeal:scope.dispatchScope.ticketSeal,expectedWriterId:scope.dispatchScope.writerId,expectedSourceSha256:scope.dispatchScope.sourceSha256,journalDirectory,now:remoteIO.now,current:live});
 },true);
}

async function testLocalMigrationCAS(repo,report){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-w5-local-")),source=fs.realpathSync(repo),work=path.join(tmp,"work"),remote=path.join(tmp,"receiver.git"),checks=[];
 // Do not inherit hooks, URL rewriting, credential helpers, injected config
 // or protocol handlers. This rehearsal may communicate only with local Git.
 const env={PATH:process.env.PATH,HOME:tmp,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_AUTHOR_NAME:"Novel W5 local rehearsal",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"Novel W5 local rehearsal",GIT_COMMITTER_EMAIL:"fixture@example.invalid"};
 const git=(cwd,args,input,allowFail=false)=>{
  const r=spawnSync("git",["-C",cwd,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always",...args],{input,env,maxBuffer:128*1024*1024});
  if(r.error||r.status!==0&&!allowFail)throw Error("W5_LOCAL_GIT_"+args[0]+": "+String(r.stderr||r.error).slice(0,240));return r;
 },str=r=>r.stdout.toString("utf8").trim(),run=(cwd,args,input)=>str(git(cwd,args,input)),ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);if(checks.length%10===0)console.log(JSON.stringify({status:"W5_LOCAL_CAS_CHECKPOINT",checks:checks.length,last:n}));},fail=f=>{try{f();return false}catch(_){return true}};
 try{
  if(!H(report?.ref)||!fs.existsSync(source))throw Error("W5_PIN_REQUIRED");
  const sourceRefs=run(source,["show-ref"]),sourceStatus=run(source,["status","--porcelain"]);
  run(tmp,["clone","--shared","--no-checkout","--",source,work]);
  run(tmp,["clone","--shared","--bare","--",source,remote]);
  if(fs.realpathSync(remote)!==remote||run(remote,["rev-parse","--is-bare-repository"])!=="true")throw Error("W5_LOCAL_RECEIVER");
  const before=report.ref,oldTree=run(work,["rev-parse",before+"^{tree}"]);
  run(remote,["update-ref",ref,before]);
  const proof=rehearse(work,report,env);
  ok("actual migration exact tree and inverse",proof.exactRollback&&proof.originalTree===oldTree&&proof.rollbackTree===oldTree&&proof.immutableMovedBlobs===proof.moves&&H(proof.candidateTree)&&proof.candidateTree!==oldTree);
  const compact=compactW5Report(report),compactProof=rehearse(work,compact,env);ok("compact execution manifest reconstructs exact full candidate and inverse",compactProof.candidateTree===proof.candidateTree&&compactProof.rollbackTree===proof.rollbackTree&&compactProof.referenceEdits===proof.referenceEdits);
  const manifestSha256=D(JSON.stringify(compact)),make=(parent,tree,msg)=>run(work,["commit-tree",tree,"-p",parent],msg+"\n"),candidate=make(before,proof.candidateTree,"V6 local W5 migration "+manifestSha256);
  const remoteHead=()=>run(remote,["rev-parse",ref]),remoteTree=()=>run(remote,["rev-parse",ref+"^{tree}"]);
  const forward=(expected,next)=>H(expected)&&H(next)&&expected!==next&&run(work,["rev-list","--parents","-n","1",next])===next+" "+expected;
  let pushes=0;
  function cas(expected,next,authority,beforeSend=()=>{}){
   if(!forward(expected,next)||remoteHead()!==expected||authority()!==true)throw Error("W5_LOCAL_CAS_PRECONDITION");
   beforeSend();
   // Deliberately no second read to exercise the receiver-side exact lease.
   if(authority()!==true)throw Error("W5_LOCAL_CAS_REVOKED");
   pushes++;const r=git(work,["push","--porcelain","--no-follow-tags","--force-with-lease="+ref+":"+expected,"--",remote,next+":"+ref],undefined,true);
   return r.status===0;
  }
  ok("candidate forward-only exact parent",forward(before,candidate));
  ok("no authority no provider send",fail(()=>cas(before,candidate,()=>false))&&pushes===0&&remoteHead()===before);
  const race=make(before,oldTree,"concurrent writer fixture");
  // Put the competing commit into the local receiver without using the CAS
  // worker, exactly between its initial observation and send.
  run(remote,["fetch","--no-tags","--",work,race]);
  ok("real receiver rejects stale expected ref",cas(before,candidate,()=>true,()=>run(remote,["update-ref",ref,race,before]))===false&&remoteHead()===race&&remoteTree()===oldTree);
  run(remote,["update-ref",ref,before,race]);
  let live=true;
  ok("revocation after initial read blocks send",fail(()=>cas(before,candidate,()=>live,()=>{live=false;}))&&pushes===1&&remoteHead()===before);live=true;
  // Execute the same actual W5 transaction core used by the candidate GAS
  // bundle. Only phase observation and owner approval are synthetic here.
  // The private journal is disk-backed, the provider is real local Git.
  const S=require("../novel_sync_v5/checkpoint_store.js"),C=S.canonical,vm=require("node:vm"),load=f=>fs.readFileSync(path.join(__dirname,f),"utf8");
  const {step,stage,readManifest,dispatch,request,decodeStageInput}=vm.runInNewContext(load("workspace_sync_core.js")+"\n"+load("workspace_provider.js")+"\n({step:runV6WorkspaceW5ManifestBoundGitStep,stage:runV6WorkspaceW5ManifestStage,readManifest:v6WorkspaceReadW5PrivateManifest,dispatch:createV6WorkspaceW5Dispatch,request:v6WorkspaceW5DispatchRequest,decodeStageInput:v6WorkspaceW5PrivateStageInput});");
  const inspect=vm.runInNewContext(load("workspace_provider.js")+"\nv6WorkspaceInspectW5GitReadback;");
  const exact=vm.runInNewContext(load("workspace_provider.js")+"\nv6WorkspaceW5ExactManifestProof;");
  // REST-shaped responses generated from actual immutable local Git objects.
  // The inspection uses the same reader as the production candidate, not
  // the migration journal's own assertion about its output.
  function get(p,where=remote){
   if(p==="/git/ref/heads/main")return {ref,object:{type:"commit",sha:remoteHead()}};
   const cm=/^\/git\/commits\/([a-f0-9]{40})$/.exec(p);
   if(cm){const sha=cm[1],parts=run(where,["rev-list","--parents","-n","1",sha]).split(" ");return {sha:parts[0],tree:{sha:run(where,["rev-parse",sha+"^{tree}"])},parents:parts.slice(1).map(sha=>({sha}))};}
   const tr=/^\/git\/trees\/([a-f0-9]{40})\?recursive=1$/.exec(p);
   if(tr){const sha=tr[1],raw=git(where,["ls-tree","-r","-t","-l","-z",sha]).stdout.toString("utf8"),tree=raw.split("\0").filter(Boolean).map(line=>{const m=/^([0-9]+) (blob|tree) ([a-f0-9]{40})\s+(-|\d+)\t([\s\S]+)$/.exec(line);if(!m)throw Error("W5_TREE_ENTRY");return {mode:m[1],type:m[2],sha:m[3],...(m[2]==="blob"?{size:Number(m[4])}:{}),path:m[5]};});return {sha,truncated:false,tree};}
   throw Error("W5_UNEXPECTED_READ_PATH");
  }

  const plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:before,candidateHead:candidate,originalTree:oldTree,candidateTree:proof.candidateTree,rollbackTree:proof.rollbackTree,manifestSha256,moves:proof.moves,referenceEdits:proof.referenceEdits},key=D(C(plan)),hash=D("synthetic W5 authorization fixture");
  const workspace={rootId:"fixtureRoot",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"fixtureLegacy",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:before,legacyStateSha256:hash,manifestSha256,rollbackVerified:true},observed={gitHead:before,legacyStateSha256:hash,manifestSha256,legacyStillStopped:true,fresh:true,activeWriters:0},expected={writerId:"fixture",binding:hash,policyPin:hash,scopeSeal:hash,operationSeal:key,workspaceRootId:workspace.rootId,head:before};
  const e={transition:{phase:"PRODUCTION_MIGRATION",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:workspace.rootId}},receipts:{W4_ISOLATED_CLOUD:hash}},body={schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:"PRODUCTION_MIGRATION",ownerApproved:true,repository:plan.repository,ref:plan.ref,writerId:expected.writerId,binding:hash,policyPin:hash,scopeSeal:hash,operationSeal:key,workspaceRootId:workspace.rootId,sourceSha256:hash,evidenceSha256:D(C(e)),expiresAt:100000},g={...body,seal:D(C(body))};
  const protocol=createW5GitProtocolPublisher({root:tmp,work,plan,operationSeal:key,current:()=>live},{mode:"LOCAL_REHEARSAL",receiver:remote,current:()=>live});
  ok("native Git transport reads exact receiver head",protocol.head()===before);
  ok("native transport rejects wrong operation and missing current phase before send",fail(()=>protocol.publishExactCAS(before,candidate,D("foreign"),()=>true))&&fail(()=>protocol.publishExactCAS(before,candidate,key,()=>false))&&remoteHead()===before);
  let guardReads=0;
  ok("native exact lease rejects actual concurrent receiver ref after preflight",fail(()=>protocol.publishExactCAS(before,candidate,key,()=>{if(++guardReads===2)run(remote,["update-ref",ref,race,before]);return true;}))&&guardReads===2&&remoteHead()===race);
  run(remote,["update-ref",ref,before,race]);
  const bytes=b=>Array.from(b),codec={digest:D,digestBytes:b=>D(Buffer.from(b)),encode:t=>bytes(Buffer.from(t,"utf8")),decode:b=>Buffer.from(b).toString("utf8"),gitBlob:b=>crypto.createHash("sha1").update("blob "+b.length+"\0").update(Buffer.from(b)).digest("hex"),gitObject:(type,b)=>crypto.createHash("sha1").update(type+" "+b.length+"\0").update(Buffer.from(b)).digest("hex")};
  const exactProof=(published=false,r=compact,p=plan,k=key)=>{const where=published?remote:work;return exact(S,{...codec,current:()=>live,get:x=>get(x,where),readBlob:x=>bytes(git(where,["cat-file","blob",x]).stdout)},p,k,r,published);};
  ok("independent complete manifest proof before provider mutation",exactProof()?.manifestExactVerified===true);
  // A line-pin edit must be independently checked even after an attacker
  // recomputes the manifest digest and operation seal. Changing metadata
  // alone leaves the candidate tree untouched, so the tree check is not enough.
  const linePatch=compact.review.patches.find(q=>q.edits.some(e=>e.reason==="ORIGINAL_LINE_PIN_PROPOSED"));
  if(linePatch){
   for(const [field,corrupt] of Object.entries({pin:()=>'0'.repeat(40),blob:()=>'0'.repeat(40),path:h=>h.path+".txt",first:h=>h.first+1,last:h=>h.last+1,lines:h=>h.lines+1})){
    const r=JSON.parse(JSON.stringify(compact)),e=r.review.patches.find(q=>q.path===linePatch.path).edits.find(e=>e.reason==="ORIGINAL_LINE_PIN_PROPOSED");e.originalLineTarget[field]=corrupt(e.originalLineTarget);
    const p={...plan,manifestSha256:D(JSON.stringify(r))};ok("re-sealed forged original line "+field+" rejected",!exactProof(false,r,p,D(C(p)))&&remoteHead()===before);
   }
  }
  // Candidate bytes stay private: prepublication verifier may read only
  // immutable baseline objects, never the candidate commit or tree.
  const privateCommit=bytes(git(work,["cat-file","commit",candidate]).stdout);
  let blockedReads=0;
  const unpublished=(bits=privateCommit,p=plan,r=compact)=>exact(S,{...codec,candidateCommitBytes:bits,current:()=>live,get:x=>{if(x.includes(candidate)||x.includes(proof.candidateTree)){blockedReads++;throw Error("candidate not published");}return get(x,remote);},readBlob:x=>bytes(git(remote,["cat-file","blob",x]).stdout)},p,D(C(p)),r,false);
  ok("actual private raw commit and independently reconstructed original and candidate Git tree OIDs verify without publishing candidate",unpublished()?.manifestExactVerified===true&&blockedReads===0&&remoteHead()===before);
  ok("changed raw commit bytes rejected before Git dispatch",!unpublished(privateCommit.concat(0))&&blockedReads===0);
  const badTree={...plan,candidateTree:oldTree};ok("unpublished commit cannot substitute a different planned root",!unpublished(privateCommit,badTree)&&blockedReads===0);
  const altered=JSON.parse(JSON.stringify(compact));altered.review.patches.find(x=>x.edits.length).edits[0].after+=" changed";
  ok("tampered report rejected before publication",!exactProof(false,altered));
  const rogue=make(before,oldTree,"unapproved exact manifest fixture");const wrong={...plan,candidateHead:rogue,candidateTree:oldTree};ok("wrong candidate tree rejected despite matching baseline",!exactProof(false,compact,wrong,D(C(wrong))));
  const dir=path.join(tmp,"private-journal");fs.mkdirSync(dir,{mode:0o700});
  const storage={digest:D,head:k=>{const f=path.join(dir,k+".head");return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,"utf8")):null;},setHead:(k,v)=>{const f=path.join(dir,k+".head"),t=f+".tmp";fs.writeFileSync(t,C(v),{mode:0o600});fs.renameSync(t,f);},put:(k,v)=>{const id="obj-"+crypto.randomUUID();fs.writeFileSync(path.join(dir,id),v,{flag:"wx",mode:0o600});return id;},get:id=>fs.readFileSync(path.join(dir,id),"utf8")};
  // The compact manifest is actually sent through the new staging core
  // using a disk-backed private Drive simulation. The exact-tree verifier
  // receives bytes only through its real version-bound manifest reader.
  const privateDir=path.join(tmp,"private-manifest");fs.mkdirSync(privateDir,{mode:0o700});
  const privateFile=n=>path.join(privateDir,n),readJSON=n=>fs.existsSync(privateFile(n))?JSON.parse(fs.readFileSync(privateFile(n),"utf8")):null,saveJSON=(n,x)=>{const t=privateFile(n+".tmp");fs.writeFileSync(t,JSON.stringify(x),{mode:0o600});fs.renameSync(t,privateFile(n));};
  const privateBinding={writerId:expected.writerId,rootId:"fixtureDriveRoot",folderId:"fixturePrivate",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:4*1024*1024};
  const manifestBytes=bytes(Buffer.from(JSON.stringify(compact),"utf8"));let privateSends=0,privateOwner=true;
  const privateIO={...codec,held:()=>true,current:()=>live,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>live,now:()=>1000,checkBinding:()=>privateOwner,ownerOnly:()=>privateOwner,reserve:()=>{},allocateId:()=>"fixtureManifestObject",intent:()=>readJSON("intent.json"),descriptor:()=>readJSON("descriptor.json"),saveIntent:x=>saveJSON("intent.json",x),saveDescriptor:x=>saveJSON("descriptor.json",x),meta:()=>readJSON("meta.json"),
   createPrivate:(j,data,b)=>{if(readJSON("intent.json")?.phase!=="PENDING")throw Error("missing durable private intent");privateSends++;fs.writeFileSync(privateFile("manifest.json"),Buffer.from(data),{mode:0o600,flag:"wx"});saveJSON("meta.json",{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:[b.folderId],size:String(data.length),appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}});},
   readPrivate:()=>({meta:readJSON("meta.json"),bytes:bytes(fs.readFileSync(privateFile("manifest.json")))})};
  const stageStep=()=>stage(S,privateIO,privateBinding,plan,key,manifestBytes);
  const challenge=crypto.randomBytes(32).toString("hex"),ownerDir=path.join(tmp,"native-owner");fs.mkdirSync(ownerDir,{mode:0o700});let dispatchIO=null;
  function invocation(lose){
   let held=false;
   const io={storage,digest:D,lock:fn=>{if(held)throw Error("nested fixture lock");held=true;try{return fn();}finally{held=false;}},held:()=>held,runtimeCurrent:()=>live,now:()=>1000,head:remoteHead,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>live,verifyPreactivationReceipts:()=>true,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:remoteHead(),workspaceRootId:workspace.rootId,baselineManifestSha256:manifestSha256,legacyStateSha256:hash,rollbackVerified:true,sourceBaselineVerified:remoteHead()===before,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:g.writerId,sourceSha256:hash,workspaceRootId:workspace.rootId,activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true}),
    manifestState:()=>({intent:privateIO.intent(),descriptor:privateIO.descriptor()}),
    readManifest:(p,k,d,current)=>readManifest(S,{...privateIO,held:()=>held,current:()=>live&&current(),descriptorCurrent:x=>C(x)===C(privateIO.descriptor())&&current()},privateBinding,d,p,k),
    proveExactManifest:(p,k,r,published,current)=>current()?(published?exactProof(true,r,p,k):unpublished(privateCommit,p,r)):null,
    publishExactCAS:(old,next,k,guard)=>{const r=dispatch(S,dispatchIO,plan,expected).issue(D(challenge),guard);if(r.status!=="WORKSPACE_W5_DISPATCH_ISSUED")throw Error("fixture dispatch issue");}};
   dispatchIO={...io,pending:()=>S.build({...storage,lock:f=>f()},"v6_workspace_w5_git_transaction").load()?.state.rows[key]||null,manifestDescriptor:privateIO.descriptor,record:()=>readJSON("dispatch.json"),save:x=>saveJSON("dispatch.json",x),verifyManifest:()=>{const d=privateIO.descriptor();return privateIO.intent()?.phase==="VERIFIED"&&!!d&&!!readManifest(S,{...privateIO,held:()=>held,descriptorCurrent:x=>C(x)===C(privateIO.descriptor())},privateBinding,d,plan,key);}};
   return step(S,io,privateBinding,plan,expected);
  }
  ok("real Git mutation remains blocked before private staging",invocation(false).status==="WORKSPACE_W5_CANDIDATE_REVIEW"&&pushes===1&&remoteHead()===before);
  ok("actual full migration manifest submitted through durable private staging core",stageStep().status==="WORKSPACE_W5_MANIFEST_STAGE_PENDING_READBACK"&&privateSends===1&&D(fs.readFileSync(privateFile("manifest.json")))===manifestSha256);
  ok("pending private upload cannot authorize actual Git mutation",invocation(false).status==="WORKSPACE_W5_CANDIDATE_REVIEW"&&pushes===1&&remoteHead()===before);
  ok("actual full manifest independently bound and reread from private object version",stageStep().status==="WORKSPACE_W5_MANIFEST_STAGE_VERIFIED"&&privateIO.descriptor().version==="1"&&privateSends===1);
  privateOwner=false;ok("private ACL change blocks actual CAS before send",invocation(false).status==="WORKSPACE_W5_CANDIDATE_REVIEW"&&pushes===1);privateOwner=true;
  const manifestSaved=fs.readFileSync(privateFile("manifest.json"));fs.writeFileSync(privateFile("manifest.json"),Buffer.concat([manifestSaved,Buffer.from(" ")]));
  ok("changed private bytes block actual CAS despite unchanged sealed descriptor",invocation(false).status==="WORKSPACE_W5_CANDIDATE_REVIEW"&&pushes===1);fs.writeFileSync(privateFile("manifest.json"),manifestSaved);
  ok("GAS-side durable W5 pending and dispatch ticket created without native send",invocation(false).status==="WORKSPACE_W5_PENDING_REVIEW"&&remoteHead()===before&&readJSON("dispatch.json")?.state==="ISSUED"&&pushes===1);
  const ticket=readJSON("dispatch.json"),control={challenge,expectedTicketSeal:ticket.seal,expectedWriterId:g.writerId,expectedSourceSha256:g.sourceSha256,journalDirectory:ownerDir,now:()=>1000,current:()=>live,claim:(...args)=>dispatchIO.lock(()=>dispatch(S,dispatchIO,plan,expected).claim(...args)),authorize:(...args)=>dispatchIO.lock(()=>dispatch(S,dispatchIO,plan,expected).authorize(...args))};
  ok("second GAS invocation cannot reissue durable pending ticket",invocation(false).status==="WORKSPACE_W5_PENDING_REVIEW"&&C(readJSON("dispatch.json"))===C(ticket));
  ok("owner wrong challenge refused before durable claim",fail(()=>executeW5NativeDispatch(protocol,plan,ticket,{...control,challenge:"f".repeat(64)}))&&readJSON("dispatch.json").state==="ISSUED");
  const lostProtocol={...protocol,publishExactCAS:(old,next,k,guard)=>{protocol.publishExactCAS(old,next,k,guard);pushes++;throw Error("synthetic lost response after actual Git commit");}};
  const attempt=executeW5NativeDispatch(lostProtocol,plan,ticket,control);
  ok("native owner claims and burns permit before actual local CAS, lost response remains pending",attempt.status==="UNKNOWN_OR_NOT_SENT"&&readJSON("dispatch.json").state==="SEND_RESERVED"&&remoteHead()===candidate&&remoteTree()===proof.candidateTree&&attempt.independentReadbackRequired===true);
  ok("owner journal prevents duplicate claim or send after restart",fail(()=>executeW5NativeDispatch(protocol,plan,ticket,control))&&pushes===2&&fs.readdirSync(ownerDir).length===2);
  ok("owner journal contains no challenge and is not a release receipt",fs.readdirSync(ownerDir).every(n=>!fs.readFileSync(path.join(ownerDir,n),"utf8").includes(challenge))&&attempt.releaseAuthorized===false);
  const recover=()=>remoteHead()===candidate&&remoteTree()===proof.candidateTree&&run(remote,["rev-list","--parents","-n","1",candidate])===candidate+" "+before;
  ok("fresh transaction invocation recovers exact remote readback without resend",invocation(false).status==="WORKSPACE_W5_GIT_READBACK_VERIFIED"&&recover()&&pushes===2);
  ok("persisted verified receipt rechecks current remote without resend",invocation(false).status==="WORKSPACE_W5_GIT_ALREADY_VERIFIED"&&pushes===2);
  const independent=inspect(S,{digest:D,current:()=>live,get},plan,key);
  ok("actual receiver independent recursive tree inspection agrees with exact pinned plan",independent?.verified===true&&independent.moves===proof.moves&&independent.changedDocuments===proof.editedDocuments&&independent.gatePassed===false);
  ok("actual receiver exact independently reconstructed manifest includes every approved reference edit",exactProof(true)?.manifestExactVerified===true&&exactProof(true)?.referenceEdits===proof.referenceEdits);
  const rollback=make(candidate,oldTree,"V6 local W5 rollback "+manifestSha256);
  ok("rollback is new forward commit, not history rewind",forward(candidate,rollback)&&fail(()=>cas(candidate,before,()=>true)));
  const subsequent=make(candidate,proof.candidateTree,"post migration author fixture");
  run(remote,["fetch","--no-tags","--",work,subsequent]);run(remote,["update-ref",ref,subsequent,candidate]);
  ok("later work holds recovery and blocks rollback",!recover()&&fail(()=>cas(candidate,rollback,()=>true))&&remoteHead()===subsequent&&pushes===2);
  run(remote,["update-ref",ref,candidate,subsequent]);
  ok("exact rollback CAS restores original tree while preserving history",cas(candidate,rollback,()=>true)&&remoteHead()===rollback&&remoteTree()===oldTree&&run(remote,["rev-parse",rollback+"^"])===candidate);
  const bad=JSON.parse(JSON.stringify(report));bad.manifest.moves[0].to="小說/unauthorized-move.md";
  ok("redirected archive target rejected by fresh plan",fail(()=>rehearse(work,bad,env)));
  ok("actual source checkout refs and worktree unchanged",run(source,["show-ref"])===sourceRefs&&run(source,["status","--porcelain"])===sourceStatus);
  const capsuleDir=path.join(tmp,"capsule");fs.mkdirSync(capsuleDir,{mode:0o700});const cap=prepareW5Capsule(source,report,capsuleDir),meta=JSON.parse(fs.readFileSync(path.join(capsuleDir,"capsule.json"),"utf8")),manifest=fs.readFileSync(path.join(capsuleDir,"manifest.json"));
  ok("private capsule exact manifest and Git bundle hashes, no source mutation",cap.manifestSha256===manifestSha256&&D(manifest)===meta.plan.manifestSha256&&D(fs.readFileSync(path.join(capsuleDir,"candidate.bundle")))===meta.bundleSha256&&meta.plan.candidateTree===proof.candidateTree&&!meta.releaseAuthorized&&meta.productionWrites===0);
  const imported=run(remote,["fetch","--no-tags","--",path.join(capsuleDir,"candidate.bundle"),"refs/heads/novel-w5-candidate"]);ok("actual capsule imports verified forward commit without changing main",run(remote,["rev-parse","FETCH_HEAD"])===meta.plan.candidateHead&&run(remote,["rev-parse","FETCH_HEAD^{tree}"])===proof.candidateTree&&remoteHead()===rollback);
  const received=verifyW5Capsule(source,capsuleDir,meta.operationSeal);
  ok("independent private receiver verifies bundle, exact manifest and inverse without touching source",received.candidateHead===meta.plan.candidateHead&&received.candidateTree===proof.candidateTree&&received.rollbackTree===oldTree&&received.releaseAuthorized===false&&run(source,["show-ref"])===sourceRefs&&run(source,["status","--porcelain"])===sourceStatus);
  ok("receiver rejects unapproved external operation pin",fail(()=>verifyW5Capsule(source,capsuleDir,D("different operation"))));
  const inputDir=path.join(tmp,"stage-input");fs.mkdirSync(inputDir,{mode:0o700});
  const inputFile=path.join(inputDir,"private-input.json"),exported=exportW5PrivateStageInput(source,capsuleDir,meta.operationSeal,inputFile),inputRaw=fs.readFileSync(inputFile,"utf8"),input=JSON.parse(inputRaw);
  const decodeInput=(raw=inputRaw,seal=meta.operationSeal)=>decodeStageInput(S,{...codec,current:()=>live,base64Decode:x=>bytes(Buffer.from(x,"base64")),base64Encode:x=>Buffer.from(x).toString("base64")},raw,meta.plan,seal);
  const decoded=decodeInput();
  ok("actual verified capsule exports exact private manifest and raw candidate commit to GAS-compatible input",exported.bytes===Buffer.byteLength(inputRaw)&&exported.sha256===D(inputRaw)&&decoded&&D(Buffer.from(decoded.manifestBytes))===meta.plan.manifestSha256&&codec.gitObject("commit",decoded.candidateCommitBytes)===meta.plan.candidateHead&&exported.releaseAuthorized===false);
  ok("private input exporter refuses existing destination and capsule or repo output",fail(()=>exportW5PrivateStageInput(source,capsuleDir,meta.operationSeal,inputFile))&&fail(()=>exportW5PrivateStageInput(source,capsuleDir,meta.operationSeal,path.join(capsuleDir,"extra.json"))));
  ok("private input decoder refuses changed bytes, noncanonical base64, unauthorized plan or release claim",!decodeInput(JSON.stringify({...input,manifestBase64:"A"+input.manifestBase64.slice(1)}))&&!decodeInput(JSON.stringify({...input,candidateCommitBase64:input.candidateCommitBase64+"\n"}))&&!decodeInput(inputRaw,D("wrong operation"))&&!decodeInput(JSON.stringify({...input,releaseAuthorized:true})));
  live=false;ok("private input revoked before use",!decodeInput());live=true;
  const capfile=n=>path.join(capsuleDir,n),replace=(n,mutate)=>{const original=fs.readFileSync(capfile(n));try{fs.writeFileSync(capfile(n),mutate(original));return fail(()=>verifyW5Capsule(source,capsuleDir,meta.operationSeal));}finally{fs.writeFileSync(capfile(n),original);}};
  ok("receiver refuses tampered manifest or bundle bytes",replace("manifest.json",b=>Buffer.concat([b,Buffer.from(" ")]))&&replace("candidate.bundle",b=>Buffer.concat([b,Buffer.from("x")])));
  ok("receiver refuses unapproved commit and release claims",replace("capsule.json",b=>JSON.stringify({...JSON.parse(b),releaseAuthorized:true}))&&replace("capsule.json",b=>JSON.stringify({...JSON.parse(b),plan:{...meta.plan,candidateHead:before}})));
  if(process.platform!=="win32"){fs.chmodSync(capfile("manifest.json"),0o644);ok("receiver refuses shared private input",fail(()=>verifyW5Capsule(source,capsuleDir,meta.operationSeal)));fs.chmodSync(capfile("manifest.json"),0o600);}
  fs.writeFileSync(capfile("unexpected.txt"),"fixture",{mode:0o600});ok("receiver refuses extra capsule entries",fail(()=>verifyW5Capsule(source,capsuleDir,meta.operationSeal)));fs.unlinkSync(capfile("unexpected.txt"));
  // End-to-end async owner REST -> actual dispatch core -> real local
  // receive-pack. Independent disposable receiver; never GitHub network.
  const {createW5DispatchRemoteClient,w5DispatchOwnerJournal,createRemoteInterlock,observeW5PublishedGit,observeW5Baseline,collectPreactivationReview,observePhaseReceiptComponents,observePhaseReceiptWithHistory,reconstructW4TerminalArtifacts,observeW4QueueHistory,observeW4AuthorHistory,w4ArtifactTests,auditPreactivationReview,readPreactivationJournal}=require("./workspace_owner_observer.cjs"),{identity}=require("./upgrade_isolated.cjs"),seal=b=>({...b,seal:D(C(b))});
  const executableFiles=[{name:"appsscript",type:"JSON",source:'{"runtimeVersion":"V8","executionApi":{"access":"MYSELF"}}'},...[1,2,3].map(n=>({name:"Code"+n,type:"SERVER_JS",source:"/* GENERATED V6 isolated build, source "+"a".repeat(40)+". Part "+n+" of 3. Do not edit. */\n// fixture"}))],identityProof=identity(executableFiles),executable=seal({schema:1,kind:"WORKSPACE_OWNER_EXECUTABLE_V1",ownerApproved:true,scriptId:g.writerId,deploymentId:"fixtureDeployment",versionNumber:3,codeSha256:identityProof.codeSha256,fileSetSha256:identityProof.fileSetSha256,allowed:["STATUS"]});
  let asyncPushes=0,asyncPosts=0,asyncChecks=0;
  const aok=(n,v)=>{ok(n,v);asyncChecks++;},afail=async f=>{try{await f();return false;}catch(_){return true;}};
  const asyncResult=await inspectW5Capsule(source,capsuleDir,meta.operationSeal,async ctx=>{
   const cp=ctx.plan,ck=ctx.operationSeal,receiver=path.join(ctx.root,"async-receiver.git");run(ctx.root,["clone","--shared","--bare","--",source,receiver]);
   run(receiver,["update-ref",ref,before]);
   const rhead=()=>run(receiver,["rev-parse",ref]),rtree=()=>run(receiver,["rev-parse",ref+"^{tree}"]);
   const ae={...e,transition:{...e.transition,baseline:{...baseline,manifestSha256:cp.manifestSha256},observed:{...observed,manifestSha256:cp.manifestSha256}}};
   const ag=seal({...body,operationSeal:ck,sourceSha256:executable.codeSha256,evidenceSha256:D(C(ae))}),ax={...expected,operationSeal:ck},descriptor=seal({schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:ag.writerId,folderId:"private",binding:ag.binding,grantSeal:ag.seal,operationSeal:ck,objectId:"manifest",version:"1",bytes:manifest.length,sha256:cp.manifestSha256}),pending={schema:1,phase:"PENDING",operationSeal:ck,grantSeal:ag.seal,plan:cp};
   const expectedPrincipal=D("fixture async principal");
   function fixture(mode){
    // A separate synthetic journal per case, but one canonical home per
    // attempt within the case. Fixture-only ref resets between cases.
    if(rhead()!==before)run(receiver,["update-ref",ref,before,rhead()]);
    const home=fs.mkdtempSync(path.join(ctx.root,"owner-"));let now=1000,row=null,posts=0,sends=0,valid=true,held=true,reserved=false;
    const nonce=crypto.randomBytes(32).toString("hex"),baseIO={digest:D,now:()=>now,head:rhead,held:()=>held,runtimeCurrent:()=>valid,phaseGrant:()=>ag,phaseEvidence:()=>ae,phaseGrantCurrent:()=>valid,pending:()=>pending,manifestDescriptor:()=>descriptor,verifyManifest:()=>valid,record:()=>row,save:x=>{row=JSON.parse(JSON.stringify(x));},verifyPreactivationReceipts:()=>valid,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:rhead(),workspaceRootId:workspace.rootId,baselineManifestSha256:cp.manifestSha256,legacyStateSha256:hash,rollbackVerified:true,sourceBaselineVerified:rhead()===before,workspace,legacy,observed:ae.transition.observed}),preactivationState:()=>({releaseSeal:ag.seal,writerId:ag.writerId,sourceSha256:ag.sourceSha256,workspaceRootId:workspace.rootId,activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true})};
    const ticket=dispatch(S,baseIO,cp,ax).issue(D(nonce),()=>true).ticket;if(!ticket)throw Error("fixture issue");
    const ds=seal({schema:1,kind:"WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1",ownerApproved:true,repository:cp.repository,ref:cp.ref,writerId:ag.writerId,operationSeal:ck,grantSeal:ag.seal,sourceSha256:ag.sourceSha256,principalSha256:expectedPrincipal,ticketSeal:ticket.seal,expiresAt:ticket.expiresAt}),scope=seal({schema:1,kind:"WORKSPACE_OWNER_W5_EXECUTABLE_V1",ownerApproved:true,executable,dispatchScope:ds}),journal=w5DispatchOwnerJournal(scope,home);
    const server={...baseIO,scope:()=>ds,writerId:()=>ag.writerId,principalSha256:()=>expectedPrincipal,dispatch:fence=>dispatch(S,{...baseIO,runtimeCurrent:()=>valid&&fence()},cp,ax)};
    const interlock=createRemoteInterlock(path.join(home,".novel-v6-remote"),ag.writerId),liveAttempt=()=>valid&&ctx.current()&&(!reserved||interlock.w5Current());
    const rio={...journal,current:liveAttempt,now:()=>now,readToken:()=>"fixture-observer",executionToken:()=>"fixture-execution",fetch:async(u,o)=>{
     await Promise.resolve(); // Exercise real asynchronous continuation.
     if(!fs.existsSync(ctx.work)||!ctx.current())throw Error("capsule disposed");
     const url=new URL(u);if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("fixture endpoint");
     if(o.method==="POST"){
      posts++;asyncPosts++;const q=JSON.parse(o.body);
      if(o.headers.Authorization!=="Bearer fixture-execution"||q.function!=="novelV6WorkspaceOwnerW5Dispatch"||q.devMode!==false||q.parameters.length!==1)throw Error("fixture request");
      const op=q.parameters[0].operation,r=request(S,server,q.parameters[0]);
      if(mode==="lost-claim"&&op==="CLAIM"||mode==="lost-permit"&&op==="AUTHORIZE")throw Error("fixture loss");
      if(mode==="permit-expired"&&op==="AUTHORIZE")now+=15001;
      if(mode==="revoked"&&op==="AUTHORIZE")valid=false;
      if(mode==="race"&&op==="AUTHORIZE"){run(receiver,["fetch","--no-tags","--",work,race]);run(receiver,["update-ref",ref,race,before]);}
      return new Response(JSON.stringify({done:true,response:{result:r}}),{status:200});
     }
     if(o.headers.Authorization!=="Bearer fixture-observer")throw Error("fixture observer");
     const r=url.pathname.endsWith("/content")?{scriptId:ag.writerId,files:executableFiles}:url.pathname.includes("/deployments/")?{deploymentId:executable.deploymentId,deploymentConfig:{scriptId:ag.writerId,versionNumber:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]}:{scriptId:ag.writerId,title:"Novel_Sync_V6_PRIVATE"};
     return new Response(JSON.stringify(r),{status:200});
    }};
    const client=createW5DispatchRemoteClient(scope,ticket,rio),actual=createW5GitProtocolPublisher(ctx,{mode:"LOCAL_REHEARSAL",receiver,current:liveAttempt}),publisher={...actual,publishExactCASAsync:async(old,next,key,permit,fence)=>{
     const r=await actual.publishExactCASAsync(old,next,key,permit,()=>{if(mode==="post-permit-expiry")now+=15001;if(mode==="post-permit-latch"){const root=path.join(home,".novel-v6-remote"),name=fs.readdirSync(root).find(n=>n.startsWith("W4_")&&n.endsWith(".pending.json"));fs.appendFileSync(path.join(root,name)," ");}const ok=fence();if(ok){sends++;asyncPushes++;}return ok;});
     if(mode==="lost-push")throw Error("fixture lost actual receive-pack response");return r;
    }};
    const control={...client,claim:(...args)=>{interlock.reserveW5(scope,ticket,now);reserved=true;if(!liveAttempt())throw Error("fixture interlock");return client.claim(...args);},challenge:nonce,expectedTicketSeal:ticket.seal,expectedWriterId:ag.writerId,expectedSourceSha256:ag.sourceSha256,journalDirectory:path.join(home,".novel-v6-remote"),now:()=>now,current:liveAttempt};
    const execute=()=>executeW5NativeDispatchAsync(publisher,cp,ticket,control);
    return {execute,posts:()=>posts,sends:()=>sends,row:()=>row,home,nonce,journal,interlock};
   }

   // Independent pre-send proof, actual baseline ref/tree/blob from the
   // bare receiver. The candidate commit is read from private staged bytes;
   // the observer is forbidden to fetch its unpublished commit/tree.
   const baselineRaw=JSON.stringify({schema:1,kind:"W5_PRIVATE_STAGE_INPUT_V1",plan:cp,operationSeal:ck,manifestBytes:ctx.manifestBytes.length,manifestBase64:ctx.manifestBytes.toString("base64"),candidateCommitBytes:ctx.candidateCommitBytes.length,candidateCommitSha256:D(ctx.candidateCommitBytes),candidateCommitBase64:ctx.candidateCommitBytes.toString("base64"),releaseAuthorized:false}),inputBits=Buffer.from(baselineRaw),inputScope=seal({schema:1,kind:"W5_PRIVATE_INPUT_UPLOAD_SCOPE_V1",ownerApproved:true,writerId:ag.writerId,rootId:"root",folderId:"private",operationSeal:ck,inputSha256:D(inputBits),inputBytes:inputBits.length}),inputDescriptor=seal({schema:1,kind:"W5_PRIVATE_INPUT_DESCRIPTOR_V1",scopeSeal:inputScope.seal,operationSeal:ck,objectId:"input",version:"1",inputSha256:inputScope.inputSha256,inputBytes:inputScope.inputBytes,releaseAuthorized:false}),bscope=seal({schema:1,kind:"WORKSPACE_OWNER_W5_BASELINE_SCOPE_V1",ownerApproved:true,plan:cp,inputScope,descriptor:inputDescriptor,operationSeal:ck});
   let bmode="",breads=0,bheadReads=0,bmetaReads=0,bblobs=0,bdreads=0;
   const bo={ownedByMe:true,shared:false,trashed:false},bf="application/vnd.google-apps.folder";
   const bio={now:()=>1000,current:()=>ctx.current(),driveToken:()=>"fixture-private",driveFetch:async(u,o)=>{
    bdreads++;const url=new URL(u),[,,,,k,sub]=url.pathname.split("/");
    if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture-private"||!["root","private","input","wrongRoot"].includes(k))throw Error("baseline Drive");
    if(url.searchParams.get("alt")==="media")return new Response(bmode==="bytes"?Buffer.alloc(inputBits.length):inputBits,{status:200});
    const b=sub==="permissions"?{permissions:[{type:"user",role:"owner"}],...(bmode==="acl"?{nextPageToken:"extra"}:{})}:k==="root"?{id:bmode==="root"?"wrongRoot":"root",name:"root",mimeType:bf,version:"1",...bo}:k==="private"?{id:k,name:k,mimeType:bf,version:"1",parents:[bmode==="root"?"wrongRoot":"root"],...bo}:{id:k,name:"V6_W5_INPUT_"+inputScope.inputSha256+".json",mimeType:"application/json",version:bmode==="drift"&&++bmetaReads>2?"2":"1",size:String(inputBits.length),parents:["private"],capabilities:{canDownload:true},...bo};
    return new Response(JSON.stringify(b),{status:200});
   },gitFetch:async(u,o)=>{
    breads++;const url=new URL(u),prefix="/repos/Secileya/Novel",q=url.pathname.slice(prefix.length)+url.search;
    if(url.origin!=="https://api.github.com"||!url.pathname.startsWith(prefix+"/")||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization||q.includes(cp.candidateHead)||q.includes(cp.candidateTree))throw Error("baseline Git");
    let b;
    if(q==="/git/ref/heads/main"){bheadReads++;b={ref,object:{type:"commit",sha:bmode==="head"&&bheadReads>1?race:rhead()}};}
    else if(q.startsWith("/git/blobs/")){bblobs++;const sha=q.slice(11),bits=git(receiver,["cat-file","blob",sha]).stdout;b={sha,size:bits.length,encoding:"base64",content:(bmode==="blob"?Buffer.alloc(bits.length):bits).toString("base64")};}
    else{b=get(q,receiver);if(q.startsWith("/git/trees/")&&bmode==="tree")b={...b,tree:b.tree.filter((x,i)=>i!==b.tree.findIndex(t=>t.type==="blob"))};}
    return new Response(JSON.stringify(b),{status:200});
   }};
   const baselineRead=()=>{breads=bheadReads=bmetaReads=bblobs=bdreads=0;return observeW5Baseline(bscope,bio);};
   const bv=await baselineRead();aok("independent actual baseline and unpublished capsule rebuild exact candidate tree without remote candidate objects",bv.sourceBaselineVerified===true&&bv.rollbackTreeIdentityVerified===true&&bv.candidatePublished===false&&bv.gatePassed===false&&bv.releaseAuthorized===false&&bv.files===report.files&&bheadReads===3&&bblobs>0&&bdreads>0&&rhead()===before);
   for(const m of ["head","bytes","drift","acl","root","tree","blob"]){bmode=m;aok("independent pre-send baseline rejects "+m,await afail(baselineRead));}
   bmode="";const {seal:oldBaselineSeal,...baselineBody}=bscope;aok("independent baseline denies wrong descriptor or operation before network",await afail(()=>observeW5Baseline(seal({...baselineBody,operationSeal:"f".repeat(64)}),bio))&&await afail(()=>observeW5Baseline(seal({...baselineBody,descriptor:{...inputDescriptor,version:"2"}}),bio)));
   aok("baseline inspection never changed actual receiver",rhead()===before&&rtree()===oldTree);


   // Real provider composition: actual bare Git baseline, private input
   // bytes, real GAS pure principal/artifact probe cores, mock REST root
   // and legacy project. Never use mocked "verified phase" callbacks.
   const vm=require("node:vm"),provider=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"workspace_provider.js"),"utf8")+"\n({principal:v6WorkspacePrincipalObservation,sourceDigest:v6WorkspaceProjectSourceDigest,index:v6WorkspaceReleaseIndexObservation,w4Kinds:v6WorkspaceW4ReceiptKinds,w4Observation:v6WorkspaceW4ReceiptObservation});"),accept=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"workspace_coordinator.js"),"utf8")+"\n"+fs.readFileSync(path.join(__dirname,"workspace_acceptance.js"),"utf8")+"\n({probe:v6WorkspaceW4ArtifactProbe,kinds:v6WorkspaceW4ArtifactKinds,stages:v6WorkspaceOwnerW4Stages,history:v6WorkspaceW4QueueHistoryInputProbe,authorHistory:v6WorkspaceW4AuthorHistoryInputProbe,summary:v6WorkspaceLiteralWitnessSummary,queueStages:v6WorkspaceLiteralQueueStages,receiptSeal:v6WorkspaceLiteralReceiptSeal,bucket:v6WorkspaceLiteralQueueBucket,route:v6WorkspaceLiteralPreviewRoute});"),email="fixture-review@example.invalid",principal=D(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email])),pin=D("bootstrap"),stages=accept.stages().map(x=>x[0]),cursor={schema:1,pin,next:stages.length,completed:stages};
   const terminal={LITERAL:"WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED",NEW_PROJECT:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",STRUCTURED:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",LISTS:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",TABLE:"WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED",IMAGE:"WORKSPACE_IMAGE_FIXTURE_VERIFIED",FOLDER_DAG:"WORKSPACE_FOLDER_DAG_VERIFIED",GENERAL_FOLDER:"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",UNIFIED_LITERAL_QUEUE:"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED",UNIFIED_LITERAL_PREVIEW:"WORKSPACE_UNIFIED_LITERAL_QUEUE_WITNESSES_VERIFIED",UNIFIED_LITERAL_PAIR:"W4_LITERAL_PAIR_WITNESS_VERIFIED",WHEEL_METADATA:"W4_LITERAL_METADATA_WITNESS_VERIFIED",WHEEL_DISCOVERY:"W4_LITERAL_DISCOVERY_WITNESS_VERIFIED",WHEEL_READING:"W4_LITERAL_READING_WITNESS_VERIFIED",WHEEL_EXCEPTION:"W4_LITERAL_EXCEPTION_WITNESS_VERIFIED",WHEEL_FOLDER:"WORKSPACE_GENERAL_FOLDER_PROVIDER_VERIFIED",AUTHOR_HISTORY_CREATE:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",AUTHOR_HISTORY_D2G:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",AUTHOR_HISTORY_G2D:"W4A_HISTORY_PROVIDER_COMPONENT_RECHECKED",WHEEL_ADMISSION:"W4A_HISTORY_ADMISSION_COMPONENT_RECHECKED"};
   // A real immutable history fixture, shared by the W4 terminal transport
   // and the later independent phase-history REST reader. No fabricated
   // observer proof is injected into the phase wrapper.
   const qObjects=new Map(),qHash=x=>D(C(x)),qRow=hash,qBucket=accept.bucket(qRow),qBinding=qHash(["W4_LITERAL_QUEUE_BINDING",pin]),qPolicy=qHash(["W4_LITERAL_QUEUE_POLICY",pin]),qPut=(v,scope)=>{const raw=JSON.stringify(v),id="historyObj"+qObjects.size,sha256=D(raw);qObjects.set(id,{raw,scope});return {id,sha256};},qHead=(scope,row)=>{const shard=qPut({schema:1,scope,bucket:qBucket,rows:{[qRow]:row}},scope),shards=Array.from({length:16},()=>({id:"unreadShard",sha256:hash}));shards[qBucket]=shard;return qPut({schema:1,scope,header:{binding:qBinding,policyPin:qPolicy},shards},scope);};
   const qWitness={schema:1,pin,receipts:accept.queueStages().map(([stage,action])=>{const drive={stage,side:"drive"},git={stage,side:"git"},snapshot=qHash([drive,git]),row={lastObservation:{action,drive,git,digest:hash}},queueHead=qHead("v6_workspace_decision_queue",row),route=accept.route(action),preview=route?(()=>{const p={kind:"PRIVATE_DISPATCH_PLAN_ONLY",route,dispatchAllowed:false,scopeMatched:false,grantPin:null,productionWritesAuthorized:false,publicationAuthorized:false,queueObservationDigest:hash,observation:{action,drive,git}};return {head:qHead("v6_workspace_dispatch_preview",p),rowSha256:qHash(p),route};})():null,r={stage,action,snapshot,rowSha256:qHash(row),queueHeadSha256:queueHead.sha256,telemetry:[[11,1,0,0,0,0,0]],queueHead,rowKey:qRow,preview};return {...r,seal:accept.receiptSeal(qHash,pin,r)};})},qState={acceptance:{stage:12,pending:null},witness:qWitness},qSummary=accept.summary(S,{current:()=>true,read:()=>qWitness,pin,rowKey:qRow,digest:D,storage:{get:k=>qObjects.get(k).raw}}),qScenario=k=>["UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW"].includes(k);
   const oldFiles=[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"// old fixture"}],oldSha=provider.sourceDigest(S,{digest:D},"legacy",{scriptId:"legacy",files:oldFiles}).sha256;
   const registry=seal({schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:ag.writerId,binding:D(C(["WORKSPACE_PAIR_SCOPE_V1","root","work","novel"])),workspaceRootId:"novel",sourceSha256:identityProof.codeSha256,manifestSha256:identityProof.manifestSha256,fileSetSha256:identityProof.fileSetSha256,sourceCommit:identityProof.source,triggerId:null,legacy:[{writerId:"legacy",stoppedSourceSha256:oldSha,stoppedStateSha256:hash,handlers:["syncQuick"]}]});
   const roster=seal({schema:1,kind:"WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1",ownerApproved:true,registrySeal:registry.seal,writerId:ag.writerId,projects:[{writerId:ag.writerId,principals:[principal]},{writerId:"legacy",principals:[principal]}]}),ps=seal({schema:1,kind:"WORKSPACE_OWNER_PRINCIPAL_SCOPE_V1",ownerApproved:true,executable,principalSha256:principal}),legacyScope=seal({schema:1,kind:"WORKSPACE_OWNER_REST_READ_SCOPE_V1",ownerApproved:true,projects:[{writerId:"legacy",credentialSlot:"OLD"}]}),rs=seal({schema:1,kind:"WORKSPACE_OWNER_ROSTER_COMPONENT_SCOPE_V1",ownerApproved:true,registrySeal:registry.seal,rosterSeal:roster.seal,legacyProjects:legacyScope,principalEntries:[{scope:ps,readSlot:"READ",executionSlot:"EXEC"}],backupEntries:[]}),ws=seal({schema:1,kind:"WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_V1",ownerApproved:true,executable,principalSha256:principal,bootstrapPin:pin,cursorSha256:D(C(cursor)),scenarios:accept.kinds()}),rscope=seal({schema:1,kind:"WORKSPACE_OWNER_WORKSPACE_ROOT_SCOPE_V1",ownerApproved:true,writerId:ag.writerId,myDriveId:"root",workspaceId:"work",writeRootId:"novel",operationSeal:ck}),reviewBody={schema:1,kind:"WORKSPACE_OWNER_PREACTIVATION_REVIEW_SCOPE_V1",ownerApproved:true,registry,roster,rosterScope:rs,w4Scope:ws,baselineScope:bscope,rootScope:rscope,driveSlot:"DRIVE",legacyStateReviews:[]},reviewScope=seal(reviewBody);
   let authorFixture=null,reviewMode="",reviewPosts=0,reviewW4=0,reviewPrincipal=0,reviewCalls=0,reviewRootReads=0,reviewRecords=[],reviewLive=true;
   const workMeta={id:"work",name:"Novel_小說工作區",mimeType:bf,version:"1",parents:["root"],...bo},novelMeta={id:"novel",name:"小說",mimeType:bf,version:"1",parents:["work"],...bo};
   const reviewIO={now:()=>1000,current:()=>reviewLive&&ctx.current(),readToken:k=>["READ","READ2"].includes(k)?"fixture-observer":null,executionToken:k=>k==="EXEC"?"fixture-execution":k==="EXEC2"?"fixture-execution-second":null,projectToken:k=>k==="OLD"?"fixture-legacy":null,driveToken:k=>k==="DRIVE"?"fixture-private":null,gitFetch:(u,o)=>{reviewCalls++;return bio.gitFetch(u,o);},record:(k,v)=>{reviewRecords.push([k,JSON.parse(JSON.stringify(v))]);if(reviewMode==="record-failure"&&k==="ROOT_OPEN")throw Error("fixture disk");},driveFetch:async(u,o)=>{
    reviewCalls++;const url=new URL(u),k=url.pathname.split("/").pop(),resp=x=>new Response(JSON.stringify(x),{status:200});
    if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture-private")throw Error("review Drive");
    if(k==="files"){const q=url.searchParams.get("q");return resp({files:[q.includes("'root'")?workMeta:{...novelMeta,version:reviewMode==="root-drift"&&reviewW4===20?"2":"1"}]});}
    if(k==="work")return resp(workMeta);
    if(k==="novel"){reviewRootReads++;return resp({...novelMeta,version:reviewMode==="root-drift"&&reviewW4===20?"2":"1"});}
    if(k==="permissions"&&/\/(?:work|novel)\/permissions$/.test(url.pathname))return resp({permissions:[{id:"owner",type:"user",role:"owner"}]});
    return bio.driveFetch(u,o);
   },scriptFetch:async(u,o)=>{
    reviewCalls++;const url=new URL(u),resp=x=>new Response(JSON.stringify(x),{status:200});
    if(url.origin!=="https://script.googleapis.com"||o.redirect!=="error")throw Error("review script");
    if(o.method==="POST"){
     reviewPosts++;if(!["Bearer fixture-execution","Bearer fixture-execution-second"].includes(o.headers.Authorization))throw Error("review exec");
     const q=JSON.parse(o.body);if(q.devMode!==false)throw Error("review dev mode");
     if(q.function==="novelV6WorkspaceOwnerPrincipalProbe"){
      reviewPrincipal++;const second=o.headers.Authorization==="Bearer fixture-execution-second";if(reviewMode==="multi-open-lost"&&reviewPrincipal===1)throw Error("lost principal");const obs=provider.principal(S,{digest:D,now:()=>1000,current:()=>true,writerId:()=>ag.writerId,principal:()=>second?"fixture-second@example.invalid":email,triggers:()=>reviewMode==="active-trigger"?[{id:"unexpected",handler:"unknown",clock:true}]:[],scriptProperties:()=>({fixture:reviewMode==="principal-drift"&&reviewPrincipal>1||reviewMode==="multi-close-drift"&&second&&reviewPrincipal>2?"changed":"stable"}),userProperties:()=>({account:second?"second":"first"}),lock:f=>f()},ag.writerId,q.parameters[0]);
      return resp({done:true,response:{result:{status:"WORKSPACE_OWNER_PRINCIPAL_COMPONENT",observation:obs,gatePassed:false,releaseAuthorized:false}}});
     }
     if(q.function!=="novelV6WorkspaceOwnerW4ArtifactProbe")throw Error("review RPC");
     reviewW4++;if(reviewMode==="lost"&&reviewW4===2)throw Error("lost review");
     const [k,ch]=q.parameters,result=accept.probe(S,{now:()=>1000,current:()=>true,pin:()=>pin,cursor:()=>cursor,writer:()=>ag.writerId,principal:()=>principal,digest:D,inspect:()=>{const c={schema:1,kind:"WORKSPACE_W4_TERMINAL_ARTIFACT_COMPONENT_V1",scenario:k==="WHEEL_FOLDER"?"GENERAL_FOLDER":k,stateSha256:authorFixture?.terminals[k]?.stateSha256??(qScenario(k)?qHash(qState):pin),observationSha256:authorFixture?.terminals[k]?.observationSha256??(qScenario(k)?qHash(qSummary):hash),terminalStatus:terminal[k],sourceWrites:0,gatePassed:false,releaseAuthorized:false};return {status:"WORKSPACE_W4_TERMINAL_ARTIFACT_OBSERVED",component:seal(c),sourceWrites:0,productionWritesAuthorized:false,liveW4Passed:false,releaseAuthorized:false};}},k,ch);
     return resp({done:true,response:{result}});
    }
    if(o.headers.Authorization==="Bearer fixture-legacy"){const b=url.pathname.endsWith("/content")?{scriptId:"legacy",files:oldFiles}:url.pathname.endsWith("/deployments")||url.pathname.includes("processes:")?{}:{scriptId:"legacy",title:"Legacy"};return resp(b);}
    if(o.headers.Authorization!=="Bearer fixture-observer")throw Error("review read token");
    return resp(url.pathname.endsWith("/content")?{scriptId:ag.writerId,files:executableFiles}:url.pathname.includes("/deployments/")?{deploymentId:executable.deploymentId,deploymentConfig:{scriptId:ag.writerId,versionNumber:3},entryPoints:[{entryPointType:"EXECUTION_API",executionApi:{entryPointConfig:{access:"MYSELF"}}}]}:{scriptId:ag.writerId,title:"Novel_Sync_V6_PRIVATE"});
   }};
   const review=(s=reviewScope)=>{reviewPosts=reviewW4=reviewPrincipal=reviewCalls=reviewRootReads=0;reviewRecords=[];reviewLive=true;bmode="";return collectPreactivationReview(s,reviewIO);};
   let rr=await review();aok("integrated preactivation review composes real local Git, actual GAS probe core and independent root/roster transport",rr.w4Components===20&&rr.rootStable&&rr.baselineStable&&rr.currentPrincipalStable&&rr.w4AuthorComponentSetComplete&&rr.legacyHolds>0&&reviewPosts===22&&rr.phaseAuthorityVerified===false&&rr.releaseAuthorized===false&&rr.holds.includes("LEGACY_PENDING_AND_ORIGINAL_HISTORY_REQUIRED"));
   aok("each component receipt bound to common exact scope and private value bytes",rr.records.length===27&&reviewRecords.length===27&&rr.records.every((x,i)=>x.name===reviewRecords[i][0]&&x.receiptSeal===reviewRecords[i][1].seal&&x.valueSha256===D(C(reviewRecords[i][1].value)))&&rhead()===before);

   const completeReview=rr,completeReviewRows=reviewRecords.map(x=>x[1]),ja=auditPreactivationReview(reviewScope,completeReview,completeReviewRows);
   aok("independent exact journal recomputation preserves mandatory holds and never grants",ja.receiptCount===27&&ja.allCurrentPrincipalsStable&&ja.rpcUncertain===false&&ja.receiptIntegrityOnly&&ja.providerReobserved===false&&ja.phaseAuthorityVerified===false);
   const reviewDir=path.join(ctx.work,"private-review-journal");fs.mkdirSync(reviewDir,{mode:0o700});
   for(const x of completeReviewRows)fs.writeFileSync(path.join(reviewDir,x.name+".json"),JSON.stringify(x),{mode:0o600});
   fs.writeFileSync(path.join(reviewDir,"review.json"),JSON.stringify(completeReview),{mode:0o600});
   const reopen=readPreactivationJournal(reviewScope,reviewDir);
   aok("real private filesystem readback matches actual collector receipts",reopen.current()&&C(reopen.audit)===C(ja));
   fs.writeFileSync(path.join(reviewDir,"EXTRA.json"),"{}",{mode:0o600});aok("extra private receipt blocks journal reopening",!reopen.current()&&await afail(()=>readPreactivationJournal(reviewScope,reviewDir)));fs.unlinkSync(path.join(reviewDir,"EXTRA.json"));
   const firstReceipt=path.join(reviewDir,completeReviewRows[0].name+".json"),firstText=fs.readFileSync(firstReceipt,"utf8");fs.writeFileSync(firstReceipt,firstText+" ");aok("post-open journal byte drift invalidates live fence",!reopen.current());fs.writeFileSync(firstReceipt,firstText);
   const {seal:jrSeal,...jrBody}=completeReview;
   aok("re-sealed summary cannot remove hold, change counts, or reorder actual receipts",await afail(()=>auditPreactivationReview(reviewScope,seal({...jrBody,holds:[]}),completeReviewRows))&&await afail(()=>auditPreactivationReview(reviewScope,seal({...jrBody,w4Components:19}),completeReviewRows))&&await afail(()=>auditPreactivationReview(reviewScope,completeReview,[completeReviewRows[1],completeReviewRows[0],...completeReviewRows.slice(2)])));

   reviewMode="lost";rr=await review();aok("lost W4 reply stops further script RPC, retains partial artifacts and continues independent GETs",reviewPosts===3&&rr.w4Components===1&&rr.w4Missing.length===19&&rr.rootStable&&rr.baselineStable&&!rr.currentPrincipalStable&&rr.holds.includes("W4_"+ws.scenarios[1]+"_REVIEW_REQUIRED")&&rr.rpcUncertain===true&&auditPreactivationReview(reviewScope,rr,reviewRecords.map(x=>x[1])).rpcUncertain===true);
   reviewMode="active-trigger";rr=await review();aok("unexpected current trigger blocks W4 calls",reviewPosts===1&&rr.w4Components===0&&rr.holds.includes("W4_CURRENT_PRINCIPAL_OR_TRIGGER_REVIEW"));
   reviewMode="root-drift";rr=await review();aok("root version drift across the review window held despite 20 successful probes",rr.w4Components===20&&!rr.rootStable&&rr.holds.includes("ROOT_DRIFT_OR_MISSING"));
   reviewMode="principal-drift";rr=await review();aok("closing principal property drift held despite full transport set",rr.w4Components===20&&!rr.currentPrincipalStable&&rr.holds.includes("CURRENT_PRINCIPAL_CLOSING_READBACK_REQUIRED"));
   reviewMode="record-failure";aok("private journal failure stops before any script RPC",await afail(review)&&reviewPosts===0);
   reviewMode="";const {seal:ignoredRoot,...rbody}=rscope;aok("foreign root or incomplete W4 scope refused before network",await afail(()=>review(seal({...reviewBody,rootScope:seal({...rbody,writeRootId:"foreign"})})))&&reviewCalls===0&&await afail(()=>review(seal({...reviewBody,w4Scope:seal({...Object.fromEntries(Object.entries(ws).filter(([k])=>k!=="seal")),scenarios:ws.scenarios.slice(0,-1)})})))&&reviewCalls===0);


   const secondPrincipal=D(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1","fixture-second@example.invalid"])),unseal=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=="seal")),secondPS=seal({...unseal(ps),principalSha256:secondPrincipal}),multiRoster=seal({...unseal(roster),projects:[{writerId:ag.writerId,principals:[principal,secondPrincipal]},{writerId:"legacy",principals:[principal]}]}),multiRS=seal({...unseal(rs),rosterSeal:multiRoster.seal,principalEntries:[...rs.principalEntries,{scope:secondPS,readSlot:"READ2",executionSlot:"EXEC2"}]}),multiScope=seal({...reviewBody,roster:multiRoster,rosterScope:multiRS});
   reviewMode="";rr=await review(multiScope);aok("every declared V6 principal closes against its own opening properties and trigger snapshot",reviewPosts===24&&reviewPrincipal===4&&rr.allCurrentPrincipalsStable&&rr.closedCurrentPrincipalCount===2&&!rr.rpcUncertain&&auditPreactivationReview(multiScope,rr,reviewRecords.map(x=>x[1])).allCurrentPrincipalsStable);
   reviewMode="multi-close-drift";rr=await review(multiScope);aok("second principal closing drift is held even when primary and all W4 succeeded",reviewPosts===24&&rr.currentPrincipalStable&&!rr.allCurrentPrincipalsStable&&rr.closedCurrentPrincipalCount===1&&rr.rpcUncertain&&auditPreactivationReview(multiScope,rr,reviewRecords.map(x=>x[1])).rpcUncertain);
   reviewMode="multi-open-lost";rr=await review(multiScope);aok("ambiguous first opening RPC prevents remaining principal calls and W4",reviewPosts===1&&rr.w4Components===0&&rr.rpcUncertain&&!rr.allCurrentPrincipalsStable);
   reviewMode="";

   // Phase-predecessor receipt verification uses the actual configured
   // index probe core and the exact private file bytes/metadata, not a
   // caller's assertion that the receipt itself means PASS.
   const receiptIdentity={writerId:registry.writerId,workspaceRootId:registry.workspaceRootId,sourceSha256:registry.sourceSha256,binding:registry.binding,policyPin:hash,scopeSeal:pin},gateNames=["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK"],receiptFiles=new Map(),gateEntries={};
   // Unobserved mock artifacts satisfy shape only, never actual replay.
   const w4ReceiptFields=artifacts=>{const by=new Map(artifacts.map(a=>[a.kind,a])),v=provider.w4Observation(S,D,receiptIdentity,provider.w4Kinds().map(kind=>by.get(kind)||{kind,sha256:D("unobserved-fixture:"+kind)}));if(!v)throw Error("W4_FIXTURE_COMMITMENT");return {artifacts:v.artifacts,observationSha256:v.observationSha256};};
   for(const gate of gateNames){
    const obj={schema:1,kind:"WORKSPACE_RELEASE_GATE_RECEIPT_V1",gate,...receiptIdentity,...(gate==="W4_ISOLATED_CLOUD"?w4ReceiptFields([]):{observationSha256:D(gate),artifacts:[{kind:"PROVIDER_RECEIPT",sha256:D(gate+"artifact")}]})},bits=Buffer.from(JSON.stringify(obj)),sha256=D(bits),objectId="receipt"+receiptFiles.size;
    gateEntries[gate]={objectId,version:"1",sha256,bytes:bits.length};receiptFiles.set(objectId,{bits,meta:{id:objectId,name:"V6_RELEASE_"+gate+"_"+sha256,mimeType:"application/json",version:"1",size:String(bits.length),parents:["receiptFolder"],capabilities:{canDownload:true},appProperties:{novelV6Writer:registry.writerId,novelV6ReleaseReceipt:sha256},...bo}});
   }
   const phaseIndex=seal({schema:1,mode:"WORKSPACE_RELEASE_RECEIPT_INDEX_V1",ownerApproved:true,folderId:"receiptFolder",...receiptIdentity,entries:gateEntries}),phaseBody={schema:1,kind:"WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_SCOPE_V1",ownerApproved:true,reviewScopeSeal:reviewScope.seal,reviewResultSeal:completeReview.seal,phase:"PRODUCTION_READING",operationSeal:ck,privateRootId:"root",receiptFolderId:"receiptFolder",journalFolderId:"journalFolder",policyPin:hash,scopeSeal:pin,index:phaseIndex},phaseScope=seal(phaseBody);
   let phaseMode="",phasePosts=0,phaseGets=0,phaseMeta=new Map(),phaseSaved=[],phaseRaw=JSON.stringify(phaseIndex),historyPosts=0,historyMedia=0,authorPosts=0,authorPrincipalPosts=0;
   const phaseIO={...reviewIO,reviewResult:completeReview,reviewRows:completeReviewRows,record:(n,v)=>phaseSaved.push([n,v]),scriptFetch:async(u,o)=>{
    if(o.method!=="POST")return reviewIO.scriptFetch(u,o);
    phasePosts++;const url=new URL(u),q=JSON.parse(o.body);
    if(q.function==="novelV6WorkspaceOwnerW4QueueHistoryInput"){
     historyPosts++;if(phaseMode==="history-lost"||phaseMode==="history-close-lost"&&historyPosts===2)throw Error("lost synthetic history RPC");if(url.origin!=="https://script.googleapis.com"||q.devMode!==false||q.parameters.length!==3||o.headers.Authorization!=="Bearer fixture-execution")throw Error("history RPC scope");
     const result=accept.history(S,{now:()=>1000,current:()=>true,pin:()=>pin,cursor:()=>cursor,writer:()=>registry.writerId,principal:()=>principal,digest:D,inspect:()=>({status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state:qState,stateSha256:qHash(qState),journalFolderId:phaseMode==="history-close-pointer"&&historyPosts===2?"otherHistoryFolder":"historyFolder",myDriveId:"root",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false})},...q.parameters);return new Response(JSON.stringify({done:true,response:{result}}));
    }
    if(q.function==="novelV6WorkspaceOwnerW4AuthorHistoryInput"){
     authorPosts++;if(!authorFixture||phaseMode==="author-close-lost"&&authorPosts===2)throw Error("lost author RPC");
     if(url.origin!=="https://script.googleapis.com"||q.devMode!==false||q.parameters.length!==3||o.headers.Authorization!=="Bearer fixture-execution")throw Error("author RPC scope");
     const result=accept.authorHistory(S,{now:()=>1000,current:()=>true,pin:()=>pin,cursor:()=>cursor,writer:()=>registry.writerId,principal:()=>phaseMode==="author-close-foreign"&&authorPosts===2?hash:principal,digest:D,inspect:()=>({status:"WORKSPACE_W4_HISTORY_INPUT_OBSERVED",state:authorFixture.state,stateSha256:qHash(authorFixture.state),journalFolderId:phaseMode==="author-close-pointer"&&authorPosts===2?"foreignJournal":"journal",myDriveId:"root",sourceWrites:0,gatePassed:false,releaseAuthorized:false,productionWritesAuthorized:false})},...q.parameters);
     return new Response(JSON.stringify({done:true,response:{result}}));
    }
    if(q.function==="novelV6WorkspaceOwnerPrincipalProbe"){
     authorPrincipalPosts++;if(!authorFixture||phaseMode==="author-principal-lost")throw Error("lost closing principal");
     const obs=provider.principal(S,{digest:D,now:()=>1000,current:()=>true,writerId:()=>ag.writerId,principal:()=>email,triggers:()=>phaseMode==="author-trigger"?[{id:"unexpected",handler:"unknown",clock:true}]:[],scriptProperties:()=>({fixture:phaseMode==="author-principal-drift"?"changed":"stable"}),userProperties:()=>({account:"first"}),lock:f=>f()},ag.writerId,q.parameters[0]);
     return new Response(JSON.stringify({done:true,response:{result:{status:"WORKSPACE_OWNER_PRINCIPAL_COMPONENT",observation:obs,gatePassed:false,releaseAuthorized:false}}}));
    }
    if(url.origin!=="https://script.googleapis.com"||q.function!=="novelV6WorkspaceOwnerReleaseIndexProbe"||q.devMode!==false||q.parameters.length!==1||o.headers.Authorization!=="Bearer fixture-execution")throw Error("phase RPC fixture scope");
    if(phaseMode==="lost")throw Error("lost index RPC");
    const raw=phaseMode==="index-mismatch"?null:phaseMode==="index-drift"&&phasePosts>1?JSON.stringify(phaseIndex,null,2):(phaseMode==="history-final-index-drift"&&phasePosts===6||phaseMode==="author-final-index-drift"&&phasePosts===9)?JSON.stringify(JSON.parse(phaseRaw),null,2):phaseRaw,obs=provider.index(S,{now:()=>1000,writer:()=>registry.writerId,current:()=>phaseMode!=="unpaused",principal:()=>principal,indexRaw:()=>raw,digest:D},q.parameters[0]);
    return new Response(JSON.stringify({done:true,response:{result:{status:obs?"WORKSPACE_OWNER_RELEASE_INDEX_COMPONENT":"WORKSPACE_OWNER_RELEASE_INDEX_REVIEW_REQUIRED",observation:obs,gatePassed:false,releaseAuthorized:false}}}),{status:200});
   },driveFetch:async(u,o)=>{
    phaseGets++;const url=new URL(u),[, , , ,k,sub]=url.pathname.split("/"),resp=x=>new Response(JSON.stringify(x),{status:200});
    if(authorFixture&&url.origin==="https://docs.googleapis.com")return authorFixture.driveFetch(u,o);
    if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture-private")throw Error("phase Drive");
    const qobj=qObjects.get(k);if(qobj&&url.searchParams.get("alt")==="media"){historyMedia++;return new Response(phaseMode==="history-bytes"?Buffer.alloc(Buffer.byteLength(qobj.raw)):qobj.raw);}
    const row=receiptFiles.get(k);if(sub==="permissions")return resp({permissions:[{id:"owner",type:"user",role:"owner"}],...((phaseMode==="acl"&&row||phaseMode==="journal-acl"&&k==="journalFolder")?{nextPageToken:"unknown"}:{})});
    if(k==="root")return resp({id:"root",name:"root",mimeType:bf,version:"1",...bo});
    if(k==="isolated"||k==="historyFolder")return resp({id:k,name:k,mimeType:bf,version:"1",parents:["root"],...bo});
    if(qobj)return resp({id:k,name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",version:"1",size:String(Buffer.byteLength(qobj.raw)),parents:["historyFolder"],capabilities:{canDownload:true},appProperties:{novelV5Writer:registry.writerId,novelV5Scope:qobj.scope},...bo});
    if(k==="receiptFolder"||k==="journalFolder"){phaseMeta.set(k,(phaseMeta.get(k)||0)+1);return resp({id:k,name:k,mimeType:bf,version:k==="journalFolder"&&phaseMode==="journal-drift"&&phaseMeta.get(k)>1?"2":"1",parents:[phaseMode==="journal-parent"&&k==="journalFolder"?"foreign":"root"],...bo});}
    if(!row){if(authorFixture)return authorFixture.driveFetch(u,o);throw Error("unexpected object");}
    if(url.searchParams.get("alt")==="media")return new Response(phaseMode==="bytes"||phaseMode==="author-late-receipt"&&authorPrincipalPosts>0?Buffer.alloc(row.bits.length):row.bits,{status:200});
    phaseMeta.set(k,(phaseMeta.get(k)||0)+1);
    return resp({...row.meta,...(phaseMode==="late-version"&&phaseMeta.get(k)>2?{version:"2"}:{}),...(phaseMode==="tag"?{appProperties:{}}:{})});
   }};
   const phaseRead=(s=phaseScope)=>{phasePosts=phaseGets=0;phaseMeta=new Map();phaseSaved=[];return observePhaseReceiptComponents(s,reviewScope,phaseIO);};
   let pr=await phaseRead();aok("actual configured index and private predecessor bytes read twice with real shared GAS checks; never a gate pass",phasePosts===2&&pr.indexStable&&pr.receiptBytesVerified&&pr.receiptComponents.length===2&&pr.records.length===6&&pr.privateFolderBindingVerified&&pr.gatePassed===false&&pr.independentGateInspectionVerified===false&&pr.phaseAuthorityVerified===false&&rhead()===before);
   for(const m of ["bytes","acl","tag","late-version","index-drift","journal-acl","journal-parent","journal-drift"]){phaseMode=m;pr=await phaseRead();aok("phase receipt review holds "+m,pr.receiptBytesVerified===false&&pr.gatePassed===false&&pr.holds.length>3);}
   phaseMode="index-mismatch";pr=await phaseRead();aok("configured index mismatch blocks all Drive receipt downloads",phaseGets===0&&phasePosts===2&&!pr.indexStable&&!pr.receiptBytesVerified);
   phaseMode="";phaseRaw=null;pr=await phaseRead(seal({...phaseBody,index:null}));aok("actual missing index explicit, no Drive requests or authority",phasePosts===2&&phaseGets===0&&pr.indexStable&&!pr.indexPresent&&!pr.receiptBytesVerified&&pr.holds.includes("REQUIRED_GATE_RECEIPTS_ABSENT"));phaseRaw=JSON.stringify(phaseIndex);
   const {seal:ignoreIndex,...indexBody}=phaseIndex,limited=seal({...indexBody,entries:{W4_ISOLATED_CLOUD:gateEntries.W4_ISOLATED_CLOUD}});
   phaseRaw=JSON.stringify(limited);pr=await phaseRead(seal({...phaseBody,phase:"PRODUCTION_MIGRATION",index:limited}));aok("migration requires only W4 predecessor, reading additionally requires W5",pr.receiptBytesVerified&&pr.receiptComponents.length===1&&await afail(()=>phaseRead(seal({...phaseBody,index:limited})))&&phasePosts===0&&phaseGets===0);phaseRaw=JSON.stringify(phaseIndex);
   phaseMode="lost";aok("lost initial index RPC stops before receipt reads or retry",await afail(phaseRead)&&phasePosts===1&&phaseGets===0);phaseMode="";
   aok("foreign operation or receipt folder rejected before network",await afail(()=>phaseRead(seal({...phaseBody,operationSeal:hash})))&&phasePosts===0&&phaseGets===0&&await afail(()=>phaseRead(seal({...phaseBody,receiptFolderId:"novel"})))&&phasePosts===0&&phaseGets===0);


   aok("phase receipt reader refuses a differently sealed or missing journal before any provider call",await afail(()=>phaseRead(seal({...phaseBody,reviewResultSeal:hash})))&&phasePosts===0&&phaseGets===0&&await afail(()=>observePhaseReceiptComponents(phaseScope,reviewScope,{...phaseIO,reviewRows:completeReviewRows.slice(1)})));

   // Construct the expected fixture receipt from the actual immutable
   // synthetic provider history, then invoke the complete wrapper via REST.
   const wr=completeReviewRows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET").map(x=>x.value),qr=wr.find(x=>x.observation.scenario==="UNIFIED_LITERAL_PREVIEW"),qhScope=seal({schema:1,kind:"WORKSPACE_OWNER_W4_QUEUE_HISTORY_SCOPE_V1",ownerApproved:true,w4ScopeSeal:ws.seal,transportSeal:qr.seal,scenario:"UNIFIED_LITERAL_PREVIEW",state:qState,journalFolderId:"historyFolder",myDriveId:"root"});
   const actualHistory=await observeW4QueueHistory(qhScope,ws,wr,{now:()=>1000,current:phaseIO.current,token:()=>"fixture-private",fetch:phaseIO.driveFetch}),artifactRows=reconstructW4TerminalArtifacts(ws,wr).artifacts.concat(actualHistory.evidenceArtifacts),w4p=gateEntries.W4_ISOLATED_CLOUD,w4file=receiptFiles.get(w4p.objectId),priorBits=w4file.bits,priorMeta=w4file.meta;
   const updateHistoryReceipt=(artifacts,body=phaseBody,invalidShape=false)=>{const obj={...JSON.parse(priorBits.toString("utf8")),...(invalidShape?{artifacts}:w4ReceiptFields(artifacts))},bits=Buffer.from(JSON.stringify(obj)),sha256=D(bits),entry={...w4p,sha256,bytes:bits.length};w4file.bits=bits;w4file.meta={...priorMeta,name:"V6_RELEASE_W4_ISOLATED_CLOUD_"+sha256,size:String(bits.length),appProperties:{...priorMeta.appProperties,novelV6ReleaseReceipt:sha256}};const idx=seal({...indexBody,entries:{...gateEntries,W4_ISOLATED_CLOUD:entry}});phaseRaw=JSON.stringify(idx);return seal({...body,index:idx});};
   const phaseHistory=(s)=>{phasePosts=phaseGets=historyPosts=historyMedia=0;phaseMeta=new Map();phaseSaved=[];return observePhaseReceiptWithHistory(s,reviewScope,phaseIO);};
   const fullHistoryScope=updateHistoryReceipt(artifactRows);
   let hr=await phaseHistory(fullHistoryScope);
   aok("phase history wrapper independently reads 26 actual mock provider objects once then compares indexed receipt bytes and all terminal artifacts",hr.historyIndexStable&&hr.providerJournalReceiptSubsetMatches&&hr.historyContract.terminalSubsetMatches&&hr.historyComponents.length===1&&historyPosts===2&&historyMedia===26&&phasePosts===6&&hr.gatePassed===false&&hr.phaseAuthorityVerified===false&&hr.fullProviderHistoryVerified===false);
   hr=await phaseHistory(updateHistoryReceipt(artifactRows.map(x=>x.kind==="W4_QUEUE_PROVIDER_JOURNAL"?{...x,sha256:hash}:x)));
   aok("actual valid receipt bytes cannot hide independent provider history mismatch",hr.receiptBytesVerified&&hr.historyContract.terminalSubsetMatches&&!hr.providerJournalReceiptSubsetMatches&&hr.holds.includes("W4_PROVIDER_JOURNAL_SUBSET_INCOMPLETE_OR_MISMATCH"));
   updateHistoryReceipt(artifactRows);phaseMode="history-lost";aok("unknown history input RPC stops before final index or receipt read, no retry",await afail(()=>phaseHistory(fullHistoryScope))&&historyPosts===1&&historyMedia===0&&phasePosts===2);phaseMode="";
   phaseMode="history-bytes";aok("corrupt historical object prevents receipt subset claim and no subsequent RPC",await afail(()=>phaseHistory(fullHistoryScope))&&historyPosts===1&&historyMedia===1&&phasePosts===2);phaseMode="";
   phaseMode="history-close-lost";aok("unknown closing history RPC stops without retry or final index",await afail(()=>phaseHistory(fullHistoryScope))&&historyPosts===2&&phasePosts===5);phaseMode="";
   phaseMode="history-close-pointer";aok("closing history pointer substitution fails even with the exact terminal state",await afail(()=>phaseHistory(fullHistoryScope))&&historyPosts===2&&phasePosts===5);phaseMode="";
   phaseMode="history-final-index-drift";hr=await phaseHistory(fullHistoryScope);aok("late index raw drift after closing history probe suppresses receipt and history claims",phasePosts===6&&historyPosts===2&&!hr.historyIndexStable&&!hr.receiptBytesVerified&&!hr.providerJournalReceiptSubsetMatches&&hr.holds.includes("W4_HISTORY_CONFIGURED_INDEX_CHANGED"));phaseMode="";
   phaseRaw=null;hr=await phaseHistory(seal({...phaseBody,index:null}));aok("absent actual index skips all history reads, leaves explicit hold",historyPosts===0&&historyMedia===0&&phaseGets===0&&!hr.providerJournalReceiptSubsetMatches&&hr.holds.includes("W4_HISTORY_INDEX_ABSENT_OR_MISMATCH"));
   w4file.bits=priorBits;w4file.meta=priorMeta;phaseRaw=JSON.stringify(phaseIndex);

   // Reuse the full real synthetic author journal and all four REST
   // readers from the offline test, now through the actual audited
   // preactivation journal, both input RPCs and indexed private receipts.
   await w4ArtifactTests(x=>{authorFixture=x;},ag.writerId);
   reviewMode="";const arReview=await review(),arRows=reviewRecords.map(x=>x[1]),aw=arRows.filter(x=>x.name.startsWith("W4_")&&x.name!=="W4_SET").map(x=>x.value),at=aw.find(x=>x.observation.scenario==="WHEEL_ADMISSION"),aq=aw.find(x=>x.observation.scenario==="UNIFIED_LITERAL_PREVIEW"),as=seal({schema:1,kind:"WORKSPACE_OWNER_W4_AUTHOR_HISTORY_SCOPE_V1",ownerApproved:true,w4ScopeSeal:ws.seal,transportSeal:at.seal,scenario:"WHEEL_ADMISSION",state:authorFixture.state,journalFolderId:"journal",myDriveId:"root"});
   const authorDrive={now:()=>1000,current:phaseIO.current,token:()=>"fixture-private",fetch:phaseIO.driveFetch};
   authorFixture.reset();const ap=await observeW4AuthorHistory(as,ws,aw,{...authorDrive,gitFetch:authorFixture.gitFetch,inspectPrewrite:true,inspectNative:true,inspectFinal:true,inspectProvider:true});
   const aqProof=await observeW4QueueHistory(seal({...unseal(qhScope),transportSeal:aq.seal}),ws,aw,authorDrive),aArtifacts=reconstructW4TerminalArtifacts(ws,aw).artifacts.concat(aqProof.evidenceArtifacts,ap.artifact,ap.gitArtifact,ap.prewriteArtifact,ap.nativeArchiveArtifact),aBody={...phaseBody,reviewResultSeal:arReview.seal};
   const aPhase=(s=updateHistoryReceipt(aArtifacts,aBody))=>{phasePosts=phaseGets=historyPosts=historyMedia=authorPosts=authorPrincipalPosts=0;phaseMeta=new Map();phaseSaved=[];authorFixture.reset();return observePhaseReceiptWithHistory(s,reviewScope,{...phaseIO,reviewResult:arReview,reviewRows:arRows,includeAuthorHistory:true,gitFetch:authorFixture.gitFetch});};
   const arFull=updateHistoryReceipt(aArtifacts,aBody);let ah=await aPhase(arFull);
   aok("complete phase-author wrapper uses actual sealed author journal, four REST readers, receipt bytes, final pointers and principal fences",ah.historyIndexStable&&ah.receiptBytesVerified&&ah.providerJournalReceiptSubsetMatches&&ah.authorFinalDocsReobserved&&ah.authorProviderTerminalReceiptSubsetMatches&&ah.authorJournalReceiptSubsetMatches&&ah.authorGitReceiptSubsetMatches&&ah.authorPrewriteReceiptSubsetMatches&&ah.authorNativeArchiveReceiptSubsetMatches&&ah.authorClosingPrincipalsStable&&ah.authorClosingReceiptsStable&&ah.w4ExactArtifactSetReobserved&&authorPosts===2&&authorPrincipalPosts===1&&historyPosts===2&&phasePosts===9&&authorFixture.counts().gitBlobs===3&&authorFixture.counts().finalDocs===2&&!ah.gatePassed&&!ah.phaseAuthorityVerified);
   for(const mode of ["author-close-lost","author-close-pointer","author-close-foreign","author-principal-lost","author-principal-drift","author-trigger"]){phaseMode=mode;aok("phase-author fails closed without retry "+mode,await afail(()=>aPhase(arFull))&&authorPosts===2&&authorPrincipalPosts<2&&phasePosts<9);}phaseMode="";
   phaseMode="author-late-receipt";ah=await aPhase(arFull);aok("late receipt mutation after closing principal suppresses all history and receipt match claims",!ah.receiptBytesVerified&&!ah.authorProviderTerminalReceiptSubsetMatches&&!ah.providerJournalReceiptSubsetMatches&&!ah.authorClosingReceiptsStable&&ah.holds.includes("W4_AUTHOR_CLOSING_RECEIPT_REQUIRED"));phaseMode="";
   phaseMode="author-final-index-drift";ah=await aPhase(arFull);aok("final index change after closing receipts suppresses every verified subset",!ah.historyIndexStable&&!ah.receiptBytesVerified&&!ah.authorProviderTerminalReceiptSubsetMatches&&ah.authorClosingReceiptsStable);phaseMode="";
   ah=await aPhase(updateHistoryReceipt(aArtifacts.filter(x=>x.kind!=="W4_TERMINAL_AUTHOR_HISTORY_G2D"),aBody,true));aok("missing terminal fails exact receipt contract",!ah.receiptBytesVerified&&!ah.w4ExactArtifactSetReobserved&&!ah.authorProviderTerminalReceiptSubsetMatches&&ah.phaseReview.holds.includes("W4_ISOLATED_CLOUD_RECEIPT_READBACK_REQUIRED"));
   ah=await aPhase(updateHistoryReceipt(aArtifacts.map(x=>x.kind==="W4_AUTHOR_GIT_HISTORY"?{...x,sha256:hash}:x),aBody));aok("wrong history commitment rejected",ah.receiptBytesVerified&&!ah.w4ExactArtifactSetReobserved&&!ah.authorGitReceiptSubsetMatches);
   phaseRaw=null;ah=await aPhase(seal({...aBody,phase:"PRODUCTION_MIGRATION",index:null}));aok("first W4 receipt from absent index",ah.w4ReceiptDraftPrepared&&ah.historyIndexStable&&!ah.receiptBytesVerified&&!ah.gatePassed&&phaseSaved.some(x=>x[0]==="W4_RECEIPT_CANDIDATE"));
   authorFixture=null;w4file.bits=priorBits;w4file.meta=priorMeta;phaseRaw=JSON.stringify(phaseIndex);

   let f=fixture("success"),r=await f.execute();
   aok("async REST real core claim + permit then actual local Git exact CAS",r.status==="PROVIDER_RESPONSE_ONLY"&&f.posts()===2&&f.sends()===1&&f.row().state==="SEND_RESERVED"&&rhead()===cp.candidateHead&&rtree()===cp.candidateTree&&r.releaseAuthorized===false&&r.independentReadbackRequired===true);
   aok("async provider result does not clear canonical repo attempt; restart cannot resend",await afail(f.execute)&&f.posts()===2&&f.sends()===1&&f.journal.read("AUTHORIZE").result.check.seal===r.permitSeal&&f.interlock.held());
   aok("native and REST journals never persist raw challenge",[...fs.readdirSync(path.join(f.home,".novel-v6-remote")).filter(n=>n.endsWith(".json")).map(n=>fs.readFileSync(path.join(f.home,".novel-v6-remote",n),"utf8")),JSON.stringify(f.journal.read("CLAIM")),JSON.stringify(f.journal.read("AUTHORIZE"))].every(x=>!x.includes(f.nonce)));
   for(const mode of ["lost-claim","lost-permit","permit-expired","post-permit-expiry","post-permit-latch","revoked"]){
    f=fixture(mode);r=await f.execute();aok("async "+mode+" is held before actual Git send",r.status==="UNKNOWN_OR_NOT_SENT"&&f.sends()===0&&rhead()===before&&await afail(f.execute)&&f.posts()===(mode==="lost-claim"?1:2));
   }
   f=fixture("race");r=await f.execute();aok("real receiver lease rejects competing commit after async permit",r.status==="UNKNOWN_OR_NOT_SENT"&&f.posts()===2&&f.sends()===1&&rhead()===race&&rtree()===oldTree);
   f=fixture("lost-push");r=await f.execute();aok("lost actual Git response stays pending; independent exact receiver tree retained",r.status==="UNKNOWN_OR_NOT_SENT"&&f.posts()===2&&f.sends()===1&&rhead()===cp.candidateHead&&rtree()===cp.candidateTree&&await afail(f.execute));
   f=fixture("concurrent");const both=await Promise.allSettled([f.execute(),f.execute()]);aok("two async callers sharing canonical native journal send only once",both.filter(x=>x.status==="fulfilled").length===1&&f.posts()===2&&f.sends()===1&&rhead()===cp.candidateHead);
   aok("verified disposable capsule remains alive throughout asynchronous execution",fs.existsSync(ctx.work)&&ctx.current());
   // Independently inspect the actual published candidate on the isolated
   // receiver, through the owner-side REST reader and private manifest
   // transport, not through the sender or its local success journal.
   let mode="",reads=0,blobReads=0,headReads=0,driveReads=0,manifestMetaReads=0;
   const oscope=seal({schema:1,kind:"WORKSPACE_OWNER_W5_GIT_READBACK_SCOPE_V1",ownerApproved:true,operationSeal:ck,plan:cp,manifest:descriptor});
   const owner={ownedByMe:true,shared:false,trashed:false},folderMime="application/vnd.google-apps.folder";
   const oio={now:()=>1000,current:()=>ctx.current(),driveToken:()=>"fixture-private",driveFetch:async(u,o)=>{
    driveReads++;const url=new URL(u),[,,,,k,sub]=url.pathname.split("/");
    if(url.origin!=="https://www.googleapis.com"||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization!=="Bearer fixture-private"||!["root","private","manifest"].includes(k))throw Error("independent fixture Drive");
    if(url.searchParams.get("alt")==="media")return new Response(mode==="manifest-bytes"?Buffer.alloc(manifest.length):manifest,{status:200});
    let b=sub==="permissions"?{permissions:[{type:"user",role:"owner"}]}:k==="root"?{id:"root",name:"root",mimeType:folderMime,version:"1",...owner}:k==="private"?{id:k,name:k,mimeType:folderMime,version:"1",parents:["root"],...owner}:{
     id:k,name:"V6_W5_MANIFEST_"+cp.manifestSha256+".json",mimeType:"application/json",version:mode==="manifest-drift"&&++manifestMetaReads>2?"2":"1",size:String(manifest.length),parents:["private"],capabilities:{canDownload:true},appProperties:{novelV6Writer:ag.writerId,novelV6Intent:ck},...owner};
    return new Response(JSON.stringify(b),{status:200});
   },gitFetch:async(u,o)=>{
    reads++;const url=new URL(u),prefix="/repos/Secileya/Novel",q=url.pathname.slice(prefix.length)+url.search;
    if(url.origin!=="https://api.github.com"||!url.pathname.startsWith(prefix+"/")||o.method!=="GET"||o.redirect!=="error"||o.headers.Authorization)throw Error("independent fixture Git");
    let b;
    if(q==="/git/ref/heads/main"){headReads++;b={ref,object:{type:"commit",sha:mode==="head-drift"&&headReads>1?race:rhead()}};}
    else if(q.startsWith("/git/blobs/")){
     blobReads++;const sha=q.slice(11),bits=git(receiver,["cat-file","blob",sha]).stdout;
     b={sha,size:bits.length,encoding:"base64",content:(mode==="blob-bytes"?Buffer.alloc(bits.length):bits).toString("base64")};
    }else{
     b=get(q,receiver);
     if(q.startsWith("/git/trees/")&&q.includes(cp.candidateTree)){
      if(mode==="truncated")b={...b,truncated:true};
      if(mode==="tree-omit")b={...b,tree:b.tree.filter((x,i)=>i!==b.tree.findIndex(t=>t.type==="blob"))};
      if(mode==="tree-substitute"){const i=b.tree.findIndex(x=>x.type==="blob");b={...b,tree:b.tree.map((x,j)=>i===j?{...x,sha:"f".repeat(40)}:x)};}
     }
    }
    return new Response(JSON.stringify(b),{status:200});
   }};
   const readback=()=>{reads=blobReads=headReads=driveReads=manifestMetaReads=0;return observeW5PublishedGit(oscope,oio);};
   const verified=await readback();aok("independent W5 actual receiver complete tree OIDs and exact approved manifest bytes verified",verified.gitVerified===true&&verified.driveVerified===false&&verified.gatePassed===false&&verified.files===report.files&&verified.moves===cp.moves&&verified.referenceEdits===cp.referenceEdits&&headReads===3&&blobReads>0&&driveReads>0);
   for(const m of ["head-drift","manifest-bytes","manifest-drift","truncated","tree-omit","tree-substitute","blob-bytes"]){mode=m;aok("independent published Git proof rejects "+m,await afail(readback));}
   mode="";const {seal:unused,...bad}=oscope;aok("wrong operation scope denied before provider reads",await afail(()=>observeW5PublishedGit(seal({...bad,operationSeal:"a".repeat(64)}),oio)));
   aok("independent evidence reader does not mutate receiver",rhead()===cp.candidateHead&&rtree()===cp.candidateTree);
   return ctx.root;
  },true);
  aok("async verified capsule clone removed only after settlement",!fs.existsSync(asyncResult));
  aok("async rehearsal preserves original source refs and worktree",run(source,["show-ref"])===sourceRefs&&run(source,["status","--porcelain"])===sourceStatus);
  return {status:"W5_ACTUAL_LOCAL_GIT_CAS_PASS_NOT_PRODUCTION",pinnedMain:before,manifestSha256,fullReportSha256:compact.sourceReportSha256,compactManifestBytes:cap.manifestBytes,privateBundleBytes:cap.bundleBytes,originalTree:oldTree,candidateTree:proof.candidateTree,rollbackTree:proof.rollbackTree,moves:proof.moves,referenceEdits:proof.referenceEdits,documentsPatched:proof.editedDocuments,checks:checks.length,localPushAttempts:pushes,asyncChecks,asyncPushAttempts:asyncPushes,asyncRESTPosts:asyncPosts,realProductionWrites:0,driveVerified:false,releaseAuthorized:false};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
// Fast, isolated real-Git regression lane. Exercise the SAME complete
// CAS/phase-author test against a small generated repo; never substitute
// this for the pinned full production-tree rehearsal.
async function testSmallMigrationCAS(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-v6-cas-small-")),repo=path.join(tmp,"repo"),reportFile=path.join(tmp,"report.json");
 const env={PATH:process.env.PATH,HOME:tmp,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_AUTHOR_NAME:"Novel local fixture",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"Novel local fixture",GIT_COMMITTER_EMAIL:"fixture@example.invalid"};
 const git=(...args)=>{const r=spawnSync("git",["-C",repo,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always",...args],{env,encoding:"utf8",maxBuffer:1024*1024});if(r.status!==0||r.error)throw Error("SMALL_CAS_GIT_"+args[0]+": "+String(r.stderr||r.error).slice(0,200));return r.stdout.trim();};
 try{
  fs.mkdirSync(repo);git("init","-b","main");
  const originalRoot="小說/家庭總檔/03_互動文案/99_絲蒂莉雅與薇絲莉雅早期文案回收_2026-08/";
  for(const [p,t] of Object.entries({"小說/P/Drive原生來源封存/old.md":"# Archive\n<a id=\"exact\"></a>\noriginal fixture\n","小說/P/README.md":"# Fixture index\n[old](Drive原生來源封存/old.md#exact)\n[current](現行.md)\n","小說/P/現行.md":"# Current\nSynthetic text only.\n","小說/P/子資料/設定.md":"# Settings\nSynthetic settings.\n","README.md":"# Disposable test\n",[originalRoot+"00_原件及版本索引.md"]:"# Fixture line index\n[range one](./原稿.txt#L1-L2)\n[range two](./原稿.txt#L2-L3)\n",[originalRoot+"原稿.txt"]:"Synthetic line one\nSynthetic line two\nSynthetic line three\n"})){
   const q=path.join(repo,p);fs.mkdirSync(path.dirname(q),{recursive:true});fs.writeFileSync(q,t);
  }
  git("add","--all");git("commit","-m","synthetic local CAS baseline");const pin=git("rev-parse","HEAD");
  const r=spawnSync(process.execPath,[path.join(__dirname,"workspace_migration_u1.cjs"),repo,pin,"-",reportFile],{env,encoding:"utf8",maxBuffer:4*1024*1024});
  if(r.status!==0||r.error)throw Error("SMALL_CAS_PLANNER: "+String(r.stderr||r.error).slice(0,500));
  const report=JSON.parse(fs.readFileSync(reportFile,"utf8"));
  if(report.files!==7||report.plan.moves.length!==1||report.review.patchCounts.edits!==3||report.review.patches.flatMap(q=>q.edits).filter(e=>e.reason==="ORIGINAL_LINE_PIN_PROPOSED").length!==2||report.scan.skipped.length)throw Error("SMALL_CAS_FIXTURE_SHAPE");
  const result=await testLocalMigrationCAS(repo,report);
  if(result.checks<132||result.asyncChecks<84||result.realProductionWrites!==0||result.originalTree!==result.rollbackTree||git("rev-parse","HEAD")!==pin||git("status","--porcelain"))throw Error("SMALL_CAS_INCOMPLETE");
  return {...result,status:"W5_SMALL_REAL_GIT_PHASE_AUTHOR_PASS_NOT_PRODUCTION",syntheticFixture:true,fullProductionTreeVerified:false};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
if(require.main===module)(async()=>{if(process.argv.length===3&&process.argv[2]==="--self-test-small"){console.log(JSON.stringify(await testSmallMigrationCAS()));return;}const [repo,file,mode,output,...extra]=process.argv.slice(2);if(!repo||!file||mode&&!["--prepare-private-capsule","--verify-private-capsule","--export-private-input"].includes(mode)||mode&&!output||!mode&&output||(mode==="--export-private-input"?extra.length!==1:extra.length!==0))throw Error("usage: node workspace_migration_cas.cjs REPO REPORT_JSON [--prepare-private-capsule PRIVATE_EMPTY_DIRECTORY] | REPO PRIVATE_CAPSULE_DIRECTORY --verify-private-capsule EXPECTED_OPERATION_SEAL | REPO PRIVATE_CAPSULE_DIRECTORY --export-private-input EXPECTED_OPERATION_SEAL PRIVATE_OUTPUT (local only)");if(mode==="--verify-private-capsule")console.log(JSON.stringify(verifyW5Capsule(repo,file,output)));else if(mode==="--export-private-input")console.log(JSON.stringify(exportW5PrivateStageInput(repo,file,output,extra[0])));else{const report=JSON.parse(fs.readFileSync(file,"utf8"));console.log(JSON.stringify(mode?prepareW5Capsule(repo,report,output):await testLocalMigrationCAS(repo,report)));}})().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={testSmallMigrationCAS,testLocalMigrationCAS,compactW5Report,prepareW5Capsule,verifyW5Capsule,withVerifiedW5GitProtocolPublisher,withVerifiedW5NativeDispatch,withVerifiedW5NativeDispatchRemote,exportW5PrivateStageInput};
