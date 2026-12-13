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
 const generation=codec.sha256(codec.encode(JSON.stringify(files)));check(hex(generation),"GENERATION");
 return {status:"FAMILY_GIT_GENERATION_VERIFIED",head,tree:tree.sha,masterBlob:master.sha,masterBytes:raw.length,volumeCount:count,indexBlob:idx.sha,indexedFiles:indexed.size,historicalVolumes:old.length,generation,files,coverage:summary,destinationVerified:false,releaseAuthorized:false};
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
