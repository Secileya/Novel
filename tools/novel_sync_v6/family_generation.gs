/* B04: exact family generation verifier, independent of V3.
 * Reads only pinned Git objects. No destination mutation or release authority. */
const V6_FAMILY_ROOT_04="小說/家庭總檔";
const V6_FAMILY_MASTER_04=V6_FAMILY_ROOT_04+"/01_家庭完整角色設定總檔.md";
const V6_FAMILY_VOLUMES_04=V6_FAMILY_ROOT_04+"/05_Gemini_最新版閱讀分卷/";
const V6_FAMILY_INDEX_04="tools/google_drive_mirror/family-source-index.json";
const V6_FAMILY_NAV_04=V6_FAMILY_VOLUMES_04+"00_最新版閱讀導航.md";
const V6_FAMILY_MARKER_04="<!-- GEMINI_LATEST_FAMILY_EXACT_SOURCE_START -->\n";
function v6FamilyPlan04(head,tree,readBytes,codec){
 const check=(x,why)=>{if(!x)throw Error("V6_FAMILY_"+why);},sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 check(sha(head)&&tree?.truncated===false&&Array.isArray(tree.tree)&&tree.tree.length<=100000,"TREE");
 const rows=new Map();for(const e of tree.tree){check(e&&typeof e.path==="string"&&!rows.has(e.path),"DUPLICATE_PATH");rows.set(e.path,e);}
 const entry=(path,limit)=>{const e=rows.get(path);check(e?.type==="blob"&&e.mode==="100644"&&sha(e.sha)&&int(e.size)&&e.size>0&&e.size<=limit,"ENTRY");return e;};
 const read=e=>{const bytes=Array.from(readBytes(e.sha));check(bytes.length===e.size&&codec.gitBlob(bytes)===e.sha,"BLOB_READBACK");return bytes;};
 const decode=bytes=>{const s=codec.decode(bytes);check(typeof s==="string"&&codec.encode(s).length===bytes.length&&codec.gitBlob(codec.encode(s))===codec.gitBlob(bytes),"UTF8");return s;};
 const master=entry(V6_FAMILY_MASTER_04,20*1024*1024),nav=entry(V6_FAMILY_NAV_04,80000),idx=entry(V6_FAMILY_INDEX_04,4*1024*1024),familyTree=rows.get(V6_FAMILY_ROOT_04);
 check(familyTree?.type==="tree"&&sha(familyTree.sha),"FAMILY_TREE");
 const raw=read(master),navBytes=read(nav),navText=decode(navBytes),index=JSON.parse(decode(read(idx)));
 const exact=(regex,s)=>{const found=[...s.matchAll(regex)];check(found.length===1,"NAV_FIELD");return found[0];};
 check(exact(/^- \*\*原始 Git blob SHA：\*\* ([a-f0-9]{40})$/gm,navText)[1]===master.sha,"NAV_MASTER");
 check(Number(exact(/^- 原文 UTF-8 位元組數：\*\*([\d,]+)\*\*$/gm,navText)[1].replace(/,/g,""))===raw.length,"NAV_LENGTH");
 const count=Number(exact(/^- 閱讀分卷數：\*\*(\d+)\*\*；/gm,navText)[1]);check(int(count)&&count>0&&count<=999,"VOLUME_COUNT");
 check(index?.schema===1&&index.repository==="Secileya/Novel"&&index.branch==="main"&&index.sourcePrefix===V6_FAMILY_ROOT_04+"/"&&sha(index.sourceCommit)&&index.sourceTreeSha===familyTree.sha&&Array.isArray(index.files),"INDEX_BINDING");
 const eligible=[...rows.values()].filter(e=>e.type==="blob"&&e.path.startsWith(V6_FAMILY_ROOT_04+"/")&&/\.(md|json|mjs|svg|txt)$/i.test(e.path));
 const indexed=new Map();for(const e of index.files){check(e&&typeof e.path==="string"&&!indexed.has(e.path)&&sha(e.sha)&&int(e.size),"INDEX_ROW");indexed.set(e.path,e);}
 check(eligible.length===indexed.size&&eligible.every(e=>indexed.get(e.path)?.sha===e.sha&&indexed.get(e.path)?.size===e.size),"INDEX_COVERAGE");
 const oldFolder=V6_FAMILY_ROOT_04+"/04_Gemini_01總檔五冊_2026-11-07/",old=[...rows.values()].filter(e=>e.type==="blob"&&e.path.startsWith(oldFolder)&&/^01[A-E]_/.test(e.path.slice(oldFolder.length))).sort((a,b)=>a.path<b.path?-1:1);
 check(JSON.stringify(old.map(e=>e.sha))===JSON.stringify(["345a392bfe344d405156ad0c31529586be063a99","ec95decd6bbbc10da73c6fc836fc9c7f336dd744","2b6afba11ae729bc50de92f61cff7550f5c49643","8bffcd0c4cdc87825f508a37b46d6f2fa41c220f","98e35c3cfc3015cf1b946971bca28d65ea9eeed4"]),"HISTORY_PIN");
 const listed=[...navText.matchAll(/^\| \[(\d{3})\]\(\.\/(01_最新版閱讀分卷_\d{3}\.md)\) \| .* \| ([\d,]+) \| ([\d,]+)–([\d,]+) \| ([a-f0-9]{16}) \|$/gm)];
 check(listed.length===count,"NAV_ROWS");
 const volumeFiles=[...rows.values()].filter(e=>e.type==="blob"&&e.path.startsWith(V6_FAMILY_VOLUMES_04)&&e.path!==V6_FAMILY_NAV_04&&e.path!==V6_FAMILY_VOLUMES_04+"README.md");
 check(volumeFiles.length===count,"VOLUME_SET");
 const summary=[],pieces=[];let offset=0;
 for(let i=0;i<count;i++){
  const a=listed[i],number=String(i+1).padStart(3,"0"),name="01_最新版閱讀分卷_"+number+".md",n=s=>Number(s.replace(/,/g,"")),length=n(a[3]),start=n(a[4]),end=n(a[5]);
  check(a[1]===number&&a[2]===name&&int(length)&&length>0&&length<=72000&&start===offset&&end===start+length&&end<=raw.length,"NAV_RANGE");
  const e=entry(V6_FAMILY_VOLUMES_04+name,80000),bytes=read(e),text=decode(bytes),marker=text.indexOf(V6_FAMILY_MARKER_04);
  check(marker>=0,"MARKER");const header=text.slice(0,marker),part=codec.encode(text.slice(marker+V6_FAMILY_MARKER_04.length)),slice=raw.slice(start,end);
  check(header.startsWith("# 家庭《01》最新版閱讀分卷 "+number+" / "+String(count).padStart(3,"0")+"\n"),"VOLUME_HEADER");
  check(header.includes("> **原檔 Git blob SHA：** "+master.sha+"\n")&&header.includes("> **原文 UTF-8 位元組區間：** ["+start+", "+end+") / "+raw.length+"\n"),"VOLUME_MASTER_RANGE");
  const digest=codec.sha256(part),sliceDigest=codec.sha256(slice);check(hex(digest)&&part.length===length&&digest===sliceDigest&&digest.slice(0,16)===a[6],"VOLUME_CONTENT");
  pieces.push({sourcePath:e.path,blob:e.sha,bytes:e.size,sha256:codec.sha256(bytes)});
  summary.push({number:i+1,start,end,sha256:digest});offset=end;
 }
 check(offset===raw.length,"MASTER_COVERAGE");
 const readme=entry(V6_FAMILY_VOLUMES_04+"README.md",80000),readmeBytes=read(readme);
 const files=[{sourcePath:master.path,blob:master.sha,bytes:master.size,sha256:codec.sha256(raw)},...pieces,{sourcePath:readme.path,blob:readme.sha,bytes:readme.size,sha256:codec.sha256(readmeBytes)},{sourcePath:nav.path,blob:nav.sha,bytes:nav.size,sha256:codec.sha256(navBytes)}];
 check(files.every(f=>hex(f.sha256)),"DIGEST");
 const generation=v6FamilyGenerationDigest04(files,codec);check(hex(generation),"GENERATION");
 return {status:"FAMILY_GIT_GENERATION_VERIFIED",head,tree:tree.sha,familyTree:familyTree.sha,masterBlob:master.sha,masterBytes:raw.length,volumeCount:count,indexBlob:idx.sha,indexedFiles:indexed.size,historicalVolumes:old.length,generation,files,coverage:summary,destinationVerified:false,releaseAuthorized:false};
}
function v6FamilyGasCodec04(){
 const hash=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return {encode:s=>Utilities.newBlob(s,"text/plain").getBytes(),decode:bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8"),gitBlob:nsSha_,sha256:hash};
}
function novelV6FamilyGenerationProbe04(){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||novelV5ActiveBudget_)throw Error("V6_FAMILY_PROBE_CONFIG");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_FAMILY_PROBE_RETRY"),t=>p.setProperty("NOVEL_V6_FAMILY_PROBE_RETRY",String(t)),{ms:75000,fetch:100,drive:0,blob:0},v6SharedBudget64(p));
 novelV5ActiveBudget_=budget;
 try{
  const h=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+h);if(c.sha!==h)throw Error("V6_FAMILY_COMMIT");
  const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(tree.sha!==c.tree.sha)throw Error("V6_FAMILY_TREE_ID");
  const plan=v6FamilyPlan04(h,tree,nsGitBytes_,v6FamilyGasCodec04());
  if(nsGh_("/git/ref/heads/main").object.sha!==h)return {status:"FAMILY_SOURCE_ADVANCED",overall:"PARTIAL"};
  return {...plan,overall:"PARTIAL"};
 }finally{novelV5ActiveBudget_=null;}
}
function testV6FamilyPlan04(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}};
 // Deterministic synthetic codec only for mutation regression. Real crypto
 // and the real 29-volume Git source are tested in the separate Node CI job.
 const encode=s=>Array.from(s,c=>c.charCodeAt(0)),decode=b=>String.fromCharCode(...b),digest=(b,n)=>{let a=2166136261;for(const v of b){a=Math.imul(a^v,16777619)>>>0;}return a.toString(16).padStart(8,"0").repeat(n/8);},codec={encode,decode,gitBlob:b=>digest(b,40),sha256:b=>digest(b,64)};
 function fixture(){
  const entries=[],bytes=new Map(),familyTree="a".repeat(40),head="b".repeat(40),put=(path,text)=>{const b=encode(text),e={path,type:"blob",mode:"100644",sha:codec.gitBlob(b),size:b.length};entries.push(e);bytes.set(e.sha,b);return e;};
  entries.push({path:V6_FAMILY_ROOT_04,type:"tree",sha:familyTree});
  const master=put(V6_FAMILY_MASTER_04,"abcdef"),parts=["abc","def"];
  const old=["345a392bfe344d405156ad0c31529586be063a99","ec95decd6bbbc10da73c6fc836fc9c7f336dd744","2b6afba11ae729bc50de92f61cff7550f5c49643","8bffcd0c4cdc87825f508a37b46d6f2fa41c220f","98e35c3cfc3015cf1b946971bca28d65ea9eeed4"];
  old.forEach((sha,i)=>entries.push({path:V6_FAMILY_ROOT_04+"/04_Gemini_01總檔五冊_2026-11-07/01"+String.fromCharCode(65+i)+"_old.md",type:"blob",mode:"100644",sha,size:1}));
  let nav="- **原始 Git blob SHA：** "+master.sha+"\n- 原文 UTF-8 位元組數：**6**\n- 閱讀分卷數：**2**；\n";
  parts.forEach((text,i)=>{const no=String(i+1).padStart(3,"0"),name="01_最新版閱讀分卷_"+no+".md",start=i*3,end=start+3;put(V6_FAMILY_VOLUMES_04+name,"# 家庭《01》最新版閱讀分卷 "+no+" / 002\n> **原檔 Git blob SHA：** "+master.sha+"\n> **原文 UTF-8 位元組區間：** ["+start+", "+end+") / 6\n"+V6_FAMILY_MARKER_04+text);nav+="| ["+no+"](./"+name+") | chapter | 3 | "+start+"–"+end+" | "+codec.sha256(encode(text)).slice(0,16)+" |\n";});
  put(V6_FAMILY_VOLUMES_04+"README.md","readme");put(V6_FAMILY_NAV_04,nav);
  function index(){const old=entries.findIndex(e=>e.path===V6_FAMILY_INDEX_04);if(old>=0)entries.splice(old,1);put(V6_FAMILY_INDEX_04,JSON.stringify({schema:1,repository:"Secileya/Novel",branch:"main",sourcePrefix:V6_FAMILY_ROOT_04+"/",sourceCommit:head,sourceTreeSha:familyTree,files:entries.filter(e=>e.type==="blob").map(e=>({path:e.path,sha:e.sha,size:e.size}))}));}
  index();
  const replace=(path,text)=>{entries.splice(entries.findIndex(e=>e.path===path),1);put(path,text);index();};
  const read=sha=>bytes.get(sha),run=()=>v6FamilyPlan04(head,{sha:"c".repeat(40),truncated:false,tree:entries},read,codec);
  return {entries,bytes,master,replace,read,run,index,head};
 }
 let f=fixture(),p=f.run();
 ok("exact full source and generation validated",p.volumeCount===2&&p.masterBytes===6&&p.files.length===5&&p.historicalVolumes===5&&!p.destinationVerified&&!p.releaseAuthorized&&p.files.at(-1).sourcePath===V6_FAMILY_NAV_04);
 ok("generation deterministic",f.run().generation===p.generation);
 const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
 ok("persisted canonical key order preserves generation",v6FamilyPlanStored04(JSON.parse(JSON.stringify(sorted(p))),{truncated:false,tree:f.entries},codec));
 f=fixture();f.entries.push(f.entries[0]);ok("duplicate tree path refused",fail(f.run));
 f=fixture();f.entries.splice(f.entries.findIndex(e=>e.path.endsWith("_002.md")),1);f.index();ok("missing volume refused",fail(f.run));
 f=fixture();let e=f.entries.find(e=>e.path.endsWith("_002.md"));f.replace(e.path,decode(f.read(e.sha)).replace(/def$/,"XYZ"));ok("changed payload with matching index still refused",fail(f.run));
 f=fixture();e=f.entries.find(e=>e.path===V6_FAMILY_NAV_04);f.replace(e.path,decode(f.read(e.sha)).replace("3–6","4–6"));ok("range gap refused",fail(f.run));
 f=fixture();e=f.entries.find(e=>e.path.endsWith("_001.md"));f.replace(e.path,decode(f.read(e.sha)).replace(f.master.sha,"d".repeat(40)));ok("mixed master generation refused",fail(f.run));
 f=fixture();f.entries.find(e=>e.path.includes("01A_old")).sha="d".repeat(40);f.index();ok("historical volume modification refused",fail(f.run));
 f=fixture();f.entries.find(e=>e.path===V6_FAMILY_ROOT_04).sha="d".repeat(40);ok("stale source index refused",fail(f.run));
 f=fixture();e=f.entries.find(e=>e.path.endsWith("_001.md"));e.mode="120000";ok("symlink refused",fail(f.run));
 f=fixture();e=f.entries.find(e=>e.path===V6_FAMILY_NAV_04);f.bytes.set(e.sha,encode("wrong"));ok("provider wrong bytes refused",fail(f.run));
 return out;
}

