/* V3 rule upgrade: pure, read-only routing and source-to-destination audit. No publication authority, no I/O, no Canon selection. */
function createRuleCore(){
 const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\u0000-\u001f\u007f]/.test(x)&&x!=="."&&x!==".."&&!x.startsWith(".");
 const path=x=>typeof x==="string"&&x.length<=1800&&x.split("/").every(seg)&&x.startsWith("小說/")&&x.split("/").length>=3;
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const int=x=>Number.isSafeInteger(x)&&x>=0;
 const DOC="application/vnd.google-apps.document";
 const rawExt=/\.(md|txt|json|csv|tsv|pdf|png|webp|jpe?g|gif|svg|docx|xlsx|pptx)$/i;
 const secret=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 const blocked=/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i;
 const outputPath=x=>path(x)&&!blocked.test(x)&&!secret.test(x);
 function validate(c){
  if(!c||c.schema!==1||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>2000)throw Error("INVALID_ROUTE_TABLE");
  const ids=new Set();
  for(const r of c.rules){
   if(!r||!safeId(r.key)||ids.has(r.key)||!["file","folder"].includes(r.kind)||!safeId(r.sourceId)||!safeId(r.parentId)||!seg(r.sourceName)||!outputPath(r.destination)||!["chapter","plain"].includes(r.layout)||!["native_text","raw"].includes(r.format)||r.reviewed!==true||!safeId(r.projectId)||!safeId(r.lineId)||!["parallel","unselected"].includes(r.edition))throw Error("INVALID_ROUTE");
   if(r.kind==="file"&&r.layout!=="plain")throw Error("EXACT_FILE_REQUIRES_EXACT_PATH");
   if(r.kind==="file"&&(r.format==="native_text"?!r.destination.endsWith(".txt"):!rawExt.test(r.destination)))throw Error("FILE_FORMAT");
   if(r.layout==="chapter"&&(r.kind!=="folder"||!int(r.firstChapter)||r.firstChapter<1||!/(?:^|\/)01_章節\/GEMINI_[^/]+$/.test(r.destination)))throw Error("INVALID_CHAPTER_ROUTE");
   ids.add(r.key);
  }
  return c;
 }
 function resolve(c,meta,folders){
  validate(c);
  if(!meta||!safeId(meta.id)||!seg(meta.name)||!Array.isArray(meta.parents)||meta.parents.length!==1||!safeId(meta.parents[0])||meta.trashed===true)return {status:"METADATA_REVIEW"};
  if(meta.mime==="application/vnd.google-apps.shortcut")return {status:"SHORTCUT_REVIEW"};
  if(secret.test(meta.name))return {status:"SENSITIVE_REVIEW"};
  const candidates=[],rejected=[];
  for(const r of c.rules){
   let matched=false,reason=null;
   if(r.kind==="file"&&r.sourceId===meta.id){matched=true;if(meta.parents[0]!==r.parentId||meta.name!==r.sourceName)reason="FILE_MOVED_OR_RENAMED";}
   if(r.kind==="folder"&&r.sourceId===meta.parents[0]){
    matched=true;const f=folders[r.sourceId];
    if(!f||f.trashed||f.mime!=="application/vnd.google-apps.folder"||f.name!==r.sourceName||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==r.parentId)reason="FOLDER_LINEAGE_CHANGED";
   }
   if(!matched)continue;
   if(reason){rejected.push(reason);continue;}
   if(r.format==="native_text"&&meta.mime!==DOC||r.format==="raw"&&(typeof meta.mime!=="string"||meta.mime.startsWith("application/vnd.google-apps.")||!rawExt.test(meta.name))){rejected.push("FORMAT_REVIEW");continue;}
   let name=meta.name,chapter=null;
   if(r.layout==="chapter"){
    const m=/^([0-9]{1,7})[_ -](.+)$/.exec(name);
    if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[1])<r.firstChapter){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    chapter=Number(m[1]);
    let title=m[2].replace(/\.(?:md|txt)$/i,"").replace(/_Gemini版$/i,"");
    if(!seg(title)){rejected.push("CHAPTER_NAME_REVIEW");continue;}
    name=String(chapter).padStart(3,"0")+"_"+title+"_Gemini版"+(r.format==="native_text"?".txt":meta.name.match(/\.[^.]+$/)[0]);
    if(r.format==="raw"&&!/\.(md|txt)$/i.test(meta.name)){rejected.push("CHAPTER_FORMAT_REVIEW");continue;}
   }else if(r.format==="native_text"&&!name.endsWith(".txt"))name+=".txt";
   const dest=r.kind==="file"?r.destination:r.destination+"/"+name;
   if(!outputPath(dest)){rejected.push("DESTINATION_REVIEW");continue;}
   candidates.push({status:"ROUTED",path:dest,routeKey:r.key,revision:c.revision,projectId:r.projectId,lineId:r.lineId,chapter,representation:r.format==="native_text"?"NATIVE_TEXT":"RAW",authority:"ROUTING_ONLY"});
  }
  if(rejected.length||candidates.length>1)return {status:"ROUTE_REVIEW",reasons:rejected.concat(candidates.length>1?["MULTIPLE_RULES"]:[])};
  return candidates[0]||{status:"UNCLASSIFIED"};
 }
 function migration(previous,route){
  if(route.status!=="ROUTED")return "HOLD";
  if(previous&&previous.path!==route.path)return "MIGRATION_REVIEW";
  return "ROUTE_READY";
 }
 function audit(c,files,folders,git,coverage){
  validate(c);
  if(!Array.isArray(files)||!Array.isArray(git)||files.length>100000||git.length>100000)throw Error("AUDIT_INPUT");
  const byPath=new Map(),byBlob=new Map(),ids=new Set();
  for(const g of git){if(typeof g.path!=="string"||!hash(g.sha)||!int(g.size)||byPath.has(g.path))throw Error("GIT_OBSERVATION");byPath.set(g.path,g);const k=g.sha+":"+g.size;if(!byBlob.has(k))byBlob.set(k,[]);byBlob.get(k).push(g.path);}
  const complete=coverage&&coverage.drivePagesComplete===true&&coverage.gitTreeComplete===true&&coverage.scopeMatched===true;
  const rows=[],pathOwners=new Map(),chapters=new Map();
  for(const f of files){
   if(!f||!safeId(f.id)||ids.has(f.id))throw Error("DRIVE_OBSERVATION");ids.add(f.id);
   const route=resolve(c,f,folders),r=f.raw;
   let row={id:f.id,name:f.name,route,status:route.status};
   if(route.status==="ROUTED"){
    const g=byPath.get(route.path),valid=!!(r&&r.readbackVerified===true&&hash(r.blob)&&int(r.bytes)&&r.representation===route.representation),fresh=valid&&typeof f.version==="string"&&f.version.length>0&&r.version===f.version;
    const matches=valid?(byBlob.get(r.blob+":"+r.bytes)||[]):[];
    row.matchPaths=matches;row.versionVerified=fresh;
    if(!valid)row.status="READBACK_REQUIRED";
    else if(!fresh)row.status=matches.length&&!matches.includes(route.path)?"CONTENT_ELSEWHERE_VERSION_UNVERIFIED":"VERSION_UNVERIFIED";
    else if(!g)row.status=matches.length?"CONTENT_ELSEWHERE":complete?"MISSING_DESTINATION":"DESTINATION_NOT_OBSERVED";
    else row.status=g.sha===r.blob&&g.size===r.bytes?"EXACT_AT_ROUTE":"VERSION_DIFFERENCE";
    const group=pathOwners.get(route.path)||[];group.push(row);pathOwners.set(route.path,group);
    if(route.chapter!==null){const key=route.projectId+":"+route.lineId+":"+route.chapter;const a=chapters.get(key)||[];a.push(row);chapters.set(key,a);}
   }
   rows.push(row);
  }
  for(const group of [...pathOwners.values(),...chapters.values()])if(group.length>1)for(const row of group){row.priorStatus=row.priorStatus||row.status;row.status="DESTINATION_OR_CHAPTER_COLLISION";}
  const counts={};for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
  return {authority:"AUDIT_ONLY",coverageComplete:!!complete,rows,counts,status:complete&&rows.length>0&&rows.every(r=>r.status==="EXACT_AT_ROUTE")?"ALL_ROUTED_SOURCE_BYTES_EXACT_IN_SCOPE":"PARTIAL_OR_REVIEW"};
 }
 return {validate,resolve,migration,audit};
}
function runRuleTests(C){
 const A="a".repeat(40),B="b".repeat(40);
 const r={key:"r1",kind:"folder",sourceId:"folder1",parentId:"root",sourceName:"Gemini drafts",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"native_text",reviewed:true,projectId:"p1",lineId:"g120",edition:"parallel",firstChapter:120};
 const c={schema:1,revision:1,rules:[r]},folders={folder1:{name:r.sourceName,parents:["root"],mime:"application/vnd.google-apps.folder"}};
 const f={id:"doc1",name:"121_第一百二十一章",parents:["folder1"],mime:"application/vnd.google-apps.document",version:"7",raw:{readbackVerified:true,blob:A,bytes:10,representation:"NATIVE_TEXT",version:"7"}};
 const p=r.destination+"/121_第一百二十一章_Gemini版.txt",g={path:p,sha:A,size:10},cov={drivePagesComplete:true,gitTreeComplete:true,scopeMatched:true};let tests=[];
 function check(n,x){if(!x)throw Error(n);tests.push(n);}
 const audit=(fs,gs,co=cov)=>C.audit(c,fs,folders,gs,co);
 check("chapter adjacent",C.resolve(c,f,folders).path===p);
 check("future chapter same folder",C.resolve(c,{...f,name:"300_第三百章"},folders).path.startsWith(r.destination+"/300_"));
 check("root unknown",C.resolve(c,{...f,parents:["root"]},folders).status==="UNCLASSIFIED");
 check("folder move",C.resolve(c,f,{folder1:{...folders.folder1,parents:["other"]}}).status==="ROUTE_REVIEW");
 check("ambiguous rules",C.resolve({...c,rules:[r,{...r,key:"r2"}]},f,folders).status==="ROUTE_REVIEW");
 check("first chapter fence",C.resolve(c,{...f,name:"119_舊章"},folders).status==="ROUTE_REVIEW");
 check("shortcut",C.resolve(c,{...f,mime:"application/vnd.google-apps.shortcut"},folders).status==="SHORTCUT_REVIEW");
 check("metadata path injection",C.resolve(c,{...f,name:"../121_章"},folders).status==="METADATA_REVIEW");
 check("route migration hold",C.migration({path:"小說/Test/封存/121.txt"},C.resolve(c,f,folders))==="MIGRATION_REVIEW");
 check("exact route",audit([f],[g]).rows[0].status==="EXACT_AT_ROUTE");
 check("content elsewhere not done",audit([f],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE");
 check("no missing assertion on incomplete",audit([f],[],{...cov,gitTreeComplete:false}).rows[0].status==="DESTINATION_NOT_OBSERVED");
 check("actual missing",audit([f],[]).rows[0].status==="MISSING_DESTINATION");
 check("different bytes",audit([f],[{...g,sha:B}]).rows[0].status==="VERSION_DIFFERENCE");
 check("readback unavailable",audit([{...f,raw:null}],[g]).rows[0].status==="READBACK_REQUIRED");
 check("stale source version",audit([{...f,version:"8"}],[g]).rows[0].status==="VERSION_UNVERIFIED");
 check("connector missing version cannot verify",audit([{...f,version:null}],[{...g,path:"小說/Test/封存/121.txt"}]).rows[0].status==="CONTENT_ELSEWHERE_VERSION_UNVERIFIED");
 check("same chapter two titles",audit([f,{...f,id:"doc2",name:"121_另一版本"}],[g]).counts.DESTINATION_OR_CHAPTER_COLLISION===2);
 check("unknown prevents completion",audit([f,{...f,id:"doc2",parents:["root"]}],[g]).status==="PARTIAL_OR_REVIEW");
 check("partial coverage prevents completion",audit([f],[g],{...cov,drivePagesComplete:false}).status==="PARTIAL_OR_REVIEW");
 check("no publication grant",C.resolve(c,f,folders).authority==="ROUTING_ONLY");
 check("native text extension",p.endsWith(".txt"));
 const exact={...r,key:"r2",kind:"file",sourceId:"doc1",parentId:"folder1",sourceName:f.name,layout:"plain",destination:p};
 check("file exact",C.resolve({...c,rules:[exact]},f,folders).path===p);
 check("file rename holds",C.resolve({...c,rules:[exact]},{...f,name:"other"},folders).status==="ROUTE_REVIEW");
 return tests;
}
var NovelRuleUpgrade=createRuleCore();

function readReviewedRouteTable(io,core,binding,previous){
 if(!binding||typeof binding.fileId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.fileId)||typeof binding.controlFolderId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(binding.controlFolderId)||binding.fileId===binding.controlFolderId)throw Error("ROUTE_BINDING_REQUIRED");
 const privateItem=(m,id)=>m&&m.id===id&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 const version=m=>{const v=m&&m.version;if(typeof v==="number"&&!Number.isSafeInteger(v))throw Error("ROUTE_UNSAFE_VERSION");if(typeof v!=="string"&&typeof v!=="number"||!/^[0-9]+$/.test(String(v)))throw Error("ROUTE_VERSION_REQUIRED");return String(v)};
 function observe(){
  const root=io.meta(binding.controlFolderId),f=io.meta(binding.fileId);
  if(!privateItem(root,binding.controlFolderId)||root.mimeType!=="application/vnd.google-apps.folder"||!privateItem(f,binding.fileId)||f.name!=="NOVEL_RULE_ROUTES.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.controlFolderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576)throw Error("ROUTE_PRIVATE_CONTROL_REQUIRED");
  return {fileVersion:version(f),folderVersion:version(root),size:Number(f.size)};
 }
 const before=observe(),payload=io.read(binding.fileId);
 if(!payload||typeof payload.text!=="string"||payload.bytes!==before.size||typeof payload.digest!=="string"||!/^[a-f0-9]{64}$/.test(payload.digest))throw Error("ROUTE_READBACK_REQUIRED");
 const after=observe();
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error("ROUTE_CHANGED_DURING_READ");
 const table=core.validate(JSON.parse(payload.text));
 const seal={fileId:binding.fileId,controlFolderId:binding.controlFolderId,revision:table.revision,digest:payload.digest};
 if(previous){
  if(previous.fileId!==seal.fileId||previous.controlFolderId!==seal.controlFolderId)throw Error("ROUTE_BINDING_CHANGED_REVIEW");
  if(!Number.isSafeInteger(previous.revision)||!(/^[a-f0-9]{64}$/).test(previous.digest)||table.revision<previous.revision||table.revision===previous.revision&&seal.digest!==previous.digest)throw Error("ROUTE_REVISION_ROLLBACK_OR_REUSE");
 }
 return {table,seal,providerVersion:after.fileVersion,authority:"ROUTING_ONLY"};
}
function runRouteReaderTests(core,read){
 let checks=[];const test=(name,fn)=>{if(!fn())throw Error(name);checks.push(name)};
 const c={schema:1,revision:1,rules:[]},str=JSON.stringify(c),b={fileId:"config",controlFolderId:"control"};
 const root={id:"control",ownedByMe:true,shared:false,trashed:false,mimeType:"application/vnd.google-apps.folder",version:"1"};
 const file={id:"config",ownedByMe:true,shared:false,trashed:false,mimeType:"application/json",version:"1",name:"NOVEL_RULE_ROUTES.json",parents:["control"],size:String(str.length)};
 const digest="a".repeat(64);
 const io={meta:id=>id==="control"?root:file,read:()=>({text:str,bytes:str.length,digest})};
 const first=read(io,core,b);
 const fails=fn=>{try{fn();return false}catch(e){return true}};
 test("valid private control read",()=>first.table.revision===1&&first.authority==="ROUTING_ONLY");
 test("unchanged config",()=>read(io,core,b,first.seal).seal.digest===digest);
 test("shared config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,shared:true}},core,b)));
 test("foreign folder refused",()=>fails(()=>read({...io,meta:id=>id==="control"?{...root,ownedByMe:false}:file},core,b)));
 test("moved config refused",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,parents:["elsewhere"]}},core,b)));
 test("read bytes mismatch",()=>fails(()=>read({...io,read:()=>({text:str,bytes:1,digest})},core,b)));
 test("same revision changed digest",()=>fails(()=>read({...io,read:()=>({text:str,bytes:str.length,digest:"b".repeat(64)})},core,b,first.seal)));
 test("rollback rejected",()=>fails(()=>read(io,core,b,{...first.seal,revision:2})));
 test("changed binding rejected",()=>fails(()=>read(io,core,b,{...first.seal,fileId:"old"})));
 let n=0;test("version race",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:String(++n)}},core,b)));
 const two=JSON.stringify({...c,revision:2});
 test("approved new revision accepted without reinstall",()=>read({...io,read:()=>({text:two,bytes:two.length,digest:"b".repeat(64)})},core,b,first.seal).table.revision===2);
 test("unsafe version rejected",()=>fails(()=>read({...io,meta:id=>id==="control"?root:{...file,version:9007199254740992}},core,b)));
 return checks;
}
if(typeof module!=='undefined')module.exports={createRuleCore,runRuleTests,readReviewedRouteTable,runRouteReaderTests};
