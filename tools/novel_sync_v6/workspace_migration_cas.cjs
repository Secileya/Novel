"use strict";
/* W5 real local Git CAS rehearsal. No production remote or credentials accepted.
 * Reuses the full migration planner's exact byte/tree/inverse verification.
 * Git's explicit lease is used ONLY with a verified single-parent forward
 * commit; never a ref rewind. The production observer/transport remains held. */
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process"),{rehearse}=require("./rehearse_workspace_migration.cjs");
const H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),D=x=>crypto.createHash("sha256").update(x).digest("hex"),ref="refs/heads/main";
function testLocalMigrationCAS(repo,report){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-w5-local-")),source=fs.realpathSync(repo),work=path.join(tmp,"work"),remote=path.join(tmp,"receiver.git"),checks=[];
 // Do not inherit hooks, URL rewriting, credential helpers, injected config
 // or protocol handlers. This rehearsal may communicate only with local Git.
 const env={PATH:process.env.PATH,HOME:tmp,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_TERMINAL_PROMPT:"0",GIT_AUTHOR_NAME:"Novel W5 local rehearsal",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"Novel W5 local rehearsal",GIT_COMMITTER_EMAIL:"fixture@example.invalid"};
 const git=(cwd,args,input,allowFail=false)=>{
  const r=spawnSync("git",["-C",cwd,"-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always",...args],{input,env,maxBuffer:128*1024*1024});
  if(r.error||r.status!==0&&!allowFail)throw Error("W5_LOCAL_GIT_"+args[0]+": "+String(r.stderr||r.error).slice(0,240));return r;
 },str=r=>r.stdout.toString("utf8").trim(),run=(cwd,args,input)=>str(git(cwd,args,input)),ok=(n,v)=>{if(!v)throw Error(n);checks.push(n)},fail=f=>{try{f();return false}catch(_){return true}};
 try{
  if(!H(report?.ref)||!fs.existsSync(source))throw Error("W5_PIN_REQUIRED");
  const sourceRefs=run(source,["show-ref"]),sourceStatus=run(source,["status","--porcelain"]);
  run(tmp,["clone","--shared","--no-checkout","--",source,work]);
  run(tmp,["clone","--shared","--bare","--",source,remote]);
  if(fs.realpathSync(remote)!==remote||run(remote,["rev-parse","--is-bare-repository"])!=="true")throw Error("W5_LOCAL_RECEIVER");
  const before=report.ref,oldTree=run(work,["rev-parse",before+"^{tree}"]);
  run(remote,["update-ref",ref,before]);
  const proof=rehearse(work,report);
  ok("actual migration exact tree and inverse",proof.exactRollback&&proof.originalTree===oldTree&&proof.rollbackTree===oldTree&&proof.immutableMovedBlobs===proof.moves&&H(proof.candidateTree)&&proof.candidateTree!==oldTree);
  const manifestSha256=D(JSON.stringify(report)),make=(parent,tree,msg)=>run(work,["commit-tree",tree,"-p",parent],msg+"\n"),candidate=make(before,proof.candidateTree,"V6 local W5 migration "+manifestSha256);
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
  ok("actual local migration CAS commit succeeds",cas(before,candidate,()=>live)&&remoteHead()===candidate&&remoteTree()===proof.candidateTree);
  // Lost response recovery may adopt only exact known candidate commit/tree.
  const recover=()=>remoteHead()===candidate&&remoteTree()===proof.candidateTree&&run(remote,["rev-list","--parents","-n","1",candidate])===candidate+" "+before;
  ok("lost response exact remote readback without resend",recover()&&pushes===2);
  const rollback=make(candidate,oldTree,"V6 local W5 rollback "+manifestSha256);
  ok("rollback is new forward commit, not history rewind",forward(candidate,rollback)&&fail(()=>cas(candidate,before,()=>true)));
  const subsequent=make(candidate,proof.candidateTree,"post migration author fixture");
  run(remote,["fetch","--no-tags","--",work,subsequent]);run(remote,["update-ref",ref,subsequent,candidate]);
  ok("later work holds recovery and blocks rollback",!recover()&&fail(()=>cas(candidate,rollback,()=>true))&&remoteHead()===subsequent&&pushes===2);
  run(remote,["update-ref",ref,candidate,subsequent]);
  ok("exact rollback CAS restores original tree while preserving history",cas(candidate,rollback,()=>true)&&remoteHead()===rollback&&remoteTree()===oldTree&&run(remote,["rev-parse",rollback+"^"])===candidate);
  const bad=JSON.parse(JSON.stringify(report));bad.manifest.moves[0].to="小說/unauthorized-move.md";
  ok("redirected archive target rejected by fresh plan",fail(()=>rehearse(work,bad)));
  ok("actual source checkout refs and worktree unchanged",run(source,["show-ref"])===sourceRefs&&run(source,["status","--porcelain"])===sourceStatus);
  return {status:"W5_ACTUAL_LOCAL_GIT_CAS_PASS_NOT_PRODUCTION",pinnedMain:before,manifestSha256,originalTree:oldTree,candidateTree:proof.candidateTree,rollbackTree:proof.rollbackTree,moves:proof.moves,referenceEdits:proof.referenceEdits,documentsPatched:proof.editedDocuments,checks:checks.length,localPushAttempts:pushes,realProductionWrites:0,driveVerified:false,releaseAuthorized:false};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
if(require.main===module){const [repo,file]=process.argv.slice(2);if(!repo||!file)throw Error("usage: node workspace_migration_cas.cjs REPO REPORT_JSON (local rehearsal only)");console.log(JSON.stringify(testLocalMigrationCAS(repo,JSON.parse(fs.readFileSync(file,"utf8")))));}
module.exports={testLocalMigrationCAS};
