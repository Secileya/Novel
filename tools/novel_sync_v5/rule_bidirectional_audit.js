/* Read-only join of independent Drive ledger and pinned Git tree. Proofs are trusted adapter observations, never document assertions. */
function auditRuleBothWays(routeCore,mirrorAudit,input){
 const {ledger,rootId,mirrorRootId,mirrorPrefix,routeTable,git,history=[],proofs={},scope}=input;
 if(!ledger||!ledger.rows||typeof rootId!=="string"||typeof mirrorRootId!=="string"||typeof mirrorPrefix!=="string"||!Array.isArray(git)||!scope||!/^[a-f0-9]{40}$/.test(scope.gitCommit||""))throw Error("RULE_BIDIRECTIONAL_INPUT");
 const files=[],folders=Object.create(null),observed=[],locationReview=[],originReview=[];
 const rows=ledger.rows,live=r=>r&&r.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),folder=r=>r.mime==="application/vnd.google-apps.folder";
 const seg=s=>typeof s==="string"&&s.length>0&&!/[\/\\\u0000-\u001f]/.test(s)&&s!=="."&&s!=="..";
 for(const [id,r] of Object.entries(rows)){if(!r||id!==r.id)throw Error("RULE_LEDGER_IDENTITY");if(live(r)&&folder(r))folders[id]=r;}
 function pathUnder(r,anchor){
  if(!seg(r.name))return null;
  let p=r.parents||[],names=[r.name],seen=new Set([r.id]);
  while(p.length===1){
   const id=p[0];if(id===anchor)return names.reverse().join("/");
   if(seen.has(id)||seen.size>256)return null;
   const f=folders[id];if(!f||!seg(f.name))return null;
   seen.add(id);names.push(f.name);p=f.parents||[];
  }return null;
 }
 const coverage={gitTreeComplete:scope.gitTreeComplete===true,drivePagesComplete:ledger.phase==="LIVE"&&ledger.complete===true&&!ledger.rosterRefreshRequired,scopeMatched:scope.scopeMatched===true&&scope.sharedDriveCoverageVerified===true};
 const mirrorRoot=folders[mirrorRootId];
 if(!mirrorRoot||!pathUnder(mirrorRoot,rootId))coverage.scopeMatched=false;
 for(const r of Object.values(rows)){
  if(!live(r)||folder(r))continue;
  const path=pathUnder(r,mirrorRootId),rootPath=pathUnder(r,rootId),e=proofs[r.id];
  const fresh=!!(e&&e.sourceId===r.id&&typeof r.version==="string"&&e.version===r.version&&e.readbackVerified===true&&/^[a-f0-9]{40}$/.test(e.blob)&&Number.isSafeInteger(e.bytes)&&e.bytes>=0);
  if(path!==null&&mirrorRoot){
   observed.push({id:r.id,path:mirrorPrefix+path,raw:fresh&&["DIRECT","WRAPPED_PAYLOAD"].includes(e.representation)?e:null});
   if(routeCore.resolve(routeTable,r,folders).status==="ROUTED")originReview.push({id:r.id,status:"MIRROR_SOURCE_ROUTE_CONFLICT"});
   continue;
  }
  if(!rootPath){locationReview.push({id:r.id,status:"LOCATION_OR_ACCESS_REVIEW"});}
  const raw=e&&e.sourceId===r.id?e:null;
  files.push({...r,raw:raw?{...raw,readbackVerified:raw.readbackVerified===true&&(!fresh?raw.version==null&&r.version==null:true)}:null});
 }
 const d2g=routeCore.audit(routeTable,files,folders,git,coverage);
 const g2d=mirrorAudit(git,observed,history,coverage);
 return {authority:"AUDIT_ONLY_NO_WRITES",gitCommit:scope.gitCommit,inventoryRevision:ledger.revision,coverage,driveToGit:d2g,gitToDrive:g2d,locationReview,originReview,overall:"PARTIAL",note:"Exact findings apply only to actual observed paths and version-bound representations; no publication or Canon authority."};
}
function testRuleBothWays(run,R,M){
 const A="a".repeat(40),B="b".repeat(40),C="c".repeat(40),f=(id,name,parent,mime="text/plain")=>({id,name,parents:[parent],mime,version:"1",epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}),folder=(id,name,parent)=>f(id,name,parent,"application/vnd.google-apps.folder");
 const rows={mirror:folder("mirror","小說","root"),p:folder("p","Test","mirror"),src:folder("src","Gemini","root"),doc:f("doc","121_章.txt","src"),copy:f("copy","120.md","p"),wrong:f("wrong","elsewhere.md","p")};
 const table={schema:1,revision:1,rules:[{key:"r1",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"raw",reviewed:true,projectId:"p1",lineId:"line1",edition:"parallel",firstChapter:120}]};
 const target="小說/Test/01_章節/GEMINI_120章起/121_章_Gemini版.txt";
 const proof=(id,blob,representation)=>({sourceId:id,version:"1",readbackVerified:true,blob,bytes:10,representation});
 const input={ledger:{rows,epoch:"e",revision:1,phase:"LIVE",complete:true},rootId:"root",mirrorRootId:"mirror",mirrorPrefix:"小說/",routeTable:table,git:[{path:"小說/Test/120.md",sha:A,size:10},{path:"小說/Test/封存/121.txt",sha:B,size:10},{path:target,sha:C,size:10}],proofs:{copy:proof("copy",A,"DIRECT"),doc:proof("doc",B,"RAW"),wrong:proof("wrong",C,"DIRECT")},scope:{gitCommit:C,gitTreeComplete:true,scopeMatched:true,sharedDriveCoverageVerified:true}};
 const check=[],ok=(n,x)=>{if(!x)throw Error(n);check.push(n);};
 const exec=x=>run(R,M,x);
 let a=exec(input);ok("G2D actual parent path exact",a.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="CURRENT_EXACT");
 ok("wrong position cannot satisfy target",a.gitToDrive.rows.find(x=>x.path===target).status==="MISSING_OBSERVED"&&a.gitToDrive.extras.some(x=>x.path==="小說/Test/elsewhere.md"));
 ok("D2G divergent content at route",a.driveToGit.rows.find(x=>x.id==="doc").status==="VERSION_DIFFERENCE");
 const absent=exec({...input,git:input.git.filter(x=>x.path!==target)});ok("same content archive not correct route",absent.driveToGit.rows.find(x=>x.id==="doc").status==="CONTENT_ELSEWHERE");
 const moved=exec({...input,ledger:{...input.ledger,rows:{...rows,copy:{...rows.copy,parents:["src"]}}}});
 ok("old mapping cannot bypass actual parent",moved.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="MISSING_OBSERVED");
 const stale=exec({...input,ledger:{...input.ledger,rows:{...rows,copy:{...rows.copy,version:"2"}}}});
 ok("stale G2D proof rejected",stale.gitToDrive.rows.find(x=>x.path==="小說/Test/120.md").status==="REVIEW_REQUIRED");
 const inc=exec({...input,scope:{...input.scope,sharedDriveCoverageVerified:false}});ok("scope gap no missing declaration",inc.gitToDrive.rows.find(x=>x.path===target).status==="NOT_YET_OBSERVED");
 const missing=exec({...input,ledger:{...input.ledger,rows:{...rows,doc:{...rows.doc,parents:["unobserved"]}}}});ok("orphan visible",missing.locationReview.some(x=>x.id==="doc"));
 ok("mirror not automatically new source",!a.driveToGit.rows.some(x=>x.id==="copy"));
 ok("no full-completion claim",a.overall==="PARTIAL");
 return check;
}
if(typeof module!=='undefined')module.exports={auditRuleBothWays,testRuleBothWays};
