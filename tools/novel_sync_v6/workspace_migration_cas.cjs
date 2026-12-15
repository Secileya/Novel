"use strict";
/* W5 real local Git CAS rehearsal. No production remote or credentials accepted.
 * Reuses the full migration planner's exact byte/tree/inverse verification.
 * Git's explicit lease is used ONLY with a verified single-parent forward
 * commit; never a ref rewind. The production observer/transport remains held. */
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
  const proof=rehearse(work,report),reduced=rehearse(work,compact);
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
  const compact=compactW5Report(report),compactProof=rehearse(work,compact);ok("compact execution manifest reconstructs exact full candidate and inverse",compactProof.candidateTree===proof.candidateTree&&compactProof.rollbackTree===proof.rollbackTree&&compactProof.referenceEdits===proof.referenceEdits);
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
  const step=vm.runInNewContext(load("workspace_sync_core.js")+"\n"+load("workspace_provider.js")+"\nrunV6WorkspaceW5GitStep;");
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
  const bytes=b=>Array.from(b),codec={digest:D,digestBytes:b=>D(Buffer.from(b)),encode:t=>bytes(Buffer.from(t,"utf8")),decode:b=>Buffer.from(b).toString("utf8"),gitBlob:b=>crypto.createHash("sha1").update("blob "+b.length+"\0").update(Buffer.from(b)).digest("hex")};
  const exactProof=(published=false,r=compact,p=plan,k=key)=>{const where=published?remote:work;return exact(S,{...codec,current:()=>live,get:x=>get(x,where),readBlob:x=>bytes(git(where,["cat-file","blob",x]).stdout)},p,k,r,published);};
  ok("independent complete manifest proof before provider mutation",exactProof()?.manifestExactVerified===true);
  const altered=JSON.parse(JSON.stringify(compact));altered.review.patches.find(x=>x.edits.length).edits[0].after+=" changed";
  ok("tampered report rejected before publication",!exactProof(false,altered));
  const rogue=make(before,oldTree,"unapproved exact manifest fixture");const wrong={...plan,candidateHead:rogue,candidateTree:oldTree};ok("wrong candidate tree rejected despite matching baseline",!exactProof(false,compact,wrong,D(C(wrong))));
  const dir=path.join(tmp,"private-journal");fs.mkdirSync(dir,{mode:0o700});
  const storage={digest:D,head:k=>{const f=path.join(dir,k+".head");return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,"utf8")):null;},setHead:(k,v)=>{const f=path.join(dir,k+".head"),t=f+".tmp";fs.writeFileSync(t,C(v),{mode:0o600});fs.renameSync(t,f);},put:(k,v)=>{const id="obj-"+crypto.randomUUID();fs.writeFileSync(path.join(dir,id),v,{flag:"wx",mode:0o600});return id;},get:id=>fs.readFileSync(path.join(dir,id),"utf8")};
  function invocation(lose){
   let held=false;
   const io={storage,digest:D,lock:fn=>{if(held)throw Error("nested fixture lock");held=true;try{return fn();}finally{held=false;}},held:()=>held,runtimeCurrent:()=>live,now:()=>1000,head:remoteHead,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>live,verifyPreactivationReceipts:()=>true,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:remoteHead(),workspaceRootId:workspace.rootId,baselineManifestSha256:manifestSha256,legacyStateSha256:hash,rollbackVerified:true,sourceBaselineVerified:remoteHead()===before,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:g.writerId,sourceSha256:hash,workspaceRootId:workspace.rootId,activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true}),
    verifyCandidate:()=>exactProof(remoteHead()===candidate),
    verifyPublished:()=>exactProof(true),
    publishExactCAS:(old,next,k,guard)=>{if(k!==key||!cas(old,next,guard))throw Error("fixture CAS conflict");if(lose)throw Error("synthetic lost response after actual Git commit");}};
   return step(S,io,plan,expected);
  }
  ok("actual local migration CAS committed with durable pending after lost response",invocation(true).status==="WORKSPACE_W5_PENDING_REVIEW"&&remoteHead()===candidate&&remoteTree()===proof.candidateTree);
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
  ok("redirected archive target rejected by fresh plan",fail(()=>rehearse(work,bad)));
  ok("actual source checkout refs and worktree unchanged",run(source,["show-ref"])===sourceRefs&&run(source,["status","--porcelain"])===sourceStatus);
  const capsuleDir=path.join(tmp,"capsule");fs.mkdirSync(capsuleDir,{mode:0o700});const cap=prepareW5Capsule(source,report,capsuleDir),meta=JSON.parse(fs.readFileSync(path.join(capsuleDir,"capsule.json"),"utf8")),manifest=fs.readFileSync(path.join(capsuleDir,"manifest.json"));
  ok("private capsule exact manifest and Git bundle hashes, no source mutation",cap.manifestSha256===manifestSha256&&D(manifest)===meta.plan.manifestSha256&&D(fs.readFileSync(path.join(capsuleDir,"candidate.bundle")))===meta.bundleSha256&&meta.plan.candidateTree===proof.candidateTree&&!meta.releaseAuthorized&&meta.productionWrites===0);
  const imported=run(remote,["fetch","--no-tags","--",path.join(capsuleDir,"candidate.bundle"),"refs/heads/novel-w5-candidate"]);ok("actual capsule imports verified forward commit without changing main",run(remote,["rev-parse","FETCH_HEAD"])===meta.plan.candidateHead&&run(remote,["rev-parse","FETCH_HEAD^{tree}"])===proof.candidateTree&&remoteHead()===rollback);
  return {status:"W5_ACTUAL_LOCAL_GIT_CAS_PASS_NOT_PRODUCTION",pinnedMain:before,manifestSha256,fullReportSha256:compact.sourceReportSha256,compactManifestBytes:cap.manifestBytes,privateBundleBytes:cap.bundleBytes,originalTree:oldTree,candidateTree:proof.candidateTree,rollbackTree:proof.rollbackTree,moves:proof.moves,referenceEdits:proof.referenceEdits,documentsPatched:proof.editedDocuments,checks:checks.length,localPushAttempts:pushes,realProductionWrites:0,driveVerified:false,releaseAuthorized:false};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
if(require.main===module){const [repo,file,mode,output]=process.argv.slice(2);if(!repo||!file||mode&&mode!=="--prepare-private-capsule"||mode&&!output||!mode&&output)throw Error("usage: node workspace_migration_cas.cjs REPO REPORT_JSON [--prepare-private-capsule PRIVATE_EMPTY_DIRECTORY] (local only)");const report=JSON.parse(fs.readFileSync(file,"utf8"));console.log(JSON.stringify(mode?prepareW5Capsule(repo,report,output):testLocalMigrationCAS(repo,report)));}
module.exports={testLocalMigrationCAS,compactW5Report,prepareW5Capsule};
