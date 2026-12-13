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