/* B04 private immutable generation. Copy source bytes, navigation last.
 * Ordinary original mirror jobs never claim these alternate paths. */
function v6FamilyFileTarget04(generation,sourcePath){
 if(!/^[a-f0-9]{64}$/.test(generation||"")||typeof sourcePath!=="string")return null;
 const name=sourcePath.split("/").pop();
 if(sourcePath!==V6_FAMILY_MASTER_04&&!(sourcePath===V6_FAMILY_VOLUMES_04+name&&/^(?:01_最新版閱讀分卷_\d{3}\.md|00_最新版閱讀導航\.md|README\.md)$/.test(name)))return null;
 return V6_FAMILY_VOLUMES_04+"V6_代際_"+generation+"/"+name;
}
function v6FamilyGenerationDigest04(files,codec){return codec.sha256(codec.encode(JSON.stringify(files.map(f=>[f.sourcePath,f.blob,f.bytes,f.sha256]))));}
function v6FamilyPlanStored04(p,tree,codec){
 if(!p||p.status!=="FAMILY_GIT_GENERATION_VERIFIED"||!Array.isArray(p.files)||!Number.isSafeInteger(p.volumeCount)||p.volumeCount<1||p.volumeCount>999||p.files.length!==p.volumeCount+3||tree?.truncated!==false||!Array.isArray(tree.tree))return false;
 const m=new Map(tree.tree.map(e=>[e.path,e]));if(m.size!==tree.tree.length||m.get(V6_FAMILY_ROOT_04)?.sha!==p.familyTree||m.get(V6_FAMILY_INDEX_04)?.sha!==p.indexBlob)return false;
 const expected=[V6_FAMILY_MASTER_04,...Array.from({length:p.volumeCount},(_,i)=>V6_FAMILY_VOLUMES_04+"01_最新版閱讀分卷_"+String(i+1).padStart(3,"0")+".md"),V6_FAMILY_VOLUMES_04+"README.md",V6_FAMILY_NAV_04];
 return p.files.every((f,i)=>{const e=m.get(f.sourcePath);return f.sourcePath===expected[i]&&e?.type==="blob"&&e.mode==="100644"&&e.sha===f.blob&&e.size===f.bytes&&/^[a-f0-9]{64}$/.test(f.sha256)&&!!v6FamilyFileTarget04(p.generation,f.sourcePath);})&&p.files[0].blob===p.masterBlob&&p.files[0].bytes===p.masterBytes&&v6FamilyGenerationDigest04(p.files,codec)===p.generation;
}
function v6FamilyGrant04(plan,row,head){
 const path=v6FamilyFileTarget04(plan.generation,row.sourcePath);if(!path)throw Error("V6_FAMILY_TARGET");
 return {privateMirrorApproved:true,familyGenerationApproved:true,generation:plan.generation,path,sourcePath:row.sourcePath,blob:row.blob,sha256:row.sha256,bytes:row.bytes,mime:"text/markdown",commit:head};
}
function v6FamilyScopeApproved04(cfg,table){
 return !!(cfg?.isolated===true&&cfg.familyGenerationApproved04===true&&Array.isArray(table?.autoMirror)&&table.autoMirror.filter(x=>x?.prefix===V6_FAMILY_ROOT_04&&x.privateMirrorApproved===true&&Array.isArray(x.extensions)&&x.extensions.includes("md")).length===1);
}
function v6FamilyReceiptMatches04(g,r){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 return !!(r&&r.kind==="FAMILY_GENERATION_FILE"&&r.generation===g.generation&&r.path===g.path&&r.sourcePath===g.sourcePath&&r.blob===g.blob&&r.sha256===g.sha256&&r.bytes===g.bytes&&r.mime===g.mime&&id(r.id)&&id(r.parentId)&&/^[0-9]{1,40}$/.test(r.version||"")&&/^[a-f0-9]{64}$/.test(r.intentKey||"")&&r.destinationReadbackVerified===true&&r.destinationLocationVerified===true);
}
function v6FamilyNext04(plan,head,receipts){
 if(!Array.isArray(receipts)||receipts.length!==plan.files.length)throw Error("V6_FAMILY_RECEIPTS");
 const grants=plan.files.map(f=>v6FamilyGrant04(plan,f,head)),seen=new Set();let missing=-1;
 for(let i=0;i<grants.length;i++){const r=receipts[i];if(!r){if(missing<0)missing=i;continue;}if(missing>=0||!v6FamilyReceiptMatches04(grants[i],r)||seen.has(r.id))throw Error("V6_FAMILY_RECEIPT_SEQUENCE");seen.add(r.id);}
 return {grants,next:missing<0?grants.length:missing,verifyBeforeNavigation:missing===grants.length-1,allPlaced:missing<0};
}
function v6FamilyCapacity04(plan,next,quota,margin=128*1024*1024){
 const num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
 if(!plan||!Array.isArray(plan.files)||!Number.isSafeInteger(next)||next<0||next>plan.files.length||margin!==128*1024*1024||plan.files.some(x=>!Number.isSafeInteger(x.bytes)||x.bytes<1))throw Error("V6_FAMILY_CAPACITY_INPUT");
 const remainingBytes=plan.files.slice(next).reduce((a,x)=>a+x.bytes,0),overhead=Math.max(8*1024*1024,Math.ceil(remainingBytes*.25)),plannedBytes=remainingBytes+margin+overhead;
 if(!Number.isSafeInteger(plannedBytes))throw Error("V6_FAMILY_CAPACITY_SIZE");
 const limit=num(quota?.limit),usage=num(quota?.usage),freeBytes=limit!==null&&usage!==null&&limit>=usage?limit-usage:null;
 return {status:freeBytes===null?"FAMILY_CAPACITY_UNKNOWN_REVIEW":freeBytes<plannedBytes?"FAMILY_CAPACITY_REVIEW":"FAMILY_CAPACITY_SUFFICIENT",remainingBytes,remainingFiles:plan.files.length-next,reserveBytes:margin+overhead,plannedBytes,freeBytes,overall:"PARTIAL",releaseAuthorized:false};
}
function testV6FamilyCapacity04(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},p={files:[{bytes:1000},{bytes:2000},{bytes:3000}]},margin=128*1024*1024,base=margin+8*1024*1024;
 const run=(n,q)=>v6FamilyCapacity04(p,n,q);
 ok("first generation capacity includes all remaining files and reserve",run(0,{limit:String(base+6000),usage:"0"}).status==="FAMILY_CAPACITY_SUFFICIENT");
 ok("one byte insufficient blocks generation",run(0,{limit:String(base+5999),usage:"0"}).status==="FAMILY_CAPACITY_REVIEW");
 ok("restart counts only not-yet-receipted files and never refunds previous storage",run(1,{limit:String(base+7000),usage:"2000"}).status==="FAMILY_CAPACITY_SUFFICIENT"&&run(1,{limit:String(base+7000),usage:"2001"}).status==="FAMILY_CAPACITY_REVIEW");
 ok("unknown and invalid storage quota fail closed",run(0,{}).status==="FAMILY_CAPACITY_UNKNOWN_REVIEW"&&run(0,{limit:"1",usage:"2"}).status==="FAMILY_CAPACITY_UNKNOWN_REVIEW");
 ok("completed generation does not claim release",!run(3,{limit:String(base),usage:"0"}).releaseAuthorized);
 return t;
}
function novelV6FamilyGenerationLane04_(cfg,budget,atomic,journal){
 const p=PropertiesService.getScriptProperties(),b=cfg.bindings,raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),active=p.getProperty(V6_PRIVATE_CONTROL_ACTIVE),codec=v6FamilyGasCodec04(),same=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y);
 const out=(status,extra={})=>({status,overall:"PARTIAL",releaseAuthorized:false,...extra});
 if(!same(JSON.parse(raw||"null"),cfg)||!active||!cfg.familyGenerationApproved04)return out("FAMILY_APPROVAL_REQUIRED");
 const current=()=>p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&p.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===active;
 const readControl=()=>{if(!current()||!journal.isHeld())return null;const t=novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,journal.isHeld);return v6FamilyScopeApproved04(cfg,t)?t:null;};
 const table=journal.lock(readControl);if(!table)return out("FAMILY_APPROVAL_REQUIRED");
 const head=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+head);if(c.sha!==head)throw Error("V6_FAMILY_COMMIT");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(tree.sha!==c.tree.sha||tree.truncated!==false)throw Error("V6_FAMILY_TREE");
 const treeRow=tree.tree.find(e=>e.path===V6_FAMILY_ROOT_04),indexRow=tree.tree.find(e=>e.path===V6_FAMILY_INDEX_04);
 if(!treeRow||!indexRow)return out("FAMILY_SOURCE_REVIEW");
 const sourceCurrent=()=>current()&&nsGh_("/git/ref/heads/main").object.sha===head;
 let plan=journal.lock(()=>journal.getFamilyPlan04(treeRow.sha,indexRow.sha));
 if(!plan){
  plan=v6FamilyPlan04(head,tree,nsGitBytes_,codec);
  if(!sourceCurrent())return out("FAMILY_SOURCE_ADVANCED");
  journal.lock(()=>{const t=readControl();if(!t||t.digest!==table.digest||!sourceCurrent())throw Error("V6_FAMILY_INPUT_CHANGED");journal.recordFamilyPlan04(plan);});
  return out("FAMILY_PLAN_RECORDED",{volumeCount:plan.volumeCount,plannedFiles:plan.files.length,destinationVerified:false});
 }
 if(!v6FamilyPlanStored04(plan,tree,codec))return out("FAMILY_PLAN_REVIEW");
 const receipts=journal.lock(()=>journal.getFamilyReceipts04(plan)),next=v6FamilyNext04(plan,head,receipts);
 const git=novelV6PinnedGitFromV3_(b.git.maxBytes,budget),grants=new Map(next.grants.map(g=>[g.path,g]));
 const control={read:path=>{const t=readControl();return t&&t.digest===table.digest&&sourceCurrent()?grants.get(path)||null:null;}};
 const io=novelV6DrivePlacementIO_(b.placement,control,journal,budget,git);
 if(next.allPlaced){
  const proof=io.verifyFamilySet04(next.grants,receipts,sourceCurrent);
  if(!proof)return out("FAMILY_DESTINATION_REVIEW",{volumeCount:plan.volumeCount,verifiedFiles:receipts.length,destinationVerified:false});
  const witness={schema:1,generation:plan.generation,head,masterBlob:plan.masterBlob,masterBytes:plan.masterBytes,volumeCount:plan.volumeCount,files:receipts.length,folderId:proof.parentId,navigationId:receipts.at(-1).id,observedAt:Date.now(),historicalOnly:true};
  journal.lock(()=>{const t=readControl();if(!t||t.digest!==table.digest||!sourceCurrent())throw Error("V6_FAMILY_INPUT_CHANGED");const key="NOVEL_V6_FAMILY_LATEST_04",text=JSON.stringify(witness);p.setProperty(key,text);if(p.getProperty(key)!==text)throw Error("V6_FAMILY_LATEST_READBACK");});
  return out("FAMILY_GENERATION_READBACK_VERIFIED",{volumeCount:plan.volumeCount,verifiedFiles:receipts.length,destinationVerified:true});
 }
 const quota=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota,capacity=v6FamilyCapacity04(plan,next.next,quota,cfg.privatePreservationMarginBytes);
 if(!sourceCurrent())return out("FAMILY_SOURCE_ADVANCED");
 if(capacity.status!=="FAMILY_CAPACITY_SUFFICIENT")return out(capacity.status,{remainingBytes:capacity.remainingBytes,remainingFiles:capacity.remainingFiles,destinationVerified:false});
 if(next.verifyBeforeNavigation&&!io.verifyFamilySet04(next.grants.slice(0,-1),receipts.slice(0,-1),sourceCurrent,next.grants.at(-1)))return out("FAMILY_PRE_NAVIGATION_REVIEW",{destinationVerified:false});
 const g=next.grants[next.next],bytes=nsGitBytes_(g.blob);
 if(bytes.length!==g.bytes||codec.sha256(bytes)!==g.sha256||!sourceCurrent())return out("FAMILY_SOURCE_ADVANCED");
 const r=io.placeFamily04(g,bytes,sourceCurrent);
 if(r.status==="FAMILY_FILE_VERIFIED"){
  journal.lock(()=>{const t=readControl();if(!t||t.digest!==table.digest||!sourceCurrent())throw Error("V6_FAMILY_INPUT_CHANGED");journal.recordFamilyReceipt04(g,r.receipt);});
  return out("FAMILY_FILE_RECORDED",{volumeCount:plan.volumeCount,verifiedFiles:next.next+1,plannedFiles:plan.files.length,destinationVerified:false});
 }
 return out(r.status,{volumeCount:plan.volumeCount,verifiedFiles:next.next,plannedFiles:plan.files.length,destinationVerified:false});
}
function novelV6FamilyGenerationLatest04(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true)return {status:"FAMILY_CONFIG_REQUIRED",overall:"PARTIAL"};
 const r=JSON.parse(p.getProperty("NOVEL_V6_FAMILY_LATEST_04")||"null");
 return {status:r?"FAMILY_LAST_VERIFIED_GENERATION":"FAMILY_MIRROR_PENDING",overall:"PARTIAL",freshCurrentVerified:false,releaseAuthorized:false,witness:r};
}
function testV6FamilyPlacementPlan04(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),B="b".repeat(40),head="c".repeat(40);
 const plan={generation:H,files:[V6_FAMILY_MASTER_04,V6_FAMILY_VOLUMES_04+"01_最新版閱讀分卷_001.md",V6_FAMILY_VOLUMES_04+"README.md",V6_FAMILY_NAV_04].map(sourcePath=>({sourcePath,blob:B,sha256:H,bytes:2}))};
 const gs=plan.files.map(f=>v6FamilyGrant04(plan,f,head)),rs=gs.map((g,i)=>({kind:"FAMILY_GENERATION_FILE",intentKey:H,generation:g.generation,path:g.path,sourcePath:g.sourcePath,blob:g.blob,sha256:g.sha256,bytes:g.bytes,mime:g.mime,id:"file"+i,parentId:"folder",version:"1",destinationReadbackVerified:true,destinationLocationVerified:true}));
 ok("distinct exact source and generation paths",gs.every(g=>g.path!==g.sourcePath&&g.path.includes("/V6_代際_"+H+"/")));
 ok("deny unrelated and historical files",!v6FamilyFileTarget04(H,V6_FAMILY_ROOT_04+"/04_歷史.md")&&!v6FamilyFileTarget04(H,"小說/P/README.md")&&!v6FamilyFileTarget04("../bad",V6_FAMILY_MASTER_04));
 ok("first missing source drives ordered work",v6FamilyNext04(plan,head,[rs[0],null,null,null]).next===1);
 ok("navigation requires complete predecessor witness",v6FamilyNext04(plan,head,[...rs.slice(0,-1),null]).verifyBeforeNavigation);
 ok("complete never inferred from count alone",v6FamilyNext04(plan,head,rs).allPlaced&&fail(()=>v6FamilyNext04(plan,head,[rs[0],null,rs[2],rs[3]])));
 ok("wrong target or byte witness denied",fail(()=>v6FamilyNext04(plan,head,[{...rs[0],sha256:"f".repeat(64)},null,null,null]))&&fail(()=>v6FamilyNext04(plan,head,[{...rs[0],destinationLocationVerified:false},null,null,null])));
 ok("duplicate physical target id denied",fail(()=>v6FamilyNext04(plan,head,[rs[0],{...rs[1],id:rs[0].id},null,null])));
 const cfg={isolated:true,familyGenerationApproved04:true},table={autoMirror:[{prefix:V6_FAMILY_ROOT_04,privateMirrorApproved:true,extensions:["md"]}]};
 ok("explicit family scope only",v6FamilyScopeApproved04(cfg,table)&&!v6FamilyScopeApproved04(cfg,{autoMirror:[{prefix:"小說",privateMirrorApproved:true,extensions:["md"]}]})&&!v6FamilyScopeApproved04({...cfg,familyGenerationApproved04:false},table));
 return out;
}



