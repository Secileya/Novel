'use strict';
/* Deployment-independent V3 index audit. Read only, never grants publication,
 * never changes an index or interprets equal bytes as equal destinations.
 * Public report contains only existing Git paths/hashes and aggregate counts. */
function auditV3Index(input){
 const {commit,tree,index,observations=[]}=input||{},hex=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),safe=p=>typeof p==="string"&&p.length<=4096&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\x00-\x1f\x7f\\]/.test(x));
 if(!commit||!hex(commit.sha)||!hex(commit.tree)||!tree||tree.sha!==commit.tree||tree.truncated!==false||!Array.isArray(tree.tree)||!index||index.schema!==1||index.repository!=="Secileya/Novel"||index.source_commit!==commit.sha||!Array.isArray(index.entries)||!Number.isFinite(Date.parse(index.generated_at))||!Array.isArray(observations))throw Error("PREFLIGHT_PIN_OR_TREE");
 const paths=new Map(),rows=new Map(),ids=new Map(),counts={},novelCounts={},verificationCounts={},statuses=new Set(["VERIFIED_DRIVE","DRIVE_MAPPING_PENDING","EXCLUDED_DERIVED_OR_HISTORY"]);
 const inc=(o,k)=>o[k]=(o[k]||0)+1;
 for(const r of tree.tree){
  if(r.type!=="blob")continue;
  if(!safe(r.path)||!hex(r.sha)||paths.has(r.path)||!Number.isSafeInteger(r.size)||r.size<0)throw Error("PREFLIGHT_GIT_TREE_ENTRY");
  paths.set(r.path,r);
 }
 for(const r of index.entries){
  if(!safe(r.path)||!hex(r.git_blob_sha)||rows.has(r.path)||!statuses.has(r.status)||r.status==="VERIFIED_DRIVE"&&!id(r.drive_id))throw Error("PREFLIGHT_INDEX_ENTRY");
  rows.set(r.path,r);inc(counts,r.status);if(r.path.startsWith("小說/"))inc(novelCounts,r.status);
  if(r.status==="VERIFIED_DRIVE"){
   const v=typeof r.verification==="string"&&/^[a-z0-9_]{1,100}$/.test(r.verification)?r.verification:"UNSPECIFIED";
   inc(verificationCounts,v);
   const group=ids.get(r.drive_id)||[];group.push(r);ids.set(r.drive_id,group);
  }
 }
 if(!index.counts||[...statuses].some(k=>(counts[k]||0)!==(index.counts[k]||0))||Object.keys(index.counts).some(k=>!statuses.has(k)))throw Error("PREFLIGHT_INDEX_COUNTS");
 const missing=[],stale=[],extraCount=[...rows.keys()].filter(k=>!paths.has(k)).length,pending=[];
 for(const [path,git] of paths){
  const r=rows.get(path);
  if(!r){missing.push(path);continue;}
  if(git.sha!==r.git_blob_sha){stale.push(path);continue;}
  if(r.status==="DRIVE_MAPPING_PENDING")pending.push({path,gitBlob:git.sha,bytes:git.size});
 }
 const seenObs=new Set(),accepted=new Map(),rejected=[];
 for(const o of observations){
  const p=paths.get(o?.path);
  // Only observations about an existing, same-commit Git path can enter output.
  if(p&&seenObs.has(o.path)){accepted.delete(o.path);rejected.push(o.path);continue;}
  if(p)seenObs.add(o.path);
  if(!p||!id(o.driveId)||o.gitBlob!==p.sha||o.bytes!==p.size||o.sourceCommit!==commit.sha||o.rawReadbackVerified!==true||o.parentPathVerified!==true||o.privateVerified!==true){if(p)rejected.push(o.path);else throw Error("PREFLIGHT_UNKNOWN_OBSERVATION");continue;}
  accepted.set(o.path,o);
 }
 const claims=new Map();
 for(const o of accepted.values()){const v=claims.get(o.driveId)||[];v.push(o.path);claims.set(o.driveId,v);}
 for(const v of claims.values())if(v.length>1)for(const p of v){accepted.delete(p);rejected.push(p);}
 const aliasGroups=[];
 for(const group of ids.values()){
  if(group.length<2)continue;
  const g=group.filter(r=>paths.has(r.path)),sameBlob=new Set(group.map(r=>r.git_blob_sha)).size===1,verified=g.filter(r=>accepted.has(r.path));
  // A repaired archive copy may be verified independently. Its index is still
  // an alias until the running engine adopts a distinct receipt per path.
  aliasGroups.push({paths:g.map(r=>r.path).sort(),indexedPaths:group.length,sameBlob,observedDistinctPaths:verified.length,unresolvedLocationPaths:group.length-verified.length,indexRemainsAliased:true});
 }
 const summary={status:"PARTIAL",sourceCommit:commit.sha,treeSha:commit.tree,generatedAt:index.generated_at,treePaths:paths.size,indexPaths:rows.size,indexMatches:missing.length===0&&stale.length===0&&extraCount===0,missingIndex:missing.length,staleIndex:stale.length,extraIndex:extraCount,counts,novelCounts,verificationCounts,aliasGroups:aliasGroups.length,aliasEntries:aliasGroups.reduce((a,g)=>a+g.indexedPaths,0),aliasDifferentBlob:aliasGroups.filter(g=>!g.sameBlob).length,independentObservedPaths:accepted.size,rejectedObservations:rejected.length,discoveryComplete:index.discovery_complete===true,pendingReverse:Number.isSafeInteger(index.pending_reverse_candidates)&&index.pending_reverse_candidates>=0?index.pending_reverse_candidates:null,fullLibraryVerified:false,automaticSyncVerified:false};
 return {summary,missing,stale,pending,aliasGroups,observed:[...accepted.keys()].sort(),rejected:[...new Set(rejected)].sort()};
}
function testAuditV3Index(){
 const tests=[],ok=(name,x)=>{if(!x)throw Error(name);tests.push(name);},fail=f=>{try{f();return false;}catch(e){return true;}},a="a".repeat(40),b="b".repeat(40),c="c".repeat(40),d="d".repeat(40),paths=["小說/P/01_章節/a.md","小說/P/06_恢復/原文/a.txt","小說/P/01_章節/b.md","小說/P/歷史/c.txt"];
 const tree={sha:b,truncated:false,tree:paths.map((path,i)=>({path,type:"blob",sha:i<2?c:d,size:12}))},commit={sha:a,tree:b},index={schema:1,repository:"Secileya/Novel",source_commit:a,generated_at:"2026-12-12T00:00:00Z",counts:{VERIFIED_DRIVE:2,DRIVE_MAPPING_PENDING:1,EXCLUDED_DERIVED_OR_HISTORY:1},entries:paths.map((path,i)=>({path,git_blob_sha:i<2?c:d,drive_id:i<2?"duplicate":null,status:i<2?"VERIFIED_DRIVE":i===2?"DRIVE_MAPPING_PENDING":"EXCLUDED_DERIVED_OR_HISTORY",verification:"raw_bytes_git_sha1_readback"})),discovery_complete:false,pending_reverse_candidates:157},f=(extra={})=>auditV3Index({commit,tree,index,...extra});
 let r=f();ok("exact fixed full tree compared",r.summary.indexMatches&&r.summary.treePaths===4);
 ok("equal blob alias stays location issue",r.summary.aliasGroups===1&&r.aliasGroups[0].sameBlob&&r.aliasGroups[0].unresolvedLocationPaths===2&&r.summary.fullLibraryVerified===false);
 ok("pending mapping not declared missing content",r.pending.length===1&&r.pending[0].path===paths[2]&&r.summary.pendingReverse===157);
 const obs=(path,driveId)=>({path,driveId,gitBlob:c,bytes:12,sourceCommit:a,rawReadbackVerified:true,parentPathVerified:true,privateVerified:true});
 r=f({observations:[obs(paths[0],"canonical"),obs(paths[1],"restored")]});ok("13-group historical shape: distinct actual copies do not rewrite index",r.summary.independentObservedPaths===2&&r.aliasGroups[0].unresolvedLocationPaths===0&&r.aliasGroups[0].indexRemainsAliased);
 r=f({observations:[obs(paths[0],"same"),obs(paths[1],"same")]});ok("same physical observation cannot prove two routes",r.summary.independentObservedPaths===0&&r.summary.rejectedObservations===2);
 r=f({observations:[obs(paths[0],"first"),obs(paths[0],"second")]});ok("duplicate contradictory path evidence cannot pass",r.summary.independentObservedPaths===0&&r.summary.rejectedObservations===1);
 r=f({observations:[{...obs(paths[0],"a"),parentPathVerified:false}]});ok("byte equality cannot grant location",r.summary.independentObservedPaths===0);
 r=f({observations:[{...obs(paths[0],"a"),sourceCommit:d}]});ok("stale readback rejected",r.summary.independentObservedPaths===0);
 ok("truncated tree rejected",fail(()=>f({tree:{...tree,truncated:true}})));
 ok("different index snapshot rejected",fail(()=>f({index:{...index,source_commit:d}})));
 ok("duplicate Git path rejected",fail(()=>f({tree:{...tree,tree:[...tree.tree,tree.tree[0]]}})));
 ok("duplicate index path rejected",fail(()=>f({index:{...index,entries:[...index.entries,index.entries[0]]}})));
 ok("forged counts rejected",fail(()=>f({index:{...index,counts:{...index.counts,VERIFIED_DRIVE:3}}})));
 ok("missing provider ID cannot be verified",fail(()=>f({index:{...index,entries:index.entries.map((x,i)=>i===0?{...x,drive_id:null}:x)}})));
 r=f({index:{...index,entries:index.entries.map((x,i)=>i===0?{...x,git_blob_sha:d}:x)}});ok("mismatched Git SHA separated",r.summary.staleIndex===1&&!r.summary.indexMatches&&r.summary.aliasDifferentBlob===1);
 ok("private IDs absent from public report",!JSON.stringify(f()).includes('"duplicate"'));
 return tests;
}
if(typeof module!=="undefined")module.exports={auditV3Index,testAuditV3Index};
if(typeof require!=="undefined"&&require.main===module){
 const fs=require("node:fs");
 if(process.argv[2]==="--self-test"){const checks=testAuditV3Index();console.log(JSON.stringify({passed:checks.length,checks},null,2));}
 else{
  const [commitFile,treeFile,indexFile,observationsFile]=process.argv.slice(2);
  if(!commitFile||!treeFile||!indexFile)throw Error("Usage: node predeploy_audit.cjs commit.json tree.json index.json [private-observations.json]");
  const read=p=>JSON.parse(fs.readFileSync(p,"utf8")),c=read(commitFile),commit={sha:c.sha,tree:typeof c.tree==="string"?c.tree:c.commit?.tree?.sha||c.tree?.sha};
  console.log(JSON.stringify(auditV3Index({commit,tree:read(treeFile),index:read(indexFile),observations:observationsFile?read(observationsFile):[]}),null,2));
 }
}
