'use strict';
/* Offline owner configuration preparation for independently reviewed Docs.
 * This emits a PRIVATE draft only: no Drive/Git writes, no scope grants,
 * no install, no canon merge. IDs and names must never enter public evidence. */
function compilePrivateControlDraft(core,format,input){
 const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),seg=x=>typeof x==="string"&&x&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&x!=="."&&x!==".."&&!x.startsWith("."),DOC="application/vnd.google-apps.document";
 if(!input||input.schema!==1||input.authority!=="PRIVATE_REVIEW_DRAFT"||!safeId(input.rootId)||!hash(input.gitCommit)||!Array.isArray(input.sources)||input.sources.length>500||!input.routes||!input.jobs||input.jobs.schema!==1||input.jobs.ownerApproved!==true||!Number.isSafeInteger(input.jobs.revision)||input.jobs.revision<1||!Array.isArray(input.jobs.jobs))throw Error("CONTROL_DRAFT_INPUT");
 core.validate(input.routes);
 const routes=JSON.parse(JSON.stringify(input.routes)),jobs=JSON.parse(JSON.stringify(input.jobs));
 const existing=[...(jobs.autoDrive||[]),...(jobs.autoNative||[])];
 if(existing.some(x=>x.routeRevision!==routes.revision||!routes.rules.some(r=>r.key===x.routeKey)))throw Error("CONTROL_DRAFT_STALE_ROUTE_POLICY");
 const ids=new Set(),keys=new Set(),dest=new Set(),resolved=[];
 for(const s of input.sources){
  if(!s||s.reviewed!==true||s.privateOwnerVerified!==true||s.shared!==false||s.mime!==DOC||!safeId(s.id)||s.parentId!==input.rootId||!seg(s.name)||!safeId(s.key)||!seg(s.project)||!safeId(s.projectId)||!safeId(s.lineId)||!hash(s.exportGitBlob)||!Number.isSafeInteger(s.exportBytes)||s.exportBytes<1||!Number.isFinite(Date.parse(s.modifiedAt))||!Array.isArray(s.relativeFolder)||s.relativeFolder.length<1||s.relativeFolder.length>3||s.relativeFolder.some(x=>!seg(x))||s.relativeFolder.at(-1)!=="Drive來源保全_非正史"||!seg(s.leaf)||!s.leaf.endsWith(".txt")||ids.has(s.id)||keys.has(s.key))throw Error("CONTROL_DRAFT_SOURCE");
  const path=["小說",s.project,...s.relativeFolder,s.leaf].join("/");
  if(dest.has(path)||routes.rules.some(r=>r.key===s.key||r.sourceId===s.id||r.kind==="file"&&r.destination===path)||jobs.jobs.some(j=>j.sourceId===s.id)||jobs.nativeSources?.some(j=>j.sourceId===s.id))throw Error("CONTROL_DRAFT_EXISTING_ROUTE_REVIEW");
  ids.add(s.id);keys.add(s.key);dest.add(path);
  const rule={key:s.key,kind:"file",sourceId:s.id,parentId:s.parentId,sourceName:s.name,destination:path,layout:"plain",format:"native_text",reviewed:true,projectId:s.projectId,lineId:s.lineId,edition:"unselected"};
  routes.rules.push(rule);
  resolved.push({rule,source:s});
 }
 if(resolved.length){
  if(routes.revision>=Number.MAX_SAFE_INTEGER||jobs.revision>=Number.MAX_SAFE_INTEGER)throw Error("CONTROL_DRAFT_REVISION");
  // Revision-dependent grants are deliberately not silently widened. If a
  // previous route is present, the owner must explicitly repin them together.
  if(existing.length)throw Error("CONTROL_DRAFT_EXISTING_GRANTS_REPIN_REQUIRED");
  routes.revision++;jobs.revision++;
 }
 core.validate(routes);
 const routeProofs=[];
 for(const {rule,source:s} of resolved){
  // The connector's normalized metadata may omit Drive version. A synthetic
  // version here tests format planning only; live GAS must resolve actual
  // current version independently before reading or writing anything.
  const m={id:s.id,name:s.name,mime:s.mime,parents:[s.parentId],version:"1",trashed:false},route=core.resolve(routes,m,{}),plan=format.plan(m,route);
  if(route.status!=="ROUTED"||route.path!==rule.destination||plan.status!=="PLANNED"||plan.representations.length!==2)throw Error("CONTROL_DRAFT_ROUTE_CONFLICT");
  routeProofs.push({key:s.key,projectId:s.projectId,lineId:s.lineId,proposedPath:route.path,exportGitBlob:s.exportGitBlob,exportBytes:s.exportBytes,sourceVersionRequiresLiveCheck:true,representationCount:plan.representations.length});
 }
 jobs.autoDrive=[...(jobs.autoDrive||[]),...resolved.map(({rule})=>({routeKey:rule.key,routeRevision:routes.revision,privateApproved:true,publicPlacementRequested:false,representations:["NATIVE_TEXT","NATIVE_DOCX"]}))];
 jobs.autoNative=[...(jobs.autoNative||[]),...resolved.map(({rule})=>({routeKey:rule.key,routeRevision:routes.revision,privateApproved:true,captureImages:true,captureRevisionExports:true}))];
 // These JSON values are draft replacement candidates only. The actual
 // owner-controlled binding, seals, route revision and source must be checked.
 return {schema:1,authority:"PRIVATE_DRAFT_NOT_INSTALLED",requiresOwnerReview:true,gitCommit:input.gitCommit,routeTableCandidate:routes,jobsTableCandidate:jobs,routeProofs,publicWritesAuthorized:false,canonSelected:false,physicalPlacementVerified:false,sourceVersionVerified:false};
}
function testPrivateControlDraft(core,format){
 const h="a".repeat(40),base={schema:1,authority:"PRIVATE_REVIEW_DRAFT",rootId:"root",gitCommit:h,routes:{schema:1,revision:1,rules:[]},jobs:{schema:1,ownerApproved:true,revision:1,jobs:[]},sources:[{id:"doc1",key:"r1",parentId:"root",name:"未定稿",mime:"application/vnd.google-apps.document",privateOwnerVerified:true,shared:false,reviewed:true,project:"作品",projectId:"p1",lineId:"noncanon",relativeFolder:["03_互動文案","Drive來源保全_非正史"],leaf:"未定稿.txt",exportGitBlob:h,exportBytes:25,modifiedAt:"2026-12-12T00:00:00Z"}]},run=x=>compilePrivateControlDraft(core,format,x),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},change=x=>({...base,sources:[{...base.sources[0],...x}]});
 let r=run(base);ok("stable exact source rule and two private representations",r.routeTableCandidate.rules.length===1&&r.jobsTableCandidate.autoDrive[0].representations.length===2&&r.jobsTableCandidate.autoDrive[0].publicPlacementRequested===false&&r.jobsTableCandidate.autoNative[0].captureImages===true&&r.routeTableCandidate.revision===2);
 ok("draft explicitly not activated or location proof",r.requiresOwnerReview&&!r.publicWritesAuthorized&&!r.canonSelected&&!r.physicalPlacementVerified&&!r.sourceVersionVerified);
 ok("shared source rejected",fail(()=>run(change({shared:true}))));
 ok("outside observed root rejected",fail(()=>run(change({parentId:"other"}))));
 ok("canon path rejected",fail(()=>run(change({relativeFolder:["01_章節"]}))));
 ok("non-Docs rejected",fail(()=>run(change({mime:"text/plain"}))));
 ok("unreviewed or non-owner rejected",fail(()=>run(change({reviewed:false})))&&fail(()=>run(change({privateOwnerVerified:false}))));
 ok("duplicate sources or target refused",fail(()=>run({...base,sources:[base.sources[0],{...base.sources[0],id:"doc2",key:"r2"}]})));
 ok("prior route cannot be silently retargeted",fail(()=>run({...base,routes:r.routeTableCandidate})));
 ok("prior revision grants require explicit repin",fail(()=>run({...base,routes:{...r.routeTableCandidate},jobs:r.jobsTableCandidate,sources:[{...base.sources[0],key:"r2",id:"doc2",leaf:"other.txt"}]})));
 ok("source metadata-only observation cannot be export proof",fail(()=>run(change({exportGitBlob:null}))));
 ok("does not mutate base controls",base.routes.rules.length===0&&base.jobs.autoDrive===undefined);
 return out;
}
module.exports={compilePrivateControlDraft,testPrivateControlDraft};
if(require.main===module){
 const fs=require("node:fs"),C=require("../novel_sync_v5/rule_upgrade_core.js"),F=require("./format_policy.js"),core=C.createRuleCore?C.createRuleCore():C,format=F.createV6FormatPolicy();
 if(process.argv[2]==="--self-test"){const checks=testPrivateControlDraft(core,format);console.log(JSON.stringify({passed:checks.length,checks},null,2));}
 else{
  const [input,out]=process.argv.slice(2);if(!input||!out)throw Error("Usage: node predeploy_controls.cjs private-reviewed-sources.json private-draft.json");
  const result=compilePrivateControlDraft(core,format,JSON.parse(fs.readFileSync(input,"utf8")));
  fs.writeFileSync(out,JSON.stringify(result,null,2)+"\n",{mode:0o600,flag:"wx"});
  console.log(JSON.stringify({status:result.authority,routeCount:result.routeProofs.length,publicWritesAuthorized:false}));
 }
}
