"use strict";
/* Rehearse the exact migration in an isolated temporary Git index. Writes only
   local Git objects and the temporary index; never writes files, refs, or remote. */
const planner=require("./workspace_migration_u1.cjs");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process");
function rehearse(repo,report,isolatedEnv=null){
 if(report.schema!==2||report.plan?.applyAllowed!==false||report.manifest?.applyAllowed!==false||!/^[a-f0-9]{40}$/.test(report.ref))throw Error("REPORT_NOT_DRY_RUN");
 if(report.plan.holds.length||report.plan.collisions.length)throw Error("REPORT_HAS_COLLISIONS");
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"novel-u1-index-")),env={...(isolatedEnv||process.env),GIT_INDEX_FILE:path.join(tmp,"index")};
 const git=(args,input)=>{const r=spawnSync("git",["-C",repo,...(isolatedEnv?["-c","core.hooksPath=/dev/null","-c","protocol.allow=never","-c","protocol.file.allow=always"]:[]),...args],{env,input,maxBuffer:128*1024*1024});if(r.status!==0||r.error)throw Error("GIT_LOCAL_"+args[0]+": "+String(r.stderr||r.error).slice(0,200));return r.stdout;};
 const digest=x=>crypto.createHash("sha256").update(x).digest("hex"),str=b=>b.toString("utf8").trim(),zero="0".repeat(40);
 const readTree=ref=>new Map(git(["ls-tree","-r","-l","-z",ref]).toString("utf8").split("\0").filter(Boolean).map(s=>{const m=s.match(/^(\d+) blob ([a-f0-9]{40})\s+(\d+)\t([\s\S]+)$/);if(!m)throw Error("TREE_ENTRY_UNSUPPORTED");return [m[4],{mode:m[1],sha:m[2],size:Number(m[3])}];}));
 const eq=(a,b)=>a&&b&&a.mode===b.mode&&a.sha===b.sha&&a.size===b.size;
 const indexInfo=rows=>{if(rows.length)git(["update-index","-z","--index-info"],Buffer.from(rows.map(r=>r.mode+" "+r.sha+"\t"+r.path+"\0").join(""),"utf8"));};
 try{
  const current=str(git(["rev-parse",report.ref+"^{commit}"]));if(current!==report.ref)throw Error("PIN_MISMATCH");
  const originalTree=str(git(["rev-parse",report.ref+"^{tree}"])),before=readTree(report.ref),expected=new Map(before),changes=[],inverse=[],moves=report.manifest.moves;
  if(before.size!==report.files||moves.length!==report.plan.moves.length)throw Error("MANIFEST_COUNT_MISMATCH");
  // Do not accept a redirected move merely because the original blob and
  // count are valid. Recompute the archive destinations from the pinned tree.
  const fresh=planner.planTree([...before].map(([path,r])=>({path,...r}))),freshManifest=planner.reversibleManifest(new Map([...before].map(([path,r])=>[path,{path,...r}])),fresh);
  const sortMoves=x=>x.slice().sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0),canon=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  if(fresh.holds.length||fresh.collisions.length||canon(sortMoves(fresh.moves))!==canon(sortMoves(report.plan.moves))||canon(sortMoves(freshManifest.moves))!==canon(sortMoves(moves)))throw Error("MANIFEST_MOVE_SCOPE_MISMATCH");
  git(["read-tree",report.ref]);
  for(const m of moves){const r=before.get(m.from);if(!r||r.sha!==m.sha||r.mode!==m.mode||r.size!==m.size||expected.has(m.to)||!m.immutableBytes||m.rollback?.expectedOriginalBlob!==r.sha)throw Error("MOVE_PRECONDITION");
   changes.push({mode:"0",sha:zero,path:m.from},{mode:r.mode,sha:r.sha,path:m.to});inverse.push({mode:"0",sha:zero,path:m.to},{mode:r.mode,sha:r.sha,path:m.from});expected.delete(m.from);expected.set(m.to,r);}
  let patches=0,edits=0;const patched=new Set();
  for(const p of report.review.patches){if(!p.edits.length)continue;const r=before.get(p.path);
   const role=planner.referenceSourceRole(p.path);
   if(!r||r.mode!=="100644"||r.sha!==p.sha||p.applyAllowed!==false||p.sourceAfter!==p.path||moves.some(m=>m.from===p.path)||!eq(expected.get(p.path),r)||patched.has(p.path)||role==="FROZEN_EVIDENCE"||role.startsWith("FROZEN_MIXED_")||role==="DERIVED_REGENERATE_REVIEW"||role==="PROGRAM_OR_DATA_REVIEW")throw Error("PATCH_PRECONDITION");patched.add(p.path);
   const bytes=git(["cat-file","blob",r.sha]),source=bytes.toString("utf8");if(!Buffer.from(source,"utf8").equals(bytes)||digest(bytes)!==p.beforeDigest)throw Error("PATCH_SOURCE_DIGEST");
   let last=0;for(const e of p.edits){if(!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<last||e.end<e.start||source.slice(e.start,e.end)!==e.before)throw Error("PATCH_SPAN");last=e.end;
    if(e.reason==="ORIGINAL_LINE_PIN_PROPOSED"){const fullTree=planner.indexTree([...before].map(([path,r])=>({path,...r}))),context=planner.auditContext(fullTree,fresh),link=planner.auditDocument(p.path,source,fullTree,fresh,context).links.find(l=>l.start===e.start&&l.end===e.end);if(!link)throw Error("ORIGINAL_LINE_LINK");const repaired=planner.originalLinePinRepair(report.ref,p.path,source,link,fullTree,context,file=>{const bytes=git(["cat-file","blob",file.sha]),plain=bytes.toString("utf8");if(!Buffer.from(plain).equals(bytes))throw Error("ORIGINAL_LINE_UTF8");return plain;});if(!repaired||repaired.replacement!==e.after||canon(repaired.originalLineTarget)!==canon(e.originalLineTarget))throw Error("ORIGINAL_LINE_PROOF");}
    if(e.reason==="HISTORICAL_TARGET_PIN_PROPOSED"){const h=e.historicalTarget;if(!h||!/^[a-f0-9]{40}$/.test(h.pin)||!/^[a-f0-9]{40}$/.test(h.removalCommit)||str(git(["rev-parse",h.removalCommit+"^"]))!==h.pin||before.has(h.path))throw Error("HISTORY_PATCH_PIN");git(["merge-base","--is-ancestor",h.removalCommit,report.ref]);const old=str(git(["rev-parse",h.pin+":"+h.path]));if(old!==h.blob||git(["ls-tree","-z",h.removalCommit,"--",h.path]).length)throw Error("HISTORY_PATCH_BLOB");const enc=h.path.split("/").map(x=>encodeURIComponent(x).replace(/[!\x27()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/");const url="https://github.com/Secileya/Novel/blob/"+h.pin+"/"+enc;if(e.after!==url&&e.after!=="<"+url+">")throw Error("HISTORY_PATCH_URL");}
   }
   let revised=source;for(const e of p.edits.slice().reverse())revised=revised.slice(0,e.start)+e.after+revised.slice(e.end);
   const revisedBytes=Buffer.from(revised,"utf8");if(digest(revisedBytes)!==p.afterDigest)throw Error("PATCH_TARGET_DIGEST");
   const sha=str(git(["hash-object","-w","--stdin"],revisedBytes));if(!/^[a-f0-9]{40}$/.test(sha))throw Error("PATCH_BLOB");
   changes.push({mode:r.mode,sha,path:p.path});inverse.push({mode:r.mode,sha:r.sha,path:p.path});expected.set(p.path,{mode:r.mode,sha,size:revisedBytes.length});patches++;edits+=p.edits.length;
  }
  indexInfo(changes);const candidate=str(git(["write-tree"])),actual=readTree(candidate);
  if(actual.size!==expected.size||[...expected].some(([k,r])=>!eq(actual.get(k),r)))throw Error("CANDIDATE_TREE_MISMATCH");
  if(moves.some(m=>actual.has(m.from)||!eq(actual.get(m.to),before.get(m.from))))throw Error("IMMUTABLE_MOVE_BYTES");
  indexInfo(inverse.slice().reverse());const rolledBack=str(git(["write-tree"]));
  if(rolledBack!==originalTree)throw Error("ROLLBACK_TREE_MISMATCH");
  return {status:"U1_LOCAL_TREE_REHEARSAL_PASS_NOT_APPLIED",pinnedCommit:report.ref,originalTree,candidateTree:candidate,rollbackTree:rolledBack,files:before.size,moves:moves.length,editedDocuments:patches,referenceEdits:edits,immutableMovedBlobs:moves.length,exactRollback:true,remoteWrites:0,workingTreeWrites:0,refsChanged:0};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
if(require.main===module){const [repo,file]=process.argv.slice(2);if(!repo||!file)throw Error("usage: node rehearse_workspace_migration.cjs REPO REPORT_JSON");console.log(JSON.stringify(rehearse(repo,JSON.parse(fs.readFileSync(file,"utf8")))));}
module.exports={rehearse};
