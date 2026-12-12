'use strict';
/* Batch 47: read-only scope/accounting review, NOT a runtime authorization.
 * No private source IDs, carrier content, or reverse-candidate paths in report.
 * The exact production candidate resolver is injected, never reimplemented. */
const MiB=1024*1024,MAX=20*MiB;
function checkedAdd(a,b){const n=a+b;if(!Number.isSafeInteger(a)||a<0||!Number.isSafeInteger(b)||b<0||!Number.isSafeInteger(n))throw Error("V6_REVIEW_BYTES");return n;}
function remainingCapacity(plan,proofs,verifyCurrent,quota,extraBytes=null){
 const paths=new Map(),duplicates=new Set(),ids=new Map(),byPath=new Map();
 if(!Array.isArray(plan)||!Array.isArray(proofs)||typeof verifyCurrent!=="function")throw Error("V6_REMAINING_INPUT");
 let total=0,verified=0,verifiedPaths=0;
 for(const p of plan){if(!p||typeof p.path!=="string"||paths.has(p.path)||!/^[a-f0-9]{40}$/.test(p.autoMirrorBlob||""))throw Error("V6_REMAINING_PLAN");total=checkedAdd(total,p.autoMirrorSize);paths.set(p.path,p);}
 for(const w of proofs){if(!w||typeof w.path!=="string"||typeof w.objectId!=="string"||!w.objectId)throw Error("V6_REMAINING_WITNESS");
  if(byPath.has(w.path))duplicates.add(w.path);byPath.set(w.path,w);
  if(ids.has(w.objectId)){duplicates.add(w.path);duplicates.add(ids.get(w.objectId));}ids.set(w.objectId,w.path);
 }
 for(const [path,w] of byPath){const p=paths.get(path);if(!p||duplicates.has(path)||w.blob!==p.autoMirrorBlob||w.bytes!==p.autoMirrorSize||w.current!==true||w.rawReadbackVerified!==true||w.locationVerified!==true||w.privateVerified!==true||verifyCurrent(p,w)!==true)continue;
  verified=checkedAdd(verified,w.bytes);verifiedPaths++;
 }
 const remaining=total-verified,reserve=Math.max(100*MiB,Math.ceil(total/4)),base=checkedAdd(remaining,reserve),planned=extraBytes===null?null:checkedAdd(base,extraBytes);
 const number=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null,l=number(quota?.limit),u=number(quota?.usage),free=l!==null&&u!==null&&l>=u?l-u:null;
 return {authority:"DIAGNOSTIC_ONLY",status:free===null?"CAPACITY_UNKNOWN":planned===null?"PRESERVATION_BUDGET_UNKNOWN":free<planned?"CAPACITY_REVIEW":"DIAGNOSTIC_SUFFICIENT",eligibleBytes:total,verifiedPaths,verifiedBytes:verified,remainingBytes:remaining,reserveBytes:reserve,otherPreservationBytes:extraBytes,plannedBytes:planned,freeBytes:free,activated:false};
}
function scopeReview({commit,tree,index,currentCommit,currentTree,carrier,scope,audit}){
 const fixed=audit({commit:{sha:commit.sha,tree:commit.tree.sha},tree,index});
 if(!fixed.summary.indexMatches||carrier.gitCommit!==commit.sha||carrier.mirrorReview?.tree!==tree.sha||currentCommit.tree.sha!==currentTree.sha)throw Error("V6_SCOPE_PIN");
 scope.v6ReviewTreeCheck(carrier,tree);
 const policy=scope.v6PreparedMirrorPolicy(carrier),plan=scope.v6AutomaticMirrorJobs(tree,policy,MAX),currentPlan=scope.v6AutomaticMirrorJobs(currentTree,policy,MAX);
 const eligible=new Map(plan.jobs.map(j=>[j.path,j])),rows=new Map(index.entries.map(r=>[r.path,r])),all=new Map(tree.tree.filter(e=>e.type==="blob").map(e=>[e.path,e])),current=new Map(currentTree.tree.filter(e=>e.type==="blob").map(e=>[e.path,e]));
 const bins={},held=[],pending=[],inc=(obj,k)=>obj[k]=(obj[k]||0)+1;
 let total=0,heldBytes=0;
 function reason(e){const p=e.path,parts=p.split("/"),ext=parts.at(-1).includes(".")?parts.at(-1).split(".").pop().toLowerCase():"(none)",s=policy.find(x=>p.startsWith(x.prefix+"/"));
  if(parts.length<3)return "ROOT_DOCUMENT_REVIEW";
  if(s?.excludePaths?.includes(p))return "EXACT_REVIEW_EXCLUSION";
  if(/(?:^|\/)05_Gemini_最新版閱讀分卷(?:\/|$)|(?:^|\/)00_完整文字下載分冊\/[^/]+\.zip$|(?:^|\/)逐輪原文\/.*\/automation[^/]*\.json$|(?:^|\/)圖鑑V3機器索引\.json$/i.test(p))return "DERIVED_PATTERN_REVIEW";
  if(/(?:^|\/)(?:99_歷史版本|歷史版本[^/]*)(?:\/|$)/i.test(p))return "HISTORY_PRESERVATION_REVIEW";
  if(/(?:^|\/)(?:AGENTS\.md|tools|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p))return "CONTROL_OR_DERIVATIVE_REVIEW";
  if(e.size>MAX)return "OVERSIZE_REVIEW";
  if(!s)return "PROJECT_SCOPE_REVIEW";
  if(!s.extensions.includes(ext))return "FORMAT_REVIEW:"+ext;
  return "OTHER_POLICY_REVIEW";
 }
 for(const e of all.values()){
  const r=rows.get(e.path);if(!r||r.git_blob_sha!==e.sha)throw Error("V6_SCOPE_INDEX_PATH");
  if(r.status==="DRIVE_MAPPING_PENDING")pending.push({path:e.path,blob:e.sha,bytes:e.size,mirrorEligible:eligible.has(e.path)});
  if(!e.path.startsWith("小說/"))continue;
  total=checkedAdd(total,e.size);
  if(eligible.has(e.path)){if(r.status==="EXCLUDED_DERIVED_OR_HISTORY")throw Error("V6_SCOPE_EXCLUDED_ADMITTED");continue;}
  const why=reason(e),key=r.status+"|"+why;inc(bins,key);heldBytes=checkedAdd(heldBytes,e.size);held.push({path:e.path,blob:e.sha,bytes:e.size,indexStatus:r.status,reason:why,disposition:"HOLD_PRESERVE_REVIEW"});
 }
 if(held.length!==plan.held||heldBytes+plan.jobs.reduce((s,j)=>checkedAdd(s,j.autoMirrorSize),0)!==total)throw Error("V6_SCOPE_COVERAGE");
 const delta={added:0,modified:0,removed:0};for(const [p,e] of current){if(!all.has(p))delta.added++;else if(all.get(p).sha!==e.sha)delta.modified++;}for(const p of all.keys())if(!current.has(p))delta.removed++;
 const reverse=index.reverse_candidate_counts||{},disposition=reverse.pendingDisposition||{};
 return {schema:1,authority:"READ_ONLY_PREDEPLOY_REVIEW",overall:"PARTIAL",fixed:{head:commit.sha,tree:tree.sha,indexGenerated:index.generated_at,treePaths:all.size,counts:index.counts,aliasGroups:fixed.summary.aliasGroups,eligible:plan.jobs.length,held:held.length,rawBytes:total,heldBytes,classification:bins},current:{head:currentCommit.sha,tree:currentTree.sha,treePaths:current.size,eligible:currentPlan.jobs.length,held:currentPlan.held,delta},pendingMappings:pending,held,reverse:{pending:index.pending_reverse_candidates,discoveryComplete:index.discovery_complete===true,activeRoute:disposition.activeRoute,recoveryEvidence:disposition.recoveryEvidence,unclassified:disposition.unclassified,awaitingReadback:reverse.awaitingReadback,sourceReview:reverse.sourceReview},capacity:remainingCapacity(currentPlan.jobs,[],()=>false,null,null),runtimeGateChanged:false,actualV6Copies:0,freshWholeLibraryReadback:false};
}
function testRemainingCapacity(){
 const t=[],ok=(n,b)=>{if(!b)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},h="a".repeat(40),p=[{path:"a",autoMirrorBlob:h,autoMirrorSize:100},{path:"b",autoMirrorBlob:h,autoMirrorSize:200}],w={path:"a",objectId:"one",blob:h,bytes:100,current:true,rawReadbackVerified:true,locationVerified:true,privateVerified:true},quota={limit:"500000000",usage:"0"},run=(proofs=[],verify=()=>true,q=quota,extra=10)=>remainingCapacity(p,proofs,verify,q,extra);
 ok("initial all bytes remaining",run().remainingBytes===300);
 ok("current independently verified path credited",run([w]).remainingBytes===200);
 ok("historical observation not credited",run([{...w,current:false}]).verifiedBytes===0);
 ok("same object cannot credit two paths",run([w,{...w,path:"b",bytes:200}]).verifiedBytes===0);
 ok("duplicate path cannot credit capacity",run([w,{...w,objectId:"two"}]).verifiedBytes===0);
 ok("stale blob not credited",run([{...w,blob:"b".repeat(40)}]).verifiedBytes===0);
 ok("failed fresh verifier not credited",run([w],()=>false).verifiedBytes===0);
 ok("wrong size not credited",run([{...w,bytes:99}]).verifiedBytes===0);
 ok("wrong location not credited",run([{...w,locationVerified:false}]).verifiedBytes===0);
 ok("unknown quota never sufficient",run([],()=>true,null).status==="CAPACITY_UNKNOWN");
 ok("unknown other preservation budget never sufficient",run([],()=>true,quota,null).status==="PRESERVATION_BUDGET_UNKNOWN");
 ok("reserve remains after completion",run([w,{...w,path:"b",objectId:"two",bytes:200}]).reserveBytes===100*MiB);
 ok("invalid byte arithmetic rejected",fail(()=>run([],()=>true,quota,-1)));
 ok("duplicate planned path rejected",fail(()=>remainingCapacity([...p,p[0]],[],()=>false,quota,0)));
 return t;
}
if(typeof module!=="undefined")module.exports={remainingCapacity,scopeReview,testRemainingCapacity};
if(typeof require!=="undefined"&&require.main===module){
 const fs=require("node:fs"),path=require("node:path");
 if(process.argv[2]==="--self-test")console.log(JSON.stringify(testRemainingCapacity()));
 else{
  const [commit,tree,index,currentCommit,currentTree,carrier]=process.argv.slice(2);
  if(!carrier)throw Error("Usage: node predeploy_scope_capacity.cjs fixed-commit.json fixed-tree.json private-index.json current-commit.json current-tree.json private-carrier.json");
  const read=f=>JSON.parse(fs.readFileSync(f,"utf8")),runtime=fs.readFileSync(path.join(__dirname,"runtime.gs"),"utf8"),install=fs.readFileSync(path.join(__dirname,"install.gs"),"utf8"),scope=new Function(runtime.slice(runtime.indexOf("function v6MirrorScopeResolver"),runtime.indexOf("function testV6AutomaticJobs"))+"\n"+install.slice(install.indexOf("function v6ValidateMirrorReview"),install.indexOf("function v6ReadReviewCarrier"))+"\nreturn {v6PreparedMirrorPolicy,v6ReviewTreeCheck,v6AutomaticMirrorJobs};")(),audit=require("./predeploy_audit.cjs").auditV3Index;
  console.log(JSON.stringify(scopeReview({commit:read(commit),tree:read(tree),index:read(index),currentCommit:read(currentCommit),currentTree:read(currentTree),carrier:read(carrier),scope,audit}),null,2));
 }
}