/* Canonical workspace family generation. A separately approved W6 operation
 * may create only immutable derived files under 05/V6_代際_<generation>.
 * Never copy a legacy mirror, create the author master at its canonical path,
 * change the source Git tree, or issue a release grant. */
function v6WorkspaceFamilyTargetValid(S,digest,target,readGrant,phaseGrant,root){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),{seal,...body}=target||{};
 return !!target&&Object.keys(body).sort().join(",")==="binding,familyTree,generation,head,indexBlob,kind,ownerApproved,policyPin,readScopeSeal,ref,repository,rootId,schema,writerId"&&target.schema===1&&target.kind==="WORKSPACE_FAMILY_DERIVED_GENERATION_V1"&&target.ownerApproved===true&&target.repository==="Secileya/Novel"&&target.ref==="main"&&
 id(target.writerId)&&id(target.rootId)&&[target.binding,target.policyPin,target.readScopeSeal,target.generation,seal].every(H)&&[target.head,target.familyTree,target.indexBlob].every(G)&&seal===digest(C(body))&&target.rootId===root?.writeRootId&&target.binding===readGrant?.binding&&target.writerId===readGrant?.writerId&&target.readScopeSeal===readGrant?.seal&&
 phaseGrant?.phase==="PRODUCTION_READING"&&phaseGrant?.operationSeal===seal&&phaseGrant.scopeSeal===readGrant.seal&&phaseGrant.binding===target.binding&&phaseGrant.policyPin===target.policyPin&&phaseGrant.workspaceRootId===target.rootId&&phaseGrant.writerId===target.writerId;
}
function v6WorkspaceFamilyTreeMatchesTarget(tree,target){
 if(tree?.truncated!==false||!Array.isArray(tree.tree)||!target)return false;
 const roots=tree.tree.filter(e=>e.path===V6_FAMILY_ROOT_04),indexes=tree.tree.filter(e=>e.path===V6_FAMILY_INDEX_04);
 return roots.length===1&&indexes.length===1&&roots[0].type==="tree"&&indexes[0].type==="blob"&&roots[0].sha===target.familyTree&&indexes[0].sha===target.indexBlob;
}
function runV6WorkspaceFamilyGenerationStep(S,io,target){
 const C=S.canonical,out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,releaseAuthorized:false,fullMergeVerified:false,destinationVerified:false,...extra});
 // The approved target remains immutable. A separate execution head
 // may be selected by the phase adapter only after independent approval
 // of that current head and exact family subtree/index identity.
 const head=io.executionHead??target.head;
 if(!/^[a-f0-9]{40}$/.test(head||"")||!io.current()||!io.phaseApproved()||io.head()!==head)return out("WORKSPACE_FAMILY_PHASE_REQUIRED");
 const tree=io.tree(head);
 if(!v6WorkspaceFamilyTreeMatchesTarget(tree,target))return out("WORKSPACE_FAMILY_SOURCE_REVIEW");
 const guard=()=>io.current()===true&&io.head()===head;
 const j=io.journal,store=fn=>j.lock(()=>{if(!guard())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return fn();});
 let plan=store(()=>j.getFamilyPlan04(target.familyTree,target.indexBlob));
 const valid=p=>p?.generation===target.generation&&v6FamilyPlanStored04(p,tree,io.codec);
 if(!plan){
  plan=v6FamilyPlan04(head,tree,io.readBytes,io.codec);
  if(!valid(plan)||!guard())return out("WORKSPACE_FAMILY_TARGET_REVIEW");
  store(()=>j.recordFamilyPlan04(plan));
  return out("WORKSPACE_FAMILY_PLAN_RECORDED",{volumeCount:plan.volumeCount,plannedFiles:plan.files.length});
 }
 if(!valid(plan))return out("WORKSPACE_FAMILY_PLAN_REVIEW");
 if(plan.files.some(f=>f.bytes>io.maxBytes))return out("WORKSPACE_FAMILY_FILE_CAPACITY_REVIEW");
 const receipts=store(()=>j.getFamilyReceipts04(plan)),next=v6FamilyNext04(plan,head,receipts),adapter=io.adapter(next.grants,guard);
 if(next.allPlaced){
  const proof=adapter.verifyFamilySet04(next.grants,receipts,guard);
  if(!proof||!guard())return out("WORKSPACE_FAMILY_DESTINATION_REVIEW");
  const witness={schema:1,kind:"WORKSPACE_FAMILY_DERIVED_READBACK_V1",targetSeal:target.seal,generation:plan.generation,head,...(head!==target.head?{approvedTargetHead:target.head}:{}),masterBlob:plan.masterBlob,masterBytes:plan.masterBytes,volumeCount:plan.volumeCount,files:receipts.length,folderId:proof.parentId,navigationId:receipts.at(-1).id,observedAt:io.now(),sourceWrites:0,fullMergeVerified:false,independentAiRetrievalVerified:false};
  store(()=>io.recordWitness(witness));
  return out("WORKSPACE_FAMILY_DERIVED_GENERATION_READBACK_VERIFIED",{destinationVerified:true,volumeCount:plan.volumeCount,verifiedFiles:receipts.length,independentAiRetrievalVerified:false});
 }
 const cap=v6FamilyCapacity04(plan,next.next,io.quota(),io.margin);
 if(cap.status!=="FAMILY_CAPACITY_SUFFICIENT")return out(cap.status,{remainingFiles:cap.remainingFiles});
 if(next.verifyBeforeNavigation&&!adapter.verifyFamilySet04(next.grants.slice(0,-1),receipts.slice(0,-1),guard,next.grants.at(-1)))return out("WORKSPACE_FAMILY_PRE_NAVIGATION_REVIEW");
 const g=next.grants[next.next],bytes=io.readBytes(g.blob);
 if(bytes.length!==g.bytes||io.codec.sha256(bytes)!==g.sha256||io.codec.gitBlob(bytes)!==g.blob||!guard())return out("WORKSPACE_FAMILY_SOURCE_ADVANCED");
 const result=adapter.placeFamily04(g,bytes,guard);
 if(result.status==="FAMILY_FILE_VERIFIED"){
  store(()=>j.recordFamilyReceipt04(g,result.receipt));
  return out("WORKSPACE_FAMILY_FILE_RECORDED",{volumeCount:plan.volumeCount,verifiedFiles:next.next+1,plannedFiles:plan.files.length});
 }
 return out(result.status,{volumeCount:plan.volumeCount,verifiedFiles:next.next,plannedFiles:plan.files.length});
}
// Internal only. No trigger or public owner entrypoint; independent W4/W5
// evidence inspectors and a real owner phase grant must already be present.
function novelV6WorkspaceFamilyGenerationStep_(observer){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_GITHUB_TOKEN","NOVEL_V6_WORKSPACE_W6_FAMILY_TARGET","NOVEL_V6_WORKSPACE_W6_FAMILY_GRANT","NOVEL_V6_WORKSPACE_W6_FAMILY_EVIDENCE","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX","NOVEL_V6_WORKSPACE_PREACTIVATION_PHASE"],raw=keys.map(k=>p.getProperty(k)),writer=ScriptApp.getScriptId(),phase="PRODUCTION_READING",out=status=>({status,overall:"PARTIAL",sourceWrites:0,releaseAuthorized:false,destinationVerified:false,fullMergeVerified:false});
 if(!v6WorkspaceObserverContractPresent(observer,true)||novelV5ActiveBudget_)return out("WORKSPACE_FAMILY_OBSERVER_REQUIRED");
 try{
  const [cfg,inv,readGrant,policy]=raw.slice(0,4).map(x=>JSON.parse(x||"null")),target=JSON.parse(raw[5]||"null"),grant=JSON.parse(raw[6]||"null"),root=readGrant?.workspaceRoot,t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement,g=cfg?.bindings?.git,C=S.canonical,codec=v6FamilyGasCodec04(),digest=s=>codec.sha256(codec.encode(s)),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
  const control=()=>observer.runtimeCurrent()===true&&keys.every((k,i)=>p.getProperty(k)===raw[i])&&novelV6WorkspaceLocalPauseCurrent_(p);
  if(!cfg||!inv||!root||!t||!z||!g||!raw[4]||!raw[7]||!raw[8]||!raw[9]||raw[10]!==phase||!control()||!v6WorkspacePreactivationReadingConfig(cfg,{mode:"UNIFIED_WORKSPACE_PREACTIVATION_READING_V1",writerId:writer,current:control}))return out("WORKSPACE_FAMILY_SETUP_REQUIRED");
  const excluded=v6RuntimeExcludedIds(cfg.bindings,inv,p),policyPin=digest(C(["WORKSPACE_PAIR_POLICY_V1",readGrant.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},[...new Set(excluded)].sort()]));
  if(!v6WorkspaceQueueReadGrant(S,digest,writer,{binding:readGrant.binding,workspaceRoot:root},readGrant)||!v6WorkspaceFamilyTargetValid(S,digest,target,readGrant,grant,root)||target.writerId!==writer||target.policyPin!==policyPin||t.writerId!==writer||z.writerId!==writer||t.rootId!==root.myDriveId||z.rootId!==root.myDriveId||z.mirrorId===root.writeRootId||[root.myDriveId,root.workspaceId,root.writeRootId,t.folderId,t.journalFolderId,z.journalFolderId].some(x=>!id(x))||new Set([root.myDriveId,root.workspaceId,root.writeRootId,t.folderId,t.journalFolderId,z.journalFolderId]).size!==6||![t.maxBytes,z.maxBytes,g.maxBytes].every(x=>Number.isSafeInteger(x)&&x>0))return out("WORKSPACE_FAMILY_SCOPE_REQUIRED");
  if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==root.workspaceId||policy.writeRootId&&policy.writeRootId!==root.writeRootId))return out("WORKSPACE_FAMILY_SCOPE_REQUIRED");
  const maxBytes=Math.min(20*1024*1024,z.maxBytes,g.maxBytes),retry="NOVEL_V6_WORKSPACE_W6_FAMILY_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:280,drive:260,blob:180},v6SharedBudget64(p));
  const head=()=>{const v=nsGh_("/git/ref/heads/main");if(v?.ref!=="refs/heads/main"||v.object?.type!=="commit"||!/^[a-f0-9]{40}$/.test(v.object.sha||""))throw Error("WORKSPACE_FAMILY_HEAD");return v.object.sha;};
  const current=()=>control()&&Date.now()<grant.expiresAt,privateBinding={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,journalFolderId:t.journalFolderId,maxBytes:Math.min(4*1024*1024,t.maxBytes,z.maxBytes,g.maxBytes)};
  let executionHead=null,executionTree=null;
  function check(held){
   if(!held()||!current()||!executionHead||head()!==executionHead||!v6WorkspaceFamilyTreeMatchesTarget(executionTree,target))return false;
   const priv=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget);
   if(!priv.checkBinding(privateBinding)||!priv.checkBinding({...privateBinding,folderId:z.journalFolderId}))return false;
   const a=novelV6WorkspacePhaseAuthority_(privateBinding,budget,{...observer,held,runtimeCurrent:current,head},phase,"FAMILY_GENERATION");
   return v6WorkspacePhaseCurrent(S,a,phase,{writerId:writer,binding:target.binding,policyPin:target.policyPin,scopeSeal:target.readScopeSeal,operationSeal:target.seal,workspaceRootId:target.rootId,head:executionHead})&&current()&&head()===executionHead;
  }
  novelV5ActiveBudget_=budget;
  try{
   // Pin the live commit once per bounded turn. Do not change the owner
   // target or its operation seal. A different family generation needs a
   // new target/grant; unrelated author/index updates do not.
   executionHead=head();const c=nsGh_("/git/commits/"+executionHead),v=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");
   if(c.sha!==executionHead||v.sha!==c.tree.sha||!v6WorkspaceFamilyTreeMatchesTarget(v,target)||head()!==executionHead||!current())return out("WORKSPACE_FAMILY_SOURCE_REVIEW");
   executionTree=v;
   const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("WORKSPACE_FAMILY_BUSY");let held=true,approved=false;
   try{approved=check(()=>held);}finally{held=false;l.releaseLock();}
   if(!approved)return out("WORKSPACE_FAMILY_PHASE_REQUIRED");
   const binding={isolated:true,workspaceFamilyOnly:true,writerId:writer,rootId:root.myDriveId,mirrorId:root.writeRootId,anchor:[{id:root.workspaceId,name:"Novel_小說工作區"},{id:root.writeRootId,name:"小說"}],journalFolderId:z.journalFolderId,maxBytes,allowInitialize:true};
   const plain=novelV5PrivateIO_(z.journalFolderId,writer),storage={...plain,lock:fn=>plain.lock(()=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return fn();}),setHead:(k,v)=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");plain.setHead(k,v);},put:(k,v)=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return plain.put(k,v);}};
   const journal=buildV6PlacementJournal(S,storage,binding),trees=new Map(executionTree.tree.map(x=>[x.path,x])),tree=h=>{if(!current()||h!==executionHead)throw Error("WORKSPACE_FAMILY_SOURCE_SCOPE");return executionTree;};
   const adapter=(grants,guard)=>{
    const byPath=new Map(grants.map(x=>[x.path,x]));
    const service={scriptId:()=>writer,token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),generate:o=>Drive.Files.generateIds(o),create:(m,blob)=>Drive.Files.create(m,blob,{fields:"id"}),createFolder:m=>Drive.Files.create(m,null,{fields:"id"}),blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes:codec.sha256,digestText:digest,beforeFamilyMutation:()=>check(journal.isHeld)};
    return createV6DrivePlacementIO(service,binding,{read:path=>journal.isHeld()&&current()&&byPath.get(path)||null},journal,budget,{gitBlob:codec.gitBlob,currentGitBlob:path=>current()&&guard()?trees.get(path)?.sha||null:null});
   };
   const recordWitness=w=>{if(!journal.isHeld()||!current())throw Error("WORKSPACE_FAMILY_WITNESS");const k="NOVEL_V6_WORKSPACE_FAMILY_LATEST",v=JSON.stringify(w);p.setProperty(k,v);if(p.getProperty(k)!==v)throw Error("WORKSPACE_FAMILY_WITNESS_READBACK");};
   const io={current,phaseApproved:()=>approved,executionHead,head,tree,codec,readBytes:nsGitBytes_,maxBytes,journal,adapter,quota:()=>budget.call("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota,margin:128*1024*1024,now:()=>Date.now(),recordWitness};
   return runV6WorkspaceFamilyBatch(()=>runV6WorkspaceFamilyGenerationStep(S,io,target),()=>current()&&head()===executionHead,()=>{budget.reserve({fetch:40,drive:32,blob:12},15000);return true;});
  }finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_FAMILY_DEFERRED":"WORKSPACE_FAMILY_REVIEW");}
}
// Active family replication is a fixed derivative-only destination, not
// author publication or a second sync engine. Use the same verified Git
// plan, immutable generation and private placement journal as W6.
function v6WorkspaceActiveFamilyConfig(S,digest,cfg,runtime,writer){
 const root=runtime?.workspaceRoot,b=cfg?.bindings,t=b?.transfer,z=b?.placement,g=b?.git,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 return !!(runtime?.mode==="UNIFIED_WORKSPACE_V1"&&v6WorkspaceContextMode(cfg,writer,runtime)&&cfg.familyGenerationApproved04===true&&typeof runtime.releaseForReading==="function"&&root&&t&&z&&g&&t.writerId===writer&&z.writerId===writer&&t.rootId===root.myDriveId&&z.rootId===root.myDriveId&&z.mirrorId!==root.writeRootId&&g.repository==="Secileya/Novel"&&g.branch==="main"&&[root.myDriveId,root.workspaceId,root.writeRootId,t.folderId,t.journalFolderId,z.journalFolderId].every(id)&&new Set([root.myDriveId,root.workspaceId,root.writeRootId,t.folderId,t.journalFolderId,z.journalFolderId]).size===6&&[t.maxBytes,z.maxBytes,g.maxBytes].every(x=>Number.isSafeInteger(x)&&x>0)&&v6WorkspaceQueueReadGrant(S,digest,writer,{binding:runtime.binding,workspaceRoot:root},runtime.readGrant));
}
function runV6WorkspaceActiveFamilyStep(S,io){
 const out=(status,x={})=>({status,overall:"PARTIAL",sourceWrites:0,releaseAuthorized:false,destinationVerified:false,fullMergeVerified:false,...x});
 if(!io.current()||!io.phaseApproved())return out("WORKSPACE_FAMILY_PHASE_REQUIRED");
 const head=io.head(),tree=io.tree(head),f=tree?.tree?.find(e=>e.path===V6_FAMILY_ROOT_04),i=tree?.tree?.find(e=>e.path===V6_FAMILY_INDEX_04),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!G(head)||tree?.truncated!==false||!Array.isArray(tree.tree)||f?.type!=="tree"||i?.type!=="blob"||!G(f.sha)||!G(i.sha))return out("WORKSPACE_FAMILY_SOURCE_REVIEW");
 const guard=()=>io.current()===true&&io.head()===head;
 const j=io.journal,store=fn=>j.lock(()=>{if(!guard())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return fn();});
 let plan=store(()=>j.getFamilyPlan04(f.sha,i.sha));
 if(!plan){
  plan=v6FamilyPlan04(head,tree,io.readBytes,io.codec);
  if(!guard()||!v6FamilyPlanStored04(plan,tree,io.codec))return out("WORKSPACE_FAMILY_SOURCE_ADVANCED");
  store(()=>j.recordFamilyPlan04(plan));
  return out("WORKSPACE_FAMILY_PLAN_RECORDED",{volumeCount:plan.volumeCount,plannedFiles:plan.files.length});
 }
 if(!v6FamilyPlanStored04(plan,tree,io.codec))return out("WORKSPACE_FAMILY_PLAN_REVIEW");
 const body={schema:1,kind:"WORKSPACE_ACTIVE_FAMILY_TARGET_V1",head,familyTree:f.sha,indexBlob:i.sha,generation:plan.generation,rootId:io.rootId,writerId:io.writerId},target={...body,seal:io.digest(S.canonical(body))};
 return runV6WorkspaceFamilyGenerationStep(S,{...io,tree:h=>h===head?tree:null},target);
}
// Use the existing one-file transaction repeatedly, only while the same
// runtime release lease and budget remain current. Never retry a held or
// ambiguous placement, or reserve another file after the budget refuses.
function runV6WorkspaceActiveFamilyBatch(S,io,reserve,maxSteps=8){return runV6WorkspaceFamilyBatch(()=>runV6WorkspaceActiveFamilyStep(S,io),io.current,reserve,maxSteps);}
function runV6WorkspaceFamilyBatch(step,current,reserve,maxSteps=8){
 const out=(r,n)=>({...r,familyBatchSteps:n});
 let result={status:"WORKSPACE_FAMILY_DEFERRED",overall:"PARTIAL",sourceWrites:0,releaseAuthorized:false,fullMergeVerified:false,destinationVerified:false},n=0;
 if(!Number.isSafeInteger(maxSteps)||maxSteps<1||maxSteps>8)return out(result,n);
 while(n<maxSteps&&current()===true){
  try{if(reserve()!==true)return out(result,n);}catch(e){if(e?.v5Deferred)return out({...result,retryAt:Number(e.retryAt)||0},n);throw e;}
  result=step();n++;
  if(!["WORKSPACE_FAMILY_PLAN_RECORDED","WORKSPACE_FAMILY_FILE_RECORDED"].includes(result.status))break;
 }
 return out(result,n);
}
function novelV6WorkspaceActiveFamilyGenerationStep_(cfg,budget,runtime){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),codec=v6FamilyGasCodec04(),digest=s=>codec.sha256(codec.encode(s)),C=S.canonical,out=status=>({status,overall:"PARTIAL",sourceWrites:0,releaseAuthorized:false,destinationVerified:false,fullMergeVerified:false});
 if(!budget||novelV5ActiveBudget_!==budget||!v6WorkspaceActiveFamilyConfig(S,digest,cfg,runtime,writer))return out("WORKSPACE_FAMILY_ACTIVE_SCOPE_REQUIRED");
 const root=runtime.workspaceRoot,b=cfg.bindings,t=b.transfer,z=b.placement,g=b.git,maxBytes=Math.min(20*1024*1024,z.maxBytes,g.maxBytes),raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),readRaw=p.getProperty("NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT"),current=()=>runtime.current()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&p.getProperty("NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT")===readRaw&&C(JSON.parse(raw||"null"))===C(cfg)&&C(JSON.parse(readRaw||"null"))===C(runtime.readGrant);
 if(!current())return out("WORKSPACE_FAMILY_ACTIVE_SCOPE_REQUIRED");
 const priv=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget),pb={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,maxBytes:Math.min(t.maxBytes,maxBytes)};
 if(!priv.checkBinding(pb)||!priv.checkBinding({...pb,folderId:z.journalFolderId})||!current())return out("WORKSPACE_FAMILY_ACTIVE_JOURNAL_REQUIRED");
 const head=()=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");const q=nsGh_("/git/ref/heads/main");if(q?.ref!=="refs/heads/main"||q.object?.type!=="commit"||!/^[a-f0-9]{40}$/.test(q.object.sha||""))throw Error("WORKSPACE_FAMILY_HEAD");return q.object.sha;};
 const binding={isolated:true,workspaceFamilyOnly:true,writerId:writer,rootId:root.myDriveId,mirrorId:root.writeRootId,anchor:[{id:root.workspaceId,name:"Novel_小說工作區"},{id:root.writeRootId,name:"小說"}],journalFolderId:z.journalFolderId,maxBytes,allowInitialize:true};
 const plain=novelV5PrivateIO_(z.journalFolderId,writer),storage={...plain,lock:fn=>plain.lock(()=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return fn();}),setHead:(k,v)=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");plain.setHead(k,v);},put:(k,v)=>{if(!current())throw Error("WORKSPACE_FAMILY_CONTROL_CHANGED");return plain.put(k,v);}};
 const journal=buildV6PlacementJournal(S,storage,binding),rows=new Map(),tree=h=>{if(!current())throw Error("WORKSPACE_FAMILY_SOURCE_SCOPE");const c=nsGh_("/git/commits/"+h),v=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(c.sha!==h||v.sha!==c.tree.sha||v.truncated!==false)throw Error("WORKSPACE_FAMILY_TREE");for(const x of v.tree)rows.set(x.path,x);return v;};
 const adapter=(grants,guard)=>{
  const byPath=new Map(grants.map(x=>[x.path,x])),beforeFamilyMutation=()=>journal.isHeld()&&current()&&guard()&&priv.checkBinding(pb)&&priv.checkBinding({...pb,folderId:z.journalFolderId})&&runtime.releaseForReading(journal.isHeld)===true&&current()&&guard();
  const service={scriptId:()=>writer,token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),generate:o=>Drive.Files.generateIds(o),create:(m,blob)=>Drive.Files.create(m,blob,{fields:"id"}),createFolder:m=>Drive.Files.create(m,null,{fields:"id"}),blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes:codec.sha256,digestText:digest,beforeFamilyMutation};
  return createV6DrivePlacementIO(service,binding,{read:path=>journal.isHeld()&&current()&&byPath.get(path)||null},journal,budget,{gitBlob:codec.gitBlob,currentGitBlob:path=>current()&&guard()?rows.get(path)?.sha||null:null});
 };
 const recordWitness=w=>{if(!journal.isHeld()||!current())throw Error("WORKSPACE_FAMILY_WITNESS");const k="NOVEL_V6_WORKSPACE_FAMILY_LATEST",v=JSON.stringify(w);p.setProperty(k,v);if(p.getProperty(k)!==v)throw Error("WORKSPACE_FAMILY_WITNESS_READBACK");};
 // The Git tree is immutable by commit; re-read main before every step
 // and mutation, but do not download the identical full tree eight times.
 let treeHead=null,treeValue=null;
 const cachedTree=h=>{if(!current())throw Error("WORKSPACE_FAMILY_SOURCE_SCOPE");if(h!==treeHead){treeValue=tree(h);treeHead=h;}return treeValue;};
 try{return runV6WorkspaceActiveFamilyBatch(S,{current,phaseApproved:current,head,tree:cachedTree,codec,digest,writerId:writer,rootId:root.writeRootId,readBytes:nsGitBytes_,maxBytes,journal,adapter,quota:()=>budget.call("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota,margin:128*1024*1024,now:()=>Date.now(),recordWitness},()=>{budget.reserve({fetch:40,drive:32,blob:12},15000);return true;});}
 catch(e){return { ...out(e?.v5Deferred?"WORKSPACE_FAMILY_DEFERRED":"WORKSPACE_FAMILY_REVIEW"),retryAt:Number(e?.retryAt)||0};}
}
function testV6WorkspaceFamilyDerivedStep(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},H="a".repeat(64),G="b".repeat(40),J="c".repeat(40),K="d".repeat(40),digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},codec={encode:s=>Array.from(s).map(x=>x.charCodeAt(0)),sha256:b=>digest(JSON.stringify(b)),gitBlob:()=>K},root={writeRootId:"novels"},read={binding:H,writerId:"writer",seal:H};
 const files=[V6_FAMILY_MASTER_04,V6_FAMILY_VOLUMES_04+"01_最新版閱讀分卷_001.md",V6_FAMILY_VOLUMES_04+"README.md",V6_FAMILY_NAV_04].map(sourcePath=>({sourcePath,blob:K,bytes:1,sha256:codec.sha256([1])})),generation=v6FamilyGenerationDigest04(files,codec),body={schema:1,kind:"WORKSPACE_FAMILY_DERIVED_GENERATION_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",rootId:"novels",binding:H,policyPin:H,readScopeSeal:H,head:G,familyTree:J,indexBlob:J,generation},target={...body,seal:digest(S.canonical(body))},phase={phase:"PRODUCTION_READING",operationSeal:target.seal,scopeSeal:H,binding:H,policyPin:H,workspaceRootId:"novels",writerId:"writer"};
 ok("family entry accepts the same lock-bound observer transport as W6 reading",v6WorkspaceObserverContractPresent({runtimeCurrent:()=>true,forAuthority:()=>null},true)&&!v6WorkspaceObserverContractPresent({runtimeCurrent:()=>true},true));
 ok("family target exact owner read and phase seal required",v6WorkspaceFamilyTargetValid(S,digest,target,read,phase,root)&&!v6WorkspaceFamilyTargetValid(S,digest,{...target,rootId:"old"},read,phase,root)&&!v6WorkspaceFamilyTargetValid(S,digest,target,read,{...phase,operationSeal:H},root));
 const plan={status:"FAMILY_GIT_GENERATION_VERIFIED",head:G,familyTree:J,indexBlob:J,generation,volumeCount:1,masterBlob:K,masterBytes:1,files,destinationVerified:false,releaseAuthorized:false};
 const tree={truncated:false,tree:[{path:V6_FAMILY_ROOT_04,sha:J,type:"tree"},{path:V6_FAMILY_INDEX_04,sha:J,type:"blob"},...files.map(f=>({path:f.sourcePath,sha:K,type:"blob",mode:"100644",size:1}))]};
 let active=true,approved=true,head=G,capacity=true,writes=0,verified=true,witness=null,receipts=files.map(()=>null);
 const io={current:()=>active,phaseApproved:()=>approved,head:()=>head,tree:()=>tree,codec,readBytes:()=>[1],maxBytes:20,journal:{lock:f=>f(),getFamilyPlan04:()=>plan,getFamilyReceipts04:()=>receipts,recordFamilyReceipt04:(g,r)=>{receipts[files.findIndex(x=>x.sourcePath===g.sourcePath)]=r;}},adapter:(gs,guard)=>({placeFamily04:g=>{if(!guard())throw Error("guard");writes++;return {status:"FAMILY_FILE_VERIFIED",receipt:{kind:"FAMILY_GENERATION_FILE",intentKey:H,generation:g.generation,path:g.path,sourcePath:g.sourcePath,blob:g.blob,sha256:g.sha256,bytes:g.bytes,mime:g.mime,id:"f"+writes,parentId:"folder",version:"1",destinationReadbackVerified:true,destinationLocationVerified:true}};},verifyFamilySet04:()=>verified?{parentId:"folder"}:null}),quota:()=>capacity?{limit:"1000000000",usage:"0"}:{limit:"1",usage:"0"},margin:128*1024*1024,now:()=>1000,recordWitness:x=>witness=x};
 const step=()=>runV6WorkspaceFamilyGenerationStep(S,io,target);
 approved=false;ok("without phase proof no derived work",step().status==="WORKSPACE_FAMILY_PHASE_REQUIRED"&&!writes);approved=true;
 head=K;ok("advanced source head no derived work",step().status==="WORKSPACE_FAMILY_PHASE_REQUIRED"&&!writes);head=G;
 capacity=false;ok("insufficient quota holds",step().status==="FAMILY_CAPACITY_REVIEW"&&!writes);capacity=true;
 ok("one exact immutable derived file per step",step().status==="WORKSPACE_FAMILY_FILE_RECORDED"&&writes===1);
 step();step();verified=false;ok("navigation requires predecessor readback",step().status==="WORKSPACE_FAMILY_PRE_NAVIGATION_REVIEW"&&writes===3);verified=true;
 step();verified=false;ok("complete count without final readback is not success",step().status==="WORKSPACE_FAMILY_DESTINATION_REVIEW"&&!witness);verified=true;
 const r=step();ok("derived generation witness cannot grant source release or claim AI merge",r.destinationVerified&&r.sourceWrites===0&&!r.fullMergeVerified&&!r.releaseAuthorized&&witness.files===4&&!witness.independentAiRetrievalVerified&&writes===4);
 const treeRows=tree.tree;head=J;witness=null;
 const resumed={...io,executionHead:J};
 const resumedResult=runV6WorkspaceFamilyGenerationStep(S,resumed,target);
 ok("paused W6 resumes exact approved generation on independently approved later head without resealing target",resumedResult.destinationVerified&&witness.head===J&&witness.approvedTargetHead===G&&witness.targetSeal===target.seal&&writes===4);
 treeRows[1].sha=G;ok("paused W6 refuses changed family index under old grant",runV6WorkspaceFamilyGenerationStep(S,resumed,target).status==="WORKSPACE_FAMILY_SOURCE_REVIEW"&&writes===4);treeRows[1].sha=J;
 head=K;ok("paused W6 execution head drift refuses placement",runV6WorkspaceFamilyGenerationStep(S,resumed,target).status==="WORKSPACE_FAMILY_PHASE_REQUIRED"&&writes===4);head=J;
 const activeIO={...io,digest,writerId:"writer",rootId:"novels"};head=J;witness=null;const live=runV6WorkspaceActiveFamilyStep(S,activeIO);ok("active generation reuses W6 journal at a new main head with unchanged family tree and index",live.destinationVerified&&witness.head===J&&witness.generation===generation&&writes===4&&!live.releaseAuthorized);
 approved=false;ok("active family refuses missing release lease",runV6WorkspaceActiveFamilyStep(S,activeIO).status==="WORKSPACE_FAMILY_PHASE_REQUIRED");approved=true;
 treeRows[1].sha=G;ok("changed family index cannot reuse old plan",runV6WorkspaceActiveFamilyStep(S,activeIO).status==="WORKSPACE_FAMILY_PLAN_REVIEW");treeRows[1].sha=J;
 receipts=files.map(()=>null);writes=0;witness=null;let reserves=0;
 const batch=()=>runV6WorkspaceActiveFamilyBatch(S,activeIO,()=>++reserves<=3);
 const partial=batch();ok("bounded batch makes three real file transactions before budget refusal",partial.familyBatchSteps===3&&writes===3&&!witness);
 reserves=0;const done=batch();ok("next batch resumes exact receipts and verifies navigation last",done.destinationVerified&&done.familyBatchSteps===2&&writes===4&&witness.files===4);
 receipts=files.map(()=>null);writes=0;verified=false;reserves=0;
 const held=runV6WorkspaceActiveFamilyBatch(S,activeIO,()=>{reserves++;return true;});
 ok("batch stops immediately at ambiguous navigation review",held.status==="WORKSPACE_FAMILY_PRE_NAVIGATION_REVIEW"&&held.familyBatchSteps===4&&writes===3&&reserves===4);
 verified=true;active=false;reserves=0;
 ok("revoked batch neither reserves nor dispatches",runV6WorkspaceActiveFamilyBatch(S,activeIO,()=>{reserves++;return true;}).familyBatchSteps===0&&reserves===0&&writes===3);
 return out;
}
